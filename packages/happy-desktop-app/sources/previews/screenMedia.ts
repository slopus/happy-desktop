import { Duration } from "@moq/clock";
import * as Catalog from "@moq/hang/catalog";
import * as Container from "@moq/hang/container";
import * as Json from "@moq/json";
import * as Moq from "@moq/net";
import { Signal } from "@moq/signals";
import {
    HAPPY_CALL_FRAME_SCHEME,
    UserError,
    type HappyPreviewRelay,
    type HappyPreviewScreenHostStats,
    type HappyPreviewScreenMediaOpen,
} from "happy-desktop-state";
import type { ScreenPreviewStage } from "happy-desktop-ui";
import {
    callFrameKeyImport,
    callFrameOpen,
    callFrameSeal,
    callFrameSenderKey,
} from "../calls/callFrameCrypto";
import workletUrl from "./screenAudio.worklet.ts?worker&url";
import {
    SCREEN_HID_USAGES,
    screenInputBatchEncode,
    screenInputTextEvents,
    type ScreenInputEvent,
} from "./screenInput";

/*
 * A screen preview's media: happy-stream-v1 (happy-supervisor docs/screens.md)
 * over the shared MoQ relay. It subscribes to the host's broadcast, decodes
 * the simulcast ladder with WebCodecs and presents only the newest frame,
 * draws the host's cursor itself, plays the audio through a small ring, and
 * publishes this viewer's broadcast: sealed input batches, feedback and
 * clock pings. Everything but the catalog is sealed with happy-calls-frame-v1.
 */

const SAMPLE_RATE = 48_000;
/** Input batches go out at most this often, or at once for a button or a key. */
const INPUT_INTERVAL_MS = 4;
/** `Held` goes out at least this often while the person controls. */
const HELD_INTERVAL_MS = 1_000;
/** Pings come this often for the first `PING_FAST_FOR_MS`, then every `PING_SLOW_MS`. */
const PING_FAST_MS = 500;
const PING_FAST_FOR_MS = 5_000;
const PING_SLOW_MS = 5_000;
/** The clock keeps the lowest round trip of this many samples. */
const CLOCK_SAMPLES = 10;
/** Frames queued in the decoder beyond this are dropped until the next IDR. */
const DECODE_QUEUE_MAX = 2;
/** A layer switch that has not reached its new layer's first group by then is abandoned. */
const SWITCH_TIMEOUT_MS = 3_000;
/** How long the stream plays clean, with room above, before it moves up the ladder. */
const UP_CLEAN_MS = 10_000;
/** How long the panel must want fewer pixels before the stream moves down to fit it. */
const FIT_DOWN_MS = 3_000;
/** A broadcast that is not there, or ended, is asked for again after this, doubling. */
const BROADCAST_RETRY_MIN_MS = 500;
const BROADCAST_RETRY_MAX_MS = 8_000;
/** The shapes a viewer keeps: the 32 of a group, and a few it saw before. */
const SHAPES_KEPT = 64;

/** One ladder layer the catalog declares. */
interface Rendition {
    /** `N` of `video/N`, 0 the sharpest. */
    readonly layer: number;
    readonly track: string;
    /** The real `avc3.PPCCLL`, given to the decoder unchanged. */
    readonly codec: string;
    readonly width: number;
    readonly height: number;
}

interface ScreenCatalog {
    /** Sharpest first. */
    readonly video: readonly Rendition[];
    readonly audio: { readonly track: string } | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);
const sealed = (rendition: Record<string, unknown>): boolean =>
    rendition.encryption === HAPPY_CALL_FRAME_SCHEME &&
    isRecord(rendition.container) &&
    rendition.container.kind === "legacy";

/**
 * Reads a happy-stream-v1 catalog. Only sealed legacy renditions are kept:
 * an unsealed one is refused, as calls refuse unsealed audio.
 */
const catalogSchema: Json.Schema<ScreenCatalog> = {
    parse(value) {
        if (!isRecord(value) || value.happyStream !== 1)
            throw new Error("Not a happy-stream-v1 catalog.");
        const video: Rendition[] = [];
        const videoRenditions = isRecord(value.video) ? value.video.renditions : undefined;
        if (isRecord(videoRenditions))
            for (const [name, rendition] of Object.entries(videoRenditions)) {
                const layer = /^video\/(\d)$/u.exec(name)?.[1];
                if (layer === undefined || !isRecord(rendition) || !sealed(rendition)) continue;
                const codec = rendition.codec;
                if (typeof codec !== "string" || !codec.startsWith("avc3.")) continue;
                const track = typeof rendition.track === "string" ? rendition.track : name;
                video.push({
                    layer: Number(layer),
                    track,
                    codec,
                    width: typeof rendition.codedWidth === "number" ? rendition.codedWidth : 0,
                    height: typeof rendition.codedHeight === "number" ? rendition.codedHeight : 0,
                });
            }
        video.sort((left, right) => left.layer - right.layer);
        const audioRenditions = isRecord(value.audio) ? value.audio.renditions : undefined;
        const audioRendition = isRecord(audioRenditions) ? audioRenditions.audio : undefined;
        const audio =
            isRecord(audioRendition) && sealed(audioRendition) && audioRendition.codec === "opus"
                ? {
                      track:
                          typeof audioRendition.track === "string" ? audioRendition.track : "audio",
                  }
                : null;
        return { video, audio };
    },
};

/*
 * The stage each screen preview draws on, set by its panel. The store opens
 * the media before the panel has drawn, and a panel moved to another pane
 * hands over a new stage, so the media follows whichever is current.
 */
const stages = new Map<string, ScreenPreviewStage>();
const stageWatchers = new Map<string, Set<(stage: ScreenPreviewStage | undefined) => void>>();

/** Sets, or clears, the stage a screen preview's media draws on and reads input from. */
export function screenPreviewStageSet(previewId: string, stage: ScreenPreviewStage | null): void {
    if (stage === null) stages.delete(previewId);
    else stages.set(previewId, stage);
    for (const watcher of stageWatchers.get(previewId) ?? []) watcher(stage ?? undefined);
}

function stageWatch(
    previewId: string,
    watcher: (stage: ScreenPreviewStage | undefined) => void,
): () => void {
    let watchers = stageWatchers.get(previewId);
    if (!watchers) {
        watchers = new Set();
        stageWatchers.set(previewId, watchers);
    }
    watchers.add(watcher);
    watcher(stages.get(previewId));
    return () => {
        watchers.delete(watcher);
        if (watchers.size === 0) stageWatchers.delete(previewId);
    };
}

/** Whether an Annex B access unit holds an IDR slice (NAL type 5). */
function annexBKeyframe(data: Uint8Array): boolean {
    for (let index = 0; index + 3 < data.length; index++) {
        if (data[index] !== 0 || data[index + 1] !== 0) continue;
        const start =
            data[index + 2] === 1
                ? index + 3
                : data[index + 2] === 0 && data[index + 3] === 1
                  ? index + 4
                  : -1;
        if (start < 0 || start >= data.length) continue;
        if ((data[start]! & 0x1f) === 5) return true;
        index = start;
    }
    return false;
}

const viewerMicros = (): number => Math.floor(performance.now() * 1_000);
const sleep = (ms: number, signal: AbortSignal): Promise<void> =>
    new Promise((resolve) => {
        const done = (): void => {
            clearTimeout(timer);
            signal.removeEventListener("abort", done);
            resolve();
        };
        const timer = setTimeout(done, ms);
        signal.addEventListener("abort", done, { once: true });
    });
const mean = (values: readonly number[]): number =>
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * One track of this viewer's broadcast: each message sealed under the next
 * counter and written as its own group, in order. Counters start at the Unix
 * time in microseconds, so a reopened viewer never reuses a nonce.
 */
class ViewerTrack {
    private counter = BigInt(Date.now()) * 1_000n;
    private lastTimestamp = 0;
    private chain: Promise<void> = Promise.resolve();
    private closed = false;

    constructor(
        private readonly track: Moq.Track.Producer,
        private readonly key: Promise<CryptoKey>,
    ) {}

    send(payload: Uint8Array<ArrayBuffer>): void {
        if (this.closed) return;
        const counter = this.counter++;
        // Group keys only go up on a track, even for two messages in one microsecond.
        const timestamp = Math.max(this.lastTimestamp + 1, viewerMicros());
        this.lastTimestamp = timestamp;
        this.chain = this.chain
            .then(async () => {
                const sealedPayload = await callFrameSeal(
                    await this.key,
                    counter,
                    timestamp,
                    payload,
                );
                if (this.closed) return;
                this.track.writeFrame({
                    payload: Container.Legacy.encodeFrame(
                        sealedPayload,
                        Duration.micros(timestamp),
                    ),
                    timestamp: Moq.Time.Timestamp.fromMicros(timestamp),
                });
            })
            .catch(() => undefined);
    }

    close(): void {
        this.closed = true;
        this.track.close();
    }
}

/** A host object opened: its capture timestamp and payload. */
interface Opened {
    readonly timestamp: number;
    readonly payload: Uint8Array<ArrayBuffer>;
}

/** Draws the default arrow where the host's shape is not known yet. */
function arrowDraw(context: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, 16);
    context.lineTo(4, 12);
    context.lineTo(7, 18);
    context.lineTo(9.5, 17);
    context.lineTo(6.5, 11);
    context.lineTo(12, 11);
    context.closePath();
    context.fillStyle = "#ffffff";
    context.strokeStyle = "#000000";
    context.lineWidth = 1;
    context.fill();
    context.stroke();
    context.restore();
}

/** Where a frame of `width`×`height` sits, contained and centered, in a box. */
function containedRect(
    boxWidth: number,
    boxHeight: number,
    width: number,
    height: number,
): { x: number; y: number; width: number; height: number } {
    if (width <= 0 || height <= 0 || boxWidth <= 0 || boxHeight <= 0)
        return { x: 0, y: 0, width: boxWidth, height: boxHeight };
    const scale = Math.min(boxWidth / width, boxHeight / height);
    const shownWidth = width * scale;
    const shownHeight = height * scale;
    return {
        x: (boxWidth - shownWidth) / 2,
        y: (boxHeight - shownHeight) / 2,
        width: shownWidth,
        height: shownHeight,
    };
}

/** Opens a screen preview's media for one viewer session. */
export const screenMediaOpen: HappyPreviewScreenMediaOpen = async (session, handlers, signal) => {
    if (typeof VideoDecoder === "undefined")
        throw new UserError("This app cannot decode the stream's video.", "unsupported");
    const cleanups: (() => void)[] = [];
    let closed = false;
    const close = (): void => {
        if (closed) return;
        closed = true;
        life.abort();
        for (const cleanup of cleanups.splice(0).reverse()) {
            try {
                cleanup();
            } catch {
                // One failing release never keeps the rest.
            }
        }
    };
    const life = new AbortController();
    const abort = (): void => close();
    signal.addEventListener("abort", abort, { once: true });
    cleanups.push(() => signal.removeEventListener("abort", abort));

    try {
        const mediaKey = await callFrameKeyImport(session.media.key).catch((error: unknown) => {
            throw new UserError("The stream's media key is not valid.", "key", error);
        });
        const inputKey =
            session.control === null
                ? undefined
                : await callFrameKeyImport(session.control.inputKey).catch((error: unknown) => {
                      throw new UserError("The stream's input key is not valid.", "key", error);
                  });
        if (signal.aborted) throw new UserError("The stream was closed.", "aborted");

        const hostKeys = new Map<string, Promise<CryptoKey>>();
        const hostKeyOf = (track: string): Promise<CryptoKey> => {
            let key = hostKeys.get(track);
            if (!key) {
                key = callFrameSenderKey(mediaKey, session.media.sender, track);
                hostKeys.set(track, key);
            }
            return key;
        };
        // The newest counter opened on each host track; anything at or below it is a replay.
        const highest = new Map<string, bigint>();
        const open = async (track: string, frame: Uint8Array): Promise<Opened | undefined> => {
            let timestamp: number;
            let body: Uint8Array;
            try {
                [timestamp, body] = Moq.Varint.decode(frame);
            } catch {
                return undefined;
            }
            const opened = await callFrameOpen(await hostKeyOf(track), timestamp, body);
            if (opened === undefined) return undefined;
            const last = highest.get(track);
            if (last !== undefined && opened.counter <= last) return undefined;
            highest.set(track, opened.counter);
            return { timestamp, payload: opened.payload };
        };

        // The relay: one origin carries this viewer's broadcast out and the host's in.
        const origin = new Moq.Origin.Producer();
        cleanups.push(() => origin.close());
        let relay: HappyPreviewRelay = session.relay;
        const tokensOf = (next: HappyPreviewRelay): readonly string[] =>
            next.token === null ? [] : [next.token];
        const tokens = new Signal<readonly string[]>(tokensOf(relay));
        const connection = new Moq.Connection({
            url: new URL(relay.url),
            tokens,
            versions: [...relay.protocols],
            publish: origin.consume(),
            consume: origin,
        });
        cleanups.push(() => connection.close());
        // Live once a frame is shown; a lost connection reconnects until one is again.
        let everLive = false;
        let live = false;
        const liveSet = (next: boolean): void => {
            if (live === next || closed) return;
            live = next;
            if (next) everLive = true;
            handlers.statusUpdated(next ? "live" : everLive ? "reconnecting" : "connecting");
        };
        handlers.statusUpdated("connecting");
        cleanups.push(
            connection.status.watch((status) => {
                if (status !== "connected") liveSet(false);
            }),
        );
        let refused = false;
        cleanups.push(
            connection.error.watch((error) => {
                if (!error || closed) return;
                refused = true;
                handlers.relayRefused(
                    new UserError("The stream's connection was refused.", "connection", error),
                );
            }),
        );

        // This viewer's broadcast: input only where it may control.
        const route = origin.route(Moq.Path.from(session.publish), { hidden: true });
        cleanups.push(() => route.broadcast.close());
        const viewerTrackOf = (
            name: string,
            priority: number,
            key: CryptoKey | undefined,
        ): ViewerTrack | undefined => {
            if (key === undefined) return undefined;
            const track = route.broadcast.createTrack(name, Container.trackInfo({ priority }));
            if (!track) return undefined;
            const viewerTrack = new ViewerTrack(
                track,
                callFrameSenderKey(key, session.viewerId, name),
            );
            cleanups.push(() => viewerTrack.close());
            return viewerTrack;
        };
        const inputTrack = viewerTrackOf("input", 100, inputKey);
        const pingTrack = viewerTrackOf("ping", 90, mediaKey);
        const feedbackTrack = viewerTrackOf("feedback", 80, mediaKey);
        route.announce();
        const encoder = new TextEncoder();
        const feedbackSend = (message: Record<string, unknown>): void =>
            feedbackTrack?.send(encoder.encode(JSON.stringify(message)));

        // Settings the store applies.
        let controlEnabled = session.control !== null;
        let audioMuted = false;
        let statsEnabled = false;

        // The clock: host minus viewer, from the ping with the lowest round trip of the last ten.
        const clockSamples: { rtt: number; offset: number }[] = [];
        let clock: { rtt: number; offset: number } | undefined;
        const viewerIdBytes = Uint8Array.from(session.viewerId.match(/../gu) ?? [], (pair) =>
            Number.parseInt(pair, 16),
        );
        const pingSend = (): void => {
            const payload = new Uint8Array(8);
            new DataView(payload.buffer).setBigUint64(0, BigInt(viewerMicros()), true);
            pingTrack?.send(payload);
        };
        const pongTake = (payload: Uint8Array): void => {
            if (payload.length < 40) return;
            for (let index = 0; index < 16; index++)
                if (payload[index] !== viewerIdBytes[index]) return;
            const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
            const t0 = Number(view.getBigUint64(16, true));
            const hostRecv = Number(view.getBigUint64(24, true));
            const hostSend = Number(view.getBigUint64(32, true));
            const t1 = viewerMicros();
            const rtt = t1 - t0 - (hostSend - hostRecv);
            if (rtt < 0) return;
            clockSamples.push({ rtt, offset: (hostRecv - t0 + (hostSend - t1)) / 2 });
            if (clockSamples.length > CLOCK_SAMPLES) clockSamples.shift();
            clock = clockSamples.reduce((best, sample) => (sample.rtt < best.rtt ? sample : best));
        };
        const pingStarted = performance.now();
        void (async () => {
            while (!closed) {
                pingSend();
                const fast = performance.now() - pingStarted < PING_FAST_FOR_MS;
                await sleep(fast ? PING_FAST_MS : PING_SLOW_MS, life.signal);
            }
        })();

        // The stage, which the panel sets and may hand over.
        let stage: ScreenPreviewStage | undefined;
        let videoContext: CanvasRenderingContext2D | null = null;
        let cursorContext: CanvasRenderingContext2D | null = null;
        let inputDetach: (() => void) | undefined;

        // Video: the current layer, and the one being switched to.
        interface Layer {
            readonly rendition: Rendition;
            readonly subscriber: Moq.Track.Subscriber;
            readonly stop: AbortController;
        }
        let catalog: ScreenCatalog | undefined;
        let broadcast: Moq.Broadcast.Consumer | undefined;
        let current: Layer | undefined;
        let pending: (Layer & { readonly since: number }) | undefined;
        let layerChangedAt = performance.now();
        let fitDownSince: number | undefined;
        let groupToken = 0;
        let activeGroup: { group: Moq.Group.Consumer; start: bigint; token: number } | undefined;
        let configuredCodec: string | undefined;
        let configureNext: string | undefined;
        let waitingKey = true;
        let hardware: HardwareAcceleration = "prefer-hardware";
        let decoder: VideoDecoder | undefined;
        let presentNext: VideoFrame | undefined;
        let frameWidth = 0;
        let frameHeight = 0;
        const decodeStarts = new Map<number, number>();
        // One second's measures, for the report and the overlay.
        const second = {
            presented: 0,
            bytes: 0,
            decodeMs: [] as number[],
            g2gMs: [] as number[],
            late: 0,
            skipped: 0,
        };
        let skippedTotal = 0;
        let jitter = 0;
        let lastArrival: { at: number; timestamp: number } | undefined;
        let idrAskedAt = 0;
        const idrAsk = (layer: number, reason: "join" | "loss" | "switch"): void => {
            const now = performance.now();
            // The host serves every ask inside 250 ms with one IDR; asking more often adds nothing.
            if (reason === "loss" && now - idrAskedAt < 250) return;
            idrAskedAt = now;
            feedbackSend({ t: "idr", layer, reason });
        };

        const decoderMake = (): VideoDecoder => {
            const made = new VideoDecoder({
                output: (frame) => {
                    if (closed) {
                        frame.close();
                        return;
                    }
                    const started = decodeStarts.get(frame.timestamp);
                    if (started !== undefined) {
                        second.decodeMs.push(performance.now() - started);
                        decodeStarts.delete(frame.timestamp);
                    }
                    // Only the newest frame is presented; one not shown yet gives way.
                    presentNext?.close();
                    presentNext = frame;
                },
                error: () => {
                    if (closed) return;
                    // Hardware that cannot take the stream: decode in software instead.
                    hardware = "no-preference";
                    decoder = decoderMake();
                    configuredCodec = undefined;
                    configureNext = current?.rendition.codec;
                    waitingKey = true;
                    if (current) idrAsk(current.rendition.layer, "loss");
                },
            });
            return made;
        };
        decoder = decoderMake();
        cleanups.push(() => {
            if (decoder && decoder.state !== "closed") decoder.close();
            presentNext?.close();
            presentNext = undefined;
        });

        const frameDecode = (layer: Layer, opened: Opened): void => {
            if (!decoder) return;
            const key = annexBKeyframe(opened.payload);
            if (waitingKey && !key) return;
            if (key && configureNext !== undefined) {
                if (configureNext !== configuredCodec || decoder.state !== "configured") {
                    decoder.configure({
                        codec: configureNext,
                        optimizeForLatency: true,
                        hardwareAcceleration: hardware,
                    });
                    configuredCodec = configureNext;
                }
                configureNext = undefined;
            }
            if (decoder.state !== "configured") return;
            if (decoder.decodeQueueSize > DECODE_QUEUE_MAX && !key) {
                // Behind: drop until the next IDR, and ask for one.
                second.late++;
                waitingKey = true;
                idrAsk(layer.rendition.layer, "loss");
                return;
            }
            waitingKey = false;
            const at = performance.now();
            if (lastArrival) {
                const spread =
                    at - lastArrival.at - (opened.timestamp - lastArrival.timestamp) / 1_000;
                jitter += (Math.abs(spread) - jitter) / 16;
            }
            lastArrival = { at, timestamp: opened.timestamp };
            if (decodeStarts.size > 32) decodeStarts.clear();
            decodeStarts.set(opened.timestamp, at);
            try {
                decoder.decode(
                    new EncodedVideoChunk({
                        type: key ? "key" : "delta",
                        timestamp: opened.timestamp,
                        data: opened.payload,
                    }),
                );
            } catch {
                waitingKey = true;
                idrAsk(layer.rendition.layer, "loss");
            }
        };

        /** Reads one group of the current layer until a newer one supersedes it. */
        const groupRead = (layer: Layer, group: Moq.Group.Consumer): void => {
            if (activeGroup) {
                if (group.start <= activeGroup.start) {
                    // Older than what is decoded: never decoded.
                    group.close();
                    return;
                }
                // Skip to live: the newer group starts at an IDR.
                if (!activeGroup.group.done) {
                    second.skipped++;
                    skippedTotal++;
                }
                activeGroup.group.close();
            }
            const token = ++groupToken;
            activeGroup = { group, start: group.start, token };
            waitingKey = true;
            void (async () => {
                for (;;) {
                    const frame = await group.readFrame().catch(() => undefined);
                    if (!frame || closed || groupToken !== token || current !== layer) break;
                    second.bytes += frame.payload.byteLength;
                    const opened = await open(layer.rendition.track, frame.payload);
                    if (closed || groupToken !== token || current !== layer) break;
                    if (opened) frameDecode(layer, opened);
                }
            })();
        };

        const layerSubscribe = (rendition: Rendition): Layer => {
            if (!broadcast) throw new Error("No broadcast.");
            const subscriber = broadcast.track(rendition.track).subscribe({
                ranges: [
                    { start: { live: { min: Duration.ZERO } }, priority: Catalog.PRIORITY.video },
                ],
            });
            const layer: Layer = { rendition, subscriber, stop: new AbortController() };
            void (async () => {
                for (;;) {
                    const group = await subscriber.recvGroup().catch(() => undefined);
                    if (!group || closed || layer.stop.signal.aborted) break;
                    if (pending === layer) {
                        // The new layer's first group: switch here, then let the old one go.
                        const old = current;
                        current = layer;
                        pending = undefined;
                        layerChangedAt = performance.now();
                        activeGroup?.group.close();
                        activeGroup = undefined;
                        configureNext = rendition.codec;
                        if (old) layerUnsubscribe(old);
                    }
                    if (current !== layer) {
                        group.close();
                        continue;
                    }
                    groupRead(layer, group);
                }
            })();
            return layer;
        };
        const layerUnsubscribe = (layer: Layer): void => {
            layer.stop.abort();
            layer.subscriber.close();
        };
        cleanups.push(() => {
            if (current) layerUnsubscribe(current);
            if (pending) layerUnsubscribe(pending);
            current = undefined;
            pending = undefined;
        });

        /** The layer the panel's size asks for: the least that still fills it. */
        const fitLayer = (video: readonly Rendition[]): Rendition | undefined => {
            const height = stage
                ? stage.root.clientHeight * window.devicePixelRatio
                : (video[1]?.height ?? 0);
            let fit = video[0];
            for (const rendition of video) if (rendition.height >= height) fit = rendition;
            return fit;
        };
        const layerSwitch = (rendition: Rendition): void => {
            if (!broadcast || pending?.rendition.track === rendition.track) return;
            if (current?.rendition.track === rendition.track) return;
            if (pending) layerUnsubscribe(pending);
            if (!current) {
                current = layerSubscribe(rendition);
                configureNext = rendition.codec;
                layerChangedAt = performance.now();
                idrAsk(rendition.layer, "join");
                return;
            }
            pending = { ...layerSubscribe(rendition), since: performance.now() };
            idrAsk(rendition.layer, "switch");
        };

        // Cursor: the host's state and the shapes it named.
        let cursor = { x: 0, y: 0, visible: false, shapeId: 0, captured: false };
        const shapes = new Map<
            number,
            { hotX: number; hotY: number; width: number; height: number; image: ImageBitmap }
        >();
        cleanups.push(() => {
            for (const shape of shapes.values()) shape.image.close();
            shapes.clear();
        });
        let local: { x: number; y: number } | undefined;
        let locked = false;
        let lockedByCapture = false;
        const cursorTake = (payload: Uint8Array): void => {
            if (payload.length < 10) return;
            const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
            const captured = view.getUint8(9) === 1;
            if (captured !== cursor.captured) {
                handlers.pointerCapturedUpdated(captured);
                // A lock the capture asked for goes when the capture does.
                if (!captured && lockedByCapture && locked) document.exitPointerLock();
            }
            cursor = {
                x: view.getUint16(0, true),
                y: view.getUint16(2, true),
                visible: view.getUint8(4) !== 0,
                shapeId: view.getUint32(5, true),
                captured,
            };
        };
        const shapeTake = async (payload: Uint8Array): Promise<void> => {
            if (payload.length < 12) return;
            const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
            const id = view.getUint32(0, true);
            const width = view.getUint16(8, true);
            const height = view.getUint16(10, true);
            if (width === 0 || height === 0 || width > 256 || height > 256) return;
            if (payload.length < 12 + width * height * 4 || shapes.has(id)) return;
            const pixels = new Uint8ClampedArray(width * height * 4);
            pixels.set(payload.subarray(12, 12 + width * height * 4));
            const image = await createImageBitmap(new ImageData(pixels, width, height), {
                premultiplyAlpha: "premultiply",
            }).catch(() => undefined);
            if (!image) return;
            if (closed || shapes.has(id)) {
                image.close();
                return;
            }
            if (shapes.size >= SHAPES_KEPT) {
                const [oldest] = shapes.keys();
                if (oldest !== undefined) {
                    shapes.get(oldest)?.image.close();
                    shapes.delete(oldest);
                }
            }
            shapes.set(id, {
                hotX: view.getUint16(4, true),
                hotY: view.getUint16(6, true),
                width,
                height,
                image,
            });
        };

        // The host's telemetry, for the overlay.
        let hostStats: HappyPreviewScreenHostStats | null = null;
        const statsTake = (payload: Uint8Array): void => {
            let value: unknown;
            try {
                value = JSON.parse(new TextDecoder().decode(payload));
            } catch {
                return;
            }
            if (!isRecord(value)) return;
            const p50 = (field: unknown): number | null =>
                isRecord(field) && typeof field.p50 === "number" ? field.p50 : null;
            hostStats = {
                captureMs: p50(value.captureMs),
                encodeMs: p50(value.encodeMs),
                publishMs: p50(value.publishMs),
                viewers: typeof value.viewers === "number" ? value.viewers : null,
            };
        };

        // Audio: one 48 kHz context, a ring in its worklet, and a gain to mute.
        const audioContext = new AudioContext({
            sampleRate: SAMPLE_RATE,
            latencyHint: "interactive",
        });
        cleanups.push(() => void audioContext.close().catch(() => undefined));
        await audioContext.audioWorklet.addModule(workletUrl);
        if (signal.aborted) throw new UserError("The stream was closed.", "aborted");
        const playback = new AudioWorkletNode(audioContext, "happy-screen-playback", {
            numberOfInputs: 0,
            numberOfOutputs: 1,
            outputChannelCount: [2],
        });
        playback.connect(audioContext.destination);
        cleanups.push(() => playback.disconnect());
        let audioStop: (() => void) | undefined;
        cleanups.push(() => audioStop?.());
        const audioRead = (track: string): (() => void) => {
            if (!broadcast) return () => undefined;
            const stop = new AbortController();
            const subscriber = broadcast.track(track).subscribe({
                ranges: [
                    {
                        start: { live: { min: Duration.ZERO, max: Duration.millis(100) } },
                        priority: Catalog.PRIORITY.audio,
                    },
                ],
            });
            const audioDecoder = new AudioDecoder({
                output: (data) => {
                    try {
                        if (stop.signal.aborted) return;
                        const left = new Float32Array(data.numberOfFrames);
                        const right = new Float32Array(data.numberOfFrames);
                        data.copyTo(left, { planeIndex: 0, format: "f32-planar" });
                        data.copyTo(right, {
                            planeIndex: data.numberOfChannels > 1 ? 1 : 0,
                            format: "f32-planar",
                        });
                        playback.port.postMessage({ kind: "push", left, right }, [
                            left.buffer,
                            right.buffer,
                        ]);
                    } finally {
                        data.close();
                    }
                },
                error: () => stop.abort(),
            });
            audioDecoder.configure({
                codec: "opus",
                sampleRate: SAMPLE_RATE,
                numberOfChannels: 2,
            });
            // Groups in order, each read whole; a backlog of more than two is dropped.
            const groups: Moq.Group.Consumer[] = [];
            let wake: (() => void) | undefined;
            void (async () => {
                for (;;) {
                    const group = await subscriber.recvGroup().catch(() => undefined);
                    if (!group || stop.signal.aborted) break;
                    groups.push(group);
                    groups.sort((left, right) => (left.start < right.start ? -1 : 1));
                    while (groups.length > 2) {
                        groups.shift()?.close();
                        playback.port.postMessage({ kind: "reset" });
                    }
                    wake?.();
                }
                stop.abort();
                wake?.();
            })();
            void (async () => {
                while (!stop.signal.aborted) {
                    const group = groups.shift();
                    if (!group) {
                        await new Promise<void>((resolve) => (wake = resolve));
                        wake = undefined;
                        continue;
                    }
                    for (;;) {
                        const frame = await group.readFrame().catch(() => undefined);
                        if (!frame || stop.signal.aborted) break;
                        const opened = await open(track, frame.payload);
                        if (!opened || stop.signal.aborted) continue;
                        if (audioDecoder.state !== "configured") break;
                        try {
                            audioDecoder.decode(
                                new EncodedAudioChunk({
                                    type: "key",
                                    timestamp: opened.timestamp,
                                    data: opened.payload,
                                }),
                            );
                        } catch {
                            // One frame that fails to decode is a moment of silence.
                        }
                    }
                    group.close();
                }
            })();
            return () => {
                stop.abort();
                wake?.();
                subscriber.close();
                for (const group of groups.splice(0)) group.close();
                if (audioDecoder.state !== "closed") audioDecoder.close();
                playback.port.postMessage({ kind: "reset" });
            };
        };
        const audioApply = (): void => {
            audioStop?.();
            audioStop = undefined;
            const track = catalog?.audio?.track;
            if (audioMuted || track === undefined || !broadcast) {
                void audioContext.suspend().catch(() => undefined);
                return;
            }
            void audioContext.resume().catch(() => undefined);
            audioStop = audioRead(track);
        };

        /** Follows a small host track, handing each opened object over in order. */
        const smallTrackFollow = (
            source: Moq.Broadcast.Consumer,
            track: string,
            priority: number,
            take: (payload: Uint8Array) => void | Promise<void>,
            stop: AbortSignal,
        ): void => {
            const subscriber = source.track(track).subscribe({
                ranges: [{ start: { live: { min: Duration.ZERO } }, priority }],
            });
            stop.addEventListener("abort", () => subscriber.close(), { once: true });
            void (async () => {
                for (;;) {
                    const group = await subscriber.recvGroup().catch(() => undefined);
                    if (!group || stop.aborted) break;
                    void (async () => {
                        for (;;) {
                            const frame = await group.readFrame().catch(() => undefined);
                            if (!frame || stop.aborted) break;
                            const opened = await open(track, frame.payload);
                            if (opened && !stop.aborted) await take(opened.payload);
                        }
                        group.close();
                    })();
                }
            })();
        };

        /** Reads the host's broadcast while it lasts. */
        const broadcastRead = (source: Moq.Broadcast.Consumer): (() => void) => {
            const stop = new AbortController();
            broadcast = source;
            smallTrackFollow(source, "cursor", 95, cursorTake, stop.signal);
            smallTrackFollow(source, "cursor.shapes", 70, shapeTake, stop.signal);
            smallTrackFollow(source, "pong", 90, pongTake, stop.signal);
            smallTrackFollow(source, "stats", 10, statsTake, stop.signal);
            const catalogConsumer = new Json.Snapshot.Consumer({
                track: source.track(Catalog.TRACK),
                schema: catalogSchema,
                priority: Catalog.PRIORITY.catalog,
                delay: Duration.ZERO,
            });
            stop.signal.addEventListener("abort", () => catalogConsumer.close(), { once: true });
            void (async () => {
                try {
                    for (;;) {
                        const next = await catalogConsumer.latest();
                        if (!next || stop.signal.aborted) break;
                        const previous = catalog;
                        catalog = next.value;
                        const video = catalog.video;
                        // A layer that left the catalog is left; otherwise the ladder keeps its place.
                        const kept =
                            current &&
                            video.find(
                                (rendition) =>
                                    rendition.track === current?.rendition.track &&
                                    rendition.codec === current.rendition.codec,
                            );
                        if (!kept) {
                            if (current) layerUnsubscribe(current);
                            current = undefined;
                            activeGroup = undefined;
                            const fit = fitLayer(video);
                            if (fit) layerSwitch(fit);
                            else
                                handlers.failed(
                                    new UserError(
                                        "The stream offers no video this app can play.",
                                        "unsupported",
                                    ),
                                );
                        }
                        if (previous?.audio?.track !== catalog.audio?.track) audioApply();
                    }
                } catch {
                    // A catalog that fails reads as the broadcast ending; it is asked for again.
                }
            })();
            return () => {
                stop.abort();
                if (current) layerUnsubscribe(current);
                if (pending) layerUnsubscribe(pending);
                current = undefined;
                pending = undefined;
                activeGroup = undefined;
                catalog = undefined;
                broadcast = undefined;
                audioStop?.();
                audioStop = undefined;
                liveSet(false);
            };
        };
        void (async () => {
            let wait = BROADCAST_RETRY_MIN_MS;
            while (!closed) {
                const request = origin.request(Moq.Path.from(session.broadcast));
                const ended = (): void => request.close();
                life.signal.addEventListener("abort", ended, { once: true });
                try {
                    const source = await request.broadcast();
                    wait = BROADCAST_RETRY_MIN_MS;
                    const stop = broadcastRead(source);
                    await Promise.resolve(request.closed).catch(() => undefined);
                    stop();
                } catch {
                    // Not there yet, or gone: asked again below.
                } finally {
                    life.signal.removeEventListener("abort", ended);
                    request.close();
                }
                if (closed) break;
                await sleep(wait, life.signal);
                wait = Math.min(BROADCAST_RETRY_MAX_MS, wait * 2);
            }
        })();

        // Input: batched, sealed, and only while the person controls.
        let seq = 0n;
        let queue: ScreenInputEvent[] = [];
        let flushTimer: ReturnType<typeof setTimeout> | undefined;
        let lastFlush = 0;
        const held = new Set<number>();
        let buttons = 0;
        const pads = new Map<number, string>();
        const controlling = (): boolean => controlEnabled && inputTrack !== undefined;
        const flush = (): void => {
            if (flushTimer !== undefined) clearTimeout(flushTimer);
            flushTimer = undefined;
            if (queue.length === 0 || !inputTrack) return;
            const events = queue;
            queue = [];
            for (let index = 0; index < events.length; index += 255)
                inputTrack.send(
                    screenInputBatchEncode(
                        seq++,
                        BigInt(viewerMicros()),
                        events.slice(index, index + 255),
                    ),
                );
            lastFlush = performance.now();
        };
        const enqueue = (event: ScreenInputEvent, urgent: boolean): void => {
            const last = queue.at(-1);
            // Motion coalesces into the event before it; everything else keeps its order.
            if (event.kind === "moveAbs" && last?.kind === "moveAbs")
                queue[queue.length - 1] = event;
            else if (event.kind === "moveRel" && last?.kind === "moveRel")
                queue[queue.length - 1] = {
                    kind: "moveRel",
                    dx: last.dx + event.dx,
                    dy: last.dy + event.dy,
                };
            else if (event.kind === "wheel" && last?.kind === "wheel")
                queue[queue.length - 1] = {
                    kind: "wheel",
                    dx: last.dx + event.dx,
                    dy: last.dy + event.dy,
                };
            else queue.push(event);
            if (urgent) {
                flush();
                return;
            }
            if (flushTimer !== undefined) return;
            flushTimer = setTimeout(
                flush,
                Math.max(0, lastFlush + INPUT_INTERVAL_MS - performance.now()),
            );
        };
        cleanups.push(() => {
            if (flushTimer !== undefined) clearTimeout(flushTimer);
        });
        const heldSend = (): void => enqueue({ kind: "held", usages: [...held] }, true);
        const heldTimer = setInterval(() => {
            if (controlling()) heldSend();
        }, HELD_INTERVAL_MS);
        cleanups.push(() => clearInterval(heldTimer));
        /** Lets go of everything this viewer holds. */
        const releaseAll = (): void => {
            if (!inputTrack) return;
            for (const usage of held) queue.push({ kind: "key", usage, down: false });
            held.clear();
            if (buttons !== 0) queue.push({ kind: "buttons", mask: 0 });
            buttons = 0;
            heldSend();
        };

        const pointerLockRequest = (): void => {
            const root = stage?.root;
            if (!root || !controlling()) return;
            const requested = root.requestPointerLock({ unadjustedMovement: true }) as
                | Promise<void>
                | undefined;
            // Raw motion is not offered everywhere; the plain lock is.
            void requested?.catch(() => root.requestPointerLock());
        };

        /** Where the pointer is on the frame, 0 to 65535, or undefined outside it. */
        const framePoint = (
            root: HTMLElement,
            clientX: number,
            clientY: number,
        ): { x: number; y: number } | undefined => {
            const box = root.getBoundingClientRect();
            const rect = containedRect(box.width, box.height, frameWidth, frameHeight);
            const x = (clientX - box.left - rect.x) / rect.width;
            const y = (clientY - box.top - rect.y) / rect.height;
            if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return undefined;
            return { x: x * 65535, y: y * 65535 };
        };

        const inputAttach = (target: ScreenPreviewStage): (() => void) => {
            const root = target.root;
            const listeners: [
                EventTarget,
                string,
                (event: never) => void,
                AddEventListenerOptions?,
            ][] = [];
            const listen = <E extends Event>(
                on: EventTarget,
                type: string,
                listener: (event: E) => void,
                options?: AddEventListenerOptions,
            ): void => {
                on.addEventListener(type, listener as EventListener, options);
                listeners.push([on, type, listener as (event: never) => void, options]);
            };
            listen<KeyboardEvent>(root, "keydown", (event) => {
                if (!controlling() || event.isComposing || event.key === "Process") return;
                const usage = SCREEN_HID_USAGES.get(event.code);
                event.preventDefault();
                if (usage === undefined) {
                    // A key the HID page does not name still types what it means.
                    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey)
                        for (const text of screenInputTextEvents(event.key)) enqueue(text, true);
                    return;
                }
                if (event.repeat || held.has(usage)) return;
                held.add(usage);
                enqueue({ kind: "key", usage, down: true }, true);
            });
            listen<KeyboardEvent>(root, "keyup", (event) => {
                const usage = SCREEN_HID_USAGES.get(event.code);
                if (usage === undefined || !held.has(usage)) return;
                event.preventDefault();
                held.delete(usage);
                enqueue({ kind: "key", usage, down: false }, true);
            });
            listen<CompositionEvent>(root, "compositionend", (event) => {
                if (!controlling()) return;
                for (const text of screenInputTextEvents(event.data)) enqueue(text, true);
            });
            listen<FocusEvent>(root, "blur", () => releaseAll());
            listen<Event>(window, "blur", () => releaseAll());
            listen<PointerEvent>(root, "pointermove", (event) => {
                if (!controlling()) return;
                if (locked) {
                    enqueue(
                        {
                            kind: "moveRel",
                            dx: event.movementX * window.devicePixelRatio,
                            dy: event.movementY * window.devicePixelRatio,
                        },
                        false,
                    );
                    return;
                }
                const box = root.getBoundingClientRect();
                local = { x: event.clientX - box.left, y: event.clientY - box.top };
                const point = framePoint(root, event.clientX, event.clientY);
                if (point) enqueue({ kind: "moveAbs", ...point }, false);
            });
            listen<PointerEvent>(root, "pointerleave", () => {
                local = undefined;
            });
            const buttonsTake = (event: PointerEvent): void => {
                if (!controlling()) return;
                const mask = event.buttons & 0x1f;
                if (mask === buttons) return;
                buttons = mask;
                enqueue({ kind: "buttons", mask }, true);
            };
            listen<PointerEvent>(root, "pointerdown", (event) => {
                if (!controlling()) return;
                root.focus({ preventScroll: true });
                if (!locked) {
                    const point = framePoint(root, event.clientX, event.clientY);
                    if (point) enqueue({ kind: "moveAbs", ...point }, false);
                }
                if (cursor.captured && !locked) {
                    lockedByCapture = true;
                    pointerLockRequest();
                }
                root.setPointerCapture(event.pointerId);
                event.preventDefault();
                buttonsTake(event);
            });
            listen<PointerEvent>(root, "pointerup", (event) => {
                if (root.hasPointerCapture(event.pointerId))
                    root.releasePointerCapture(event.pointerId);
                buttonsTake(event);
            });
            listen<MouseEvent>(root, "contextmenu", (event) => {
                if (controlling()) event.preventDefault();
            });
            listen<WheelEvent>(
                root,
                "wheel",
                (event) => {
                    if (!controlling()) return;
                    event.preventDefault();
                    // 120 is one notch: a line is a third of one, a page three.
                    const unit =
                        event.deltaMode === WheelEvent.DOM_DELTA_LINE
                            ? 40
                            : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
                              ? 360
                              : 1.2;
                    enqueue(
                        { kind: "wheel", dx: event.deltaX * unit, dy: event.deltaY * unit },
                        false,
                    );
                },
                { passive: false },
            );
            listen<Event>(document, "pointerlockchange", () => {
                const next = document.pointerLockElement === root;
                if (next === locked) return;
                locked = next;
                if (!next) lockedByCapture = false;
                handlers.pointerLockedUpdated(next);
            });
            return () => {
                for (const [on, type, listener, options] of listeners)
                    on.removeEventListener(type, listener as EventListener, options);
                if (document.pointerLockElement === root) document.exitPointerLock();
                releaseAll();
                local = undefined;
            };
        };
        cleanups.push(
            stageWatch(session.previewId, (next) => {
                inputDetach?.();
                inputDetach = undefined;
                stage = next;
                videoContext =
                    next?.video.getContext("2d", { alpha: false, desynchronized: true }) ?? null;
                cursorContext = next?.cursor.getContext("2d") ?? null;
                if (next) inputDetach = inputAttach(next);
            }),
        );
        cleanups.push(() => {
            inputDetach?.();
            inputDetach = undefined;
        });

        /** Polls every gamepad, sending a pad's whole state when it changed. */
        const gamepadsPoll = (): void => {
            if (!controlling() || typeof navigator.getGamepads !== "function") return;
            const seen = new Set<number>();
            for (const pad of navigator.getGamepads()) {
                if (!pad?.connected || pad.index > 255) continue;
                seen.add(pad.index);
                let mask = 0;
                pad.buttons.forEach((button, index) => {
                    if (index < 32 && button.pressed) mask |= 1 << index;
                });
                const axis = (index: number): number => (pad.axes[index] ?? 0) * 32767;
                const event: ScreenInputEvent = {
                    kind: "gamepad",
                    index: pad.index,
                    buttons: mask >>> 0,
                    lx: axis(0),
                    ly: axis(1),
                    rx: axis(2),
                    ry: axis(3),
                    lt: (pad.buttons[6]?.value ?? 0) * 255,
                    rt: (pad.buttons[7]?.value ?? 0) * 255,
                };
                const key = `${String(event.buttons)}:${[event.lx, event.ly, event.rx, event.ry, event.lt, event.rt].map(Math.round).join(",")}`;
                const previous = pads.get(pad.index);
                if (previous === key) continue;
                pads.set(pad.index, key);
                enqueue(event, previous?.split(":")[0] !== String(event.buttons));
            }
            // A pad that went away rests.
            for (const index of pads.keys())
                if (!seen.has(index)) {
                    pads.delete(index);
                    enqueue(
                        {
                            kind: "gamepad",
                            index,
                            buttons: 0,
                            lx: 0,
                            ly: 0,
                            rx: 0,
                            ry: 0,
                            lt: 0,
                            rt: 0,
                        },
                        true,
                    );
                }
        };

        /** Draws the cursor: the person's own pointer while they control, else the host's. */
        const cursorDraw = (
            target: ScreenPreviewStage,
            context: CanvasRenderingContext2D,
        ): void => {
            const ratio = window.devicePixelRatio;
            const width = Math.round(target.root.clientWidth * ratio);
            const height = Math.round(target.root.clientHeight * ratio);
            if (target.cursor.width !== width || target.cursor.height !== height) {
                target.cursor.width = width;
                target.cursor.height = height;
            }
            context.clearRect(0, 0, width, height);
            if (frameWidth === 0 || !cursor.visible) return;
            const rect = containedRect(width, height, frameWidth, frameHeight);
            const source = catalog?.video[0];
            const scale = source && source.width > 0 ? rect.width / source.width : 1;
            const ownPointer = controlling() && !locked && local !== undefined;
            const x =
                ownPointer && local ? local.x * ratio : rect.x + (cursor.x / 65535) * rect.width;
            const y =
                ownPointer && local ? local.y * ratio : rect.y + (cursor.y / 65535) * rect.height;
            const shape = shapes.get(cursor.shapeId);
            if (!shape) {
                arrowDraw(context, x, y, ratio);
                return;
            }
            context.drawImage(
                shape.image,
                x - shape.hotX * scale,
                y - shape.hotY * scale,
                shape.width * scale,
                shape.height * scale,
            );
        };

        // Each animation frame: the newest frame, the cursor, the gamepads.
        let raf = 0;
        const tick = (): void => {
            raf = requestAnimationFrame(tick);
            const frame = presentNext;
            presentNext = undefined;
            if (frame) {
                frameWidth = frame.displayWidth;
                frameHeight = frame.displayHeight;
                if (stage && videoContext) {
                    if (stage.video.width !== frameWidth || stage.video.height !== frameHeight) {
                        stage.video.width = frameWidth;
                        stage.video.height = frameHeight;
                    }
                    videoContext.drawImage(frame, 0, 0, frameWidth, frameHeight);
                }
                second.presented++;
                if (clock) {
                    const g2g = (viewerMicros() - (frame.timestamp - clock.offset)) / 1_000;
                    if (g2g >= 0 && g2g < 10_000) second.g2gMs.push(g2g);
                }
                frame.close();
                liveSet(true);
            }
            if (stage && cursorContext) cursorDraw(stage, cursorContext);
            gamepadsPoll();
        };
        raf = requestAnimationFrame(tick);
        cleanups.push(() => cancelAnimationFrame(raf));

        // Once a second: the report, the overlay, and the ladder.
        let strikes: number[] = [];
        const secondTimer = setInterval(() => {
            const now = performance.now();
            const layer = current?.rendition;
            const decodeMs = mean(second.decodeMs);
            const g2gMs = second.g2gMs.length > 0 ? mean(second.g2gMs) : null;
            const rttMs = clock ? clock.rtt / 1_000 : null;
            const kbps = (second.bytes * 8) / 1_000;
            if (layer)
                feedbackSend({
                    t: "report",
                    layer: layer.layer,
                    fps: second.presented,
                    decodeMs: Math.round(decodeMs * 10) / 10,
                    jitterMs: Math.round(jitter * 10) / 10,
                    late: second.late,
                    skippedGroups: second.skipped,
                    rttMs: rttMs === null ? null : Math.round(rttMs),
                    kbps: Math.round(kbps),
                    g2gMs: g2gMs === null ? null : Math.round(g2gMs),
                });
            if (statsEnabled && layer)
                handlers.statsUpdated({
                    layer: layer.layer,
                    width: frameWidth || layer.width,
                    height: frameHeight || layer.height,
                    fps: second.presented,
                    kbps,
                    decodeMs,
                    rttMs,
                    g2gMs,
                    skippedGroups: skippedTotal,
                    host: hostStats,
                });
            // The ladder: down on trouble, down to fit a smaller panel, up after clean time.
            const video = catalog?.video ?? [];
            if (second.skipped > 0 || second.late > 0) strikes.push(now);
            strikes = strikes.filter((at) => now - at < 4_000);
            if (pending && now - pending.since > SWITCH_TIMEOUT_MS) {
                layerUnsubscribe(pending);
                pending = undefined;
            }
            if (layer && !pending && video.length > 1) {
                const index = video.findIndex((rendition) => rendition.track === layer.track);
                const fit = fitLayer(video);
                const fitIndex = fit ? video.indexOf(fit) : index;
                const settled = now - layerChangedAt > 5_000;
                const lower = video[index + 1];
                const higher = video[index - 1];
                if (strikes.length >= 2 && settled && lower) {
                    strikes = [];
                    layerSwitch(lower);
                } else if (fitIndex > index && lower) {
                    fitDownSince ??= now;
                    if (now - fitDownSince > FIT_DOWN_MS) {
                        fitDownSince = undefined;
                        layerSwitch(lower);
                    }
                } else {
                    fitDownSince = undefined;
                    const clean = strikes.length === 0 && now - layerChangedAt > UP_CLEAN_MS;
                    const headroom = decoder !== undefined && decoder.decodeQueueSize === 0;
                    if (fitIndex < index && higher && clean && headroom) layerSwitch(higher);
                }
            }
            second.presented = 0;
            second.bytes = 0;
            second.decodeMs = [];
            second.g2gMs = [];
            second.late = 0;
            second.skipped = 0;
        }, 1_000);
        cleanups.push(() => clearInterval(secondTimer));

        return {
            relayUpdate(next) {
                if (closed) return;
                const previous = relay;
                relay = next;
                const sameProtocols =
                    next.protocols.length === previous.protocols.length &&
                    next.protocols.every(
                        (protocol, index) => previous.protocols[index] === protocol,
                    );
                const inBand =
                    next.url === previous.url &&
                    sameProtocols &&
                    connection.auth.peek()?.grant.peek() !== undefined;
                tokens.set(tokensOf(next));
                // A new dial keeps the origin, so the broadcasts resume on it.
                if (!sameProtocols) connection.versions.set([...next.protocols]);
                if (next.url !== previous.url || (sameProtocols && !inBand))
                    connection.url.set(new URL(next.url));
                if (refused) {
                    refused = false;
                    connection.enabled.set(false);
                    connection.enabled.set(true);
                }
            },
            controlUpdate(enabled) {
                if (closed || enabled === controlEnabled) return;
                if (!enabled) {
                    releaseAll();
                    if (stage && document.pointerLockElement === stage.root)
                        document.exitPointerLock();
                    local = undefined;
                }
                controlEnabled = enabled;
            },
            audioMutedUpdate(muted) {
                if (closed || muted === audioMuted) return;
                audioMuted = muted;
                audioApply();
            },
            statsUpdate(enabled) {
                statsEnabled = enabled;
            },
            pointerLockRequest() {
                if (closed) return;
                lockedByCapture = false;
                pointerLockRequest();
            },
            close,
        };
    } catch (error) {
        close();
        throw error instanceof UserError
            ? error
            : new UserError("The stream could not be opened.", "media", error);
    }
};
