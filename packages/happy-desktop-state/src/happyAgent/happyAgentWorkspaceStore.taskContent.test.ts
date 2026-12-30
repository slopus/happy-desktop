import type { DaemonConfig } from "happy-desktop-client";
import { expect, it } from "vitest";
import { happyAgentTaskContentsCreate } from "../taskContent/taskContents.js";
import type { HappyAgentChatStore } from "./happyAgentChatStore.js";
import type { HappyAgentWorkspaceClient } from "./happyAgentClient.js";
import type { HappyAgentSessionListSnapshot } from "./happyAgentSessionListStore.js";
import type {
    HappyAgentGroupId,
    HappyAgentScrollPosition,
    HappyAgentSessionId,
    HappyAgentTask,
} from "./happyAgentTypes.js";
import { happyAgentWorkspaceStoreCreate } from "./happyAgentWorkspaceStore.js";

/* An agent may turn its own task into a quest while people have it open. The
 * quest takes the centre and the conversation that was there goes to the side,
 * as the same conversation: its draft, its place and its address stay. */

const AGENT = "agentrelaunch" as HappyAgentSessionId;
const GROUP = "ws_relaunch" as HappyAgentGroupId;
const ABOUT = { kind: "quest", id: AGENT as string, format: 1 };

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

const TASK = {
    id: "task_relaunch",
    workspaceId: GROUP,
    name: "Website relaunch",
    conversation: {
        id: AGENT,
        title: "Website relaunch",
        subtitle: "",
        updatedAt: 1,
        activity: "running",
        participants: [],
    },
    subtasks: [],
    owner: null,
    ownerLeftAt: null,
    path: "/tasks/relaunch",
    displayPath: "~/tasks/relaunch",
    createdAt: 1,
    archived: false,
    canArchive: true,
    layout: null,
    membership: { orderKey: "a1" },
} as unknown as HappyAgentTask;

async function open(...featureFlags: string[]) {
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
        tasks: [TASK],
        taskDirectory: [TASK],
        tasksArchived: [],
        tasksJoining: new Set(),
        taskFailures: new Map(),
    } as unknown as HappyAgentSessionListSnapshot;
    const listeners = new Set<() => void>();
    const chat = {
        sessionId: AGENT,
        ready: true,
        session: { type: "loading" },
        entries: [{ kind: "notice", id: "n1", level: "info", sequence: "1", text: "Working" }],
        slashCommands: [],
        runStatus: "running",
        workingPhase: "working",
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
    let chatsRead = 0;
    const contents = happyAgentTaskContentsCreate({
        request: (() => Promise.reject(new Error("A quest has no content to read"))) as never,
        client: { endpoint: "http://cloud.test", getUsers: () => Promise.reject(new Error()) },
        sync: inert() as never,
        artifacts: { client: inert() as never },
        configFollow: (listener) => {
            listener({
                featureFlags,
                taskContentKinds: [{ kind: "quest", format: 1 }],
            } as unknown as DaemonConfig);
            return () => undefined;
        },
    });
    const client = over({
        happyCloud: true,
        models: {
            get: () => ({ type: "loading" }),
            load: () => new Promise(() => undefined),
            subscribe: () => () => undefined,
        },
        sessionList: () =>
            over({
                get: () => list,
                subscribe: (listener: () => void) => {
                    listeners.add(listener);
                    return () => listeners.delete(listener);
                },
            }),
        chat: () => {
            chatsRead++;
            return Promise.resolve({
                store: over({
                    get: () => chat,
                    draftSet: () => Promise.resolve(),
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
    const workspace = happyAgentWorkspaceStoreCreate(client, {});
    workspace.subscribe(() => undefined);
    contents.store.subscribe(() => undefined);
    workspace.conversationOpen(AGENT, GROUP);
    await Promise.resolve();
    await Promise.resolve();
    return {
        workspace,
        contents: contents.store,
        chatsRead: () => chatsRead,
        turn: () => {
            const task = { ...list.tasks[0]!, about: ABOUT };
            list = { ...list, tasks: [task], taskDirectory: [task] };
            for (const listener of listeners) listener();
        },
    };
}

const ready = (workspace: Awaited<ReturnType<typeof open>>["workspace"]) => {
    const { conversation } = workspace.get();
    if (conversation.type !== "ready") throw new Error("The conversation is not open");
    return conversation.value;
};

it("turns an open chat into a quest in place, with documents off, keeping its draft and its place", async () => {
    const { workspace, contents, turn, chatsRead } = await open("quests");
    const place: HappyAgentScrollPosition = {
        type: "row",
        rowKey: "notice:n1",
        offset: -48,
        viewportInset: 700,
    };
    workspace.composerTextUpdate(AGENT, "A half-written thought");
    workspace.conversationScrollUpdate(AGENT, place);
    const before = workspace.get();
    expect(before.taskContent).toBeUndefined();

    turn();
    const after = workspace.get();
    expect(after.taskContent).toEqual({ kind: "quest", agentId: AGENT });
    expect(workspace.panel.get().taskSide).toMatchObject({ shown: true, front: "conversation" });
    expect(after.address).toEqual(before.address);
    const conversation = ready(workspace);
    expect(conversation.composer.get().text).toBe("A half-written thought");
    expect(conversation.scrollPosition).toEqual(place);
    expect(conversation.running).toBe(true);
    // The same conversation, never read again.
    expect(chatsRead()).toBe(1);
    // Agents make quests: nobody is offered to.
    expect(contents.get()).toMatchObject({ shown: ["quest"], offered: [] });
});

it("leaves a quest the plain task it also is while the server has quests off", async () => {
    const { workspace, turn } = await open("documents");
    turn();
    expect(workspace.get().taskContent).toBeUndefined();
});
