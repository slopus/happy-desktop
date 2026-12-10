import { UserError } from "../types.js";
import type { VideoCompressReply, VideoCompressRequest } from "./videoCompressProtocol.js";
import { videoCompressSettings } from "./videoCompressSettings.js";

const MIB = 1024 * 1024;

/** Video files by name, for a pick or a drop whose type the browser left empty. */
const VIDEO_NAME = /\.(?:mp4|m4v|mov|webm|mkv)$/iu;

type VideoCompressed = Extract<VideoCompressReply, { type: "compressed" }>;

/** Whether a file is a video large enough to be re-encoded smaller before it is sent. */
export function videoCompressWanted(file: File): boolean {
    return (
        file.size > videoCompressSettings.minBytes &&
        (file.type.startsWith("video/") || VIDEO_NAME.test(file.name))
    );
}

/** The size limit as a person reads it; the limits are in MiB, so a file Finder calls 500 MB fits. */
export function videoCompressLimitLabel(maxBytes: number): string {
    return `${String(Math.round(maxBytes / MIB))} MB`;
}

/**
 * Runs the worker once and answers what it wrote. The worker is ended however
 * this settles, and it is held to a time limit: one to read the video and
 * begin, one for the whole video by its length, and one for going quiet.
 */
function videoCompressRun(
    file: File,
    maxBytes: number,
    signal: AbortSignal,
    progress: (fraction: number) => void,
): Promise<VideoCompressed> {
    signal.throwIfAborted();
    if (typeof Worker === "undefined")
        return Promise.reject(new Error("This browser cannot run the video encoder."));
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL("./videoCompressWorker.ts", import.meta.url), {
            type: "module",
            name: "video-compress",
        });
        const timers = new Set<ReturnType<typeof setTimeout>>();
        const limit = (ms: number, reason: string) => {
            const timer = setTimeout(() => finish(new Error(reason)), ms);
            timers.add(timer);
            return timer;
        };
        let deadline = limit(
            videoCompressSettings.startTimeoutMs,
            "The video took too long to open.",
        );
        let stall: ReturnType<typeof setTimeout> | undefined;
        const stallReset = () => {
            if (stall !== undefined) {
                clearTimeout(stall);
                timers.delete(stall);
            }
            stall = limit(
                videoCompressSettings.stallTimeoutMs,
                "The video stopped making progress.",
            );
        };
        const aborted = () => finish(signal.reason);
        const finish = (error: unknown, value?: VideoCompressed) => {
            for (const timer of timers) clearTimeout(timer);
            timers.clear();
            signal.removeEventListener("abort", aborted);
            worker.onmessage = null;
            worker.onerror = null;
            worker.terminate();
            if (value) resolve(value);
            else reject(error);
        };
        signal.addEventListener("abort", aborted, { once: true });
        worker.onmessage = (event: MessageEvent<VideoCompressReply>) => {
            const reply = event.data;
            switch (reply.type) {
                case "started":
                    clearTimeout(deadline);
                    timers.delete(deadline);
                    deadline = limit(
                        Math.max(
                            videoCompressSettings.timeoutMinMs,
                            reply.duration * videoCompressSettings.timeoutMsPerSecond,
                        ),
                        "The video took too long to make smaller.",
                    );
                    stallReset();
                    return;
                case "progress":
                    stallReset();
                    progress(reply.progress);
                    return;
                case "compressed":
                    finish(undefined, reply);
                    return;
                case "failed":
                    finish(new Error(reply.reason));
            }
        };
        worker.onerror = (event) => {
            event.preventDefault();
            finish(new Error(event.message || "The video encoder stopped."));
        };
        worker.postMessage({ file, maxBytes } satisfies VideoCompressRequest);
    });
}

/**
 * The file to send in place of a large video: a smaller re-encoding of it,
 * long edge at most 1920 pixels and at most 30 frames a second, or the video
 * itself when that could not be made or came out no smaller. The work runs in
 * a worker and stops when `signal` aborts, rejecting with its reason.
 *
 * Rejects with a `UserError` only when nothing fits: the video could not be
 * made smaller and is itself over `maxBytes`.
 */
export async function videoCompress(
    file: File,
    options: {
        readonly maxBytes: number;
        readonly signal: AbortSignal;
        /** The share done, 0 to 1, at most once a percent. */
        readonly progress?: (fraction: number) => void;
    },
): Promise<File> {
    const { maxBytes, signal } = options;
    let compressed: VideoCompressed | undefined;
    try {
        compressed = await videoCompressRun(
            file,
            maxBytes,
            signal,
            options.progress ?? (() => undefined),
        );
    } catch (error) {
        signal.throwIfAborted();
        console.warn("The video was not made smaller; the original goes if it fits.", error);
    }
    if (compressed && compressed.file.size < file.size && compressed.file.size <= maxBytes) {
        console.info(
            `Video compressed: ${String(file.size)} → ${String(compressed.file.size)} bytes, ${compressed.codec} ${String(compressed.width)}×${String(compressed.height)} at ${String(compressed.bitrate)} bit/s.`,
        );
        const extension = compressed.container === "mp4" ? ".mp4" : ".webm";
        const stem = file.name.replace(/\.[^./\\]+$/u, "") || "video";
        return new File([compressed.file], `${stem}${extension}`, {
            type: compressed.container === "mp4" ? "video/mp4" : "video/webm",
            lastModified: file.lastModified,
        });
    }
    if (file.size <= maxBytes) return file;
    throw new UserError(
        `This video is over ${videoCompressLimitLabel(maxBytes)} and couldn’t be made smaller to fit.`,
        "attachment_too_large",
    );
}
