import type { DaemonConfig } from "happy-desktop-client";
import { expect, it } from "vitest";
import { happyAgentTaskContentsCreate } from "../taskContent/taskContents.js";
import type { HappyAgentChatStore } from "./happyAgentChatStore.js";
import type { HappyAgentWorkspaceClient } from "./happyAgentClient.js";
import type { HappyAgentSessionListSnapshot } from "./happyAgentSessionListStore.js";
import type {
    HappyAgentBotSubtask,
    HappyAgentGroupId,
    HappyAgentScrollPosition,
    HappyAgentSessionId,
    HappyAgentTask,
} from "./happyAgentTypes.js";
import {
    happyAgentWorkspaceMemoryStoreCreate,
    type HappyAgentWorkspaceMemoryDocument,
} from "./happyAgentWorkspaceMemory.js";
import {
    happyAgentWorkspaceStoreCreate,
    type HappyAgentWorkspaceOutput,
} from "./happyAgentWorkspaceStore.js";

/* A project's strip has its people, and the threads somebody opened. A thread
 * opened from anywhere gets a tab there; closing the tab is all closing does. */

const GROUP = "ws_launch" as HappyAgentGroupId;
const COORDINATOR = "coordinator" as HappyAgentSessionId;
const MINE = "annsagent" as HappyAgentSessionId;
const BOBS = "bobsagent" as HappyAgentSessionId;
const PRICING = "pricing" as HappyAgentSessionId;
const COPY = "pricingcopy" as HappyAgentSessionId;
const FORM = "signupform" as HappyAgentSessionId;

function inert(): unknown {
    return new Proxy(() => undefined, {
        get: (_target, property) =>
            property === "then"
                ? undefined
                : property === Symbol.iterator
                  ? function* () {}
                  : inert(),
        apply: () => undefined,
    });
}
const over = (target: Record<PropertyKey, unknown>) =>
    new Proxy(target, {
        get: (held, property) => (property in held ? held[property] : inert()),
    });

const conversation = (id: string) => ({
    id,
    title: id,
    subtitle: "",
    updatedAt: 1,
    activity: "idle",
    participants: [],
});
const thread = (id: string, ...subtasks: HappyAgentBotSubtask[]) =>
    ({ conversation: conversation(id), subtasks }) as unknown as HappyAgentBotSubtask;
const agent = (id: string, userId: string, ...subtasks: HappyAgentBotSubtask[]) =>
    ({ ...thread(id, ...subtasks), member: true, actsForUserId: userId }) as HappyAgentBotSubtask;

/** Ann's agent made Pricing, which made Copy; Bob's made the form. */
const SUBTASKS = [
    agent(MINE, "ann", thread(PRICING, thread(COPY))),
    agent(BOBS, "bob", thread(FORM)),
];
const PROJECT = {
    id: "task_launch",
    workspaceId: GROUP,
    name: "Launch",
    about: { kind: "project", id: COORDINATOR as string, format: 1 },
    conversation: conversation(COORDINATOR),
    subtasks: SUBTASKS,
    owner: null,
    ownerLeftAt: null,
    path: "/tasks/launch",
    displayPath: "~/tasks/launch",
    createdAt: 1,
    archived: false,
    canArchive: true,
    layout: null,
    membership: { orderKey: "a1" },
} as unknown as HappyAgentTask;

function chatOf(sessionId: string) {
    return {
        sessionId,
        ready: true,
        session: { type: "loading" },
        entries: [
            { kind: "notice", id: `${sessionId}1`, level: "info", sequence: "1", text: "Hi" },
        ],
        slashCommands: [],
        runStatus: "idle",
        transcriptComplete: true,
        loadingMore: false,
        queuedMessages: [],
        requestSubmissions: [],
        requestSelections: new Map(),
        tasks: [],
        subagents: [],
        backgroundProcesses: [],
        detachedBackgroundProcessIds: new Set(),
        showReasoning: false,
        expandedTurnIds: new Set(),
        usageLoading: false,
        activityPanelOpen: false,
        modelLocked: false,
    };
}

async function open({
    flags = ["projects"],
    saved,
}: {
    flags?: readonly string[];
    /** What the run before left behind. */
    saved?: HappyAgentWorkspaceMemoryDocument;
} = {}) {
    let list = {
        projects: { type: "ready", value: [] },
        bots: [],
        botsCreating: [],
        archivedSessions: [],
        catalogRevision: 1,
        sessionCreateFailures: new Map(),
        worktreeCreateFailures: new Map(),
        projectCreateFailures: new Map(),
        subtaskFailures: new Map(),
        tasks: [PROJECT],
        taskDirectory: [PROJECT],
        tasksArchived: [],
        tasksJoining: new Set(),
        taskFailures: new Map(),
    } as unknown as HappyAgentSessionListSnapshot;
    const listeners = new Set<() => void>();
    const asked: string[] = [];
    const chats = new Map<string, ReturnType<typeof chatOf>>();
    const contents = happyAgentTaskContentsCreate({
        request: (() => Promise.reject(new Error("Nothing to read"))) as never,
        client: { endpoint: "http://cloud.test", getUsers: () => Promise.reject(new Error()) },
        sync: inert() as never,
        artifacts: { client: inert() as never },
        configFollow: (listener) => {
            listener({
                featureFlags: flags,
                taskContentKinds: [{ kind: "project", format: 1 }],
            } as unknown as DaemonConfig);
            return () => undefined;
        },
    });
    let document = saved;
    const client = over({
        happyCloud: true,
        memory: happyAgentWorkspaceMemoryStoreCreate({
            read: () => document,
            write: (next) => {
                document = next;
            },
        }),
        models: {
            get: () => ({ type: "loading" }),
            load: () => new Promise(() => undefined),
            subscribe: () => () => undefined,
        },
        sessionList: () =>
            new Proxy(
                {
                    get: () => list,
                    subscribe: (listener: () => void) => {
                        listeners.add(listener);
                        return () => listeners.delete(listener);
                    },
                } as Record<PropertyKey, unknown>,
                {
                    get: (held, property) => {
                        if (property in held) return held[property];
                        // Anything done to a conversation would be asked for here.
                        return (...args: unknown[]) => {
                            if (
                                /(archive|stop|close|leave|discard)(?!.*Status$)/i.test(
                                    String(property),
                                )
                            )
                                asked.push(`${String(property)} ${String(args[0])}`);
                            return undefined;
                        };
                    },
                },
            ),
        teamProjects: () => over({ viewerId: () => "ann" }),
        chat: (sessionId: string) => {
            // The host keeps what was typed into each.
            const chat = chats.get(sessionId) ?? chatOf(sessionId);
            chats.set(sessionId, chat);
            return Promise.resolve({
                store: over({
                    get: () => chat,
                    draftSet: (draft: string, draftUpdatedAt: number) => {
                        Object.assign(chat, { draft, draftUpdatedAt });
                        return Promise.resolve();
                    },
                    subscribe: () => () => undefined,
                }) as unknown as HappyAgentChatStore,
                [Symbol.dispose]: () => undefined,
            });
        },
        taskContents: () => contents.store,
        taskContentsWriter: () => contents.writer,
        openInTargetsRead: () => new Promise(() => undefined),
        workspaceFilesSubscribe: () => () => undefined,
    }) as unknown as HappyAgentWorkspaceClient;
    const outputs: HappyAgentWorkspaceOutput[] = [];
    const workspace = happyAgentWorkspaceStoreCreate(client, {
        output: (event) => outputs.push(event),
    });
    workspace.subscribe(() => undefined);
    contents.store.subscribe(() => undefined);
    const settle = async () => {
        for (let turn = 0; turn < 4; turn++) await Promise.resolve();
    };
    return {
        workspace,
        outputs,
        asked,
        saved: () => document,
        tabs: () => workspace.get().teamProjectThreadTabs,
        show: async (agentId: HappyAgentSessionId) => {
            workspace.conversationOpen(agentId, GROUP);
            await settle();
        },
        subtasksSet: (subtasks: readonly HappyAgentBotSubtask[]) => {
            const project = { ...PROJECT, subtasks };
            list = { ...list, tasks: [project], taskDirectory: [project] };
            for (const listener of listeners) listener();
        },
    };
}

const ready = (workspace: Awaited<ReturnType<typeof open>>["workspace"]) => {
    const { conversation: shown } = workspace.get();
    if (shown.type !== "ready") throw new Error("The conversation is not open");
    return shown.value;
};

it("opens a tab for a thread, at any depth, and for the coordinator, once each", async () => {
    const { show, tabs } = await open();
    await show(MINE);
    await show(BOBS);
    // A person's agent has its own tab already.
    expect(tabs()).toEqual([]);
    await show(PRICING);
    await show(COPY);
    await show(COORDINATOR);
    await show(PRICING);
    await show(MINE);
    expect(tabs()).toEqual([PRICING, COPY, COORDINATOR]);
});

it("keeps what was typed and where it was scrolled while switching between threads", async () => {
    const { workspace, show } = await open();
    const place: HappyAgentScrollPosition = {
        type: "row",
        rowKey: `notice:${PRICING}1`,
        offset: -48,
        viewportInset: 700,
    };
    await show(PRICING);
    workspace.composerTextUpdate(PRICING, "A half-written thought");
    workspace.conversationScrollUpdate(PRICING, place);
    await show(FORM);
    expect(ready(workspace).conversationId).toBe(FORM);
    expect(ready(workspace).composer.get().text).toBe("");
    await show(PRICING);
    expect(ready(workspace).composer.get().text).toBe("A half-written thought");
    expect(ready(workspace).scrollPosition).toEqual(place);
});

it("closes the tab on screen and nothing else, and shows the one read before it", async () => {
    const { workspace, outputs, asked, show, tabs } = await open();
    await show(MINE);
    await show(PRICING);
    await show(BOBS);
    await show(FORM);
    outputs.length = 0;
    workspace.teamProjectThreadTabClose(FORM);
    expect(tabs()).toEqual([PRICING]);
    expect(outputs).toEqual([
        {
            type: "conversationOpenRequested",
            location: { groupId: GROUP, sessionId: BOBS },
        },
    ]);
    // Until the window goes there it stays closed.
    await Promise.resolve();
    expect(tabs()).toEqual([PRICING]);
    expect(asked).toEqual([]);
});

it("closes a tab behind the one on screen without going anywhere", async () => {
    const { workspace, outputs, show, tabs } = await open();
    await show(PRICING);
    await show(FORM);
    outputs.length = 0;
    workspace.teamProjectThreadTabClose(PRICING);
    expect(tabs()).toEqual([FORM]);
    expect(outputs).toEqual([]);
    expect(ready(workspace).conversationId).toBe(FORM);
});

it("goes to the project when nothing else there was read", async () => {
    const { workspace, outputs, show } = await open();
    await show(PRICING);
    outputs.length = 0;
    workspace.teamProjectThreadTabClose(PRICING);
    expect(outputs).toEqual([{ type: "groupOpenRequested", groupId: GROUP }]);
});

it("opens a closed thread again, at the end", async () => {
    const { workspace, show, tabs } = await open();
    await show(PRICING);
    await show(FORM);
    workspace.teamProjectThreadTabClose(PRICING);
    await show(PRICING);
    expect(tabs()).toEqual([FORM, PRICING]);
    // Stepping back to a closed one opens it as any way in does.
    workspace.teamProjectThreadTabClose(PRICING);
    await show(FORM);
    await show(PRICING);
    expect(tabs()).toEqual([FORM, PRICING]);
});

it("has the same threads open after a restart", async () => {
    const before = await open();
    await before.show(PRICING);
    await before.show(FORM);
    const after = await open({ saved: JSON.parse(JSON.stringify(before.saved())) });
    await after.show(MINE);
    expect(after.tabs()).toEqual([PRICING, FORM]);
});

it("keeps the tab of a thread that leaves the project only until another is opened", async () => {
    const { show, tabs, subtasksSet } = await open();
    await show(PRICING);
    await show(FORM);
    subtasksSet([agent(MINE, "ann", thread(PRICING)), agent(BOBS, "bob")]);
    expect(tabs()).toContain(FORM);
    await show(COORDINATOR);
    expect(tabs()).toEqual([PRICING, COORDINATOR]);
});

it("has no such tabs while the server has projects off", async () => {
    const { workspace, show, tabs, saved } = await open({ flags: [] });
    await show(PRICING);
    workspace.teamProjectThreadTabClose(PRICING);
    expect(workspace.get().teamProject).toBeUndefined();
    expect(tabs()).toBeUndefined();
    expect(JSON.stringify(saved() ?? {})).not.toContain("threadTabs");
});
