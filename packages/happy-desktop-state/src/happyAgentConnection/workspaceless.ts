import type { Agent, Bot, HappyAgentEvent, Task } from "@slopus/happy-agent-client";

/*
 * Happy Cloud has no workspaces (happy-cluster 879dff0ad): its desktop bootstrap carries no
 * `workspaces`, and its agents, bots and tasks no `workspaceId`. Each conversation is instead
 * named by its root agent, which every agent states as `rootAgentId` and which a bot or task
 * carries inline as `agent`. The published client this package pins still describes the
 * workspace fields as required, so the connection fills them here, where the cloud's objects
 * arrive, with the conversation's root agent ID: the key a workspace used to stand for. A
 * daemon that still sends workspaces passes through unchanged.
 */

/** An agent as Happy Cloud sends it: its conversation named by its root agent. */
type WireAgent = Omit<Agent, "subtasks" | "workspaceId"> & {
    readonly rootAgentId?: string;
    readonly subtasks?: readonly WireAgent[];
    readonly workspaceId?: string;
};

/** The agent with `workspaceId` stated, as its conversation's root agent ID when absent. */
export function agentWorkspaced(agent: Agent): Agent {
    const wire = agent as WireAgent;
    const subtasks = wire.subtasks?.map((subtask) => agentWorkspaced(subtask as Agent));
    const changed =
        wire.workspaceId === undefined ||
        (subtasks !== undefined && subtasks.some((subtask, at) => subtask !== wire.subtasks![at]));
    if (!changed) return agent;
    return {
        ...agent,
        workspaceId: wire.workspaceId ?? wire.rootAgentId ?? agent.id,
        ...(subtasks === undefined ? {} : { subtasks }),
    };
}

/** The bot with its own and its agent's `workspaceId` stated: its agent's conversation. */
export function botWorkspaced(bot: Bot): Bot {
    const agent = agentWorkspaced(bot.agent);
    const workspaceId = (bot as { readonly workspaceId?: string }).workspaceId;
    if (agent === bot.agent && workspaceId !== undefined) return bot;
    return { ...bot, agent, workspaceId: workspaceId ?? agent.workspaceId };
}

/** The task with its own and its agent's `workspaceId` stated: its agent's conversation. */
export function taskWorkspaced(task: Task): Task {
    const agent = agentWorkspaced(task.agent);
    const workspaceId = (task as { readonly workspaceId?: string }).workspaceId;
    if (agent === task.agent && workspaceId !== undefined) return task;
    return { ...task, agent, workspaceId: workspaceId ?? agent.workspaceId };
}

/**
 * The desktop bootstrap with every owner list present and every agent, bot and task naming
 * its conversation. Happy Cloud keeps sending an empty `projects` but no `workspaces`.
 */
export function desktopBootstrapWorkspaced<
    T extends {
        readonly archivedAgents?: readonly Agent[];
        readonly bots?: readonly Bot[];
        readonly projects: readonly unknown[];
        readonly tasks?: readonly Task[];
        readonly workspaces: readonly unknown[];
    },
>(bootstrap: T): T {
    const wire = bootstrap as Partial<T>;
    return {
        ...bootstrap,
        projects: wire.projects ?? [],
        workspaces: wire.workspaces ?? [],
        ...(bootstrap.bots === undefined ? {} : { bots: bootstrap.bots.map(botWorkspaced) }),
        ...(bootstrap.tasks === undefined ? {} : { tasks: bootstrap.tasks.map(taskWorkspaced) }),
        ...(bootstrap.archivedAgents === undefined
            ? {}
            : { archivedAgents: bootstrap.archivedAgents.map(agentWorkspaced) }),
    };
}

/** The event with every agent, bot or task it carries naming its conversation. */
export function eventWorkspaced(event: HappyAgentEvent): HappyAgentEvent {
    switch (event.type) {
        case "agent.created":
            return {
                ...event,
                payload: { ...event.payload, agent: agentWorkspaced(event.payload.agent) },
            };
        case "agent.updated": {
            const { subtasks } = event.payload.changes;
            if (subtasks === undefined) return event;
            const changes = { ...event.payload.changes, subtasks: subtasks.map(agentWorkspaced) };
            return { ...event, payload: { ...event.payload, changes } };
        }
        case "bot.created":
            return {
                ...event,
                payload: { ...event.payload, bot: botWorkspaced(event.payload.bot) },
            };
        case "bot.updated": {
            const { agent } = event.payload.changes;
            if (agent === undefined) return event;
            const changes = { ...event.payload.changes, agent: agentWorkspaced(agent) };
            return { ...event, payload: { ...event.payload, changes } };
        }
        case "task.created":
            return {
                ...event,
                payload: { ...event.payload, task: taskWorkspaced(event.payload.task) },
            };
        case "task.updated": {
            const { agent } = event.payload.changes;
            if (agent === undefined) return event;
            const changes = { ...event.payload.changes, agent: agentWorkspaced(agent) };
            return { ...event, payload: { ...event.payload, changes } };
        }
        default:
            return event;
    }
}
