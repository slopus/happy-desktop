import type { Agent, Bot, HappyAgentEvent, Task } from "@slopus/happy-agent-client";

/*
 * Happy Cloud has no workspaces (happy-cluster 879dff0ad): its desktop bootstrap carries no
 * `workspaces`, and its agents, bots and tasks no `workspaceId`. A conversation there is a bot or
 * a task: the owner of one root agent, which every agent names as `rootAgentId` and which a bot
 * or task carries inline as `agent`. The published client this package pins still describes the
 * workspace fields as required and the desktop keys a conversation's rows by them, so on a
 * Happy Cloud connection the connection states them here, where the cloud's objects arrive:
 * a bot's or task's `workspaceId` is its own ID, and an agent's is the ID of the bot or task
 * that owns its root agent. These run only on a connection opened with `happyCloud`; a Happy
 * Agent daemon's workspaces pass through untouched.
 */

/** An agent as Happy Cloud sends it: its conversation named by its root agent. */
type CloudAgent = Agent & { readonly rootAgentId?: string };

/** The root agent of `agent`'s conversation; a root is its own. */
export function agentRootId(agent: Agent): string {
    return (agent as CloudAgent).rootAgentId ?? agent.id;
}

/** `agent` and its subtasks, each naming `ownerId` as its `workspaceId`. Unchanged ones are kept. */
export function agentOwnerNamed(agent: Agent, ownerId: string): Agent {
    const subtasks = agent.subtasks?.map((subtask) => agentOwnerNamed(subtask, ownerId));
    const subtasksSame =
        subtasks === undefined || subtasks.every((subtask, at) => subtask === agent.subtasks![at]);
    if (agent.workspaceId === ownerId && subtasksSame) return agent;
    return {
        ...agent,
        workspaceId: ownerId,
        ...(subtasks === undefined || subtasksSame ? {} : { subtasks }),
    };
}

/** The bot named by its own ID, as its conversation's agents are. */
export function botOwnerNamed(bot: Bot): Bot {
    const agent = agentOwnerNamed(bot.agent, bot.id);
    if (bot.workspaceId === bot.id && agent === bot.agent) return bot;
    return { ...bot, agent, workspaceId: bot.id };
}

/** The task named by its own ID, as its conversation's agents are. */
export function taskOwnerNamed(task: Task): Task {
    const agent = agentOwnerNamed(task.agent, task.id);
    if (task.workspaceId === task.id && agent === task.agent) return task;
    return { ...task, agent, workspaceId: task.id };
}

/**
 * Happy Cloud's desktop bootstrap with no projects or workspaces, its bots and tasks named by
 * their own IDs, and each archived agent by the bot or task that owns its root agent, or by
 * that root agent when this bootstrap lists no such owner.
 */
export function desktopBootstrapCloud<
    T extends {
        readonly archivedAgents?: readonly Agent[];
        readonly bots?: readonly Bot[];
        readonly projects: readonly unknown[];
        readonly tasks?: readonly Task[];
        readonly workspaces: readonly unknown[];
    },
>(bootstrap: T): T {
    const owners = new Map<string, string>();
    for (const owner of [...(bootstrap.bots ?? []), ...(bootstrap.tasks ?? [])])
        owners.set(owner.agent.id, owner.id);
    return {
        ...bootstrap,
        projects: [],
        workspaces: [],
        ...(bootstrap.bots === undefined ? {} : { bots: bootstrap.bots.map(botOwnerNamed) }),
        ...(bootstrap.tasks === undefined ? {} : { tasks: bootstrap.tasks.map(taskOwnerNamed) }),
        ...(bootstrap.archivedAgents === undefined
            ? {}
            : {
                  archivedAgents: bootstrap.archivedAgents.map((agent) =>
                      agentOwnerNamed(
                          agent,
                          owners.get(agentRootId(agent)) ?? agentRootId(agent),
                      ),
                  ),
              }),
    };
}

/**
 * A Happy Cloud event with every agent, bot or task it carries named by its owner.
 * `agentOwned` names a lone agent, which only the connection's catalog can place.
 */
export function eventCloud(
    event: HappyAgentEvent,
    agentOwned: (agent: Agent) => Agent,
): HappyAgentEvent {
    switch (event.type) {
        case "agent.created":
            return {
                ...event,
                payload: { ...event.payload, agent: agentOwned(event.payload.agent) },
            };
        case "agent.updated": {
            const { subtasks } = event.payload.changes;
            if (subtasks === undefined) return event;
            const changes = { ...event.payload.changes, subtasks: subtasks.map(agentOwned) };
            return { ...event, payload: { ...event.payload, changes } };
        }
        case "bot.created":
            return {
                ...event,
                payload: { ...event.payload, bot: botOwnerNamed(event.payload.bot) },
            };
        case "bot.updated": {
            const { agent } = event.payload.changes;
            if (agent === undefined) return event;
            const named = agentOwnerNamed(agent, event.payload.botId);
            const changes = { ...event.payload.changes, agent: named };
            return { ...event, payload: { ...event.payload, changes } };
        }
        case "task.created":
            return {
                ...event,
                payload: { ...event.payload, task: taskOwnerNamed(event.payload.task) },
            };
        case "task.updated": {
            const { agent } = event.payload.changes;
            if (agent === undefined) return event;
            const named = agentOwnerNamed(agent, event.payload.taskId);
            const changes = { ...event.payload.changes, agent: named };
            return { ...event, payload: { ...event.payload, changes } };
        }
        default:
            return event;
    }
}
