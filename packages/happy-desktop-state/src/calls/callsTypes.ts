import type { UserError } from "../types.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";

/**
 * Happy Calls carry audio in channels, direct messages and conversations with an agent.
 * A direct message rings. A channel shows a call others can join. An agent call is
 * private, starts straight away and has no recording.
 *
 * These are the client's own shapes for the server's `/v0/calls` routes. The
 * wire is read once, at the boundary in `callsRead.ts`.
 */

declare const callIdBrand: unique symbol;
declare const participantIdBrand: unique symbol;

export type HappyCallId = string & { readonly [callIdBrand]: true };
/** One person's place in one call: the name of the broadcast their voice is published as. */
export type HappyCallParticipantId = string & { readonly [participantIdBrand]: true };

/** Effective member-specific Cloud Voice configuration, never a provider credential. */
export interface HappyVoicePlugin {
    readonly pluginId: string;
    readonly name: string;
    readonly provider: string;
    readonly enabled: boolean;
    readonly pricePerMinuteMicros: number;
}

/** The member who saw these terms must still be the one placing the call. */
export interface HappyVoiceOffer extends HappyVoicePlugin {
    readonly viewerId: string;
}

/** `ringing` only in a direct message, until someone answers or it is missed. */
export type HappyCallStatus = "ringing" | "active" | "ended";

export type HappyCallEndReason = "hangup" | "missed" | "declined" | "timeout" | "failed";

interface HappyCallPlace {
    readonly participantId: HappyCallParticipantId;
    readonly joinedAt: number;
    /** When they left; `null` while they are in it. */
    readonly leftAt: number | null;
    /** Whether the server sees their media connection. */
    readonly connected: boolean;
}

export interface HappyCallUser extends HappyCallPlace {
    readonly role: "user";
    readonly userId: string;
}

export interface HappyCallAgent extends HappyCallPlace {
    readonly role: "agent";
    readonly userId: null;
    readonly agentId: string;
    readonly agentTitle: string;
}

export type HappyCallParticipant = HappyCallUser | HappyCallAgent;

interface HappyCallInfo {
    readonly id: HappyCallId;
    readonly status: HappyCallStatus;
    /** Why it ended; `null` while it has not, or when the server did not say. */
    readonly endReason: HappyCallEndReason | null;
    readonly startedBy: string;
    readonly startedAt: number;
    /**
     * When someone other than the caller joined a direct message's call; a
     * channel's call is answered as it starts. `null` while it rings.
     */
    readonly answeredAt: number | null;
    readonly endedAt: number | null;
    /** Who declined a direct message's call, by user ID. */
    readonly declinedBy: readonly string[];
}

export interface HappyMessagingCall extends HappyCallInfo {
    readonly kind: "messaging";
    readonly channelId: HappyMessagingChannelId;
    readonly recording: boolean;
    readonly participants: readonly HappyCallUser[];
}

export interface HappyAgentCall extends HappyCallInfo {
    readonly kind: "agent";
    readonly channelId: null;
    readonly agentId: string;
    readonly agentTitle: string;
    readonly status: "active" | "ended";
    readonly recording: false;
    readonly participants: readonly HappyCallParticipant[];
}

export type HappyCall = HappyMessagingCall | HappyAgentCall;

/** The two codecs a call's media may carry, as WebCodecs names them. */
export interface HappyCallCodecs {
    /** `mp4a.40.2`: AAC-LC. */
    readonly preferred: string;
    /** `opus`. */
    readonly fallback: string;
}

/** The one frame encryption scheme calls use: AES-256-GCM per frame, keyed per sender. */
export const HAPPY_CALL_FRAME_SCHEME = "happy-calls-frame-v1";

/** The call's media key, chosen by the server and the same for everyone in the call. */
export interface HappyCallMediaEncryption {
    readonly scheme: typeof HAPPY_CALL_FRAME_SCHEME;
    /** 32 bytes, base64. */
    readonly key: string;
}

/**
 * The relay a call's media goes through, exactly as the server gave it, so
 * the relay provider can change without the client changing.
 */
export interface HappyCallRelay {
    /** Dialed verbatim; it may carry the credential. Never built or parsed. */
    readonly url: string;
    /** A credential presented in SETUP, when the server gives one. */
    readonly token: string | null;
    /** The MoQ versions to offer, as `@moq/net` names them; only these. */
    readonly protocols: readonly string[];
    /** When the relay stops accepting this credential, in epoch milliseconds. */
    readonly expiresAt: number;
}

/**
 * What the media engine needs to take part in a call: the relay, the
 * namespace its broadcasts sit under, the one broadcast it publishes, and
 * the key every frame is sealed with. Only the calls store and the media
 * engine it opens ever hold one.
 */
export interface HappyCallMediaSession {
    readonly relay: HappyCallRelay;
    /** Where the call's broadcasts are discovered and subscribed. */
    readonly namespace: string;
    /** The one broadcast this window publishes, exactly; `null` publishes nothing. */
    readonly publish: string | null;
    readonly participantId: HappyCallParticipantId;
    readonly codecs: HappyCallCodecs;
    readonly media: HappyCallMediaEncryption;
}

export type HappyCallRecordingStatus = "recording" | "processing" | "ready" | "failed";

/** One person's voice in a call's recording, as its own file. */
export interface HappyCallRecordingTrack {
    readonly participantId: HappyCallParticipantId;
    readonly userId: string;
    /** The track it recorded, in that participant's broadcast. */
    readonly track: string;
    readonly codec: string;
    readonly mime: string;
    /** Where the track starts, measured from the start of the call. */
    readonly startOffsetMs: number;
    readonly durationMs: number;
    /** The bytes recorded so far; the server serves the track by its participant and name. */
    readonly size: number;
}

export interface HappyCallRecording {
    readonly callId: HappyCallId;
    readonly status: HappyCallRecordingStatus;
    readonly durationMs: number | null;
    readonly tracks: readonly HappyCallRecordingTrack[];
}

/** What this window's media sees of another person in its call. */
export interface HappyCallPeerMedia {
    /** Their voice is arriving. */
    readonly heard: boolean;
    readonly speaking: boolean;
}

/** How this window's own media connection to the call's relay stands. */
export type HappyCallMediaStatus = "connecting" | "connected" | "reconnecting";

/**
 * Whether this window's microphone feeds its call. Without one the window
 * stays in the call and listens; asking again (`microphoneRetry`) publishes
 * from it once it opens, without joining again.
 */
export type HappyCallMicrophone =
    | {
          readonly status: "opening";
          /** Why it was unavailable, while it is asked for again. */
          readonly after?: UserError;
      }
    | { readonly status: "on" }
    | { readonly status: "unavailable"; readonly error: UserError };

/** What an open call's media tells the store, on its own schedule. */
export interface HappyCallMediaHandlers {
    connectionUpdated(status: HappyCallMediaStatus): void;
    /**
     * The relay would not take this window's session, or gave up dialing it.
     * The media keeps everything else open; the call goes on once a renewed
     * credential arrives through `relayUpdate`.
     */
    relayRefused(error: UserError): void;
    microphoneUpdated(microphone: HappyCallMicrophone): void;
    /** `null` once their broadcast is gone. */
    peerUpdated(participantId: HappyCallParticipantId, peer: HappyCallPeerMedia | null): void;
    selfSpeakingUpdated(speaking: boolean): void;
}

/** Counts of a call's media frames, read on demand. */
export interface HappyCallMediaStats {
    readonly framesSent: number;
    readonly framesReceived: number;
    /** Frames that failed to decrypt, were replayed, or were not sealed when they had to be. */
    readonly framesDropped: number;
}

/** One call's open media: microphone, relay connection, playback. */
export interface HappyCallMedia {
    /**
     * Moves to a renewed relay credential: presented in band where the
     * session supports it, else by redialing, keeping the call.
     */
    relayUpdate(relay: HappyCallRelay): void;
    /**
     * Who else is in the call now, by their place in it. Only their
     * broadcasts are played: the relay may carry others under the namespace.
     */
    participantsUpdate(participantIds: readonly HappyCallParticipantId[]): void;
    microphoneMutedUpdate(muted: boolean): void;
    /** Asks for the microphone again where it is unavailable, keeping the call. */
    microphoneRetry(): void;
    /** A voice's level from 0 to 1, read on demand; `self` for the microphone. */
    levelRead(participantId: HappyCallParticipantId | "self"): number;
    statsRead(): HappyCallMediaStats;
    /** Releases every track, timer and connection. Idempotent. */
    close(): void;
}

/**
 * Opens a call's media. The calls store calls it once per joined call and
 * closes what it returns when the call ends here; aborting `signal` while it
 * opens releases whatever it took.
 */
export type HappyCallMediaOpen = (
    session: HappyCallMediaSession,
    handlers: HappyCallMediaHandlers,
    signal: AbortSignal,
) => Promise<HappyCallMedia>;

/** What a recording's player tells the history store, on its own schedule. */
export interface HappyCallRecordingPlayerHandlers {
    /** It played to the end and stopped there. */
    ended(): void;
    /** It stopped for good; it has already released everything it held. */
    failed(error: UserError): void;
}

/** One recording, loaded and ready to play its voices together. */
export interface HappyCallRecordingPlayer {
    /** Plays from where it was paused, or from the start once it ended. */
    play(): void;
    pause(): void;
    /** Moves playback to this far into the call, playing on if it was playing. */
    seek(positionMs: number): void;
    /** How far into the call playback is, in milliseconds, read on demand. */
    positionRead(): number;
    /** Releases every buffer, node and context. Idempotent. */
    close(): void;
}

/**
 * Loads a ready recording's voices through `trackRead`, each placed at its
 * track's start offset. Aborting `signal` while it loads releases whatever it
 * took.
 */
export type HappyCallRecordingPlayerOpen = (
    recording: HappyCallRecording,
    trackRead: (track: HappyCallRecordingTrack, signal: AbortSignal) => Promise<Blob>,
    handlers: HappyCallRecordingPlayerHandlers,
    signal: AbortSignal,
) => Promise<HappyCallRecordingPlayer>;
