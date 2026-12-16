/**
 * What a host's engine can take from a page it draws: a picture of it as it
 * is on screen, and one frame after another for a recording.
 *
 * Only the engine can read a guest's pixels, so the host supplies this and
 * the reusable surfaces own everything after it: when to take a picture, how
 * frames become a video, and what the files are called.
 */
export interface PageCapture {
    /** The page as it is drawn now, as a PNG. */
    pageScreenshot(): Promise<Blob>;
    /**
     * One frame of the page, as cheaply as the engine can give it: a recording
     * asks for these as fast as they arrive. Rejects once the page is gone.
     */
    pageFrame(): Promise<ImageBitmap>;
}

/** A recording under way; stopping it gives the video it made. */
export interface PageRecording {
    /** Ends the recording and gives the video, or rejects when it caught no frame. */
    stop(): Promise<File>;
}

/** The longest a recording runs before it stops on its own, so memory stays bounded. */
const RECORDING_LIMIT_MS = 5 * 60_000;
/** Frames a recording asks for each second, at most. */
const RECORDING_FPS = 15;
/** A recording's widest side, in pixels; a larger page is scaled down to it. */
const RECORDING_MAX_SIDE = 1920;

/** MP4 where the engine records it, which every player opens; WebM otherwise. */
const RECORDING_TYPES = [
    { mime: "video/mp4;codecs=avc1", extension: "mp4" },
    { mime: "video/webm;codecs=vp9", extension: "webm" },
    { mime: "video/webm", extension: "webm" },
] as const;

/** `2026-12-14 at 10.42.07`, the local time a capture was taken, as file names say it. */
function captureStamp(at: Date): string {
    const two = (value: number) => String(value).padStart(2, "0");
    return `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())} at ${two(at.getHours())}.${two(at.getMinutes())}.${two(at.getSeconds())}`;
}

/** Takes a picture of the page, as a PNG file named for when it was taken. */
export async function pageScreenshotTake(capture: PageCapture): Promise<File> {
    const at = new Date();
    const blob = await capture.pageScreenshot();
    return new File([blob], `Screenshot ${captureStamp(at)}.png`, {
        type: "image/png",
        lastModified: at.getTime(),
    });
}

/**
 * Starts recording the page: frames are drawn into a canvas as the engine
 * gives them, and the canvas is what is recorded. The first frame decides the
 * video's size; a page resized afterwards is fitted into it. `ended` is told
 * when the recording stops on its own, because the page went away or it ran
 * as long as a recording may; `stop` then gives what it caught.
 */
export function pageRecordingStart(capture: PageCapture, ended: () => void): PageRecording {
    const at = new Date();
    const type =
        RECORDING_TYPES.find((candidate) => MediaRecorder.isTypeSupported(candidate.mime)) ??
        RECORDING_TYPES[RECORDING_TYPES.length - 1]!;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const chunks: Blob[] = [];
    let recorder: MediaRecorder | undefined;
    let running = true;
    let finished: (() => void) | undefined;
    const done = new Promise<void>((resolve) => (finished = resolve));
    const limit = setTimeout(() => void finish(), RECORDING_LIMIT_MS);

    const draw = (frame: ImageBitmap): void => {
        if (!context) return;
        if (!recorder) {
            const scale = Math.min(1, RECORDING_MAX_SIDE / Math.max(frame.width, frame.height));
            // Encoders want even sides.
            canvas.width = Math.max(2, Math.round((frame.width * scale) / 2) * 2);
            canvas.height = Math.max(2, Math.round((frame.height * scale) / 2) * 2);
        }
        const scale = Math.min(canvas.width / frame.width, canvas.height / frame.height);
        const width = frame.width * scale;
        const height = frame.height * scale;
        context.fillStyle = "#000";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(
            frame,
            (canvas.width - width) / 2,
            (canvas.height - height) / 2,
            width,
            height,
        );
        frame.close();
        if (!recorder) {
            recorder = new MediaRecorder(canvas.captureStream(RECORDING_FPS), {
                mimeType: type.mime,
            });
            recorder.addEventListener("dataavailable", (event) => {
                if (event.data.size > 0) chunks.push(event.data);
            });
            recorder.addEventListener("stop", () => finished?.());
            recorder.start(1000);
        }
    };

    const finish = async (own = true): Promise<void> => {
        if (!running) return done;
        running = false;
        clearTimeout(limit);
        if (own) ended();
        if (recorder && recorder.state !== "inactive") recorder.stop();
        else finished?.();
        return done;
    };

    // The next frame is asked for while this one is drawn, so the engine's
    // capture and the drawing overlap instead of adding up. A request that
    // fails while nobody awaits it yet is still answered, by the loop.
    const frameAsk = (): Promise<ImageBitmap> => {
        const frame = capture.pageFrame();
        frame.catch(() => undefined);
        return frame;
    };
    const loop = async (): Promise<void> => {
        let next = frameAsk();
        while (running) {
            const started = performance.now();
            let frame: ImageBitmap;
            try {
                frame = await next;
            } catch {
                // The page is gone: what was caught so far is the recording.
                await finish();
                return;
            }
            next = frameAsk();
            if (running) draw(frame);
            else frame.close();
            const wait = 1000 / RECORDING_FPS - (performance.now() - started);
            if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        }
        // The frame asked for last is nobody's.
        next.then(
            (frame) => frame.close(),
            () => undefined,
        );
    };
    void loop();

    return {
        async stop() {
            await finish(false);
            if (chunks.length === 0) throw new Error("The recording caught no frames.");
            const mime = type.mime.split(";")[0]!;
            return new File(
                [new Blob(chunks, { type: mime })],
                `Recording ${captureStamp(at)}.${type.extension}`,
                { type: mime, lastModified: at.getTime() },
            );
        },
    };
}
