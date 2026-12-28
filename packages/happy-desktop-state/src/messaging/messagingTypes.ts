import { t } from "happy-desktop-i18n";
import type { HappyAgentEntityIcon } from "../happyAgent/happyAgentTypes.js";
import type { HappyAgentArtifactId, HappyAgentArtifactType } from "../artifacts/artifactTypes.js";
import type {
    ConversationGenUiDocument,
    ConversationSticker,
} from "../conversation/conversationEntry.js";
import type { HappyCallId } from "../calls/callsTypes.js";

/**
 * Happy Messaging: channels, private channels, and direct messages among the
 * people on a Happy Cloud server. Each member also has their own @happy agent
 * in every one of them, which writes only when its member summons it with
 * `@happy` (happy-cluster `docs/channel-agents.md`).
 *
 * These are the client's own shapes for the server's `/v0/messaging` routes.
 * The wire is read once, at the boundary in `messagingRead.ts`; everything
 * past it holds these.
 */

declare const channelIdBrand: unique symbol;
declare const messageIdBrand: unique symbol;

export type HappyMessagingChannelId = string & { readonly [channelIdBrand]: true };
export type HappyMessagingMessageId = string & { readonly [messageIdBrand]: true };

/** A named channel, or a direct message among two to nine people. */
export type HappyMessagingChannelKind = "channel" | "dm";

/** Who may find and join a channel. A direct message is always private. */
export type HappyMessagingVisibility = "public" | "private";

/** What a channel's news does for the reader beyond the sidebar. */
export type HappyMessagingNotifyLevel = "all" | "mentions" | "none";

export type HappyMessagingRole = "admin" | "member";

/** The longest channel name, and the longest topic, in characters. */
export const HAPPY_MESSAGING_CHANNEL_NAME_LIMIT = 80;
export const HAPPY_MESSAGING_TOPIC_LIMIT = 250;
/** The most people one direct message holds, the reader included. */
export const HAPPY_MESSAGING_DM_PEOPLE_LIMIT = 9;
/** The most people one message names. */
export const HAPPY_MESSAGING_MENTIONS_LIMIT = 50;
export const HAPPY_MESSAGING_ATTACHMENTS_LIMIT = 10;
/** Where the server stops counting unread messages and mentions. */
export const HAPPY_MESSAGING_COUNT_CAP = 100;

export interface HappyMessagingChannel {
    readonly id: HappyMessagingChannelId;
    readonly kind: HappyMessagingChannelKind;
    /** A channel's name, `[a-z0-9_-]`; `null` for a direct message. */
    readonly name: string | null;
    /** Empty for a direct message. */
    readonly topic: string;
    readonly visibility: HappyMessagingVisibility;
    /** Everyone in a direct message, the reader included, sorted; `null` for a channel. */
    readonly dmUserIds: readonly string[] | null;
    readonly createdBy: string;
    readonly createdAt: number;
    readonly updatedAt: number;
    readonly archivedAt: number | null;
    /** The newest message's number, 0 while there is none. */
    readonly lastSeq: number;
    readonly lastMessageAt: number | null;
    readonly memberCount: number;
    /** The server's default channel, which everyone joins on arrival. */
    readonly isDefault: boolean;
    /** The members' @happy agents answering someone here right now; empty on a server without them. */
    readonly agentsWorking: readonly HappyMessagingAgentWorking[];
    /**
     * The channel's own icon, which a person or an agent put on it; `null` for
     * none, and always for a direct message, which wears its people's faces.
     */
    readonly avatar: {
        readonly url: string;
        readonly thumbhash: string;
        /** Which built-in icon it is, when it is one. */
        readonly icon?: HappyAgentEntityIcon;
    } | null;
    /** Whether the reader may change its name and icon (`capabilities.entityCanEdit`); absent from older servers. */
    readonly canEdit?: boolean;
    readonly version: string;
}

/** A member's own @happy agent in one channel: who it is and whom it acts for. */
export interface HappyMessagingAgent {
    readonly agentId: string;
    /** The member it acts for, and the only one who may open its conversation. */
    readonly ownerUserId: string;
}

/** A member's @happy agent at work on what someone asked it here. */
export interface HappyMessagingAgentWorking extends HappyMessagingAgent {
    /** When it started, in epoch milliseconds. */
    readonly since: number;
    /** The message it is answering, when the server says. */
    readonly replyToId: HappyMessagingMessageId | null;
}

/** A picture a Gen UI card in a message shows, by the `media/<n>` its document names it with. */
export interface HappyMessagingGenUiMedia {
    readonly index: number;
    /** Its bytes, from the channel's file route, as an attachment's are. */
    readonly digest: HappyMessagingFileDigest;
    readonly width: number;
    readonly height: number;
    /** Where its bytes are while the message is on its way and its own chat has none. */
    readonly url?: string;
}

/** Something an @happy agent's message shows beside its words. */
export type HappyMessagingEmbed =
    | {
          readonly type: "artifact";
          readonly artifactId: HappyAgentArtifactId;
          /** The version it posted; `null` for the latest, followed as it changes. */
          readonly version: number | null;
          /** Its title when posted. */
          readonly title: string;
          readonly artifactType: HappyAgentArtifactType;
      }
    | { readonly type: "space"; readonly spaceId: string; readonly title: string }
    /** A card drawn from its compiled document, display only: its actions and forms do nothing here. */
    | {
          readonly type: "genui";
          readonly document: ConversationGenUiDocument;
          readonly media: readonly HappyMessagingGenUiMedia[];
      };

export interface HappyMessagingMember {
    readonly userId: string;
    readonly role: HappyMessagingRole;
    readonly joinedAt: number;
}

/** The reader's own place in a channel. */
export interface HappyMessagingMembership {
    readonly role: HappyMessagingRole;
    readonly joinedAt: number;
    readonly notify: HappyMessagingNotifyLevel;
    /** The reader took it out of their sidebar; the next message brings it back. */
    readonly hidden: boolean;
}

/** How far the reader has read one channel. */
export interface HappyMessagingReadState {
    /** The last message read; everything after it is unread. */
    readonly readSeq: number;
    readonly lastSeq: number;
    /** Other people's messages after `readSeq`, counted up to `HAPPY_MESSAGING_COUNT_CAP`. */
    readonly unread: number;
    /** Of those, the ones that name the reader. */
    readonly mentions: number;
    /** The oldest of those mentions, where the server says. */
    readonly firstMentionId?: HappyMessagingMessageId;
    /** The reader asked to come back to it, whatever they have read. */
    readonly markedUnread: boolean;
    readonly updatedAt: number;
}

/** A channel the reader is in, with their place in it and how far they read. */
export interface HappyMessagingJoinedChannel {
    readonly channel: HappyMessagingChannel;
    readonly membership: HappyMessagingMembership;
    readonly read: HappyMessagingReadState;
    /**
     * The channel's last message, deleted and service ones included, or `null`
     * where nothing was written yet. Absent until the server's list says.
     */
    readonly lastMessage?: HappyMessagingMessage | null;
}

export type HappyMessagingFileDigest = `sha256:${string}`;

export interface HappyMessagingFileVariant {
    readonly digest: HappyMessagingFileDigest;
    readonly mime: string;
    readonly width: number;
    readonly height: number;
    readonly size: number;
    readonly thumbhash: string;
}

interface HappyMessagingFileBase {
    readonly digest: HappyMessagingFileDigest;
    readonly name: string;
    readonly mime: string;
    readonly size: number;
}

export type HappyMessagingFile = HappyMessagingFileBase &
    (
        | {
              readonly kind: "photo";
              readonly photo: {
                  readonly width: number;
                  readonly height: number;
                  readonly thumbhash: string;
                  readonly preview: HappyMessagingFileVariant | null;
              };
              /** Set when the picture is a sticker, the message's only content. */
              readonly sticker?: ConversationSticker;
          }
        | {
              readonly kind: "video";
              readonly video: {
                  readonly width: number;
                  readonly height: number;
                  readonly durationMs: number;
                  readonly codec: string | null;
                  readonly hasAudio: boolean;
                  readonly poster: HappyMessagingFileVariant | null;
              };
          }
        | { readonly kind: "document"; readonly document: { readonly pages: number | null } }
    );

export type HappyMessagingDraftAttachment = {
    readonly id: string;
    readonly name: string;
    readonly size: number;
    /** The file's type as it was attached, which decides how the draft shows it. */
    readonly mime: string;
    /**
     * A picture's or recording's own bytes on this device, drawn in the draft
     * while it uploads. Absent for other files, and for one put back from a
     * refused post.
     */
    readonly previewUrl?: string;
} & (
    | { readonly status: "preparing" }
    /** A large video being re-encoded smaller before it is sent; `progress` is 0 to 1. */
    | { readonly status: "compressing"; readonly progress: number }
    | { readonly status: "uploading"; readonly sent: number; readonly total: number }
    | { readonly status: "ready"; readonly file: HappyMessagingFile }
    | { readonly status: "failed"; readonly message: string }
);

/**
 * What a service message says, as the server types it: the server posts these
 * itself, such as when someone joins, and nobody writes them. A type this
 * client does not know, or one about nobody in particular, is `unknown` with
 * the server's own type, and reads as the message's text.
 */
export type HappyMessagingService =
    | { readonly type: "member.joined"; readonly userId: string }
    | { readonly type: "member.left"; readonly userId: string }
    | { readonly type: "unknown"; readonly serverType: string; readonly userId: string | null };

/** The call a call message stands for. */
export interface HappyMessagingCallReference {
    readonly callId: HappyCallId;
}

/** The agent whose words a forwarded message holds, as much as every reader of it may know. */
export interface HappyMessagingForwardedAgent {
    /** An @happy agent's own ID; `null` for any other, which nobody is told. */
    readonly agentId: string | null;
    /** The member it acts for. */
    readonly ownerUserId: string;
    /** A bot's or automaton's name, where everyone may know it; `null` reads as Happy. */
    readonly name: string | null;
}

/** The member's own agent, which wrote a message as them. */
export interface HappyMessagingViaAgent {
    readonly agentId: string;
}

/**
 * The conversation and message a forwarded message was written as, by their
 * IDs alone: what it is called, and whether it opens, is each reader's to find.
 */
export type HappyMessagingForwardedPlace =
    /** A task's conversation, or one of its subtasks' or helpers'. */
    | { readonly type: "task"; readonly agentId: string; readonly messageId: string }
    /** Any other agent's: a bot's, an automaton's, a member's own. */
    | { readonly type: "agent"; readonly agentId: string; readonly messageId: string }
    /** A channel, public or private, or a direct message. */
    | {
          readonly type: "channel";
          readonly channelId: HappyMessagingChannelId;
          readonly messageId: HappyMessagingMessageId;
      };

/**
 * Whose words a forwarded message holds, and when they were first written.
 * Forwarding a forwarded message keeps the first author.
 */
export interface HappyMessagingForwardedFrom {
    /** Who wrote it; for an agent's message, the member it acts for. */
    readonly authorUserId: string;
    /** The agent that wrote it; `null` for a person's. */
    readonly agent: HappyMessagingForwardedAgent | null;
    /** Set when its author's agent wrote it as them. */
    readonly viaAgent?: HappyMessagingViaAgent;
    readonly createdAt: number;
    /**
     * Where it was written, only when that was a public channel; `place` says
     * where any was.
     */
    readonly origin: {
        readonly channelId: HappyMessagingChannelId;
        readonly messageId: HappyMessagingMessageId;
    } | null;
    /** Where it was written, wherever that is; an older server never says. */
    readonly place?: HappyMessagingForwardedPlace;
}

/** A message on its way to another chat, and what its copy there will say it came from. */
export interface HappyMessagingForwarding {
    readonly source: HappyMessagingForwardingSource;
    /** What its copy will hold. */
    readonly message: HappyMessagingForwardedMessage;
    readonly from: HappyMessagingForwardedFrom;
}

/** What a forward carries of a message. */
export type HappyMessagingForwardedMessage = Pick<
    HappyMessagingMessage,
    "text" | "attachments" | "embeds"
>;

/** The message being forwarded, as it stands where it was written, and where its files are read. */
export type HappyMessagingForwardingSource =
    | {
          readonly kind: "channel";
          readonly channelId: HappyMessagingChannelId;
          readonly messageId: HappyMessagingMessageId;
      }
    /** A message in an agent's conversation, each file's bytes at an address of its own. */
    | {
          readonly kind: "agent";
          readonly agentId: string;
          readonly messageId: string;
          readonly files: ReadonlyMap<HappyMessagingFileDigest, string>;
      };

/** The message a draft answers in an agent's conversation, and what its quote there will say. */
export interface HappyMessagingReplying extends HappyMessagingForwarding {
    readonly source: Extract<HappyMessagingForwardingSource, { readonly kind: "agent" }>;
}

/** What a quoted message showed besides its words; a card only as what it says. */
export type HappyMessagingQuotedEmbed =
    | Exclude<HappyMessagingEmbed, { readonly type: "genui" }>
    | { readonly type: "genui"; readonly text: string };

/** A message as the one that answers it holds it: whose it is, how it reads, and its files. */
export interface HappyMessagingQuoted {
    readonly from: HappyMessagingForwardedFrom;
    readonly message: Pick<HappyMessagingMessage, "text" | "attachments"> & {
        readonly embeds: readonly HappyMessagingQuotedEmbed[];
    };
    /** Where each of its files is read. */
    readonly files: ReadonlyMap<HappyMessagingFileDigest, string>;
}

export interface HappyMessagingMessage {
    readonly id: HappyMessagingMessageId;
    readonly channelId: HappyMessagingChannelId;
    readonly seq: number;
    /**
     * For a service message, the person it is about, or `system` when it is
     * about nobody; for an agent's, the member it acts for.
     */
    readonly authorUserId: string;
    /** What the server posted it about; `null` for a message somebody wrote. */
    readonly service: HappyMessagingService | null;
    /**
     * The voice call it stands for, for one the server marks `kind: "call"`:
     * posted as its author started the call, never edited, and deleting it
     * deletes the call. The call itself is read and followed by its ID.
     */
    readonly call: HappyMessagingCallReference | null;
    /** The member's @happy agent that posted it; `null` for anything else. */
    readonly agent: HappyMessagingAgent | null;
    /** Set when its author's agent wrote it as them: it is always shown marked "with AI". */
    readonly viaAgent?: HappyMessagingViaAgent;
    /** The message it answers, when it answers one. */
    readonly replyToId: HappyMessagingMessageId | null;
    /** Where its words come from, when its author forwarded them; `null` once deleted. */
    readonly forwardedFrom: HappyMessagingForwardedFrom | null;
    /** What it shows beside its words, in order: an agent's artifacts, Spaces, and cards. */
    readonly embeds: readonly HappyMessagingEmbed[];
    /** Its text summoned its writer's @happy agent; never on an agent's or a service message. */
    readonly summonsHappy: boolean;
    /**
     * Markdown; mentions are `happy://users/…` links. Empty once deleted. A
     * service message's is the plain sentence any client can show for it.
     */
    readonly text: string;
    /** The people it names, by user ID, as its author picked them. */
    readonly mentions: readonly string[];
    /**
     * Its author picked `@channel`: it mentions every member but them. Set
     * when it was posted; an edit keeps it as it was.
     */
    readonly mentionsChannel: boolean;
    readonly attachments: readonly HappyMessagingFile[];
    readonly status: "active" | "deleted";
    readonly createdAt: number;
    readonly editedAt: number | null;
    readonly deletedAt: number | null;
    readonly version: string;
}

/** Someone on the server, as messaging shows them. */
export interface HappyMessagingPerson {
    readonly id: string;
    readonly name: string;
    readonly imageUrl?: string;
}

/** What a new channel is made with. */
export interface HappyMessagingChannelDraft {
    readonly name: string;
    readonly topic: string;
    readonly visibility: HappyMessagingVisibility;
    /** People put in it at once, besides the reader. */
    readonly userIds: readonly string[];
}

/**
 * What an @happy agent's message is called wherever its author is named: its
 * member's agent is "Happy", whoever it acts for.
 */
export const HAPPY_MESSAGING_AGENT_NAME = "Happy";

/**
 * The words that summon the writer's @happy agent, as the server reads them:
 * `@happy` standing alone, in any case. A message names it as text; nothing
 * else marks it.
 */
export const HAPPY_MESSAGING_AGENT_MENTION = "@happy";

/**
 * Where text says `@happy` the way the server reads a summons
 * (`(?i)(^|[^\w@.])@happy\b`), as the offset and length of each, in order.
 */
export function happyMessagingAgentMentions(
    text: string,
): readonly { readonly index: number; readonly length: number }[] {
    if (!/@happy/iu.test(text)) return [];
    return [...text.matchAll(/(?<![\p{L}\p{N}_@.])@happy(?![\p{L}\p{N}_])/giu)].map((match) => ({
        index: match.index,
        length: match[0].length,
    }));
}

/**
 * The words the mention picker writes for a channel-wide mention. The server
 * never reads them: the message that keeps them is sent with
 * `mentionsChannel`, and only that flag mentions anyone.
 */
export const HAPPY_MESSAGING_CHANNEL_MENTION = "@channel";

/**
 * Where text says `@channel` standing alone, as `@happy` stands, as the
 * offset and length of each, in order.
 */
export function happyMessagingChannelMentions(
    text: string,
): readonly { readonly index: number; readonly length: number }[] {
    if (!text.includes(HAPPY_MESSAGING_CHANNEL_MENTION)) return [];
    return [...text.matchAll(/(?<![\p{L}\p{N}_@.])@channel(?![\p{L}\p{N}_])/gu)].map((match) => ({
        index: match.index,
        length: match[0].length,
    }));
}

/**
 * Who a message's author line names: "Happy" for an agent's, the person
 * otherwise, or "Someone" (in the window's language) when they are not known.
 */
export function happyMessagingAuthorName(
    message: Pick<HappyMessagingMessage, "agent" | "authorUserId">,
    people: ReadonlyMap<string, HappyMessagingPerson>,
): string {
    if (message.agent !== null) return HAPPY_MESSAGING_AGENT_NAME;
    return people.get(message.authorUserId)?.name ?? t().desktop.messagingAgent.someone;
}

/** Whether a channel is unread: a count says how much, a mark only that it is. */
export function happyMessagingUnread(read: HappyMessagingReadState): boolean {
    return read.unread > 0 || read.markedUnread;
}

/**
 * A channel name as the server keeps it: lowercase, spaces and anything else
 * outside `[a-z0-9_-]` turned into `-`, runs of `-` joined, and cut to its
 * limit. Typing normalizes as it goes, so a trailing `-` stays while the
 * reader is still writing the next word.
 */
export function happyMessagingChannelNameNormalize(value: string): string {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/gu, "-")
        .replace(/-{2,}/gu, "-")
        .replace(/^-+/u, "")
        .slice(0, HAPPY_MESSAGING_CHANNEL_NAME_LIMIT);
}

/** The name a finished channel name is sent as: normalized, with no dash at either end. */
export function happyMessagingChannelNameFinish(value: string): string {
    return happyMessagingChannelNameNormalize(value).replace(/-+$/u, "");
}

/** The other person of a one-to-one direct message; undefined for any other channel. */
export function happyMessagingDmPerson(
    channel: Pick<HappyMessagingChannel, "kind" | "dmUserIds">,
    viewerId: string | undefined,
): string | undefined {
    if (channel.kind !== "dm" || viewerId === undefined) return undefined;
    const others = (channel.dmUserIds ?? []).filter((id) => id !== viewerId);
    return others.length === 1 ? others[0] : undefined;
}

/**
 * What a channel is called where it is listed: `#name` for a channel, and the
 * other people's names for a direct message, or the reader's own for a
 * message to themselves.
 */
export function happyMessagingChannelTitle(
    channel: HappyMessagingChannel,
    people: ReadonlyMap<string, HappyMessagingPerson>,
    viewerId: string | undefined,
): string {
    if (channel.kind === "channel") return `#${channel.name ?? ""}`;
    const others = (channel.dmUserIds ?? []).filter((id) => id !== viewerId);
    const named = (others.length === 0 ? (channel.dmUserIds ?? []) : others).map(
        (id) => people.get(id)?.name ?? t().desktop.messaging.someone,
    );
    return named.join(", ");
}
