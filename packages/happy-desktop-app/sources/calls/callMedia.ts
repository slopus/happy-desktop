import { Duration } from "@moq/clock";
import * as Catalog from "@moq/hang/catalog";
import * as Container from "@moq/hang/container";
import * as Json from "@moq/json";
import * as Moq from "@moq/net";
import { Signal } from "@moq/signals";
import {
    UserError,
    type HappyCallCodecs,
    type HappyCallMedia,
    type HappyCallMediaOpen,
    type HappyCallMediaSession,
    type HappyCallParticipantId,
} from "happy-desktop-state";
import workletUrl from "./callAudio.worklet.ts?worker&url";

/*
 * A call's media, in the browser: the microphone encoded with WebCodecs and
 * published over MoQ as this participant's hang broadcast, and every other
 * broadcast under the call's root decoded and mixed through an AudioWorklet.
 * WebTransport is raced against the WebSocket fallback by `@moq/net`.
 */

/** Everything the call's audio runs at. */
const SAMPLE_RATE = 48_000;
/** One encoder input: 20 ms. */
const FRAME_SAMPLES = 960;
/** The audio carried per group, so a late joiner starts within this of live. */
const GROUP_MICROS = 100_000;
/** How far behind live a voice may fall before late audio is skipped. */
const PLAYOUT_MAX = Duration.millis(250);
/** The track and rendition name of this participant's voice in its broadcast. */
const AUDIO_TRACK = "audio";
/** A level above which a voice counts as speaking, and how long it keeps counting after. */
const SPEAKING_LEVEL = 0.04;
const SPEAKING_HOLD_MS = 400;

/** The codec a call publishes with, as its encoder and its catalog entry configure it. */
export interface CallAudioCodec {
    readonly kind: "aac" | "opus";
    readonly encoder: AudioEncoderConfig;
}

/** The encoder settings each codec the contract names is published with. */
function encoderConfigOf(codec: string): CallAudioCodec | undefined {
    if (codec === "mp4a.40.2")
        return {
            kind: "aac",
            encoder: {
                codec: "mp4a.40.2",
                sampleRate: SAMPLE_RATE,
                numberOfChannels: 1,
                bitrate: 64_000,
                // Raw access units; the AudioSpecificConfig rides the catalog.
                aac: { format: "aac" },
            } as AudioEncoderConfig,
        };
    if (codec === "opus")
        return {
            kind: "opus",
            encoder: {
                codec: "opus",
                sampleRate: SAMPLE_RATE,
                numberOfChannels: 1,
                bitrate: 48_000,
                opus: { frameDuration: 20_000, format: "opus" },
            } as AudioEncoderConfig,
        };
    return undefined;
}

/**
 * The first of the session's codecs this browser can encode: AAC-LC where the
 * platform has an encoder for it (macOS), otherwise Opus.
 */
export async function callAudioCodecPick(
    codecs: HappyCallCodecs,
): Promise<CallAudioCodec | undefined> {
    if (typeof AudioEncoder === "undefined") return undefined;
    for (const codec of [codecs.preferred, codecs.fallback]) {
        const config = encoderConfigOf(codec);
        if (!config) continue;
        const { supported } = await AudioEncoder.isConfigSupported(config.encoder).catch(() => ({
            supported: false,
        }));
        if (supported) return config;
    }
    return undefined;
}

/**
 * The relay address a session's root is dialed at: the root is the session's
 * path on the relay, which its credential is scoped to.
 */
export function callRelayUrl(session: HappyCallMediaSession): URL {
    const base = new URL(session.relayUrl);
    if (!base.pathname.endsWith("/")) base.pathname = `${base.pathname}/`;
    return new URL(session.root.replace(/^\/+/u, ""), base);
}

function aborted(): DOMException {
    return new DOMException("The call ended.", "AbortError");
}

/** The root-mean-square of samples, as a 0–1 level. */
function levelOf(samples: Float32Array): number {
    let sum = 0;
    for (const sample of samples) sum += sample * sample;
    return Math.min(1, Math.sqrt(sum / Math.max(1, samples.length)) * 4);
}

/** A voice's level, eased, and whether it is speaking, with a short hold. */
class SpeakingMeter {
    level = 0;
    speaking = false;
    private heardAt = 0;

    /** Takes a block of samples; true when `speaking` changed. */
    take(samples: Float32Array, at: number): boolean {
        const level = levelOf(samples);
        this.level = Math.max(level, this.level * 0.85);
        if (level >= SPEAKING_LEVEL) this.heardAt = at;
        const speaking = at - this.heardAt < SPEAKING_HOLD_MS && this.heardAt !== 0;
        if (speaking === this.speaking) return false;
        this.speaking = speaking;
        return true;
    }

    silence(): boolean {
        this.level = 0;
        this.heardAt = 0;
        if (!this.speaking) return false;
        this.speaking = false;
        return true;
    }
}

/** Mono samples at the call's rate from decoded audio of any layout or rate. */
function monoOf(data: AudioData): Float32Array {
    const frames = data.numberOfFrames;
    const mono = new Float32Array(frames);
    const channel = new Float32Array(frames);
    for (let index = 0; index < data.numberOfChannels; index++) {
        data.copyTo(channel, { planeIndex: index, format: "f32-planar" });
        for (let frame = 0; frame < frames; frame++) mono[frame]! += channel[frame]!;
    }
    if (data.numberOfChannels > 1)
        for (let frame = 0; frame < frames; frame++) mono[frame]! /= data.numberOfChannels;
    if (data.sampleRate === SAMPLE_RATE) return mono;
    // Linear resampling; voices arrive at 48 kHz in practice.
    const ratio = data.sampleRate / SAMPLE_RATE;
    const out = new Float32Array(Math.floor(frames / ratio));
    for (let index = 0; index < out.length; index++) {
        const position = index * ratio;
        const left = Math.floor(position);
        const right = Math.min(frames - 1, left + 1);
        const weight = position - left;
        out[index] = mono[left]! * (1 - weight) + mono[right]! * weight;
    }
    return out;
}

/** The microphone, with the call's processing on, or a displayable refusal. */
async function microphoneOpen(): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia)
        throw new UserError("This window can't use a microphone.", "microphonePermission");
    return navigator.mediaDevices
        .getUserMedia({
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                channelCount: 1,
            },
            video: false,
        })
        .catch((error: unknown) => {
            if (error instanceof DOMException && error.name === "NotAllowedError")
                throw new UserError("Microphone access was denied.", "microphonePermission", error);
            if (error instanceof DOMException && error.name === "NotFoundError")
                throw new UserError("No microphone is available.", "microphonePermission", error);
            throw error;
        });
}

/** The first audio rendition a catalog declares, by its track name. */
function renditionOf(
    root: Catalog.Root,
): { readonly track: string; readonly config: Catalog.AudioConfig } | undefined {
    const [entry] = Catalog.Audio.ranked(root.audio?.renditions ?? {});
    if (!entry) return undefined;
    const [name, config] = entry;
    if (config.container.kind !== "legacy") return undefined;
    return { track: Catalog.track(config, name), config };
}

export const callMediaOpen: HappyCallMediaOpen = async (session, handlers, signal) => {
    if (signal.aborted) throw aborted();
    if (typeof AudioDecoder === "undefined" || typeof AudioEncoder === "undefined")
        throw new UserError("Calls need a newer version of the app to send and play audio.");
    const codec = await callAudioCodecPick(session.codecs);
    if (!codec) throw new UserError("This device can't encode audio for calls.");

    let closed = false;
    /** Undone in reverse when the media closes. */
    const cleanups: (() => void)[] = [];
    const close = (): void => {
        if (closed) return;
        closed = true;
        signal.removeEventListener("abort", close);
        for (const cleanup of cleanups.reverse()) {
            try {
                cleanup();
            } catch {
                // Each resource is released on its own; one failing leaves the rest.
            }
        }
        cleanups.length = 0;
    };
    signal.addEventListener("abort", close, { once: true });
    const fail = (error: UserError): void => {
        if (closed) return;
        close();
        handlers.failed(error);
    };

    try {
        const stream = await microphoneOpen();
        cleanups.push(() => {
            for (const track of stream.getTracks()) {
                track.onended = null;
                track.stop();
            }
        });
        if (closed) throw aborted();
        for (const track of stream.getAudioTracks())
            track.onended = () =>
                fail(
                    new UserError(
                        "Microphone access ended. Join the call again when your microphone is available.",
                        "microphonePermission",
                    ),
                );

        const context = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: "interactive" });
        cleanups.push(() => void context.close().catch(() => undefined));
        await context.audioWorklet.addModule(workletUrl);
        if (closed) throw aborted();
        await context.resume().catch(() => undefined);

        // Playback: everyone else's voice, mixed.
        const playback = new AudioWorkletNode(context, "happy-call-playback", {
            numberOfInputs: 0,
            numberOfOutputs: 1,
            outputChannelCount: [1],
        });
        playback.connect(context.destination);
        cleanups.push(() => playback.disconnect());

        // Capture: a silent sink keeps the capture node in the rendered graph.
        const source = context.createMediaStreamSource(stream);
        const capture = new AudioWorkletNode(context, "happy-call-capture", {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [1],
        });
        const sink = context.createGain();
        sink.gain.value = 0;
        source.connect(capture).connect(sink).connect(context.destination);
        cleanups.push(() => {
            capture.port.onmessage = null;
            source.disconnect();
            capture.disconnect();
            sink.disconnect();
        });

        // The relay: one origin carries this broadcast out and everyone else's in.
        const origin = new Moq.Origin.Producer();
        cleanups.push(() => origin.close());
        // An empty credential is none: the relay is asked anonymously.
        const tokensOf = (token: string): readonly string[] => (token === "" ? [] : [token]);
        const tokens = new Signal<readonly string[]>(tokensOf(session.token));
        const connection = new Moq.Connection({
            url: callRelayUrl(session),
            tokens,
            publish: origin.consume(),
            consume: origin,
        });
        cleanups.push(() => connection.close());
        let everConnected = false;
        cleanups.push(
            connection.status.watch((status) => {
                if (closed) return;
                if (status === "connected") {
                    everConnected = true;
                    handlers.connectionUpdated("connected");
                } else handlers.connectionUpdated(everConnected ? "reconnecting" : "connecting");
            }),
        );
        cleanups.push(
            connection.error.watch((error) => {
                if (error)
                    fail(
                        new UserError(
                            "The call's audio connection was refused. Join the call again to reconnect.",
                            "connection",
                            error,
                        ),
                    );
            }),
        );

        // Publishing: a hidden route until its catalog exists, then announced.
        const route = origin.route(Moq.Path.from(session.participantId), { hidden: true });
        cleanups.push(() => route.broadcast.close());
        const catalogTrack = route.broadcast.createTrack(Catalog.TRACK, {
            timescale: Moq.Time.Timescale.MILLI,
            maxAge: Container.MAX_AGE,
            priority: Catalog.PRIORITY.catalog,
            compression: "deflate",
        });
        const audioTrack = route.broadcast.createTrack(
            AUDIO_TRACK,
            Container.trackInfo({ priority: Catalog.PRIORITY.audio }),
        );
        if (!catalogTrack || !audioTrack)
            throw new Error("The call's broadcast could not be made.");
        const catalog = new Json.Snapshot.Producer<Catalog.Root>({
            track: catalogTrack,
            deltas: false,
        });
        cleanups.push(() => catalog.close());
        let publisher: Container.Legacy.Producer | undefined;
        cleanups.push(() => publisher?.close());
        let groupStart: number | undefined;

        const catalogPublish = (description: Uint8Array | undefined): void => {
            const config = {
                codec: codec.encoder.codec,
                container: { kind: "legacy" as const },
                sampleRate: Catalog.u53(SAMPLE_RATE),
                numberOfChannels: Catalog.u53(1),
                bitrate: Catalog.u53(codec.encoder.bitrate ?? 0),
                ...(description ? { description: Catalog.Hex.fromBytes(description) } : {}),
                ...(codec.kind === "opus" ? { warmup: Catalog.u53(Catalog.Opus.WARMUP) } : {}),
            } satisfies Catalog.AudioConfig;
            publisher = new Container.Legacy.Producer(
                audioTrack,
                new Container.Legacy.Format(config),
            );
            const root = Catalog.encode({
                audio: { renditions: { [AUDIO_TRACK]: config } },
            } as Catalog.Root);
            catalog.update(root, Json.next(catalogTrack, Moq.Time.Timestamp.now()));
            route.announce();
        };

        const encoder = new AudioEncoder({
            output: (chunk, metadata) => {
                if (closed) return;
                if (!publisher) {
                    const raw = metadata?.decoderConfig?.description;
                    const description =
                        raw === undefined
                            ? codec.kind === "aac"
                                ? Catalog.Aac.audioSpecificConfig(SAMPLE_RATE, 1)
                                : undefined
                            : ArrayBuffer.isView(raw)
                              ? new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)
                              : new Uint8Array(raw);
                    catalogPublish(description);
                }
                const keyframe =
                    groupStart === undefined || chunk.timestamp - groupStart >= GROUP_MICROS;
                if (keyframe) groupStart = chunk.timestamp;
                publisher!.encode(chunk, Duration.micros(chunk.timestamp), keyframe);
            },
            error: (error) =>
                fail(
                    new UserError(
                        "Your microphone's audio could not be encoded.",
                        "connection",
                        error,
                    ),
                ),
        });
        encoder.configure(codec.encoder);
        cleanups.push(() => {
            if (encoder.state !== "closed") encoder.close();
        });

        // Capture → 20 ms frames → encoder, on a timeline counted in samples.
        const self = new SpeakingMeter();
        let muted = false;
        let pending = new Float32Array(FRAME_SAMPLES);
        let pendingFilled = 0;
        let samplesSent = 0;
        capture.port.onmessage = (event: MessageEvent<Float32Array>) => {
            if (closed || encoder.state !== "configured") return;
            const block = event.data;
            if (!muted && self.take(block, performance.now()))
                handlers.selfSpeakingUpdated(self.speaking);
            let read = 0;
            while (read < block.length) {
                const take = Math.min(block.length - read, FRAME_SAMPLES - pendingFilled);
                pending.set(block.subarray(read, read + take), pendingFilled);
                pendingFilled += take;
                read += take;
                if (pendingFilled < FRAME_SAMPLES) continue;
                const data = new AudioData({
                    format: "f32-planar",
                    sampleRate: SAMPLE_RATE,
                    numberOfFrames: FRAME_SAMPLES,
                    numberOfChannels: 1,
                    timestamp: Math.round((samplesSent * 1_000_000) / SAMPLE_RATE),
                    data: pending,
                });
                samplesSent += FRAME_SAMPLES;
                encoder.encode(data);
                data.close();
                pending = new Float32Array(FRAME_SAMPLES);
                pendingFilled = 0;
            }
        };

        // Subscribing: every other broadcast under the root, one reader each.
        const peers = new Map<
            string,
            {
                following: Moq.Origin.Following;
                unwatch: () => void;
                stop?: () => void;
                meter: SpeakingMeter;
            }
        >();
        const peerLevel = (id: string): number => peers.get(id)?.meter.level ?? 0;
        const peerRead = (id: string, broadcast: Moq.Broadcast.Consumer): (() => void) => {
            const life = new AbortController();
            const participantId = id as HappyCallParticipantId;
            const meter = peers.get(id)!.meter;
            let heard = false;
            const told = (): void => {
                if (!life.signal.aborted)
                    handlers.peerUpdated(participantId, { heard, speaking: meter.speaking });
            };
            const trackRead = (name: string, config: Catalog.AudioConfig): (() => void) => {
                const stop = new AbortController();
                const decoderConfig: AudioDecoderConfig = {
                    codec: config.codec,
                    sampleRate: config.sampleRate,
                    numberOfChannels: config.numberOfChannels,
                    ...(config.description
                        ? { description: Catalog.Hex.toBytes(config.description) }
                        : {}),
                };
                const decoder = new AudioDecoder({
                    output: (data) => {
                        try {
                            if (stop.signal.aborted) return;
                            const samples = monoOf(data);
                            const changed = meter.take(samples, performance.now());
                            if (!heard || changed) {
                                heard = true;
                                told();
                            }
                            playback.port.postMessage({ kind: "push", id, samples }, [
                                samples.buffer,
                            ]);
                        } finally {
                            data.close();
                        }
                    },
                    error: () => stop.abort(),
                });
                const subscriber = broadcast
                    .track(name)
                    .subscribe(
                        Container.subscription(
                            { max: PLAYOUT_MAX },
                            { ranges: [{ priority: Catalog.PRIORITY.audio }] },
                        ),
                    );
                const consumer = new Container.Consumer(subscriber, {
                    format: new Container.Legacy.Format(config),
                    delay: { max: PLAYOUT_MAX },
                    ...(config.warmup === undefined
                        ? {}
                        : { warmup: Duration.millis(config.warmup) }),
                });
                void (async () => {
                    const { supported } = await AudioDecoder.isConfigSupported(decoderConfig).catch(
                        () => ({
                            supported: false,
                        }),
                    );
                    if (!supported || stop.signal.aborted) return;
                    decoder.configure(decoderConfig);
                    for (;;) {
                        const read = await consumer.next().catch(() => undefined);
                        if (!read || stop.signal.aborted) break;
                        if (read.kind !== "frame") continue;
                        if (decoder.state !== "configured") break;
                        decoder.decode(
                            new EncodedAudioChunk({
                                type: "key",
                                timestamp: read.frame.timestamp.asMicros(),
                                data: read.frame.payload,
                            }),
                        );
                    }
                })();
                return () => {
                    stop.abort();
                    consumer.close();
                    if (decoder.state !== "closed") decoder.close();
                    playback.port.postMessage({ kind: "remove", id });
                };
            };
            void (async () => {
                let stopTrack: (() => void) | undefined;
                let current: string | undefined;
                try {
                    for await (const { value } of Catalog.watch(broadcast)) {
                        if (life.signal.aborted) break;
                        const rendition = renditionOf(value);
                        const key =
                            rendition &&
                            `${rendition.track}:${rendition.config.codec}:${rendition.config.description ?? ""}`;
                        if (key === current) continue;
                        current = key;
                        stopTrack?.();
                        stopTrack = rendition
                            ? trackRead(rendition.track, rendition.config)
                            : undefined;
                    }
                } catch {
                    // A catalog that stops or fails reads as the voice leaving.
                } finally {
                    stopTrack?.();
                }
            })();
            return () => {
                life.abort();
                if (meter.silence() || heard) {
                    heard = false;
                    handlers.peerUpdated(participantId, { heard: false, speaking: false });
                }
                playback.port.postMessage({ kind: "remove", id });
            };
        };
        const peerOpen = (id: string): void => {
            if (peers.has(id) || id === session.participantId) return;
            const following = origin.follow(Moq.Path.from(id));
            const peer = { following, unwatch: () => undefined, meter: new SpeakingMeter() } as {
                following: Moq.Origin.Following;
                unwatch: () => void;
                stop?: () => void;
                meter: SpeakingMeter;
            };
            peers.set(id, peer);
            peer.unwatch = following.active.watch((broadcast) => {
                if (closed) return;
                peer.stop?.();
                peer.stop = broadcast ? peerRead(id, broadcast) : undefined;
            });
        };
        const peerClose = (id: string): void => {
            const peer = peers.get(id);
            if (!peer) return;
            peers.delete(id);
            peer.unwatch();
            peer.stop?.();
            peer.following.close();
            handlers.peerUpdated(id as HappyCallParticipantId, null);
        };
        cleanups.push(() => {
            for (const id of peers.keys()) peerClose(id);
        });
        const announced = origin.announced(Moq.Path.empty());
        cleanups.push(() => announced.close());
        void (async () => {
            try {
                for await (const event of announced) {
                    if (closed) break;
                    const id = Moq.Path.parts(event.prefix)[0];
                    if (id === undefined) continue;
                    if (event.kind === "present") peerOpen(id);
                    else peerClose(id);
                }
            } catch {
                // The announcements end with the connection; the store hears why there.
            }
        })();

        if (closed) throw aborted();
        const media: HappyCallMedia = {
            tokenUpdate(token) {
                if (!closed) tokens.set(tokensOf(token));
            },
            microphoneMutedUpdate(next) {
                if (closed) return;
                muted = next;
                for (const track of stream.getAudioTracks()) track.enabled = !next;
                if (next && self.silence()) handlers.selfSpeakingUpdated(false);
            },
            levelRead(participantId) {
                if (closed) return 0;
                return participantId === "self"
                    ? muted
                        ? 0
                        : self.level
                    : peerLevel(participantId);
            },
            close,
        };
        return media;
    } catch (error) {
        close();
        throw error;
    }
};
