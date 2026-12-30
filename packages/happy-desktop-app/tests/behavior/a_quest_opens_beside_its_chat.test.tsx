import { act, render } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import type {
    HappyAgentClockStore,
    HappyAgentConnectionStore,
    HappyAgentGroupId,
    HappyAgentModelStore,
    HappyAgentSessionId,
    HappyAgentTask,
    HappyAgentTaskContents,
    HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import {
    appearanceStoreCreate,
    composerSourceOf,
    composerStoreCreate,
    HAPPY_AGENT_GROUP_UNLISTED_REFUSAL,
    HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
    happyAgentAttachmentCompressionsNone,
    happyAgentGroupAccessRefused,
    happyAgentHostNoop,
    happyAgentPanelStoreCreate,
    happyMessagingStoreNoop,
} from "happy-desktop-state";
import {
    AppHappyAgentView,
    type AppHappyAgentDirectorySnapshot,
} from "../../sources/AppHappyAgentView";

/* A quest is a task: its picture, name and owner stand in the centre and its
 * one shared chat beside them. A chat on screen that turns into one keeps the
 * reader's words. Quests are on here and documents are off. */

const AGENT = "agentrelaunch" as HappyAgentSessionId;
const GROUP = "ws_relaunch" as HappyAgentGroupId;
const DRAFT = "A half-written thought";
const NONE = () => () => undefined;
const still = <Value,>(value: Value) => ({
    get: () => value,
    subscribe: NONE,
    [Symbol.dispose]: () => undefined,
});

const PLAIN = {
    id: "task_relaunch",
    workspaceId: GROUP,
    name: "Website relaunch",
    conversation: {
        id: AGENT,
        title: "Website relaunch",
        subtitle: "",
        updatedAt: 1,
        activity: "idle",
        participants: [],
    },
    subtasks: [],
    owner: { userId: "usrmaya", name: "Maya Okafor" },
    ownerLeftAt: null,
    path: "/tasks/relaunch",
    displayPath: "~/tasks/relaunch",
    createdAt: 1,
    archived: false,
    canArchive: true,
    canEdit: true,
    layout: null,
    membership: { orderKey: "a1" },
} as unknown as HappyAgentTask;
const QUEST: HappyAgentTask = { ...PLAIN, about: { kind: "quest", id: AGENT, format: 1 } };

function view(first: HappyAgentTask) {
    const composer = composerStoreCreate(AGENT);
    composer.getState().textUpdate(DRAFT);
    const panel = happyAgentPanelStoreCreate({
        terminalOpen: () => {
            throw new Error("Unexpected terminal");
        },
    });
    const listeners = new Set<() => void>();
    const snapshotOf = (task: HappyAgentTask) => {
        const quest = task.about !== undefined;
        panel.scopeApply(GROUP, AGENT, undefined, null, quest);
        return {
            list: {
                bots: [],
                tasks: [task],
                taskDirectory: [task],
                tasksArchived: [],
                archivedSessions: [],
                taskFailures: new Map(),
                projects: { type: "ready" as const, value: [] },
            },
            layoutOwner: { kind: "task" as const, task },
            ...(quest ? { taskContent: { kind: "quest" as const, agentId: AGENT } } : {}),
            conversation: {
                type: "ready" as const,
                value: {
                    conversationId: AGENT,
                    ready: true,
                    session: { type: "loading" },
                    entries: [],
                    errorAssistance: [],
                    composer: composerSourceOf(composer),
                    running: false,
                    subagentsRunning: false,
                    workingPhase: "idle",
                    transcriptComplete: true,
                    loadingMore: false,
                    queuedMessages: [],
                    requestSubmissions: new Map(),
                    requestSelections: new Map(),
                    tasks: [],
                    subagents: [],
                    backgroundProcesses: [],
                    fileEdits: [],
                    detachedBackgroundProcessIds: new Set(),
                    showReasoning: false,
                    expandedTurnIds: new Set(),
                    expandedMessageIds: new Set(),
                    usageLoading: false,
                    activityPanelOpen: false,
                    modelLocked: false,
                    failureSwitchSupported: false,
                },
            },
            address: { groupId: GROUP, conversationId: AGENT },
            groupAccess: happyAgentGroupAccessRefused(HAPPY_AGENT_GROUP_UNLISTED_REFUSAL),
            recentTabs: [],
            fileTabs: [],
            tabOrder: [],
            openInTargets: [],
            fileViewMode: "unified" as const,
            fileScope: "changed" as const,
            fileLayout: "flat" as const,
            fileTreeExpanded: new Set<string>(),
            fileTreeCollapsed: new Set<string>(),
            fileSearch: { query: "", searching: false },
            workspaceFilesLoading: false,
            fileComments: { comments: [] },
            reviews: new Map(),
        };
    };
    let workspaceSnapshot = snapshotOf(first);
    const agentTitles = { ...still(new Map()), request: () => undefined };
    const workspace = new Proxy(
        {
            get: () => workspaceSnapshot,
            subscribe: (listener: () => void) => {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
            agentTitles: () => agentTitles,
            conversationsRetained: HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
            attachmentCompressions: happyAgentAttachmentCompressionsNone,
            panel,
        } as Record<PropertyKey, unknown>,
        {
            get: (target, property) => (property in target ? target[property] : () => undefined),
        },
    ) as unknown as HappyAgentWorkspaceStore;
    const contents = {
        ...still({
            shown: ["quest"],
            loading: false,
            offered: [],
            unsaved: new Map(),
            failures: new Map(),
            plain: new Set(),
            revision: 0,
        }),
        document: () => {
            throw new Error("A quest has no document");
        },
        todoList: () => {
            throw new Error("A quest has no todo list");
        },
        titleFocused: () => undefined,
    } as unknown as HappyAgentTaskContents;
    const directoryOf = (task: HappyAgentTask): AppHappyAgentDirectorySnapshot => ({
        happyAgents: [
            {
                bots: [],
                id: "cloud",
                label: "Cloud",
                happyCloud: true,
                tasks: [task],
                projects: [],
                projectsStatus: "ready",
                session: {
                    clock: still(1_764_000_000_000) as unknown as HappyAgentClockStore,
                    connection: still({
                        connection: "connected",
                        daemon: "ready",
                        attempt: 0,
                    }) as unknown as HappyAgentConnectionStore,
                    host: happyAgentHostNoop,
                    models: still({ type: "loading" }) as unknown as HappyAgentModelStore,
                    messaging: () => happyMessagingStoreNoop,
                    workspace,
                    taskContents: () => contents,
                },
                status: "connected",
            },
        ],
    });
    let directory = directoryOf(first);
    const rendered = render(
        <AppHappyAgentView
            appearance={appearanceStoreCreate({ mode: "light" })}
            chatId={AGENT}
            groupId={GROUP}
            happyAgentId="cloud"
            happyAgents={{
                get: () => directory,
                subscribe: (listener) => {
                    listeners.add(listener);
                    return () => listeners.delete(listener);
                },
                happyAgentActivate: () => undefined,
            }}
            onChatSelect={() => undefined}
            onFileClose={() => undefined}
            onFileSelect={() => undefined}
            onSettingsOpen={() => undefined}
        />,
    );
    onTestFinished(() => rendered.unmount());
    return {
        become: (task: HappyAgentTask) =>
            act(async () => {
                workspaceSnapshot = snapshotOf(task);
                directory = directoryOf(task);
                for (const listener of listeners) listener();
                await new Promise((resolve) => setTimeout(resolve, 50));
            }),
    };
}

const card = () => document.querySelector('[data-happy-desktop-ui="happy-quest-card"]');
const chats = () => document.querySelectorAll('[data-happy-desktop-ui="conversation-view"]');
const written = () => document.querySelector<HTMLTextAreaElement>("textarea")?.value;

it("opens a quest with its picture, name and owner, and its chat beside it", () => {
    view(QUEST);
    expect(card()!.textContent).toContain("Website relaunch");
    expect(card()!.textContent).toContain("Maya Okafor");
    expect(chats()).toHaveLength(1);
    expect(card()!.contains(chats()[0]!)).toBe(false);
    expect(written()).toBe(DRAFT);
});

it("turns the chat on screen into a quest in place, with the reader's words in it", async () => {
    const { become } = view(PLAIN);
    expect(card()).toBeNull();
    expect(chats()).toHaveLength(1);
    expect(written()).toBe(DRAFT);
    await become(QUEST);
    expect(card()!.textContent).toContain("Website relaunch");
    expect(chats()).toHaveLength(1);
    expect(written()).toBe(DRAFT);
});
