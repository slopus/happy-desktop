import type { Agent } from "@slopus/happy-agent-client";

/**
 * Whether the agent is archived as a person sees it: archived, or on Happy
 * Cloud archiving, the window where the archive is decided and the agent
 * cleans up after itself in the background. The cleanup run must never bring
 * it back into view.
 */
export function agentArchived(agent: Pick<Agent, "archivedAt" | "archivingAt">): boolean {
    return agent.archivedAt !== null || (agent.archivingAt ?? null) !== null;
}

/** When the agent was archived as a person sees it: the archive's start while it cleans up. */
export function agentArchivedAt(agent: Pick<Agent, "archivedAt" | "archivingAt">): number | null {
    return agent.archivedAt ?? agent.archivingAt ?? null;
}
