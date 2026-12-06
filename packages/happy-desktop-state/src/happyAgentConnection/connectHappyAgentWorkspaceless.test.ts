import { afterEach, expect, it, vi } from "vitest";
import { HappyAgentClient, type Agent, type Bot, type Task } from "@slopus/happy-agent-client";
import { happyAgentCloudFileTreeRead } from "../happyAgent/happyAgentClient.js";
import { connectHappyAgent } from "./connectHappyAgent.js";
import type { BotGroup, HappyAgentConnection, TaskGroup } from "./types.js";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";

/* Happy Cloud has no workspaces: its bootstrap carries no `workspaces`, and its agents, bots
 * and tasks no `workspaceId`; each conversation is a bot or task owning one root agent. The
 * sidebar still lists every bot and task, each named by its own ID. */

const openConnections: HappyAgentConnection[] = [];

afterEach(() => {
    for (const connection of openConnections.splice(0)) connection.close();
});

/** The client methods whose routes are under `/v0/projects` or `/v0/workspaces`. */
const PROJECT_OR_WORKSPACE_ROUTES = new Set([
    "archiveProject",
    "archiveWorkspace",
    "cloneProject",
    "closeWorkspaceBridge",
    "createWorkspace",
    "getFileTree",
    "getProject",
    "getWorkspace",
    "getWorkspaceGit",
    "listProjects",
    "listTerminals",
    "listWorkspaceBridges",
    "listWorkspaces",
    "openTerminal",
    "readFile",
    "readFileRevision",
    "registerProject",
    "renameProject",
    "renameWorkspace",
    "reorderProject",
    "reorderWorkspace",
    "searchFiles",
    "watchGit",
    "writeFile",
]);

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
    const botSubtask = cloudAgent(
        { ...seededTask.agent, id: "agent_sub", parentAgentId: "agent_bot", title: "Sub" },
        "agent_bot",
    );
    const botAgent = cloudAgent(
        {
            ...seededTask.agent,
            id: "agent_bot",
            title: "Helper",
            subtasks: [botSubtask],
            compute: { type: "computer", computerId: "cmp_1" },
        } as unknown as Agent,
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
        happyCloud: true,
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
        workspaceId: "bot_cloud",
        session: { id: "agent_bot" },
        subtasks: [{ workspaceId: "bot_cloud", session: { id: "agent_sub" } }],
    });
    expect(watch.tasks[0]).toMatchObject({
        id: "task_cloud",
        name: "Launch",
        membership: { orderKey: "5" },
        workspaceId: "task_cloud",
        session: { id: seededTask.agent.id },
    });

    // Opening the bot and the task asks nothing of a project or workspace route.
    for (const sessionId of ["agent_bot", seededTask.agent.id]) {
        const opened = connection.connectSession({
            sessionId,
            onChange: () => undefined,
            onError: () => undefined,
        });
        await new Promise((resolve) => setTimeout(resolve, 20));
        opened.close();
    }
    expect(daemon.calls.length).toBeGreaterThan(1);
    const owned = daemon.calls
        .map((call) => call.method)
        .filter((method) => PROJECT_OR_WORKSPACE_ROUTES.has(method));
    expect(owned).toEqual([]);

    // The Files panel reads the bot's folder through its agent, on the computer it is on.
    expect(connection.conversationAt("bot_cloud")).toEqual({
        agentId: "agent_bot",
        computerId: "cmp_1",
    });
    expect(connection.conversationAt("task_cloud")).toEqual({
        agentId: seededTask.agent.id,
        computerId: null,
    });
    const requested: string[] = [];
    const files = new HappyAgentClient({
        endpoint: "http://happy-agent.test/",
        token: "token",
        fetch: async (input) => {
            requested.push(String(input instanceof Request ? input.url : input));
            return Response.json({
                entries: [{ name: "README.md", path: "README.md", type: "file" }],
                nextCursor: null,
            });
        },
    });
    const at = connection.conversationAt("bot_cloud")!;
    const read = await happyAgentCloudFileTreeRead(
        files,
        { agentId: at.agentId, computerId: at.computerId! },
        "",
    );
    expect(read).toEqual({
        kind: "page",
        page: { entries: [{ kind: "file", name: "README.md", path: "README.md" }] },
    });
    expect(requested).toHaveLength(1);
    const url = new URL(requested[0]!);
    expect(url.pathname).toBe("/v0/agents/agent_bot/file-tree");
    expect(url.searchParams.get("computerId")).toBe("cmp_1");
    // A task with no compute has no folder yet, and nothing is asked.
    expect(await happyAgentCloudFileTreeRead(files, null, "")).toEqual({
        kind: "unavailable",
        reason: "noCompute",
    });
    expect(requested).toHaveLength(1);
});
