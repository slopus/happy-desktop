import { t } from "happy-desktop-i18n";
import type {
    ConversationActivityEntry,
    ConversationActivityPresentation,
} from "../conversation/conversationEntry.js";
import type {
    HappyMessagingChannel,
    HappyMessagingEmbed,
    HappyMessagingFileDigest,
    HappyMessagingForwarding,
    HappyMessagingForwardingSource,
    HappyMessagingMessage,
} from "./messagingTypes.js";

/** Why the server will not forward or answer one message, for the reader who tried. */
export interface HappyMessagingForwardRefusal {
    readonly message: string;
    /** No attempt can ever do it, so the draft lets go of it and keeps its own words. */
    readonly final: boolean;
}

/**
 * What a refused send that forwards a message says of that message. One that is
 * not found may be the message, deleted outright from an agent's conversation,
 * or the chat it was going to. Undefined when the refusal is about something else.
 */
export function happyMessagingForwardRefusal(
    status: number | undefined,
    code: string | undefined,
    /** The server's own words, which name the limit a send came up against. */
    said = "",
): HappyMessagingForwardRefusal | undefined {
    const words = t().desktop.messaging;
    if (status === 404) return { message: words.forwardUnavailable, final: true };
    if (status !== 409) return undefined;
    switch (code) {
        case "deleted":
            return { message: words.forwardDeleted, final: true };
        case "unfinished":
            return { message: words.messageUnfinished, final: false };
        case "empty":
        case "service_message":
            return { message: words.forwardRefused, final: true };
        // Taking a file off the draft, or out of the agent's folder, makes room for it.
        case "too_many_files":
        case "local_full":
        case "local_uploads_not_a_folder":
            return { message: said === "" ? words.forwardRefused : said, final: false };
        default:
            return undefined;
    }
}

/** What a refused send that answers a message says of that message; undefined as above. */
export function happyMessagingReplyRefusal(
    status: number | undefined,
    code: string | undefined,
): HappyMessagingForwardRefusal | undefined {
    if (status !== 409) return undefined;
    const words = t().desktop.messaging;
    switch (code) {
        case "reply_deleted":
            return { message: words.replyDeleted, final: true };
        case "unfinished":
            return { message: words.messageUnfinished, final: false };
        case "empty":
        case "service_message":
            return { message: words.replyRefused, final: true };
        default:
            return undefined;
    }
}

/** The names a send gives the message it forwards. */
export function happyMessagingForwardRequest(
    source: HappyMessagingForwardingSource,
):
    | { readonly channelId: string; readonly messageId: string }
    | { readonly agentId: string; readonly messageId: string } {
    return source.kind === "channel"
        ? { channelId: source.channelId, messageId: source.messageId }
        : { agentId: source.agentId, messageId: source.messageId };
}

/**
 * What forwarding a channel's message sends; undefined for one there is
 * nothing to pass on of. A message forwarded once already keeps its first
 * author, and only a public channel is ever named.
 */
export function happyMessagingForwardingOf(
    message: HappyMessagingMessage,
    channel: Pick<HappyMessagingChannel, "kind" | "visibility"> | undefined,
): HappyMessagingForwarding | undefined {
    // A call is not words to pass on.
    if (message.status === "deleted" || message.service !== null || message.call !== null)
        return undefined;
    const { channelId, id: messageId } = message;
    return {
        source: { kind: "channel", channelId, messageId },
        message,
        from: message.forwardedFrom ?? {
            authorUserId: message.authorUserId,
            agent: message.agent === null ? null : { ...message.agent, name: null },
            ...(message.viaAgent === undefined ? {} : { viaAgent: message.viaAgent }),
            createdAt: message.createdAt,
            origin:
                channel?.kind === "channel" && channel.visibility === "public"
                    ? { channelId, messageId }
                    : null,
            place: { type: "channel", channelId, messageId },
        },
    };
}

/**
 * What a message shows besides its words, as a transcript draws what a call
 * made. A card is only shown: nothing in it acts.
 */
export function happyMessagingEmbedPresentation(
    embed: HappyMessagingEmbed,
    urlOf: (digest: HappyMessagingFileDigest) => string | undefined,
): ConversationActivityPresentation {
    switch (embed.type) {
        case "artifact":
            return {
                type: "artifact",
                artifactId: embed.artifactId,
                version: embed.version ?? 0,
                artifactType: embed.artifactType,
                title: embed.title,
                shows: embed.version === null ? "latest" : "version",
            };
        case "space":
            return {
                type: "space",
                space: {
                    spaceId: embed.spaceId,
                    preview: false,
                    title: embed.title,
                    version: null,
                },
            };
        case "genui":
            return {
                type: "gen_ui",
                document: embed.document,
                displayOnly: true,
                images: embed.media.flatMap((media) => {
                    const url = media.url ?? urlOf(media.digest);
                    return url === undefined
                        ? []
                        : [
                              {
                                  file: `media/${String(media.index)}`,
                                  url,
                                  width: media.width,
                                  height: media.height,
                                  thumbhash: "",
                              },
                          ];
                }),
            };
    }
}

/**
 * What a message shows besides its words, each a row of its own after them,
 * alone and without the call's line that an agent's own conversation gives it.
 */
export function happyMessagingEmbedEntries(
    embeds: readonly HappyMessagingEmbed[],
    urlOf: (digest: HappyMessagingFileDigest) => string | undefined,
    message: {
        readonly messageId: string;
        readonly sequence: string;
        readonly occurredAt: number;
        /** It is the reader's own message. */
        readonly own: boolean;
        /** An agent posted it itself; anyone else's is forwarded. */
        readonly agent?: true;
    },
): readonly ConversationActivityEntry[] {
    return embeds.map((embed, index) => {
        const id = `${message.messageId}:embed:${String(index)}`;
        return {
            kind: "agentActivity",
            id,
            sequence: message.sequence,
            occurredAt: message.occurredAt,
            shownAlone: true,
            messageId: message.messageId,
            ...(message.own ? { own: true as const } : {}),
            ...(message.agent ? {} : { forwardedIn: true as const }),
            activity: {
                kind: "tool",
                tool: {
                    toolCallId: id,
                    toolName: "channel_reply",
                    arguments: null,
                    status: "success",
                    failed: false,
                    presentation: happyMessagingEmbedPresentation(embed, urlOf),
                },
            },
        };
    });
}
