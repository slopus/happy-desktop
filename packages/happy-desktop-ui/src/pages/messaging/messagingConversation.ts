import {
    happyMessagingAuthorName,
    HAPPY_MESSAGING_AGENT_NAME,
    happyReferencePlaceholder,
    type ConversationAttachment,
    type ConversationAuthor,
    type ConversationGenUiImage,
    type ConversationMessageReplyTo,
    type ConversationCallEntry,
    type ConversationCallOutcome,
    type ConversationCallPerson,
    type ConversationCallRecording,
    type ConversationEntry,
    type HappyCall,
    type HappyCallId,
    type HappyCallRecordingState,
    type ConversationMessageAction,
    type ConversationReaction,
    type HappyMessagingAgent,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingEmbed,
    type HappyMessagingFile,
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
/* An agent's message is not edited by hand; the reader's own agent's opens its conversation. */
const OWN_AGENT_ACTIONS = [
    "markUnread",
    "agentOpen",
] as const satisfies readonly ConversationMessageAction[];
/* Nobody writes a service message, so nobody edits one; a channel's admins may remove it. */
const SERVICE_ADMIN_ACTIONS = ["delete"] as const satisfies readonly ConversationMessageAction[];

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
        ...(file.kind === "video"
            ? { inlinePlayback: true, durationMs: file.video.durationMs }
            : {}),
    };
}

type ChannelTranscript = Pick<
    HappyMessagingChannelSnapshot,
    "channelId" | "messages" | "sending" | "viewerId" | "people" | "unreadFromSeq"
> &
    Partial<Pick<HappyMessagingChannelSnapshot, "membership" | "reactions">> & {
        /**
         * The channel's calls, the oldest first, each set among the messages
         * by when it started. Those before the oldest message held wait until
         * its history is read, unless `callsAll` says it is all there.
         */
        readonly calls?: readonly ConversationCallEntry[];
        readonly callsAll?: boolean;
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

/** How long the words of a message that is answered may run on its line before it is cut. */
const REPLY_EXCERPT_LIMIT = 160;

/** The line over a message that answers another: who wrote it and how it begins. */
function replyToOf(
    replyToId: HappyMessagingMessage["replyToId"],
    replied: HappyMessagingMessage | undefined,
    snapshot: ChannelTranscript,
): ConversationMessageReplyTo | undefined {
    if (replyToId === null) return undefined;
    if (replied === undefined)
        // Older than the history held: it is still there to be taken to.
        return {
            messageId: replyToId,
            authorName: t().surfaces.channelReplies.earlierMessage,
            excerpt: "",
        };
    const words =
        replied.status === "deleted"
            ? t().surfaces.channelReplies.deletedMessage
            : messageReferencesPlainText(replied.text, snapshot.references)
                  .replace(/\s+/gu, " ")
                  .trim()
                  .slice(0, REPLY_EXCERPT_LIMIT);
    return {
        messageId: replied.id,
        authorName: happyMessagingAuthorName(replied, snapshot.people),
        excerpt:
            words ||
            (replied.attachments.length > 0
                ? t().surfaces.channelReplies.attachment
                : replied.embeds.length > 0
                  ? t().surfaces.channelReplies.card
                  : ""),
    };
}

/**
 * What an agent's message shows after its words: each artifact, Space, and
 * card it posted as a row of its own, drawn as the agent's conversation draws
 * what a call made, alone and without the call's line. A card's pictures are
 * the channel's files; its actions and forms do nothing here.
 */
function embedEntries(
    message: HappyMessagingMessage,
    source: HappyMessagingMediaSource | undefined,
): readonly ConversationEntry[] {
    return message.embeds.map(
        (embed, index): ConversationEntry => ({
            kind: "agentActivity",
            id: `${message.id}:embed:${String(index)}`,
            sequence: String(message.seq),
            occurredAt: message.createdAt,
            shownAlone: true,
            activity: {
                kind: "tool",
                tool: {
                    toolCallId: `${message.id}:embed:${String(index)}`,
                    toolName: "channel_reply",
                    arguments: null,
                    status: "success",
                    failed: false,
                    presentation: embedPresentation(embed, source),
                },
            },
        }),
    );
}

function embedPresentation(
    embed: HappyMessagingEmbed,
    source: HappyMessagingMediaSource | undefined,
) {
    switch (embed.type) {
        case "artifact":
            return {
                type: "artifact" as const,
                artifactId: embed.artifactId,
                version: embed.version ?? 0,
                artifactType: embed.artifactType,
                title: embed.title,
                shows: embed.version === null ? ("latest" as const) : ("version" as const),
            };
        case "space":
            return {
                type: "space" as const,
                space: {
                    spaceId: embed.spaceId,
                    preview: false as const,
                    title: embed.title,
                    version: null,
                },
            };
        case "genui":
            return {
                type: "gen_ui" as const,
                document: embed.document,
                images: embed.media.flatMap((media): ConversationGenUiImage[] => {
                    const url = source?.(media.digest);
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
function callOutcomeOf(call: HappyCall): ConversationCallOutcome | null {
    if (call.status !== "ended") return null;
    if (call.endReason === "declined") return "declined";
    // A channel's call is answered as it starts; a direct message's only once someone picks up.
    if (call.endReason === "missed" || call.endReason === "timeout" || call.answeredAt === null)
        return "missed";
    if (call.endedAt !== null && call.endedAt - call.startedAt < CALL_CONNECT_MS)
        return "notConnected";
    return "connected";
}

/**
 * A channel's calls as transcript rows, the oldest first, with the people in
 * each by their live names.
 */
export function messagingCallEntries(
    calls: readonly HappyCall[],
    recordings: ReadonlyMap<HappyCallId, HappyCallRecordingState>,
    people: HappyMessagingChannelSnapshot["people"],
): readonly ConversationCallEntry[] {
    const personOf = (userId: string): ConversationCallPerson => {
        const person = people.get(userId);
        return {
            userId,
            name: person?.name ?? t().surfaces.messaging.someone,
            ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}),
        };
    };
    return [...calls]
        .sort((left, right) => left.startedAt - right.startedAt)
        .map((call) => {
            const seen = new Set<string>();
            return {
                kind: "call",
                id: call.id,
                sequence: call.id,
                occurredAt: call.startedAt,
                status: call.status,
                outcome: callOutcomeOf(call),
                durationMs:
                    call.endedAt === null ? null : Math.max(0, call.endedAt - call.startedAt),
                startedBy: personOf(call.startedBy),
                people: call.participants.flatMap((participant) => {
                    if (seen.has(participant.userId)) return [];
                    seen.add(participant.userId);
                    return [personOf(participant.userId)];
                }),
                recording: call.recording
                    ? callRecordingOf(recordings.get(call.id))
                    : { status: "none" },
            };
        });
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
    /* The messages held, by ID, for the lines naming what a message answers. */
    const byId = new Map(snapshot.messages.map((message) => [message.id, message]));
    const calls = snapshot.calls ?? [];
    let callAt = 0;
    const first = snapshot.messages[0];
    // Calls older than the history held wait for it, so none lands out of order.
    if (first !== undefined && snapshot.callsAll !== true)
        while (calls[callAt] !== undefined && calls[callAt]!.occurredAt < first.createdAt) callAt++;
    let lastSequence = "0";
    /** Sets every call that started before `until` in its place. */
    const callsUpTo = (until: number) => {
        for (; calls[callAt] !== undefined && calls[callAt]!.occurredAt <= until; callAt++) {
            const call = calls[callAt]!;
            dayDivide(call.occurredAt, lastSequence);
            entries.push({ ...call, sequence: lastSequence });
        }
    };
    for (const message of snapshot.messages) {
        callsUpTo(message.createdAt);
        lastSequence = String(message.seq);
        const deleted = message.status === "deleted";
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
        // A message, its reactions, and the people and media it names unchanged
        // keep the entry they made, so a change to one row leaves every other.
        const shown = deleted ? undefined : snapshot.reactions?.get(message.id);
        const replied = message.replyToId === null ? undefined : byId.get(message.replyToId);
        const held = projected.get(message);
        if (
            held !== undefined &&
            held.reactions === shown &&
            held.people === snapshot.people &&
            held.viewerId === snapshot.viewerId &&
            held.source === source &&
            held.replied === replied &&
            held.references === snapshot.references
        ) {
            entries.push(held.entry, ...held.embeds);
            continue;
        }
        const agent = message.agent;
        const replyTo = deleted ? undefined : replyToOf(message.replyToId, replied, snapshot);
        const entry: ConversationEntry = {
            kind: "message",
            source: "server",
            delivery: "sent",
            ...(deleted
                ? {}
                : {
                      actions:
                          agent !== null
                              ? agent.ownerUserId === snapshot.viewerId
                                  ? OWN_AGENT_ACTIONS
                                  : MESSAGE_ACTIONS
                              : own
                                ? OWN_ACTIONS
                                : MESSAGE_ACTIONS,
                  }),
            // Whose agent it is, under its name: every member's is "Happy".
            ...(agent === null
                ? {}
                : {
                      contextNote: `for ${snapshot.people.get(agent.ownerUserId)?.name ?? "someone"}`,
                  }),
            ...(replyTo === undefined ? {} : { replyTo }),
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
                ...(deleted
                    ? { deleted: true }
                    : message.editedAt !== null
                      ? { edited: true }
                      : {}),
            },
        };
        const embeds = embedEntries(message, source);
        projected.set(message, {
            entry,
            reactions: shown,
            people: snapshot.people,
            viewerId: snapshot.viewerId,
            source,
            replied,
            references: snapshot.references,
            embeds,
        });
        entries.push(entry, ...embeds);
    }
    callsUpTo(Number.POSITIVE_INFINITY);
    const viewer = snapshot.viewerId === undefined ? undefined : author(snapshot.viewerId);
    for (const message of snapshot.sending) {
        dayDivide(message.createdAt, message.id);
        entries.push({
            kind: "message",
            source: "local",
            delivery: "sending",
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
                attachments: message.attachments.map((file, index) =>
                    attachmentOf(file, index, source),
                ),
            },
        });
    }
    return entries;
}
