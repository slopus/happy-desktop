import { Duration } from "@moq/clock";
import * as Catalog from "@moq/hang/catalog";
import * as Container from "@moq/hang/container";
import * as Json from "@moq/json";
import * as Moq from "@moq/net";
import { Signal } from "@moq/signals";
import {
    HAPPY_CALL_FRAME_SCHEME,
    UserError,
    type HappyCallCodecs,
    type HappyCallMedia,
    type HappyCallMediaHandlers,
    type HappyCallMediaOpen,
    type HappyCallMediaSession,
    type HappyCallParticipantId,
    type HappyCallRelay,
} from "happy-desktop-state";
import workletUrl from "./callAudio.worklet.ts?worker&url";
import {
    callFrameCounterNext,
    callFrameKeyImport,
    callFrameOpen,
    callFrameSeal,
    callFrameSenderKey,
} from "./callFrameCrypto";

/*
 * A call's media, in the browser: the microphone encoded with WebCodecs and
 * published over MoQ as this participant's hang broadcast, and every other
 * listed participant's broadcast under the call's namespace decoded and mixed through an AudioWorklet.
 * WebTransport is raced against the WebSocket fallback by `@moq/net`. Every
 * frame is sealed with the call's key (happy-calls-frame-v1, `callFrameCrypto`)
 * before it leaves, and opened before it is decoded; the relay sees only the
 * timestamps.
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
/**
 * How often the catalog is published again, in a group of its own. A relay without FETCH
 * (Cloudflare's draft-18 relay) starts a subscriber that joins a track others already follow at
 * the next group, so a catalog published once never reaches anyone who asks for it later: a
 * participant who joins after the others never hears them, and the recorder, reconnecting, never
 * records them again. Each restatement is a group such a subscriber starts at.
 */
const CATALOG_RESTATE_MS = 1_000;
/** How soon a participant's broadcast is asked for again when it is not there, doubling to the most. */
const PEER_RETRY_MIN_MS = 250;
const PEER_RETRY_MAX_MS = 2_000;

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
                // Windows' Media Foundation encoder takes only 96, 128, 160 or 192 kbps
                // and refuses any other once configured, after the codec was picked.
                bitrate: 96_000,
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
 * platform has an encoder for it (macOS, Windows), otherwise Opus.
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

/** A path the server named, as `@moq/net` holds it; empty for the relay's top. */
function pathOf(name: string): Moq.Path.Valid {
    return name === "" ? Moq.Path.empty() : Moq.Path.from(name);
}

/**
 * Where another participant publishes, by the layout the session itself
 * shows: this window's own broadcast, relative to the namespace, with its
 * participant ID in one segment. `undefined` when that segment is not there,
 * where only the relay's announcements can name others' broadcasts.
 */
export function callPeerPathOf(
    session: HappyCallMediaSession,
): ((participantId: string) => Moq.Path.Valid) | undefined {
    if (session.publish === null) return undefined;
    const namespace = pathOf(session.namespace);
    const relative = Moq.Path.stripPrefix(namespace, pathOf(session.publish));
    if (relative === null) return undefined;
    const segments = Moq.Path.parts(relative);
    const at = segments.indexOf(session.participantId);
    if (at < 0) return undefined;
    return (participantId) =>
        Moq.Path.join(
            namespace,
            Moq.Path.from(
                ...segments.map((segment, index) => (index === at ? participantId : segment)),
            ),
        );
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

/**
 * The desktop shell's leave for a call to use the microphone, which it holds
 * only while a call does. A host without one (the browser) leaves the
 * browser's own permission prompt to answer.
 */
export interface CallMicrophoneAccess {
    /**
     * Lets this window capture the microphone, asking the system the first
     * time: `denied` where the person turned it off for Happy in the system's
     * settings, `restricted` where a profile holds it off.
     */
    start(): Promise<"granted" | "denied" | "restricted">;
    /** Takes the leave back. */
    revoke(): Promise<void>;
    /** Opens the system's microphone privacy settings, where there are any to open. */
    settingsOpen?(): Promise<void>;
}

/**
 * The microphone turned off for Happy in the system's settings, where turning
 * it on is the person's to do: the notice offers to open them.
 */
export const CALL_MICROPHONE_SYSTEM_DENIED = "microphoneSystemDenied";

/**
 * The microphone, with the call's processing on, or a displayable refusal
 * that says why, under the call's own "Microphone unavailable".
 */
async function microphoneOpen(access: CallMicrophoneAccess | undefined): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia)
        throw new UserError("This window can't use a microphone.", "microphonePermission");
    if (access) {
        const granted = await access.start().catch((error: unknown) => {
            throw new UserError(
                "The microphone couldn't be opened.",
                "microphonePermission",
                error,
            );
        });
        if (granted === "denied")
            throw new UserError(
                "Allow Happy in System Settings › Privacy & Security › Microphone.",
                CALL_MICROPHONE_SYSTEM_DENIED,
            );
        if (granted === "restricted")
            throw new UserError(
                "This Mac's settings don't let Happy use the microphone.",
                "microphonePermission",
            );
    }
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
                throw new UserError(
                    "Check microphone permissions, then try again.",
                    "microphonePermission",
                    error,
                );
            if (error instanceof DOMException && error.name === "NotFoundError")
                throw new UserError("No microphone is connected.", "microphonePermission", error);
            throw new UserError(
                "The microphone couldn't be opened.",
                "microphonePermission",
                error,
            );
        });
}

/** A participant's catalog: hang's own fields, and each audio rendition's encryption. */
interface CallCatalog {
    readonly root: Catalog.Root;
    /** The `encryption` each audio rendition declares, which hang's schema does not keep. */
    readonly encryption: ReadonlyMap<string, string>;
}

/** Reads a catalog as hang does, keeping each audio rendition's `encryption` beside it. */
function callCatalogSchema(path: Moq.Path.Valid): Json.Schema<CallCatalog> {
    return {
        parse(value) {
            const root = Catalog.checkResolvable(
                Catalog.checkRenditions(Catalog.RootSchema.parse(value)),
                path,
            );
            const encryption = new Map<string, string>();
            const audio = (value as { audio?: { renditions?: unknown } } | null)?.audio;
            const renditions = audio?.renditions;
            if (typeof renditions === "object" && renditions !== null)
                for (const [name, rendition] of Object.entries(renditions)) {
                    const scheme = (rendition as { encryption?: unknown } | null)?.encryption;
                    if (typeof scheme === "string") encryption.set(name, scheme);
                }
            return { root, encryption };
        },
    };
}

/**
 * The first audio rendition a catalog declares, by its track name, and only
 * one sealed with the call's scheme.
 */
function renditionOf(
    catalog: CallCatalog,
): { readonly track: string; readonly config: Catalog.AudioConfig } | undefined {
    const [entry] = Catalog.Audio.ranked(catalog.root.audio?.renditions ?? {});
    if (!entry) return undefined;
    const [name, config] = entry;
    if (config.container.kind !== "legacy") return undefined;
    // Unsealed audio, or audio sealed another way, is refused.
    if (catalog.encryption.get(name) !== HAPPY_CALL_FRAME_SCHEME) return undefined;
    return { track: Catalog.track(config, name), config };
}

/** Opens a call's media, asking `access` for the microphone first where the host gives one. */
export function callMediaOpenCreate(access?: CallMicrophoneAccess): HappyCallMediaOpen {
    return (session, handlers, signal) => callMediaOpenWith(access, session, handlers, signal);
}

async function callMediaOpenWith(
    access: CallMicrophoneAccess | undefined,
    session: HappyCallMediaSession,
    handlers: HappyCallMediaHandlers,
    signal: AbortSignal,
): Promise<HappyCallMedia> {
    if (signal.aborted) throw aborted();
    if (typeof AudioDecoder === "undefined" || typeof AudioEncoder === "undefined")
        throw new UserError("Calls need a newer version of the app to send and play audio.");
    const codec = await callAudioCodecPick(session.codecs);
    if (!codec) throw new UserError("This device can't encode audio for calls.");
    if (session.publish === null)
        throw new UserError("This call gives you nowhere to speak.", "connection");
    const publishPath = pathOf(session.publish);
    const namespace = pathOf(session.namespace);
    const peerPathOf = callPeerPathOf(session);
    // The call's key, and this window's own sender key, before anything is sent.
    const encryption = session.media;
    let callKey: CryptoKey;
    let ownKey: CryptoKey;
    try {
        callKey = await callFrameKeyImport(encryption.key);
        ownKey = await callFrameSenderKey(callKey, session.participantId, AUDIO_TRACK);
    } catch (error) {
        throw new UserError("This call's audio couldn't be secured.", "connection", error);
    }
    const stats = { framesSent: 0, framesReceived: 0, framesDropped: 0 };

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

    try {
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
        // The microphone feeds it once it opens; until then the call is heard
        // and nothing is sent.
        const capture = new AudioWorkletNode(context, "happy-call-capture", {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [1],
        });
        const sink = context.createGain();
        sink.gain.value = 0;
        capture.connect(sink).connect(context.destination);
        cleanups.push(() => {
            capture.port.onmessage = null;
            capture.disconnect();
            sink.disconnect();
        });

        // The relay: one origin carries this broadcast out and everyone else's in.
        const origin = new Moq.Origin.Producer();
        cleanups.push(() => origin.close());
        // The relay as the server gave it: its URL dialed verbatim, its token
        // presented in SETUP only when given, and only its protocols offered.
        let relay = session.relay;
        const tokensOf = (next: HappyCallRelay): readonly string[] =>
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
        // A refused or unreachable relay stops dialing: the call stays, and the
        // store's renewed credential (`relayUpdate`) dials it again.
        let refused = false;
        cleanups.push(
            connection.error.watch((error) => {
                if (!error || closed) return;
                refused = true;
                handlers.relayRefused(
                    new UserError("The call's audio connection was refused.", "connection", error),
                );
            }),
        );

        // Publishing: a hidden route until its catalog exists, then announced.
        const route = origin.route(publishPath, { hidden: true });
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
        // Deltas on, so a cut followed by the same value restates it in a new group.
        const catalog = new Json.Snapshot.Producer<Catalog.Root>({ track: catalogTrack });
        cleanups.push(() => catalog.close());
        let catalogRoot: Catalog.Root | undefined;
        const catalogRestate = setInterval(() => {
            if (closed || catalogRoot === undefined) return;
            catalog.cut();
            try {
                catalog.update(catalogRoot, Json.next(catalogTrack, Moq.Time.Timestamp.now()));
            } catch {
                // A catalog that failed or closed takes no more; what it published stands.
            }
        }, CATALOG_RESTATE_MS);
        cleanups.push(() => clearInterval(catalogRestate));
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
            // hang's schema keeps no `encryption`; the catalog carries it beside the config.
            const rendition = { ...config, encryption: encryption.scheme };
            const root = Catalog.encode({
                audio: { renditions: { [AUDIO_TRACK]: rendition } },
            } as Catalog.Root);
            catalog.update(root, Json.next(catalogTrack, Moq.Time.Timestamp.now()));
            catalogRoot = root;
            route.announce();
        };

        /** The sealed frames still being written, in order. */
        let sending: Promise<void> = Promise.resolve();
        const encoderMake = (): AudioEncoder => {
            const made = new AudioEncoder({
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
                    const timestamp = chunk.timestamp;
                    const producer = publisher!;
                    // Sealed off the encoder's callback, in order: each frame takes its
                    // counter now and is written once every frame before it is.
                    const payload = new Uint8Array(chunk.byteLength);
                    chunk.copyTo(payload);
                    const counter = callFrameCounterNext(session.participantId, AUDIO_TRACK);
                    const key = ownKey;
                    sending = sending
                        .then(() => callFrameSeal(key, counter, timestamp, payload))
                        .then(
                            (sealed) => {
                                if (closed) return;
                                producer.encode(sealed, Duration.micros(timestamp), keyframe);
                                stats.framesSent++;
                            },
                            () => {
                                stats.framesDropped++;
                            },
                        );
                },
                error: (error) =>
                    microphoneLost(
                        new UserError(
                            "The microphone's audio couldn't be encoded.",
                            "microphonePermission",
                            error,
                        ),
                    ),
            });
            made.configure(codec.encoder);
            return made;
        };
        let encoder = encoderMake();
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
            if (closed || microphone === undefined || encoder.state !== "configured") return;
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

        /** The open microphone and its source in the capture graph. */
        let microphone:
            | { readonly stream: MediaStream; readonly source: MediaStreamAudioSourceNode }
            | undefined;
        /** Counts microphone requests, so only the latest one's answer is taken. */
        let microphoneRequest = 0;
        const microphoneRelease = (): void => {
            const held = microphone;
            microphone = undefined;
            if (held === undefined) return;
            held.source.disconnect();
            for (const track of held.stream.getTracks()) {
                track.onended = null;
                track.stop();
            }
        };
        // Released first, then the leave to open it is taken back.
        if (access) cleanups.push(() => void access.revoke().catch(() => undefined));
        cleanups.push(microphoneRelease);
        /** The microphone is gone, or will not send: the call goes on, heard and silent. */
        const microphoneLost = (error: UserError): void => {
            if (closed) return;
            microphoneRequest += 1;
            microphoneRelease();
            if (encoder.state !== "closed") encoder.close();
            if (self.silence()) handlers.selfSpeakingUpdated(false);
            handlers.microphoneUpdated({ status: "unavailable", error });
        };
        /** Asks for the microphone and, once it opens, sends from it. */
        const microphoneStart = (): void => {
            if (closed) return;
            const request = ++microphoneRequest;
            microphoneRelease();
            handlers.microphoneUpdated({ status: "opening" });
            void microphoneOpen(access).then(
                (stream) => {
                    if (closed || request !== microphoneRequest) {
                        for (const track of stream.getTracks()) track.stop();
                        return;
                    }
                    if (encoder.state === "closed") encoder = encoderMake();
                    for (const track of stream.getAudioTracks()) {
                        track.enabled = !muted;
                        track.onended = () =>
                            microphoneLost(
                                new UserError(
                                    "The microphone was disconnected, or its access was turned off.",
                                    "microphonePermission",
                                ),
                            );
                    }
                    // After a gap the timeline picks up at the call's own clock,
                    // so a voice that comes back is not heard as running late.
                    samplesSent = Math.max(
                        samplesSent,
                        Math.round(context.currentTime * SAMPLE_RATE),
                    );
                    pending = new Float32Array(FRAME_SAMPLES);
                    pendingFilled = 0;
                    groupStart = undefined;
                    const source = context.createMediaStreamSource(stream);
                    source.connect(capture);
                    microphone = { stream, source };
                    handlers.microphoneUpdated({ status: "on" });
                },
                (error: unknown) => {
                    if (closed || request !== microphoneRequest) return;
                    handlers.microphoneUpdated({
                        status: "unavailable",
                        error:
                            error instanceof UserError
                                ? error
                                : new UserError(
                                      "The microphone couldn't be opened.",
                                      "microphonePermission",
                                      error,
                                  ),
                    });
                },
            );
        };

        // Subscribing: the broadcast of everyone the call lists, one reader each.
        // The relay is shared, so a broadcast under the namespace that is not
        // a participant's is never read.
        interface Peer {
            readonly life: AbortController;
            readonly meter: SpeakingMeter;
            /** Each sender track's key, derived once. */
            readonly keys: Map<string, Promise<CryptoKey>>;
            /** The highest counter opened per track: an older or repeated one is a replay. */
            readonly highest: Map<string, bigint>;
            /** Where the relay announced their broadcast, where the session's layout does not say. */
            announced?: Moq.Path.Valid;
            /** Ends a wait between requests early, when the relay announces the broadcast. */
            wake?: () => void;
        }
        const peers = new Map<string, Peer>();
        const peerLevel = (id: string): number => peers.get(id)?.meter.level ?? 0;
        const peerKeyOf = (peer: Peer, id: string, track: string): Promise<CryptoKey> => {
            let key = peer.keys.get(track);
            if (key === undefined) {
                key = callFrameSenderKey(callKey, id, track);
                peer.keys.set(track, key);
            }
            return key;
        };
        const peerRead = (
            id: string,
            peer: Peer,
            broadcast: Moq.Broadcast.Consumer,
        ): (() => void) => {
            const life = new AbortController();
            const participantId = id as HappyCallParticipantId;
            const meter = peer.meter;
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
                const keyRead = peerKeyOf(peer, id, name);
                void (async () => {
                    const { supported } = await AudioDecoder.isConfigSupported(decoderConfig).catch(
                        () => ({
                            supported: false,
                        }),
                    );
                    const key = await keyRead.catch(() => undefined);
                    if (!supported || key === undefined || stop.signal.aborted) return;
                    decoder.configure(decoderConfig);
                    for (;;) {
                        const read = await consumer.next().catch(() => undefined);
                        if (!read || stop.signal.aborted) break;
                        if (read.kind !== "frame") continue;
                        if (decoder.state !== "configured") break;
                        const timestamp = read.frame.timestamp.asMicros();
                        // Opened here, off the audio thread; a frame that fails is dropped.
                        const opened = await callFrameOpen(key, timestamp, read.frame.payload);
                        if (stop.signal.aborted) break;
                        const highest = peer.highest.get(name);
                        if (
                            opened === undefined ||
                            (highest !== undefined && opened.counter <= highest)
                        ) {
                            stats.framesDropped++;
                            continue;
                        }
                        peer.highest.set(name, opened.counter);
                        const payload = opened.payload;
                        stats.framesReceived++;
                        if (decoder.state !== "configured") break;
                        try {
                            decoder.decode(
                                new EncodedAudioChunk({ type: "key", timestamp, data: payload }),
                            );
                        } catch {
                            stats.framesDropped++;
                        }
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
                const catalog = new Json.Snapshot.Consumer({
                    track: broadcast.track(Catalog.TRACK),
                    schema: callCatalogSchema(broadcast.path),
                    priority: Catalog.PRIORITY.catalog,
                    delay: Duration.ZERO,
                });
                life.signal.addEventListener("abort", () => catalog.close(), { once: true });
                try {
                    for (;;) {
                        const next = await catalog.latest();
                        if (!next || life.signal.aborted) break;
                        const rendition = renditionOf(next.value);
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
                    catalog.close();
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
        /**
         * Reads a participant's broadcast for as long as they are in the call:
         * asked for by its path, which works on a relay that announces nothing,
         * and asked again whenever it ends or is not there yet.
         */
        const peerOpen = (id: string): void => {
            if (peers.has(id) || id === session.participantId) return;
            const peer: Peer = {
                life: new AbortController(),
                meter: new SpeakingMeter(),
                keys: new Map(),
                highest: new Map(),
            };
            peers.set(id, peer);
            const known = peerPathOf?.(id);
            void (async () => {
                let wait = PEER_RETRY_MIN_MS;
                while (!peer.life.signal.aborted && !closed) {
                    const path = known ?? peer.announced;
                    if (path === undefined) {
                        // Nothing names their broadcast yet: wait for the relay to announce it.
                        await new Promise<void>((resolve) => {
                            const done = (): void => {
                                peer.life.signal.removeEventListener("abort", done);
                                resolve();
                            };
                            peer.wake = done;
                            peer.life.signal.addEventListener("abort", done, { once: true });
                        });
                        peer.wake = undefined;
                        continue;
                    }
                    const request = origin.request(path);
                    const ended = (): void => request.close();
                    peer.life.signal.addEventListener("abort", ended, { once: true });
                    try {
                        const broadcast = await request.broadcast();
                        wait = PEER_RETRY_MIN_MS;
                        const stop = peerRead(id, peer, broadcast);
                        await Promise.resolve(request.closed).catch(() => undefined);
                        stop();
                    } catch {
                        // Not there yet, or gone: asked again below.
                    } finally {
                        peer.life.signal.removeEventListener("abort", ended);
                        request.close();
                    }
                    if (peer.life.signal.aborted || closed) break;
                    await new Promise<void>((resolve) => {
                        const done = (): void => {
                            clearTimeout(timer);
                            peer.life.signal.removeEventListener("abort", done);
                            resolve();
                        };
                        const timer = setTimeout(done, wait);
                        peer.wake = done;
                        peer.life.signal.addEventListener("abort", done, { once: true });
                    });
                    peer.wake = undefined;
                    wait = Math.min(PEER_RETRY_MAX_MS, wait * 2);
                }
            })();
        };
        const peerClose = (id: string): void => {
            const peer = peers.get(id);
            if (!peer) return;
            peers.delete(id);
            peer.life.abort();
            handlers.peerUpdated(id as HappyCallParticipantId, null);
        };
        cleanups.push(() => {
            for (const id of peers.keys()) peerClose(id);
        });
        // Where the relay announces broadcasts, an announcement asks for a listed one at once,
        // and names it where the session's layout does not.
        const announced = origin.announced(namespace);
        cleanups.push(() => announced.close());
        void (async () => {
            try {
                for await (const event of announced) {
                    if (closed) break;
                    if (event.kind !== "present") continue;
                    const below = Moq.Path.stripPrefix(namespace, event.prefix);
                    if (below === null) continue;
                    // A listed participant's ID among the broadcast's segments names it theirs.
                    for (const segment of Moq.Path.parts(below)) {
                        const peer = peers.get(segment);
                        if (peer === undefined) continue;
                        peer.announced ??= event.prefix;
                        peer.wake?.();
                        break;
                    }
                }
            } catch {
                // The announcements end with the connection; the store hears why there.
            }
        })();

        if (closed) throw aborted();
        microphoneStart();
        const media: HappyCallMedia = {
            relayUpdate(next) {
                if (closed) return;
                const previous = relay;
                relay = next;
                const sameProtocols =
                    next.protocols.length === previous.protocols.length &&
                    next.protocols.every(
                        (protocol, index) => previous.protocols[index] === protocol,
                    );
                // In band only where the session granted the last token in band (moq-lite-07);
                // moq-transport has no AUTH exchange, so a new token means a new dial.
                const inBand =
                    next.url === previous.url &&
                    sameProtocols &&
                    connection.auth.peek()?.grant.peek() !== undefined;
                tokens.set(tokensOf(next));
                // A new dial keeps the origin, so the broadcast and every reader resume on it.
                if (!sameProtocols) connection.versions.set([...next.protocols]);
                if (next.url !== previous.url || (sameProtocols && !inBand))
                    connection.url.set(new URL(next.url));
                // A relay that refused the last dial stopped trying: dial it again.
                if (refused) {
                    refused = false;
                    connection.enabled.set(false);
                    connection.enabled.set(true);
                }
            },
            participantsUpdate(participantIds) {
                if (closed) return;
                const listed = new Set<string>(participantIds);
                for (const id of peers.keys()) if (!listed.has(id)) peerClose(id);
                for (const id of listed) peerOpen(id);
            },
            microphoneMutedUpdate(next) {
                if (closed) return;
                muted = next;
                for (const track of microphone?.stream.getAudioTracks() ?? [])
                    track.enabled = !next;
                if (next && self.silence()) handlers.selfSpeakingUpdated(false);
            },
            microphoneRetry() {
                if (closed || microphone !== undefined) return;
                microphoneStart();
            },
            levelRead(participantId) {
                if (closed) return 0;
                return participantId === "self"
                    ? muted || microphone === undefined
                        ? 0
                        : self.level
                    : peerLevel(participantId);
            },
            statsRead: () => ({ ...stats }),
            close,
        };
        return media;
    } catch (error) {
        close();
        throw error;
    }
}
