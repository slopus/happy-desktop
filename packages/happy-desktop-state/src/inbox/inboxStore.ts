import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { TaskLost } from "../happyAgentConnection/types.js";
import type { UserError } from "../types.js";

/*
 * The reader's inbox: what concerns them directly, the Activity page's "For
 * you" (docs/sidebar-folders-mentions-presence.md, 12; API.md, "Activity inbox").
 */

/** Where an entry happened: an agent's conversation or a channel's. */
export type HappyInboxConversation =
    | {
          readonly kind: "agent";
          readonly agentId: string;
          readonly taskId: string | null;
          readonly botId: string | null;
          readonly automatonId: string | null;
      }
    | { readonly kind: "channel"; readonly channelId: string };

/** A question on a quest's board that asks the reader, with its post's title. */
export interface HappyInboxQuestion {
    readonly questId: string;
    readonly nodeId: string;
    readonly postId: string;
    /** The comment that asks; null when the post does. */
    readonly commentId: string | null;
    readonly title: string;
}

export interface HappyInboxEntry {
    readonly id: string;
    readonly kind: "mention" | "reaction" | "pin" | "folder_shared";
    /** Who did it: a person, or an agent. */
    readonly actor: {
        readonly kind: "user" | "agent";
        readonly id: string;
        /** An agent the reader may not see; its `id` names nobody. */
        readonly hidden?: true;
    };
    /** `null` for a folder shared. */
    readonly conversation: HappyInboxConversation | null;
    /** The message it is about, where there is one. */
    readonly messageId: string | null;
    /** A reaction's emoji. */
    readonly emoji: string | null;
    /** A shared folder. */
    readonly folderId: string | null;
    /**
     * A question in a quest. Its kind is `mention`, of the quest's conversation,
     * as older apps read it; one with this opens the post instead.
     */
    readonly quest?: HappyInboxQuestion;
    /** The message's first 200 characters, taken when the entry was written. */
    readonly excerpt: string | null;
    readonly createdAt: number;
    /** The server holds it read, or is being asked to. */
    readonly read: boolean;
}

export interface HappyInboxSnapshot {
    readonly status: "loading" | "ready";
    /** Newest first. */
    readonly entries: readonly HappyInboxEntry[];
    /** How many are unread, as the server counts them (up to 99), less those being read. */
    readonly unread: number;
    /** Older entries exist beyond the last one held. */
    readonly hasMore: boolean;
    readonly loadingMore: boolean;
    /** Why reading the inbox, or marking it read, did not go through. */
    readonly failure?: UserError;
}

export interface HappyInboxStore {
    get(): HappyInboxSnapshot;
    subscribe(listener: () => void): () => void;
    /** Reads the next older page. */
    olderLoad(): void;
    /** Marks these entries read, as opening them does. */
    entriesRead(entryIds: readonly string[]): void;
    /** Marks everything read. */
    allRead(): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

const ENTRIES_NONE: readonly HappyInboxEntry[] = [];
const EVENTS = ["inbox.created", "inbox.updated"] as const;
const PAGE = 50;
const RETRIES = 3;
/** How long one read request may take before it is given up and the inbox read again. */
const WRITE_DEADLINE_MS = 10_000;
/** The most pages one reread reads to cover what is held: the server keeps 1,000 entries. */
const REREAD_PAGES = 20;
/** The server counts unread entries up to this. */
const UNREAD_MOST = 99;
const KINDS = new Set(["mention", "reaction", "pin", "folder_shared"]);
const noop = () => undefined;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const stringOrNull = (value: unknown): string | null => (typeof value === "string" ? value : null);

function conversationRead(value: unknown): HappyInboxConversation | null | undefined {
    if (value === null) return null;
    const conversation = recordOf(value);
    if (conversation?.kind === "agent" && typeof conversation.agentId === "string")
        return {
            kind: "agent",
            agentId: conversation.agentId,
            taskId: stringOrNull(conversation.taskId),
            botId: stringOrNull(conversation.botId),
            automatonId: stringOrNull(conversation.automatonId),
        };
    if (conversation?.kind === "channel" && typeof conversation.channelId === "string")
        return { kind: "channel", channelId: conversation.channelId };
    return undefined;
}

function questionRead(value: unknown): HappyInboxQuestion | undefined {
    const quest = recordOf(value);
    if (
        typeof quest?.questId !== "string" ||
        typeof quest.nodeId !== "string" ||
        typeof quest.postId !== "string"
    )
        return undefined;
    return {
        questId: quest.questId,
        nodeId: quest.nodeId,
        postId: quest.postId,
        commentId: stringOrNull(quest.commentId),
        title: stringOrNull(quest.title) ?? "",
    };
}

/** One entry as the server sends it, or `undefined` for anything this build does not know. */
function entryRead(value: unknown): HappyInboxEntry | undefined {
    const entry = recordOf(value);
    const actor = recordOf(entry?.actor);
    if (
        entry === undefined ||
        typeof entry.id !== "string" ||
        typeof entry.kind !== "string" ||
        !KINDS.has(entry.kind) ||
        typeof entry.createdAt !== "number" ||
        (actor?.kind !== "user" && actor?.kind !== "agent") ||
        typeof actor.id !== "string"
    )
        return undefined;
    const conversation = conversationRead(entry.conversation);
    if (conversation === undefined) return undefined;
    const quest = questionRead(entry.quest);
    return {
        id: entry.id,
        kind: entry.kind as HappyInboxEntry["kind"],
        actor: {
            kind: actor.kind,
            id: actor.id,
            ...(actor.hidden === true ? { hidden: true as const } : {}),
        },
        conversation,
        messageId: stringOrNull(entry.messageId),
        emoji: stringOrNull(entry.emoji),
        folderId: stringOrNull(entry.folderId),
        ...(quest === undefined ? {} : { quest }),
        excerpt: stringOrNull(entry.excerpt),
        createdAt: entry.createdAt,
        read: typeof entry.readAt === "number",
    };
}

interface InboxPage {
    readonly entries: readonly HappyInboxEntry[];
    readonly unread: number;
    readonly nextBefore: string | null;
}

function pageRead(value: unknown): InboxPage | undefined {
    const page = recordOf(value);
    if (!Array.isArray(page?.entries) || typeof page.unread !== "number") return undefined;
    return {
        entries: page.entries.flatMap((entry) => entryRead(entry) ?? []),
        unread: page.unread,
        nextBefore: stringOrNull(page.nextBefore),
    };
}

function pause(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const timer = setTimeout(finish, milliseconds);
        signal.addEventListener("abort", finish, { once: true });
        function finish() {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        }
    });
}

/** Whether an entry is about this task, or about the quest it is. */
const entryOf = ({ conversation, quest }: HappyInboxEntry, task: TaskLost): boolean =>
    (conversation?.kind === "agent" && conversation.taskId === task.taskId) ||
    (task.agentId !== undefined &&
        (quest?.questId === task.agentId ||
            (conversation?.kind === "agent" && conversation.agentId === task.agentId)));

const newestFirst = (left: HappyInboxEntry, right: HappyInboxEntry): number =>
    right.createdAt - left.createdAt || (right.id < left.id ? -1 : right.id > left.id ? 1 : 0);

/**
 * The reader's inbox, kept live while something shows it or counts it.
 *
 * The constructor opens nothing. The first subscriber follows `inbox.created`
 * and `inbox.updated`. The server's list is read on the follow's bootstrap,
 * on a reconcile after a gap, on every `inbox.updated` (which says only a
 * count) and after each of this store's own reads settles; a reread covers as
 * many pages as are held, so an entry read or taken back further down goes
 * too. It is read again as well when a task may not be the reader's any more,
 * and what is about one that went goes at once. A created entry joins the list and its count as it arrives, and stays
 * across a reread that started before it. Marking read shows at once; the
 * reads are sent one at a time, each with one mutation id across its retries
 * (a "read all" is never retried, since a retry would read what arrived
 * since), each given up after a deadline.
 */
export function happyInboxStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
}): HappyInboxStore & {
    /** Private input: this task is not the reader's any more, or, for `null`, some may not be. */
    taskAccessChanged(lost: TaskLost | null): void;
} {
    const { request, sync } = deps;
    const listeners = new Set<() => void>();
    /** The entries as the server holds them, newest first. */
    let held: readonly HappyInboxEntry[] = ENTRIES_NONE;
    let unread = 0;
    /** The server gave the count since the list was read, so what goes from the list is out of it already. */
    let counted = false;
    let nextBefore: string | null = null;
    let status: HappyInboxSnapshot["status"] = "loading";
    let loadingMore = false;
    let failure: UserError | undefined;
    /** Entries being marked read, shown read until their request settles. */
    const reading = new Set<string>();
    /** Reads waiting to be sent, oldest first; one is sent at a time. */
    let writes: { readonly entryIds: readonly string[]; readonly all: boolean }[] = [];
    let writing = false;
    /** Entries heard created, and read for certain, while a reread was under way. */
    const heardSince = new Map<string, HappyInboxEntry>();
    const readSince = new Set<string>();
    /** Tasks lost while a reread was under way, whose answer may still name them. */
    let lostSince: readonly TaskLost[] = [];
    let snapshot: HappyInboxSnapshot = {
        status,
        entries: ENTRIES_NONE,
        unread: 0,
        hasMore: false,
        loadingMore: false,
    };
    let following: AbortController | undefined;
    let rereading: AbortSignal | undefined;
    let refresh = false;
    /** Bumped by every reread adopted, so an older page read across one is let go. */
    let generation = 0;
    const life = new AbortController();

    const publish = (): void => {
        // Unchanged entries keep their identity, so the rows that show them do not redraw.
        const before = new Map(snapshot.entries.map((entry) => [entry.id, entry]));
        let pending = 0;
        const entries = held.map((entry) => {
            const overlaid = !entry.read && reading.has(entry.id);
            if (overlaid) pending += 1;
            const shown = overlaid ? { ...entry, read: true } : entry;
            const was = before.get(entry.id);
            return was !== undefined &&
                was.read === shown.read &&
                was.createdAt === shown.createdAt &&
                was.excerpt === shown.excerpt
                ? was
                : shown;
        });
        const next: HappyInboxSnapshot = {
            status,
            entries: entries.length === 0 ? ENTRIES_NONE : entries,
            unread: Math.max(0, unread - pending),
            hasMore: nextBefore !== null,
            loadingMore,
            ...(failure ? { failure } : {}),
        };
        if (
            next.status === snapshot.status &&
            next.unread === snapshot.unread &&
            next.hasMore === snapshot.hasMore &&
            next.loadingMore === snapshot.loadingMore &&
            next.failure === snapshot.failure &&
            next.entries.length === snapshot.entries.length &&
            next.entries.every((entry, index) => entry === snapshot.entries[index])
        )
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const get = async (path: string, signal: AbortSignal): Promise<InboxPage | undefined> =>
        pageRead(await request("GET", path, undefined, undefined, signal));

    /**
     * Reads the server's list as far as it is held, at least its newest page,
     * and takes it whole: what was read or taken back anywhere in it shows so.
     * What was heard created or read for certain while it was read is kept.
     */
    const readAll = async (signal: AbortSignal): Promise<void> => {
        const want = Math.max(held.length, 1);
        heardSince.clear();
        readSince.clear();
        lostSince = [];
        const entries: HappyInboxEntry[] = [];
        let count = 0;
        let before: string | null = null;
        for (let page = 0; page < REREAD_PAGES; page += 1) {
            const path: string =
                before === null
                    ? `v0/inbox?limit=${String(PAGE)}`
                    : `v0/inbox?before=${encodeURIComponent(before)}&limit=${String(PAGE)}`;
            const read = await get(path, signal);
            if (read === undefined) throw new Error("The inbox could not be read.");
            if (page === 0) count = read.unread;
            entries.push(...read.entries);
            before = read.nextBefore;
            if (before === null || entries.length >= want) break;
        }
        if (signal.aborted) return;
        const known = new Set(entries.map((entry) => entry.id));
        const heard = [...heardSince.values()].filter((entry) => !known.has(entry.id));
        const lost = lostSince;
        held = [...heard, ...entries]
            .filter((entry) => !lost.some((task) => entryOf(entry, task)))
            .map((entry) =>
                !entry.read && readSince.has(entry.id) ? { ...entry, read: true } : entry,
            )
            .sort(newestFirst);
        const readLate = entries.filter((entry) => !entry.read && readSince.has(entry.id)).length;
        unread = Math.min(
            UNREAD_MOST,
            Math.max(0, count + heard.filter((entry) => !entry.read).length - readLate),
        );
        nextBefore = before;
        status = "ready";
        generation += 1;
        counted = false;
        heardSince.clear();
        readSince.clear();
    };

    /** Reads the list, and again for every hint heard while a read was under way. */
    const reread = (signal: AbortSignal): void => {
        refresh = true;
        if (rereading === signal) return;
        rereading = signal;
        void (async () => {
            try {
                while (!signal.aborted && refresh) {
                    refresh = false;
                    await happyAgentSyncRead(signal, () => readAll(signal), noop);
                    if (signal.aborted) return;
                    publish();
                }
            } finally {
                if (rereading === signal) rereading = undefined;
            }
        })().catch(noop);
    };

    /** Reads the list again where something follows it. */
    const hint = (): void => {
        if (following !== undefined) reread(following.signal);
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (signal.aborted) return;
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                reread(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) reread(signal);
                dropped = false;
            } else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                const payload = recordOf(event.payload);
                if (event.type === "inbox.created") {
                    const entry = entryRead(payload?.entry);
                    if (entry === undefined || held.some((known) => known.id === entry.id))
                        continue;
                    if (rereading !== undefined) heardSince.set(entry.id, entry);
                    held = [...held, entry].sort(newestFirst);
                    if (!entry.read) unread = Math.min(UNREAD_MOST, unread + 1);
                    publish();
                } else if (event.type === "inbox.updated") {
                    // It says only the count: which entries were read, or
                    // taken back, here or elsewhere, is read again.
                    if (typeof payload?.unread === "number") {
                        unread = payload.unread;
                        counted = true;
                    }
                    publish();
                    reread(signal);
                }
            }
        }
    };

    const olderLoad = (): void => {
        const signal = following?.signal;
        if (signal === undefined || loadingMore || nextBefore === null || status !== "ready")
            return;
        const before = nextBefore;
        const at = generation;
        loadingMore = true;
        publish();
        void (async () => {
            try {
                const page = await get(
                    `v0/inbox?before=${encodeURIComponent(before)}&limit=${String(PAGE)}`,
                    signal,
                );
                // A reread adopted meanwhile decides what follows what it holds.
                if (signal.aborted || page === undefined || at !== generation) return;
                const known = new Set(held.map((entry) => entry.id));
                held = [...held, ...page.entries.filter((entry) => !known.has(entry.id))];
                nextBefore = page.nextBefore;
            } catch (error) {
                if (!signal.aborted) failure = happyAgentUserError(error);
            } finally {
                loadingMore = false;
                if (!signal.aborted) publish();
            }
        })();
    };

    /** Sends the waiting reads, one at a time. */
    const writePump = (): void => {
        if (writing) return;
        writing = true;
        void (async () => {
            try {
                while (writes.length > 0 && !life.signal.aborted) {
                    const write = writes[0]!;
                    const mutationId = deps.idCreate();
                    const body = write.all
                        ? { all: true, mutationId }
                        : { entryIds: write.entryIds, mutationId };
                    let error: unknown;
                    // "Read all" goes once: sent again after an answer that was
                    // lost, it would read what arrived since.
                    const attempts = write.all ? 1 : RETRIES;
                    for (let attempt = 0; attempt < attempts; attempt += 1) {
                        try {
                            await request(
                                "POST",
                                "v0/inbox/read",
                                body,
                                undefined,
                                AbortSignal.any([
                                    life.signal,
                                    AbortSignal.timeout(WRITE_DEADLINE_MS),
                                ]),
                            );
                            error = undefined;
                            break;
                        } catch (caught) {
                            error = caught;
                            if (life.signal.aborted || caught instanceof HappyCloudRequestRefusal)
                                break;
                            if (attempt + 1 < attempts)
                                await pause(500 * 2 ** attempt, life.signal);
                        }
                    }
                    if (life.signal.aborted) return;
                    writes = writes.slice(1);
                    for (const id of write.entryIds) reading.delete(id);
                    if (error === undefined) {
                        // Read for certain: shown so, and kept so across a reread under way.
                        const read = new Set(write.entryIds);
                        held = held.map((entry) =>
                            !entry.read && read.has(entry.id) ? { ...entry, read: true } : entry,
                        );
                        if (rereading !== undefined) for (const id of read) readSince.add(id);
                    } else failure = happyAgentUserError(error);
                    publish();
                    // The count, and anything read further down, is the server's to say.
                    hint();
                }
            } finally {
                writing = false;
            }
        })();
    };

    const entriesRead = (entryIds: readonly string[]): void => {
        if (life.signal.aborted) return;
        const ids = entryIds.filter(
            (id) => !reading.has(id) && held.some((entry) => entry.id === id && !entry.read),
        );
        if (ids.length === 0) return;
        for (const id of ids) reading.add(id);
        writes = [...writes, { entryIds: ids, all: false }];
        publish();
        writePump();
    };

    const allRead = (): void => {
        if (life.signal.aborted || (unread === 0 && held.every((entry) => entry.read))) return;
        // What is held now shows read at once; the count past it is the server's.
        const ids = held.filter((entry) => !entry.read).map((entry) => entry.id);
        for (const id of ids) reading.add(id);
        writes = [...writes, { entryIds: ids, all: true }];
        publish();
        writePump();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (following === undefined) {
                following = new AbortController();
                // Following answers at once with a bootstrap or a reconcile,
                // which reads the list.
                // One signal throughout, so a hint joins the reread already going.
                void followLoop(following.signal).catch(noop);
            } else {
                // The badge keeps it followed; opening the page asks once more,
                // for what left it without an event.
                hint();
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
            };
        },
        olderLoad,
        entriesRead,
        allRead,
        taskAccessChanged(lost) {
            if (life.signal.aborted) return;
            if (lost !== null) {
                const gone = held.filter((entry) => entryOf(entry, lost));
                held = held.filter((entry) => !entryOf(entry, lost));
                lostSince = [...lostSince, lost];
                // An older page on its way may still name it.
                generation += 1;
                if (!counted)
                    unread = Math.max(0, unread - gone.filter((entry) => !entry.read).length);
            }
            if (following === undefined) {
                // Nobody looks: it is read before it is shown again.
                held = ENTRIES_NONE;
                unread = 0;
                nextBefore = null;
                status = "loading";
            }
            publish();
            // The rest, and the count, is the server's to say.
            hint();
        },
        failureDismiss() {
            if (failure === undefined) return;
            failure = undefined;
            publish();
        },
        [Symbol.dispose]() {
            life.abort();
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
