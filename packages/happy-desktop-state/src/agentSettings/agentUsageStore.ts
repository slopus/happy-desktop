import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { happyAgentAgentUsageTreeRead } from "./agentSettingsRead.js";
import type {
    HappyAgentAgentUsageSnapshot,
    HappyAgentAgentUsageStore,
} from "./agentSettingsTypes.js";

/** How often a followed tree's usage is read again. */
const POLL_INTERVAL_MS = 5_000;

/** Whether the window that shows it is out of sight, where reading can wait. */
function windowHidden(): boolean {
    return (
        (globalThis as { document?: { visibilityState?: string } }).document?.visibilityState ===
        "hidden"
    );
}

const noop = () => undefined;

/**
 * What one agent's tree spent, read when first followed and every few seconds
 * while followed and its window is visible. An unchanged answer keeps its object.
 */
export function agentUsageStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly agentId: string;
}): HappyAgentAgentUsageStore & { [Symbol.dispose](): void } {
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentAgentUsageSnapshot = { tree: null, error: null };
    let following: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const path = `v0/agents/${encodeURIComponent(deps.agentId)}/usage/tree`;

    const publish = (next: HappyAgentAgentUsageSnapshot): void => {
        if (next.tree === snapshot.tree && next.error === snapshot.error) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const schedule = (signal: AbortSignal): void => {
        if (signal.aborted) return;
        timer = setTimeout(() => {
            if (windowHidden()) schedule(signal);
            else void read(signal);
        }, POLL_INTERVAL_MS);
    };

    const read = async (signal: AbortSignal): Promise<void> => {
        try {
            const tree = happyAgentAgentUsageTreeRead(
                await deps.request("GET", path, undefined, undefined, signal),
            );
            if (signal.aborted) return;
            publish({
                tree: snapshot.tree && deepEqual(snapshot.tree, tree) ? snapshot.tree : tree,
                error: null,
            });
        } catch (error) {
            if (signal.aborted) return;
            publish({ ...snapshot, error: happyAgentUserError(error) });
        }
        schedule(signal);
    };

    const stop = (): void => {
        following?.abort();
        following = undefined;
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void read(following.signal);
            }
            return () => {
                listeners.delete(listener);
                // Nobody shows it: it is read again when someone does.
                if (listeners.size === 0) stop();
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            stop();
            listeners.clear();
        },
    };
}
