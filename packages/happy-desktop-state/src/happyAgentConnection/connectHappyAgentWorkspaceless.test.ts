import { afterEach, expect, it, vi } from "vitest";
import type { Agent, Bot, HappyAgentClient, Task } from "@slopus/happy-agent-client";
import { connectHappyAgent } from "./connectHappyAgent.js";
import type { BotGroup, HappyAgentConnection, TaskGroup } from "./types.js";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";

/* Happy Cloud has no workspaces: its bootstrap carries no `workspaces`, and its agents, bots
 * and tasks no `workspaceId`; each conversation is named by its root agent. The sidebar still
 * lists every bot and task, keyed by that root agent. */

const openConnections: HappyAgentConnection[] = [];

afterEach(() => {
    for (const connection of openConnections.splice(0)) connection.close();
});

/** The agent as the cloud sends it: no workspace, its conversation named by its root. */
function cloudAgent(agent: Agent, rootAgentId: string): Agent {
    const { workspaceId: _workspaceId, ...rest } = agent;
    return { ...rest, rootAgentId } as unknown as Agent;
}

it("lists the cloud's bots and tasks from a bootstrap without workspaces", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.taskSeed({ id: "task_cloud", name: "Launch", joinedKey: "5" });
    const seeded = await daemon.client.getDesktopBootstrap();
    const seededTask = seeded.tasks![0]!;
    const taskAgent = cloudAgent(seededTask.agent, seededTask.agent.id);
    const { workspaceId: _taskWorkspaceId, ...taskFields } = seededTask;
    const task = { ...taskFields, agent: taskAgent } as unknown as Task;
    const botAgent = cloudAgent(
        { ...seededTask.agent, id: "agent_bot", title: "Helper" },
        "agent_bot",
    );
    const archived = cloudAgent(
        { ...seededTask.agent, id: "agent_old", archivedAt: 2, title: "Old" },
        "agent_bot",
    );
    const bot = {
        id: "bot_cloud",
        name: "Helper",
        username: "helper",
        kind: "personal",
        compute: { type: "sandbox" },
        status: "active",
        avatar: null,
        agent: botAgent,
        orderKey: "1",
        version: "v1",
        createdAt: 1,
        updatedAt: 1,
        archivedAt: null,
    } as unknown as Bot;
    const { workspaces: _workspaces, ...cloud } = {
        ...seeded,
        projects: [],
        bots: [bot],
        tasks: [task],
        archivedAgents: [archived],
    };
    const client = {
        ...daemon.client,
        getDesktopBootstrap: () => Promise.resolve(cloud),
    } as unknown as HappyAgentClient;

    const connection = connectHappyAgent({
        endpoint: "http://happy-agent.test/",
        token: "token",
        client,
        wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
        now: () => 1_000,
    });
    openConnections.push(connection);
    const watch: { bots: readonly BotGroup[]; tasks: readonly TaskGroup[]; errors: unknown[] } = {
        bots: [],
        tasks: [],
        errors: [],
    };
    connection.connectGroups({
        onChange(_projects, _state, bots, tasks) {
            watch.bots = bots;
            watch.tasks = tasks;
        },
        onError: (error) => watch.errors.push(error),
    });

    await vi.waitFor(() => {
        expect(watch.bots).toHaveLength(1);
        expect(watch.tasks).toHaveLength(1);
    });
    expect(watch.errors).toEqual([]);
    expect(watch.bots[0]).toMatchObject({
        id: "bot_cloud",
        name: "Helper",
        workspaceId: "agent_bot",
        session: { id: "agent_bot" },
    });
    expect(watch.tasks[0]).toMatchObject({
        id: "task_cloud",
        name: "Launch",
        membership: { orderKey: "5" },
        workspaceId: seededTask.agent.id,
        session: { id: seededTask.agent.id },
    });
});
