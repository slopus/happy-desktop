import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { videoCompress, videoCompressWanted } from "../media/videoCompress.js";
import { UserError } from "../types.js";
import { messagingFileRead, messagingRecordOf } from "./messagingRead.js";
import type { HappyMessagingFile, HappyMessagingFileDigest } from "./messagingTypes.js";

const MIB = 1024 * 1024;
// Below the route limit, and small enough to retransmit without a large pause.
const CHUNK = 8 * MIB;
const POSTER_LIMIT = 5 * MIB;
const IMAGE_EDGE = 1280;
const FILE_LIMIT = 500 * MIB;
const PHOTO_LIMIT = 50 * MIB;

export interface MessagingUploadJob {
    readonly input: File;
    prepared?: { readonly file: File; readonly digest: HappyMessagingFileDigest };
    uploaded?: HappyMessagingFile;
    poster?: Blob | null;
    started: boolean;
}

function withinLimit(file: File): void {
    const photo =
        file.type.startsWith("image/") ||
        /\.(heic|heif|jpe?g|png|gif|webp|avif|bmp|tiff?)$/iu.test(file.name);
    if (file.size === 0) throw new UserError("This file is empty.");
    if (file.size > (photo ? PHOTO_LIMIT : FILE_LIMIT))
        throw new UserError(
            photo ? "Photos can be at most 50 MB." : "Files can be at most 500 MB.",
        );
}

function canvasJpeg(
    source: CanvasImageSource,
    width: number,
    height: number,
    maxEdge: number,
): Promise<Blob> {
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) return Promise.reject(new Error("The image could not be drawn."));
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) =>
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error("The image could not be encoded."))),
            "image/jpeg",
            0.9,
        ),
    );
}

function waitMedia(
    element: HTMLImageElement | HTMLVideoElement,
    event: string,
    signal: AbortSignal,
    start: () => void,
): Promise<void> {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
        const finish = (error?: unknown) => {
            clearTimeout(timer);
            element.removeEventListener(event, ready);
            element.removeEventListener("error", failed);
            signal.removeEventListener("abort", aborted);
            if (error === undefined) resolve();
            else reject(error);
        };
        const ready = () => finish();
        const failed = () => finish(new Error("This browser could not decode the media."));
        const aborted = () => finish(signal.reason);
        const timer = setTimeout(failed, 8000);
        element.addEventListener(event, ready);
        element.addEventListener("error", failed);
        signal.addEventListener("abort", aborted, { once: true });
        start();
    });
}

/** HEIC can be decoded by some host browsers but isn't a web preview format. */
async function jpegIfHeic(file: File, signal: AbortSignal): Promise<File> {
    if (!/\.hei[cf]$/iu.test(file.name) && !/^image\/hei[cf](?:-sequence)?$/iu.test(file.type))
        return file;
    if (typeof document === "undefined") return file;
    const source = URL.createObjectURL(file);
    const image = new Image();
    try {
        await waitMedia(image, "load", signal, () => {
            image.src = source;
        });
        const blob = await canvasJpeg(image, image.naturalWidth, image.naturalHeight, Infinity);
        const name = /\.hei[cf]$/iu.test(file.name)
            ? file.name.replace(/\.hei[cf]$/iu, ".jpg")
            : `${file.name}.jpg`;
        return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
    } catch {
        signal.throwIfAborted();
        return file;
    } finally {
        URL.revokeObjectURL(source);
    }
}

async function posterOf(file: File, signal: AbortSignal): Promise<Blob | undefined> {
    if (typeof document === "undefined") return undefined;
    const video = document.createElement("video");
    const source = URL.createObjectURL(file);
    video.preload = "auto";
    video.muted = true;
    try {
        await waitMedia(video, "loadeddata", signal, () => {
            video.src = source;
        });
        if (!video.videoWidth || !video.videoHeight) return undefined;
        const poster = await canvasJpeg(video, video.videoWidth, video.videoHeight, IMAGE_EDGE);
        return poster.size <= POSTER_LIMIT ? poster : undefined;
    } catch {
        signal.throwIfAborted();
        return undefined;
    } finally {
        video.removeAttribute("src");
        video.load();
        URL.revokeObjectURL(source);
    }
}

async function prepare(
    input: File,
    signal: AbortSignal,
    compressing: (progress: number) => void,
): Promise<NonNullable<MessagingUploadJob["prepared"]>> {
    // A large video is re-encoded smaller first, and only what that settles on
    // is held to the limit: a recording too large to send as it is may fit.
    let file: File;
    if (videoCompressWanted(input)) {
        compressing(0);
        file = await videoCompress(input, { maxBytes: FILE_LIMIT, signal, progress: compressing });
    } else {
        withinLimit(input);
        file = await jpegIfHeic(input, signal);
    }
    withinLimit(file);
    const hash = sha256.create();
    for (let offset = 0; offset < file.size; offset += CHUNK) {
        signal.throwIfAborted();
        hash.update(new Uint8Array(await file.slice(offset, offset + CHUNK).arrayBuffer()));
    }
    signal.throwIfAborted();
    return { file, digest: `sha256:${bytesToHex(hash.digest())}` };
}

type ByteRange = readonly [start: number, end: number];

function uploadAnswer(
    value: unknown,
    digest: HappyMessagingFileDigest,
    total: number,
): HappyMessagingFile | readonly ByteRange[] {
    const answer = messagingRecordOf(value);
    const file = messagingFileRead(answer?.file);
    if (file) return file;
    const upload = messagingRecordOf(answer?.upload);
    if (upload?.digest !== digest || upload.total !== total || !Array.isArray(upload.received))
        throw new UserError("The server returned invalid upload progress.");
    const received: ByteRange[] = [];
    for (const pair of upload.received) {
        if (!Array.isArray(pair) || pair.length !== 2)
            throw new UserError("The server returned an invalid byte range.");
        const [start, end] = pair;
        if (
            typeof start !== "number" ||
            typeof end !== "number" ||
            !Number.isSafeInteger(start) ||
            !Number.isSafeInteger(end) ||
            start < 0 ||
            end < start ||
            end >= total
        )
            throw new UserError("The server returned an invalid byte range.");
        received.push([start, end]);
    }
    received.sort((left, right) => left[0] - right[0]);
    const merged: ByteRange[] = [];
    for (const [start, end] of received) {
        const last = merged.at(-1);
        if (last && start <= last[1] + 1)
            merged[merged.length - 1] = [last[0], Math.max(last[1], end)];
        else merged.push([start, end]);
    }
    return merged;
}

function complete(answer: HappyMessagingFile | readonly ByteRange[]): answer is HappyMessagingFile {
    return "kind" in answer;
}

/** The first missing interval, bounded by both the next stored interval and the chunk limit. */
function nextChunk(received: readonly ByteRange[], total: number): ByteRange | undefined {
    let start = 0;
    for (const [from, to] of received) {
        if (from > start) return [start, Math.min(from - 1, start + CHUNK - 1)];
        start = to + 1;
    }
    return start < total ? [start, Math.min(total - 1, start + CHUNK - 1)] : undefined;
}

export function messagingUploadRetryable(error: unknown): boolean {
    return (
        (error instanceof UserError &&
            (error.code === "offline" || error.code === "upload_processing")) ||
        (error instanceof HappyCloudRequestRefusal &&
            (error.status === 408 || error.status === 429 || error.status >= 500))
    );
}

export async function messagingUploadRun(options: {
    request: HappyCloudRequest;
    channelPath: string;
    job: MessagingUploadJob;
    signal: AbortSignal;
    /** How much of a large video has been re-encoded, 0 to 1, before any of it is sent. */
    compressing: (progress: number) => void;
    progress: (sent: number, total: number) => void;
}): Promise<HappyMessagingFile> {
    const { request, channelPath, job, signal, progress } = options;
    job.prepared ??= await prepare(job.input, signal, options.compressing);
    const { file, digest } = job.prepared;
    const uploadPath = `${channelPath}/uploads/${encodeURIComponent(digest)}?${new URLSearchParams({ name: file.name })}`;
    const total = file.size;
    const put = async (body: Blob, contentRange: string) => {
        signal.throwIfAborted();
        return uploadAnswer(
            await request(
                "PUT",
                uploadPath,
                body,
                {
                    "content-type": "application/octet-stream",
                    "content-range": contentRange,
                },
                signal,
            ),
            digest,
            total,
        );
    };
    if (!job.uploaded) {
        let answer: HappyMessagingFile | readonly ByteRange[] = [];
        if (job.started) {
            try {
                answer = await put(new Blob(), `bytes */${total}`);
            } catch (error) {
                if (!(error instanceof HappyCloudRequestRefusal) || error.status !== 404)
                    throw error;
            }
        }
        job.started = true;
        while (!complete(answer)) {
            const sent = answer.reduce((sum, [from, to]) => sum + to - from + 1, 0);
            progress(sent, total);
            const range = nextChunk(answer, total);
            if (!range) {
                answer = await put(new Blob(), `bytes */${total}`);
                if (!complete(answer))
                    throw new UserError(
                        "The server has not finished processing this file.",
                        "upload_processing",
                    );
                break;
            }
            const [from, to] = range;
            const next = await put(file.slice(from, to + 1), `bytes ${from}-${to}/${total}`);
            if (!complete(next) && !next.some(([start, end]) => start <= from && end >= to))
                throw new UserError("The server didn’t acknowledge the uploaded chunk.");
            answer = next;
        }
        job.uploaded = answer;
    }
    progress(total, total);
    const uploaded = job.uploaded;
    if (uploaded.kind === "video" && !uploaded.video.poster)
        return messagingUploadPosterSend({ request, channelPath, job, signal });
    return uploaded;
}

/**
 * Makes the poster of an uploaded recording from its local file and sends it.
 * A recording is posted with its poster, which is what gives its tile a
 * picture and a shape before any of it plays, so one that cannot be made
 * rejects.
 */
export async function messagingUploadPosterSend(options: {
    request: HappyCloudRequest;
    channelPath: string;
    job: MessagingUploadJob;
    signal: AbortSignal;
}): Promise<HappyMessagingFile> {
    const { request, channelPath, job, signal } = options;
    const uploaded = job.uploaded;
    if (!job.prepared || uploaded?.kind !== "video")
        throw new UserError("This video has not been uploaded.");
    job.poster ??= (await posterOf(job.prepared.file, signal)) ?? null;
    if (!job.poster)
        throw new UserError(
            "A preview of this video could not be made, so it can’t be sent.",
            "upload_poster_missing",
        );
    const answer = messagingRecordOf(
        await request(
            "PUT",
            `${channelPath}/uploads/${encodeURIComponent(uploaded.digest)}/poster`,
            job.poster,
            { "content-type": "image/jpeg" },
            signal,
        ),
    );
    const updated = messagingFileRead(answer?.file);
    if (!updated || updated.kind !== "video" || updated.digest !== uploaded.digest)
        throw new UserError("The server returned an invalid video poster.");
    job.uploaded = updated;
    return updated;
}
