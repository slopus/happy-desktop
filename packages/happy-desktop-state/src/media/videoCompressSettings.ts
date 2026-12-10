const MIB = 1024 * 1024;

/** One codec a large video may be re-encoded to, in the order they are tried. */
export interface VideoCompressCodec {
    /** The codec as mediabunny names it. */
    readonly codec: "hevc" | "avc" | "vp9";
    /** The container it is written in: MP4 holds HEVC and H.264, WebM holds VP9. */
    readonly container: "mp4" | "webm";
    /** Bits per second for a 1920 × 1080 frame; smaller frames get proportionally fewer. */
    readonly bitrate1080p: number;
}

/**
 * Everything that decides how a large video is made smaller before it is sent,
 * in one place to tune. A screen recording is mostly still text with bursts of
 * motion, and these rates keep that text sharp at 1080p.
 */
export const videoCompressSettings = {
    /** A video larger than this is re-encoded before it is sent; a smaller one goes as it is. */
    minBytes: 100 * MIB,
    /** The longest edge of the re-encoded frame, in pixels; a smaller frame keeps its size. */
    longEdge: 1920,
    /** The highest frame rate kept; a faster video is brought down to it. */
    maxFrameRate: 30,
    /**
     * Tried in order, each first on hardware and then on any encoder. H.264
     * comes first because it plays everywhere the file is sent; HEVC is
     * smaller for its quality but not every player decodes it, and VP9 is
     * what a browser without either still encodes.
     */
    codecs: [
        { codec: "avc", container: "mp4", bitrate1080p: 4_000_000 },
        { codec: "hevc", container: "mp4", bitrate1080p: 2_500_000 },
        { codec: "vp9", container: "webm", bitrate1080p: 3_000_000 },
    ] satisfies readonly VideoCompressCodec[] as readonly VideoCompressCodec[],
    /** The lowest video bitrate any frame size is given, however small. */
    minBitrate: 500_000,
    /** Audio's bitrate when it has to be re-encoded, and its estimate when it is copied. */
    audioBitrate: 128_000,
    /** The share of the size limit the result aims for, leaving room for the container. */
    sizeHeadroom: 0.95,
    /** How long the work may take to read the video and begin, in milliseconds. */
    startTimeoutMs: 2 * 60_000,
    /** How long the work may take in all, in milliseconds per second of video, with a floor below. */
    timeoutMsPerSecond: 3_000,
    timeoutMinMs: 10 * 60_000,
    /** How long the work may go without making progress before it is given up. */
    stallTimeoutMs: 2 * 60_000,
} as const;
