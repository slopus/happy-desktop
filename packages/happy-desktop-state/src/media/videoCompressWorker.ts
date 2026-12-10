/**
 * Re-encodes one large video smaller, inside a dedicated worker.
 *
 * Only container reading and writing happens here, in mediabunny's plain
 * TypeScript; the frames themselves are decoded and encoded by the browser's
 * own WebCodecs, in its sandboxed media stack. The video is read a slice at a
 * time from the file it came in and written out as blob parts, so neither the
 * source nor the result is ever held in this worker's memory whole. The page
 * that started it ends it by terminating it, which stops every decoder and
 * encoder with it.
 */
import {
    BlobSource,
    canEncodeVideo,
    Conversion,
    CustomVideoEncoder,
    EncodedPacket,
    Input,
    MATROSKA,
    MP4,
    Mp4OutputFormat,
    Output,
    QTFF,
    Quality,
    registerEncoder,
    StreamTarget,
    WEBM,
    WebMOutputFormat,
    type ConversionAudioOptions,
    type InputAudioTrack,
    type StreamTargetChunk,
    type VideoCodec,
    type VideoSample,
} from "mediabunny";
import type { VideoCompressReply, VideoCompressRequest } from "./videoCompressProtocol.js";
import { videoCompressSettings, type VideoCompressCodec } from "./videoCompressSettings.js";

interface VideoCompressScope {
    onmessage: ((event: MessageEvent<VideoCompressRequest>) => void) | null;
    postMessage(message: VideoCompressReply): void;
}

const scope = globalThis as unknown as VideoCompressScope;

function even(value: number): number {
    return Math.max(2, Math.round(value / 2) * 2);
}

/** The frame the video is brought down to: its own shape, its long edge at most the setting. */
function frameOf(width: number, height: number): { width: number; height: number } {
    const scale = Math.min(1, videoCompressSettings.longEdge / Math.max(width, height));
    return { width: even(width * scale), height: even(height * scale) };
}

/** A codec's rate for this frame: its 1080p rate, scaled by the frame's share of 1080p's pixels. */
function bitrateOf(codec: VideoCompressCodec, width: number, height: number): number {
    const share = Math.min(1, (width * height) / (1920 * 1080));
    return Math.max(videoCompressSettings.minBitrate, Math.round(codec.bitrate1080p * share));
}

/**
 * The first codec of the settings this browser encodes at this size: first
 * among those it encodes on hardware, then among any it encodes at all.
 */
async function codecChoose(
    width: number,
    height: number,
    frameRate: number,
): Promise<VideoCompressCodec | undefined> {
    for (const hardwareAcceleration of ["prefer-hardware", "no-preference"] as const)
        for (const codec of videoCompressSettings.codecs)
            if (
                await canEncodeVideo(codec.codec, {
                    width,
                    height,
                    frameRate,
                    quality: new Quality({ bitrate: bitrateOf(codec, width, height) }),
                    hardwareAcceleration,
                })
            )
                return codec;
    return undefined;
}

/** The frame the browser's own encoder scales to, while a conversion lets it. */
let encoderScale: { readonly width: number; readonly height: number } | undefined;

/**
 * The browser's VideoEncoder, configured at the smaller frame and handed each
 * decoded frame at full size: the browser scales as it encodes, which is
 * several times cheaper than drawing every frame onto a canvas first. It takes
 * over from mediabunny's own encoder only while `encoderScale` is set.
 */
class ScalingVideoEncoder extends CustomVideoEncoder {
    static override supports(_codec: VideoCodec, config: VideoEncoderConfig): boolean {
        return (
            encoderScale !== undefined &&
            (config.width !== encoderScale.width || config.height !== encoderScale.height)
        );
    }

    private encoder: VideoEncoder | undefined;

    init(): void {
        if (encoderScale === undefined) throw new Error("No frame size to scale to.");
        const { displayWidth: _width, displayHeight: _height, ...config } = this.config;
        this.encoder = new VideoEncoder({
            output: (chunk, meta) => this.onPacket(EncodedPacket.fromEncodedChunk(chunk), meta),
            error: (error) => this.onError(error),
        });
        this.encoder.configure({ ...config, ...encoderScale });
    }

    async encode(sample: VideoSample, options: VideoEncoderEncodeOptions): Promise<void> {
        const encoder = this.encoder;
        if (encoder === undefined) throw new Error("The encoder is not ready.");
        const frame = sample.toVideoFrame();
        try {
            encoder.encode(frame, options);
        } finally {
            frame.close();
        }
        while (encoder.encodeQueueSize > 8)
            await new Promise((resolve) =>
                encoder.addEventListener("dequeue", resolve, { once: true }),
            );
    }

    async flush(): Promise<void> {
        await this.encoder?.flush();
    }

    close(): void {
        if (this.encoder !== undefined && this.encoder.state !== "closed") this.encoder.close();
    }
}

registerEncoder(ScalingVideoEncoder);

/**
 * Where the encoded file goes: a blob built of the blobs before it, so its
 * bytes move into the browser's blob storage as they are written instead of
 * staying in this worker. mediabunny writes mostly in order and comes back
 * only to patch a few header bytes, which a blob takes as slices around them.
 */
function blobTarget(): { readonly target: StreamTarget; result(): Blob } {
    let blob = new Blob([]);
    const writable = new WritableStream<StreamTargetChunk>({
        write({ data, position }) {
            const end = position + data.byteLength;
            blob =
                position >= blob.size
                    ? new Blob([blob, new Uint8Array(position - blob.size), data])
                    : new Blob([
                          blob.slice(0, position),
                          data,
                          blob.slice(Math.min(end, blob.size)),
                      ]);
        },
    });
    return {
        target: new StreamTarget(writable, { chunked: true, chunkSize: 16 * 1024 * 1024 }),
        result: () => blob,
    };
}

async function compress(request: VideoCompressRequest): Promise<void> {
    if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined")
        throw new Error("This browser cannot re-encode video.");
    const input = new Input({
        source: new BlobSource(request.file),
        formats: [MP4, QTFF, WEBM, MATROSKA],
    });
    try {
        await convert(request, input);
    } finally {
        input.dispose();
    }
}

async function convert(request: VideoCompressRequest, input: Input): Promise<void> {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error("The file holds no video this app can read.");
    const duration = await input.computeDuration();
    if (!(duration > 0)) throw new Error("The video has no length.");
    scope.postMessage({ type: "started", duration });

    const frame = frameOf(await video.getDisplayWidth(), await video.getDisplayHeight());
    // A prefix of the packets is enough to tell 60 frames a second from 30.
    const sourceRate = (await video.computePacketStats(240)).averagePacketRate;
    const frameRate =
        Number.isFinite(sourceRate) && sourceRate > videoCompressSettings.maxFrameRate + 0.5
            ? videoCompressSettings.maxFrameRate
            : undefined;
    const codec = await codecChoose(
        frame.width,
        frame.height,
        frameRate ?? Math.min(sourceRate || 30, videoCompressSettings.maxFrameRate),
    );
    if (!codec) throw new Error("No video encoder is available here.");

    // The audio is copied as it is, unless WebM cannot hold it; either way it
    // takes its share of the size limit before the video is given the rest.
    const audioTracks = await input.getAudioTracks();
    let audioBitrate = 0;
    for (const track of audioTracks)
        audioBitrate +=
            codec.container === "webm"
                ? videoCompressSettings.audioBitrate
                : ((await track.getAverageBitrate()) ?? videoCompressSettings.audioBitrate);
    const budget =
        (request.maxBytes * videoCompressSettings.sizeHeadroom * 8) / duration - audioBitrate;
    const bitrate = Math.max(
        videoCompressSettings.minBitrate,
        Math.min(bitrateOf(codec, frame.width, frame.height), Math.floor(budget)),
    );

    // A video already at or under the rate it would be given cannot come out
    // meaningfully smaller, and the original is sent without the wait.
    if ((request.file.size * 8) / duration <= (bitrate + audioBitrate) * 1.05)
        throw new Error("The video is already about as small as it would be made.");

    // The browser's encoder scales a frame it is handed only as it stands:
    // one turned by its metadata or with stretched pixels is drawn upright
    // and square by mediabunny instead, and so is any video whose encoder
    // turns out not to scale after all.
    const upright =
        (await video.getRotation()) === 0 &&
        (await video.getCodedWidth()) === (await video.getSquarePixelWidth()) &&
        (await video.getCodedHeight()) === (await video.getSquarePixelHeight());
    const scaled =
        upright &&
        (frame.width !== (await video.getCodedWidth()) ||
            frame.height !== (await video.getCodedHeight()));
    const plan = { codec, frame, frameRate, bitrate };
    let file: Blob;
    if (scaled)
        try {
            file = await encode(input, plan, true);
        } catch (error) {
            console.warn("Encoder-side scaling failed; drawing frames instead.", error);
            file = await encode(input, plan, false);
        }
    else file = await encode(input, plan, false);
    scope.postMessage({
        type: "compressed",
        file,
        container: codec.container,
        codec: codec.codec,
        width: frame.width,
        height: frame.height,
        bitrate,
    });
}

/** Writes the whole video once, at the plan's codec, size, rate and bitrate, and answers the file. */
async function encode(
    input: Input,
    plan: {
        readonly codec: VideoCompressCodec;
        readonly frame: { readonly width: number; readonly height: number };
        readonly frameRate: number | undefined;
        readonly bitrate: number;
    },
    scaled: boolean,
): Promise<Blob> {
    const { codec, frame, frameRate, bitrate } = plan;
    const { target, result } = blobTarget();
    const output = new Output({
        format:
            codec.container === "mp4"
                ? new Mp4OutputFormat({ fastStart: false })
                : new WebMOutputFormat(),
        target,
    });
    const audio = async (track: InputAudioTrack): Promise<ConversionAudioOptions> => {
        if (codec.container === "mp4") return {};
        const source = await track.getCodec();
        return source === "opus" || source === "vorbis"
            ? {}
            : {
                  codec: "opus",
                  quality: new Quality({ bitrate: videoCompressSettings.audioBitrate }),
              };
    };
    const conversion = await Conversion.init({
        input,
        output,
        video: {
            ...(scaled ? {} : { ...frame, fit: "contain" as const }),
            ...(frameRate === undefined ? {} : { frameRate }),
            codec: codec.codec,
            quality: new Quality({ bitrate }),
            forceTranscode: true,
        },
        audio,
        showWarnings: false,
    });
    // A track left behind would be a recording sent without its sound.
    const lost = conversion.discardedTracks.filter(
        ({ track }) => track.isVideoTrack() || track.isAudioTrack(),
    );
    if (!conversion.isValid || lost.length > 0)
        throw new Error(
            `The video could not be re-encoded (${lost.map(({ reason }) => reason).join(", ") || "no track to write"}).`,
        );
    let reported = -1;
    conversion.onProgress = (progress) => {
        const step = Math.floor(progress * 100);
        if (step === reported) return;
        reported = step;
        scope.postMessage({ type: "progress", progress: step / 100 });
    };
    encoderScale = scaled ? frame : undefined;
    try {
        await conversion.execute();
    } finally {
        encoderScale = undefined;
    }
    return result();
}

scope.onmessage = (event) => {
    scope.onmessage = null;
    compress(event.data).catch((error: unknown) =>
        scope.postMessage({
            type: "failed",
            reason: error instanceof Error ? error.message : String(error),
        }),
    );
};
