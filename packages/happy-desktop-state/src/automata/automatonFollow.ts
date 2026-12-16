import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    HAPPY_AGENT_AUTOMATON_EVENTS,
    happyAgentAutomatonEventRead,
    type HappyAgentAutomatonEvent,
    type HappyAgentAutomatonEventType,
} from "./automatonRead.js";

const EVENT_TYPES: ReadonlySet<string> = new Set(HAPPY_AGENT_AUTOMATON_EVENTS);

/** An agent made or deleted for good, which can change an automaton's subtasks. */
export type HappyAgentAutomatonAgentEvent =
    | { readonly kind: "agentCreated"; readonly parentAgentId: string }
    | { readonly kind: "agentRemoved"; readonly agentId: string };

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/**
 * Follows the connection for one automata surface: `reconcile` whenever what
 * is held must be read again (the first sync, a dropped journal, a stream that
 * came back after losing its place), `event` for each `automaton.*` hint, and
 * `agent` for agents made and removed when the surface asks for them. Runs
 * until `signal` aborts.
 */
export async function automatonFollow(
    sync: HappyAgentSync,
    signal: AbortSignal,
    handlers: {
        readonly reconcile: () => void;
        readonly event: (event: HappyAgentAutomatonEvent) => void;
        readonly agent?: (event: HappyAgentAutomatonAgentEvent) => void;
    },
): Promise<void> {
    let dropped = false;
    const events = handlers.agent
        ? ([...HAPPY_AGENT_AUTOMATON_EVENTS, "agent.created", "agent.removed"] as const)
        : HAPPY_AGENT_AUTOMATON_EVENTS;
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
            const event = update.event as { readonly type: string; readonly payload: unknown };
            if (event.type === "agent.created") {
                const parentAgentId = recordOf(recordOf(event.payload)?.agent)?.parentAgentId;
                if (typeof parentAgentId === "string")
                    handlers.agent?.({ kind: "agentCreated", parentAgentId });
                continue;
            }
            if (event.type === "agent.removed") {
                const agentId = recordOf(event.payload)?.agentId;
                if (typeof agentId === "string")
                    handlers.agent?.({ kind: "agentRemoved", agentId });
                continue;
            }
            // The published client does not name these events yet; their payload is read here.
            if (!EVENT_TYPES.has(event.type)) continue;
            const read = happyAgentAutomatonEventRead(
                event.type as HappyAgentAutomatonEventType,
                event.payload,
            );
            if (read) handlers.event(read);
        }
    }
}
