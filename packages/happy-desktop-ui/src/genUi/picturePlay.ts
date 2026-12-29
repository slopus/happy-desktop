import type { HappyAgentWidgetPictureBytes } from "happy-desktop-state";
import type { GenUiAnimate } from "./genUiRender";

/** Whether this browser hands a picture's frames to scripts. Safari does not. */
export const picturesDecodable = typeof ImageDecoder !== "undefined";

/** A frame that names a shorter time is shown this long, as browsers do. */
const FRAME_SHORTEST_MS = 11;
const FRAME_DEFAULT_MS = 100;

/** The pictures that have played since the app started. */
const played = new Set<string>();

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)");
export const pictureReducedMotion = (): boolean => reducedMotion().matches;

/**
 * Plays a picture's frames on `canvas` until the returned function is called.
 * The box the canvas lies in takes the pointer. The file's own loop count is
 * not read. While it is at rest or out of sight there is no decoder and no
 * decoded frame but the one on the canvas.
 */
export function picturePlay(
    canvas: HTMLCanvasElement,
    picture: {
        readonly bytes: HappyAgentWidgetPictureBytes;
        readonly animate: GenUiAnimate;
        readonly key: string;
        readonly still: boolean;
    },
): () => void {
    const { animate, bytes, key } = picture;
    const box = canvas.parentElement ?? canvas;
    const context = canvas.getContext("2d");
    const life = new AbortController();
    const { signal } = life;
    const reduced = reducedMotion();
    const first = animate === "once" || animate === "once-hover";
    const hovers = animate === "hover" || animate === "once-hover";
    let visible = false;
    let hovered = false;
    /** One play asked for by a touch, or by being shown for the first time. */
    let asked = first && !played.has(key);
    /** The next frame of the play it is in; undefined at rest. */
    let next: number | undefined;
    let drawn: "first" | "last" | "between" | undefined;
    let running = false;
    /** When the next frame is to be shown. */
    let due = 0;

    const mayPlay = () =>
        !signal.aborted && visible && !document.hidden && !reduced.matches && !picture.still;
    const wants = () => next !== undefined || asked || animate === "always" || (hovers && hovered);
    const restAt = () =>
        !picture.still && (reduced.matches ? first : played.has(key)) ? "last" : "first";

    const draw = (image: CanvasImageSource, width: number, height: number) => {
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        } else context?.clearRect(0, 0, width, height);
        context?.drawImage(image, 0, 0);
    };

    const decoderOpen = async () => {
        const decoder = new ImageDecoder({
            data: await bytes.bytes.arrayBuffer(),
            type: bytes.bytes.type,
        });
        await decoder.tracks.ready;
        await decoder.completed;
        return { decoder, count: decoder.tracks.selectedTrack?.frameCount ?? 1 };
    };

    const frameDraw = (frame: VideoFrame) => {
        draw(frame, frame.displayWidth, frame.displayHeight);
        frame.close();
    };

    /** Plays one time, or the rest of it. Firefox gives broken frames to a decoder's second time. */
    const play = async () => {
        const { decoder, count } = await decoderOpen();
        try {
            if (!mayPlay()) return;
            if (next === undefined) {
                next = 0;
                asked = false;
                played.add(key);
            }
            while (next !== undefined) {
                const { image } = await decoder.decode({ frameIndex: next });
                const wait = due - performance.now();
                if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
                if (!mayPlay()) {
                    image.close();
                    return;
                }
                const named = (image.duration ?? 0) / 1000;
                const last: boolean = next === count - 1;
                frameDraw(image);
                drawn = last ? "last" : next === 0 ? "first" : "between";
                next = last ? undefined : next + 1;
                due =
                    Math.max(due, performance.now() - FRAME_DEFAULT_MS) +
                    (named < FRAME_SHORTEST_MS ? FRAME_DEFAULT_MS : named);
            }
        } finally {
            decoder.close();
        }
    };

    /** Draws the frame it rests on. */
    const rest = async (at: "first" | "last") => {
        if (!picturesDecodable) {
            const image = new Image();
            image.src = bytes.url;
            await image.decode();
            if (!signal.aborted) draw(image, image.naturalWidth, image.naturalHeight);
        } else {
            const { decoder, count } = await decoderOpen();
            try {
                const { image } = await decoder.decode({
                    frameIndex: at === "last" ? count - 1 : 0,
                });
                if (signal.aborted) image.close();
                else frameDraw(image);
            } finally {
                decoder.close();
            }
        }
        drawn = at;
    };

    const update = async () => {
        if (running) return;
        running = true;
        try {
            for (;;) {
                if (picturesDecodable && mayPlay() && wants()) await play();
                // Out of sight in the middle of a play, it stays on the frame it is on.
                else if (next !== undefined && !reduced.matches) return;
                else if (signal.aborted || !visible || drawn === restAt()) return;
                else {
                    next = undefined;
                    await rest(restAt());
                }
            }
        } catch (error) {
            // Its blurred stand-in stays, or the frame it reached.
            next = undefined;
            asked = false;
            life.abort();
            console.warn(`A widget's picture could not be played: ${String(error)}`);
        } finally {
            running = false;
        }
    };
    const changed = () => void update();

    const observer = new IntersectionObserver((entries) => {
        visible = entries.at(-1)?.isIntersecting ?? false;
        changed();
    });
    observer.observe(box);
    document.addEventListener("visibilitychange", changed, { signal });
    reduced.addEventListener("change", changed, { signal });
    box.addEventListener(
        "pointerenter",
        ({ pointerType }) => {
            if (pointerType === "touch") return;
            hovered = true;
            changed();
        },
        { signal },
    );
    // The play it is in runs to its end.
    box.addEventListener("pointerleave", () => (hovered = false), { signal });
    box.addEventListener(
        "pointerdown",
        ({ pointerType }) => {
            if (pointerType !== "touch" || next !== undefined || reduced.matches) return;
            asked = true;
            changed();
        },
        { signal },
    );
    return () => {
        life.abort();
        observer.disconnect();
        // Its pixels go now, not when the element is collected.
        canvas.width = 0;
        canvas.height = 0;
    };
}
