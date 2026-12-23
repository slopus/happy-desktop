import type { Message } from "happy-desktop-client";
import {
    embedsRead,
    forwardedFromRead,
    messagingListOf,
    messagingRecordOf,
} from "../messaging/messagingRead.js";
import type {
    HappyMessagingForwardedFrom,
    HappyMessagingQuoted,
    HappyMessagingQuotedEmbed,
    HappyMessagingReplying,
} from "../messaging/messagingTypes.js";
import { messageForwardedFileOf, type MessageForwardedFile } from "./messageForwarded.js";

/** The longest original the server's copy holds; a longer one is cut there. */
const REPLIED_TEXT_LIMIT = 20_000;
/** The longest a card is told in words. */
const REPLIED_CARD_LIMIT = 200;

/**
 * The message a person's message answers, as the server says in
 * `metadata.replyTo`; `messageRepliedBlocks` says what it told the agent of it.
 */
export interface MessageReplied {
    readonly messageId: string;
    readonly from: HappyMessagingForwardedFrom;
    readonly text: string;
    /** Its files, as `file` blocks of this conversation. */
    readonly files: Message["content"];
    readonly embeds: readonly HappyMessagingQuotedEmbed[];
}

/**
 * How many of a message's first blocks are the server's words about what it
 * answers. `quotedBlocks` counts them too, for a `replyTo` this build can't
 * read; by itself it hides nothing, as other quotes are shown.
 */
export function messageRepliedBlocks(metadata: Readonly<Record<string, unknown>>): number {
    const replied = metadata.replyTo;
    if (replied === undefined || replied === null) return 0;
    return blocksOf(messagingRecordOf(replied)?.blocks) ?? blocksOf(metadata.quotedBlocks) ?? 0;
}

function blocksOf(value: unknown): number | undefined {
    return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

/** The server's own metadata, read once into its typed shape. */
export function messageRepliedRead(value: unknown): MessageReplied | undefined {
    const replied = messagingRecordOf(value);
    if (replied === undefined || typeof replied.messageId !== "string") return undefined;
    const { messageId, from, text } = replied;
    return {
        messageId,
        from: forwardedFromRead(from) ?? FROM_UNKNOWN,
        text: typeof text === "string" ? text : "",
        files: messagingListOf(replied.attachments).filter(
            (entry) => messagingRecordOf(entry) !== undefined,
        ) as Message["content"],
        embeds: messagingListOf(replied.embeds).flatMap(
            (entry): readonly HappyMessagingQuotedEmbed[] => {
                const embed = messagingRecordOf(entry);
                if (embed?.type === "genui")
                    return [
                        { type: "genui", text: typeof embed.text === "string" ? embed.text : "" },
                    ];
                return embedsRead([entry]).flatMap((read) => (read.type === "genui" ? [] : [read]));
            },
        ),
    };
}

const FROM_UNKNOWN: HappyMessagingForwardedFrom = {
    authorUserId: "",
    agent: null,
    createdAt: 0,
    origin: null,
};

/** The message a draft answers as its quote will say it, over the composer and once sent. */
export function messageReplyingQuoted({
    source,
    message,
    from,
}: HappyMessagingReplying): HappyMessagingQuoted {
    return {
        from,
        files: source.files,
        message: {
            text: message.text.slice(0, REPLIED_TEXT_LIMIT),
            attachments: message.attachments,
            embeds: message.embeds.map((embed) =>
                embed.type === "genui"
                    ? {
                          type: "genui",
                          text: (embed.document.fallback ?? "").slice(0, REPLIED_CARD_LIMIT),
                      }
                    : embed,
            ),
        },
    };
}

/**
 * What a send answers, kept with it until the server's copy of the message
 * arrives, in that copy's `metadata.replyTo` shape. Plain values, so the
 * outbox keeps them across a restart.
 */
export interface MessageRepliedSend {
    readonly messageId: string;
    readonly from: Pick<
        HappyMessagingForwardedFrom,
        "authorUserId" | "agent" | "viaAgent" | "createdAt"
    >;
    readonly text: string;
    readonly blocks: number;
    readonly attachments: readonly MessageForwardedFile[];
    readonly embeds: readonly Readonly<Record<string, unknown>>[];
}

export function messageRepliedSend(replying: HappyMessagingReplying): MessageRepliedSend {
    const { source } = replying;
    const { from, message } = messageReplyingQuoted(replying);
    return {
        messageId: source.messageId,
        from: {
            authorUserId: from.authorUserId,
            agent: from.agent,
            ...(from.viaAgent === undefined ? {} : { viaAgent: from.viaAgent }),
            createdAt: from.createdAt,
        },
        text: message.text,
        blocks: 0,
        attachments: message.attachments.map((file) =>
            messageForwardedFileOf(file, source.files.get(file.digest) ?? ""),
        ),
        embeds: message.embeds.map((embed) => {
            if (embed.type !== "artifact") return embed;
            const { artifactType, ...rest } = embed;
            return { ...rest, artifactKind: artifactType };
        }),
    };
}
