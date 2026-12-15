import type { UserError } from "../types.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";

/**
 * Happy Calls: audio-only voice calls in Happy Messaging channels and direct
 * messages. Every call is recorded. A direct message rings the people in it;
 * a channel shows its call in progress for anyone to join.
 *
 * These are the client's own shapes for the server's `/v0/calls` routes. The
 * wire is read once, at the boundary in `callsRead.ts`.
 */

declare const callIdBrand: unique symbol;
declare const participantIdBrand: unique symbol;

export type HappyCallId = string & { readonly [callIdBrand]: true };
/** One person's place in one call: the name of the broadcast their voice is published as. */
export type HappyCallParticipantId = string & { readonly [participantIdBrand]: true };

/** `ringing` only in a direct message, until someone answers or it is missed. */
export type HappyCallStatus = "ringing" | "active" | "ended";

export type HappyCallEndReason = "hangup" | "missed" | "declined" | "timeout";

export interface HappyCallParticipant {
    readonly participantId: HappyCallParticipantId;
    readonly userId: string;
    readonly joinedAt: number;
    /** When they left; `null` while they are in it. */
    readonly leftAt: number | null;
    /** Whether the server sees their media connection. */
    readonly connected: boolean;
}

export interface HappyCall {
    readonly id: HappyCallId;
    readonly channelId: HappyMessagingChannelId;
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
    /** Whether the call is recorded, which every call is. */
    readonly recording: boolean;
    /** Everyone who has joined, in the order they joined, including those who left. */
    readonly participants: readonly HappyCallParticipant[];
}

/** The two codecs a call's media may carry, as WebCodecs names them. */
export interface HappyCallCodecs {
    /** `mp4a.40.2`: AAC-LC. */
    readonly preferred: string;
    /** `opus`. */
    readonly fallback: string;
}

/**
 * What the media engine needs to join a call's relay: where it is, the
 * credential it presents, and the one broadcast it may publish. Only the
 * calls store and the media engine it opens ever hold one.
 */
export interface HappyCallMediaSession {
    readonly relayUrl: string;
    readonly token: string;
    /** When `token` stops being accepted, in epoch milliseconds. */
    readonly expiresAt: number;
    /** The call's broadcast root on the relay, `calls/<callId>`. */
    readonly root: string;
    readonly participantId: HappyCallParticipantId;
    readonly codecs: HappyCallCodecs;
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
    readonly digest: string;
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

/** What an open call's media tells the store, on its own schedule. */
export interface HappyCallMediaHandlers {
    connectionUpdated(status: HappyCallMediaStatus): void;
    /** `null` once their broadcast is gone. */
    peerUpdated(participantId: HappyCallParticipantId, peer: HappyCallPeerMedia | null): void;
    selfSpeakingUpdated(speaking: boolean): void;
    /** The media ended for good; it has already released everything it held. */
    failed(error: UserError): void;
}

/** One call's open media: microphone, relay connection, playback. */
export interface HappyCallMedia {
    /** Presents a renewed credential before the current one expires. */
    tokenUpdate(token: string): void;
    microphoneMutedUpdate(muted: boolean): void;
    /** A voice's level from 0 to 1, read on demand; `self` for the microphone. */
    levelRead(participantId: HappyCallParticipantId | "self"): number;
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
    /** How far into the call playback is, in milliseconds, read on demand. */
    positionRead(): number;
    /** Releases every buffer, node and context. Idempotent. */
    close(): void;
}

/**
 * Loads a ready recording's voices through `fileRead`, each placed at its
 * track's start offset. Aborting `signal` while it loads releases whatever it
 * took.
 */
export type HappyCallRecordingPlayerOpen = (
    recording: HappyCallRecording,
    fileRead: (digest: string, signal: AbortSignal) => Promise<Blob>,
    handlers: HappyCallRecordingPlayerHandlers,
    signal: AbortSignal,
) => Promise<HappyCallRecordingPlayer>;
