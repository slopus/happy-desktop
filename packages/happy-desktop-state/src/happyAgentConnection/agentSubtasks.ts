import { agentArchived } from "./agentArchived.js";
import type { Agent } from "happy-desktop-client";

/** Whether this is a project member's main agent, told apart by its owner kind alone. */
export function agentMember(agent: Pick<Agent, "ownerKind">): boolean {
    return agent.ownerKind === "member";
}

/**
 * Whether this agent of a project works and is stopped by itself, so that nothing of it is said
 * of the one above it: a main agent, or a thread. Only a project's threads have a type.
 */
export function agentApart(agent: Pick<Agent, "ownerKind" | "threadType">): boolean {
    return agentMember(agent) || agent.threadType != null;
}

/** Whether its parent's tree lists this agent: a subtask, or a project member's main agent. */
function agentListed(agent: Agent): boolean {
    return agent.subtask === true || agentMember(agent);
}

/** The protocol carries this tree explicitly; hidden subagents never enter it. */
export function agentTreeFind(root: Agent, id: string): Agent | undefined {
    if (root.id === id) return root;
    for (const child of root.subtasks ?? []) {
        const found = agentTreeFind(child, id);
        if (found) return found;
    }
    return undefined;
}

/** Reconcile a full versioned agent into its existing active subtask ancestry. */
export function agentTreeUpdate(root: Agent, agent: Agent): Agent {
    if (root.id === agent.id) return agent;
    const previous = root.subtasks ?? [];
    const children: Agent[] = [];
    let changed = false;
    let present = false;
    for (const child of previous) {
        if (child.id === agent.id) {
            present = true;
            if (agentArchived(agent) || !agentListed(agent) || agent.parentAgentId !== root.id) {
                changed = true;
                continue;
            }
        }
        const next = agentTreeUpdate(child, agent);
        changed ||= next !== child;
        children.push(next);
    }
    if (
        !present &&
        agentListed(agent) &&
        !agentArchived(agent) &&
        agent.parentAgentId === root.id
    ) {
        children.push(agent);
        changed = true;
    }
    return changed ? { ...root, subtasks: children } : root;
}

/**
 * Whether `incoming` is a newer copy of a resource than `held`. Versions are UUIDv7, so the
 * greater is the newer; a version equal to the ID marks a copy made here before the server had
 * one, which every server copy replaces and which replaces none. An equal version is the copy
 * already held, redelivered.
 *
 * `proofs/HappyDesktop/AgentStore.lean` models this as `newer`.
 */
export function versionNewer(
    incoming: { readonly id: string; readonly version: string },
    held: { readonly id: string; readonly version: string },
): boolean {
    if (incoming.version === incoming.id) return false;
    return held.version === held.id || incoming.version.localeCompare(held.version) > 0;
}

/**
 * `agent` with every agent of its subtask tree no older than the copy `held` names. A parent's
 * version does not cover its subtasks, each of which carries its own, so a copy embedded in a
 * parent read or announced before a subtask's own update is older than the one held. The tree's
 * shape is `agent`'s; a newer copy that left it, archived or moved, leaves it here too.
 *
 * `proofs/HappyDesktop/AgentStore.lean` models this.
 */
export function agentSubtasksNewest(agent: Agent, held: (id: string) => Agent | undefined): Agent {
    const children = agent.subtasks;
    if (children === undefined || children.length === 0) return agent;
    let changed = false;
    const next: Agent[] = [];
    for (const child of children) {
        const known = held(child.id);
        let base = child;
        if (known !== undefined && known !== child && versionNewer(known, child)) {
            base =
                child.subtasks === undefined || known.subtasks === child.subtasks
                    ? known
                    : { ...known, subtasks: child.subtasks };
            if (agentArchived(base) || !agentListed(base) || base.parentAgentId !== agent.id) {
                changed = true;
                continue;
            }
        }
        const merged = agentSubtasksNewest(base, held);
        changed ||= merged !== child;
        next.push(merged);
    }
    return changed ? { ...agent, subtasks: next } : agent;
}

/** The newer of `agent` and the copy `held` names, its subtask tree no older than held either. */
export function agentNewest(agent: Agent, held: (id: string) => Agent | undefined): Agent {
    const known = held(agent.id);
    const base = known === undefined || versionNewer(agent, known) ? agent : known;
    return agentSubtasksNewest(base, held);
}
