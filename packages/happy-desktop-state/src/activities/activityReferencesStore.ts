import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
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
}): HappyAgentActivityReferencesStore & {
    /** This conversation is not the reader's any more, or, for `null`, some may not be. */
    accessChanged(rootAgentId: string | null): void;
    [Symbol.dispose](): void;
} {
    const { api, sync } = deps;
    const listeners = new Set<() => void>();
    let held: ReadonlyMap<HappyAgentActivityId, HappyAgentActivityReference> = new Map();
    /** Every id asked for, read or not, so one whose read was cut short is asked for again. */
    const wanted = new Set<HappyAgentActivityId>();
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
        // Asked again until it answers: what names it waits to be shown.
        read: (id, signal) => happyAgentSyncRead(signal, () => api.read(id, signal), noop),
        answered: (id, activity: HappyAgentLiveActivity | null) =>
            set(id, activity === null ? MISSING : { type: "ready", value: activity }),
        failed: noop,
    });

    const request = (ids: readonly HappyAgentActivityId[]): void => {
        if (lifetime.signal.aborted) return;
        const availability = activitiesAvailability(sync);
        for (const id of ids) {
            wanted.add(id);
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
                        const availability = activitiesAvailability(sync);
                        if (availability === "unsupported")
                            for (const id of wanted) if (!held.has(id)) set(id, MISSING);
                        if (availability !== "available") return;
                        // What is held may have changed while the stream was away.
                        for (const id of wanted) byId.read(id, signal);
                    },
                    event(event) {
                        const id = event.kind === "removed" ? event.activityId : event.activity.id;
                        if (!wanted.has(id)) return;
                        const known = held.get(id);
                        if (
                            event.kind === "changed" &&
                            known?.type === "ready" &&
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
        accessChanged(rootAgentId) {
            if (rootAgentId !== null) {
                for (const [id, one] of held)
                    if (one.type === "ready" && one.value.rootAgentId === rootAgentId)
                        set(id, MISSING);
            } else if (following === undefined) held = new Map();
            else if (activitiesAvailability(sync) === "available")
                for (const id of wanted) byId.read(id, following.signal);
        },
        [Symbol.dispose]() {
            lifetime.abort();
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
