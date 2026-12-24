import { embedsRead, forwardedFromRead } from "../messaging/messagingRead.js";
import type { ConversationSticker } from "../conversation/conversationEntry.js";
import type {
    HappyMessagingEmbed,
    HappyMessagingFile,
    HappyMessagingFileDigest,
    HappyMessagingForwardedFrom,
    HappyMessagingForwarding,
    HappyMessagingForwardingSource,
} from "../messaging/messagingTypes.js";

/**
 * Whose words a message a person sent an agent forwards, as the server says in
 * `metadata.forwarded`: the first `blocks` of its content are the forwarded
 * message, written for the agent, and the rest is what its sender added.
 */
export interface MessageForwarded {
    readonly from: HappyMessagingForwardedFrom;
    /** The forwarded message's own words. */
    readonly text: string;
    readonly blocks: number;
    /** What it shows besides them: cards, artifacts, and Spaces. */
    readonly embeds: readonly HappyMessagingEmbed[];
}

/**
 * The server's own metadata, read once into its typed shape. `onItsWay` is this
 * window's own copy of a message it is sending, which `messageForwardedSend` wrote.
 */
export function messageForwardedRead(
    value: unknown,
    onItsWay: boolean,
): MessageForwarded | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const { from: origin, text, blocks, embeds } = value as Readonly<Record<string, unknown>>;
    const from = forwardedFromRead(origin);
    if (from === null || typeof blocks !== "number" || !Number.isInteger(blocks) || blocks < 0)
        return undefined;
    return {
        from,
        text: typeof text === "string" ? text : "",
        blocks,
        embeds: embedsRead(embeds, { onItsWay }),
    };
}

/** A forwarded file as the message on its way shows it: read from the chat it stands in. */
export interface MessageForwardedFile {
    readonly type: "file";
    readonly attachment: string;
    readonly name: string;
    readonly mimeType: string;
    readonly size: number;
    readonly kind: "image" | "video" | "file";
    readonly width?: number;
    readonly height?: number;
    readonly thumbhash?: string;
    readonly url?: string;
    /** It is a sticker, and drawn as one. */
    readonly sticker?: MessageForwardedSticker;
    readonly animated?: true;
}

/** A sticker's mark, as the `file` block of the server's copy carries it. */
interface MessageForwardedSticker {
    readonly description: string;
    readonly emoji: readonly string[];
    readonly stickerId?: string;
    readonly packId?: string;
}

/**
 * What a send forwards, kept with it until the server's copy of the message
 * arrives: its place, and how that copy will read. Plain values, so the
 * outbox keeps them across a restart.
 */
export interface MessageForwardedSend {
    readonly metadata: {
        readonly from: {
            readonly authorUserId: string;
            readonly agent: {
                readonly agentId: string | null;
                readonly ownerUserId: string;
                readonly name: string | null;
            } | null;
            readonly viaAgent?: { readonly agentId: string };
            readonly createdAt: number;
            readonly channelId: string | null;
            readonly messageId: string | null;
            readonly task?: {
                readonly name: string | null;
                readonly agentId: string | null;
                readonly messageId: string | null;
            };
        };
        readonly text: string;
        readonly blocks: number;
        readonly embeds?: readonly Readonly<Record<string, unknown>>[];
    };
    readonly content: readonly MessageForwardedFile[];
}

export function messageForwardedSend(
    { source, message, from }: HappyMessagingForwarding,
    channelFileUrl: (channelId: string, digest: string) => string,
): MessageForwardedSend {
    const urlOf = (digest: HappyMessagingFileDigest) =>
        sourceFileUrl(source, digest, channelFileUrl);
    const content = message.attachments.map((file) =>
        messageForwardedFileOf(file, urlOf(file.digest)),
    );
    return {
        metadata: {
            from: {
                authorUserId: from.authorUserId,
                agent:
                    from.agent === null
                        ? null
                        : {
                              agentId: from.agent.agentId,
                              ownerUserId: from.agent.ownerUserId,
                              name: from.agent.name,
                          },
                ...(from.viaAgent === undefined ? {} : { viaAgent: from.viaAgent }),
                createdAt: from.createdAt,
                channelId: from.origin?.channelId ?? null,
                messageId: from.origin?.messageId ?? null,
                ...(from.task === undefined
                    ? {}
                    : {
                          task: {
                              name: from.task.name,
                              agentId: from.task.place?.agentId ?? null,
                              messageId: from.task.place?.messageId ?? null,
                          },
                      }),
            },
            text: message.text,
            blocks: content.length,
            ...(message.embeds.length === 0
                ? {}
                : { embeds: message.embeds.map((embed) => embedOf(embed, urlOf)) }),
        },
        content,
    };
}

/** Where a file of the message being forwarded is read, while it is only where it was written. */
function sourceFileUrl(
    source: HappyMessagingForwardingSource,
    digest: HappyMessagingFileDigest,
    channelFileUrl: (channelId: string, digest: string) => string,
): string {
    return source.kind === "channel"
        ? channelFileUrl(source.channelId, digest)
        : (source.files.get(digest) ?? "");
}

/** What a message shows, as the server's copy will say it, with where its pictures are until then. */
function embedOf(
    embed: HappyMessagingEmbed,
    urlOf: (digest: HappyMessagingFileDigest) => string,
): Readonly<Record<string, unknown>> {
    switch (embed.type) {
        case "artifact": {
            const { artifactType, ...rest } = embed;
            return { ...rest, artifactKind: artifactType };
        }
        case "space":
            return embed;
        case "genui":
            return {
                ...embed,
                media: embed.media.map((media) => ({
                    ...media,
                    url: media.url ?? urlOf(media.digest),
                })),
            };
    }
}

/** A file in the shape of the conversation's own `file` blocks, read at `url` until it is there. */
export function messageForwardedFileOf(
    file: HappyMessagingFile,
    url: string,
): MessageForwardedFile {
    const common = {
        type: "file",
        // An agent's conversation names the same bytes by the bare digest.
        attachment: file.digest.replace(/^sha256:/u, ""),
        name: file.name,
        mimeType: file.mime,
        size: file.size,
    } as const;
    if (file.kind !== "photo") return { ...common, kind: file.kind === "video" ? "video" : "file" };
    const { width, height } = file.photo;
    const thumbhash = file.photo.thumbhash ?? file.photo.preview?.thumbhash;
    return {
        ...common,
        kind: "image",
        ...(width > 0 && height > 0 ? { width, height } : {}),
        ...(thumbhash ? { thumbhash } : {}),
        url,
        ...(file.sticker === undefined ? {} : stickerFieldsOf(file.sticker)),
    };
}

function stickerFieldsOf({
    description,
    emoji,
    stickerId,
    packId,
    animated,
}: ConversationSticker): Pick<MessageForwardedFile, "sticker" | "animated"> {
    return {
        sticker: {
            description,
            emoji: [...emoji],
            ...(stickerId === undefined ? {} : { stickerId }),
            ...(packId === undefined ? {} : { packId }),
        },
        ...(animated ? { animated: true } : {}),
    };
}
