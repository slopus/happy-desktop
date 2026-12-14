import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { activitiesAvailability, activityByIdReader, activityFollow } from "./activityFollow.js";
import type { HappyAgentActivitiesApi } from "./activityRead.js";
import type {
    HappyAgentLiveActivity,
    HappyAgentActivityId,
    HappyAgentActivityReference,
    HappyAgentActivityReferencesStore,
} from "./activityTypes.js";

const MISSING: HappyAgentActivityReference = { type: "missing" };
const noop = () => undefined;

/**
 * Activities read by id for what names them. An id is read once it is asked
 * for; while anything subscribes, every hint about one held is answered by
 * reading it again. A server without activities answers every id as missing,
 * so nothing waits on it.
 */
export function activityReferencesStoreCreate(deps: {
    readonly api: HappyAgentActivitiesApi;
    readonly sync: HappyAgentSync;
}): HappyAgentActivityReferencesStore & { [Symbol.dispose](): void } {
    const { api, sync } = deps;
    const listeners = new Set<() => void>();
    let held: ReadonlyMap<HappyAgentActivityId, HappyAgentActivityReference> = new Map();
    let following: AbortController | undefined;
    /** Reads asked for outside a subscription, cancelled only when the store is disposed. */
    const lifetime = new AbortController();

    const set = (id: HappyAgentActivityId, reference: HappyAgentActivityReference): void => {
        const known = held.get(id);
        if (
            known === reference ||
            (known?.type === "ready" &&
                reference.type === "ready" &&
                known.value.version === reference.value.version)
        )
            return;
        held = new Map(held).set(id, reference);
        for (const listener of listeners) listener();
    };
    const byId = activityByIdReader({
        read: (id, signal) => api.read(id, signal),
        answered: (id, activity: HappyAgentLiveActivity | null) =>
            set(id, activity === null ? MISSING : { type: "ready", value: activity }),
        // A failed read leaves the id unread; the next hint or request asks again.
        failed: noop,
    });

    const request = (ids: readonly HappyAgentActivityId[]): void => {
        if (lifetime.signal.aborted) return;
        const availability = activitiesAvailability(sync);
        for (const id of ids) {
            if (held.has(id) || byId.has(id)) continue;
            if (availability === "unsupported") set(id, MISSING);
            else byId.read(id, following?.signal ?? lifetime.signal);
        }
    };

    return {
        get: () => held,
        subscribe(listener) {
            if (lifetime.signal.aborted) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                const signal = following.signal;
                void activityFollow(sync, signal, {
                    reconcile() {
                        if (activitiesAvailability(sync) !== "available") return;
                        // What is held may have changed while the stream was away.
                        for (const id of held.keys()) byId.read(id, signal);
                    },
                    event(event) {
                        const id = event.kind === "removed" ? event.activityId : event.activity.id;
                        const known = held.get(id);
                        if (known === undefined) return;
                        if (
                            event.kind === "changed" &&
                            known.type === "ready" &&
                            known.value.version === event.activity.version
                        )
                            return;
                        byId.read(id, signal);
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
        request,
        [Symbol.dispose]() {
            lifetime.abort();
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
