import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    HAPPY_AGENT_ACTIVITY_EVENTS,
    happyAgentActivityEventRead,
    type HappyAgentActivityEvent,
    type HappyAgentActivityEventType,
} from "./activityRead.js";
import type {
    HappyAgentLiveActivity,
    HappyAgentActivitiesAvailability,
    HappyAgentActivityId,
} from "./activityTypes.js";

const EVENT_TYPES: ReadonlySet<string> = new Set(HAPPY_AGENT_ACTIVITY_EVENTS);
/** The reader's own joins and leaves, which change what their lists hold. */
const MEMBERSHIP_EVENTS = ["task.joined", "task.left"] as const;
const MEMBERSHIP_TYPES: ReadonlySet<string> = new Set(MEMBERSHIP_EVENTS);

/** Whether the server keeps activities, as its health last said. */
export function activitiesAvailability(sync: HappyAgentSync): HappyAgentActivitiesAvailability {
    const health = sync.health();
    if (health === undefined) return "unknown";
    return happyAgentHealthCapability(health, "activities") ? "available" : "unsupported";
}

/**
 * Follows the connection for one activity surface: `reconcile` whenever what
 * is held must be read again (the first sync, a dropped journal, a stream
 * that came back after losing its place), and `event` for each `activity.*`
 * hint, and with `membership` each time the reader joins or leaves a task.
 * Runs until `signal` aborts.
 */
export async function activityFollow(
    sync: HappyAgentSync,
    signal: AbortSignal,
    handlers: {
        readonly reconcile: () => void;
        readonly event: (event: HappyAgentActivityEvent) => void;
        readonly membership?: () => void;
    },
): Promise<void> {
    let dropped = false;
    const events = handlers.membership
        ? [...HAPPY_AGENT_ACTIVITY_EVENTS, ...MEMBERSHIP_EVENTS]
        : HAPPY_AGENT_ACTIVITY_EVENTS;
    for await (const input of sync.follow({ signal, events })) {
        if (input.kind === "bootstrap" || input.kind === "reconcile") {
            dropped = false;
            handlers.reconcile();
            continue;
        }
        if (input.kind !== "update") continue;
        const update = input.update;
        if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
        else if (update.kind === "connected") {
            if (dropped) handlers.reconcile();
            dropped = false;
        } else if (update.kind === "event") {
            // The published client does not name these events yet; their payload is read here.
            const event = update.event as { readonly type: string; readonly payload: unknown };
            if (MEMBERSHIP_TYPES.has(event.type)) {
                handlers.membership?.();
                continue;
            }
            if (!EVENT_TYPES.has(event.type)) continue;
            const read = happyAgentActivityEventRead(
                event.type as HappyAgentActivityEventType,
                event.payload,
            );
            if (read) handlers.event(read);
        }
    }
}

/**
 * Reads activities again by id, one read per id at a time: an id asked for
 * while its read is on its way is read once more after it, so the last answer
 * applied is never older than the last hint.
 */
export function activityByIdReader(options: {
    readonly read: (
        id: HappyAgentActivityId,
        signal: AbortSignal,
    ) => Promise<HappyAgentLiveActivity | null>;
    readonly answered: (id: HappyAgentActivityId, activity: HappyAgentLiveActivity | null) => void;
    readonly failed: (error: unknown) => void;
}) {
    const reading = new Map<
        HappyAgentActivityId,
        { again: boolean; readonly signal: AbortSignal }
    >();
    const readOne = (id: HappyAgentActivityId, signal: AbortSignal): void => {
        const held = reading.get(id);
        // One cut short by its last follower leaving answers nobody; it is read anew.
        if (held && !held.signal.aborted) {
            held.again = true;
            return;
        }
        const entry = { again: false, signal };
        reading.set(id, entry);
        void options
            .read(id, signal)
            .then(
                (activity) => {
                    if (!signal.aborted) options.answered(id, activity);
                },
                (error: unknown) => {
                    if (!signal.aborted) options.failed(error);
                },
            )
            .finally(() => {
                if (reading.get(id) !== entry) return;
                reading.delete(id);
                if (entry.again && !signal.aborted) readOne(id, signal);
            });
    };
    return {
        read: readOne,
        has: (id: HappyAgentActivityId) => reading.get(id)?.signal.aborted === false,
    };
}

/**
 * The same activities in the same order, so a list published before still
 * stands; an entry whose version is unchanged keeps its object.
 */
export function activitiesKept(
    held: ReadonlyMap<HappyAgentActivityId, HappyAgentLiveActivity>,
    read: readonly HappyAgentLiveActivity[],
): Map<HappyAgentActivityId, HappyAgentLiveActivity> {
    const next = new Map<HappyAgentActivityId, HappyAgentLiveActivity>();
    for (const activity of read) {
        if (next.has(activity.id)) continue;
        const known = held.get(activity.id);
        next.set(activity.id, known?.version === activity.version ? known : activity);
    }
    return next;
}

/** Whether two maps hold the same objects in the same order. */
export function activitiesSame(
    left: ReadonlyMap<HappyAgentActivityId, HappyAgentLiveActivity>,
    right: ReadonlyMap<HappyAgentActivityId, HappyAgentLiveActivity>,
): boolean {
    if (left.size !== right.size) return false;
    const rightEntries = [...right.entries()];
    let index = 0;
    for (const [id, activity] of left) {
        const other = rightEntries[index++];
        if (other === undefined || other[0] !== id || other[1] !== activity) return false;
    }
    return true;
}
