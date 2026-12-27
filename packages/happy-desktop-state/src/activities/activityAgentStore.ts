import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import {
    activitiesAvailability,
    activitiesKept,
    activitiesSame,
    activityByIdReader,
    activityFollow,
} from "./activityFollow.js";
import type { HappyAgentActivitiesApi } from "./activityRead.js";
import type {
    HappyAgentActivitiesAgentSnapshot,
    HappyAgentActivitiesAgentStore,
    HappyAgentLiveActivity,
    HappyAgentActivityId,
} from "./activityTypes.js";

/** How many open activities one read of the tree takes; each agent has at most 8. */
const OPEN_PAGE = 100;
const OPEN_PAGES_MAX = 10;
/** How many completed activities one page of history takes. */
const HISTORY_PAGE = 20;
const NONE: readonly HappyAgentLiveActivity[] = [];
const OPEN_NONE: ReadonlyMap<HappyAgentActivityId, HappyAgentLiveActivity> = new Map();
const noop = () => undefined;

/** The same objects in the same order, so a list published before still stands. */
const sameList = (
    left: readonly HappyAgentLiveActivity[],
    right: readonly HappyAgentLiveActivity[],
): boolean => left.length === right.length && left.every((item, index) => item === right[index]);

/** Newest `completedAt` first. */
const byCompleted = (left: HappyAgentLiveActivity, right: HappyAgentLiveActivity): number =>
    (right.completedAt ?? 0) - (left.completedAt ?? 0);

/**
 * One agent's activities: its open ones, its subagents' open ones (read with
 * `tree=true`), and its own completed ones, a page at a time. Subscribing
 * follows them; every `activity.*` hint about this tree is answered by
 * reading the activity again by id, or the open tree again when a new one
 * may belong to a descendant.
 */
export function activityAgentStoreCreate(deps: {
    readonly api: HappyAgentActivitiesApi;
    readonly sync: HappyAgentSync;
    readonly agentId: string;
}): HappyAgentActivitiesAgentStore & { [Symbol.dispose](): void } {
    const { api, sync, agentId } = deps;
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentActivitiesAgentSnapshot = {
        availability: "unknown",
        own: NONE,
        subagents: NONE,
        history: NONE,
        loading: true,
        historyHasMore: false,
        historyLoadingMore: false,
        error: null,
    };
    /** Every open activity of the tree, first read order, new ones first. */
    let open: ReadonlyMap<HappyAgentActivityId, HappyAgentLiveActivity> = OPEN_NONE;
    let historyCursor: string | null = null;
    /** The roots of the trees held, which a hint about a descendant names. */
    let roots = new Set<string>([agentId]);
    let following: AbortController | undefined;
    let disposed = false;
    /** Reads of the tree on their way, and whether another is owed after the last. */
    let treeReading = false;
    let treeAgain = false;
    /** Lists on their way, and the ids that changed meanwhile, read again once they answer. */
    let listing = 0;
    let touched = new Set<HappyAgentActivityId>();

    const publish = (next: Partial<HappyAgentActivitiesAgentSnapshot>): void => {
        const values = [...open.values()];
        const own = values.filter((activity) => activity.agentId === agentId);
        const subagents = values.filter((activity) => activity.agentId !== agentId);
        const merged: HappyAgentActivitiesAgentSnapshot = {
            ...snapshot,
            ...next,
            own: sameList(own, snapshot.own) ? snapshot.own : own,
            subagents: sameList(subagents, snapshot.subagents) ? snapshot.subagents : subagents,
        };
        if (
            (Object.keys(merged) as (keyof HappyAgentActivitiesAgentSnapshot)[]).every(
                (key) => merged[key] === snapshot[key],
            )
        )
            return;
        snapshot = merged;
        roots = new Set([
            agentId,
            ...[...open.values(), ...snapshot.history].map((activity) => activity.rootAgentId),
        ]);
        for (const listener of listeners) listener();
    };

    /** A completed activity of this agent enters its history in `completedAt` order. */
    const historyWith = (activity: HappyAgentLiveActivity): readonly HappyAgentLiveActivity[] => {
        const held = snapshot.history.find((each) => each.id === activity.id);
        if (held?.version === activity.version) return snapshot.history;
        return [...snapshot.history.filter((each) => each.id !== activity.id), activity].sort(
            byCompleted,
        );
    };

    const answered = (id: HappyAgentActivityId, activity: HappyAgentLiveActivity | null): void => {
        if (listing > 0) touched.add(id);
        const held = open.get(id);
        if (activity === null) {
            if (held) {
                const next = new Map(open);
                next.delete(id);
                open = next;
            }
            const history = snapshot.history.filter((each) => each.id !== id);
            publish({
                history: history.length === snapshot.history.length ? snapshot.history : history,
            });
            return;
        }
        if (activity.state === "completed") {
            if (held) {
                const next = new Map(open);
                next.delete(id);
                open = next;
            }
            publish(activity.agentId === agentId ? { history: historyWith(activity) } : {});
            return;
        }
        if (held?.version === activity.version) return;
        // Only the agent's own is known to be in its tree; a descendant's comes with the tree.
        if (!held && activity.agentId !== agentId) return;
        open = held
            ? new Map([...open].map(([key, value]) => [key, key === id ? activity : value]))
            : new Map([[id, activity], ...open]);
        publish({});
    };
    const byId = activityByIdReader({
        read: (id, signal) => api.read(id, signal),
        answered,
        failed: (error) => publish({ error: happyAgentUserError(error) }),
    });

    /** Every open activity of the tree, page by page. */
    const treeOpenRead = async (
        signal: AbortSignal,
    ): Promise<readonly HappyAgentLiveActivity[]> => {
        const read: HappyAgentLiveActivity[] = [];
        let cursor: string | undefined;
        for (let page = 0; page < OPEN_PAGES_MAX; page++) {
            const response = await happyAgentSyncRead(
                signal,
                () =>
                    api.agentList(
                        agentId,
                        {
                            state: "open",
                            tree: true,
                            limit: OPEN_PAGE,
                            ...(cursor === undefined ? {} : { cursor }),
                        },
                        signal,
                    ),
                (error) => publish({ error: happyAgentUserError(error) }),
            );
            read.push(...response.items);
            if (response.nextCursor === null) break;
            cursor = response.nextCursor;
        }
        return read
            .filter((activity) => activity.state !== "completed")
            .sort((left, right) => right.updatedAt - left.updatedAt);
    };

    const openTake = (read: readonly HappyAgentLiveActivity[]): void => {
        const next = activitiesKept(open, read);
        if (!activitiesSame(next, open)) open = next;
    };

    /** A list has answered: what changed while any was read is read again, over it. */
    const listed = (): void => {
        listing -= 1;
        const signal = following?.signal;
        if (listing > 0 || !signal) return;
        const again = touched;
        touched = new Set();
        for (const id of again) byId.read(id, signal);
    };

    /** Reads the open tree again, one read at a time and one more after it when asked again. */
    const treeRead = (signal: AbortSignal): void => {
        if (treeReading) {
            treeAgain = true;
            return;
        }
        treeReading = true;
        listing += 1;
        void treeOpenRead(signal)
            .then((read) => {
                if (signal.aborted) return;
                openTake(read);
                publish({ error: null });
            }, noop)
            .finally(() => {
                treeReading = false;
                listed();
                if (!treeAgain || signal.aborted) return;
                treeAgain = false;
                treeRead(signal);
            });
    };

    /** The first page of history and the open tree, laid over what is held. */
    const allRead = async (signal: AbortSignal): Promise<void> => {
        treeReading = true;
        listing += 1;
        try {
            const [read, history] = await Promise.all([
                treeOpenRead(signal),
                happyAgentSyncRead(
                    signal,
                    () =>
                        api.agentList(
                            agentId,
                            { state: "completed", tree: false, limit: HISTORY_PAGE },
                            signal,
                        ),
                    (error) => publish({ error: happyAgentUserError(error) }),
                ),
            ]);
            if (signal.aborted) return;
            openTake(read);
            // Older pages already read stay under the first, so a reader who paged keeps them.
            const first = history.items.filter((activity) => activity.state === "completed");
            const ids = new Set(first.map((activity) => activity.id));
            const floor = first.at(-1)?.completedAt ?? 0;
            const older =
                history.nextCursor === null
                    ? NONE
                    : snapshot.history.filter(
                          (activity) =>
                              !ids.has(activity.id) && (activity.completedAt ?? 0) < floor,
                      );
            const held = new Map(snapshot.history.map((activity) => [activity.id, activity]));
            const next = [...first, ...older].map((activity) => {
                const known = held.get(activity.id);
                return known?.version === activity.version ? known : activity;
            });
            if (older.length === 0) historyCursor = history.nextCursor;
            publish({
                history: sameList(next, snapshot.history) ? snapshot.history : next,
                historyHasMore:
                    older.length > 0 ? snapshot.historyHasMore : history.nextCursor !== null,
                loading: false,
                error: null,
            });
        } finally {
            treeReading = false;
            listed();
            if (treeAgain && !signal.aborted) {
                treeAgain = false;
                treeRead(signal);
            }
        }
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        await activityFollow(sync, signal, {
            reconcile() {
                const availability = activitiesAvailability(sync);
                if (availability === "available") {
                    publish({ availability });
                    void allRead(signal).catch(noop);
                    return;
                }
                open = OPEN_NONE;
                publish({ availability, history: NONE, loading: availability === "unknown" });
            },
            event(event) {
                if (snapshot.availability !== "available") return;
                if (event.kind === "removed") {
                    const id = event.activityId;
                    if (listing > 0) touched.add(id);
                    else if (open.has(id) || snapshot.history.some((each) => each.id === id))
                        byId.read(id, signal);
                    return;
                }
                const activity = event.activity;
                const held = open.get(activity.id);
                // The list on its way may still hold it as it was.
                if (
                    listing > 0 &&
                    (held || activity.agentId === agentId || roots.has(activity.rootAgentId))
                ) {
                    touched.add(activity.id);
                    if (!held && activity.agentId !== agentId && activity.state !== "completed")
                        treeRead(signal);
                    return;
                }
                if (held) {
                    if (held.version !== activity.version) byId.read(activity.id, signal);
                    return;
                }
                if (activity.agentId === agentId) {
                    const kept = snapshot.history.find((each) => each.id === activity.id);
                    if (kept?.version !== activity.version) byId.read(activity.id, signal);
                    return;
                }
                // A new open one in a tree held here may be a descendant's.
                if (activity.state !== "completed" && roots.has(activity.rootAgentId))
                    treeRead(signal);
            },
        });
    };

    const historyNextLoad = (): void => {
        const signal = following?.signal;
        const cursor = historyCursor;
        if (!signal || cursor === null || !snapshot.historyHasMore || snapshot.historyLoadingMore)
            return;
        publish({ historyLoadingMore: true });
        api.agentList(
            agentId,
            { state: "completed", tree: false, limit: HISTORY_PAGE, cursor },
            signal,
        ).then(
            (page) => {
                if (signal.aborted) return;
                const ids = new Set(snapshot.history.map((activity) => activity.id));
                const added = page.items.filter(
                    (activity) => activity.state === "completed" && !ids.has(activity.id),
                );
                historyCursor = page.nextCursor;
                publish({
                    history:
                        added.length === 0 ? snapshot.history : [...snapshot.history, ...added],
                    historyHasMore: page.nextCursor !== null,
                    historyLoadingMore: false,
                    error: null,
                });
            },
            (error: unknown) => {
                if (signal.aborted) return;
                publish({ historyLoadingMore: false, error: happyAgentUserError(error) });
            },
        );
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void followLoop(following.signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
                treeAgain = false;
                touched = new Set();
                snapshot = { ...snapshot, historyLoadingMore: false };
            };
        },
        historyNextLoad,
        [Symbol.dispose]() {
            disposed = true;
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
