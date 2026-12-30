import type {
    FeedActor,
    FeedItem,
    FeedResponse,
    FeedSubject,
    HappyAgentClient,
} from "happy-desktop-client";
import type { HappyAgentArtifactTitlesStore } from "../artifacts/artifactTitlesStore.js";
import type {
    HappyAgentActivityId,
    HappyAgentActivityReferencesStore,
} from "../activities/activityTypes.js";
import { happyAgentActivityIdRead } from "../activities/activityRead.js";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { TaskLost } from "../happyAgentConnection/types.js";
import type { TaskArtifactHolder } from "../taskContent/taskArtifactAccess.js";
import type { UserError } from "../types.js";
import {
    feedTodoKey,
    happyAgentFeedReferencesCreate,
    type HappyAgentFeedReferencesStore,
    type HappyAgentFeedTodoReference,
} from "./feedReferences.js";

export type { FeedActor, FeedSubject } from "happy-desktop-client";
export * from "./feedReferences.js";

/**
 * One entry in the reader's feed: one subject's folded changes, as references
 * only. Nothing about the subject itself is held: its name, face, and type are
 * read from the stores that sync it, so a rename shows at once.
 */
export interface HappyAgentFeedItem {
    /** Minted when the entry opened; stable as the entry moves up. Key rows by it. */
    readonly id: string;
    /** Minted at every change to the entry; of two copies, the greater is current. */
    readonly version: string;
    /** The newest change folded in; entries sort newest `cursor` first. */
    readonly cursor: string;
    readonly subject: FeedSubject;
    /** The home cluster of the newest change folded in. */
    readonly cluster: string;
    /** Whether the subject's creation is among the folded changes. */
    readonly created: boolean;
    /** Further changes: new todos, document edit sessions, or artifact versions. */
    readonly updates: number;
    /** The first five distinct actors, in the order they first acted. */
    readonly actors: readonly FeedActor[];
    /** How many distinct actors are folded in. */
    readonly actorCount: number;
    /** The todo the newest change added, for a todo list's entry. */
    readonly todo?: HappyAgentFeedTodoReference;
    readonly firstAt: number;
    readonly lastAt: number;
    /** When the reader saw it; `null` while open. */
    readonly seenAt: number | null;
}

/**
 * The todo an entry's newest change added, from the daemon's reference to it.
 * A daemon from before entries named their newest change sends none.
 */
function feedTodoOf(item: FeedItem): HappyAgentFeedTodoReference | undefined {
    const latest = item.latest;
    if (item.subject.type !== "artifact" || latest?.type !== "todo.created") return undefined;
    return latest.todoId === undefined
        ? undefined
        : { artifactId: item.subject.id, todoId: latest.todoId };
}

/** A vault is a `vault`, however the server names it: a `surface` with a `vaultId` is one too. */
function feedSubjectOf(subject: FeedSubject): FeedSubject {
    return subject.vaultId === undefined
        ? { type: subject.type, id: subject.id }
        : { type: "vault", id: subject.vaultId };
}

function feedItemOf(item: FeedItem): HappyAgentFeedItem {
    const todo = feedTodoOf(item);
    return {
        id: item.id,
        version: item.version,
        cursor: item.cursor,
        subject: feedSubjectOf(item.subject),
        cluster: item.cluster,
        created: item.created,
        updates: item.updates,
        actors: item.actors.map((actor) => ({ userId: actor.userId, agentId: actor.agentId })),
        actorCount: item.actorCount,
        ...(todo === undefined ? {} : { todo }),
        firstAt: item.firstAt,
        lastAt: item.lastAt,
        seenAt: item.seenAt,
    };
}

/** An entry event the page took in, kept to lay over reads answered as of an older event. */
type FeedEntryEvent =
    | { readonly kind: "item"; readonly cursor: string; readonly item: HappyAgentFeedItem }
    | { readonly kind: "removed"; readonly cursor: string; readonly itemId: string };

/** The counts a daemon answers reads and mutations with. */
interface FeedCounts {
    readonly highlightsUnread?: number;
}

/**
 * Whether this Happy Agent keeps a feed: not known until it has said what it
 * can do, and `unsupported` for one too old to keep one.
 */
export type HappyAgentFeedAvailability = "unknown" | "available" | "unsupported";

/** The sidebar's Activity count. */
export interface HappyAgentFeedUnreadSnapshot {
    readonly availability: HappyAgentFeedAvailability;
    /**
     * The reader's open highlights, and nothing else: every other entry is
     * read by opening Activity and never counted. `0` where the Happy Agent
     * keeps no highlights.
     */
    readonly unread: number;
}

/**
 * Where the reader left the Activity list: the first row at the top of the
 * screen, by its id, and how far into it they had scrolled. Kept by row
 * rather than by pixels, so rows arriving above it while they were away do
 * not move what they come back to.
 */
export interface HappyAgentFeedScrollPosition {
    readonly rowId: string;
    readonly offset: number;
}

/** The reader's feed as the Activity page shows it. */
export interface HappyAgentFeedPageSnapshot {
    readonly availability: HappyAgentFeedAvailability;
    /**
     * Every entry on the team, newest `cursor` first; an entry that takes in a change keeps its object
     * identity only while unchanged. An entry is here only once everything it
     * names that is read by id — the people and agents who acted, a bot, an
     * artifact, a todo — has been read, so a row never shows a stand-in name.
     */
    readonly items: readonly HappyAgentFeedItem[];
    /**
     * Entries that were new to the reader on this visit: open when they came
     * to the page, or arriving while they are on it. Coming to the page reads
     * every entry, so these are shown as new for the visit though read.
     */
    readonly newIds: ReadonlySet<string>;
    /** The first read, and what its entries name, have not answered yet. */
    readonly loading: boolean;
    /** Older entries exist beyond the last one held. */
    readonly hasMore: boolean;
    readonly loadingMore: boolean;
    /** The last read or act that failed, until the next one succeeds. */
    readonly error: UserError | null;
    /**
     * Where the reader left the Activity list, so coming back to the page
     * finds the row they opened where it was. `null` until they scroll.
     */
    readonly scrollPosition: HappyAgentFeedScrollPosition | null;
}

export interface HappyAgentFeedUnreadStore {
    get(): HappyAgentFeedUnreadSnapshot;
    subscribe(listener: () => void): () => void;
}

/**
 * The Activity page. Subscribing is the reader's visit: every entry open
 * then, and every one arriving while it lasts, is marked read and listed in
 * `newIds`. The visit ends when the last subscriber leaves.
 */
export interface HappyAgentFeedPageStore {
    get(): HappyAgentFeedPageSnapshot;
    subscribe(listener: () => void): () => void;
    /** Records where the reader is in the Activity list, for coming back to it. */
    scrollPositionUpdate(position: HappyAgentFeedScrollPosition | null): void;
    /** Reads the next page of older entries. */
    pageNextLoad(): void;
    /** The reader opened an entry: it is no longer new to them. */
    entryOpen(itemId: string): void;
}

/**
 * One Happy Agent's feed for its reader. Each store is materialized on first
 * access and opens nothing until something subscribes to it.
 */
export interface HappyAgentFeed {
    /** The highlights count, followed from the daemon's answers and live events. */
    unread(): HappyAgentFeedUnreadStore;
    /** The entries, followed live while anything has subscribed. */
    page(): HappyAgentFeedPageStore;
    /**
     * The people, agents, bots, and todos entries name, read as entries
     * arrive and kept current while subscribed.
     */
    references(): HappyAgentFeedReferencesStore;
    /**
     * The reader opened a subject somewhere else in the window: an artifact,
     * a Surface. Its open entry closes. Nothing is asked of a Happy Agent that
     * keeps no feed.
     */
    subjectSeen(subject: FeedSubject): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentFeedDeps {
    readonly client: Pick<
        HappyAgentClient,
        | "getFeed"
        | "markFeedSeen"
        | "markFeedReadAll"
        | "getUsers"
        | "getAgent"
        | "listBots"
        | "getBot"
        | "getArtifactTodo"
        | "getProfile"
        | "endpoint"
    >;
    readonly sync: HappyAgentSync;
    /** The live titles of artifacts by id, which artifact entries are named by. */
    readonly artifactTitles: () => HappyAgentArtifactTitlesStore;
    /**
     * On Happy Cloud, which has no Surfaces: an entry about one that is no
     * vault, a shortcut to something else, is not shown.
     */
    readonly happyCloud?: boolean;
    /**
     * Activities by id, which entries about completed activities are named
     * by; undefined where the server keeps none, and such entries are not
     * waited on.
     */
    readonly activityReferences?: () => HappyAgentActivityReferencesStore | undefined;
    /** It holds the title of one more agent. */
    readonly agentNamed?: () => void;
}

/** How many entries one read takes. */
const PAGE = 50;
/** The most the server lists at once, for reading again what is held. */
const CHECK_PAGE = 200;
const NEW_NONE: ReadonlySet<string> = new Set();
const noop = () => undefined;
const mutationIdCreate = (): string => globalThis.crypto.randomUUID();

/** Newest change first. Cursors are UUIDv7, which sort as text. */
const byCursor = (left: { cursor: string }, right: { cursor: string }): number =>
    left.cursor < right.cursor ? 1 : left.cursor > right.cursor ? -1 : 0;

/**
 * Only the newest entry of each artifact: older ones folded before the
 * reader saw them would list the same artifact again. `entries` are newest first.
 */
const artifactLatest = (entries: readonly HappyAgentFeedItem[]): readonly HappyAgentFeedItem[] => {
    const shown = new Set<string>();
    return entries.filter((entry) => {
        if (entry.subject.type !== "artifact") return true;
        if (shown.has(entry.subject.id)) return false;
        shown.add(entry.subject.id);
        return true;
    });
};

/** The same entries in the same order, so the list published before still stands. */
const sameEntries = <Entry>(left: readonly Entry[], right: readonly Entry[]): boolean =>
    left.length === right.length && left.every((entry, index) => entry === right[index]);

export function happyAgentFeedCreate(deps: HappyAgentFeedDeps): HappyAgentFeed & {
    readonly taskArtifacts: TaskArtifactHolder;
    /** The agents its entries name that belong to this task. */
    agentsOfTask(taskId: string): readonly string[];
    /** Private input: this task is not the reader's any more, or, for `null`, some may not be. */
    taskAccessChanged(lost: TaskLost | null): void;
    /** Asks which of the entries held the server still lists. */
    listedCheck(): void;
} {
    const { client, sync } = deps;
    let disposed = false;
    const references = happyAgentFeedReferencesCreate({
        client,
        sync,
        ...(deps.agentNamed ? { agentNamed: deps.agentNamed } : {}),
    });
    /** Asks for everything entries name that is read by id. */
    const referencesRequest = (entries: readonly HappyAgentFeedItem[]): void => {
        const userIds: string[] = [];
        const agentIds: string[] = [];
        const todos: HappyAgentFeedTodoReference[] = [];
        const artifactIds: HappyAgentArtifactId[] = [];
        const activityIds: HappyAgentActivityId[] = [];
        for (const entry of entries) {
            for (const actor of entry.actors) {
                if (actor.agentId !== null) agentIds.push(actor.agentId);
                else if (actor.userId !== null) userIds.push(actor.userId);
            }
            if (entry.subject.type === "artifact")
                artifactIds.push(entry.subject.id as HappyAgentArtifactId);
            const activityId =
                entry.subject.type === "activity"
                    ? happyAgentActivityIdRead(entry.subject.id)
                    : undefined;
            if (activityId) activityIds.push(activityId);
            if (entry.todo !== undefined) todos.push(entry.todo);
        }
        references.request({ userIds, agentIds, todos });
        if (artifactIds.length > 0) deps.artifactTitles().request(artifactIds);
        if (activityIds.length > 0) deps.activityReferences?.()?.request(activityIds);
    };
    /** The entries this window has a page for. They stay held, since pages are read after them. */
    const entriesShowable = (
        entries: readonly HappyAgentFeedItem[],
    ): readonly HappyAgentFeedItem[] =>
        deps.happyCloud === true
            ? entries.filter((entry) => entry.subject.type !== "surface")
            : entries;
    /** Whether everything an entry names that is read by id has been read. */
    const entrySettled = (entry: HappyAgentFeedItem): boolean => {
        const held = references.get();
        for (const actor of entry.actors) {
            if (actor.agentId !== null) {
                if (!held.agents.has(actor.agentId)) return false;
            } else if (actor.userId !== null) {
                if (!held.people.has(actor.userId)) return false;
            } else if (held.profile === null) return false;
        }
        if (entry.subject.type === "bot" && held.bots === null) return false;
        if (
            entry.subject.type === "artifact" &&
            !deps
                .artifactTitles()
                .get()
                .has(entry.subject.id as HappyAgentArtifactId)
        )
            return false;
        if (entry.todo !== undefined && !held.todos.has(feedTodoKey(entry.todo))) return false;
        if (entry.subject.type === "activity") {
            // An id that is not an activity's is never read, so it holds nothing back.
            const activityId = happyAgentActivityIdRead(entry.subject.id);
            const activities = deps.activityReferences?.();
            if (activityId && activities && !activities.get().has(activityId)) return false;
        }
        return true;
    };
    const availability = (): HappyAgentFeedAvailability => {
        const health = sync.health();
        if (health === undefined) return "unknown";
        return health.capabilities?.feed === true ? "available" : "unsupported";
    };
    /** Whether the daemon keeps highlights: their list, their count, and their events. */
    const highlightsKept = (): boolean =>
        happyAgentHealthCapability(sync.health(), "feedHighlights");

    let unreadStore: ReturnType<typeof unreadCreate> | undefined;
    let pageStore: ReturnType<typeof pageCreate> | undefined;

    /* ---- Unread ------------------------------------------------------- */

    function unreadCreate() {
        const listeners = new Set<() => void>();
        let snapshot: HappyAgentFeedUnreadSnapshot = { availability: "unknown", unread: 0 };
        let following: AbortController | undefined;
        /** The event the count was last taken at: an older answer never replaces it. */
        let cursor: string | undefined;
        /** A read of the count is on its way, and whether another is owed after it. */
        let reading = false;
        let readAgain = false;
        const publish = (next: Partial<HappyAgentFeedUnreadSnapshot>): void => {
            const merged = { ...snapshot, ...next };
            if (merged.availability === snapshot.availability && merged.unread === snapshot.unread)
                return;
            snapshot = merged;
            for (const listener of listeners) listener();
        };
        /**
         * The count as of the event `at`, unless one taken at a newer event
         * stands; a daemon without highlights counts none.
         */
        const countsAt = (counts: FeedCounts, at: string): void => {
            if (cursor !== undefined && at.localeCompare(cursor) < 0) return;
            cursor = at;
            publish({ unread: highlightsKept() ? (counts.highlightsUnread ?? 0) : 0 });
        };
        /** Reads the count; one ask at a time, and one more after it when it was asked again. */
        const read = (signal: AbortSignal): void => {
            if (reading) {
                readAgain = true;
                return;
            }
            reading = true;
            void happyAgentSyncRead(signal, () => client.getFeed({ limit: 1 }, { signal }), noop)
                .then((response) => {
                    if (!signal.aborted) countsAt(response, response.cursor);
                }, noop)
                .finally(() => {
                    reading = false;
                    // One asked again runs on the follow there is now, not this read's.
                    if (!readAgain || !following) return;
                    readAgain = false;
                    read(following.signal);
                });
        };
        const followLoop = async (signal: AbortSignal): Promise<void> => {
            for await (const input of sync.follow({
                signal,
                events: ["feed.unread.updated", "feed.highlights.updated"],
            })) {
                if (input.kind === "bootstrap" || input.kind === "reconcile") {
                    const available = availability();
                    publish({ availability: available });
                    if (available !== "available") continue;
                    const initial = input.kind === "bootstrap" ? input.bootstrap : input.startup;
                    if (!highlightsKept()) publish({ unread: 0 });
                    else if (
                        initial?.feedHighlightsUnread !== undefined &&
                        initial.cursor !== undefined
                    )
                        countsAt(
                            { highlightsUnread: initial.feedHighlightsUnread },
                            initial.cursor,
                        );
                    // The legacy bootstrap counts every entry, which is not the badge.
                    else read(signal);
                } else if (
                    input.kind === "update" &&
                    input.update.kind === "event" &&
                    (input.update.event.type === "feed.unread.updated" ||
                        input.update.event.type === "feed.highlights.updated")
                ) {
                    countsAt(input.update.event.payload, input.update.cursor);
                }
            }
        };
        return {
            store: {
                get: () => snapshot,
                subscribe(listener: () => void) {
                    if (disposed) return noop;
                    listeners.add(listener);
                    if (!following) {
                        following = new AbortController();
                        void followLoop(following.signal).catch(noop);
                    }
                    return () => {
                        listeners.delete(listener);
                        if (listeners.size > 0) return;
                        // Nobody shows the count: it is followed again, from a read, when they do.
                        following?.abort();
                        following = undefined;
                    };
                },
            } satisfies HappyAgentFeedUnreadStore,
            /** The counts a read answered with, as of its event `at`. */
            unreadReceived(counts: FeedCounts, at: string): void {
                countsAt(counts, at);
            },
            /**
             * A mutation answered with counts but no event they are as of: the
             * count is read again rather than taken from it.
             */
            unreadReconcile(): void {
                if (following && highlightsKept()) read(following.signal);
            },
            [Symbol.dispose](): void {
                following?.abort();
                listeners.clear();
            },
        };
    }

    /* ---- Page --------------------------------------------------------- */

    function pageCreate() {
        const listeners = new Set<() => void>();
        let snapshot: HappyAgentFeedPageSnapshot = {
            availability: "unknown",
            items: [],
            newIds: NEW_NONE,
            loading: true,
            hasMore: false,
            loadingMore: false,
            error: null,
            scrollPosition: null,
        };
        /**
         * Every entry read, newest first, whether or not what it names has
         * been read yet; `items` is the settled part of it.
         */
        let held: readonly HappyAgentFeedItem[] = [];
        /** The first read has answered, but what its entries name has not been read yet. */
        let firstSettling = true;
        let firstAnswered = false;
        /** Whether the reader is on the page: something has subscribed. */
        let visiting = false;
        let newIds: ReadonlySet<string> = NEW_NONE;
        /**
         * The read-alls of this visit, by mutation id: every entry one closes
         * was open when the reader came, wherever it is listed.
         */
        let visitReadAlls = new Set<string>();
        /** The newest entry cursor taken in: a read-all closes nothing newer. */
        let through: string | undefined;
        /** What the read-all on its way was sent with. */
        let throughSent: string | undefined;
        /** A read-all is on its way, and whether another is owed after it. */
        let readingAll = false;
        let readAllAgain = false;
        let following: AbortController | undefined;
        const life = new AbortController();
        /**
         * The last event taken in; the cursor never moves back. Only events
         * move it, so no read skips one, a read-all's echo included.
         */
        let cursor: string | undefined;
        /** The newest first page laid over this list: an older answer is dropped. */
        let firstAt: string | undefined;
        /** Entries removed this visit, by the event that removed them. */
        let removedAt = new Map<string, string>();
        /**
         * Reads on their way, and the entry events taken in meanwhile: each
         * answer is laid under the events newer than the cursor it is as of.
         */
        let reading = 0;
        let since: FeedEntryEvent[] = [];
        /** Tasks lost while a read was on its way, whose answer may still name them. */
        let lostSince: readonly string[] = [];
        /** Something held may not be the reader's any more, and no check has answered yet. */
        let doubted = false;
        let checking = false;
        const publish = (next: Partial<HappyAgentFeedPageSnapshot>): void => {
            const merged = { ...snapshot, ...next };
            const shown = artifactLatest(entriesShowable(held));
            const settled = shown.filter(entrySettled);
            // The first page shows at once, with every name it needs.
            if (firstSettling && firstAnswered && settled.length === shown.length)
                firstSettling = false;
            const items = sameEntries(settled, snapshot.items) ? snapshot.items : settled;
            snapshot = {
                ...merged,
                items,
                newIds,
                loading: !firstAnswered || firstSettling,
            };
            for (const listener of listeners) listener();
        };
        /** Something an entry names was read: the entries it held back may show now. */
        const referencesChanged = (): void => {
            const shown = artifactLatest(entriesShowable(held));
            const settled = shown.filter(entrySettled);
            if (sameEntries(settled, snapshot.items) && !firstSettling) return;
            publish({});
        };
        /** Sets what is held, asking for everything new entries name. */
        const heldSet = (next: readonly HappyAgentFeedItem[]): void => {
            if (next === held) return;
            const known = new Set(held);
            held = next;
            referencesRequest(next.filter((item) => !known.has(item)));
        };
        /**
         * Takes in copies of entries: the greater `version` of each wins, and
         * an entry older than the last one held is left for paging to bring,
         * so the list never has a gap. Unchanged entries keep their objects.
         */
        const upsert = (
            current: readonly HappyAgentFeedItem[],
            incoming: readonly HappyAgentFeedItem[],
            hasMore: boolean,
        ): readonly HappyAgentFeedItem[] => {
            if (incoming.length === 0) return current;
            const byId = new Map(current.map((item) => [item.id, item]));
            const tail = current.at(-1)?.cursor;
            let changed = false;
            for (const item of incoming) {
                const known = byId.get(item.id);
                if (known !== undefined && known.version >= item.version) continue;
                if (known === undefined && hasMore && tail !== undefined && item.cursor < tail)
                    continue;
                byId.set(item.id, item);
                changed = true;
            }
            return changed ? [...byId.values()].sort(byCursor) : current;
        };
        /** Takes one entry event into `current`: a copy of an entry, or its removal. */
        const entryEventApply = (
            current: readonly HappyAgentFeedItem[],
            event: FeedEntryEvent,
        ): readonly HappyAgentFeedItem[] => {
            const itemId = event.kind === "item" ? event.item.id : event.itemId;
            if (event.kind === "removed") removedAt.set(itemId, event.cursor);
            else removedAt.delete(itemId);
            if (event.kind === "item") return upsert(current, [event.item], snapshot.hasMore);
            return current.some((item) => item.id === itemId)
                ? current.filter((item) => item.id !== itemId)
                : current;
        };
        /** The entry events newer than `at`, laid over an answer as of `at`. */
        const sinceOver = (
            list: readonly HappyAgentFeedItem[],
            at: string,
        ): readonly HappyAgentFeedItem[] =>
            since
                .filter((event) => event.cursor.localeCompare(at) > 0)
                .reduce(entryEventApply, list);
        const readStart = (): void => {
            reading += 1;
        };
        const readEnd = (): void => {
            reading -= 1;
            if (reading > 0) return;
            since = [];
            lostSince = [];
            if (doubted) heldCheck();
        };
        /** A read's entries as of `at`, less those removed after it. */
        const removedLeave = (
            items: readonly HappyAgentFeedItem[],
            at: string,
        ): readonly HappyAgentFeedItem[] =>
            items.filter(
                (item) =>
                    (removedAt.get(item.id)?.localeCompare(at) ?? 0) <= 0 &&
                    (item.subject.type !== "task" || !lostSince.includes(item.subject.id)),
            );
        /**
         * Reads as far as entries are held and lets go of those the server does
         * not list any more. It only takes away: what is new comes by itself.
         */
        const heldCheck = (): void => {
            doubted = true;
            // A read on its way may bring back what this takes: it runs after.
            if (checking || reading > 0) return;
            checking = true;
            void (async () => {
                let failed = false;
                while (doubted && !failed && !life.signal.aborted) {
                    doubted = false;
                    const asked = held;
                    const listed = new Set<string>();
                    let floor: string | undefined;
                    try {
                        while (asked.some((item) => floor === undefined || item.cursor < floor)) {
                            const page: FeedResponse = await client.getFeed(
                                {
                                    limit: CHECK_PAGE,
                                    ...(floor === undefined ? {} : { before: floor }),
                                },
                                { signal: life.signal },
                            );
                            for (const item of page.items) listed.add(item.id);
                            floor = page.items.at(-1)?.cursor;
                            if (!page.hasMore || floor === undefined) break;
                        }
                    } catch {
                        // Nothing goes on an answer that did not come; the next read asks again.
                        failed = true;
                        doubted = true;
                        break;
                    }
                    // One that changed meanwhile was listed elsewhere by then.
                    const gone = new Set(asked.filter((item) => !listed.has(item.id)));
                    const next = held.filter((item) => !gone.has(item));
                    if (next.length === held.length) continue;
                    heldSet(next);
                    publish({});
                }
            })().finally(() => {
                checking = false;
            });
        };
        const throughTake = (items: readonly HappyAgentFeedItem[]): void => {
            for (const item of items)
                if (through === undefined || item.cursor > through) through = item.cursor;
        };
        /**
         * Marks every open entry of the reader read, as being on the page does,
         * through the newest one taken in; one ask at a time, and one more after
         * it when newer entries arrived meanwhile.
         */
        const readAll = (): void => {
            if (!visiting || availability() !== "available") return;
            if (readingAll) {
                if (through !== throughSent) readAllAgain = true;
                return;
            }
            readingAll = true;
            throughSent = through;
            const mutationId = mutationIdCreate();
            visitReadAlls.add(mutationId);
            client
                .markFeedReadAll({ mutationId, ...(through === undefined ? {} : { through }) })
                .then(
                    () => {
                        readingAll = false;
                        if (disposed) return;
                        unreadStore?.unreadReconcile();
                        if (snapshot.error !== null) publish({ error: null });
                        if (!readAllAgain) return;
                        readAllAgain = false;
                        readAll();
                    },
                    (error: unknown) => {
                        readingAll = false;
                        readAllAgain = false;
                        if (!disposed) publish({ error: happyAgentUserError(error) });
                    },
                );
        };
        /** Entries new to the reader on this visit; shown as new when they are drawn. */
        const newIdsAdd = (ids: readonly string[]): void => {
            const added = ids.filter((id) => !newIds.has(id));
            if (added.length === 0) return;
            newIds = new Set([...newIds, ...added]);
        };
        /** Open entries the reader is looking at now become new to them, and are read. */
        const openSeen = (items: readonly HappyAgentFeedItem[]): void => {
            if (!visiting) return;
            const open = items.filter((item) => item.seenAt === null && !newIds.has(item.id));
            if (open.length === 0) return;
            newIdsAdd(open.map((item) => item.id));
            readAll();
        };
        /**
         * Reads the newest page and lays it over what is held: entries newer
         * than its last one are exactly the page, and older ones already read
         * stay, so a reader scrolled down keeps their place. An answer older
         * than one already laid over is dropped.
         */
        const firstRead = async (signal: AbortSignal): Promise<void> => {
            readStart();
            try {
                const response = await happyAgentSyncRead(
                    signal,
                    () => client.getFeed({ limit: PAGE }, { signal }),
                    (error) => publish({ error: happyAgentUserError(error) }),
                );
                if (signal.aborted) return;
                if (firstAt !== undefined && response.cursor.localeCompare(firstAt) < 0) return;
                firstAt = response.cursor;
                const items = removedLeave(response.items.map(feedItemOf), response.cursor);
                throughTake(items);
                const floor = items.at(-1)?.cursor;
                const ids = new Set(items.map((item) => item.id));
                const older =
                    floor === undefined || !response.hasMore
                        ? []
                        : held.filter((item) => item.cursor < floor && !ids.has(item.id));
                const read = upsert(
                    held.filter((item) => ids.has(item.id) || older.includes(item)),
                    items,
                    false,
                );
                heldSet(sinceOver(read, response.cursor));
                firstAnswered = true;
                openSeen(items);
                // Entries open only on pages not read yet are read too.
                if (response.unread > 0) readAll();
                publish({
                    hasMore: older.length > 0 ? snapshot.hasMore : response.hasMore,
                    error: null,
                });
                unreadStore?.unreadReceived(response, response.cursor);
            } finally {
                readEnd();
            }
        };
        /** Takes in an entry event, keeping it for the reads on their way. */
        const entryTake = (event: FeedEntryEvent): void => {
            if (reading > 0) since.push(event);
            const next = entryEventApply(held, event);
            if (next === held) return;
            heldSet(next);
            publish({});
        };
        const followLoop = async (signal: AbortSignal): Promise<void> => {
            for await (const input of sync.follow({
                signal,
                events: ["feed.item.created", "feed.item.updated", "feed.item.removed"],
            })) {
                if (input.kind === "bootstrap" || input.kind === "reconcile") {
                    const available = availability();
                    if (available === "available") void firstRead(signal).catch(noop);
                    else firstAnswered = available === "unsupported";
                    publish({ availability: available });
                    continue;
                }
                if (
                    input.kind !== "update" ||
                    input.update.kind !== "event" ||
                    (cursor !== undefined && input.update.cursor.localeCompare(cursor) <= 0)
                )
                    continue;
                const { event } = input.update;
                const at = input.update.cursor;
                cursor = at;
                if (event.type === "feed.item.created" || event.type === "feed.item.updated") {
                    const item = feedItemOf(event.payload.item);
                    throughTake([item]);
                    // Closed by this visit's read-all: it was open when the reader came.
                    const mutationId = event.payload.mutationId;
                    if (mutationId !== undefined && visitReadAlls.has(mutationId))
                        newIdsAdd([item.id]);
                    openSeen([item]);
                    entryTake({ kind: "item", cursor: at, item });
                } else if (event.type === "feed.item.removed") {
                    entryTake({ kind: "removed", cursor: at, itemId: event.payload.itemId });
                }
            }
        };
        /** Reads the next page of older entries of the list held. */
        const pageNextLoad = (): void => {
            const last = held.at(-1);
            const signal = following?.signal;
            if (!signal || !last || !snapshot.hasMore || snapshot.loadingMore) return;
            publish({ loadingMore: true });
            readStart();
            client
                .getFeed({ before: last.cursor, limit: PAGE }, { signal })
                .then(
                    (response) => {
                        if (signal.aborted) return;
                        const items = removedLeave(response.items.map(feedItemOf), response.cursor);
                        const merged = [...held];
                        const ids = new Set(merged.map((item) => item.id));
                        for (const item of items) if (!ids.has(item.id)) merged.push(item);
                        const read = upsert(merged.sort(byCursor), items, false);
                        heldSet(sinceOver(read, response.cursor));
                        openSeen(items);
                        publish({ hasMore: response.hasMore, loadingMore: false, error: null });
                    },
                    (error: unknown) => {
                        if (signal.aborted) return;
                        publish({ loadingMore: false, error: happyAgentUserError(error) });
                    },
                )
                .finally(readEnd);
        };
        /** The reader came to the page: what is new to them now is read. */
        const visitStart = (): void => {
            visiting = true;
            newIds = NEW_NONE;
            visitReadAlls = new Set();
            removedAt = new Map();
            // Before the first read answers, it does this with what it reads.
            if (firstAnswered) {
                openSeen(held);
                readAll();
            }
            publish({});
        };
        return {
            store: {
                get: () => snapshot,
                subscribe(listener: () => void) {
                    if (disposed) return noop;
                    listeners.add(listener);
                    if (!following) {
                        following = new AbortController();
                        const signal = following.signal;
                        const activities = deps.activityReferences?.();
                        const releases = [
                            references.subscribe(referencesChanged),
                            deps.artifactTitles().subscribe(referencesChanged),
                            ...(activities ? [activities.subscribe(referencesChanged)] : []),
                        ];
                        signal.addEventListener(
                            "abort",
                            () => releases.forEach((release) => release()),
                            { once: true },
                        );
                        void followLoop(signal).catch(noop);
                    }
                    if (listeners.size === 1) visitStart();
                    return () => {
                        listeners.delete(listener);
                        if (listeners.size > 0) return;
                        // The visit ended: nothing is followed until the next, which reads
                        // the list again.
                        visiting = false;
                        following?.abort();
                        following = undefined;
                        snapshot = { ...snapshot, loadingMore: false };
                    };
                },
                scrollPositionUpdate(position: HappyAgentFeedScrollPosition | null) {
                    const was = snapshot.scrollPosition;
                    if (
                        disposed ||
                        was === position ||
                        (was !== null &&
                            position !== null &&
                            was.rowId === position.rowId &&
                            was.offset === position.offset)
                    )
                        return;
                    // Only where the list is moves; nothing else is read again.
                    snapshot = { ...snapshot, scrollPosition: position };
                    for (const listener of listeners) listener();
                },
                pageNextLoad,
                entryOpen(itemId: string) {
                    const item = held.find((entry) => entry.id === itemId);
                    if (!item) return;
                    if (newIds.has(itemId)) {
                        const next = new Set(newIds);
                        next.delete(itemId);
                        newIds = next.size === 0 ? NEW_NONE : next;
                        publish({});
                    }
                    // Normally read already by the visit; one that is not closes by name.
                    if (item.seenAt !== null) return;
                    client
                        .markFeedSeen({
                            subjects: [{ ...item.subject, through: item.cursor }],
                            mutationId: mutationIdCreate(),
                        })
                        .then((response) => {
                            itemsReceived(response.items);
                            unreadStore?.unreadReconcile();
                        }, noop);
                },
            } satisfies HappyAgentFeedPageStore,
            itemsReceived,
            /** Lets go of the entries about a task, or asks which are still the reader's. */
            taskAccessChanged(lost: TaskLost | null): void {
                if (lost === null) {
                    if (held.length > 0) heldCheck();
                    return;
                }
                if (reading > 0) lostSince = [...lostSince, lost.taskId];
                const next = held.filter(
                    ({ subject }) => subject.type !== "task" || subject.id !== lost.taskId,
                );
                if (next.length === held.length) return;
                heldSet(next);
                publish({});
            },
            [Symbol.dispose](): void {
                following?.abort();
                life.abort();
                listeners.clear();
            },
        };
        /** Entries a mutation closed, as the daemon answered it. */
        function itemsReceived(items: readonly FeedItem[]): void {
            const next = upsert(held, items.map(feedItemOf), false);
            if (next === held) return;
            heldSet(next);
            publish({});
        }
    }

    const unreadOf = () => (unreadStore ??= unreadCreate());
    return {
        unread: () => unreadOf().store,
        page: () => (pageStore ??= pageCreate()).store,
        references: () => references,
        taskArtifacts: references.taskArtifacts,
        taskAccessChanged(lost) {
            if (disposed) return;
            pageStore?.taskAccessChanged(lost);
            unreadStore?.unreadReconcile();
            if (lost === null) references.agentsReread();
        },
        agentsOfTask: references.agentsOfTask,
        listedCheck() {
            if (!disposed) pageStore?.taskAccessChanged(null);
        },
        subjectSeen(subject) {
            if (disposed || availability() !== "available") return;
            client.markFeedSeen({ subjects: [subject], mutationId: mutationIdCreate() }).then(
                (response) => {
                    if (disposed || response.items.length === 0) return;
                    pageStore?.itemsReceived(response.items);
                    unreadStore?.unreadReconcile();
                },
                // Seeing is a hint; the next change or read says where things stand.
                noop,
            );
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            unreadStore?.[Symbol.dispose]();
            pageStore?.[Symbol.dispose]();
            references[Symbol.dispose]();
        },
    };
}
