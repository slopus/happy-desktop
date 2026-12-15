import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";
import { UserError } from "../types.js";
import { messagingListOf, messagingRecordOf } from "../messaging/messagingRead.js";
import type {
    HappyCall,
    HappyCallEndReason,
    HappyCallId,
    HappyCallMediaSession,
    HappyCallParticipant,
    HappyCallParticipantId,
    HappyCallRecording,
    HappyCallRecordingStatus,
    HappyCallRecordingTrack,
    HappyCallStatus,
} from "./callsTypes.js";

/**
 * The boundary where `/v0/calls` answers become the calls' own types. A value
 * that is not the shape the contract names is refused here, as `undefined`.
 */

/** A time the server gives in milliseconds, or as an ISO string. */
function timeOf(value: unknown): number | undefined {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
        const time = Date.parse(value);
        return Number.isFinite(time) ? time : undefined;
    }
    return undefined;
}

function countOf(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function textOf(value: unknown): string | undefined {
    return typeof value === "string" && value !== "" ? value : undefined;
}

function statusOf(value: unknown): HappyCallStatus | undefined {
    return value === "ringing" || value === "active" || value === "ended" ? value : undefined;
}

function endReasonOf(value: unknown): HappyCallEndReason | undefined {
    return value === "hangup" || value === "missed" || value === "declined" || value === "timeout"
        ? value
        : undefined;
}

function recordingStatusOf(value: unknown): HappyCallRecordingStatus | undefined {
    return value === "recording" ||
        value === "processing" ||
        value === "ready" ||
        value === "failed"
        ? value
        : undefined;
}

function participantRead(value: unknown): HappyCallParticipant | undefined {
    const fields = messagingRecordOf(value);
    const participantId = textOf(fields?.participantId);
    const userId = textOf(fields?.userId);
    const joinedAt = timeOf(fields?.joinedAt);
    if (participantId === undefined || userId === undefined || joinedAt === undefined)
        return undefined;
    return {
        participantId: participantId as HappyCallParticipantId,
        userId,
        joinedAt,
        leftAt: timeOf(fields?.leftAt) ?? null,
        connected: fields?.connected === true,
    };
}

export function callRead(value: unknown): HappyCall | undefined {
    const fields = messagingRecordOf(value);
    const id = textOf(fields?.id);
    const channelId = textOf(fields?.channelId);
    const status = statusOf(fields?.status);
    const startedBy = textOf(fields?.startedBy);
    const startedAt = timeOf(fields?.startedAt);
    if (
        id === undefined ||
        channelId === undefined ||
        status === undefined ||
        startedBy === undefined ||
        startedAt === undefined
    )
        return undefined;
    return {
        id: id as HappyCallId,
        channelId: channelId as HappyMessagingChannelId,
        status,
        endReason: endReasonOf(fields?.endReason) ?? null,
        startedBy,
        startedAt,
        answeredAt: timeOf(fields?.answeredAt) ?? null,
        endedAt: timeOf(fields?.endedAt) ?? null,
        declinedBy: messagingListOf(fields?.declinedBy).flatMap((entry) => {
            const userId = textOf(entry);
            return userId === undefined ? [] : [userId];
        }),
        recording: fields?.recording === true,
        participants: messagingListOf(fields?.participants).flatMap((entry) => {
            const participant = participantRead(entry);
            return participant ? [participant] : [];
        }),
    };
}

export function callSessionRead(value: unknown): HappyCallMediaSession | undefined {
    const fields = messagingRecordOf(value);
    const relayUrl = textOf(fields?.relayUrl);
    const token = textOf(fields?.token);
    const expiresAt = timeOf(fields?.expiresAt);
    const root = textOf(fields?.root);
    const participantId = textOf(fields?.participantId);
    const codecs = messagingRecordOf(fields?.codecs);
    const preferred = textOf(codecs?.preferred);
    const fallback = textOf(codecs?.fallback);
    if (
        relayUrl === undefined ||
        token === undefined ||
        expiresAt === undefined ||
        root === undefined ||
        participantId === undefined ||
        preferred === undefined ||
        fallback === undefined
    )
        return undefined;
    return {
        relayUrl,
        token,
        expiresAt,
        root,
        participantId: participantId as HappyCallParticipantId,
        codecs: { preferred, fallback },
    };
}

function recordingTrackRead(value: unknown): HappyCallRecordingTrack | undefined {
    const fields = messagingRecordOf(value);
    const participantId = textOf(fields?.participantId);
    const userId = textOf(fields?.userId);
    const track = textOf(fields?.track);
    const codec = textOf(fields?.codec);
    const mime = textOf(fields?.mime);
    const startOffsetMs = countOf(fields?.startOffsetMs);
    const durationMs = countOf(fields?.durationMs);
    const digest = textOf(fields?.digest);
    const size = countOf(fields?.size);
    if (
        participantId === undefined ||
        userId === undefined ||
        track === undefined ||
        codec === undefined ||
        mime === undefined ||
        startOffsetMs === undefined ||
        durationMs === undefined ||
        digest === undefined ||
        size === undefined
    )
        return undefined;
    return {
        participantId: participantId as HappyCallParticipantId,
        userId,
        track,
        codec,
        mime,
        startOffsetMs,
        durationMs,
        digest,
        size,
    };
}

export function callRecordingRead(value: unknown): HappyCallRecording | undefined {
    const fields = messagingRecordOf(value);
    const callId = textOf(fields?.callId);
    const status = recordingStatusOf(fields?.status);
    if (callId === undefined || status === undefined) return undefined;
    return {
        callId: callId as HappyCallId,
        status,
        durationMs: countOf(fields?.durationMs) ?? null,
        tracks: messagingListOf(fields?.tracks).flatMap((entry) => {
            const track = recordingTrackRead(entry);
            return track ? [track] : [];
        }),
    };
}

/** The call an answer of `{ call }` carries. */
export function callAnswerRead(answer: unknown): HappyCall | undefined {
    return callRead(messagingRecordOf(answer)?.call);
}

/**
 * The call a `calls.call.updated` hint names, or the call a
 * `calls.recording.updated` hint names. Only which call it is matters; the
 * call itself is read again from the server.
 */
export function callEventTargetRead(
    payload: unknown,
): { readonly callId: HappyCallId; readonly channelId?: HappyMessagingChannelId } | undefined {
    const fields = messagingRecordOf(payload);
    const call = messagingRecordOf(fields?.call);
    const callId = textOf(call?.id) ?? textOf(fields?.callId);
    if (callId === undefined) return undefined;
    const channelId = textOf(call?.channelId);
    return {
        callId: callId as HappyCallId,
        ...(channelId === undefined ? {} : { channelId: channelId as HappyMessagingChannelId }),
    };
}

/** What a call route's refusal says to the person, by the code the server gave. */
const REFUSALS: Readonly<Record<string, string>> = {
    call_ended: "This call has ended.",
    not_in_call: "You're no longer in this call.",
    calls_unavailable: "This server doesn't offer calls.",
    archived: "This channel is archived, so it can't have calls.",
};

/** A call route's failure as the person reads it. */
export function callUserError(error: unknown): UserError {
    const known = error instanceof UserError ? error : undefined;
    const words = known?.code === undefined ? undefined : REFUSALS[known.code];
    return words === undefined
        ? happyAgentUserError(error)
        : new UserError(words, known?.code, error);
}

/** Whether a refusal only says there was nothing left to do, such as leaving an ended call. */
export function callRefusalMoot(error: unknown): boolean {
    return (
        error instanceof HappyCloudRequestRefusal &&
        (error.code === "call_ended" ||
            error.code === "not_in_call" ||
            error.code === "not_ringing")
    );
}
