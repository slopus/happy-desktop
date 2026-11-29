import type { Agent } from "@slopus/happy-agent-client";

/**
 * A repository's name and photo as the `repository.updated` events this connection followed
 * left them, each with the repository version that set it. Happy Cloud announces a rename or a
 * new photo once, as the repository's event, and no agent scoped to it takes a new version, so
 * an agent's `scope` shows whichever is newer by repository version: its own or this.
 */
export interface RepositoryShown {
    readonly name?: { readonly value: string; readonly version: string };
    readonly avatar?: { readonly value: unknown; readonly version: string };
}

/**
 * What one `repository.updated` leaves of its repository, read at this boundary because the protocol package
 * does not name Happy Cloud's repository events. `undefined` for a payload that names none.
 */
export function repositoryShownFold(
    repositories: ReadonlyMap<string, RepositoryShown>,
    payload: unknown,
): { readonly repositoryId: string; readonly shown: RepositoryShown } | undefined {
    if (typeof payload !== "object" || payload === null) return undefined;
    const { repositoryId, version, changes } = payload as Record<string, unknown>;
    if (typeof repositoryId !== "string" || typeof version !== "string") return undefined;
    if (typeof changes !== "object" || changes === null) return undefined;
    const held = repositories.get(repositoryId);
    const { name, avatar } = changes as Record<string, unknown>;
    const later = (field: { readonly version: string } | undefined): boolean =>
        field === undefined || version.localeCompare(field.version) > 0;
    const shown: RepositoryShown = {
        ...held,
        ...(typeof name === "string" && later(held?.name)
            ? { name: { value: name, version } }
            : {}),
        ...(avatar !== undefined && later(held?.avatar)
            ? { avatar: { value: avatar, version } }
            : {}),
    };
    return { repositoryId, shown };
}

/** The repository an agent's wire `scope` names, which the protocol package does not type yet. */
export function agentScopeRepositoryId(agent: Agent): string | undefined {
    const scope = (agent as { readonly scope?: unknown }).scope;
    if (typeof scope !== "object" || scope === null) return undefined;
    const { repositoryId } = scope as Record<string, unknown>;
    return typeof repositoryId === "string" && repositoryId !== "" ? repositoryId : undefined;
}

/**
 * `agent` and its subtask tree with each scope's name and photo taken from `repositories` where
 * that is newer than the repository version the scope was read at. A scope without
 * `repositoryVersion` is older than every event. The same agent when nothing is newer.
 *
 * `proofs/HappyDesktop/AgentStore.lean` models this.
 */
export function agentScopeNewest(
    agent: Agent,
    repositories: ReadonlyMap<string, RepositoryShown>,
): Agent {
    let next = agent;
    const repositoryId = agentScopeRepositoryId(agent);
    const shown = repositoryId === undefined ? undefined : repositories.get(repositoryId);
    if (shown !== undefined) {
        const scope = (agent as unknown as { readonly scope: Record<string, unknown> }).scope;
        // The empty version sorts below every other, as an agent read without one is older.
        const read = typeof scope.repositoryVersion === "string" ? scope.repositoryVersion : "";
        const name = shown.name !== undefined && shown.name.version.localeCompare(read) > 0;
        const avatar = shown.avatar !== undefined && shown.avatar.version.localeCompare(read) > 0;
        if (
            (name && scope.name !== shown.name!.value) ||
            (avatar && scope.avatar !== shown.avatar!.value)
        )
            next = {
                ...agent,
                scope: {
                    ...scope,
                    ...(name ? { name: shown.name!.value } : {}),
                    ...(avatar ? { avatar: shown.avatar!.value } : {}),
                },
            } as Agent;
    }
    const children = next.subtasks;
    if (children === undefined || children.length === 0) return next;
    const scoped = children.map((child) => agentScopeNewest(child, repositories));
    return scoped.every((child, at) => child === children[at])
        ? next
        : { ...next, subtasks: scoped };
}
