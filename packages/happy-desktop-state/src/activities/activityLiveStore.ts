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
import type { HappyAgentActivitiesApi, HappyAgentActivityView } from "./activityRead.js";
import type {
    HappyAgentActivitiesLiveSnapshot,
    HappyAgentActivitiesLiveStore,
    HappyAgentLiveActivity,
    HappyAgentActivityId,
} from "./activityTypes.js";

/** How many activities one read takes. Every agent has at most 8 open. */
const PAGE = 100;
/** How many pages of one view are read before the rest is left for the next reconcile. */
const PAGES_MAX = 10;
/** Both of the reader's audiences, as the Activity page's Feed lists both. */
const VIEWS: readonly HappyAgentActivityView[] = ["main", "team"];
const ITEMS_NONE: ReadonlyMap<HappyAgentActivityId, HappyAgentLiveActivity> = new Map();
const noop = () => undefined;

/**
 * The open activities the reader can see. Subscribing follows them: the lists
 * of both views are read, and every `activity.*` hint about one is answered
 * by reading that activity again by id. A completed one leaves.
 */
export function activityLiveStoreCreate(deps: {
    readonly api: HappyAgentActivitiesApi;
    readonly sync: HappyAgentSync;
}): HappyAgentActivitiesLiveStore & {
    /** This conversation is not the reader's any more, or, for `null`, some may not be. */
    accessChanged(rootAgentId: string | null): void;
    [Symbol.dispose](): void;
} {
    const { api, sync } = deps;
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentActivitiesLiveSnapshot = {
        availability: "unknown",
        items: ITEMS_NONE,
        loading: true,
        error: null,
    };
    let following: AbortController | undefined;
    let disposed = false;
    /** Lists on their way, and the ids hinted at meanwhile, read again once they answer. */
    let listing = 0;
    let touched = new Set<HappyAgentActivityId>();

    const publish = (next: Partial<HappyAgentActivitiesLiveSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            merged.availability === snapshot.availability &&
            merged.items === snapshot.items &&
            merged.loading === snapshot.loading &&
            merged.error === snapshot.error
        )
            return;
        snapshot = merged;
        for (const listener of listeners) listener();
    };

    /** One activity as it was read again: it stays, changes in place, arrives first, or leaves. */
    const answered = (id: HappyAgentActivityId, activity: HappyAgentLiveActivity | null): void => {
        const held = snapshot.items.get(id);
        if (activity === null || activity.state === "completed") {
            if (!held) return;
            const items = new Map(snapshot.items);
            items.delete(id);
            publish({ items });
            return;
        }
        if (held?.version === activity.version) return;
        // A changed one keeps its place; a new one leads.
        const items = held
            ? new Map(
                  [...snapshot.items].map(([key, value]) => [key, key === id ? activity : value]),
              )
            : new Map([[id, activity], ...snapshot.items]);
        publish({ items });
    };
    const byId = activityByIdReader({
        // Only one the reader's lists hold is live: a hint about any other leaves it out.
        read: (id, signal) => api.listedRead(id, signal),
        answered,
        failed: (error) => publish({ error: happyAgentUserError(error) }),
    });

    /** Every open activity of one view, page by page. */
    const viewRead = async (
        view: HappyAgentActivityView,
        signal: AbortSignal,
    ): Promise<readonly HappyAgentLiveActivity[]> => {
        const read: HappyAgentLiveActivity[] = [];
        let cursor: string | undefined;
        for (let page = 0; page < PAGES_MAX; page++) {
            const response = await happyAgentSyncRead(
                signal,
                () =>
                    api.list(
                        {
                            state: "open",
                            view,
                            limit: PAGE,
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
        return read;
    };

    const listRead = async (signal: AbortSignal): Promise<void> => {
        listing += 1;
        try {
            const views = await Promise.all(VIEWS.map((view) => viewRead(view, signal)));
            if (signal.aborted) return;
            const open = views
                .flat()
                .filter((activity) => activity.state !== "completed")
                .sort((left, right) => right.updatedAt - left.updatedAt);
            const items = activitiesKept(snapshot.items, open);
            publish({
                items: activitiesSame(items, snapshot.items) ? snapshot.items : items,
                loading: false,
                error: null,
            });
        } finally {
            listing -= 1;
            // What changed while the lists were read is read again, over them.
            if (listing === 0 && !signal.aborted) {
                const again = touched;
                touched = new Set();
                for (const id of again) byId.read(id, signal);
            }
        }
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        await activityFollow(sync, signal, {
            reconcile() {
                const availability = activitiesAvailability(sync);
                publish({ availability });
                if (availability === "available") void listRead(signal).catch(noop);
                else publish({ items: ITEMS_NONE, loading: availability === "unknown" });
            },
            membership() {
                // A task left takes its activities out of the lists, one joined brings them in.
                if (snapshot.availability === "available") void listRead(signal).catch(noop);
            },
            event(event) {
                if (snapshot.availability !== "available") return;
                const id = event.kind === "removed" ? event.activityId : event.activity.id;
                const held = snapshot.items.get(id);
                if (event.kind === "changed") {
                    if (held?.version === event.activity.version) return;
                    // A completed one that was never live has nothing to leave.
                    if (!held && event.activity.state === "completed" && listing === 0) return;
                } else if (!held && listing === 0) return;
                if (listing > 0) touched.add(id);
                else byId.read(id, signal);
            },
        });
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
                // Nobody shows them: they are read again, from the lists, when someone does.
                following?.abort();
                following = undefined;
                touched = new Set();
            };
        },
        accessChanged(rootAgentId) {
            if (rootAgentId !== null) {
                const items = new Map(
                    [...snapshot.items].filter(([, one]) => one.rootAgentId !== rootAgentId),
                );
                if (items.size < snapshot.items.size) publish({ items });
            } else if (following === undefined)
                snapshot = { ...snapshot, items: ITEMS_NONE, loading: true };
            else if (snapshot.availability === "available")
                void listRead(following.signal).catch(noop);
        },
        [Symbol.dispose]() {
            disposed = true;
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
