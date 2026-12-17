import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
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

export interface HappyInboxEntry {
    readonly id: string;
    readonly kind: "mention" | "reaction" | "pin" | "folder_shared";
    /** Who did it: a person, or an agent. */
    readonly actor: { readonly kind: "user" | "agent"; readonly id: string };
    /** `null` for a folder shared. */
    readonly conversation: HappyInboxConversation | null;
    /** The message it is about, where there is one. */
    readonly messageId: string | null;
    /** A reaction's emoji. */
    readonly emoji: string | null;
    /** A shared folder. */
    readonly folderId: string | null;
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
    return {
        id: entry.id,
        kind: entry.kind as HappyInboxEntry["kind"],
        actor: { kind: actor.kind, id: actor.id },
        conversation,
        messageId: stringOrNull(entry.messageId),
        emoji: stringOrNull(entry.emoji),
        folderId: stringOrNull(entry.folderId),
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

const newestFirst = (left: HappyInboxEntry, right: HappyInboxEntry): number =>
    right.createdAt - left.createdAt || (right.id < left.id ? -1 : right.id > left.id ? 1 : 0);

/**
 * The reader's inbox, kept live while something shows it or counts it.
 *
 * The constructor opens nothing. The first subscriber follows `inbox.created`
 * and `inbox.updated`, and reads the newest page on the follow's bootstrap,
 * on a reconcile after a gap, and when an `inbox.updated` it did not cause
 * says entries changed elsewhere (a conversation read past them). A created
 * entry joins the list and its count as it arrives. Marking read shows at
 * once and sends one request with one mutation id across its retries; the
 * server's answer gives the count.
 */
export function happyInboxStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
}): HappyInboxStore {
    const { request, sync } = deps;
    const listeners = new Set<() => void>();
    /** The entries as the server holds them, newest first. */
    let held: readonly HappyInboxEntry[] = ENTRIES_NONE;
    let unread = 0;
    let nextBefore: string | null = null;
    let status: HappyInboxSnapshot["status"] = "loading";
    let loadingMore = false;
    let failure: UserError | undefined;
    /** Entries being marked read, and whether everything is. */
    const reading = new Set<string>();
    let readingAll = 0;
    /** The mutation ids of this store's own reads, whose `inbox.updated` needs no reread. */
    const own = new Set<string>();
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
    /** Bumped by every newest-page read, so an older page read across one is let go. */
    let generation = 0;
    const life = new AbortController();

    const publish = (): void => {
        // Unchanged entries keep their identity, so the rows that show them do not redraw.
        const before = new Map(snapshot.entries.map((entry) => [entry.id, entry]));
        const entries = held.map((entry) => {
            const read = entry.read || readingAll > 0 || reading.has(entry.id);
            const shown = read === entry.read ? entry : { ...entry, read };
            const was = before.get(entry.id);
            return was !== undefined &&
                was.read === shown.read &&
                was.createdAt === shown.createdAt &&
                was.excerpt === shown.excerpt
                ? was
                : shown;
        });
        const pendingUnread =
            readingAll > 0
                ? unread
                : held.filter((entry) => !entry.read && reading.has(entry.id)).length;
        const next: HappyInboxSnapshot = {
            status,
            entries: entries.length === 0 ? ENTRIES_NONE : entries,
            unread: Math.max(0, unread - pendingUnread),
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

    /**
     * Takes the newest page: it replaces what was held as far back as it
     * reaches, so an entry taken back (a reaction withdrawn) goes, and what
     * was read further back stays as it was.
     */
    const newestAdopt = (page: InboxPage): void => {
        const oldest = page.entries[page.entries.length - 1];
        const older =
            page.nextBefore === null || oldest === undefined
                ? ENTRIES_NONE
                : held.filter(
                      (entry) =>
                          newestFirst(entry, oldest) > 0 &&
                          !page.entries.some((paged) => paged.id === entry.id),
                  );
        held = [...page.entries, ...older];
        if (older.length === 0) nextBefore = page.nextBefore;
        unread = page.unread;
        status = "ready";
    };

    const get = async (path: string, signal: AbortSignal): Promise<InboxPage | undefined> =>
        pageRead(await request("GET", path, undefined, undefined, signal));

    /** Reads the newest page, and again for every hint heard while a read was under way. */
    const reread = (signal: AbortSignal): void => {
        refresh = true;
        if (rereading === signal) return;
        rereading = signal;
        void (async () => {
            try {
                while (!signal.aborted && refresh) {
                    refresh = false;
                    generation += 1;
                    const page = await happyAgentSyncRead(
                        signal,
                        () => get(`v0/inbox?limit=${String(PAGE)}`, signal),
                        noop,
                    );
                    if (signal.aborted) return;
                    if (page !== undefined) newestAdopt(page);
                    publish();
                }
            } finally {
                if (rereading === signal) rereading = undefined;
            }
        })().catch(noop);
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
                    held = [...held, entry].sort(newestFirst);
                    if (!entry.read) unread += 1;
                    publish();
                } else if (event.type === "inbox.updated") {
                    if (typeof payload?.unread === "number") unread = payload.unread;
                    const mutationId = payload?.mutationId;
                    // A change made elsewhere says only the count: which entries
                    // it read, or took back, is read again.
                    if (typeof mutationId === "string" && own.has(mutationId)) {
                        own.delete(mutationId);
                        publish();
                    } else reread(signal);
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
                if (signal.aborted || page === undefined) return;
                // A newest page read meanwhile decides what follows it.
                if (at !== generation && nextBefore !== before) return;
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

    /** Sends one read, its mutation id the same on every attempt. */
    const readSend = (
        body: { readonly entryIds: readonly string[] } | { readonly all: true },
        settle: (confirmed: boolean) => void,
    ): void => {
        const mutationId = deps.idCreate();
        own.add(mutationId);
        void (async () => {
            let answer: unknown;
            let error: unknown;
            for (let attempt = 0; attempt < RETRIES; attempt += 1) {
                try {
                    answer = await request("POST", "v0/inbox/read", { ...body, mutationId });
                    error = undefined;
                    break;
                } catch (caught) {
                    error = caught;
                    if (caught instanceof HappyCloudRequestRefusal) break;
                    await pause(500 * 2 ** attempt, life.signal);
                    if (life.signal.aborted) return;
                }
            }
            if (life.signal.aborted) return;
            const count = recordOf(answer)?.unread;
            if (error === undefined && typeof count === "number") unread = count;
            if (error !== undefined) {
                own.delete(mutationId);
                failure = happyAgentUserError(error);
            }
            settle(error === undefined);
            publish();
        })();
    };

    const entriesRead = (entryIds: readonly string[]): void => {
        if (life.signal.aborted) return;
        const ids = entryIds.filter(
            (id) => !reading.has(id) && held.some((entry) => entry.id === id && !entry.read),
        );
        if (ids.length === 0) return;
        for (const id of ids) reading.add(id);
        publish();
        readSend({ entryIds: ids }, (confirmed) => {
            for (const id of ids) reading.delete(id);
            if (confirmed)
                held = held.map((entry) =>
                    ids.includes(entry.id) && !entry.read ? { ...entry, read: true } : entry,
                );
        });
    };

    const allRead = (): void => {
        if (life.signal.aborted || (unread === 0 && held.every((entry) => entry.read))) return;
        readingAll += 1;
        publish();
        // Only what is held now is known to be read by it; anything newer arrives as its own entry.
        const through = held;
        readSend({ all: true }, (confirmed) => {
            readingAll -= 1;
            if (confirmed)
                held = held.map((entry) =>
                    !entry.read && through.includes(entry) ? { ...entry, read: true } : entry,
                );
        });
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (following === undefined) {
                following = new AbortController();
                // Following answers at once with a bootstrap or a reconcile,
                // which reads the newest page.
                const signal = AbortSignal.any([following.signal, life.signal]);
                void followLoop(signal).catch(noop);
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
        failureDismiss() {
            if (failure === undefined) return;
            failure = undefined;
            publish();
        },
        [Symbol.dispose]() {
            life.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
