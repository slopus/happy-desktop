import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { previewByIdReader, previewFollow, previewsAvailability } from "./previewFollow.js";
import type { HappyAgentPreviewsApi } from "./previewRead.js";
import type {
    HappyAgentPreview,
    HappyAgentPreviewId,
    HappyAgentPreviewsAgentSnapshot,
    HappyAgentPreviewsAgentStore,
} from "./previewTypes.js";

const NONE: readonly HappyAgentPreview[] = [];
const noop = () => undefined;

/** Whether two copies of a preview say the same thing, so the older object can stand. */
export function previewSame(left: HappyAgentPreview, right: HappyAgentPreview): boolean {
    return (
        left.id === right.id &&
        left.updatedAt === right.updatedAt &&
        left.state === right.state &&
        left.title === right.title &&
        left.closedReason === right.closedReason
    );
}

/** Oldest first, so a preview keeps its row as others open after it. */
const byCreated = (left: HappyAgentPreview, right: HappyAgentPreview): number =>
    left.createdAt - right.createdAt || (left.id < right.id ? -1 : 1);

/**
 * One agent's starting and open previews. Subscribing follows them; every
 * `previews.preview.updated` hint about this agent is answered by reading
 * that preview again by id, and the whole list is read again whenever the
 * connection may have missed one.
 */
export function previewAgentStoreCreate(deps: {
    readonly api: HappyAgentPreviewsApi;
    readonly sync: HappyAgentSync;
    readonly agentId: string;
}): HappyAgentPreviewsAgentStore & { [Symbol.dispose](): void } {
    const { api, sync, agentId } = deps;
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentPreviewsAgentSnapshot = {
        availability: "unknown",
        items: NONE,
        loading: true,
        error: null,
    };
    let following: AbortController | undefined;
    let disposed = false;
    /** Lists on their way, and the ids hinted at meanwhile, read again once they answer. */
    let listing = 0;
    let touched = new Set<HappyAgentPreviewId>();

    const publish = (next: Partial<HappyAgentPreviewsAgentSnapshot>): void => {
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

    /** The list as read, keeping each unchanged preview's object and the list itself when nothing moved. */
    const itemsTake = (read: readonly HappyAgentPreview[]): readonly HappyAgentPreview[] => {
        const held = new Map(snapshot.items.map((preview) => [preview.id, preview]));
        const next = read
            .filter((preview) => preview.state !== "closed" && preview.agentId === agentId)
            .map((preview) => {
                const known = held.get(preview.id);
                return known && previewSame(known, preview) ? known : preview;
            })
            .sort(byCreated);
        return next.length === snapshot.items.length &&
            next.every((preview, index) => preview === snapshot.items[index])
            ? snapshot.items
            : next;
    };

    const byId = previewByIdReader({
        read: (id, signal) => api.read(id, signal),
        answered: (id, preview) => {
            if (listing > 0) touched.add(id);
            const rest = snapshot.items.filter((each) => each.id !== id);
            publish({
                items: itemsTake(preview === null ? rest : [...rest, preview]),
                error: null,
            });
        },
        failed: (error) => publish({ error: happyAgentUserError(error) }),
    });

    const listRead = async (signal: AbortSignal): Promise<void> => {
        listing += 1;
        try {
            const read = await happyAgentSyncRead(
                signal,
                () => api.agentList(agentId, signal),
                (error) => publish({ error: happyAgentUserError(error) }),
            );
            if (signal.aborted) return;
            publish({ items: itemsTake(read), loading: false, error: null });
        } finally {
            listing -= 1;
            // What changed while the list was read is read again, over it.
            if (listing === 0 && following) {
                const again = touched;
                touched = new Set();
                for (const id of again) byId(id, following.signal);
            }
        }
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        await previewFollow(sync, signal, {
            reconcile() {
                const availability = previewsAvailability(sync);
                if (availability === "available") {
                    publish({ availability });
                    void listRead(signal).catch(noop);
                    return;
                }
                publish({ availability, items: NONE, loading: availability === "unknown" });
            },
            event(preview) {
                if (snapshot.availability !== "available" || preview.agentId !== agentId) return;
                if (listing > 0) touched.add(preview.id);
                else byId(preview.id, signal);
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
                following?.abort();
                following = undefined;
                touched = new Set();
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
