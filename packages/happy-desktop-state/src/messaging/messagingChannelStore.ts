import { requestRetriable } from "../utils/requestRetriable.js";
import { parseHappyLinks } from "happy-desktop-client";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { HappyAgentTeamRoster } from "../happyAgentConnection/types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentScrollPosition } from "../happyAgent/happyAgentTypes.js";
import {
    happyAgentMentionPlaces,
    type HappyAgentMentionSources,
} from "../happyAgent/happyAgentMentionPlaces.js";
import {
    composerMentionTokenOf,
    type ComposerMention,
    type ComposerMentionTrigger,
} from "../modules/composer/composerState.js";
import { happyAgentVersionNewer } from "../utils/versionNewer.js";
import { UserError } from "../types.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import {
    happyMessageReactionsKeeperCreate,
    happyReactionsChangeRead,
    type HappyMessageReactions,
    type HappyReactionShown,
} from "../reactions/messageReactions.js";
import {
    conversationArrivalsCreate,
    type ConversationArrival,
} from "../conversation/conversationArrivals.js";
import {
    messagingChannelRead,
    messagingJoinedRead,
    messagingMembersRead,
    messagingMembershipRead,
    messagingMessageRead,
    messagingPageRead,
    messagingReadStateRead,
    messagingReferencedRead,
    messagingListOf,
    messagingRecordOf,
    type MessagingPage,
} from "./messagingRead.js";
import { messagingTextClean, HAPPY_MESSAGING_MESSAGE_TEXT_LIMIT } from "./messagingText.js";
import {
    messagingUpload,
    messagingUploadPosterSend,
    messagingUploadRetryable,
    type MessagingUploadJob,
} from "./messagingUpload.js";
import { stickerRefusalMessage, stickerRefusalOf } from "../stickers/stickerRead.js";
import type { HappyAgentSticker } from "../stickers/stickerTypes.js";
import {
    HAPPY_MESSAGING_ATTACHMENTS_LIMIT,
    type HappyMessagingDraftAttachment,
    type HappyMessagingFile,
    type HappyMessagingForwarding,
    type HappyMessagingFileDigest,
} from "./messagingTypes.js";
import {
    HAPPY_MESSAGING_EVENT_TYPES,
    happyMessagingChannelPath,
    happyMessagingMissing,
    happyMessagingRefusal,
    type HappyMessagingStoreWriter,
} from "./messagingStore.js";
import {
    happyMessagingChannelNameFinish,
    HAPPY_MESSAGING_AGENT_MENTION,
    HAPPY_MESSAGING_CHANNEL_MENTION,
    happyMessagingChannelMentions,
    HAPPY_MESSAGING_AGENT_NAME,
    HAPPY_MESSAGING_MENTIONS_LIMIT,
    type HappyMessagingAgentWorking,
    type HappyMessagingChannel,
    type HappyMessagingChannelId,
    type HappyMessagingMember,
    type HappyMessagingMembership,
    type HappyMessagingMessage,
    type HappyMessagingMessageId,
    type HappyMessagingPerson,
    type HappyMessagingReadState,
    type HappyMessagingVisibility,
} from "./messagingTypes.js";
import { t } from "happy-desktop-i18n";
import {
    happyMessagingForwardRefusal,
    happyMessagingForwardRequest,
    type HappyMessagingForwardRefusal,
} from "./messagingForward.js";

/** How many messages one page of history holds when the reader scrolls back. */
const PAGE_LIMIT = 50;
/** The largest page, used to catch up after a gap or a reconnect. */
const PAGE_LIMIT_MAX = 200;
/** How often one change is sent again after the message moved on under it. */
const CONFLICT_RETRIES = 3;
/**
 * The candidate that summons the reader's own @happy agent, offered first: it
 * writes the words `@happy`, and names nobody in `mentions`.
 */
export const HAPPY_MESSAGING_AGENT_CANDIDATE: ComposerMention = {
    id: "happy-messaging-agent",
    label: HAPPY_MESSAGING_AGENT_NAME,
    get detail() {
        return t().desktop.messagingAgent.yourAgent;
    },
    subject: { kind: "agent", owner: "channel" },
    insertion: HAPPY_MESSAGING_AGENT_MENTION,
};
/**
 * The candidate that mentions everyone in a channel: it writes `@channel`,
 * and a message posted with those words still in it is sent with
 * `mentionsChannel`. Only a channel offers it, on a server that says
 * `capabilities.channelMentions`, and never while editing, since an edit
 * keeps the mention its message was posted with.
 */
export const HAPPY_MESSAGING_CHANNEL_CANDIDATE: ComposerMention = {
    id: "happy-messaging-channel",
    label: HAPPY_MESSAGING_CHANNEL_MENTION.slice(1),
    get detail() {
        return t().desktop.messagingAgent.everyoneInChannel;
    },
    subject: { kind: "everyone" },
    insertion: HAPPY_MESSAGING_CHANNEL_MENTION,
};

const NO_MESSAGES: readonly HappyMessagingMessage[] = [];
const NO_OUTGOING: readonly HappyMessagingOutgoingMessage[] = [];
const NO_MEMBERS: readonly HappyMessagingMember[] = [];
const NO_MENTIONS: readonly ComposerMention[] = [];
const NO_PEOPLE: ReadonlyMap<string, HappyMessagingPerson> = new Map();
const NO_REFERENCED: ReadonlyMap<HappyMessagingMessageId, HappyMessagingMessage> = new Map();
const NO_REACTIONS: ReadonlyMap<HappyMessagingMessageId, readonly HappyReactionShown[]> = new Map();

/** A message posted here that the server has not taken yet. */
export interface HappyMessagingOutgoingMessage {
    readonly id: HappyMessagingMessageId;
    readonly text: string;
    readonly mentions: readonly string[];
    /** It mentions everyone in the channel, as `HappyMessagingMessage.mentionsChannel`. */
    readonly mentionsChannel: boolean;
    readonly attachments: readonly HappyMessagingFile[];
    /** The message it answers, as `HappyMessagingMessage.replyToId`. */
    readonly replyToId: HappyMessagingMessageId | null;
    /** What it forwards, whose files are read from the chat it stands in. */
    readonly forwarding?: HappyMessagingForwarding;
    /** The sticker it is, drawn from the picker's own picture until the server's arrives. */
    readonly sticker?: HappyAgentSticker;
    readonly createdAt: number;
}

/** The message being edited, and its text so far. */
export interface HappyMessagingMessageEditing {
    readonly messageId: HappyMessagingMessageId;
    readonly text: string;
}

/** Which part of a channel's settings is open. */
export type HappyMessagingSettingsView = "about" | "members" | "add";

/** A channel's settings while open: the part shown, and how its last change went. */
export interface HappyMessagingSettings {
    readonly view: HappyMessagingSettingsView;
    /** A change this window asked for and the server has not answered. */
    readonly saving: boolean;
    readonly error?: UserError;
}

export interface HappyMessagingChannelSnapshot {
    readonly channelId: HappyMessagingChannelId;
    /**
     * `loading` until the channel and its newest messages have been read once,
     * and `missing` when the reader can't see it: gone, archived, or private
     * to people they are not among.
     */
    readonly status: "loading" | "ready" | "missing";
    readonly channel?: HappyMessagingChannel;
    /** The reader's place in it; `null` for a public channel they have not joined. */
    readonly membership: HappyMessagingMembership | null;
    readonly read: HappyMessagingReadState | null;
    /** Who is in it, once read. */
    readonly members: readonly HappyMessagingMember[];
    /** Everyone on the server who signs in, by user ID, the reader included. */
    readonly people: ReadonlyMap<string, HappyMessagingPerson>;
    readonly viewerId?: string;
    /**
     * The messages held, oldest first, with this window's own edits and
     * deletions applied as they are made. Deleted ones keep their place.
     */
    readonly messages: readonly HappyMessagingMessage[];
    /**
     * Messages that held ones answer and that are not themselves held, by ID:
     * only for the quotes over their replies, never part of the history.
     */
    readonly referenced?: ReadonlyMap<HappyMessagingMessageId, HappyMessagingMessage>;
    /** Messages posted here and still on their way, in posting order. */
    readonly sending: readonly HappyMessagingOutgoingMessage[];
    /**
     * When each message that came in while the channel was followed, or was
     * posted here, arrived, by message ID (`ConversationArrivals`); history
     * is not in it.
     */
    readonly arrivals: ReadonlyMap<HappyMessagingMessageId, ConversationArrival>;
    /** Whether there is history before the oldest message held. */
    readonly older: "none" | "more" | "loading";
    /**
     * The first message that was unread when the reader came in, where "New
     * messages" stands for this visit; or the one they marked unread from.
     */
    readonly unreadFromSeq?: number;
    /** What is typed for a new message: Markdown, with mentions as `happy://users/…` links. */
    readonly draft: string;
    readonly draftAttachments: readonly HappyMessagingDraftAttachment[];
    /**
     * The message the draft answers, kept with it: always one of `messages`
     * or `referenced`, and let go of once that message is deleted.
     */
    readonly replyingToId?: HappyMessagingMessageId;
    /**
     * The message sent on here after the draft, which goes before it as a
     * message of its own; kept with the draft, and never beside `replyingToId`.
     */
    readonly forwarding?: HappyMessagingForwarding;
    /** The message being edited, whose text the composer holds instead of the draft. */
    readonly editing?: HappyMessagingMessageEditing;
    /** The `@` or `#` token being typed, while there is one. */
    readonly mentionQuery?: string;
    /** What opened `mentionQuery`; present exactly while it is. */
    readonly mentionTrigger?: ComposerMentionTrigger;
    /**
     * What that token names: for `@`, the channel's people, then the
     * reader's Surfaces and chats; for `#`, the reader's channels.
     */
    readonly mentionCandidates: readonly ComposerMention[];
    readonly settings?: HappyMessagingSettings;
    /** The last change the server refused, until another change is made. */
    readonly failure?: UserError;
    /** The last read failed; what was held stays visible and the read is retried. */
    readonly error?: UserError;
    /**
     * The message the reader was last taken to (`messageReveal`): its count
     * keys the transcript, which is laid out at it again, and it is marked
     * for a moment while `marked`.
     */
    readonly reveal?: {
        readonly key: number;
        readonly messageId: HappyMessagingMessageId;
        /** Where the transcript is laid out, at the message; until the channel is left. */
        readonly position: HappyAgentScrollPosition;
        readonly marked: boolean;
    };
    /** The reactions of the held messages that have any, with the reader's own not yet answered. */
    readonly reactions?: ReadonlyMap<HappyMessagingMessageId, readonly HappyReactionShown[]>;
    /**
     * The reader's own @happy agent here, whose conversation they may open:
     * `null` until they first summon it, and absent until the server says.
     */
    readonly ownAgentId?: string | null;
}

/**
 * One channel or direct message, kept live while something shows it.
 *
 * The constructor opens nothing. The first subscriber follows the
 * `messaging.*` events for this channel and reads it, its people, and its
 * newest page; older pages are read as the reader scrolls back. Events are
 * hints: a new message reads forward from the newest held, a changed one is
 * read again by its number, and anything about the channel reads it again.
 *
 * Posting, editing, and deleting apply at once and are sent one at a time in
 * the order they were made, each under one mutation ID for all its attempts.
 * A post carries an ID chosen here, so a post sent again is the same post.
 */
export interface HappyMessagingChannelStore {
    get(): HappyMessagingChannelSnapshot;
    subscribe(listener: () => void): () => void;
    scrollPosition(): HappyAgentScrollPosition | undefined;
    scrollPositionUpdate(position: HappyAgentScrollPosition): void;
    draftUpdate(text: string): void;
    attachmentAdd(files: readonly File[]): void;
    attachmentRemove(id: string): void;
    attachmentRetry(id: string): void;
    attachmentDownload(file: HappyMessagingFile): Promise<void>;
    mentionSelect(userId: string): void;
    /** The reader picked `@channel` for the draft, in a channel. */
    channelMentionSelect(): void;
    /** Makes the draft an answer to this message, ending an edit; needs `capabilities.channelReplies`. */
    messageReplyStart(messageId: HappyMessagingMessageId): void;
    messageReplyCancel(): void;
    /**
     * Attaches a message to the draft, to be forwarded here when it is sent,
     * in place of one attached before or an answer, ending an edit.
     */
    messageForwardStart(forwarding: HappyMessagingForwarding): void;
    messageForwardCancel(): void;
    /**
     * Posts the draft at the end of the channel, then the message attached to
     * be forwarded, and empties the composer.
     */
    draftSubmit(): void;
    /**
     * Queue a standalone post without reading or changing the channel draft.
     * Resolves once the server took it. One it refuses is let go of and the
     * promise says why: whoever wrote it still has the words.
     */
    messagePost(text: string, files: readonly File[]): Promise<void>;
    /** Posts a sticker at once, as the reply that is open, leaving the draft and its attachments alone. */
    stickerSend(sticker: HappyAgentSticker): void;
    /** Reads the page of history before the oldest message held, once. */
    olderLoad(): void;
    /**
     * Whether the reader has the newest message on screen. While they do,
     * everything held is read, unless they marked something unread during
     * this visit.
     */
    bottomVisibleUpdate(visible: boolean): void;
    messageEditStart(messageId: HappyMessagingMessageId): void;
    messageEditTextUpdate(text: string): void;
    /** Saves the edit when it changed the text, and ends it either way; one too long stays open. */
    messageEditCommit(): void;
    messageEditCancel(): void;
    messageDelete(messageId: HappyMessagingMessageId): void;
    /** Marks this message and everything after it unread. */
    messageUnreadMark(messageId: HappyMessagingMessageId): void;
    /** Joins a public channel the reader is looking at from outside. */
    channelJoin(): Promise<void>;
    settingsOpen(view: HappyMessagingSettingsView): void;
    settingsClose(): void;
    nameSave(name: string): Promise<void>;
    topicSave(topic: string): Promise<void>;
    visibilitySave(visibility: HappyMessagingVisibility): Promise<void>;
    /** Archives the channel for everyone; only its admins may. */
    archive(): Promise<void>;
    membersAdd(userIds: readonly string[]): Promise<void>;
    memberRemove(userId: string): Promise<void>;
    /** Puts away the last refusal. */
    failureDismiss(): void;
    /**
     * Takes the reader to one message, as a link to it does: reads the
     * messages around it when they are not held, then forward from them to
     * what is held, lays the transcript out at it and marks it. `missing`
     * when the reader can't see it, which `failure` says; `superseded` when
     * another took its place first.
     */
    messageReveal(messageId: HappyMessagingMessageId): Promise<"shown" | "missing" | "superseded">;
    /** Puts the reader's own reaction with this emoji on the message, or takes it off. */
    messageReactionSet(messageId: HappyMessagingMessageId, emoji: string, on: boolean): void;
    [Symbol.dispose](): void;
}

export interface HappyMessagingChannelStoreDeps {
    readonly channelId: HappyMessagingChannelId;
    readonly request: HappyCloudRequest;
    /** Where the server serves channel icons from. */
    readonly endpoint: string;
    readonly sync: HappyAgentSync;
    /** The people on the server, as the connection holds them, and which one the reader is. */
    readonly team: () => HappyAgentTeamRoster;
    /** The sidebar's list, told what this channel's reads and changes answered. */
    readonly list?: HappyMessagingStoreWriter;
    /** Told that a sticker the reader's picker still offers is gone. */
    readonly stickerGone?: () => void;
    readonly now?: () => number;
    readonly fileSave?: (data: Blob, name: string) => void;
    /** Told the link previews each read of messages carried, before its messages are shown. */
    readonly linkPreviewsRead?: (values: unknown) => void;
    /**
     * What an `@` token names, people and places alike, as every `@` picker
     * reads it; absent, it names only `@happy` and `@channel`.
     */
    readonly mentionSources?: HappyAgentMentionSources;
    /** The channels a `#` token names; absent, `#` names nothing. */
    readonly channelPlaces?: (query: string) => readonly ComposerMention[];
    /** Asks for every public channel to be read, for `channelPlaces`, when a `#` opens. */
    readonly channelsPublicRead?: () => void;
    /** Tells the listener the places and channels above may have changed. */
    readonly placesSubscribe?: (listener: () => void) => () => void;
}

/** One change this window asked for, held over the channel until the server answers. */
type MessageOp =
    | {
          readonly kind: "create";
          readonly messageId: HappyMessagingMessageId;
          readonly text: string;
          readonly mentions: readonly string[];
          readonly mentionsChannel: boolean;
          readonly attachments: readonly HappyMessagingFile[];
          readonly replyToId: HappyMessagingMessageId | null;
          /** The forward queued after it, which it is the comment on. */
          readonly commentOnId?: HappyMessagingMessageId;
          /** A sticker, posted by its id in place of words and files. */
          readonly sticker?: HappyAgentSticker;
          readonly at: number;
      }
    | {
          readonly kind: "forward";
          readonly messageId: HappyMessagingMessageId;
          readonly forwarding: HappyMessagingForwarding;
          readonly at: number;
      }
    | {
          readonly kind: "edit";
          readonly messageId: HappyMessagingMessageId;
          readonly text: string;
          readonly mentions: readonly string[];
          readonly at: number;
      }
    | {
          readonly kind: "delete";
          readonly messageId: HappyMessagingMessageId;
          readonly at: number;
      };

interface QueuedOp {
    op: MessageOp;
    /** One idempotency key for every attempt of this change. */
    readonly mutationId: string;
    /** It went, and the server has not said it did nothing: it may have taken it. */
    sent: boolean;
    conflicts: number;
    /** The server asked for a recording's poster once already. */
    postersSent?: true;
}

/** A message with one pending change applied. */
function opApply(message: HappyMessagingMessage, op: MessageOp): HappyMessagingMessage {
    if (message.status === "deleted") return message;
    switch (op.kind) {
        case "create":
        case "forward":
            return message;
        case "edit":
            return message.text === op.text
                ? message
                : { ...message, text: op.text, mentions: op.mentions, editedAt: op.at };
        case "delete":
            return { ...message, status: "deleted", text: "", attachments: [], deletedAt: op.at };
    }
}

/** A picture's or recording's own bytes as an address the draft can draw, where the browser makes one. */
function attachmentPreviewCreate(file: File): string | undefined {
    if (typeof URL.createObjectURL !== "function") return undefined;
    try {
        return URL.createObjectURL(file);
    } catch {
        return undefined;
    }
}

/** Lets go of the addresses drafts drew their pictures from. */
function attachmentPreviewsRelease(attachments: readonly HappyMessagingDraftAttachment[]): void {
    if (typeof URL.revokeObjectURL !== "function") return;
    for (const { previewUrl } of attachments)
        if (previewUrl !== undefined) URL.revokeObjectURL(previewUrl);
}

function waitFor(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const done = (): void => {
            clearTimeout(timer);
            signal.removeEventListener("abort", done);
            resolve();
        };
        const timer = setTimeout(done, milliseconds);
        signal.addEventListener("abort", done, { once: true });
    });
}

/** Whether two lists of agents at work say the same, so the channel keeps its identity. */
function agentsWorkingSame(
    left: readonly HappyMessagingAgentWorking[],
    right: readonly HappyMessagingAgentWorking[],
): boolean {
    return (
        left.length === right.length &&
        left.every((working, index) => {
            const other = right[index]!;
            return (
                working.agentId === other.agentId &&
                working.ownerUserId === other.ownerUserId &&
                working.since === other.since &&
                working.replyToId === other.replyToId
            );
        })
    );
}

/**
 * The people a draft names, by user ID: the `happy://users/…` links the
 * mention picker wrote, kept only while the chosen tag still exists. A link
 * typed or pasted into the draft cannot select a person on its own.
 */
function mentionsOf(
    text: string,
    selected: ReadonlySet<string>,
    members: ReadonlySet<string>,
): readonly string[] {
    if (selected.size === 0) return [];
    const named = new Set<string>();
    for (const segment of parseHappyLinks(text)) {
        if (segment.type !== "link") continue;
        const link = segment.link;
        if (link?.type !== "reference" || link.reference.kind !== "user") continue;
        if (selected.has(link.reference.id) && members.has(link.reference.id))
            named.add(link.reference.id);
    }
    return [...named].sort().slice(0, HAPPY_MESSAGING_MENTIONS_LIMIT);
}

/** The payload of a `messaging.*` event, as far as naming its channel and message goes. */
function eventChannelOf(payload: unknown): {
    readonly channelId?: string;
    readonly message?: HappyMessagingMessage;
} {
    const fields = messagingRecordOf(payload);
    const message = messagingMessageRead(fields?.message);
    if (message) return { channelId: message.channelId, message };
    const channel = messagingRecordOf(fields?.channel);
    if (typeof channel?.id === "string") return { channelId: channel.id };
    return typeof fields?.channelId === "string" ? { channelId: fields.channelId } : {};
}

export function happyMessagingChannelStoreCreate(
    deps: HappyMessagingChannelStoreDeps,
): HappyMessagingChannelStore {
    const now = deps.now ?? Date.now;
    const idCreate = cuid2Create(now);
    const channelId = deps.channelId;
    const path = happyMessagingChannelPath(channelId);
    const listeners = new Set<() => void>();
    /** The server's messages as last read or answered, by ID. */
    let authoritative = new Map<HappyMessagingMessageId, HappyMessagingMessage>();
    /** The same messages in channel order, kept with the map. */
    let ordered: readonly HappyMessagingMessage[] = NO_MESSAGES;
    /** Messages answered by held ones and not held themselves; no ID is in both. */
    let referenced = NO_REFERENCED;
    let snapshot: HappyMessagingChannelSnapshot = {
        channelId,
        status: "loading",
        membership: null,
        read: null,
        members: NO_MEMBERS,
        people: NO_PEOPLE,
        messages: NO_MESSAGES,
        sending: NO_OUTGOING,
        arrivals: new Map(),
        older: "none",
        draft: "",
        draftAttachments: [],
        mentionCandidates: NO_MENTIONS,
        reactions: NO_REACTIONS,
    };
    let rosterSeen: HappyAgentTeamRoster | undefined;
    let queue: QueuedOp[] = [];
    let queueRunning = false;
    let following: AbortController | undefined;
    /** Stops hearing that the places and channels a token names changed. */
    let placesRelease: (() => void) | undefined;
    /** Lets go of the lists an open `@` token holds read; set while one is open. */
    let mentionRelease: (() => void) | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let reads = new AbortController();
    /** The read that brings the held run up to the newest, while one is going. */
    let forward: Promise<void> | undefined;
    /** What to read once that one ends: what is new, or the whole held run again. */
    let forwardNext: "new" | "all" | undefined;
    let olderReading = false;
    /** The channel's own read, while one is going, and whether another was asked for. */
    let channelReading = false;
    let channelReadAgain = false;
    /** The newest message a read mark has been sent for this visit. */
    let readSent = 0;
    /** Counts the read marks sent; only the latest is retried and heard. */
    let readMark = 0;
    /** The reader marked something unread this visit, so reaching the bottom reads nothing. */
    let readHeld = false;
    /** The reader has the newest message on screen. */
    let bottomVisible = false;
    let scrollPosition: HappyAgentScrollPosition | undefined;
    const draftMentions = new Set<string>();
    /** The reader picked `@channel` for the draft; it holds while those words stay in it. */
    let draftMentionsChannel = false;
    const editMentions = new Set<string>();
    /**
     * This visit's own reads of the channel and of its messages have landed,
     * and where "New messages" stands has been decided from them.
     */
    let visitChannelRead = false;
    let visitPageRead = false;
    let unreadDecided = false;
    /**
     * Settles when this visit's first read of the channel has ended, however
     * it went. The visit's first messages wait for it, so the channel, the
     * reader's place in it, and "New messages" arrive in the one change that
     * shows those messages rather than moving them a moment later.
     */
    let visitChannelSettled: Promise<void> = Promise.resolve();
    let visitChannelSettle: () => void = () => undefined;
    let failed = false;
    let disposed = false;
    const life = new AbortController();
    /** Counts the reader being taken to a message; only the latest goes on. */
    let revealCount = 0;
    let revealMarkTimer: ReturnType<typeof setTimeout> | undefined;
    /** Told of every publish, for an action waiting on the channel's first read. */
    const published = new Set<() => void>();
    const uploads = new Map<string, { job: MessagingUploadJob; controller?: AbortController }>();
    /**
     * The local file of each recording uploaded here and not yet posted, so
     * its poster can be made again if the server says it holds none.
     */
    const videoJobs = new Map<HappyMessagingFileDigest, MessagingUploadJob>();

    const arrivalsFollowed = conversationArrivalsCreate();
    /**
     * Whether what is published now came live: false until this visit's first
     * messages are in, and while a read catches up after a gap. What came
     * while nobody followed is history to the visit.
     */
    let arrivalsLive = false;
    const publish = (next: Partial<HappyMessagingChannelSnapshot>): void => {
        snapshot = { ...snapshot, ...next };
        if (next.messages !== undefined || next.sending !== undefined) {
            const { messages, sending } = snapshot;
            const arrivals = arrivalsFollowed.follow(
                messages.length + sending.length,
                (index) =>
                    index < messages.length
                        ? { key: messages[index]!.id, mutation: messages[index]!.id, local: false }
                        : {
                              key: sending[index - messages.length]!.id,
                              mutation: sending[index - messages.length]!.id,
                              local: true,
                          },
                arrivalsLive,
            ) as ReadonlyMap<HappyMessagingMessageId, ConversationArrival>;
            if (arrivals !== snapshot.arrivals) snapshot = { ...snapshot, arrivals };
        }
        for (const listener of listeners) listener();
        for (const waiter of published) waiter();
    };

    const reactionsKeeper = happyMessageReactionsKeeperCreate({
        request: deps.request,
        path: (messageId) => `${path}/messages/${encodeURIComponent(messageId)}/reactions`,
        viewer: () =>
            snapshot.viewerId === undefined ? undefined : { kind: "user", id: snapshot.viewerId },
        idCreate,
        onChange: () => {
            if (!disposed) publish({ reactions: reactionsOf() });
        },
        onRefusal: (_messageId, failure) => {
            if (!disposed) publish({ failure });
        },
    });
    /** The held messages' reactions; the same map while none of them changed. */
    const reactionsOf = (): ReadonlyMap<HappyMessagingMessageId, readonly HappyReactionShown[]> => {
        const next = new Map<HappyMessagingMessageId, readonly HappyReactionShown[]>();
        let same = true;
        for (const message of ordered) {
            const shown = reactionsKeeper.shown(message.id);
            if (shown === undefined) continue;
            next.set(message.id, shown);
            if (snapshot.reactions?.get(message.id) !== shown) same = false;
        }
        if (same && snapshot.reactions !== undefined && next.size === snapshot.reactions.size)
            return snapshot.reactions;
        return next.size === 0 ? NO_REACTIONS : next;
    };

    const attachmentPath = (digest: HappyMessagingFileDigest) =>
        `${path}/files/${encodeURIComponent(digest)}`;

    /** What an attachment keeps through every change of its upload. */
    const attachmentBase = ({
        id,
        name,
        size,
        mime,
        previewUrl,
    }: HappyMessagingDraftAttachment) => ({
        id,
        name,
        size,
        mime,
        ...(previewUrl === undefined ? {} : { previewUrl }),
    });

    const attachmentPublish = (
        id: string,
        update: (entry: HappyMessagingDraftAttachment) => HappyMessagingDraftAttachment,
    ): void => {
        const entry = snapshot.draftAttachments.find((item) => item.id === id);
        if (!entry) return;
        publish({
            draftAttachments: snapshot.draftAttachments.map((item) =>
                item.id === id ? update(item) : item,
            ),
        });
    };

    const attachmentUpload = async (id: string): Promise<void> => {
        const entry = uploads.get(id);
        if (!entry || entry.controller || disposed) return;
        const controller = new AbortController();
        entry.controller = controller;
        const { signal } = controller;
        const job = entry.job;
        attachmentPublish(id, (current) => ({ ...attachmentBase(current), status: "preparing" }));
        try {
            for (let attempt = 0; ; attempt += 1) {
                try {
                    const file = await messagingUpload({
                        request: deps.request,
                        channelPath: path,
                        job,
                        signal,
                        compressing: (progress) => {
                            if (signal.aborted) return;
                            const current = snapshot.draftAttachments.find(
                                (item) => item.id === id,
                            );
                            if (current?.status === "compressing" && current.progress === progress)
                                return;
                            attachmentPublish(id, (current) => ({
                                ...attachmentBase(current),
                                status: "compressing",
                                progress,
                            }));
                        },
                        progress: (sent, total) => {
                            if (signal.aborted) return;
                            const current = snapshot.draftAttachments.find(
                                (item) => item.id === id,
                            );
                            if (
                                current?.status === "uploading" &&
                                current.sent === sent &&
                                current.total === total
                            )
                                return;
                            attachmentPublish(id, (current) => ({
                                ...attachmentBase(current),
                                status: "uploading",
                                sent,
                                total,
                            }));
                        },
                    });
                    if (signal.aborted) return;
                    attachmentPublish(id, (current) => ({
                        ...attachmentBase(current),
                        name: file.name,
                        size: file.size,
                        status: "ready",
                        file,
                    }));
                    uploads.delete(id);
                    if (file.kind === "video") videoJobs.set(file.digest, job);
                    return;
                } catch (error) {
                    if (signal.aborted) return;
                    if (attempt >= 2 || !messagingUploadRetryable(error)) throw error;
                    await waitFor(600 * 2 ** attempt, signal);
                }
            }
        } catch (error) {
            if (signal.aborted) return;
            attachmentPublish(id, (current) => ({
                ...attachmentBase(current),
                status: "failed",
                message: happyAgentUserError(error).message,
            }));
        } finally {
            delete entry.controller;
        }
    };

    const memberIds = (): ReadonlySet<string> =>
        new Set(snapshot.members.map((member) => member.userId));

    /**
     * What the token being typed names: for `@`, the channel's own members,
     * then the reader's Surfaces and chats; for `#`, the reader's channels.
     */
    const candidatesOf = (
        token: { readonly trigger: ComposerMentionTrigger; readonly query: string } | undefined,
    ): readonly ComposerMention[] => {
        if (token === undefined) return NO_MENTIONS;
        const { query } = token;
        const needle = query.toLowerCase();
        const next: ComposerMention[] = [];
        if (token.trigger === "#") {
            deps.channelsPublicRead?.();
            next.push(...(deps.channelPlaces?.(query) ?? NO_MENTIONS));
            const kept = referencesPreserve(snapshot.mentionCandidates, next);
            return kept.length === 0 ? NO_MENTIONS : kept;
        }
        if (HAPPY_MESSAGING_AGENT_CANDIDATE.label.toLowerCase().includes(needle))
            next.push(HAPPY_MESSAGING_AGENT_CANDIDATE);
        if (
            snapshot.editing === undefined &&
            snapshot.channel?.kind === "channel" &&
            happyAgentHealthCapability(deps.sync.health(), "channelMentions") &&
            HAPPY_MESSAGING_CHANNEL_CANDIDATE.label.includes(needle)
        )
            next.push(HAPPY_MESSAGING_CHANNEL_CANDIDATE);
        // The same list every `@` picker offers, this channel's members
        // first among its people. Only members are mentioned when it is sent
        // (`mentionsOf`); anyone else is a link to their profile, whom the
        // server would refuse to notify here.
        const sources = deps.mentionSources;
        if (sources)
            next.push(
                ...happyAgentMentionPlaces({
                    query,
                    lists: sources.get(),
                    present: memberIds(),
                }),
            );
        const kept = referencesPreserve(snapshot.mentionCandidates, next);
        return kept.length === 0 ? NO_MENTIONS : kept;
    };

    /** The composer's mention state for its current text. */
    const mentionState = (): Pick<
        HappyMessagingChannelSnapshot,
        "mentionQuery" | "mentionTrigger" | "mentionCandidates"
    > => {
        const token = composerMentionTokenOf(snapshot.editing?.text ?? snapshot.draft);
        return {
            ...(token === undefined
                ? {}
                : { mentionQuery: token.query, mentionTrigger: token.trigger }),
            mentionCandidates: candidatesOf(token),
        };
    };

    /** Publishes the composer after its text or the people it can name changed. */
    const composerPublish = (next: Partial<HappyMessagingChannelSnapshot>): void => {
        const { mentionQuery: _query, mentionTrigger: _trigger, ...rest } = snapshot;
        snapshot = { ...rest, ...next };
        publish(mentionState());
        mentionHold();
    };

    /**
     * Holds what an `@` names read and followed while a token is open here,
     * as the agent's composer does, and answers it again as those lists
     * change; lets go once the token closes or nobody watches the channel.
     */
    const mentionHold = (): void => {
        const open = following !== undefined && snapshot.mentionTrigger === "@";
        if (!open) {
            mentionRelease?.();
            mentionRelease = undefined;
            return;
        }
        mentionRelease ??= deps.mentionSources?.hold(() => {
            if (snapshot.mentionTrigger === "@") composerPublish({});
        });
    };

    const peopleRefresh = (): void => {
        const roster = deps.team();
        if (roster === rosterSeen) return;
        rosterSeen = roster;
        const people = new Map<string, HappyMessagingPerson>();
        for (const member of roster.members)
            people.set(member.id, {
                id: member.id,
                name: member.name,
                ...(member.imageUrl === undefined ? {} : { imageUrl: member.imageUrl }),
            });
        const { viewerId: _viewer, ...rest } = snapshot;
        snapshot = {
            ...rest,
            people: people.size === 0 ? NO_PEOPLE : people,
            ...(roster.viewerId === undefined ? {} : { viewerId: roster.viewerId }),
        };
    };

    const olderOf = (): HappyMessagingChannelSnapshot["older"] =>
        olderReading ? "loading" : (ordered[0]?.seq ?? 1) > 1 ? "more" : "none";

    /** Posts whoever asked for them waits on, by message. */
    const posts = new Map<
        HappyMessagingMessageId,
        { readonly taken: () => void; readonly refused: (error: UserError) => void }
    >();
    const deleteQueued = (messageId: HappyMessagingMessageId): boolean =>
        queue.some(({ op }) => op.kind === "delete" && op.messageId === messageId);

    const republish = (next: Partial<HappyMessagingChannelSnapshot> = {}): void => {
        snapshot = { ...snapshot, ...next };
        let messages = ordered;
        const sending: HappyMessagingOutgoingMessage[] = [];
        if (queue.length > 0) {
            const changed = new Map<HappyMessagingMessageId, HappyMessagingMessage>();
            for (const { op } of queue) {
                if (op.kind === "create") {
                    if (!authoritative.has(op.messageId) && !deleteQueued(op.messageId))
                        sending.push({
                            id: op.messageId,
                            text: op.text,
                            mentions: op.mentions,
                            mentionsChannel: op.mentionsChannel,
                            attachments: op.attachments,
                            replyToId: op.replyToId,
                            ...(op.sticker === undefined ? {} : { sticker: op.sticker }),
                            createdAt: op.at,
                        });
                    continue;
                }
                if (op.kind === "forward") {
                    const { message } = op.forwarding;
                    if (!authoritative.has(op.messageId))
                        sending.push({
                            id: op.messageId,
                            text: message.text,
                            mentions: [],
                            mentionsChannel: false,
                            attachments: message.attachments,
                            replyToId: null,
                            forwarding: op.forwarding,
                            createdAt: op.at,
                        });
                    continue;
                }
                const message = changed.get(op.messageId) ?? authoritative.get(op.messageId);
                if (message !== undefined) changed.set(op.messageId, opApply(message, op));
            }
            if (changed.size > 0)
                messages = ordered.map((message) => changed.get(message.id) ?? message);
        }
        // An answer to a message that was deleted since answers nothing.
        const replyingToId = snapshot.replyingToId;
        if (
            replyingToId !== undefined &&
            (
                messages.find((message) => message.id === replyingToId) ??
                referenced.get(replyingToId)
            )?.status !== "active"
        )
            replyEnd();
        // Nor is a message deleted here since still there to forward.
        const forwarded = snapshot.forwarding?.source;
        if (
            forwarded?.kind === "channel" &&
            forwarded.channelId === channelId &&
            messages.some(({ id, status }) => id === forwarded.messageId && status === "deleted")
        )
            forwardingEnd();
        // Unchanged lists keep their identity, and so does every unchanged
        // message, so nothing downstream redraws for a change that moved nothing.
        const same = <Item>(left: readonly Item[], right: readonly Item[]): boolean =>
            left.length === right.length && left.every((item, index) => item === right[index]);
        const sameOutgoing =
            sending.length === snapshot.sending.length &&
            sending.every(
                (entry, index) =>
                    entry.id === snapshot.sending[index]!.id &&
                    entry.text === snapshot.sending[index]!.text,
            );
        publish({
            messages: same(messages, snapshot.messages) ? snapshot.messages : messages,
            referenced,
            sending: sameOutgoing ? snapshot.sending : sending.length === 0 ? NO_OUTGOING : sending,
            older: olderOf(),
            reactions: reactionsOf(),
        });
        for (const [messageId, post] of posts) {
            if (queue.some(({ op }) => op.messageId === messageId)) continue;
            posts.delete(messageId);
            post.taken();
        }
    };

    /**
     * Takes messages the server gave, and the reactions it gave with them;
     * answers whether anything changed. A reaction does not change its
     * message's version, so they are taken on their own revisions.
     */
    const messagesAdopt = (
        messages: readonly HappyMessagingMessage[],
        held?: ReadonlyMap<HappyMessagingMessageId, HappyMessageReactions>,
        /** The messages they answer, as the server gave them beside these. */
        answered: readonly HappyMessagingMessage[] = [],
    ): boolean => {
        let reactionsChanged = false;
        for (const message of messages)
            if (message.channelId === channelId)
                reactionsChanged =
                    reactionsKeeper.adopt(message.id, held?.get(message.id)) || reactionsChanged;
        let next: Map<HappyMessagingMessageId, HappyMessagingMessage> | undefined;
        for (const message of messages) {
            if (message.channelId !== channelId) continue;
            if (message.agent !== null) ownAgentLearn(message.agent);
            const current = (next ?? authoritative).get(message.id);
            // A read answered late never takes back a change already shown.
            if (current !== undefined && !happyAgentVersionNewer(message.version, current.version))
                continue;
            next ??= new Map(authoritative);
            next.set(message.id, message);
        }
        if (next !== undefined) {
            authoritative = next;
            ordered = [...next.values()].sort((left, right) => left.seq - right.seq);
        }
        const referencedChanged = referencedAdopt(answered);
        return next !== undefined || reactionsChanged || referencedChanged;
    };

    /**
     * Takes messages the server gave only because others answer them. One
     * that is held is left to the history, and one the history took in leaves
     * the lookup; answers whether anything changed.
     */
    const referencedAdopt = (messages: readonly HappyMessagingMessage[]): boolean => {
        const next = new Map(
            [...referenced].filter(([messageId]) => !authoritative.has(messageId)),
        );
        let changed = next.size !== referenced.size;
        for (const message of messages) {
            if (message.channelId !== channelId || authoritative.has(message.id)) continue;
            if (next.get(message.id)?.version === message.version) continue;
            next.set(message.id, message);
            changed = true;
        }
        if (changed) referenced = next.size === 0 ? NO_REFERENCED : next;
        return changed;
    };

    const replyEnd = (): void => {
        const { replyingToId: _replying, ...rest } = snapshot;
        snapshot = rest;
    };

    const forwardingEnd = (): void => {
        const { forwarding: _forwarding, ...rest } = snapshot;
        snapshot = rest;
    };

    /** The last message of the unbroken run from the oldest held. */
    const runEnd = (): HappyMessagingMessage | undefined => {
        for (let index = 0; index + 1 < ordered.length; index += 1)
            if (ordered[index + 1]!.seq !== ordered[index]!.seq + 1) return ordered[index];
        return ordered.at(-1);
    };

    const readFailed = (signal: AbortSignal) => (error: unknown) => {
        if (signal.aborted) return;
        failed = true;
        publish({ error: happyAgentUserError(error) });
    };

    const readSucceeded = (): void => {
        failed = false;
        if (snapshot.error === undefined) return;
        const { error: _error, ...rest } = snapshot;
        snapshot = rest;
    };

    const missing = (): void => {
        for (const { controller } of uploads.values()) controller?.abort();
        uploads.clear();
        videoJobs.clear();
        authoritative = new Map();
        ordered = NO_MESSAGES;
        referenced = NO_REFERENCED;
        reactionsKeeper.retain(() => false);
        deps.list?.channelGone(channelId);
        republish({ status: "missing", draftAttachments: [] });
    };

    /* What a page carried besides its messages, handed on before they are published. */
    const pageCarried = (page: MessagingPage): MessagingPage => {
        deps.linkPreviewsRead?.(page.linkPreviews);
        return page;
    };
    /** One page, or `undefined` when the reader can't see the channel. */
    const pageRead = (
        signal: AbortSignal,
        options: {
            readonly beforeSeq?: number;
            readonly afterSeq?: number;
            readonly limit: number;
        },
    ): Promise<MessagingPage | undefined> =>
        happyAgentSyncRead(
            signal,
            async () => {
                const query = [
                    ...(options.beforeSeq === undefined
                        ? []
                        : [`beforeSeq=${String(options.beforeSeq)}`]),
                    ...(options.afterSeq === undefined
                        ? []
                        : [`afterSeq=${String(options.afterSeq)}`]),
                    `limit=${String(options.limit)}`,
                ].join("&");
                try {
                    return pageCarried(
                        messagingPageRead(await deps.request("GET", `${path}/messages?${query}`)),
                    );
                } catch (error) {
                    if (happyMessagingMissing(error)) return undefined;
                    throw error;
                }
            },
            readFailed(signal),
        );

    const readTake = (read: HappyMessagingReadState): void => {
        snapshot = { ...snapshot, read };
        deps.list?.readReceived(channelId, read);
    };

    /**
     * Marks everything held read while the reader has the newest message on
     * screen, once where "New messages" stands has been decided for this visit
     * and unless they marked something unread since.
     */
    const readCatchUp = (): void => {
        const read = snapshot.read;
        const newest = ordered.at(-1)?.seq;
        if (
            disposed ||
            following === undefined ||
            !bottomVisible ||
            !unreadDecided ||
            readHeld ||
            read === null ||
            snapshot.membership === null ||
            newest === undefined ||
            newest <= readSent ||
            (newest <= read.readSeq && !read.markedUnread)
        )
            return;
        readSent = newest;
        const { firstMentionId: _mention, ...readOnly } = read;
        readMarkSend(
            "read",
            { seq: newest },
            {
                ...(newest >= read.lastSeq ? readOnly : read),
                readSeq: Math.max(read.readSeq, newest),
                markedUnread: false,
                ...(newest >= read.lastSeq ? { unread: 0, mentions: 0 } : {}),
            },
        );
    };

    /**
     * Where "New messages" stands, decided once a visit, from how far the
     * reader had read when they came in: after both this visit's read of the
     * channel and of its messages have landed.
     */
    const unreadFromDecide = (): void => {
        if (unreadDecided || !visitChannelRead || !visitPageRead) return;
        unreadDecided = true;
        const read = snapshot.read;
        if (read !== null && read.readSeq < read.lastSeq)
            snapshot = { ...snapshot, unreadFromSeq: read.readSeq + 1 };
        readCatchUp();
    };

    /** Reads the channel, the reader's place in it, and how far they read. */
    /**
     * Takes the reader's own agent from a message it posted or its work here,
     * which name it as the server's answer does.
     */
    const ownAgentLearn = (agent: { readonly agentId: string; readonly ownerUserId: string }) => {
        if (agent.ownerUserId !== snapshot.viewerId || snapshot.ownAgentId === agent.agentId)
            return;
        snapshot = { ...snapshot, ownAgentId: agent.agentId };
    };

    /** Asks the server which agent here is the reader's own, once a visit. */
    const ownAgentRead = (): void => {
        const signal = reads.signal;
        void happyAgentSyncRead(
            signal,
            async () => {
                try {
                    return messagingRecordOf(await deps.request("GET", `${path}/agent`));
                } catch (error) {
                    // A server without channel agents has no such route, and a
                    // refusal says the same: there is none to open.
                    if (error instanceof HappyCloudRequestRefusal) return { agentId: null };
                    throw error;
                }
            },
            () => undefined,
        )
            .then((answer) => {
                if (signal.aborted || disposed || answer === undefined) return;
                const agentId =
                    typeof answer.agentId === "string" && answer.agentId !== ""
                        ? answer.agentId
                        : null;
                // One learned from what the agent did meanwhile is newer than a null.
                if (agentId === null && typeof snapshot.ownAgentId === "string") return;
                if (snapshot.ownAgentId !== agentId) publish({ ownAgentId: agentId });
            })
            .catch(() => undefined);
    };

    const channelRead = (): void => {
        if (following === undefined) return;
        if (channelReading) {
            channelReadAgain = true;
            return;
        }
        channelReading = true;
        channelReadAgain = false;
        const signal = reads.signal;
        const settle = visitChannelSettle;
        void happyAgentSyncRead(
            signal,
            async () => {
                try {
                    const [answer, members] = await Promise.all([
                        deps.request("GET", path),
                        deps.request("GET", `${path}/members`),
                    ]);
                    return {
                        answer: messagingRecordOf(answer),
                        members: messagingMembersRead(members),
                    };
                } catch (error) {
                    if (happyMessagingMissing(error)) return undefined;
                    throw error;
                }
            },
            readFailed(signal),
        )
            .then((read) => {
                if (signal.aborted || disposed) return;
                readSucceeded();
                const channel = messagingChannelRead(read?.answer?.channel, deps.endpoint);
                if (read === undefined || channel === undefined || channel.archivedAt !== null)
                    return missing();
                const membership = messagingMembershipRead(read.answer?.membership) ?? null;
                const readState = messagingReadStateRead(read.answer?.read) ?? null;
                const before = snapshot.channel;
                for (const working of channel.agentsWorking) ownAgentLearn(working);
                snapshot = {
                    ...snapshot,
                    // Who is at work changes without the channel's version.
                    channel:
                        before !== undefined &&
                        before.version === channel.version &&
                        agentsWorkingSame(before.agentsWorking, channel.agentsWorking)
                            ? before
                            : channel,
                    membership,
                    members: referencesPreserve(snapshot.members, read.members),
                };
                if (readState) readTake(readState);
                else snapshot = { ...snapshot, read: null };
                if (membership && readState)
                    deps.list?.joinedReceived({ channel, membership, read: readState });
                visitChannelRead = true;
                // Shown again to a reader it was gone for: read as when it was opened.
                const returned = snapshot.status === "missing";
                if (returned) {
                    snapshot = { ...snapshot, status: "loading" };
                    visitPageRead = false;
                    unreadDecided = false;
                    arrivalsLive = false;
                    readSent = 0;
                }
                unreadFromDecide();
                peopleRefresh();
                composerPublish({});
                if (returned) forwardRead(false);
            })
            .catch(() => undefined)
            .finally(() => {
                channelReading = false;
                settle();
                if (channelReadAgain && !signal.aborted) channelRead();
            });
    };

    /**
     * Brings what is held up to the newest message. With `again`, the whole
     * run held is read once more from its oldest message, for a reconnect
     * that may have missed changes to any of them.
     */
    const forwardRead = (again: boolean): void => {
        if (following === undefined) return;
        if (forward !== undefined) {
            // The one going may have been answered before what this one is for.
            forwardNext = again || forwardNext === "all" ? "all" : "new";
            return;
        }
        const signal = reads.signal;
        forward = (async () => {
            let after: number | undefined;
            if (ordered.length === 0) {
                const page = await pageRead(signal, { limit: PAGE_LIMIT });
                if (!visitPageRead) await visitChannelSettled;
                if (signal.aborted) return;
                readSucceeded();
                if (page === undefined) return missing();
                messagesAdopt(page.messages, page.reactions, page.referenced);
                visitPageRead = true;
                unreadFromDecide();
                readCatchUp();
                republish({ status: "ready" });
            } else after = again ? ordered[0]!.seq - 1 : runEnd()?.seq;
            while (after !== undefined) {
                const page = await pageRead(signal, { afterSeq: after, limit: PAGE_LIMIT_MAX });
                if (!visitPageRead) await visitChannelSettled;
                if (signal.aborted) return;
                readSucceeded();
                if (page === undefined) return missing();
                // Past the visit's first read, what lies beyond the newest held
                // message is news; the list decides whether it is heard.
                const newest = visitPageRead && !again ? ordered.at(-1)?.seq : undefined;
                messagesAdopt(page.messages, page.reactions, page.referenced);
                if (newest !== undefined) {
                    const arrived = page.messages.filter(
                        (message) => message.seq > newest && message.status === "active",
                    );
                    if (arrived.length > 0) deps.list?.messagesArrived(channelId, arrived);
                }
                arrivalsLive = newest !== undefined;
                republish({ status: "ready" });
                after = page.nextAfterSeq ?? undefined;
            }
            visitPageRead = true;
            unreadFromDecide();
            readCatchUp();
            republish();
            arrivalsLive = true;
            const end = runEnd();
            if (end !== undefined && end !== ordered.at(-1)) forwardNext ??= "new";
        })()
            .catch(() => undefined)
            .finally(() => {
                forward = undefined;
                if (signal.aborted || forwardNext === undefined) return;
                const next = forwardNext;
                forwardNext = undefined;
                forwardRead(next === "all");
            });
    };

    /**
     * Reads one message again, by its number: a held one, or one held only
     * for the replies to it, which stays out of the history.
     */
    const messageReread = (seq: number, messageId: HappyMessagingMessageId): void => {
        const signal = reads.signal;
        void pageRead(signal, { afterSeq: seq - 1, limit: 1 })
            .then((page) => {
                if (signal.aborted || page === undefined) return;
                const changed = authoritative.has(messageId)
                    ? messagesAdopt(page.messages, page.reactions, page.referenced)
                    : referencedAdopt(page.messages.filter(({ id }) => id === messageId));
                if (changed) republish();
            })
            .catch(() => undefined);
    };

    const start = (): void => {
        if (disposed || following || listeners.size === 0) return;
        const active = new AbortController();
        following = active;
        peopleRefresh();
        // A `#` picker open while the server's channels are read takes them in.
        placesRelease = deps.placesSubscribe?.(() => {
            if (snapshot.mentionTrigger === "#") composerPublish({});
        });
        visitChannelSettled = new Promise((resolve) => {
            visitChannelSettle = resolve;
        });
        channelRead();
        forwardRead(ordered.length > 0);
        ownAgentRead();
        void (async () => {
            let greeted = false;
            for await (const input of deps.sync.follow({
                signal: active.signal,
                // `messaging.agent_working` says an agent here started or
                // stopped; the channel read after it says who is at work.
                events: [
                    ...HAPPY_MESSAGING_EVENT_TYPES,
                    "messaging.reactions.updated",
                    "messaging.agent_working",
                ],
            })) {
                const greeting = !greeted;
                greeted = true;
                if (input.kind === "error") {
                    failed = true;
                    continue;
                }
                if (greeting && input.kind !== "update") continue;
                // What was held from an earlier visit may have been edited
                // since, so it is read again with whatever came after it.
                if (
                    input.kind === "bootstrap" ||
                    input.kind === "reconcile" ||
                    (input.kind === "update" &&
                        (input.update.kind === "state_lost" ||
                            (input.update.kind === "connected" && failed)))
                ) {
                    channelRead();
                    forwardRead(ordered.length > 0);
                    continue;
                }
                if (input.kind !== "update" || input.update.kind !== "event") continue;
                const event = input.update.event as {
                    readonly type: string;
                    readonly payload?: unknown;
                };
                const named = eventChannelOf(event.payload);
                if (named.channelId !== channelId) continue;
                switch (event.type) {
                    case "messaging.message.created":
                        if (snapshot.status === "ready") forwardRead(false);
                        break;
                    case "messaging.message.updated":
                        if (
                            named.message &&
                            (authoritative.has(named.message.id) ||
                                referenced.has(named.message.id))
                        )
                            messageReread(named.message.seq, named.message.id);
                        break;
                    case "messaging.reactions.updated": {
                        const change = happyReactionsChangeRead(event.payload);
                        // One for a message not held yet, such as while a page is read, waits for it.
                        if (change)
                            reactionsKeeper.changed(
                                change,
                                authoritative.has(change.messageId as HappyMessagingMessageId),
                            );
                        break;
                    }
                    case "messaging.read.updated": {
                        const read = messagingReadStateRead(messagingRecordOf(event.payload)?.read);
                        // A channel on its way may predate it, and is what a visit waits for.
                        if (!read || channelReading || snapshot.membership === null) channelRead();
                        else {
                            readTake(read);
                            republish();
                        }
                        break;
                    }
                    default:
                        channelRead();
                }
            }
        })()
            .catch(() => {
                failed = true;
            })
            .finally(() => {
                if (following === active) following = undefined;
                if (!active.signal.aborted && !disposed && listeners.size > 0)
                    retry = setTimeout(start, 1_000);
            });
    };

    const stop = (): void => {
        following?.abort();
        following = undefined;
        placesRelease?.();
        placesRelease = undefined;
        mentionRelease?.();
        mentionRelease = undefined;
        reads.abort();
        reads = new AbortController();
        forward = undefined;
        forwardNext = undefined;
        olderReading = false;
        channelReading = false;
        channelReadAgain = false;
        if (retry) clearTimeout(retry);
        retry = undefined;
        // The next visit opens where the reader left, not at a message they were taken to.
        if (snapshot.reveal !== undefined) {
            const { reveal: _reveal, ...rest } = snapshot;
            snapshot = rest;
        }
        // The next visit decides afresh where "New messages" stands and
        // reads to the bottom again.
        readHeld = false;
        readSent = 0;
        bottomVisible = false;
        visitChannelRead = false;
        visitPageRead = false;
        arrivalsLive = false;
        unreadDecided = false;
        const { unreadFromSeq: _from, settings: _settings, ...rest } = snapshot;
        snapshot = rest;
        // Only the newest page is kept for the next visit, which reads it
        // again; changes still on their way keep everything they name.
        if (ordered.length > PAGE_LIMIT && queue.length === 0 && scrollPosition?.type !== "row") {
            const before = authoritative;
            ordered = ordered.slice(-PAGE_LIMIT);
            authoritative = new Map(ordered.map((message) => [message.id, message]));
            // What the kept ones and the draft answer stays known, for their quotes.
            const answered = [
                ...ordered.map((message) => message.replyToId),
                snapshot.replyingToId ?? null,
            ].flatMap((messageId) => {
                const message =
                    messageId === null
                        ? undefined
                        : (before.get(messageId) ?? referenced.get(messageId));
                return message ? [message] : [];
            });
            referenced = NO_REFERENCED;
            referencedAdopt(answered);
            reactionsKeeper.retain((messageId) =>
                authoritative.has(messageId as HappyMessagingMessageId),
            );
        }
        republish();
    };

    /** Whether a pending change would still change the server's message. */
    const opNeeded = (op: MessageOp): boolean => {
        const message = authoritative.get(op.messageId);
        if (op.kind === "create" || op.kind === "forward") return message === undefined;
        if (message === undefined || message.status === "deleted") return false;
        return op.kind === "delete" || message.text !== op.text;
    };

    const opSend = async (entry: QueuedOp): Promise<unknown> => {
        const op = entry.op;
        if (op.kind === "create" && op.sticker !== undefined)
            return deps.request("POST", `${path}/messages`, {
                id: op.messageId,
                stickerId: op.sticker.id,
                ...(op.replyToId === null ? {} : { replyToId: op.replyToId }),
                mutationId: entry.mutationId,
            });
        if (op.kind === "create")
            return deps.request("POST", `${path}/messages`, {
                id: op.messageId,
                text: op.text,
                mentions: op.mentions,
                ...(op.mentionsChannel ? { mentionsChannel: true } : {}),
                ...(op.replyToId === null ? {} : { replyToId: op.replyToId }),
                ...(op.attachments.length === 0
                    ? {}
                    : {
                          attachments: op.attachments.map(({ digest, name }) => ({ digest, name })),
                      }),
                mutationId: entry.mutationId,
            });
        if (op.kind === "forward")
            return deps.request("POST", `${path}/messages`, {
                id: op.messageId,
                forward: happyMessagingForwardRequest(op.forwarding.source),
                mutationId: entry.mutationId,
            });
        const messagePath = `${path}/messages/${encodeURIComponent(op.messageId)}`;
        const ifMatch = { "if-match": authoritative.get(op.messageId)!.version };
        if (op.kind === "edit")
            return deps.request(
                "PATCH",
                messagePath,
                { text: op.text, mentions: op.mentions, mutationId: entry.mutationId },
                ifMatch,
            );
        return deps.request("DELETE", messagePath, undefined, ifMatch);
    };

    /** Whether a post was refused because the message it answers was deleted. */
    const replyRefused = (error: unknown): boolean =>
        error instanceof HappyCloudRequestRefusal && error.code === "reply_deleted";

    /** Why a forward was refused, when that is about the message it forwards. */
    const forwardRefused = (
        op: MessageOp,
        error: unknown,
    ): HappyMessagingForwardRefusal | undefined =>
        op.kind === "forward" && error instanceof HappyCloudRequestRefusal
            ? happyMessagingForwardRefusal(error.status, error.code)
            : undefined;

    /** Why a change was refused, in words for the reader. */
    const refusal = (op: MessageOp, error: unknown): UserError => {
        if (op.kind === "create" && replyRefused(error))
            return new UserError(t().desktop.messaging.replyDeleted, undefined, error);
        const forwarded = forwardRefused(op, error);
        if (forwarded) return new UserError(forwarded.message, undefined, error);
        if (op.kind === "create" && op.sticker !== undefined && stickerRefusalOf(error))
            return new UserError(stickerRefusalMessage(stickerRefusalOf(error)), undefined, error);
        const reason = happyMessagingRefusal(error).message;
        switch (op.kind) {
            case "create":
                return new UserError(
                    t().desktop.messaging.sendFailed({ reason }),
                    undefined,
                    error,
                );
            case "forward":
                return new UserError(
                    t().desktop.messaging.forwardFailed({ reason }),
                    undefined,
                    error,
                );
            case "edit":
                return new UserError(
                    t().desktop.messaging.editFailed({ reason }),
                    undefined,
                    error,
                );
            case "delete":
                return new UserError(
                    t().desktop.messaging.deleteFailed({ reason }),
                    undefined,
                    error,
                );
        }
    };

    /** Put the refused words and files before anything written since. Keep newer reply targets. */
    const draftRestore = (
        op: Extract<MessageOp, { readonly kind: "create" }>,
        detach: boolean,
    ): void => {
        for (const userId of op.mentions) draftMentions.add(userId);
        draftMentionsChannel ||= op.mentionsChannel;
        snapshot = {
            ...snapshot,
            draft: [op.text, snapshot.draft].filter((text) => text !== "").join("\n\n"),
            draftAttachments: [
                ...op.attachments.map(
                    (file): HappyMessagingDraftAttachment => ({
                        id: idCreate(),
                        name: file.name,
                        size: file.size,
                        mime: file.mime,
                        status: "ready",
                        file,
                    }),
                ),
                ...snapshot.draftAttachments,
            ],
            ...(!detach &&
            op.replyToId !== null &&
            !snapshot.forwarding &&
            snapshot.draft === "" &&
            !snapshot.draftAttachments.length &&
            snapshot.replyingToId === undefined
                ? { replyingToId: op.replyToId }
                : {}),
        };
    };

    /**
     * Attaches a refused forward to the draft again, unless something else was
     * attached or answered since. One that can never be forwarded, as one
     * deleted, is let go of, wherever it is attached.
     */
    const forwardingRestore = (forwarding: HappyMessagingForwarding, final: boolean): void => {
        if (final) {
            if (snapshot.forwarding?.source.messageId === forwarding.source.messageId)
                forwardingEnd();
        } else if (snapshot.forwarding === undefined && snapshot.replyingToId === undefined)
            snapshot = { ...snapshot, forwarding };
    };

    /** Puts what a refused change held back into the composer, with the forward it was a comment on. */
    const opRestore = (op: MessageOp, error: unknown): void => {
        if (op.kind === "forward")
            forwardingRestore(op.forwarding, forwardRefused(op, error)?.final === true);
        if (
            op.kind === "edit" &&
            !snapshot.editing &&
            authoritative.get(op.messageId)?.status === "active"
        ) {
            editMentions.clear();
            for (const id of op.mentions) editMentions.add(id);
            snapshot = { ...snapshot, editing: { messageId: op.messageId, text: op.text } };
        }
        if (op.kind !== "create") return;
        const forward =
            op.commentOnId === undefined
                ? undefined
                : queue.find((queued) => queued.op.messageId === op.commentOnId);
        draftRestore(op, forward !== undefined || replyRefused(error));
        if (forward?.op.kind !== "forward") return;
        // Without its comment the forward waits too: both are sent again together.
        queue = queue.filter((queued) => queued !== forward);
        forwardingRestore(forward.op.forwarding, false);
    };

    /**
     * Settles a post the reader deleted before the server's answer to it was
     * heard: held if the server took it, so the deletion can go, and let go
     * of if it did not, without posting it again only to delete it.
     */
    const deletedPostSettle = async (entry: QueuedOp): Promise<void> => {
        let page: MessagingPage | undefined;
        try {
            page = messagingPageRead(
                await deps.request(
                    "GET",
                    `${path}/messages?aroundId=${encodeURIComponent(entry.op.messageId)}&limit=1`,
                ),
            );
        } catch (error) {
            if (!happyMessagingMissing(error)) throw error;
        }
        if (disposed) return;
        const posted = page?.messages.filter((message) => message.id === entry.op.messageId) ?? [];
        messagesAdopt(posted);
        queue = queue.filter((queued) => queued !== entry);
        republish();
    };

    const queueRun = async (): Promise<void> => {
        if (queueRunning) return;
        queueRunning = true;
        try {
            let delay = 1_000;
            while (!disposed && queue.length > 0) {
                const entry = queue[0]!;
                if (!opNeeded(entry.op)) {
                    queue = queue.slice(1);
                    republish();
                    continue;
                }
                try {
                    if (
                        entry.sent &&
                        entry.op.kind === "create" &&
                        deleteQueued(entry.op.messageId)
                    ) {
                        await deletedPostSettle(entry);
                        if (disposed) return;
                        continue;
                    }
                    entry.sent = true;
                    const answer = await opSend(entry);
                    const message = messagingMessageRead(messagingRecordOf(answer)?.message);
                    if (disposed) return;
                    delay = 1_000;
                    const end = ordered.at(-1);
                    if (message)
                        messagesAdopt([message], undefined, messagingReferencedRead(answer));
                    if (entry.op.kind === "create")
                        for (const { digest } of entry.op.attachments) videoJobs.delete(digest);
                    queue = queue.filter((queued) => queued !== entry);
                    republish();
                    // A post landed past messages not heard of yet reads them,
                    // and leaves everything before it read.
                    if ((entry.op.kind === "create" || entry.op.kind === "forward") && message) {
                        if (end !== undefined && message.seq > end.seq + 1) forwardRead(false);
                        readSent = Math.max(readSent, message.seq);
                        if (snapshot.read)
                            readTake({
                                ...snapshot.read,
                                readSeq: Math.max(snapshot.read.readSeq, message.seq),
                                lastSeq: Math.max(snapshot.read.lastSeq, message.seq),
                                unread: 0,
                                mentions: 0,
                                markedUnread: false,
                            });
                        republish();
                    } else if (!message) forwardRead(true);
                } catch (error) {
                    if (disposed || life.signal.aborted) return;
                    const status =
                        error instanceof HappyCloudRequestRefusal ? error.status : undefined;
                    if (
                        entry.op.kind === "create" &&
                        error instanceof HappyCloudRequestRefusal &&
                        error.code === "poster_required" &&
                        !entry.postersSent
                    ) {
                        // The server holds no poster for these recordings: each
                        // is made from its local file and sent, then the post
                        // goes once more. One that cannot be is refused below.
                        entry.postersSent = true;
                        try {
                            for (const digest of messagingListOf(
                                messagingRecordOf(error.body)?.digests,
                            )) {
                                const job = videoJobs.get(digest as HappyMessagingFileDigest);
                                if (!job) throw error;
                                await messagingUploadPosterSend({
                                    request: deps.request,
                                    channelPath: path,
                                    job,
                                    signal: life.signal,
                                });
                            }
                            entry.sent = false;
                            continue;
                        } catch {
                            if (disposed || life.signal.aborted) return;
                        }
                    }
                    if (status === 409 && entry.op.kind === "create" && entry.postersSent) {
                        // Refused for a poster: the whole draft goes back.
                    } else if (replyRefused(error) || forwardRefused(entry.op, error)) {
                        // It is about the message it answers or forwards: sending it again changes nothing.
                    } else if (status === 409 || status === 412) {
                        // The message moved on under the change: read it again
                        // and send the change once more if it still changes it.
                        const held = authoritative.get(entry.op.messageId);
                        if (held) messageReread(held.seq, held.id);
                        if (entry.op.kind !== "create") entry.sent = false;
                        entry.conflicts += 1;
                        // A sticker whose picture went under it goes once more, no oftener.
                        const retries =
                            stickerRefusalOf(error) === undefined ? CONFLICT_RETRIES : 1;
                        if (entry.conflicts <= retries) {
                            await waitFor(300, life.signal);
                            continue;
                        }
                    }
                    if (status !== undefined && status >= 400 && status < 500) {
                        if (stickerRefusalOf(error) === "sticker_not_found") deps.stickerGone?.();
                        queue = queue.filter((queued) => queued !== entry);
                        const post = posts.get(entry.op.messageId);
                        if (post !== undefined) {
                            posts.delete(entry.op.messageId);
                            post.refused(refusal(entry.op, error));
                            republish();
                            continue;
                        }
                        if (!queue.some((queued) => queued.op.messageId === entry.op.messageId))
                            opRestore(entry.op, error);
                        republish({ failure: refusal(entry.op, error) });
                        continue;
                    }
                    // Never arrived, or the server failed: the same change, under
                    // the same mutation ID, once it can be heard again. It stays
                    // `sent`: the server may have taken it and the answer been lost.
                    await waitFor(delay, life.signal);
                    delay = Math.min(delay * 2, 10_000);
                }
            }
        } finally {
            queueRunning = false;
        }
    };

    /**
     * Queues one change. An edit of a message whose last pending change has
     * not gone yet replaces its text, and deleting a post that has not gone
     * yet takes it back, so neither is ever sent.
     */
    const enqueue = (op: MessageOp): void => {
        if (disposed) return;
        const { failure: _failure, ...rest } = snapshot;
        snapshot = rest;
        let last: QueuedOp | undefined;
        for (let index = queue.length - 1; index >= 0; index -= 1)
            if (queue[index]!.op.messageId === op.messageId) {
                last = queue[index];
                break;
            }
        if (
            last !== undefined &&
            !last.sent &&
            op.kind === "edit" &&
            (last.op.kind === "create" || last.op.kind === "edit")
        )
            last.op = { ...last.op, text: op.text, mentions: op.mentions };
        else if (
            last !== undefined &&
            !last.sent &&
            op.kind === "delete" &&
            (last.op.kind === "create" || last.op.kind === "forward")
        )
            queue = queue.filter((queued) => queued !== last);
        else queue = [...queue, { op, mutationId: idCreate(), sent: false, conflicts: 0 }];
        republish();
        void queueRun();
    };

    /** Why a text is too long to send, when it is: it is never cut to fit. */
    const textTooLong = (text: string): string | undefined =>
        text.length <= HAPPY_MESSAGING_MESSAGE_TEXT_LIMIT
            ? undefined
            : t().settingsAccess.secretErrors.charactersMax({
                  max: String(HAPPY_MESSAGING_MESSAGE_TEXT_LIMIT),
              });

    const editEnd = (): void => {
        const { editing: _editing, ...rest } = snapshot;
        snapshot = rest;
    };

    /** Sends one read mark and takes the server's answer as how far the reader read. */
    const readMarkSend = (
        route: "read" | "unread",
        body: { readonly seq?: number },
        shown: HappyMessagingReadState,
    ): void => {
        const before = snapshot.read;
        const mark = ++readMark;
        const current = (): boolean => !disposed && mark === readMark;
        readTake(shown);
        void (async () => {
            for (let delay = 1_000; current(); delay = Math.min(delay * 2, 10_000)) {
                try {
                    const answer = await deps.request("POST", `${path}/${route}`, body);
                    const read = messagingReadStateRead(messagingRecordOf(answer)?.read);
                    if (!current() || read === undefined) return;
                    readTake(read);
                    republish();
                    return;
                } catch (error) {
                    if (!current()) return;
                    if (
                        error instanceof HappyCloudRequestRefusal &&
                        !requestRetriable(error.status)
                    ) {
                        // Refused: nothing was read, so it stands as it did.
                        if (route === "read") readSent = 0;
                        if (before !== null && snapshot.read === shown) readTake(before);
                        republish({ failure: happyMessagingRefusal(error) });
                        return;
                    }
                    // Never arrived: the same mark again, which changes nothing twice.
                    await waitFor(delay, life.signal);
                }
            }
        })();
    };

    const settingsUpdate = (next: HappyMessagingSettings | undefined): void => {
        if (next === undefined) {
            const { settings: _closed, ...rest } = snapshot;
            snapshot = rest;
            publish({});
            return;
        }
        publish({ settings: next });
    };

    /** Saves one settings change; its refusal is said in the settings and rejects. */
    const settingsSave = async (send: () => Promise<unknown>): Promise<unknown> => {
        if (disposed) throw new UserError(t().desktop.messaging.channelClosed);
        const settings = snapshot.settings;
        if (settings) {
            const { error: _cleared, ...rest } = settings;
            settingsUpdate({ ...rest, saving: true });
        }
        try {
            const answer = await send();
            if (!disposed && snapshot.settings)
                settingsUpdate({ view: snapshot.settings.view, saving: false });
            return answer;
        } catch (error) {
            const refused = happyMessagingRefusal(error);
            if (!disposed && snapshot.settings)
                settingsUpdate({ view: snapshot.settings.view, saving: false, error: refused });
            throw refused;
        }
    };

    /** One change to the channel's own fields, named by the version it replaces. */
    const channelPatch = async (body: Readonly<Record<string, unknown>>): Promise<void> => {
        const channel = snapshot.channel;
        if (channel === undefined) throw new UserError(t().desktop.messaging.channelUnread);
        const answer = await settingsSave(() =>
            deps.request(
                "PATCH",
                path,
                { ...body, mutationId: crypto.randomUUID() },
                { "if-match": channel.version },
            ),
        );
        const next = messagingChannelRead(messagingRecordOf(answer)?.channel, deps.endpoint);
        if (disposed || next === undefined) return;
        if (next.archivedAt !== null) return missing();
        deps.list?.channelReceived(next);
        publish({ channel: next });
    };

    const store: HappyMessagingChannelStore = {
        get: () => snapshot,
        scrollPosition: () => scrollPosition,
        scrollPositionUpdate(position) {
            scrollPosition = position;
        },
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            // Subscribing during React's commit never publishes synchronously.
            queueMicrotask(start);
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        draftUpdate(text) {
            if (disposed || text === snapshot.draft) return;
            composerPublish({ draft: text });
        },
        attachmentAdd(files) {
            if (
                disposed ||
                snapshot.status === "missing" ||
                snapshot.membership === null ||
                snapshot.editing
            )
                return;
            const available = HAPPY_MESSAGING_ATTACHMENTS_LIMIT - snapshot.draftAttachments.length;
            const added = files.slice(0, available).map((file): HappyMessagingDraftAttachment => {
                const id = idCreate();
                uploads.set(id, { job: { input: file, started: false } });
                const previewUrl =
                    file.type.startsWith("image/") || file.type.startsWith("video/")
                        ? attachmentPreviewCreate(file)
                        : undefined;
                return {
                    id,
                    name: file.name,
                    size: file.size,
                    mime: file.type || "application/octet-stream",
                    ...(previewUrl === undefined ? {} : { previewUrl }),
                    status: "preparing",
                };
            });
            publish({
                draftAttachments: [...snapshot.draftAttachments, ...added],
                ...(files.length > available
                    ? { failure: new UserError(t().desktop.messaging.attachmentsMax) }
                    : {}),
            });
            for (const { id } of added) void attachmentUpload(id);
        },
        attachmentRemove(id) {
            const next = snapshot.draftAttachments.filter((item) => item.id !== id);
            if (next.length === snapshot.draftAttachments.length) return;
            uploads.get(id)?.controller?.abort();
            uploads.delete(id);
            attachmentPreviewsRelease(snapshot.draftAttachments.filter((item) => item.id === id));
            publish({ draftAttachments: next });
        },
        attachmentRetry(id) {
            if (
                snapshot.draftAttachments.some((item) => item.id === id && item.status === "failed")
            )
                void attachmentUpload(id);
        },
        async attachmentDownload(file) {
            try {
                if (!deps.fileSave) throw new UserError(t().desktop.messaging.downloadsUnavailable);
                const bytes = await deps.request(
                    "GET",
                    attachmentPath(file.digest),
                    undefined,
                    { accept: "application/octet-stream" },
                    life.signal,
                );
                if (!(bytes instanceof Blob))
                    throw new UserError(t().desktop.messaging.fileNotReturned);
                deps.fileSave(bytes, file.name);
            } catch (error) {
                const refusal = happyAgentUserError(error);
                if (!disposed) publish({ failure: refusal });
                throw refusal;
            }
        },
        mentionSelect(userId) {
            if (disposed || !memberIds().has(userId)) return;
            (snapshot.editing ? editMentions : draftMentions).add(userId);
        },
        channelMentionSelect() {
            if (disposed || snapshot.editing !== undefined || snapshot.channel?.kind !== "channel")
                return;
            draftMentionsChannel = true;
        },
        messageReplyStart(messageId) {
            if (
                disposed ||
                snapshot.membership === null ||
                !happyAgentHealthCapability(deps.sync.health(), "channelReplies")
            )
                return;
            const message = snapshot.messages.find((entry) => entry.id === messageId);
            if (
                message === undefined ||
                message.status === "deleted" ||
                message.service !== null ||
                message.call !== null
            )
                return;
            editEnd();
            forwardingEnd();
            composerPublish({ replyingToId: messageId });
        },
        messageReplyCancel() {
            if (disposed || snapshot.replyingToId === undefined) return;
            replyEnd();
            publish({});
        },
        messageForwardStart(forwarding) {
            if (disposed || snapshot.status === "missing") return;
            editEnd();
            replyEnd();
            composerPublish({ forwarding });
        },
        messageForwardCancel() {
            if (disposed || snapshot.forwarding === undefined) return;
            forwardingEnd();
            publish({});
        },
        async messagePost(input, files) {
            const text = messagingTextClean(input) ?? "";
            if (!text && !files.length) throw new UserError(t().desktop.newTabSend.nothingToSend);
            const attachments = await Promise.all(
                files.map(async (input) => {
                    const job = { input, started: false };
                    const file = await messagingUpload({
                        request: deps.request,
                        channelPath: path,
                        job,
                        signal: life.signal,
                        compressing: () => {},
                        progress: () => {},
                    });
                    if (file.kind === "video") videoJobs.set(file.digest, job);
                    return file;
                }),
            );
            if (disposed || snapshot.status !== "ready" || snapshot.membership === null)
                throw new UserError(t().desktop.newTabSend.gone);
            const messageId = idCreate() as HappyMessagingMessageId;
            await new Promise<void>((taken, refused) => {
                posts.set(messageId, { taken, refused });
                enqueue({
                    kind: "create",
                    messageId,
                    text,
                    mentions: [],
                    mentionsChannel: false,
                    attachments,
                    replyToId: null,
                    at: now(),
                });
            });
        },
        draftSubmit() {
            if (disposed || snapshot.status === "missing" || snapshot.membership === null) return;
            const attachments: HappyMessagingFile[] = [];
            for (const attachment of snapshot.draftAttachments) {
                if (attachment.status !== "ready") return;
                attachments.push(attachment.file);
            }
            const text = messagingTextClean(snapshot.draft) ?? "";
            const long = textTooLong(text);
            if (long !== undefined)
                return publish({
                    failure: new UserError(t().desktop.messaging.sendFailed({ reason: long })),
                });
            const { forwarding } = snapshot;
            const forward: MessageOp | undefined = forwarding && {
                kind: "forward",
                messageId: idCreate() as HappyMessagingMessageId,
                forwarding,
                at: now(),
            };
            forwardingEnd();
            if (!text && attachments.length === 0) {
                if (snapshot.draft !== "") composerPublish({ draft: "" });
                draftMentions.clear();
                draftMentionsChannel = false;
                if (forward) enqueue(forward);
                return;
            }
            const mentions = mentionsOf(text, draftMentions, memberIds());
            // Only `@channel` as the picker wrote it, and still there, mentions everyone.
            const mentionsChannel =
                draftMentionsChannel && happyMessagingChannelMentions(text).length > 0;
            draftMentions.clear();
            draftMentionsChannel = false;
            const {
                mentionQuery: _query,
                mentionTrigger: _trigger,
                replyingToId,
                ...rest
            } = snapshot;
            // The sent message draws its pictures from the server from here on.
            attachmentPreviewsRelease(snapshot.draftAttachments);
            snapshot = { ...rest, draft: "", draftAttachments: [], mentionCandidates: NO_MENTIONS };
            enqueue({
                kind: "create",
                messageId: idCreate() as HappyMessagingMessageId,
                text,
                mentions,
                mentionsChannel,
                attachments,
                replyToId: replyingToId ?? null,
                ...(forward ? { commentOnId: forward.messageId } : {}),
                at: now(),
            });
            if (forward) enqueue(forward);
        },
        stickerSend(sticker) {
            // A forward goes with words and files alone, so a waiting one is sent first.
            if (
                disposed ||
                snapshot.status !== "ready" ||
                snapshot.membership === null ||
                snapshot.forwarding !== undefined
            )
                return;
            const replyToId = snapshot.replyingToId ?? null;
            replyEnd();
            enqueue({
                kind: "create",
                messageId: idCreate() as HappyMessagingMessageId,
                text: "",
                mentions: [],
                mentionsChannel: false,
                attachments: [],
                replyToId,
                sticker,
                at: now(),
            });
        },
        olderLoad() {
            const oldest = ordered[0];
            if (
                disposed ||
                following === undefined ||
                olderReading ||
                snapshot.status !== "ready" ||
                oldest === undefined ||
                oldest.seq <= 1
            )
                return;
            olderReading = true;
            republish();
            const signal = reads.signal;
            void pageRead(signal, { beforeSeq: oldest.seq, limit: PAGE_LIMIT })
                .then((page) => {
                    if (signal.aborted) return;
                    readSucceeded();
                    olderReading = false;
                    if (page === undefined) return missing();
                    messagesAdopt(page.messages, page.reactions, page.referenced);
                    republish();
                })
                .catch(() => undefined);
        },
        bottomVisibleUpdate(visible) {
            if (disposed || bottomVisible === visible) return;
            bottomVisible = visible;
            readCatchUp();
            republish();
        },
        messageEditStart(messageId) {
            if (disposed || snapshot.editing?.messageId === messageId) return;
            const message = snapshot.messages.find((entry) => entry.id === messageId);
            if (
                message === undefined ||
                message.status === "deleted" ||
                message.service !== null ||
                message.call !== null ||
                message.agent !== null ||
                // It holds someone else's words.
                message.forwardedFrom !== null ||
                // A sticker has no words.
                message.attachments.some((file) => file.kind === "photo" && file.sticker) ||
                message.authorUserId !== snapshot.viewerId
            )
                return;
            editMentions.clear();
            for (const userId of message.mentions) editMentions.add(userId);
            composerPublish({ editing: { messageId, text: message.text } });
        },
        messageEditTextUpdate(text) {
            const editing = snapshot.editing;
            if (disposed || editing === undefined || editing.text === text) return;
            composerPublish({ editing: { messageId: editing.messageId, text } });
        },
        messageEditCommit() {
            const editing = snapshot.editing;
            if (disposed || editing === undefined) return;
            const message = snapshot.messages.find((entry) => entry.id === editing.messageId);
            const text = messagingTextClean(editing.text);
            // A message is never edited down to nothing; that is a deletion.
            if (text === undefined) return;
            const long = textTooLong(text);
            if (long !== undefined)
                return publish({
                    failure: new UserError(t().desktop.messaging.editFailed({ reason: long })),
                });
            editEnd();
            composerPublish({});
            if (message === undefined || message.status === "deleted" || text === message.text)
                return;
            enqueue({
                kind: "edit",
                messageId: editing.messageId,
                text,
                mentions: mentionsOf(text, editMentions, memberIds()),
                at: now(),
            });
        },
        messageEditCancel() {
            if (disposed || snapshot.editing === undefined) return;
            editEnd();
            composerPublish({});
        },
        messageDelete(messageId) {
            if (disposed) return;
            const held =
                snapshot.messages.some(
                    (entry) => entry.id === messageId && entry.status === "active",
                ) || snapshot.sending.some((entry) => entry.id === messageId);
            if (!held) return;
            if (snapshot.editing?.messageId === messageId) editEnd();
            enqueue({ kind: "delete", messageId, at: now() });
        },
        messageUnreadMark(messageId) {
            const message = authoritative.get(messageId);
            const read = snapshot.read;
            if (disposed || message === undefined || read === null) return;
            // Reaching the bottom reads nothing more until the reader comes back.
            readHeld = true;
            const viewerId = snapshot.viewerId;
            const unread = ordered.filter(
                (entry) =>
                    entry.seq >= message.seq &&
                    entry.status === "active" &&
                    entry.service === null &&
                    (entry.agent !== null || entry.authorUserId !== viewerId),
            );
            readMarkSend(
                "unread",
                { seq: message.seq },
                {
                    ...read,
                    readSeq: message.seq - 1,
                    unread: unread.length,
                    mentions: unread.filter(
                        (entry) =>
                            entry.mentionsChannel ||
                            (viewerId !== undefined && entry.mentions.includes(viewerId)),
                    ).length,
                    markedUnread: false,
                },
            );
            republish({ unreadFromSeq: message.seq });
        },
        async channelJoin() {
            if (disposed || snapshot.membership !== null) return;
            let joined;
            try {
                joined = messagingJoinedRead(
                    await deps.request("POST", `${path}/join`),
                    deps.endpoint,
                );
            } catch (error) {
                const refused = happyMessagingRefusal(error);
                if (!disposed) publish({ failure: refused });
                throw refused;
            }
            if (disposed || joined === undefined) return;
            deps.list?.joinedReceived(joined);
            readTake(joined.read);
            publish({ channel: joined.channel, membership: joined.membership });
            channelRead();
        },
        settingsOpen(view) {
            // A channel asked for from its row's menu may not have been read
            // yet: the settings wait for it, and show once it is here.
            if (disposed || snapshot.channel?.kind === "dm") return;
            settingsUpdate({ view, saving: false });
        },
        settingsClose() {
            if (disposed || snapshot.settings === undefined) return;
            settingsUpdate(undefined);
        },
        async nameSave(name) {
            const finished = happyMessagingChannelNameFinish(name);
            if (finished === "") throw new UserError(t().desktop.messaging.channelNameEmpty);
            if (finished === snapshot.channel?.name) return;
            await channelPatch({ name: finished });
        },
        async topicSave(topic) {
            const trimmed = topic.trim();
            if (trimmed === snapshot.channel?.topic) return;
            await channelPatch({ topic: trimmed });
        },
        async visibilitySave(visibility) {
            if (visibility === snapshot.channel?.visibility) return;
            await channelPatch({ visibility });
        },
        async archive() {
            await channelPatch({ archived: true });
        },
        async membersAdd(userIds) {
            if (userIds.length === 0) return;
            const answer = await settingsSave(() =>
                deps.request("POST", `${path}/members`, {
                    userIds,
                    mutationId: crypto.randomUUID(),
                }),
            );
            if (disposed) return;
            publish({
                members: referencesPreserve(snapshot.members, messagingMembersRead(answer)),
            });
            if (snapshot.settings?.view === "add")
                settingsUpdate({ view: "members", saving: false });
            channelRead();
        },
        async memberRemove(userId) {
            await settingsSave(() =>
                deps.request("DELETE", `${path}/members/${encodeURIComponent(userId)}`),
            );
            if (disposed) return;
            publish({ members: snapshot.members.filter((member) => member.userId !== userId) });
            channelRead();
        },
        failureDismiss() {
            if (disposed || snapshot.failure === undefined) return;
            const { failure: _failure, ...rest } = snapshot;
            snapshot = rest;
            publish({});
        },
        async messageReveal(messageId) {
            if (disposed) return "superseded";
            const count = ++revealCount;
            const wanted = (): boolean => !disposed && revealCount === count;
            const unavailable = (): "missing" => {
                if (wanted())
                    publish({
                        failure: new UserError(t().desktop.messaging.messageUnavailable),
                    });
                return "missing";
            };
            // The reader is usually taken here in the act that opens the channel.
            if (snapshot.status === "loading")
                await new Promise<void>((resolve) => {
                    const timer = setTimeout(finish, 15_000);
                    const waiter = (): void => {
                        if (snapshot.status !== "loading" || !wanted()) finish();
                    };
                    published.add(waiter);
                    function finish(): void {
                        clearTimeout(timer);
                        published.delete(waiter);
                        resolve();
                    }
                });
            if (!wanted()) return "superseded";
            if (snapshot.status !== "ready") return unavailable();
            if (!authoritative.has(messageId)) {
                let page: MessagingPage | undefined;
                try {
                    page = pageCarried(
                        messagingPageRead(
                            await deps.request(
                                "GET",
                                `${path}/messages?aroundId=${encodeURIComponent(messageId)}&limit=${String(PAGE_LIMIT)}`,
                            ),
                        ),
                    );
                } catch (error) {
                    if (!happyMessagingMissing(error)) {
                        if (wanted()) publish({ failure: happyAgentUserError(error) });
                        return "missing";
                    }
                }
                if (!wanted()) return "superseded";
                if (page === undefined || !page.messages.some((entry) => entry.id === messageId))
                    return unavailable();
                // The window stands before what is held; reading forward from
                // its end closes the run between them.
                if (messagesAdopt(page.messages, page.reactions, page.referenced)) republish();
                forwardRead(false);
            }
            const position: HappyAgentScrollPosition = {
                type: "row",
                rowKey: messageId,
                offset: -48,
                viewportInset: 100_000,
            };
            scrollPosition = position;
            clearTimeout(revealMarkTimer);
            const { failure: _failure, ...rest } = snapshot;
            snapshot = rest;
            publish({ reveal: { key: count, messageId, position, marked: true } });
            revealMarkTimer = setTimeout(() => {
                revealMarkTimer = undefined;
                const reveal = snapshot.reveal;
                if (disposed || reveal?.key !== count) return;
                publish({ reveal: { ...reveal, marked: false } });
            }, 2_400);
            return "shown";
        },
        messageReactionSet(messageId, emoji, on) {
            if (disposed || !authoritative.has(messageId)) return;
            reactionsKeeper.set(messageId, emoji, on);
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            reactionsKeeper.dispose();
            clearTimeout(revealMarkTimer);
            stop();
            life.abort();
            for (const { controller } of uploads.values()) controller?.abort();
            uploads.clear();
            attachmentPreviewsRelease(snapshot.draftAttachments);
            videoJobs.clear();
            listeners.clear();
            queue = [];
            for (const post of posts.values())
                post.refused(new UserError(t().desktop.newTabSend.gone));
            posts.clear();
        },
    };
    return store;
}
