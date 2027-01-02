import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import type {
    HappyAgentClockStore,
    HappyAgentConnectionStore,
    HappyAgentGroupId,
    HappyAgentModelStore,
    HappyAgentSessionId,
    HappyAgentTask,
    HappyAgentTaskContextSnapshot,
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

/* Activity's Context lists a task's shared files a folder at a time: a press on a
 * folder asks the store to go in, one on a file opens it as any file is. */

const AGENT = "agentcontext" as HappyAgentSessionId;
const GROUP = "ws_checkout" as HappyAgentGroupId;
const NONE = () => () => undefined;
const still = <Value,>(value: Value) => ({
    get: () => value,
    subscribe: NONE,
    [Symbol.dispose]: () => undefined,
});

const TASK = {
    id: "task_checkout",
    workspaceId: GROUP,
    name: "Checkout",
    conversation: {
        id: AGENT,
        title: "Checkout",
        subtitle: "",
        updatedAt: 1,
        activity: "idle",
        participants: [],
    },
    subtasks: [],
    owner: { userId: "usrmaya", name: "Maya Okafor" },
    ownerLeftAt: null,
    path: "/tasks/checkout",
    displayPath: "~/tasks/checkout",
    createdAt: 1,
    archived: false,
    canArchive: true,
    canEdit: true,
    layout: null,
    membership: { orderKey: "a1" },
} as unknown as HappyAgentTask;
const fields = { updatedAt: 1, deletedAt: null };
const CONTEXT: HappyAgentTaskContextSnapshot = {
    agentId: AGENT,
    folder: "/context/copy",
    crumbs: [
        { id: null, name: "" },
        { id: "/context/copy", name: "copy" },
    ],
    status: "ready",
    rows: [
        {
            kind: "item",
            id: "/context/copy/old",
            item: { ...fields, kind: "folder", role: null, id: "/context/copy/old", name: "old" },
        },
        {
            kind: "item",
            id: "/context/copy/errors.md",
            item: {
                ...fields,
                kind: "file",
                id: "/context/copy/errors.md",
                name: "errors.md",
                size: 2_048,
                mediaType: "text/markdown",
            },
        },
    ],
    placeKey: "copy",
};

function view() {
    const taskFileOpen = vi.fn(() => true);
    const taskContextFolderOpen = vi.fn();
    const composer = composerStoreCreate(AGENT);
    const panel = happyAgentPanelStoreCreate({
        terminalOpen: () => {
            throw new Error("Unexpected terminal");
        },
    });
    const listeners = new Set<() => void>();
    panel.scopeApply(GROUP, AGENT, undefined, null, false);
    const workspaceSnapshot = {
        taskContext: CONTEXT,
        list: {
            bots: [],
            tasks: [TASK],
            taskDirectory: [TASK],
            tasksArchived: [],
            archivedSessions: [],
            taskFailures: new Map(),
            projects: { type: "ready" as const, value: [] },
        },
        layoutOwner: { kind: "task" as const, task: TASK },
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
        fileScope: "all" as const,
        fileLayout: "flat" as const,
        fileTreeExpanded: new Set<string>(),
        fileTreeCollapsed: new Set<string>(),
        fileSearch: { query: "", searching: false },
        workspaceFilesLoading: false,
        fileComments: { comments: [] },
        reviews: new Map(),
    };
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
            taskContextFolderOpen,
            taskFileOpen,
        } as Record<PropertyKey, unknown>,
        {
            get: (target, property) => (property in target ? target[property] : () => undefined),
        },
    ) as unknown as HappyAgentWorkspaceStore;
    const directory: AppHappyAgentDirectorySnapshot = {
        happyAgents: [
            {
                bots: [],
                id: "cloud",
                label: "Cloud",
                happyCloud: true,
                tasks: [TASK],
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
                },
                status: "connected",
            },
        ],
    };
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
    act(() => {
        panel.activitySelect("context");
        for (const listener of listeners) listener();
    });
    return { taskFileOpen, taskContextFolderOpen };
}

it("goes into a folder and out through the store, and opens a file", () => {
    // jsdom lays nothing out, and a list with no height draws no rows.
    const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(480);
    onTestFinished(() => height.mockRestore());
    const { taskFileOpen, taskContextFolderOpen } = view();
    const list = screen.getByRole("listbox", { name: "copy" });
    fireEvent.click(list.querySelector('[data-vault-entry="/context/copy/old"]')!);
    expect(taskContextFolderOpen).toHaveBeenLastCalledWith("/context/copy/old");
    expect(taskFileOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Back to Context" }));
    expect(taskContextFolderOpen).toHaveBeenLastCalledWith(null);
    fireEvent.click(list.querySelector('[data-vault-entry="/context/copy/errors.md"]')!);
    expect(taskContextFolderOpen).toHaveBeenCalledTimes(2);
    expect(taskFileOpen).toHaveBeenCalledOnce();
    expect(taskFileOpen).toHaveBeenCalledWith(
        AGENT,
        GROUP,
        "/context/copy/errors.md",
        "file",
        undefined,
    );
});
