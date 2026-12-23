import {
    embedsRead,
    forwardedFromRead,
    messagingListOf as listOf,
    messagingRecordOf,
} from "../messaging/messagingRead.js";
import type {
    HappyMessagingChannelId,
    HappyMessagingFile,
    HappyMessagingFileDigest,
    HappyMessagingForwarding,
    HappyMessagingForwardingSource,
    HappyMessagingMessageId,
    HappyMessagingReplying,
} from "../messaging/messagingTypes.js";

/** The one message an unsent draft forwards or answers, without the draft's own ID for it. */
export type HappyAgentCarriedDraft =
    | { readonly kind: "messageForward"; readonly forwarding: HappyMessagingForwarding }
    | { readonly kind: "messageReply"; readonly replying: HappyMessagingReplying };

type AgentSource = Extract<HappyMessagingForwardingSource, { readonly kind: "agent" }>;

/** A carried message as the host's storage keeps it: plain values, its files' addresses listed. */
export interface HappyAgentCarriedDraftMemory {
    /** The conversation the draft writes into. */
    readonly draftId: string;
    readonly kind: HappyAgentCarriedDraft["kind"];
    readonly source:
        | Exclude<HappyMessagingForwardingSource, AgentSource>
        | (Omit<AgentSource, "files"> & {
              readonly files: readonly (readonly [HappyMessagingFileDigest, string])[];
          });
    readonly message: HappyMessagingForwarding["message"];
    readonly from: HappyMessagingForwarding["from"];
}

/**
 * How much of a carried message's words is kept. The server copies the message
 * by its ID, so these are only what the window shows of it until then.
 */
const TEXT_LIMIT = 20_000;
/** The most one carried message may take in storage; a larger one is kept without its cards. */
const RECORD_LIMIT = 100_000;

export function happyAgentCarriedDraftStore(
    draftId: string,
    carried: HappyAgentCarriedDraft,
): HappyAgentCarriedDraftMemory | undefined {
    const { source, message, from } =
        carried.kind === "messageForward" ? carried.forwarding : carried.replying;
    const stored: HappyAgentCarriedDraftMemory = {
        draftId,
        kind: carried.kind,
        source: source.kind === "agent" ? { ...source, files: [...source.files] } : source,
        message: {
            text: message.text.slice(0, TEXT_LIMIT),
            attachments: message.attachments,
            embeds: message.embeds,
        },
        from,
    };
    if (JSON.stringify(stored).length <= RECORD_LIMIT) return stored;
    const { text, attachments } = stored.message;
    const plain = { ...stored, message: { text, attachments, embeds: [] } };
    return (text.trim() === "" && attachments.length === 0) ||
        JSON.stringify(plain).length > RECORD_LIMIT
        ? undefined
        : plain;
}

/** Reads one stored record, rejecting anything that is not the shape we wrote. */
export function happyAgentCarriedDraftParse(
    value: unknown,
): { readonly draftId: string; readonly carried: HappyAgentCarriedDraft } | undefined {
    const record = messagingRecordOf(value);
    const message = messagingRecordOf(record?.message);
    const origin = messagingRecordOf(record?.from);
    const from = forwardedFromRead(origin && { ...origin, ...messagingRecordOf(origin.origin) });
    const source = sourceParse(record?.source);
    if (
        typeof record?.draftId !== "string" ||
        record.draftId === "" ||
        typeof message?.text !== "string" ||
        from === null ||
        source === undefined
    )
        return undefined;
    const carriedMessage: HappyMessagingForwarding["message"] = {
        text: message.text,
        attachments: listOf(message.attachments).filter(fileIs),
        embeds: embedsRead(
            listOf(message.embeds).map((entry) => {
                const embed = messagingRecordOf(entry);
                return embed?.type === "artifact"
                    ? { ...embed, artifactKind: embed.artifactType }
                    : entry;
            }),
            { onItsWay: true },
        ),
    };
    const { draftId } = record;
    if (record.kind === "messageForward")
        return {
            draftId,
            carried: {
                kind: "messageForward",
                forwarding: { source, message: carriedMessage, from },
            },
        };
    // Only a message of an agent's own conversation is answered there.
    return record.kind === "messageReply" && source.kind === "agent"
        ? {
              draftId,
              carried: {
                  kind: "messageReply",
                  replying: { source, message: carriedMessage, from },
              },
          }
        : undefined;
}

function sourceParse(value: unknown): HappyMessagingForwardingSource | undefined {
    const source = messagingRecordOf(value);
    if (typeof source?.messageId !== "string") return undefined;
    if (source.kind === "channel" && typeof source.channelId === "string")
        return {
            kind: "channel",
            channelId: source.channelId as HappyMessagingChannelId,
            messageId: source.messageId as HappyMessagingMessageId,
        };
    if (source.kind !== "agent" || typeof source.agentId !== "string") return undefined;
    return {
        kind: "agent",
        agentId: source.agentId,
        messageId: source.messageId,
        files: new Map(
            listOf(source.files).flatMap(
                (entry): readonly (readonly [HappyMessagingFileDigest, string])[] =>
                    Array.isArray(entry) &&
                    typeof entry[0] === "string" &&
                    typeof entry[1] === "string"
                        ? [[entry[0] as HappyMessagingFileDigest, entry[1]]]
                        : [],
            ),
        ),
    };
}

/** A picture whose size nobody knew is kept with none, which a server's file never has. */
function fileIs(value: unknown): value is HappyMessagingFile {
    const file = messagingRecordOf(value);
    return (
        typeof file?.digest === "string" &&
        typeof file.name === "string" &&
        typeof file.mime === "string" &&
        typeof file.size === "number" &&
        (file.kind === "photo" || file.kind === "video" || file.kind === "document") &&
        messagingRecordOf(file[file.kind]) !== undefined
    );
}
