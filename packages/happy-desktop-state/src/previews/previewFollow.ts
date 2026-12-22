import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { HAPPY_AGENT_PREVIEW_EVENT, happyAgentPreviewEventRead } from "./previewRead.js";
import type { HappyAgentPreviewId, HappyAgentPreviewsAvailability } from "./previewTypes.js";

/** Whether the server keeps previews, as its health last said. */
export function previewsAvailability(sync: HappyAgentSync): HappyAgentPreviewsAvailability {
    const health = sync.health();
    if (health === undefined) return "unknown";
    return happyAgentHealthCapability(health, "previews") ? "available" : "unsupported";
}

/**
 * Follows the connection for one preview surface: `reconcile` whenever what
 * is held must be read again (the first sync, a dropped journal, a stream
 * that came back after losing its place), and `event` for each preview an
 * update names. Runs until `signal` aborts.
 */
export async function previewFollow(
    sync: HappyAgentSync,
    signal: AbortSignal,
    handlers: {
        readonly reconcile: () => void;
        readonly event: (preview: {
            readonly id: HappyAgentPreviewId;
            readonly agentId: string;
        }) => void;
    },
): Promise<void> {
    let dropped = false;
    for await (const input of sync.follow({ signal, events: [HAPPY_AGENT_PREVIEW_EVENT] })) {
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
            // The published client does not name this event; its payload is read here.
            const event = update.event as { readonly type: string; readonly payload: unknown };
            if (event.type !== HAPPY_AGENT_PREVIEW_EVENT) continue;
            const read = happyAgentPreviewEventRead(event.payload);
            if (read) handlers.event(read);
        }
    }
}

/**
 * Reads previews again by id, one read per id at a time: an id asked for
 * while its read is on its way is read once more after it, so the last answer
 * applied is never older than the last hint.
 */
export function previewByIdReader<T>(options: {
    readonly read: (id: HappyAgentPreviewId, signal: AbortSignal) => Promise<T>;
    readonly answered: (id: HappyAgentPreviewId, value: T) => void;
    readonly failed: (error: unknown) => void;
}) {
    const reading = new Map<
        HappyAgentPreviewId,
        { again: boolean; readonly signal: AbortSignal }
    >();
    const readOne = (id: HappyAgentPreviewId, signal: AbortSignal): void => {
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
                (value) => {
                    if (!signal.aborted) options.answered(id, value);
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
    return readOne;
}
