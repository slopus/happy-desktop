import type {
    HappyMessagingChannel,
    HappyMessagingChannelId,
    HappyMessagingJoinedChannel,
    HappyMessagingMember,
    HappyMessagingMembership,
    HappyMessagingMessage,
    HappyMessagingMessageId,
    HappyMessagingNotifyLevel,
    HappyMessagingReadState,
    HappyMessagingRole,
    HappyMessagingService,
} from "./messagingTypes.js";
import {
    happyMessageReactionsRead,
    type HappyMessageReactions,
} from "../reactions/messageReactions.js";

/**
 * The boundary where `/v0/messaging` answers become messaging's own types. A
 * value that is not the shape the contract names is refused here, as
 * `undefined`, rather than carried further as a guess.
 */

type Fields = Readonly<Record<string, unknown>>;

export function messagingRecordOf(value: unknown): Fields | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Fields)
        : undefined;
}

export function messagingListOf(value: unknown): readonly unknown[] {
    return Array.isArray(value) ? value : [];
}

/** A time the server gives in milliseconds, or as an ISO string. */
function timeOf(value: unknown): number | undefined {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
        const time = Date.parse(value);
        return Number.isFinite(time) ? time : undefined;
    }
    return undefined;
}

function timeOrNullOf(value: unknown): number | null | undefined {
    return value === null || value === undefined ? null : timeOf(value);
}

function countOf(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
}

function roleOf(value: unknown): HappyMessagingRole | undefined {
    return value === "admin" || value === "member" ? value : undefined;
}

function notifyOf(value: unknown): HappyMessagingNotifyLevel | undefined {
    return value === "all" || value === "mentions" || value === "none" ? value : undefined;
}

function stringsOf(value: unknown): readonly string[] {
    return messagingListOf(value).filter((entry): entry is string => typeof entry === "string");
}

/** The opaque version sent back as `If-Match`. */
function versionOf(value: unknown): string | undefined {
    return typeof value === "string" && value !== "" ? value : undefined;
}

export function messagingChannelRead(value: unknown): HappyMessagingChannel | undefined {
    const channel = messagingRecordOf(value);
    if (channel === undefined || typeof channel.id !== "string") return undefined;
    const kind = channel.kind === "channel" || channel.kind === "dm" ? channel.kind : undefined;
    const visibility =
        channel.visibility === "public" || channel.visibility === "private"
            ? channel.visibility
            : undefined;
    const createdAt = timeOf(channel.createdAt);
    const version = versionOf(channel.version);
    if (kind === undefined || visibility === undefined || version === undefined) return undefined;
    if (kind === "channel" && typeof channel.name !== "string") return undefined;
    return {
        id: channel.id as HappyMessagingChannelId,
        kind,
        name: kind === "channel" ? (channel.name as string) : null,
        topic: typeof channel.topic === "string" ? channel.topic : "",
        visibility: kind === "dm" ? "private" : visibility,
        dmUserIds: kind === "dm" ? [...stringsOf(channel.dmUserIds)].sort() : null,
        createdBy: typeof channel.createdBy === "string" ? channel.createdBy : "",
        createdAt: createdAt ?? 0,
        updatedAt: timeOf(channel.updatedAt) ?? createdAt ?? 0,
        archivedAt: timeOrNullOf(channel.archivedAt) ?? null,
        lastSeq: countOf(channel.lastSeq),
        lastMessageAt: timeOrNullOf(channel.lastMessageAt) ?? null,
        memberCount: countOf(channel.memberCount),
        isDefault: channel.isDefault === true,
        version,
    };
}

export function messagingMembershipRead(value: unknown): HappyMessagingMembership | undefined {
    const membership = messagingRecordOf(value);
    const role = roleOf(membership?.role);
    const notify = notifyOf(membership?.notify);
    if (membership === undefined || role === undefined || notify === undefined) return undefined;
    return {
        role,
        joinedAt: timeOf(membership.joinedAt) ?? 0,
        notify,
        // A server from before hiding says nothing, and hides nothing.
        hidden: membership.hidden === true,
    };
}

export function messagingReadStateRead(value: unknown): HappyMessagingReadState | undefined {
    const read = messagingRecordOf(value);
    if (read === undefined || typeof read.readSeq !== "number") return undefined;
    return {
        readSeq: countOf(read.readSeq),
        lastSeq: countOf(read.lastSeq),
        unread: countOf(read.unread),
        mentions: countOf(read.mentions),
        ...(typeof read.firstMentionId === "string"
            ? { firstMentionId: read.firstMentionId as HappyMessagingMessageId }
            : {}),
        markedUnread: read.markedUnread === true,
        updatedAt: timeOf(read.updatedAt) ?? 0,
    };
}

export function messagingJoinedRead(value: unknown): HappyMessagingJoinedChannel | undefined {
    const joined = messagingRecordOf(value);
    const channel = messagingChannelRead(joined?.channel);
    const membership = messagingMembershipRead(joined?.membership);
    const read = messagingReadStateRead(joined?.read);
    if (channel === undefined || membership === undefined || read === undefined) return undefined;
    return { channel, membership, read };
}

export function messagingMemberRead(value: unknown): HappyMessagingMember | undefined {
    const member = messagingRecordOf(value);
    const role = roleOf(member?.role);
    if (member === undefined || typeof member.userId !== "string" || role === undefined)
        return undefined;
    return { userId: member.userId, role, joinedAt: timeOf(member.joinedAt) ?? 0 };
}

export function messagingMembersRead(value: unknown): readonly HappyMessagingMember[] {
    return messagingListOf(messagingRecordOf(value)?.members).flatMap((entry) => {
        const member = messagingMemberRead(entry);
        return member ? [member] : [];
    });
}

export function messagingDigestValid(
    value: unknown,
): value is import("./messagingTypes.js").HappyMessagingFileDigest {
    return typeof value === "string" && /^sha256:[0-9a-f]{64}$/u.test(value);
}

function whole(value: unknown): value is number {
    return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function dimensions(value: Fields): { width: number; height: number } | undefined {
    const { width, height } = value;
    return whole(width) && width > 0 && whole(height) && height > 0 ? { width, height } : undefined;
}

function variantRead(
    value: unknown,
): import("./messagingTypes.js").HappyMessagingFileVariant | null {
    const variant = messagingRecordOf(value);
    if (!variant) return null;
    const shape = dimensions(variant);
    const { digest, mime, size, thumbhash } = variant;
    return shape &&
        messagingDigestValid(digest) &&
        typeof mime === "string" &&
        whole(size) &&
        typeof thumbhash === "string"
        ? { ...shape, digest, mime, size, thumbhash }
        : null;
}

export function messagingFileRead(
    value: unknown,
): import("./messagingTypes.js").HappyMessagingFile | undefined {
    const file = messagingRecordOf(value);
    if (!file) return undefined;
    const { digest, name, mime, size, kind } = file;
    if (
        !messagingDigestValid(digest) ||
        typeof name !== "string" ||
        typeof mime !== "string" ||
        !whole(size)
    )
        return undefined;
    const shared = { digest, name, mime, size };
    switch (kind) {
        case "photo": {
            const photo = messagingRecordOf(file.photo);
            const shape = photo && dimensions(photo);
            return shape && photo && typeof photo.thumbhash === "string"
                ? {
                      ...shared,
                      kind,
                      photo: {
                          ...shape,
                          thumbhash: photo.thumbhash,
                          preview: variantRead(photo.preview),
                      },
                  }
                : undefined;
        }
        case "video": {
            const video = messagingRecordOf(file.video);
            const shape = video && dimensions(video);
            return shape && video && whole(video.durationMs) && typeof video.hasAudio === "boolean"
                ? {
                      ...shared,
                      kind,
                      video: {
                          ...shape,
                          durationMs: video.durationMs,
                          hasAudio: video.hasAudio,
                          codec: typeof video.codec === "string" ? video.codec : null,
                          poster: variantRead(video.poster),
                      },
                  }
                : undefined;
        }
        case "document": {
            const document = messagingRecordOf(file.document);
            return {
                ...shared,
                kind,
                document: { pages: whole(document?.pages) ? document.pages : null },
            };
        }
    }
    return undefined;
}

/** A message's `service`, for one the server marks `kind: "service"`. */
function serviceRead(value: unknown): HappyMessagingService {
    const service = messagingRecordOf(value);
    const serverType = typeof service?.type === "string" ? service.type : "";
    const userId = typeof service?.userId === "string" ? service.userId : null;
    if ((serverType === "member.joined" || serverType === "member.left") && userId !== null)
        return { type: serverType, userId };
    return { type: "unknown", serverType, userId };
}

export function messagingMessageRead(value: unknown): HappyMessagingMessage | undefined {
    const message = messagingRecordOf(value);
    if (
        message === undefined ||
        typeof message.id !== "string" ||
        typeof message.channelId !== "string" ||
        typeof message.seq !== "number" ||
        typeof message.authorUserId !== "string"
    )
        return undefined;
    const version = versionOf(message.version);
    if (version === undefined) return undefined;
    const deleted = message.status === "deleted";
    return {
        id: message.id as HappyMessagingMessageId,
        channelId: message.channelId as HappyMessagingChannelId,
        seq: message.seq,
        authorUserId: message.authorUserId,
        // A server older than service messages sends no `kind`; all of its are written.
        service: message.kind === "service" ? serviceRead(message.service) : null,
        text: deleted || typeof message.text !== "string" ? "" : message.text,
        mentions: stringsOf(message.mentions),
        attachments: deleted
            ? []
            : messagingListOf(message.attachments).flatMap((entry) => {
                  const file = messagingFileRead(entry);
                  return file ? [file] : [];
              }),
        status: deleted ? "deleted" : "active",
        createdAt: timeOf(message.createdAt) ?? 0,
        editedAt: timeOrNullOf(message.editedAt) ?? null,
        deletedAt: timeOrNullOf(message.deletedAt) ?? null,
        version,
    };
}

/** One page of messages, oldest first, and where the pages before and after it start. */
export interface MessagingPage {
    readonly messages: readonly HappyMessagingMessage[];
    /** The reactions of the page's messages that were ever reacted to. */
    readonly reactions: ReadonlyMap<HappyMessagingMessageId, HappyMessageReactions>;
    readonly nextBeforeSeq: number | null;
    readonly nextAfterSeq: number | null;
    /** The previews of the page's links, as the server wrote them. */
    readonly linkPreviews: unknown;
}

export function messagingPageRead(value: unknown): MessagingPage {
    const page = messagingRecordOf(value);
    const seqOf = (entry: unknown): number | null =>
        typeof entry === "number" && Number.isFinite(entry) ? entry : null;
    const reactions = new Map<HappyMessagingMessageId, HappyMessageReactions>();
    return {
        messages: messagingListOf(page?.messages).flatMap((entry) => {
            const message = messagingMessageRead(entry);
            if (message === undefined) return [];
            const held = happyMessageReactionsRead(entry);
            if (held !== undefined) reactions.set(message.id, held);
            return [message];
        }),
        reactions,
        nextBeforeSeq: seqOf(page?.nextBeforeSeq),
        nextAfterSeq: seqOf(page?.nextAfterSeq),
        linkPreviews: page?.linkPreviews,
    };
}
