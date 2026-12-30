import type { HappyVoicePlugin } from "./callsTypes.js";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";
import { UserError } from "../types.js";
import { messagingListOf, messagingRecordOf } from "../messaging/messagingRead.js";
import {
    HAPPY_CALL_FRAME_SCHEME,
    type HappyCall,
    type HappyCallEndReason,
    type HappyCallId,
    type HappyCallMediaEncryption,
    type HappyCallMediaSession,
    type HappyCallRelay,
    type HappyCallParticipant,
    type HappyCallParticipantId,
    type HappyCallRecording,
    type HappyCallRecordingStatus,
    type HappyCallRecordingTrack,
    type HappyCallStatus,
} from "./callsTypes.js";
import { t } from "happy-desktop-i18n";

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
    return value === "hangup" ||
        value === "missed" ||
        value === "declined" ||
        value === "timeout" ||
        value === "failed"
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
    const joinedAt = timeOf(fields?.joinedAt);
    if (participantId === undefined || joinedAt === undefined) return undefined;
    const place = {
        participantId: participantId as HappyCallParticipantId,
        joinedAt,
        leftAt: timeOf(fields?.leftAt) ?? null,
        connected: fields?.connected === true,
    };
    if (fields?.role === "agent") {
        const agentId = textOf(fields.agentId);
        const agentTitle = textOf(fields.agentTitle);
        if (agentId === undefined || agentTitle === undefined || fields.userId !== null)
            return undefined;
        return { ...place, role: "agent", agentId, agentTitle, userId: null };
    }
    if (fields?.role !== undefined && fields.role !== "user") return undefined;
    const userId = textOf(fields?.userId);
    return userId === undefined ? undefined : { ...place, role: "user", userId };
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
        status === undefined ||
        startedBy === undefined ||
        startedAt === undefined
    )
        return undefined;
    const common = {
        id: id as HappyCallId,
        endReason: endReasonOf(fields?.endReason) ?? null,
        startedBy,
        startedAt,
        answeredAt: timeOf(fields?.answeredAt) ?? null,
        endedAt: timeOf(fields?.endedAt) ?? null,
        declinedBy: messagingListOf(fields?.declinedBy).flatMap((entry) => {
            const userId = textOf(entry);
            return userId === undefined ? [] : [userId];
        }),
    };
    const participants = messagingListOf(fields?.participants).flatMap((entry) => {
        const participant = participantRead(entry);
        return participant ? [participant] : [];
    });
    if (fields?.kind === "agent") {
        const agentId = textOf(fields.agentId);
        const agentTitle = textOf(fields.agentTitle);
        if (
            fields.channelId !== null ||
            fields.recording !== false ||
            status === "ringing" ||
            agentId === undefined ||
            agentTitle === undefined
        )
            return undefined;
        return {
            ...common,
            kind: "agent",
            channelId: null,
            agentId,
            agentTitle,
            status,
            recording: false,
            participants,
        };
    }
    if (channelId === undefined || (fields?.kind !== undefined && fields.kind !== "messaging"))
        return undefined;
    return {
        ...common,
        kind: "messaging",
        channelId: channelId as HappyMessagingChannelId,
        status,
        recording: fields?.recording === true,
        participants: participants.filter((participant) => participant.role === "user"),
    };
}

/** The call's frame encryption; `undefined` for a scheme this client cannot speak. */
function encryptionRead(value: unknown): HappyCallMediaEncryption | undefined {
    const fields = messagingRecordOf(value);
    const key = textOf(fields?.key);
    if (fields?.scheme !== HAPPY_CALL_FRAME_SCHEME || key === undefined) return undefined;
    return { scheme: HAPPY_CALL_FRAME_SCHEME, key };
}

function relayRead(value: unknown): HappyCallRelay | undefined {
    const fields = messagingRecordOf(value);
    const url = textOf(fields?.url);
    const expiresAt = timeOf(fields?.expiresAt);
    const protocols = messagingListOf(fields?.protocols).flatMap((entry) => {
        const protocol = textOf(entry);
        return protocol === undefined ? [] : [protocol];
    });
    if (url === undefined || expiresAt === undefined || protocols.length === 0) return undefined;
    return { url, token: textOf(fields?.token) ?? null, protocols, expiresAt };
}

export function callSessionRead(value: unknown): HappyCallMediaSession | undefined {
    const fields = messagingRecordOf(value);
    const relay = relayRead(fields?.relay);
    const namespace = textOf(fields?.namespace);
    const participantId = textOf(fields?.participantId);
    const codecs = messagingRecordOf(fields?.codecs);
    const preferred = textOf(codecs?.preferred);
    const fallback = textOf(codecs?.fallback);
    // Media sealed with a scheme this client lacks cannot be joined.
    const media = encryptionRead(fields?.media);
    if (
        relay === undefined ||
        namespace === undefined ||
        participantId === undefined ||
        preferred === undefined ||
        fallback === undefined ||
        media === undefined
    )
        return undefined;
    return {
        relay,
        namespace,
        publish: textOf(fields?.publish) ?? null,
        participantId: participantId as HappyCallParticipantId,
        codecs: { preferred, fallback },
        media,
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
    const size = countOf(fields?.size);
    if (
        participantId === undefined ||
        userId === undefined ||
        track === undefined ||
        codec === undefined ||
        mime === undefined ||
        startOffsetMs === undefined ||
        durationMs === undefined ||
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
 * `calls.recording.updated` or `calls.call.deleted` hint names. Only which
 * call it is matters; the call itself is read again from the server.
 */
export function callEventTargetRead(payload: unknown):
    | {
          readonly callId: HappyCallId;
          readonly agent: boolean;
          readonly channelId?: HappyMessagingChannelId;
      }
    | undefined {
    const fields = messagingRecordOf(payload);
    const call = messagingRecordOf(fields?.call);
    const callId = textOf(call?.id) ?? textOf(fields?.callId);
    if (callId === undefined) return undefined;
    const channelId = textOf(call?.channelId) ?? textOf(fields?.channelId);
    return {
        callId: callId as HappyCallId,
        agent: call?.kind === "agent",
        ...(channelId === undefined ? {} : { channelId: channelId as HappyMessagingChannelId }),
    };
}

/** What a call route's refusal says to the person, by the code the server gave. */
function refusalWords(code: string): string | undefined {
    const words = t().desktop.calls;
    switch (code) {
        case "call_ended":
            return words.ended;
        case "not_in_call":
            return words.notInCall;
        case "calls_unavailable":
            return words.unavailable;
        case "archived":
            return words.archived;
        default:
            return undefined;
    }
}

/** A call route's failure as the person reads it. */
export function callUserError(error: unknown): UserError {
    const known = error instanceof UserError ? error : undefined;
    const words = known?.code === undefined ? undefined : refusalWords(known.code);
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

/** The external feature flag that turns voice calls on, among `GET /v0/config`'s `featureFlags`. */
export const HAPPY_CALLS_FEATURE_FLAG = "voice_calls";

/** Whether `GET /v0/config`'s answer turns voice calls on; anything else reads as off. */
export function callsFeatureFlagRead(
    answer: unknown,
    flag: "voice_calls" | "agent_calls" = HAPPY_CALLS_FEATURE_FLAG,
): boolean {
    const flags = messagingRecordOf(messagingRecordOf(answer)?.config)?.featureFlags;
    return Array.isArray(flags) && flags.includes(flag);
}

/** Cloud provides the same provider and price shape for the catalog and the member's quote. */
export function voicePluginRead(value: unknown): HappyVoicePlugin | undefined {
    const fields = messagingRecordOf(value);
    const pluginId = textOf(fields?.pluginId)?.trim();
    const name = textOf(fields?.name)?.trim();
    const provider = textOf(fields?.provider)?.trim();
    const price = fields?.pricePerMinuteMicros;
    if (
        !pluginId ||
        !name ||
        !provider ||
        typeof fields?.enabled !== "boolean" ||
        typeof price !== "number" ||
        !Number.isSafeInteger(price) ||
        price < 1
    )
        return undefined;
    return { pluginId, name, provider, enabled: fields.enabled, pricePerMinuteMicros: price };
}
