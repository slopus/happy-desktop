import {
    happyCallsHistoryStoreCreate,
    type HappyCallsHistoryStore,
} from "../calls/callsHistoryStore.js";
import { callsFeatureFlagRead } from "../calls/callsRead.js";
import { happyCallsStoreCreate, type HappyCallsStore } from "../calls/callsStore.js";
import type { HappyCallMediaOpen, HappyCallRecordingPlayerOpen } from "../calls/callsTypes.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentTeamRoster } from "../happyAgentConnection/types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "../happyAgent/happyAgentSupport.js";
import { UserError } from "../types.js";
import {
    messagingChannelRead,
    messagingJoinedRead,
    messagingListOf,
    messagingMembershipRead,
    messagingReadStateRead,
    messagingRecordOf,
} from "./messagingRead.js";
import {
    happyMessagingChannelNameFinish,
    HAPPY_MESSAGING_DM_PEOPLE_LIMIT,
    type HappyMessagingChannel,
    type HappyMessagingChannelDraft,
    type HappyMessagingChannelId,
    type HappyMessagingForwarding,
    type HappyMessagingJoinedChannel,
    type HappyMessagingMembership,
    type HappyMessagingMessage,
    type HappyMessagingNotifyLevel,
    type HappyMessagingPerson,
    type HappyMessagingReadState,
} from "./messagingTypes.js";
import { t } from "happy-desktop-i18n";

/** The events that say something in the reader's channels may have changed. */
export const HAPPY_MESSAGING_EVENT_TYPES = [
    "messaging.channel.updated",
    "messaging.member.updated",
    "messaging.message.created",
    "messaging.message.updated",
    "messaging.read.updated",
] as const;

/** The dialog the messaging sidebar opened, with what its last answer said. */
export type HappyMessagingDialog =
    | {
          readonly kind: "channelCreate";
          readonly saving: boolean;
          readonly error?: UserError;
      }
    | {
          readonly kind: "dmCreate";
          readonly saving: boolean;
          readonly error?: UserError;
      }
    | {
          readonly kind: "browse";
          /** `loading` until the public channels have been read once. */
          readonly status: "loading" | "ready";
          /** Public channels the reader is not in, by name. */
          readonly channels: readonly HappyMessagingChannel[];
          /** Joins this window asked for that the server has not answered. */
          readonly joining: readonly HappyMessagingChannelId[];
          readonly error?: UserError;
      }
    | {
          readonly kind: "forward";
          readonly forwarding: HappyMessagingForwarding;
          /** When it was opened, which the times in it are told against. */
          readonly openedAt: number;
          /**
           * The chats to choose from as they stood when it opened, so none
           * moves while it is open: those pinned in the sidebar, those in its
           * recents, and every chat the reader is in, the latest first.
           */
          readonly pinned: readonly HappyMessagingForwardDestination[];
          readonly recent: readonly HappyMessagingForwardDestination[];
          readonly every: readonly HappyMessagingForwardDestination[];
          readonly query: string;
          /** Which row Enter would choose, as an index into the owner's flat list. */
          readonly activeIndex: number;
          /** The person whose new direct message is being made, or could not be. */
          readonly person?: { readonly userId: string; readonly error?: UserError };
      };

/** A chat a message can be forwarded to: people's, or an agent's conversation. */
export type HappyMessagingForwardDestination =
    | { readonly kind: "channel"; readonly channelId: HappyMessagingChannelId }
    | { readonly kind: "agent"; readonly agentId: string };

/** The reader's own chats, as the window around messaging holds them. */
export interface HappyMessagingSidebarChats {
    /** As the sidebar on screen draws them; absent where it draws no pins and recents. */
    readonly sidebar?: {
        readonly pinned: readonly HappyMessagingForwardDestination[];
        readonly recent: readonly HappyMessagingForwardDestination[];
    };
    /** Every agent conversation the reader may write in, and when it last moved. */
    readonly agents: readonly { readonly agentId: string; readonly at: number }[];
}

/** The reader's chats in the order a picker of one lists them. */
export interface HappyMessagingChatsOrdered {
    /** Those pinned in the sidebar. */
    readonly pinned: readonly HappyMessagingForwardDestination[];
    /** Those in the sidebar's recents, or the latest chats where it draws none. */
    readonly recent: readonly HappyMessagingForwardDestination[];
    /** Every chat the reader is in and every agent conversation given, the latest first. */
    readonly every: readonly HappyMessagingForwardDestination[];
}

/**
 * The reader's chats as a picker of one lists them: the sidebar's pinned
 * chats, then its recents, each listed once, and every chat the latest first.
 */
export function happyMessagingChatsOrder(
    snapshot: Pick<HappyMessagingSnapshot, "channels" | "dms" | "hidden">,
    around: HappyMessagingSidebarChats,
): HappyMessagingChatsOrdered {
    const at = ({ channel }: HappyMessagingJoinedChannel): number =>
        channel.lastMessageAt ?? channel.createdAt;
    const chats = [...snapshot.channels, ...snapshot.dms];
    const latest = (
        entries: readonly HappyMessagingJoinedChannel[],
    ): readonly HappyMessagingForwardDestination[] =>
        [
            ...entries.map((entry) => ({
                at: at(entry),
                chat: { kind: "channel", channelId: entry.channel.id } as const,
            })),
            ...around.agents.map((agent) => ({
                at: agent.at,
                chat: { kind: "agent", agentId: agent.agentId } as const,
            })),
        ]
            .sort((left, right) => right.at - left.at)
            .map(({ chat }) => chat);
    const every = latest([...chats, ...snapshot.hidden]);
    const keyOf = (chat: HappyMessagingForwardDestination) =>
        chat.kind === "channel" ? `channel:${chat.channelId}` : `agent:${chat.agentId}`;
    /** The chats still to be listed, each taken the first time it is. */
    const left = new Set(every.map(keyOf));
    const taken = (listed: readonly HappyMessagingForwardDestination[]) =>
        listed.filter((chat) => left.delete(keyOf(chat)));
    const pinned = taken(around.sidebar?.pinned ?? []);
    const recent = taken(around.sidebar?.recent ?? latest(chats));
    return { pinned, recent, every };
}

type HappyMessagingBrowse = Extract<HappyMessagingDialog, { readonly kind: "browse" }>;

export interface HappyMessagingSnapshot {
    /**
     * `loading` until the reader's channels have been read once;
     * `unavailable` on a server that has no messaging.
     */
    readonly status: "loading" | "ready" | "unavailable";
    /** The channels the reader is in, by name. */
    readonly channels: readonly HappyMessagingJoinedChannel[];
    /** The reader's direct messages, the most recently written first. */
    readonly dms: readonly HappyMessagingJoinedChannel[];
    /**
     * The channels, then direct messages, the reader hid from the sidebar,
     * ordered as those lists are. A new message there brings it back to them.
     */
    readonly hidden: readonly HappyMessagingJoinedChannel[];
    /** Everyone on the server who signs in, by user ID, the reader included. */
    readonly people: ReadonlyMap<string, HappyMessagingPerson>;
    /** The reader's own user ID, once the connection knows it. */
    readonly viewerId?: string;
    /** Whether the reader may make channels: `messaging.channels.create`. */
    readonly channelCreate: boolean;
    readonly owner: boolean;
    readonly dialog?: HappyMessagingDialog;
    /**
     * Every public channel on the server, joined or not, by name, once
     * `channelsPublicRead` has read them; kept while the app runs.
     */
    readonly channelsPublic?: readonly HappyMessagingChannel[];
    /** Why the last leave, mark, notification, or hiding change was refused, until the next one. */
    readonly failure?: UserError;
    /** The last read of the list failed; what was held stays and the read is retried. */
    readonly error?: UserError;
    /**
     * Whether voice calls are offered here: the server says it has them
     * (`calls`) and turns them on (`voice_calls` among `GET /v0/config`'s
     * `featureFlags`). Off, nothing about calls is shown or started; a call
     * already going on runs to its end.
     */
    readonly voiceCalls: boolean;
}

/**
 * The reader's channels and direct messages on one Happy Cloud server, for
 * the sidebar: how much of each is unread, and the acts on them that need no
 * page of their own.
 *
 * The constructor opens nothing. The first subscriber follows the
 * `messaging.*` events and reads `GET /v0/messaging/channels`; each event is
 * a hint to read the list again, never the list itself.
 */
export interface HappyMessagingStore {
    get(): HappyMessagingSnapshot;
    subscribe(listener: () => void): () => void;
    channelCreateOpen(): void;
    dmCreateOpen(): void;
    /** Opens the public channels the reader is not in, reading them as it opens. */
    browseOpen(): void;
    /**
     * Reads every public channel into `channelsPublic`, for what `#` names:
     * once, and again when what was read is more than a minute old.
     */
    channelsPublicRead(): void;
    /**
     * Opens the chats this message can be forwarded to, in the order the
     * sidebar draws them, or the latest first where it draws none; needs
     * `capabilities.channelForwards`, and `agentForwards` for the agents.
     */
    messageForwardOpen(message: HappyMessagingMessage, chats: HappyMessagingSidebarChats): void;
    /** Records what was typed to find a chat; a new query is a new list, highlighted at its top. */
    messageForwardQueryUpdate(query: string): void;
    /** Moves the highlight to a position the owner has already clamped into its list. */
    messageForwardActiveIndexUpdate(index: number): void;
    /**
     * Makes, or finds, the direct message with someone chosen there, closing
     * the dialog. Resolves with nothing when it could not be made, which the
     * dialog says, or when the reader closed the dialog meanwhile.
     */
    messageForwardPersonChoose(userId: string): Promise<HappyMessagingChannelId | undefined>;
    dialogClose(): void;
    /** Makes a channel; resolves with it once made, or rejects with why not. */
    channelCreate(draft: HappyMessagingChannelDraft): Promise<HappyMessagingChannelId>;
    /** Finds or makes the direct message with exactly these people and the reader. */
    dmOpen(userIds: readonly string[]): Promise<HappyMessagingChannelId>;
    /** Joins a public channel from the browse list. */
    channelJoin(channelId: HappyMessagingChannelId): Promise<HappyMessagingChannelId>;
    channelLeave(channelId: HappyMessagingChannelId): void;
    /**
     * Renames a channel the reader may change, from its row, guarded by the
     * version the list holds; a refusal is the list's `failure`. The channel's
     * update brings the new name back.
     */
    channelRename(channelId: HappyMessagingChannelId, name: string): void;
    /** Marks everything in the channel read. */
    channelReadMark(channelId: HappyMessagingChannelId): void;
    /** Marks the channel to come back to, without changing what was read. */
    channelUnreadMark(channelId: HappyMessagingChannelId): void;
    channelNotifyUpdate(
        channelId: HappyMessagingChannelId,
        notify: HappyMessagingNotifyLevel,
    ): void;
    /** Takes a channel or direct message out of the sidebar, or puts it back. */
    channelHiddenUpdate(channelId: HappyMessagingChannelId, hidden: boolean): void;
    failureDismiss(): void;
    /**
     * The window's voice calls in its channels and direct messages, made the
     * first time it is asked for with the media engine it opens calls with.
     * Undefined on a server that has no calls.
     */
    calls(mediaOpen: HappyCallMediaOpen): HappyCallsStore | undefined;
    /**
     * One channel's or direct message's calls and recordings, which it plays
     * with the player `playerOpen` loads; undefined without calls.
     */
    callsHistory(
        channelId: HappyMessagingChannelId,
        playerOpen: HappyCallRecordingPlayerOpen,
    ): HappyCallsHistoryStore | undefined;
    [Symbol.dispose](): void;
}

/**
 * What an open channel's own store tells the list it already knows, so the
 * sidebar says it at once rather than after the next read. Server answers
 * only; nothing here is a guess.
 */
export interface HappyMessagingStoreWriter {
    joinedReceived(joined: HappyMessagingJoinedChannel): void;
    channelReceived(channel: HappyMessagingChannel): void;
    readReceived(channelId: HappyMessagingChannelId, read: HappyMessagingReadState): void;
    /**
     * Messages the open channel read past the newest it held. The list may
     * read the same news a moment later, already marked read by that channel.
     */
    messagesArrived(
        channelId: HappyMessagingChannelId,
        messages: readonly HappyMessagingMessage[],
    ): void;
    /** The reader is no longer in the channel, or it is archived. */
    channelGone(channelId: HappyMessagingChannelId): void;
}

export interface HappyMessagingStoreDeps {
    /** The server's own routes, over the connection's transport. */
    readonly request: HappyCloudRequest;
    /** Where the server serves channel icons from. */
    readonly endpoint: string;
    readonly sync: HappyAgentSync;
    /** The people on the server, as the connection holds them, and which one the reader is. */
    readonly team: () => HappyAgentTeamRoster;
    /**
     * A message from another person arrived in a channel or direct message
     * that notifies the reader: every message where it notifies of all, only
     * one naming the reader where it notifies of mentions, none where muted.
     * The reader's own @happy agent answering them notifies as a mention does.
     * Told once per read of the list that found it, never for the first read.
     */
    readonly messageArrived?: (channelId: HappyMessagingChannelId) => void;
    /**
     * A channel the reader was in is no longer theirs: they left it here, or
     * the list stopped holding it because they were removed, or it was
     * archived or deleted elsewhere. Told once, after the server said so, so
     * the owner can take it off screen and out of its navigation.
     */
    readonly channelRemoved?: (channelId: HappyMessagingChannelId) => void;
}

const NO_CHANNELS: readonly HappyMessagingJoinedChannel[] = [];
const NO_PEOPLE: ReadonlyMap<string, HappyMessagingPerson> = new Map();
const CHANNELS_PATH = "v0/messaging/channels";
/** How long a read of every public channel stands before `#` reads them again. */
const CHANNELS_PUBLIC_FRESH = 60_000;

export function happyMessagingChannelPath(channelId: HappyMessagingChannelId): string {
    return `${CHANNELS_PATH}/${encodeURIComponent(channelId)}`;
}

/** Whether a refusal is the server saying it has no such route or thing. */
export function happyMessagingMissing(error: unknown): boolean {
    return error instanceof HappyCloudRequestRefusal && error.status === 404;
}

/** A refused messaging act, in words about channels rather than the route's. */
export function happyMessagingRefusal(error: unknown): UserError {
    const refused = happyAgentUserError(error);
    if (!(error instanceof HappyCloudRequestRefusal)) return refused;
    if (error.status === 403)
        return new UserError(t().desktop.messaging.noPermission, refused.code, error);
    if (error.status === 409 && refused.code === "name_taken")
        return new UserError(t().desktop.messaging.channelNameTaken, refused.code, error);
    return refused;
}

/** The default channel first, then by name. */
function byName(left: HappyMessagingJoinedChannel, right: HappyMessagingJoinedChannel): number {
    return (
        Number(right.channel.isDefault) - Number(left.channel.isDefault) ||
        (left.channel.name ?? "").localeCompare(right.channel.name ?? "")
    );
}

function byRecent(left: HappyMessagingJoinedChannel, right: HappyMessagingJoinedChannel): number {
    const at = (joined: HappyMessagingJoinedChannel): number =>
        joined.channel.lastMessageAt ?? joined.channel.createdAt;
    return at(right) - at(left) || left.channel.id.localeCompare(right.channel.id);
}

/** Keep existing rows in place when a server update only changes their contents. */
function inSidebarOrder(
    previous: readonly HappyMessagingJoinedChannel[],
    entries: readonly HappyMessagingJoinedChannel[],
): HappyMessagingJoinedChannel[] {
    const remaining = new Map(entries.map((entry) => [entry.channel.id, entry]));
    const kept: HappyMessagingJoinedChannel[] = [];
    for (const { channel } of previous) {
        const entry = remaining.get(channel.id);
        if (entry) kept.push(entry);
        remaining.delete(channel.id);
    }
    return kept.concat([...remaining.values()]);
}

/**
 * Whether the list as just read holds news for the reader that the list
 * before it did not. The server counts only other people's messages as
 * unread, so a count that grew is one of theirs arriving.
 */
function arrivedIn(
    before: HappyMessagingJoinedChannel | undefined,
    after: HappyMessagingJoinedChannel,
): boolean {
    if (after.channel.archivedAt !== null || after.membership.notify === "none") return false;
    // A channel the reader was just added to counts from nothing.
    const seen = before?.read ?? { lastSeq: 0, unread: 0, mentions: 0 };
    if (after.read.lastSeq <= seen.lastSeq) return false;
    return after.membership.notify === "mentions"
        ? after.read.mentions > seen.mentions
        : after.read.unread > seen.unread;
}

/** The read state of a channel once everything in it is read. */
function readAll(read: HappyMessagingReadState): HappyMessagingReadState {
    const { firstMentionId: _mention, ...rest } = read;
    return { ...rest, readSeq: read.lastSeq, unread: 0, mentions: 0, markedUnread: false };
}

export function happyMessagingStoreCreate(deps: HappyMessagingStoreDeps): {
    readonly store: HappyMessagingStore;
    readonly writer: HappyMessagingStoreWriter;
} {
    let snapshot: HappyMessagingSnapshot = {
        status: "loading",
        channels: NO_CHANNELS,
        dms: NO_CHANNELS,
        hidden: NO_CHANNELS,
        people: NO_PEOPLE,
        channelCreate: false,
        owner: false,
        voiceCalls: false,
    };
    const listeners = new Set<() => void>();
    /** Every joined channel as last read or answered, by ID. */
    let joined = new Map<HappyMessagingChannelId, HappyMessagingJoinedChannel>();
    /**
     * Changes this window made and the server has not answered yet, laid over
     * what is read meanwhile so a read in flight never takes them back.
     */
    const pendingRead = new Map<HappyMessagingChannelId, HappyMessagingReadState>();
    const pendingMembership = new Map<HappyMessagingChannelId, HappyMessagingMembership>();
    const leaving = new Set<HappyMessagingChannelId>();
    /** The roster last projected into `people`, so an unchanged one keeps its map. */
    /** The newest message each channel has been heard for, so none is heard twice. */
    const heard = new Map<HappyMessagingChannelId, number>();
    const arrivalTell = (channelId: HappyMessagingChannelId, seq: number): void => {
        if (seq <= (heard.get(channelId) ?? 0)) return;
        heard.set(channelId, seq);
        deps.messageArrived?.(channelId);
    };
    let rosterSeen: HappyAgentTeamRoster | undefined;
    let callsStore: HappyCallsStore | undefined;
    const callsHistoryStores = new Map<HappyMessagingChannelId, HappyCallsHistoryStore>();
    /** Whether the server's flags turn voice calls on, as `GET /v0/config` last said. */
    let voiceCallsFlag = false;
    const callsAvailable = (): boolean =>
        !disposed && voiceCallsFlag && happyAgentHealthCapability(deps.sync.health(), "calls");
    /** Publishes whether calls are offered, and tells the calls store when that changes. */
    const voiceCallsPublish = (): void => {
        const available = callsAvailable();
        callsStore?.availableUpdate(available);
        if (!available && callsHistoryStores.size > 0) {
            // Their pages are no longer shown, and a recording playing stops.
            for (const history of callsHistoryStores.values()) history[Symbol.dispose]();
            callsHistoryStores.clear();
        }
        if (snapshot.voiceCalls !== available) publish({ voiceCalls: available });
    };
    let voiceCallsReading = false;
    let voiceCallsAgain = false;
    /** Reads the server's feature flags again; a failed read keeps what was known. */
    const voiceCallsRead = (): void => {
        if (disposed || listeners.size === 0) return;
        if (voiceCallsReading) {
            voiceCallsAgain = true;
            return;
        }
        voiceCallsReading = true;
        voiceCallsAgain = false;
        void deps
            .request("GET", "v0/config")
            .then(
                (answer) => {
                    if (disposed) return;
                    voiceCallsFlag = callsFeatureFlagRead(answer);
                    voiceCallsPublish();
                },
                () => undefined,
            )
            .finally(() => {
                voiceCallsReading = false;
                if (voiceCallsAgain) voiceCallsRead();
            });
    };
    let follow: AbortController | undefined;
    let reading = false;
    let readAgain = false;
    let disposed = false;

    const publish = (next: Partial<HappyMessagingSnapshot>): void => {
        snapshot = { ...snapshot, ...next };
        for (const listener of listeners) listener();
    };

    const peopleOf = (): Pick<HappyMessagingSnapshot, "people" | "viewerId"> => {
        const roster = deps.team();
        if (roster === rosterSeen)
            return {
                people: snapshot.people,
                ...(snapshot.viewerId === undefined ? {} : { viewerId: snapshot.viewerId }),
            };
        rosterSeen = roster;
        const people = new Map<string, HappyMessagingPerson>();
        for (const member of roster.members)
            people.set(member.id, {
                id: member.id,
                name: member.name,
                ...(member.imageUrl === undefined ? {} : { imageUrl: member.imageUrl }),
            });
        return {
            people: people.size === 0 ? NO_PEOPLE : people,
            ...(roster.viewerId === undefined ? {} : { viewerId: roster.viewerId }),
        };
    };

    /** The lists as the sidebar draws them, with this window's own changes applied. */
    const republish = (next: Partial<HappyMessagingSnapshot> = {}): void => {
        const channels: HappyMessagingJoinedChannel[] = [];
        const dms: HappyMessagingJoinedChannel[] = [];
        const hiddenChannels: HappyMessagingJoinedChannel[] = [];
        const hiddenDms: HappyMessagingJoinedChannel[] = [];
        for (const entry of joined.values()) {
            if (leaving.has(entry.channel.id) || entry.channel.archivedAt !== null) continue;
            const read = pendingRead.get(entry.channel.id);
            const membership = pendingMembership.get(entry.channel.id);
            const shown =
                read === undefined && membership === undefined
                    ? entry
                    : {
                          ...entry,
                          ...(read === undefined ? {} : { read }),
                          ...(membership === undefined ? {} : { membership }),
                      };
            const dm = entry.channel.kind === "dm";
            if (shown.membership.hidden) (dm ? hiddenDms : hiddenChannels).push(shown);
            else (dm ? dms : channels).push(shown);
        }
        channels.sort(byName);
        dms.sort(byRecent);
        const hidden = referencesPreserve(snapshot.hidden, [
            ...hiddenChannels.sort(byName),
            ...hiddenDms.sort(byRecent),
        ]);
        const { people, viewerId } = peopleOf();
        const kept = referencesPreserve(
            snapshot.channels,
            inSidebarOrder(snapshot.channels, channels),
        );
        const keptDms = referencesPreserve(snapshot.dms, inSidebarOrder(snapshot.dms, dms));
        const { viewerId: _viewer, ...rest } = snapshot;
        snapshot = {
            ...rest,
            ...(viewerId === undefined ? {} : { viewerId }),
            people,
            channels: kept.length === 0 ? NO_CHANNELS : kept,
            dms: keptDms.length === 0 ? NO_CHANNELS : keptDms,
            hidden: hidden.length === 0 ? NO_CHANNELS : hidden,
        };
        publish(next);
    };

    const permissionRead = async (): Promise<
        Pick<HappyMessagingSnapshot, "owner" | "channelCreate"> | undefined
    > => {
        try {
            const answer = messagingRecordOf(await deps.request("GET", "v0/permissions"));
            const granted = messagingListOf(answer?.granted);
            if (!answer) return undefined;
            const owner = answer.owner === true;
            return { owner, channelCreate: owner || granted.includes("messaging.channels.create") };
        } catch {
            return undefined;
        }
    };

    const listRead = async (): Promise<readonly HappyMessagingJoinedChannel[]> => {
        const answer = messagingRecordOf(await deps.request("GET", CHANNELS_PATH));
        const read: HappyMessagingJoinedChannel[] = [];
        for (const entry of messagingListOf(answer?.channels)) {
            const channel = messagingJoinedRead(entry, deps.endpoint);
            if (channel) read.push(channel);
        }
        return read;
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        readAgain = false;
        // Only a channel held before the read was asked for can be gone from
        // its answer: one joined meanwhile is simply newer than the read.
        const joinedAsked = joined;
        void Promise.all([listRead(), permissionRead()])
            .then(
                ([channels, permitted]) => {
                    if (disposed) return;
                    const arrived =
                        deps.messageArrived === undefined || snapshot.status !== "ready"
                            ? []
                            : channels.filter((entry) =>
                                  arrivedIn(joined.get(entry.channel.id), entry),
                              );
                    const listed = new Set(channels.map((entry) => entry.channel.id));
                    const removed =
                        snapshot.status !== "ready"
                            ? []
                            : [...joined.keys()].filter(
                                  (channelId) =>
                                      joinedAsked.has(channelId) && !listed.has(channelId),
                              );
                    joined = new Map(channels.map((entry) => [entry.channel.id, entry]));
                    const { error: _cleared, ...rest } = snapshot;
                    snapshot = rest;
                    republish({
                        status: "ready",
                        ...permitted,
                    });
                    for (const entry of arrived) arrivalTell(entry.channel.id, entry.read.lastSeq);
                    for (const channelId of removed) deps.channelRemoved?.(channelId);
                },
                (error: unknown) => {
                    if (disposed) return;
                    if (happyMessagingMissing(error)) {
                        joined = new Map();
                        republish({ status: "unavailable" });
                        return;
                    }
                    // A failed read keeps what was read; the first one says so.
                    publish({
                        error: happyAgentUserError(error),
                        ...(snapshot.status === "loading" ? { status: "ready" } : {}),
                    });
                },
            )
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    }

    const followStart = (): void => {
        if (follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: [...HAPPY_MESSAGING_EVENT_TYPES, "config.updated"],
            })) {
                const greeting = !greeted;
                greeted = true;
                // The first read was asked for as this subscription was installed.
                if (input.kind === "error" || (greeting && input.kind !== "update")) continue;
                if (input.kind === "update") {
                    const kind = input.update.kind;
                    if (kind !== "event" && kind !== "connected" && kind !== "state_lost") continue;
                    // The server's flags may have changed; the list has not.
                    if (kind === "event" && input.update.event.type === "config.updated") {
                        voiceCallsRead();
                        continue;
                    }
                }
                if (input.kind !== "update" || input.update.kind !== "event") voiceCallsRead();
                load();
            }
        })().catch(() => undefined);
    };

    const failed = (error: unknown): void => {
        if (disposed) return;
        publish({ failure: happyMessagingRefusal(error) });
    };

    const failureClear = (): void => {
        if (snapshot.failure === undefined) return;
        const { failure: _failure, ...rest } = snapshot;
        snapshot = rest;
    };

    const dialogUpdate = (dialog: HappyMessagingDialog | undefined): void => {
        if (dialog === undefined) {
            const { dialog: _closed, ...rest } = snapshot;
            snapshot = rest;
            publish({});
            return;
        }
        publish({ dialog });
    };

    /** Takes a channel the server answered as joined into the list. */
    const joinedTake = (entry: HappyMessagingJoinedChannel): void => {
        // Only the list says the last message: an answer without it changes nothing there.
        const lastMessage = entry.lastMessage ?? joined.get(entry.channel.id)?.lastMessage;
        joined = new Map(joined).set(
            entry.channel.id,
            entry.lastMessage === undefined && lastMessage !== undefined
                ? { ...entry, lastMessage }
                : entry,
        );
        leaving.delete(entry.channel.id);
    };

    /** Saves a dialog's act; its answer closes the dialog, its refusal is said in it. */
    const dialogSave = async (
        kind: "channelCreate" | "dmCreate",
        send: () => Promise<unknown>,
    ): Promise<HappyMessagingChannelId> => {
        if (disposed) throw new UserError(t().desktop.messaging.closed);
        if (snapshot.dialog?.kind === kind) dialogUpdate({ kind, saving: true });
        let entry: HappyMessagingJoinedChannel | undefined;
        try {
            entry = messagingJoinedRead(await send(), deps.endpoint);
            if (entry === undefined) throw new UserError(t().desktop.messaging.noChannel);
        } catch (error) {
            const refusal = happyMessagingRefusal(error);
            if (!disposed && snapshot.dialog?.kind === kind)
                dialogUpdate({ kind, saving: false, error: refusal });
            throw refusal;
        }
        if (!disposed) {
            joinedTake(entry);
            const { dialog, ...rest } = snapshot;
            snapshot = dialog?.kind === kind ? rest : snapshot;
            republish();
            load();
        }
        return entry.channel.id;
    };

    /** When every public channel was last read; 0 before the first read. */
    let channelsPublicReadAt = 0;
    let channelsPublicReading = false;
    /** Takes a read of every public channel as what `#` names. */
    const channelsPublicTake = (channels: readonly HappyMessagingChannel[]): void => {
        channelsPublicReadAt = Date.now();
        publish({
            channelsPublic: referencesPreserve(snapshot.channelsPublic ?? [], channels),
        });
    };
    const browseAnswerRead = (answer: unknown): readonly HappyMessagingChannel[] =>
        messagingListOf(messagingRecordOf(answer)?.channels)
            .flatMap((value) => {
                const channel = messagingChannelRead(value, deps.endpoint);
                return channel ? [channel] : [];
            })
            .sort((left, right) => (left.name ?? "").localeCompare(right.name ?? ""));

    const browseRead = (): void => {
        void deps.request("GET", `${CHANNELS_PATH}/browse`).then(
            (answer) => {
                if (disposed) return;
                const every = browseAnswerRead(answer);
                channelsPublicTake(every);
                const dialog = snapshot.dialog;
                if (dialog?.kind !== "browse") return;
                const channels = every.filter((channel) => !joined.has(channel.id));
                const { error: _cleared, ...rest } = dialog;
                dialogUpdate({
                    ...rest,
                    status: "ready",
                    channels: referencesPreserve(dialog.channels, channels),
                });
            },
            (error: unknown) => {
                const dialog = snapshot.dialog;
                if (disposed || dialog?.kind !== "browse") return;
                dialogUpdate({ ...dialog, status: "ready", error: happyMessagingRefusal(error) });
            },
        );
    };

    const joinedOf = (channelId: HappyMessagingChannelId) =>
        disposed ? undefined : joined.get(channelId);

    /** Sends one read mark, shown at once and taken back if refused. */
    const readSend = (
        channelId: HappyMessagingChannelId,
        shown: HappyMessagingReadState,
        send: () => Promise<unknown>,
    ): void => {
        failureClear();
        pendingRead.set(channelId, shown);
        republish();
        void send().then(
            (answer) => {
                if (pendingRead.get(channelId) === shown) pendingRead.delete(channelId);
                const read = messagingReadStateRead(messagingRecordOf(answer)?.read);
                const entry = joinedOf(channelId);
                if (entry && read) joined = new Map(joined).set(channelId, { ...entry, read });
                if (!disposed) republish();
            },
            (error: unknown) => {
                if (pendingRead.get(channelId) === shown) pendingRead.delete(channelId);
                if (disposed) return;
                republish();
                failed(error);
            },
        );
    };

    /** Sends one change to the reader's membership, shown at once and taken back if refused. */
    const membershipSend = (
        channelId: HappyMessagingChannelId,
        shown: HappyMessagingMembership,
        change: { readonly notify: HappyMessagingNotifyLevel } | { readonly hidden: boolean },
    ): void => {
        failureClear();
        pendingMembership.set(channelId, shown);
        republish();
        void deps
            .request("PATCH", `${happyMessagingChannelPath(channelId)}/membership`, {
                ...change,
                mutationId: crypto.randomUUID(),
            })
            .then(
                (answer) => {
                    if (pendingMembership.get(channelId) === shown)
                        pendingMembership.delete(channelId);
                    const membership = messagingMembershipRead(
                        messagingRecordOf(answer)?.membership,
                    );
                    const after = joinedOf(channelId);
                    if (after && membership)
                        joined = new Map(joined).set(channelId, { ...after, membership });
                    if (!disposed) republish();
                },
                (error: unknown) => {
                    if (pendingMembership.get(channelId) === shown)
                        pendingMembership.delete(channelId);
                    if (disposed) return;
                    republish();
                    failed(error);
                },
            );
    };

    const store: HappyMessagingStore = {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            if (listeners.size === 1) {
                followStart();
                // Subscribing during React's commit never publishes synchronously.
                queueMicrotask(load);
                queueMicrotask(voiceCallsRead);
                // What `#` names and channel links read as, ready before a `#` is typed.
                queueMicrotask(() => store.channelsPublicRead());
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listeners.delete(listener);
                if (listeners.size > 0) return;
                follow?.abort();
                follow = undefined;
            };
        },
        channelCreateOpen() {
            if (disposed || !snapshot.channelCreate) return;
            dialogUpdate({ kind: "channelCreate", saving: false });
        },
        dmCreateOpen() {
            if (disposed) return;
            dialogUpdate({ kind: "dmCreate", saving: false });
        },
        channelsPublicRead() {
            if (disposed || channelsPublicReading) return;
            if (Date.now() - channelsPublicReadAt < CHANNELS_PUBLIC_FRESH) return;
            channelsPublicReading = true;
            void deps
                .request("GET", `${CHANNELS_PATH}/browse`)
                .then(
                    (answer) => {
                        if (!disposed) channelsPublicTake(browseAnswerRead(answer));
                    },
                    // A failed read keeps what was known; the next `#` asks again.
                    () => undefined,
                )
                .finally(() => {
                    channelsPublicReading = false;
                });
        },
        browseOpen() {
            if (disposed) return;
            dialogUpdate({ kind: "browse", status: "loading", channels: [], joining: [] });
            browseRead();
        },
        messageForwardOpen(message, around) {
            if (
                disposed ||
                message.status === "deleted" ||
                message.service !== null ||
                !happyAgentHealthCapability(deps.sync.health(), "channelForwards")
            )
                return;
            const { pinned, recent, every } = happyMessagingChatsOrder(
                snapshot,
                happyAgentHealthCapability(deps.sync.health(), "agentForwards")
                    ? around
                    : { ...around, agents: [] },
            );
            const source = joined.get(message.channelId)?.channel;
            dialogUpdate({
                kind: "forward",
                forwarding: {
                    message,
                    from: message.forwardedFrom ?? {
                        authorUserId: message.authorUserId,
                        agent: message.agent,
                        createdAt: message.createdAt,
                        // The server names a public channel only.
                        origin:
                            source?.kind === "channel" && source.visibility === "public"
                                ? { channelId: message.channelId, messageId: message.id }
                                : null,
                    },
                },
                openedAt: Date.now(),
                pinned,
                recent,
                every,
                query: "",
                activeIndex: 0,
            });
        },
        messageForwardQueryUpdate(query) {
            const { dialog } = snapshot;
            if (disposed || dialog?.kind !== "forward" || dialog.query === query) return;
            dialogUpdate({ ...dialog, query, activeIndex: 0 });
        },
        messageForwardActiveIndexUpdate(activeIndex) {
            const { dialog } = snapshot;
            if (disposed || dialog?.kind !== "forward" || dialog.activeIndex === activeIndex)
                return;
            dialogUpdate({ ...dialog, activeIndex });
        },
        async messageForwardPersonChoose(userId) {
            const { dialog } = snapshot;
            if (disposed || dialog?.kind !== "forward") return undefined;
            // One at a time: the first asked for is the one it opens.
            if (dialog.person !== undefined && dialog.person.error === undefined) return undefined;
            const { forwarding } = dialog;
            /** This dialog, while it is still the one open. */
            const current = () =>
                snapshot.dialog?.kind === "forward" && snapshot.dialog.forwarding === forwarding
                    ? snapshot.dialog
                    : undefined;
            dialogUpdate({ ...dialog, person: { userId } });
            try {
                const channelId = await store.dmOpen([userId]);
                if (current() === undefined) return undefined;
                dialogUpdate(undefined);
                return channelId;
            } catch (error) {
                const open = current();
                if (!disposed && open)
                    dialogUpdate({
                        ...open,
                        person: { userId, error: happyMessagingRefusal(error) },
                    });
                return undefined;
            }
        },
        dialogClose() {
            if (disposed || snapshot.dialog === undefined) return;
            dialogUpdate(undefined);
        },
        channelCreate(draft) {
            const name = happyMessagingChannelNameFinish(draft.name);
            const mutationId = crypto.randomUUID();
            return dialogSave("channelCreate", () => {
                if (name === "") throw new UserError(t().desktop.messaging.channelNameEmpty);
                return deps.request("POST", CHANNELS_PATH, {
                    name,
                    topic: draft.topic.trim(),
                    visibility: draft.visibility,
                    ...(draft.userIds.length === 0 ? {} : { userIds: draft.userIds }),
                    mutationId,
                });
            });
        },
        dmOpen(userIds) {
            const viewerId = snapshot.viewerId;
            const others = [...new Set(userIds)].filter((id) => id !== viewerId);
            return dialogSave("dmCreate", () => {
                if (others.length === 0) throw new UserError(t().desktop.messaging.pickSomeone);
                if (others.length + 1 > HAPPY_MESSAGING_DM_PEOPLE_LIMIT)
                    throw new UserError(
                        t().desktop.messaging.dmMax({
                            max: String(HAPPY_MESSAGING_DM_PEOPLE_LIMIT),
                        }),
                    );
                return deps.request("POST", "v0/messaging/dms", { userIds: others });
            });
        },
        async channelJoin(channelId) {
            if (disposed) throw new UserError(t().desktop.messaging.closed);
            /** Changes the browse list, while it is the dialog open. */
            const browseUpdate = (
                change: (dialog: HappyMessagingBrowse) => HappyMessagingBrowse,
            ) => {
                const dialog = snapshot.dialog;
                if (dialog?.kind === "browse") dialogUpdate(change(dialog));
            };
            browseUpdate(({ error: _cleared, ...dialog }) => ({
                ...dialog,
                joining: [...dialog.joining, channelId],
            }));
            const done = (error?: UserError): void =>
                browseUpdate((dialog) => ({
                    ...dialog,
                    joining: dialog.joining.filter((id) => id !== channelId),
                    channels:
                        error === undefined
                            ? dialog.channels.filter((channel) => channel.id !== channelId)
                            : dialog.channels,
                    ...(error === undefined ? {} : { error }),
                }));
            let entry: HappyMessagingJoinedChannel | undefined;
            try {
                entry = messagingJoinedRead(
                    await deps.request("POST", `${happyMessagingChannelPath(channelId)}/join`),
                    deps.endpoint,
                );
                if (entry === undefined) throw new UserError(t().desktop.messaging.noChannel);
            } catch (error) {
                const refusal = happyMessagingRefusal(error);
                if (!disposed) done(refusal);
                throw refusal;
            }
            if (!disposed) {
                joinedTake(entry);
                done();
                republish();
            }
            return entry.channel.id;
        },
        channelLeave(channelId) {
            const entry = joinedOf(channelId);
            if (entry === undefined || entry.channel.kind === "dm" || leaving.has(channelId))
                return;
            failureClear();
            leaving.add(channelId);
            republish();
            void deps.request("POST", `${happyMessagingChannelPath(channelId)}/leave`).then(
                () => {
                    if (disposed) return;
                    const held = joined.has(channelId);
                    const next = new Map(joined);
                    next.delete(channelId);
                    joined = next;
                    leaving.delete(channelId);
                    republish();
                    if (held) deps.channelRemoved?.(channelId);
                },
                (error: unknown) => {
                    leaving.delete(channelId);
                    if (disposed) return;
                    republish();
                    failed(error);
                },
            );
        },
        channelRename(channelId, name) {
            const entry = joinedOf(channelId);
            const finished = happyMessagingChannelNameFinish(name);
            if (entry === undefined || entry.channel.kind !== "channel") return;
            if (finished === "" || finished === entry.channel.name) return;
            failureClear();
            void deps
                .request(
                    "PATCH",
                    happyMessagingChannelPath(channelId),
                    { name: finished, mutationId: crypto.randomUUID() },
                    { "if-match": entry.channel.version },
                )
                .then((answer) => {
                    if (disposed) return;
                    const channel = messagingChannelRead(
                        messagingRecordOf(answer)?.channel,
                        deps.endpoint,
                    );
                    if (channel !== undefined) writer.channelReceived(channel);
                }, failed);
        },
        channelReadMark(channelId) {
            const entry = joinedOf(channelId);
            if (entry === undefined) return;
            const read = pendingRead.get(channelId) ?? entry.read;
            readSend(channelId, readAll(read), () =>
                deps.request("POST", `${happyMessagingChannelPath(channelId)}/read`, {
                    seq: entry.channel.lastSeq,
                }),
            );
        },
        channelUnreadMark(channelId) {
            const entry = joinedOf(channelId);
            if (entry === undefined) return;
            const read = pendingRead.get(channelId) ?? entry.read;
            readSend(channelId, { ...read, markedUnread: true }, () =>
                deps.request("POST", `${happyMessagingChannelPath(channelId)}/unread`, {}),
            );
        },
        channelNotifyUpdate(channelId, notify) {
            const entry = joinedOf(channelId);
            if (entry === undefined) return;
            const current = pendingMembership.get(channelId) ?? entry.membership;
            if (current.notify === notify) return;
            membershipSend(channelId, { ...current, notify }, { notify });
        },
        channelHiddenUpdate(channelId, hidden) {
            const entry = joinedOf(channelId);
            if (entry === undefined) return;
            const current = pendingMembership.get(channelId) ?? entry.membership;
            if (current.hidden === hidden) return;
            membershipSend(channelId, { ...current, hidden }, { hidden });
        },
        failureDismiss() {
            if (disposed || snapshot.failure === undefined) return;
            failureClear();
            publish({});
        },
        calls(mediaOpen) {
            if (disposed) return undefined;
            // Once made, the store stays: with calls turned off it only lets a call going on end.
            if (callsStore === undefined && !callsAvailable()) return undefined;
            return (callsStore ??= happyCallsStoreCreate({
                request: deps.request,
                sync: deps.sync,
                team: deps.team,
                mediaOpen,
                channelKind: (channelId) =>
                    [...snapshot.channels, ...snapshot.dms, ...snapshot.hidden].find(
                        ({ channel }) => channel.id === channelId,
                    )?.channel.kind,
            }));
        },
        callsHistory(channelId, playerOpen) {
            if (!callsAvailable()) return undefined;
            let history = callsHistoryStores.get(channelId);
            if (!history) {
                history = happyCallsHistoryStoreCreate({
                    channelId,
                    request: deps.request,
                    sync: deps.sync,
                    playerOpen,
                });
                callsHistoryStores.set(channelId, history);
            }
            return history;
        },
        [Symbol.dispose]() {
            callsStore?.[Symbol.dispose]();
            callsStore = undefined;
            for (const history of callsHistoryStores.values()) history[Symbol.dispose]();
            callsHistoryStores.clear();
            disposed = true;
            follow?.abort();
            follow = undefined;
            listeners.clear();
        },
    };

    const writer: HappyMessagingStoreWriter = {
        joinedReceived(entry) {
            if (disposed) return;
            joinedTake(entry);
            republish();
        },
        channelReceived(channel) {
            const entry = joinedOf(channel.id);
            if (entry === undefined || entry.channel === channel) return;
            joined = new Map(joined).set(channel.id, { ...entry, channel });
            republish();
        },
        readReceived(channelId, read) {
            const entry = joinedOf(channelId);
            if (entry === undefined) return;
            joined = new Map(joined).set(channelId, { ...entry, read });
            republish();
        },
        messagesArrived(channelId, messages) {
            const entry = joinedOf(channelId);
            const viewerId = deps.team().viewerId;
            if (entry === undefined || viewerId === undefined) return;
            const notify = (pendingMembership.get(channelId) ?? entry.membership).notify;
            if (notify === "none") return;
            let seq = 0;
            for (const message of messages)
                if (
                    message.service === null &&
                    // The reader's own agent answering them is news to them.
                    (message.authorUserId !== viewerId || message.agent !== null) &&
                    (notify === "all" ||
                        message.mentions.includes(viewerId) ||
                        message.mentionsChannel ||
                        message.agent?.ownerUserId === viewerId)
                )
                    seq = Math.max(seq, message.seq);
            if (seq > 0) arrivalTell(channelId, seq);
        },
        channelGone(channelId) {
            if (!joinedOf(channelId)) return;
            const next = new Map(joined);
            next.delete(channelId);
            joined = next;
            republish();
            deps.channelRemoved?.(channelId);
        },
    };
    return { store, writer };
}

const INERT_SNAPSHOT: HappyMessagingSnapshot = {
    status: "unavailable",
    channels: NO_CHANNELS,
    dms: NO_CHANNELS,
    hidden: NO_CHANNELS,
    people: NO_PEOPLE,
    channelCreate: false,
    owner: false,
    voiceCalls: false,
};

/** Where there is no messaging: it never reads and never changes. */
export const happyMessagingStoreNoop: HappyMessagingStore = {
    get: () => INERT_SNAPSHOT,
    subscribe: () => () => undefined,
    channelCreateOpen: () => undefined,
    dmCreateOpen: () => undefined,
    browseOpen: () => undefined,
    channelsPublicRead: () => undefined,
    messageForwardOpen: () => undefined,
    messageForwardQueryUpdate: () => undefined,
    messageForwardActiveIndexUpdate: () => undefined,
    messageForwardPersonChoose: () => Promise.resolve(undefined),
    dialogClose: () => undefined,
    channelCreate: () => Promise.reject(new UserError(t().desktop.messaging.unavailable)),
    dmOpen: () => Promise.reject(new UserError(t().desktop.messaging.unavailable)),
    channelJoin: () => Promise.reject(new UserError(t().desktop.messaging.unavailable)),
    channelLeave: () => undefined,
    channelRename: () => undefined,
    channelReadMark: () => undefined,
    channelUnreadMark: () => undefined,
    channelNotifyUpdate: () => undefined,
    channelHiddenUpdate: () => undefined,
    failureDismiss: () => undefined,
    calls: () => undefined,
    callsHistory: () => undefined,
    [Symbol.dispose]: () => undefined,
};
