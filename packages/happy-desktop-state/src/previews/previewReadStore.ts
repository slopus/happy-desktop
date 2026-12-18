import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { previewSame } from "./previewAgentStore.js";
import { previewByIdReader, previewFollow, previewsAvailability } from "./previewFollow.js";
import type { HappyAgentPreviewsApi } from "./previewRead.js";
import type {
    HappyAgentPreview,
    HappyAgentPreviewId,
    HappyAgentPreviewReadSnapshot,
} from "./previewTypes.js";

const LOADING: HappyAgentPreviewReadSnapshot = { type: "loading" };
const MISSING: HappyAgentPreviewReadSnapshot = { type: "missing" };
const noop = () => undefined;

/**
 * One preview read by id and followed while anything subscribes: read again
 * on every hint naming it and whenever the connection may have missed one.
 * A preview that closed stays readable, so its tab can say why.
 */
export function previewReadStoreCreate(deps: {
    readonly api: HappyAgentPreviewsApi;
    readonly sync: HappyAgentSync;
    readonly previewId: HappyAgentPreviewId;
}): {
    get(): HappyAgentPreviewReadSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
} {
    const { api, sync, previewId } = deps;
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentPreviewReadSnapshot = LOADING;
    let following: AbortController | undefined;
    let disposed = false;

    const publish = (next: HappyAgentPreviewReadSnapshot): void => {
        if (next === snapshot) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const take = (preview: HappyAgentPreview | null): void => {
        if (preview === null) {
            publish(MISSING);
            return;
        }
        if (snapshot.type === "ready" && previewSame(snapshot.value, preview)) return;
        publish({ type: "ready", value: preview });
    };
    const read = previewByIdReader({
        read: (id, signal) => api.read(id, signal),
        answered: (_id, preview) => take(preview),
        // A copy already held stands through a failed read.
        failed: (error) => {
            if (snapshot.type !== "ready")
                publish({ type: "error", error: happyAgentUserError(error) });
        },
    });

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            if (!following) {
                const controller = new AbortController();
                following = controller;
                void previewFollow(sync, controller.signal, {
                    reconcile() {
                        if (previewsAvailability(sync) === "unsupported") publish(MISSING);
                        else read(previewId, controller.signal);
                    },
                    event(preview) {
                        if (preview.id === previewId) read(previewId, controller.signal);
                    },
                }).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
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
