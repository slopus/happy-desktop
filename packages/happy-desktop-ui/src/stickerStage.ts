import { reducedMotionGet } from "./reducedMotion";
import type { StickerLayout, StickerRequest, StickerResponse } from "./stickerProtocol";
import StickerWorker from "./stickerWorker?worker";

/*
 * How a sticker is shown. Its outline and shadow follow the picture's alpha,
 * so they are drawn from the picture itself, by a worker (`stickerWorker.ts`)
 * and once per digest and size: what comes back is one flat picture that every
 * place showing it shares. At rest a sticker is an ordinary image, which is
 * the cheapest thing a page scrolls; nothing filters and nothing is redrawn.
 *
 * Only while an animated one plays is there a canvas, which the worker draws
 * on by itself, each frame with its own outline. Its last frame comes back as
 * a picture, which takes the canvas's place.
 */

/** Room kept past the picture on every side for the outline and shadow, in CSS pixels. */
export const STICKER_BLEED = 8;

/** Bytes kept for drawing again, in all; the same digest is always the same bytes. */
const BYTES_KEPT = 24 * 1024 * 1024;
/** Drawn pictures kept, each about a hundred kilobytes at 2x. */
const DRAWN_KEPT = 240;
/** Plays remembered, so scrolling back to a sticker does not play it again. */
const PLAYED_KEPT = 4_000;

/** The worker's outline and shadow as a filter, for a picture the worker cannot draw. */
const OWN_FILTER = [
    ...["1.3px 0", "-1.3px 0", "0 1.3px", "0 -1.3px"].map(
        (reach) => `drop-shadow(${reach} 0 rgb(255 255 255 / 0.85))`,
    ),
    "drop-shadow(0 1px 1.5px rgb(0 0 0 / 0.18))",
].join(" ");

/** What a picture is drawn from. */
interface StickerSource {
    readonly digest: string;
    readonly url: () => string;
}

/** A map that forgets what was used longest ago. */
function recentTake<T>(map: Map<string, T>, key: string): T | undefined {
    const value = map.get(key);
    if (value === undefined) return undefined;
    map.delete(key);
    map.set(key, value);
    return value;
}

const bytes = new Map<string, Blob>();
const bytesReading = new Map<string, Promise<Blob>>();
let bytesHeld = 0;

function bytesRead(source: StickerSource): Promise<Blob> {
    const held = recentTake(bytes, source.digest);
    if (held) return Promise.resolve(held);
    const reading = bytesReading.get(source.digest);
    if (reading) return reading;
    const started = (async () => {
        const response = await fetch(source.url());
        if (!response.ok) throw new Error(`The sticker answered ${String(response.status)}.`);
        const blob = await response.blob();
        bytes.set(source.digest, blob);
        bytesHeld += blob.size;
        for (const [digest, old] of bytes) {
            if (bytesHeld <= BYTES_KEPT || digest === source.digest) break;
            bytes.delete(digest);
            bytesHeld -= old.size;
        }
        return blob;
    })().finally(() => bytesReading.delete(source.digest));
    bytesReading.set(source.digest, started);
    return started;
}

/** Drawn pictures by digest, frame and size, as addresses every image of them shares. */
const drawn = new Map<string, string>();

function drawnKeep(key: string, picture: Blob): string {
    const held = drawn.get(key);
    if (held !== undefined) return held;
    const url = URL.createObjectURL(picture);
    drawn.set(key, url);
    for (const [old, oldUrl] of drawn) {
        if (drawn.size <= DRAWN_KEPT) break;
        drawn.delete(old);
        // An image that has it already keeps it.
        URL.revokeObjectURL(oldUrl);
    }
    return url;
}

const played = new Set<string>();

function playedAdd(playId: string): void {
    played.add(playId);
    for (const old of played) {
        if (played.size <= PLAYED_KEPT) break;
        played.delete(old);
    }
}

let worker: Worker | undefined;
let requests = 0;
const answers = new Map<number, (response: StickerResponse) => void>();

function workerPost(request: StickerRequest, transfer: Transferable[] = []): void {
    if (!worker) {
        worker = new StickerWorker();
        worker.onmessage = ({ data }: MessageEvent<StickerResponse>) =>
            answers.get(data.id)?.(data);
        worker.onerror = () => {
            for (const [id, answer] of answers) answer({ type: "failed", id });
        };
    }
    worker.postMessage(request, transfer);
}

const stillsDrawing = new Map<string, Promise<string>>();

/** The address of one drawn frame, drawn once however many ask for it. */
function stillDraw(
    key: string,
    blob: Blob,
    frame: "first" | "last",
    layout: StickerLayout,
): Promise<string> {
    const drawing = stillsDrawing.get(key);
    if (drawing) return drawing;
    const started = new Promise<string>((resolve, reject) => {
        const id = (requests += 1);
        answers.set(id, (response) => {
            answers.delete(id);
            if (response.type === "still") resolve(drawnKeep(key, response.picture));
            else reject(new Error("The sticker could not be drawn."));
        });
        workerPost({ type: "still", id, blob, frame, layout });
    }).finally(() => stillsDrawing.delete(key));
    stillsDrawing.set(key, started);
    return started;
}

/** Pictures waiting to come into view, watched by one observer for the whole window. */
const sightings = new Map<Element, () => void>();
let sightObserver: IntersectionObserver | undefined;

/** Calls `seen` once most of the element is in view; returns how to stop waiting. */
function sightWait(element: Element, seen: () => void): () => void {
    sightObserver ??= new IntersectionObserver(
        (entries) => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                const told = sightings.get(entry.target);
                sightings.delete(entry.target);
                sightObserver?.unobserve(entry.target);
                told?.();
            }
        },
        { threshold: 0.6 },
    );
    sightings.set(element, seen);
    sightObserver.observe(element);
    return () => {
        sightings.delete(element);
        sightObserver?.unobserve(element);
    };
}

export interface StickerMountInput {
    readonly digest: string;
    readonly animated: boolean;
    /** The picture's box in CSS pixels, without the outline's room. */
    readonly width: number;
    readonly height: number;
    readonly outlined: boolean;
    /**
     * Plays an animated one once when it first comes into view, remembered
     * under this name. Absent, it is still until `play` is called.
     */
    readonly playId?: string;
}

/** One sticker on screen. */
export interface StickerMounted {
    /** Plays an animated one from its first frame, once. */
    play(): void;
    /** Stops it and puts its first frame back. */
    rest(): void;
    dispose(): void;
}

/**
 * Shows a sticker inside `stage`, whose `data-url` is its address, which may
 * change to another address of the same bytes without anything being drawn
 * again. The stage's parent is marked `data-drawn` once there is a picture.
 */
export function stickerMount(stage: HTMLElement, input: StickerMountInput): StickerMounted {
    const scale = Math.max(1, window.devicePixelRatio);
    const bleed = input.outlined ? STICKER_BLEED : 0;
    const layout: StickerLayout = {
        width: Math.round((input.width + bleed * 2) * scale),
        height: Math.round((input.height + bleed * 2) * scale),
        scale,
        bleed: bleed * scale,
    };
    const source: StickerSource = {
        digest: input.digest,
        url: () => stage.dataset.url ?? "",
    };
    const key = (frame: "first" | "last") =>
        `${input.digest}:${frame}:${String(layout.width)}x${String(layout.height)}:${input.outlined ? "outlined" : "plain"}`;
    let disposed = false;
    /** Which picture or play is on; anything older has been overtaken. */
    let turn = 0;
    let sightEnd: (() => void) | undefined;
    /** Ends the play that is on, in the worker. */
    let playEnd: (() => void) | undefined;

    const begin = (): (() => boolean) => {
        playEnd?.();
        playEnd = undefined;
        const mine = (turn += 1);
        return () => !disposed && mine === turn;
    };
    const place = (node: HTMLElement) => {
        stage.replaceChildren(node);
        stage.parentElement?.setAttribute("data-drawn", "");
    };
    /** Puts a picture up once it can be painted, over what is there until then. */
    const show = async (
        url: string,
        on: () => boolean,
        className: string,
        filter?: string,
    ): Promise<void> => {
        const image = document.createElement("img");
        image.alt = "";
        image.draggable = false;
        image.className = className;
        if (filter !== undefined) image.style.filter = filter;
        image.src = url;
        await image.decode();
        if (on()) place(image);
    };
    /**
     * The browser's own picture, with its outline as a filter: for bytes the
     * page may show but not read, and an engine that cannot decode the frames.
     */
    const ownShow = (url: string, on: () => boolean) =>
        show(
            url,
            on,
            `happy-sticker__own${input.outlined ? " happy-sticker__own--outlined" : ""}`,
            input.outlined ? OWN_FILTER : undefined,
        ).catch(() => undefined);

    const still = async (frame: "first" | "last"): Promise<void> => {
        const on = begin();
        try {
            const url =
                recentTake(drawn, key(frame)) ??
                (await stillDraw(key(frame), await bytesRead(source), frame, layout));
            if (on()) await show(url, on, "happy-sticker__drawn");
        } catch {
            if (on()) await ownShow(source.url(), on);
        }
    };

    const play = async (): Promise<void> => {
        if (!input.animated || disposed) return;
        const on = begin();
        let blob: Blob;
        try {
            blob = await bytesRead(source);
        } catch {
            if (on()) await ownShow(source.url(), on);
            return;
        }
        if (!on()) return;
        const own = () => {
            // An address of its own, so the browser starts it from its first frame.
            const url = URL.createObjectURL(blob);
            void ownShow(url, on).finally(() => URL.revokeObjectURL(url));
        };
        const canvas = document.createElement("canvas");
        canvas.width = layout.width;
        canvas.height = layout.height;
        canvas.className = "happy-sticker__drawn";
        const id = (requests += 1);
        try {
            const offscreen = canvas.transferControlToOffscreen();
            answers.set(id, (response) => {
                if (response.type === "playing") {
                    if (on()) place(canvas);
                    return;
                }
                answers.delete(id);
                if (response.type === "failed") {
                    if (on()) own();
                    return;
                }
                const url = drawnKeep(key("last"), response.picture);
                if (on()) void show(url, on, "happy-sticker__drawn").catch(() => undefined);
            });
            playEnd = () => {
                answers.delete(id);
                workerPost({ type: "stop", id });
            };
            workerPost({ type: "play", id, blob, canvas: offscreen, layout }, [offscreen]);
        } catch {
            answers.delete(id);
            own();
        }
    };

    if (!input.animated || input.playId === undefined) void still("first");
    else if (played.has(input.playId)) void still("last");
    else {
        const { playId } = input;
        void still("first");
        sightEnd = sightWait(stage, () => {
            // With reduced motion it waits for a press, however often it is seen.
            if (disposed || reducedMotionGet()) return;
            playedAdd(playId);
            void play();
        });
    }

    return {
        play() {
            sightEnd?.();
            if (input.playId !== undefined) playedAdd(input.playId);
            void play();
        },
        rest() {
            void still("first");
        },
        dispose() {
            sightEnd?.();
            playEnd?.();
            disposed = true;
        },
    };
}
