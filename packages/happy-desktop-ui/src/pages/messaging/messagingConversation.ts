import {
    happyAgentStickerMark,
    happyMessagingAuthorName,
    HAPPY_MESSAGING_AGENT_NAME,
    happyReferencePlaceholder,
    type ConversationAttachment,
    type ConversationAuthor,
    type ConversationMessageForwardedFrom,
    type ConversationMessageReplyTo,
    type ConversationCall,
    type ConversationCallEntry,
    type ConversationCallOutcome,
    type ConversationCallPerson,
    type ConversationCallRecording,
    type ConversationEntry,
    type HappyMessagingCall,
    type HappyCallId,
    type HappyCallRecordingState,
    type HappyCallState,
    type ConversationMessageAction,
    type ConversationReaction,
    type ConversationSticker,
    type HappyAgentSticker,
    type HappyMessagingAgent,
    type HappyMessagingChannelId,
    type HappyMessagingChannelSnapshot,
    happyMessagingEmbedEntries,
    type HappyMessagingEmbed,
    type HappyMessagingFile,
    type HappyMessagingQuotedEmbed,
    type HappyMessagingForwardedFrom,
    type HappyMessagingForwardedMessage,
    type HappyMessagingForwardingSource,
    type HappyMessagingMessage,
    type HappyReactionShown,
    type HappyMessagingService,
} from "happy-desktop-state";
import { messageReferencesPlainText, type MessageReferences } from "../../messageReferences";
import type { HappyMessagingMediaSource } from "./HappyMessagingAttachments";
import { formatDate, t } from "happy-desktop-i18n";

const MESSAGE_ACTIONS = ["markUnread"] as const satisfies readonly ConversationMessageAction[];
const OWN_ACTIONS = [
    "markUnread",
    "edit",
    "delete",
] as const satisfies readonly ConversationMessageAction[];
/* A forwarded message holds someone else's words, and a sticker none, so nobody edits them. */
const OWN_FIXED_ACTIONS = [
    "markUnread",
    "delete",
] as const satisfies readonly ConversationMessageAction[];
/* An agent's message is not edited by hand; the reader's own agent's opens its conversation. */
const OWN_AGENT_ACTIONS = [
    "markUnread",
    "agentOpen",
] as const satisfies readonly ConversationMessageAction[];
/* Nobody writes a service message, so nobody edits one; a channel's admins may remove it. */
const SERVICE_ADMIN_ACTIONS = ["delete"] as const satisfies readonly ConversationMessageAction[];
/* A call message is never edited, answered or forwarded; its starter and the channel's admins delete it. */
const CALL_ACTIONS = ["markUnread"] as const satisfies readonly ConversationMessageAction[];
const CALL_DELETE_ACTIONS = [
    "markUnread",
    "delete",
] as const satisfies readonly ConversationMessageAction[];

/**
 * What the links in a channel's messages read as: its people as their tags,
 * from the channel; anything else, such as an artifact, from the server's own
 * references when the owner gives them, and otherwise not named here.
 */
export function messagingConversationReferences(
    people: HappyMessagingChannelSnapshot["people"],
    viewerId?: string,
    server?: MessageReferences,
    /** Opens a person's profile from a mention of them. */
    onPersonOpen?: (userId: string) => void,
): MessageReferences {
    return {
        // A channel's `@happy` summons its writer's agent, and reads as a tag.
        agentMention: true,
        ...(server?.instanceId === undefined ? {} : { instanceId: server.instanceId }),
        ...(server?.webOrigin === undefined ? {} : { webOrigin: server.webOrigin }),
        ...(server?.spaceOpen ? { spaceOpen: server.spaceOpen } : {}),
        ...(server?.messageLinkOpen
            ? { messageLinkOpen: server.messageLinkOpen.bind(server) }
            : {}),
        ...(server?.artifactPreview === undefined
            ? {}
            : { artifactPreview: server.artifactPreview.bind(server) }),
        view(reference) {
            if (reference.kind !== "user")
                return (
                    server?.view(reference) ?? {
                        type: "text",
                        label: happyReferencePlaceholder(reference),
                    }
                );
            const person = people.get(reference.id);
            if (!person) return { type: "text", label: t().surfaces.messaging.mentionSomeone };
            return {
                type: "person",
                label: `@${person.name}`,
                name: person.name,
                self: reference.id === viewerId,
                ...(person.imageUrl === undefined ? {} : { imageUrl: person.imageUrl }),
            };
        },
        open(reference) {
            if (reference.kind === "user") onPersonOpen?.(reference.id);
            else server?.open(reference);
        },
    };
}

/**
 * The box of a photo or recording posted before the server required their
 * dimensions: 4:3 for a photo and 16:9 for a recording, as the server's API
 * says and the other clients draw, whatever the bytes turn out to be, so it
 * never resizes.
 */
const MESSAGING_PHOTO_UNSIZED = { width: 1280, height: 960 } as const;
const MESSAGING_VIDEO_UNSIZED = { width: 1280, height: 720 } as const;

function attachmentOf(
    file: HappyMessagingFile,
    index: number,
    source?: HappyMessagingMediaSource,
): ConversationAttachment {
    const common = {
        kind: "linked" as const,
        id: `${file.digest}:${index}`,
        name: file.name,
        source: file.digest,
        mediaType: file.mime,
        bytes: file.size,
    };
    if (file.kind === "document")
        return {
            ...common,
            attachmentKind: "file",
            ...(file.document.pages === null ? {} : { pages: file.document.pages }),
        };
    const openUrl = source?.(file.digest);
    const thumbnailUrl =
        file.kind === "photo" && file.photo.preview
            ? source?.(file.digest, "preview")
            : file.kind === "video" && file.video.poster
              ? source?.(file.digest, "poster")
              : undefined;
    const stated = file.kind === "photo" ? file.photo : file.video;
    const { width, height } =
        stated.width > 0 && stated.height > 0
            ? stated
            : file.kind === "photo"
              ? MESSAGING_PHOTO_UNSIZED
              : MESSAGING_VIDEO_UNSIZED;
    const thumbhash =
        file.kind === "photo"
            ? (file.photo.preview?.thumbhash ?? file.photo.thumbhash)
            : file.video.poster?.thumbhash;
    return {
        ...common,
        attachmentKind: file.kind === "photo" ? "image" : "video",
        width,
        height,
        ...(openUrl ? { openUrl } : {}),
        ...(thumbnailUrl
            ? file.kind === "photo"
                ? { imagePreviewUrl: thumbnailUrl }
                : { thumbnailUrl }
            : {}),
        ...(thumbhash ? { thumbhash } : {}),
        ...(file.kind === "photo" && file.sticker && openUrl ? { sticker: file.sticker } : {}),
        ...(file.kind === "video"
            ? { inlinePlayback: true, durationMs: file.video.durationMs }
            : {}),
    };
}

/** A sticker on its way, drawn from the picker's own copy: the channel has none yet. */
function stickerSendingAttachment(sticker: HappyAgentSticker): ConversationAttachment {
    const { image } = sticker;
    return {
        kind: "linked",
        // The id the server's own copy is given, so the row's picture stays as it is.
        id: `sha256:${image.digest}:0`,
        name: "sticker.webp",
        source: image.digest,
        mediaType: "image/webp",
        bytes: image.size,
        attachmentKind: "image",
        width: image.width,
        height: image.height,
        thumbhash: image.thumbhash,
        openUrl: image.url,
        sticker: happyAgentStickerMark(sticker),
    };
}

type ChannelTranscript = Pick<
    HappyMessagingChannelSnapshot,
    "channelId" | "messages" | "sending" | "viewerId" | "people" | "unreadFromSeq"
> &
    Partial<Pick<HappyMessagingChannelSnapshot, "membership" | "reactions" | "referenced">> & {
        /** The channel's held messages, where `messages` leaves them out: a reply may answer one. */
        readonly held?: readonly HappyMessagingMessage[];
        /** Messages may be answered, or forwarded, from their menu. */
        readonly replyOffered?: boolean;
        readonly forwardOffered?: boolean;
        /** The names of the channels the reader knows, for where a message was forwarded from. */
        readonly channelNames?: ReadonlyMap<HappyMessagingChannelId, string>;
        /**
         * The calls the channel's call messages name, as read by ID, and
         * their recordings. Absent on a server without calls, where every
         * call message's call is unavailable.
         */
        readonly calls?: MessagingCalls;
        /** Where a message being forwarded here has its files: in the chat it stands in. */
        readonly sourceOf?: (channelId: HappyMessagingChannelId) => HappyMessagingMediaSource;
        /** What the links in a message that is answered read as, in the line naming it. */
        readonly references?: MessageReferences;
    };

/** The `@happy` agent a message was posted by, as its author line names it. */
function agentAuthorOf(agent: HappyMessagingAgent): ConversationAuthor {
    return {
        id: agent.agentId,
        username: "happy",
        kind: "agent",
        // Every member's agent is Happy, and wears the Happy mark.
        agentRole: "default",
        displayName: HAPPY_MESSAGING_AGENT_NAME,
    };
}

/** Where the files of a message being forwarded are read: where it was written, until it is sent. */
export function messageForwardingFiles(
    source: HappyMessagingForwardingSource,
    channelFiles: ((channelId: HappyMessagingChannelId) => HappyMessagingMediaSource) | undefined,
): HappyMessagingMediaSource | undefined {
    return source.kind === "channel"
        ? channelFiles?.(source.channelId)
        : (digest) => source.files.get(digest);
}

/** The sticker a message is, or undefined. */
function messageStickerOf(
    message: Pick<HappyMessagingMessage, "attachments">,
): ConversationSticker | undefined {
    for (const file of message.attachments)
        if (file.kind === "photo" && file.sticker) return file.sticker;
    return undefined;
}

/** How long the words of a message that is answered may run on its line before it is cut. */
const REPLY_EXCERPT_LIMIT = 160;
/** How much of a message is read for that line: a forwarded one may be very long. */
const REPLY_EXCERPT_READ = 4_000;

/**
 * How a message begins, on one line, where another names it: its words, or
 * what it shows when it has none.
 */
export function messagingMessageExcerpt(
    message: Pick<HappyMessagingForwardedMessage, "text" | "attachments"> & {
        readonly embeds: readonly (HappyMessagingEmbed | HappyMessagingQuotedEmbed)[];
        readonly status?: HappyMessagingMessage["status"];
        readonly call?: HappyMessagingMessage["call"];
    },
    references?: MessageReferences,
): string {
    const words = t().surfaces.channelReplies;
    if (message.status === "deleted") return words.deletedMessage;
    if (message.call !== undefined && message.call !== null) return t().conversation.call.voiceCall;
    const text = messageReferencesPlainText(message.text.slice(0, REPLY_EXCERPT_READ), references)
        // Agents write Markdown; its marks say nothing on a line of plain words.
        .replace(/^[ \t]*(?:#{1,6}[ \t]+|>[ \t]?|```[^\n]*$)/gmu, "")
        .replace(/\*\*|`/gu, "")
        .replace(/\s+/gu, " ")
        .trim()
        .slice(0, REPLY_EXCERPT_LIMIT);
    if (text !== "") return text;
    const sticker = messageStickerOf(message);
    if (sticker)
        return t()
            .conversation.stickers.excerpt({ emoji: sticker.emoji[0] ?? "" })
            .trim();
    const file = message.attachments[0];
    if (file !== undefined)
        return file.kind === "photo"
            ? words.photo
            : file.kind === "video"
              ? words.video
              : file.name;
    const embed = message.embeds[0];
    if (embed === undefined) return "";
    // A quote holds a card as what it says.
    const said = embed.type === "genui" && "text" in embed ? embed.text.trim() : "";
    return said === "" ? words.card : said.replace(/\s+/gu, " ").slice(0, REPLY_EXCERPT_LIMIT);
}

/** A message's first photo or recording, small, where another names it. */
export function messagingMessageThumbnail(
    message: Pick<HappyMessagingMessage, "attachments">,
    source?: HappyMessagingMediaSource,
): ConversationMessageReplyTo["thumbnail"] {
    for (const file of message.attachments) {
        // A sticker is named by its emoji; small, it would only play over and over.
        if (file.kind === "document" || (file.kind === "photo" && file.sticker)) continue;
        const { url, thumbhash } =
            file.kind === "photo"
                ? {
                      url: source?.(file.digest, file.photo.preview ? "preview" : undefined),
                      thumbhash: file.photo.preview?.thumbhash ?? file.photo.thumbhash,
                  }
                : {
                      url: file.video.poster ? source?.(file.digest, "poster") : undefined,
                      thumbhash: file.video.poster?.thumbhash,
                  };
        return { ...(url ? { url } : {}), ...(thumbhash ? { thumbhash } : {}) };
    }
    return undefined;
}

/**
 * Stands between a name and its mark, wherever a language puts them in a
 * line, so the line shortens the name and never the mark. It is a word
 * joiner, which draws nothing and is not read out.
 */
export const MESSAGING_NAME_END = "\u2060";

/**
 * A name as a quote gives it: marked when that person's agent wrote the quoted
 * message as them, with `MESSAGING_NAME_END` before the mark.
 */
export function messagingNameMarked(
    name: string,
    { viaAgent }: Pick<HappyMessagingMessage, "viaAgent">,
): string {
    const plain = name.replaceAll(MESSAGING_NAME_END, "");
    return viaAgent === undefined
        ? plain
        : t().conversation.messagePresentation.nameWithAi({
              name: `${plain}${MESSAGING_NAME_END}`,
          });
}

/** The quote over a message that answers another: who wrote it and how it begins. */
function replyToOf(
    replyToId: HappyMessagingMessage["replyToId"],
    replied: HappyMessagingMessage | undefined,
    snapshot: ChannelTranscript,
    source: HappyMessagingMediaSource | undefined,
): ConversationMessageReplyTo | undefined {
    if (replyToId === null) return undefined;
    if (replied === undefined)
        // An older server does not say: it is still there to be taken to.
        return {
            messageId: replyToId,
            authorName: t().surfaces.channelReplies.earlierMessage,
            excerpt: "",
        };
    const thumbnail = messagingMessageThumbnail(replied, source);
    return {
        messageId: replied.id,
        authorName: messagingNameMarked(
            happyMessagingAuthorName(replied, snapshot.people),
            replied,
        ),
        excerpt: messagingMessageExcerpt(replied, snapshot.references),
        ...(thumbnail ? { thumbnail } : {}),
        ...(replied.status === "deleted" ? { deleted: true } : {}),
    };
}

/**
 * Whose words a forwarded message holds: a person's name, a bot's or
 * automaton's, or Happy and the member it acts for.
 */
export function messagingForwardedName(
    from: HappyMessagingForwardedFrom,
    people: HappyMessagingChannelSnapshot["people"],
): string {
    if (from.agent !== null && from.agent.name !== null) return from.agent.name;
    const person =
        people.get(from.agent?.ownerUserId || from.authorUserId)?.name ??
        t().surfaces.messaging.someone;
    return from.agent === null ? person : t().surfaces.channelReplies.agentFor({ name: person });
}

/** Where a forwarded message was written, as the reader who can open it finds it called now. */
export interface MessagingForwardedPlace {
    readonly kind: "conversation" | "channel" | "dm";
    /** Empty for one with no name. */
    readonly name: string;
}

/**
 * The line over a forwarded message, as its reader sees it: the conversation,
 * channel, or direct message it is from where they can open that (`place`), or
 * else who first wrote it, or only that it is from a task.
 */
export function messagingForwardedText(
    from: HappyMessagingForwardedFrom,
    channel: string | undefined,
    people: HappyMessagingChannelSnapshot["people"],
    place?: MessagingForwardedPlace,
): string {
    const words = t().surfaces.channelReplies;
    const name = messagingForwardedName(from, people);
    const task = from.place?.type === "task";
    // An agent's words are its conversation's; a person's, or a named agent's
    // in a task, are theirs, there.
    const authored = from.agent === null || (task && from.agent.name !== null);
    const called = place?.name.trim() ?? "";
    if (place?.kind === "channel") return words.forwardedFromChannel({ name, channel: called });
    if (place?.kind === "conversation" && called !== "")
        return words.forwardedFrom({ name: authored ? `${name} · ${called}` : called });
    // Named by who else is in it, once.
    if (place?.kind === "dm" && called !== "" && called !== people.get(from.authorUserId)?.name)
        return words.forwardedFrom({ name: `${name} · ${called}` });
    if (task && !authored) return words.forwardedFromTask;
    return channel === undefined
        ? words.forwardedFrom({ name })
        : words.forwardedFromChannel({ name, channel });
}

/**
 * A chat's last message on the line under its name in a list: who wrote it,
 * by first name, and how it begins.
 */
export function messagingLastMessagePreview(
    message: HappyMessagingMessage,
    people: HappyMessagingChannelSnapshot["people"],
    viewerId: string | undefined,
): string {
    if (message.service !== null) {
        const line = serviceLine(message.service, people);
        return line ? `${line.subject.name} ${line.text}` : message.text;
    }
    const text = messagingMessageExcerpt(
        message,
        messagingConversationReferences(people, viewerId),
    );
    if (message.status === "deleted" || text === "") return text;
    const words = t().surfaces.messaging;
    return words.forward.preview({
        name:
            message.agent !== null
                ? HAPPY_MESSAGING_AGENT_NAME
                : message.authorUserId === viewerId
                  ? words.you
                  : (people.get(message.authorUserId)?.name.trim().split(/\s+/u)[0] ??
                    words.someone),
        text,
    });
}

/** The line over a forwarded message, and where it leads. */
function forwardedFromOf(
    from: HappyMessagingForwardedFrom,
    channel: string | undefined,
    snapshot: ChannelTranscript,
): ConversationMessageForwardedFrom {
    return {
        text: messagingForwardedText(from, channel, snapshot.people),
        from,
        ...(from.viaAgent ? { viaAgent: true as const } : {}),
        ...(from.origin ? { origin: from.origin } : {}),
    };
}

/** How a call's recording reads in its row, from what the server said of it. */
function callRecordingOf(state: HappyCallRecordingState | undefined): ConversationCallRecording {
    if (state?.status !== "loaded") return { status: "none" };
    const recording = state.recording;
    if (recording.status !== "ready") return { status: recording.status };
    const durationMs =
        recording.durationMs ??
        Math.max(0, ...recording.tracks.map((track) => track.startOffsetMs + track.durationMs));
    // A recording that holds no voice has nothing to play: it reads as unavailable, not as 0:00.
    if (durationMs === 0 || !recording.tracks.some((track) => track.size > 0))
        return { status: "failed" };
    return { status: "ready", durationMs };
}

/** A call that ended this soon after it started never connected anyone. */
const CALL_CONNECT_MS = 1_000;

/** How an ended call went, from what the server said of it; `null` while it goes on. */
function callOutcomeOf(call: HappyMessagingCall): ConversationCallOutcome | null {
    if (call.status !== "ended") return null;
    if (call.endReason === "declined") return "declined";
    // A channel's call is answered as it starts; a direct message's only once someone picks up.
    if (call.endReason === "missed" || call.endReason === "timeout" || call.answeredAt === null)
        return "missed";
    if (call.endedAt !== null && call.endedAt - call.startedAt < CALL_CONNECT_MS)
        return "notConnected";
    return "connected";
}

/** The calls a channel's call messages name, as its page holds them. */
export interface MessagingCalls {
    readonly calls: ReadonlyMap<HappyCallId, HappyCallState>;
    readonly recordings: ReadonlyMap<HappyCallId, HappyCallRecordingState>;
}

/** A call as its message's row shows it, with the people in it by their live names. */
function callOf(
    call: HappyMessagingCall,
    recording: HappyCallRecordingState | undefined,
    personOf: (userId: string) => ConversationCallPerson,
): ConversationCall {
    const seen = new Set<string>();
    return {
        status: call.status,
        startedAt: call.startedAt,
        outcome: callOutcomeOf(call),
        durationMs: call.endedAt === null ? null : Math.max(0, call.endedAt - call.startedAt),
        people: call.participants.flatMap((participant) => {
            if (seen.has(participant.userId)) return [];
            seen.add(participant.userId);
            return [personOf(participant.userId)];
        }),
        recording: call.recording ? callRecordingOf(recording) : { status: "none" },
    };
}

/**
 * What a service message says about the person it names, in this client's
 * own words and with their live name; `undefined` for one this client has no
 * words of its own for, or whose person it no longer knows, which reads as
 * the server's text.
 */
function serviceLine(
    service: HappyMessagingService,
    people: HappyMessagingChannelSnapshot["people"],
): { readonly subject: { userId: string; name: string }; text: string } | undefined {
    if (service.type === "unknown") return undefined;
    const person = people.get(service.userId);
    if (person === undefined) return undefined;
    return {
        subject: { userId: person.id, name: person.name },
        text:
            service.type === "member.joined"
                ? t().surfaces.messaging.joinedServer
                : t().surfaces.messaging.leftServer,
    };
}

const DAY_MS = 24 * 60 * 60_000;

/** The reader's local midnight that opens the day `time` falls in. */
function dayStart(time: number): number {
    const date = new Date(time);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** What a day is called between its messages and the day before's. */
function dayLabel(day: number, now: number): string {
    const today = dayStart(now);
    if (day === today) return t().common.word.today;
    if (day === dayStart(today - DAY_MS / 2)) return t().common.word.yesterday;
    /* Within the last week a day's name is enough: noon, six days back, falls
       in the earliest day that has one. */
    if (day < today && day >= dayStart(today + DAY_MS / 2 - 6 * DAY_MS))
        return formatDate(day, { weekday: "long" });
    return new Date(day).getFullYear() === new Date(now).getFullYear()
        ? formatDate(day, { month: "long", day: "numeric" })
        : formatDate(day, { month: "long", day: "numeric", year: "numeric" });
}

/** The row each held call message last made, with what it was made from. */
const callProjected = new WeakMap<
    HappyMessagingMessage,
    {
        readonly entry: ConversationCallEntry;
        readonly state: HappyCallState | undefined;
        readonly recording: HappyCallRecordingState | undefined;
        readonly people: ChannelTranscript["people"];
        readonly actions: readonly ConversationMessageAction[];
        readonly held: boolean;
    }
>();

/** The entry each held message last made, with what it was made from. */
const projected = new WeakMap<
    HappyMessagingMessage,
    {
        readonly entry: ConversationEntry;
        readonly reactions: readonly HappyReactionShown[] | undefined;
        readonly people: ChannelTranscript["people"];
        readonly viewerId: string | undefined;
        readonly source: HappyMessagingMediaSource | undefined;
        /** The message it answers, as held when it was made, and how its links read. */
        readonly replied: HappyMessagingMessage | undefined;
        /** What its menu offers, and what the channel it was forwarded from is called. */
        readonly replyOffered: boolean;
        readonly forwardOffered: boolean;
        readonly originName: string | undefined;
        readonly references: MessageReferences | undefined;
        /** What it posted besides, each a row after it. */
        readonly embeds: readonly ConversationEntry[];
    }
>();

/**
 * One message's reactions as its row shows them: the reader first as "You",
 * then the others the channel knows, in the order they reacted.
 */
function reactionsOf(
    snapshot: ChannelTranscript,
    shown: readonly HappyReactionShown[] | undefined,
): readonly ConversationReaction[] {
    if (shown === undefined) return [];
    return shown.map((reaction) => {
        const named = reaction.reactors.flatMap((reactor) => {
            if (reactor.kind !== "user" || reactor.id === snapshot.viewerId) return [];
            const person = snapshot.people.get(reactor.id);
            return person === undefined ? [] : [person.name];
        });
        return {
            key: reaction.emoji,
            emoji: reaction.emoji,
            count: reaction.count,
            reacted: reaction.mine,
            reactorNames: reaction.mine ? [t().surfaces.messaging.you, ...named] : named,
        };
    });
}

/**
 * Project authoritative or optimistic messages without making any of them
 * agent turns. A divider names each day before its first message, in the
 * reader's own time zone as of `now`; `after` is the time of the message these
 * follow, whose day is already named.
 */
export function messagingConversationEntries(
    snapshot: ChannelTranscript,
    source?: HappyMessagingMediaSource,
    now: number = Date.now(),
    /** When the message before these was sent, when they continue a transcript. */
    after?: number,
): readonly ConversationEntry[] {
    const entries: ConversationEntry[] = [];
    let day = after === undefined ? undefined : dayStart(after);
    const dayDivide = (createdAt: number, sequence: string) => {
        const start = dayStart(createdAt);
        if (start === day) return;
        day = start;
        entries.push({
            kind: "notice",
            id: `day-${String(start)}`,
            sequence,
            text: dayLabel(start, now),
            variant: "divider",
            level: "info",
        });
    };
    const author = (id: string) => {
        const person = snapshot.people.get(id);
        return {
            id,
            userId: id,
            username: id,
            kind: "human" as const,
            displayName: person?.name ?? t().surfaces.messaging.someone,
            ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}),
        };
    };
    let divided = false;
    const admin = snapshot.membership?.role === "admin";
    /* The messages held, by ID, for the quotes of what a message answers. */
    const byId = new Map(
        (snapshot.held ?? snapshot.messages).map((message) => [message.id, message]),
    );
    const repliedOf = (replyToId: HappyMessagingMessage["replyToId"]) =>
        replyToId === null
            ? undefined
            : (byId.get(replyToId) ?? snapshot.referenced?.get(replyToId));
    const replyOffered = snapshot.replyOffered === true;
    const forwardOffered = snapshot.forwardOffered === true;
    const calls = snapshot.calls;
    const callPersonOf = (userId: string): ConversationCallPerson => {
        const person = snapshot.people.get(userId);
        return {
            userId,
            name: person?.name ?? t().surfaces.messaging.someone,
            ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}),
        };
    };
    for (const message of snapshot.messages) {
        const deleted = message.status === "deleted";
        const callId = message.call?.callId;
        const callState = callId === undefined ? undefined : calls?.calls.get(callId);
        // A call deleted with its message leaves nothing behind.
        if (message.call !== null && (deleted || callState?.status === "deleted")) continue;
        if (message.service !== null) {
            // A removed service message leaves nothing behind: nobody wrote it.
            if (deleted) continue;
            dayDivide(message.createdAt, String(message.seq));
            const line = serviceLine(message.service, snapshot.people);
            entries.push({
                kind: "serviceMessage",
                id: message.id,
                sequence: String(message.seq),
                occurredAt: message.createdAt,
                ...(line ?? { text: message.text }),
                ...(admin ? { actions: SERVICE_ADMIN_ACTIONS } : {}),
            });
            continue;
        }
        // An agent's message is the agent's, even the reader's own agent's.
        const own = message.agent === null && message.authorUserId === snapshot.viewerId;
        dayDivide(message.createdAt, String(message.seq));
        if (
            !divided &&
            snapshot.unreadFromSeq !== undefined &&
            message.seq >= snapshot.unreadFromSeq &&
            !deleted &&
            !own
        ) {
            entries.push({
                kind: "unreadDivider",
                id: "unread-divider",
                sequence: String(message.seq),
            });
            divided = true;
        }
        if (message.call !== null) {
            const callId = message.call.callId;
            const recording = calls?.recordings.get(callId);
            const actions = own || admin ? CALL_DELETE_ACTIONS : CALL_ACTIONS;
            const held = callProjected.get(message);
            if (
                held !== undefined &&
                held.state === callState &&
                held.recording === recording &&
                held.people === snapshot.people &&
                held.actions === actions &&
                held.held === (calls !== undefined)
            ) {
                entries.push(held.entry);
                continue;
            }
            const entry: ConversationCallEntry = {
                kind: "call",
                id: message.id,
                callId,
                sequence: String(message.seq),
                occurredAt: message.createdAt,
                startedBy: callPersonOf(message.authorUserId),
                actions,
                call:
                    callState?.status === "loaded"
                        ? callOf(callState.call, recording, callPersonOf)
                        : calls === undefined || callState?.status === "missing"
                          ? { status: "unavailable" }
                          : { status: "loading" },
            };
            callProjected.set(message, {
                entry,
                state: callState,
                recording,
                people: snapshot.people,
                actions,
                held: calls !== undefined,
            });
            entries.push(entry);
            continue;
        }
        // A message, its reactions, and the people and media it names unchanged
        // keep the entry they made, so a change to one row leaves every other.
        const shown = deleted ? undefined : snapshot.reactions?.get(message.id);
        const replied = repliedOf(message.replyToId);
        const origin = message.forwardedFrom?.origin;
        const originName = origin ? snapshot.channelNames?.get(origin.channelId) : undefined;
        const held = projected.get(message);
        if (
            held !== undefined &&
            held.reactions === shown &&
            held.people === snapshot.people &&
            held.viewerId === snapshot.viewerId &&
            held.source === source &&
            held.replied === replied &&
            held.replyOffered === replyOffered &&
            held.forwardOffered === forwardOffered &&
            held.originName === originName &&
            held.references === snapshot.references
        ) {
            entries.push(held.entry, ...held.embeds);
            continue;
        }
        const agent = message.agent;
        const replyTo = deleted
            ? undefined
            : replyToOf(message.replyToId, replied, snapshot, source);
        const entry: ConversationEntry = {
            kind: "message",
            source: "server",
            delivery: "sent",
            ...(deleted
                ? {}
                : {
                      actions: [
                          ...(replyOffered ? (["reply"] as const) : []),
                          ...(forwardOffered ? (["forward"] as const) : []),
                          ...(agent !== null
                              ? agent.ownerUserId === snapshot.viewerId
                                  ? OWN_AGENT_ACTIONS
                                  : MESSAGE_ACTIONS
                              : own
                                ? message.forwardedFrom === null &&
                                  messageStickerOf(message) === undefined
                                    ? OWN_ACTIONS
                                    : OWN_FIXED_ACTIONS
                                : MESSAGE_ACTIONS),
                      ],
                  }),
            // Whose agent it is, under its name: every member's is "Happy".
            ...(agent === null
                ? {}
                : {
                      contextNote: `for ${snapshot.people.get(agent.ownerUserId)?.name ?? "someone"}`,
                  }),
            ...(replyTo === undefined ? {} : { replyTo }),
            ...(message.forwardedFrom === null
                ? {}
                : { forwardedFrom: forwardedFromOf(message.forwardedFrom, originName, snapshot) }),
            message: {
                id: message.id,
                chatId: snapshot.channelId,
                sequence: String(message.seq),
                changePts: message.version,
                createdAt: new Date(message.createdAt).toISOString(),
                sender: agent === null ? author(message.authorUserId) : agentAuthorOf(agent),
                text: deleted ? "" : message.text,
                bodyFormat: "markdown",
                mentionUserIds: message.mentions,
                // Everyone but its author is mentioned, so the reader unless they wrote it.
                ...(message.mentionsChannel && !deleted
                    ? { channelMention: { reader: message.authorUserId !== snapshot.viewerId } }
                    : {}),
                reactions: reactionsOf(snapshot, shown),
                attachments: deleted
                    ? []
                    : message.attachments.map((file, index) => attachmentOf(file, index, source)),
                ...(message.viaAgent ? { viaAgent: true as const } : {}),
                ...(deleted
                    ? { deleted: true }
                    : message.editedAt !== null
                      ? { edited: true }
                      : {}),
            },
        };
        const embeds = happyMessagingEmbedEntries(message.embeds, (digest) => source?.(digest), {
            messageId: message.id,
            sequence: String(message.seq),
            occurredAt: message.createdAt,
            own,
            ...(message.agent === null ? {} : { agent: true as const }),
        });
        projected.set(message, {
            entry,
            reactions: shown,
            people: snapshot.people,
            viewerId: snapshot.viewerId,
            source,
            replied,
            replyOffered,
            forwardOffered,
            originName,
            references: snapshot.references,
            embeds,
        });
        entries.push(entry, ...embeds);
    }
    const viewer = snapshot.viewerId === undefined ? undefined : author(snapshot.viewerId);
    for (const message of snapshot.sending) {
        dayDivide(message.createdAt, message.id);
        const { forwarding } = message;
        const files = forwarding
            ? (messageForwardingFiles(forwarding.source, snapshot.sourceOf) ?? source)
            : source;
        const originId = forwarding?.from.origin?.channelId;
        const replyTo = replyToOf(
            message.replyToId,
            repliedOf(message.replyToId),
            snapshot,
            source,
        );
        entries.push({
            kind: "message",
            source: "local",
            delivery: "sending",
            ...(replyTo === undefined ? {} : { replyTo }),
            ...(forwarding
                ? {
                      forwardedFrom: forwardedFromOf(
                          forwarding.from,
                          originId ? snapshot.channelNames?.get(originId) : undefined,
                          snapshot,
                      ),
                  }
                : {}),
            message: {
                id: message.id,
                chatId: snapshot.channelId,
                sequence: message.id,
                changePts: message.id,
                createdAt: new Date(message.createdAt).toISOString(),
                ...(viewer ? { sender: viewer } : {}),
                text: message.text,
                bodyFormat: "markdown",
                mentionUserIds: message.mentions,
                ...(message.mentionsChannel ? { channelMention: { reader: false } } : {}),
                reactions: [],
                attachments: message.sticker
                    ? [stickerSendingAttachment(message.sticker)]
                    : message.attachments.map((file, index) => attachmentOf(file, index, files)),
            },
        });
        // What it shows is there from the start, under the IDs it keeps once sent.
        if (forwarding)
            entries.push(
                ...happyMessagingEmbedEntries(
                    forwarding.message.embeds,
                    (digest) => files?.(digest),
                    {
                        messageId: message.id,
                        sequence: message.id,
                        occurredAt: message.createdAt,
                        own: true,
                    },
                ),
            );
    }
    return entries;
}
