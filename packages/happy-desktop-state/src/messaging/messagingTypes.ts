import { t } from "happy-desktop-i18n";
/**
 * Happy Messaging: channels, private channels, and direct messages among the
 * people on a Happy Cloud server. Agents take no part in them.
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
    readonly version: string;
}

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

export interface HappyMessagingMessage {
    readonly id: HappyMessagingMessageId;
    readonly channelId: HappyMessagingChannelId;
    readonly seq: number;
    /** For a service message, the person it is about, or `system` when it is about nobody. */
    readonly authorUserId: string;
    /** What the server posted it about; `null` for a message somebody wrote. */
    readonly service: HappyMessagingService | null;
    /**
     * Markdown; mentions are `happy://users/…` links. Empty once deleted. A
     * service message's is the plain sentence any client can show for it.
     */
    readonly text: string;
    /** The people it names, by user ID, as its author picked them. */
    readonly mentions: readonly string[];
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
