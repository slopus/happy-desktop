import { happyAgentArtifactTypeProject } from "../artifacts/artifactProject.js";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import { happyAgentEntityIconRead } from "../happyAgent/happyAgentEntityIcon.js";
import { conversationStickerRead } from "../stickers/stickerRead.js";
import type { ConversationGenUiDocument } from "../conversation/conversationEntry.js";
import type { HappyCallId } from "../calls/callsTypes.js";
import type {
    HappyMessagingAgent,
    HappyMessagingAgentWorking,
    HappyMessagingCallReference,
    HappyMessagingChannel,
    HappyMessagingChannelId,
    HappyMessagingEmbed,
    HappyMessagingFileDigest,
    HappyMessagingForwardedAgent,
    HappyMessagingForwardedFrom,
    HappyMessagingForwardedPlace,
    HappyMessagingViaAgent,
    HappyMessagingGenUiMedia,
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

export function messagingChannelRead(
    value: unknown,
    /** Where the server serves channel icons from. */
    endpoint: string,
): HappyMessagingChannel | undefined {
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
        avatar:
            kind === "channel" ? avatarRead(channel.id as string, channel.avatar, endpoint) : null,
        ...(typeof channel.canEdit === "boolean" ? { canEdit: channel.canEdit } : {}),
        // A server without channel agents says nothing, and has none at work.
        agentsWorking: messagingListOf(channel.agentsWorking).flatMap((entry) => {
            const working = agentWorkingRead(entry);
            return working ? [working] : [];
        }),
        version,
    };
}

/** A channel's own icon; a server without them says nothing, and a channel then has none. */
function avatarRead(
    channelId: string,
    value: unknown,
    endpoint: string,
): HappyMessagingChannel["avatar"] {
    const avatar = messagingRecordOf(value);
    if (typeof avatar?.kind !== "string") return null;
    const icon = happyAgentEntityIconRead(avatar);
    // An emoji has no picture, so no thumbhash: its character versions the address instead.
    const version =
        icon?.kind === "emoji"
            ? icon.emoji
            : typeof avatar.thumbhash === "string" && avatar.thumbhash !== ""
              ? avatar.thumbhash
              : undefined;
    if (version === undefined) return null;
    return {
        url: happyAgentImageUrl(
            endpoint,
            `/v0/messaging/channels/${encodeURIComponent(channelId)}/avatar`,
            version,
        ),
        thumbhash: version,
        ...(icon ? { icon } : {}),
    };
}

function agentRead(value: unknown): HappyMessagingAgent | undefined {
    const agent = messagingRecordOf(value);
    return agent &&
        typeof agent.agentId === "string" &&
        agent.agentId !== "" &&
        typeof agent.ownerUserId === "string" &&
        agent.ownerUserId !== ""
        ? { agentId: agent.agentId, ownerUserId: agent.ownerUserId }
        : undefined;
}

/** One of a channel's `agentsWorking`, or of a `messaging.agent_working` event. */
export function agentWorkingRead(value: unknown): HappyMessagingAgentWorking | undefined {
    const agent = agentRead(value);
    if (agent === undefined) return undefined;
    const fields = messagingRecordOf(value)!;
    return {
        ...agent,
        since: timeOf(fields.since) ?? 0,
        replyToId:
            typeof fields.replyToId === "string" && fields.replyToId !== ""
                ? (fields.replyToId as HappyMessagingMessageId)
                : null,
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

export function messagingJoinedRead(
    value: unknown,
    endpoint: string,
): HappyMessagingJoinedChannel | undefined {
    const joined = messagingRecordOf(value);
    const channel = messagingChannelRead(joined?.channel, endpoint);
    const membership = messagingMembershipRead(joined?.membership);
    const read = messagingReadStateRead(joined?.read);
    if (channel === undefined || membership === undefined || read === undefined) return undefined;
    const lastMessage =
        joined?.lastMessage === null ? null : messagingMessageRead(joined?.lastMessage);
    return { channel, membership, read, ...(lastMessage === undefined ? {} : { lastMessage }) };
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
            const sticker = conversationStickerRead(file.sticker, {
                digest,
                animated: file.animated === true,
            });
            return shape && photo && typeof photo.thumbhash === "string"
                ? {
                      ...shared,
                      kind,
                      photo: {
                          ...shape,
                          thumbhash: photo.thumbhash,
                          preview: variantRead(photo.preview),
                      },
                      ...(sticker === undefined ? {} : { sticker }),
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

/** How a message is read. Only this window's own copy, still on its way, says where its pictures are. */
interface EmbedsReading {
    readonly onItsWay?: boolean;
}

function genUiMediaRead(
    value: unknown,
    reading: EmbedsReading,
): HappyMessagingGenUiMedia | undefined {
    const media = messagingRecordOf(value);
    const shape = media && dimensions(media);
    if (!media || !shape || !whole(media.index)) return undefined;
    const { index, digest, url } = media;
    // On its way, a picture is told apart by the call that drew it: its bytes have no digest here.
    if (reading.onItsWay && typeof url === "string")
        return { index, digest: digest as HappyMessagingFileDigest, ...shape, url };
    return messagingDigestValid(digest) ? { index, digest, ...shape } : undefined;
}

/** What a message shows besides its words; what this client does not know, or is malformed, is left out. */
export function embedsRead(
    value: unknown,
    reading: EmbedsReading = {},
): readonly HappyMessagingEmbed[] {
    return messagingListOf(value).flatMap((entry) => {
        const embed = embedRead(entry, reading);
        return embed ? [embed] : [];
    });
}

function embedRead(value: unknown, reading: EmbedsReading): HappyMessagingEmbed | undefined {
    const embed = messagingRecordOf(value);
    switch (embed?.type) {
        case "artifact": {
            const { artifactId, version, title, artifactKind } = embed;
            if (typeof artifactId !== "string" || artifactId === "") return undefined;
            return {
                type: "artifact",
                artifactId: artifactId as HappyAgentArtifactId,
                version: whole(version) && version > 0 ? version : null,
                title: typeof title === "string" ? title : "",
                artifactType: happyAgentArtifactTypeProject(
                    typeof artifactKind === "string" ? artifactKind : "",
                ),
            };
        }
        case "space":
            return typeof embed.spaceId === "string" && embed.spaceId !== ""
                ? {
                      type: "space",
                      spaceId: embed.spaceId,
                      title: typeof embed.title === "string" ? embed.title : "",
                  }
                : undefined;
        case "genui": {
            // The compiled document is drawn by the Gen UI renderer, which checks it there.
            const document = messagingRecordOf(embed.document);
            if (document === undefined) return undefined;
            return {
                type: "genui",
                document: document as unknown as ConversationGenUiDocument,
                media: messagingListOf(embed.media).flatMap((entry) => {
                    const media = genUiMediaRead(entry, reading);
                    return media ? [media] : [];
                }),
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

/** A call message's `call`: the call it stands for, by its ID. */
function callReferenceRead(value: unknown): HappyMessagingCallReference | undefined {
    const callId = messagingRecordOf(value)?.callId;
    return typeof callId === "string" && callId !== ""
        ? { callId: callId as HappyCallId }
        : undefined;
}

/** The agent a forwarded message is from, whose ID and name the server may keep to itself. */
function forwardedAgentRead(value: unknown): HappyMessagingForwardedAgent | null {
    const agent = messagingRecordOf(value);
    if (agent === undefined) return null;
    const said = (field: unknown) => (typeof field === "string" && field !== "" ? field : null);
    return {
        agentId: said(agent.agentId),
        ownerUserId: said(agent.ownerUserId) ?? "",
        name: said(agent.name),
    };
}

/** The agent that wrote a message as its author; nothing for a message they wrote themselves. */
function viaAgentRead(value: unknown): { readonly viaAgent?: HappyMessagingViaAgent } {
    const via = messagingRecordOf(value);
    return typeof via?.agentId === "string" ? { viaAgent: { agentId: via.agentId } } : {};
}

/** Where a forwarded message was written; nothing for a kind this window does not know. */
function forwardedPlaceRead(value: unknown): { readonly place?: HappyMessagingForwardedPlace } {
    const place = messagingRecordOf(value);
    if (place === undefined || typeof place.messageId !== "string") return {};
    const { type, agentId, channelId, messageId } = place;
    if ((type === "task" || type === "agent") && typeof agentId === "string")
        return { place: { type, agentId, messageId } };
    if (type === "channel" && typeof channelId === "string")
        return {
            place: {
                type,
                channelId: channelId as HappyMessagingChannelId,
                messageId: messageId as HappyMessagingMessageId,
            },
        };
    return {};
}

/** A forwarded message's first author; `null` for a message written where it stands. */
export function forwardedFromRead(value: unknown): HappyMessagingForwardedFrom | null {
    const from = messagingRecordOf(value);
    if (from === undefined || typeof from.authorUserId !== "string") return null;
    const { channelId, messageId } = from;
    return {
        authorUserId: from.authorUserId,
        agent: forwardedAgentRead(from.agent),
        ...viaAgentRead(from.viaAgent),
        createdAt: timeOf(from.createdAt) ?? 0,
        origin:
            typeof channelId === "string" && typeof messageId === "string"
                ? {
                      channelId: channelId as HappyMessagingChannelId,
                      messageId: messageId as HappyMessagingMessageId,
                  }
                : null,
        ...forwardedPlaceRead(from.origin),
    };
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
    // A server older than channel agents sends none of their fields.
    const agent = message.kind === "agent" ? agentRead(message.agent) : undefined;
    if (message.kind === "agent" && agent === undefined) return undefined;
    // A call message names its call; one that does not is not one this client can show.
    const call = message.kind === "call" ? callReferenceRead(message.call) : undefined;
    if (message.kind === "call" && call === undefined && !deleted) return undefined;
    return {
        id: message.id as HappyMessagingMessageId,
        channelId: message.channelId as HappyMessagingChannelId,
        seq: message.seq,
        authorUserId: message.authorUserId,
        // A server older than service messages sends no `kind`; all of its are written.
        service: message.kind === "service" ? serviceRead(message.service) : null,
        call: call ?? null,
        agent: agent ?? null,
        ...viaAgentRead(message.viaAgent),
        replyToId:
            typeof message.replyToId === "string" && message.replyToId !== ""
                ? (message.replyToId as HappyMessagingMessageId)
                : null,
        forwardedFrom: deleted ? null : forwardedFromRead(message.forwardedFrom),
        embeds: deleted ? [] : embedsRead(message.embeds),
        summonsHappy: message.kind !== "agent" && message.summonsHappy === true,
        text: deleted || typeof message.text !== "string" ? "" : message.text,
        mentions: stringsOf(message.mentions),
        mentionsChannel: message.mentionsChannel === true,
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
    /** The messages the page's answer that are not in it; never history of their own. */
    readonly referenced: readonly HappyMessagingMessage[];
    /** The reactions of the page's messages that were ever reacted to. */
    readonly reactions: ReadonlyMap<HappyMessagingMessageId, HappyMessageReactions>;
    readonly nextBeforeSeq: number | null;
    readonly nextAfterSeq: number | null;
    /** The previews of the page's links, as the server wrote them. */
    readonly linkPreviews: unknown;
}

/**
 * The `referencedMessages` beside a page or a message: those answered there.
 * A server older than replies sends none.
 */
export function messagingReferencedRead(value: unknown): readonly HappyMessagingMessage[] {
    return messagingListOf(messagingRecordOf(value)?.referencedMessages).flatMap((entry) => {
        const message = messagingMessageRead(entry);
        return message ? [message] : [];
    });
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
        referenced: messagingReferencedRead(value),
        reactions,
        nextBeforeSeq: seqOf(page?.nextBeforeSeq),
        nextAfterSeq: seqOf(page?.nextAfterSeq),
        linkPreviews: page?.linkPreviews,
    };
}
