import type { StickerLayout, StickerRequest, StickerResponse } from "./stickerProtocol";

/*
 * Draws stickers away from the page's thread. The outline and shadow follow
 * the picture's alpha, so they are made from the frame itself: it is scaled
 * once, its silhouette grown by stamping that around a small circle, and the
 * whole drawn beneath it. A still goes back as one flat picture. A play is
 * drawn here onto the page's canvas at the frames' own times, each with its
 * own outline; frames that are already over are left out rather than shown late.
 */

/** The outline's reach past the picture, in CSS pixels. */
const OUTLINE = 1.5;
/** White over whatever is behind it, in light and dark alike. */
const OUTLINE_ALPHA = 0.85;
/** The shadow's drop and blur in CSS pixels, and its black. */
const SHADOW_Y = 1;
const SHADOW_BLUR = 3;
const SHADOW_ALPHA = 0.18;
/** Directions the silhouette is pushed in to grow it by `OUTLINE`. */
const OUTLINE_STEPS = 8;
/** A wait this long between frames was a window out of sight, not a slow frame. */
const PAUSED_MS = 1_000;

const scope = globalThis as unknown as {
    onmessage: ((event: MessageEvent<StickerRequest>) => void) | null;
    postMessage(message: StickerResponse): void;
    requestAnimationFrame?: (callback: (time: number) => void) => number;
};

type Surface = readonly [OffscreenCanvas, OffscreenCanvasRenderingContext2D];

function surface(held: Surface | undefined, width: number, height: number): Surface {
    if (held && held[0].width >= width && held[0].height >= height) {
        held[1].globalCompositeOperation = "source-over";
        held[1].clearRect(0, 0, held[0].width, held[0].height);
        return held;
    }
    const canvas = new OffscreenCanvas(
        Math.max(width, held?.[0].width ?? 0),
        Math.max(height, held?.[0].height ?? 0),
    );
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser draws no canvas in a worker.");
    return [canvas, context];
}

/** Scratch for the scaled picture and its silhouette, shared: a frame is drawn in one go. */
let scaled: Surface | undefined;
let silhouette: Surface | undefined;

function frameDraw(
    context: OffscreenCanvasRenderingContext2D,
    frame: CanvasImageSource,
    layout: StickerLayout,
): void {
    const { width, height, scale, bleed } = layout;
    const inside = [width - bleed * 2, height - bleed * 2] as const;
    context.clearRect(0, 0, width, height);
    context.imageSmoothingQuality = "high";
    if (bleed === 0) {
        context.drawImage(frame, 0, 0, width, height);
        return;
    }
    scaled = surface(scaled, ...inside);
    scaled[1].imageSmoothingQuality = "high";
    scaled[1].drawImage(frame, 0, 0, ...inside);
    silhouette = surface(silhouette, width, height);
    const [grownCanvas, grown] = silhouette;
    for (let step = 0; step < OUTLINE_STEPS; step += 1) {
        const angle = (step / OUTLINE_STEPS) * Math.PI * 2;
        grown.drawImage(
            scaled[0],
            0,
            0,
            ...inside,
            bleed + Math.cos(angle) * OUTLINE * scale,
            bleed + Math.sin(angle) * OUTLINE * scale,
            ...inside,
        );
    }
    grown.globalCompositeOperation = "source-in";
    grown.fillStyle = "white";
    grown.fillRect(0, 0, width, height);
    context.save();
    context.globalAlpha = OUTLINE_ALPHA;
    // The outline's own alpha thins the shadow it casts, so the black makes up for it.
    context.shadowColor = `rgb(0 0 0 / ${String(SHADOW_ALPHA / OUTLINE_ALPHA)})`;
    context.shadowBlur = SHADOW_BLUR * scale;
    context.shadowOffsetY = SHADOW_Y * scale;
    context.drawImage(grownCanvas, 0, 0, width, height, 0, 0, width, height);
    context.restore();
    context.drawImage(scaled[0], 0, 0, ...inside, bleed, bleed, ...inside);
}

/** One frame drawn by itself, as a picture that keeps its transparency. */
function stillDraw(frame: CanvasImageSource, layout: StickerLayout): Promise<Blob> {
    const canvas = new OffscreenCanvas(layout.width, layout.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser draws no canvas in a worker.");
    frameDraw(context, frame, layout);
    return canvas.convertToBlob({ type: "image/png" });
}

async function decoderOpen(blob: Blob): Promise<ImageDecoder> {
    const decoder = new ImageDecoder({
        data: await blob.arrayBuffer(),
        type: blob.type || "image/webp",
    });
    await decoder.tracks.ready;
    await decoder.completed;
    return decoder;
}

const frameCount = (decoder: ImageDecoder): number => decoder.tracks.selectedTrack?.frameCount ?? 1;

/** The next refresh of the screen, and its time. */
const refresh = (): Promise<number> =>
    new Promise((resolve) => {
        if (scope.requestAnimationFrame) scope.requestAnimationFrame(resolve);
        else setTimeout(() => resolve(performance.now()), 16);
    });

const stopped = new Set<number>();
const playing = new Set<number>();

async function still(request: Extract<StickerRequest, { type: "still" }>): Promise<Blob> {
    if (request.frame === "first" || typeof ImageDecoder === "undefined") {
        const bitmap = await createImageBitmap(request.blob);
        try {
            return await stillDraw(bitmap, request.layout);
        } finally {
            bitmap.close();
        }
    }
    const decoder = await decoderOpen(request.blob);
    try {
        const { image } = await decoder.decode({ frameIndex: frameCount(decoder) - 1 });
        try {
            return await stillDraw(image, request.layout);
        } finally {
            image.close();
        }
    } finally {
        decoder.close();
    }
}

/** Plays it once and answers its last frame, or nothing when it was stopped. */
async function play(request: Extract<StickerRequest, { type: "play" }>): Promise<Blob | undefined> {
    const { id, canvas, layout } = request;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser draws no canvas in a worker.");
    const decoder = await decoderOpen(request.blob);
    try {
        const count = frameCount(decoder);
        /** When the frame on its way is due; the first is due as soon as it is there. */
        let due: number | undefined;
        for (let frameIndex = 0; frameIndex < count; frameIndex += 1) {
            const { image } = await decoder.decode({ frameIndex });
            try {
                let now = await refresh();
                if (due === undefined || now - due > PAUSED_MS) due = now;
                while (now < due && !stopped.has(id)) now = await refresh();
                if (stopped.has(id)) return undefined;
                const over = due + (image.duration ?? 100_000) / 1_000;
                const last = frameIndex === count - 1;
                if (now < over || last) frameDraw(context, image, layout);
                if (frameIndex === 0) scope.postMessage({ type: "playing", id });
                due = over;
                if (last) return await stillDraw(image, layout);
            } finally {
                image.close();
            }
        }
        return undefined;
    } finally {
        decoder.close();
    }
}

scope.onmessage = ({ data: request }) => {
    const { id } = request;
    if (request.type === "stop") {
        if (playing.has(id)) stopped.add(id);
        return;
    }
    if (request.type === "play") playing.add(id);
    void (request.type === "play" ? play(request) : still(request))
        .then(
            (picture) => {
                if (picture) scope.postMessage({ type: "still", id, picture });
            },
            () => scope.postMessage({ type: "failed", id }),
        )
        .finally(() => {
            playing.delete(id);
            stopped.delete(id);
        });
};
