import { fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import type {
    HappyAgentAgentTitlesSnapshot,
    HappyAgentAgentTitlesStore,
    HappyAgentBot,
    HappyAgentBotId,
    HappyAgentClockStore,
    HappyAgentConnection,
    HappyAgentConnectionStore,
    HappyAgentModelStore,
    HappyAgentPanelStore,
    HappyAgentProjectGroup,
    HappyAgentProjectId,
    HappyAgentTask,
    HappyAgentTaskId,
    HappyAgentWorkspaceStore,
    HappyAgentWorktreeId,
} from "happy-desktop-state";
import {
    appearanceStoreCreate,
    connectHappyAgent,
    happyAgentArchivableConversations,
    happyAgentArchivedAgentsConnection,
    happyAgentArchivedAgentsStoreOwnedCreate,
    happyAgentGroupAccessRefused,
    happyAgentHostNoop,
    HAPPY_AGENT_GROUP_UNLISTED_REFUSAL,
    HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
} from "happy-desktop-state";
import { fakeHappyAgentDaemonCreate, type FakeHappyAgentDaemon } from "happy-desktop-state/testing";
import {
    AppHappyAgentView,
    type AppHappyAgentDirectoryStore,
    type AppHappyAgentEntry,
} from "../../sources/AppHappyAgentView";

/* Putting a conversation away is the reader's own list and nothing else: the
 * row leaves its section, with what is nested under it, for Archived after the
 * rest; the conversation keeps running and still opens from there; bringing it
 * back puts the row where it was. The choice is the person's user setting on
 * the daemon, so one put away on another device is mirrored here and can be
 * brought back from here. Never the archive that ends a conversation. */

const CONNECTED = { connection: "connected", daemon: "ready", attempt: 0 } as const;
const PANEL_CLOSED = { open: false, tabs: [] } as const;
const MODELS_LOADING = { type: "loading" } as const;

beforeAll(() => {
    // jsdom lays nothing out, so it has nothing to scroll into view.
    Element.prototype.scrollIntoView ??= () => undefined;
});

const connections: HappyAgentConnection[] = [];
const stops: (() => void)[] = [];
afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    for (const connection of connections.splice(0)) connection.close();
});

const conversation = (
    id: string,
    title: string,
    activity: "running" | "idle" = "idle",
): HappyAgentBot["conversation"] => ({
    id,
    title,
    subtitle: "~/happy",
    updatedAt: 1_763_999_000_000,
    activity,
    participants: [],
});

// Daemon agent ids: a lowercase letter, then lowercase letters and digits.
const TASK_AGENT = "klaunchagent";
const CHECKLIST_AGENT = "kchecklistagent";
const BOT_AGENT = "kwriteragent";
const FIX_SESSION = "kfixsession";
const ROOT_SESSION = "krootsession";

const BOT: HappyAgentBot = {
    id: "bot_writer" as HappyAgentBotId,
    workspaceId: "ws_writer" as HappyAgentWorktreeId,
    conversation: conversation(BOT_AGENT, "Writer"),
    name: "Writer",
    username: "writer",
    orderKey: "a",
    path: "/Users/happy/Bots/writer",
    displayPath: "~/Bots/writer",
    subtasks: [],
};

const TASK: HappyAgentTask = {
    id: "tsk_launch" as HappyAgentTaskId,
    workspaceId: "ws_launch" as HappyAgentWorktreeId,
    name: "Launch review",
    // Running, and it stays running wherever its row is.
    conversation: conversation(TASK_AGENT, "Launch review", "running"),
    subtasks: [
        {
            workspaceId: "ws_launch" as HappyAgentWorktreeId,
            path: "/Users/happy/Tasks/launch",
            conversation: conversation(CHECKLIST_AGENT, "Checklist"),
            subtasks: [],
        },
    ],
    owner: null,
    ownerLeftAt: null,
    path: "/Users/happy/Tasks/launch",
    displayPath: "~/Tasks/launch",
    createdAt: 1_763_999_000_000,
    archived: false,
    canArchive: true,
};

const worktree = (
    id: string,
    name: string,
    conversations: readonly HappyAgentBot["conversation"][],
): HappyAgentProjectGroup["worktrees"][number] => ({
    id: id as HappyAgentWorktreeId,
    projectId: "prj_one" as HappyAgentProjectId,
    name,
    creatorAgentId: null,
    orderKey: id,
    path: `/Users/happy/happy-worktrees/${name}`,
    displayPath: `~/happy-worktrees/${name}`,
    lifecycle: { phase: "ready" },
    conversations,
    activity: "idle",
    updatedAt: 1_763_999_000_000,
});

const PROJECTS: readonly HappyAgentProjectGroup[] = [
    {
        id: "prj_one" as HappyAgentProjectId,
        path: "/Users/happy/happy",
        displayPath: "~/happy",
        name: "happy",
        orderKey: "a",
        kind: "regular",
        lifecycle: { phase: "ready" },
        worktrees: [
            worktree("wt_fix", "fix-login", [conversation(FIX_SESSION, "Fix login")]),
            // Nothing in it: it keeps its project's row whatever is put away.
            worktree("wt_empty", "spike", []),
        ],
        activity: "idle",
        updatedAt: 1_763_999_000_000,
        // A session in the project's own checkout, beside its worktrees.
        conversations: [conversation(ROOT_SESSION, "Root notes")],
    },
];

function workspace(actions: Record<string, unknown>): HappyAgentWorkspaceStore {
    const titles: HappyAgentAgentTitlesSnapshot = new Map();
    const agentTitles: HappyAgentAgentTitlesStore = {
        get: () => titles,
        subscribe: () => () => undefined,
        request: () => undefined,
        [Symbol.dispose]: () => undefined,
    };
    const snapshot = {
        list: {
            bots: [BOT],
            tasks: [TASK],
            taskDirectory: [],
            tasksArchived: [],
            archivedSessions: [],
            tasksJoining: new Set(),
            taskFailures: new Map(),
            projects: { type: "ready" as const, value: PROJECTS },
        },
        conversation: { type: "unloaded" as const },
        address: {},
        groupAccess: happyAgentGroupAccessRefused(HAPPY_AGENT_GROUP_UNLISTED_REFUSAL),
        fileTabs: [],
        tabOrder: [],
        recentTabs: [],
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
    return {
        get: () => snapshot,
        agentTitles: () => agentTitles,
        deviceBridgeSupport: () => undefined,
        conversationsRetained: HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
        panel: {
            get: () => PANEL_CLOSED,
            subscribe: () => () => undefined,
            [Symbol.dispose]: () => undefined,
        } as unknown as HappyAgentPanelStore,
        subscribe: () => () => undefined,
        sidebarRowsUpdate: () => undefined,
        conversationPrefetch: () => undefined,
        ...actions,
        [Symbol.dispose]: () => undefined,
    } as unknown as HappyAgentWorkspaceStore;
}

/** The window, following the person's settings on `daemon` the way the shell does. */
function view(daemon: FakeHappyAgentDaemon, task: HappyAgentTask = TASK) {
    // The acts that end or leave a conversation: none of them may run.
    const lifecycle = {
        taskArchive: vi.fn(() => Promise.resolve()),
        taskLeave: vi.fn(() => Promise.resolve()),
        subtaskArchive: vi.fn(() => Promise.resolve()),
        botArchive: vi.fn(() => Promise.resolve()),
        worktreeArchive: vi.fn(() => Promise.resolve()),
    };
    // What pointing at a row loads ahead: the conversation it would open.
    const conversationPrefetch = vi.fn();
    const entry: AppHappyAgentEntry = {
        bots: [BOT],
        tasks: [task],
        id: "local",
        label: "This Mac",
        projects: PROJECTS,
        projectsStatus: "ready",
        session: {
            clock: {
                get: () => 1_764_000_000_000,
                subscribe: () => () => undefined,
                [Symbol.dispose]: () => undefined,
            } as unknown as HappyAgentClockStore,
            connection: {
                get: () => CONNECTED,
                subscribe: () => () => undefined,
                [Symbol.dispose]: () => undefined,
            } as unknown as HappyAgentConnectionStore,
            host: happyAgentHostNoop,
            models: {
                get: () => MODELS_LOADING,
                subscribe: () => () => undefined,
                [Symbol.dispose]: () => undefined,
            } as unknown as HappyAgentModelStore,
            workspace: workspace({ ...lifecycle, conversationPrefetch }),
        },
        status: "connected",
    };
    const snapshot = { happyAgents: [entry] };
    const directory: AppHappyAgentDirectoryStore = {
        get: () => snapshot,
        subscribe: () => () => undefined,
        happyAgentActivate: () => undefined,
    };
    const connection = connectHappyAgent({
        endpoint: "http://happy-agent.test/",
        token: "token",
        client: daemon.client,
        wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
    });
    connections.push(connection);
    const archived = happyAgentArchivedAgentsStoreOwnedCreate({
        // Only what this connection's sidebar can list, put away or not.
        agentListed: (connectionId, agentId) =>
            connectionId === "local" && happyAgentArchivableConversations(entry).has(agentId),
    });
    stops.push(
        archived.connectionFollow("local", { client: daemon.client, sync: connection.sync }),
    );
    const onChatSelect = vi.fn();
    const rendered = render(
        <AppHappyAgentView
            appearance={appearanceStoreCreate({ mode: "light" })}
            archivedAgents={archived.store}
            onChatSelect={onChatSelect}
            onFileClose={() => undefined}
            onFileSelect={() => undefined}
            onSettingsOpen={() => undefined}
            happyAgentId="local"
            happyAgents={directory}
        />,
    );
    const ready = () =>
        vi.waitFor(() =>
            expect(happyAgentArchivedAgentsConnection(archived.store.get(), "local").ready).toBe(
                true,
            ),
        );
    return {
        ...rendered,
        conversationPrefetch,
        lifecycle,
        onChatSelect,
        ready,
        store: archived.store,
    };
}

/** Each section's heading, or null for the first group, with the rows under it. */
const sections = (container: HTMLElement) =>
    [...container.querySelectorAll('[data-happy-desktop-ui="sidebar-section"]')].map((section) => ({
        label:
            section.querySelector('[data-happy-desktop-ui="sidebar-section-label"]')?.textContent ??
            null,
        rows: [...section.querySelectorAll('[data-happy-desktop-ui="sidebar-item"]')].map((row) =>
            row.getAttribute("data-item-id"),
        ),
    }));

const section = (container: HTMLElement, label: string | RegExp) =>
    sections(container).find((entry) =>
        typeof label === "string" ? entry.label === label : label.test(entry.label ?? ""),
    );

const archivedSection = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>('[data-happy-desktop-ui="sidebar-section"]')].find(
        (element) =>
            element
                .querySelector('[data-happy-desktop-ui="sidebar-section-label"]')
                ?.textContent?.startsWith("Archived"),
    );

const row = (container: HTMLElement, id: string) =>
    container.querySelector<HTMLElement>(`[data-item-id="local/${id}"]`)!;

/** Opens a row's menu, answering with what it offers. */
function menuOpen(container: HTMLElement, id: string) {
    fireEvent.contextMenu(row(container, id), { clientX: 40, clientY: 40 });
    const menu = document.querySelector('[data-happy-desktop-ui="sidebar-item-menu"]')!;
    return {
        labels: [...menu.querySelectorAll('[data-happy-desktop-ui="menu-item-label"]')].map(
            (item) => item.textContent,
        ),
        choose: (actionId: string) =>
            fireEvent.click(menu.querySelector(`[data-item-id="${actionId}"]`)!),
        close: () => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" }),
    };
}

const keyOf = (agentId: string) => `happy-desktop.agent.${agentId}`;
const heldValue = (daemon: FakeHappyAgentDaemon, agentId: string) =>
    daemon.userSettingsGet().find((setting) => setting.key === keyOf(agentId))?.value ?? null;

function daemonOpen(): FakeHappyAgentDaemon {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.profileSet({ userId: "alice" });
    return daemon;
}

/** Another of the person's devices putting a conversation away, or bringing it back. */
async function elsewhere(daemon: FakeHappyAgentDaemon, agentId: string, archived: boolean) {
    await daemon.client.saveUserSetting(keyOf(agentId), {
        value: archived ? { archived: true } : null,
        updatedAt: Date.now(),
        mutationId: `phone-${agentId}-${archived}`,
    });
}

it("puts a running task away without stopping it, keeps it opening from Archived, and brings it back", async () => {
    const daemon = daemonOpen();
    const { container, lifecycle, onChatSelect, ready } = view(daemon);
    await ready();
    expect(section(container, "Recent")?.rows).toEqual([
        "local/ws_launch",
        `local/${CHECKLIST_AGENT}`,
    ]);
    expect(archivedSection(container)).toBeUndefined();

    // Put away beside the archive that ends the task, and named apart from it.
    const menu = menuOpen(container, "ws_launch");
    expect(menu.labels).toEqual(["Leave task", "Move to Archived", "Archive task"]);
    menu.choose("put-away");

    // At once: the task leaves Recent with its subtask, for Archived. An empty
    // list keeps its own quiet row, as it always has.
    expect(section(container, "Recent")?.rows).toEqual(["empty"]);
    expect(section(container, "Archived · 1")?.rows).toEqual([
        "local/ws_launch",
        `local/${CHECKLIST_AGENT}`,
    ]);
    expect(row(container, "ws_launch").hasAttribute("data-archived")).toBe(true);
    // Still running: it is only out of the list.
    expect(row(container, "ws_launch").getAttribute("data-status")).toBe("working");
    await vi.waitFor(() => expect(heldValue(daemon, TASK_AGENT)).toEqual({ archived: true }));

    // It still opens its own conversation from there.
    fireEvent.click(row(container, "ws_launch"));
    expect(onChatSelect).toHaveBeenLastCalledWith("local", "ws_launch", TASK_AGENT);

    // Its own control brings it back where it was.
    fireEvent.click(within(row(container, "ws_launch")).getByLabelText("Restore Launch review"));
    expect(section(container, "Recent")?.rows).toEqual([
        "local/ws_launch",
        `local/${CHECKLIST_AGENT}`,
    ]);
    expect(archivedSection(container)).toBeUndefined();
    await vi.waitFor(() => expect(heldValue(daemon, TASK_AGENT)).toBeNull());

    // Nothing that ends, leaves, or stops a conversation ran, here or on the daemon.
    for (const act of Object.values(lifecycle)) expect(act).not.toHaveBeenCalled();
    expect(daemon.callCount("archiveAgent")).toBe(0);
    expect(daemon.callCount("unarchiveAgent")).toBe(0);
});

it("mirrors a session put away on another device, leaving a worktree once all it lists is away", async () => {
    const daemon = daemonOpen();
    const { container, ready } = view(daemon);
    await ready();
    const projectRows = ["local/prj_one", "local/wt_fix", "local/wt_empty"];
    expect(section(container, "Projects")?.rows).toEqual(projectRows);

    await elsewhere(daemon, FIX_SESSION, true);
    // Its worktree listed nothing else, so it goes; the empty one keeps the project.
    await vi.waitFor(() =>
        expect(section(container, "Projects")?.rows).toEqual(["local/prj_one", "local/wt_empty"]),
    );
    expect(section(container, "Archived · 1")?.rows).toEqual([`local/${FIX_SESSION}`]);

    // Brought back from here, by the heading's own control.
    const heading = within(archivedSection(container)!).getByLabelText("Restore");
    fireEvent.click(heading);
    expect(section(container, "Projects")?.rows).toEqual(projectRows);
    expect(archivedSection(container)).toBeUndefined();
    await vi.waitFor(() => expect(heldValue(daemon, FIX_SESSION)).toBeNull());
});

it("lists a subtask put away under a task put away in its place, and on its own once the task is back", async () => {
    const daemon = daemonOpen();
    const { container, ready } = view(daemon);
    await ready();

    const subtaskMenu = menuOpen(container, CHECKLIST_AGENT);
    expect(subtaskMenu.labels).toEqual(["Move to Archived", "Archive subtask"]);
    subtaskMenu.choose("put-away");
    expect(section(container, "Recent")?.rows).toEqual(["local/ws_launch"]);
    expect(section(container, "Archived · 1")?.rows).toEqual([`local/${CHECKLIST_AGENT}`]);

    menuOpen(container, "ws_launch").choose("put-away");
    // Once, under its task, with a way back of its own.
    expect(section(container, "Archived · 2")?.rows).toEqual([
        "local/ws_launch",
        `local/${CHECKLIST_AGENT}`,
    ]);
    expect(
        within(row(container, CHECKLIST_AGENT)).getByLabelText("Restore Checklist"),
    ).toBeDefined();
    expect(within(archivedSection(container)!).getByLabelText("Restore all")).toBeDefined();

    const taskMenu = menuOpen(container, "ws_launch");
    expect(taskMenu.labels).toEqual(["Restore"]);
    taskMenu.choose("restore");
    expect(section(container, "Recent")?.rows).toEqual(["local/ws_launch"]);
    expect(section(container, "Archived · 1")?.rows).toEqual([`local/${CHECKLIST_AGENT}`]);
    await vi.waitFor(() => {
        expect(heldValue(daemon, TASK_AGENT)).toBeNull();
        expect(heldValue(daemon, CHECKLIST_AGENT)).toEqual({ archived: true });
    });
});

it("mirrors a bot put away elsewhere and brings it back, without offering to put bots away", async () => {
    const daemon = daemonOpen();
    const { container, ready } = view(daemon);
    await ready();

    const menu = menuOpen(container, "ws_writer");
    expect(menu.labels).not.toContain("Move to Archived");
    menu.close();

    await elsewhere(daemon, BOT_AGENT, true);
    await vi.waitFor(() => expect(section(container, "Bots")?.rows).toEqual([]));
    expect(section(container, "Archived · 1")?.rows).toEqual(["local/ws_writer"]);

    fireEvent.click(within(row(container, "ws_writer")).getByLabelText("Restore Writer"));
    expect(section(container, "Bots")?.rows).toEqual(["local/ws_writer"]);
    await vi.waitFor(() => expect(heldValue(daemon, BOT_AGENT)).toBeNull());
});

it("opens a session put away from Archived in the place it is in, a worktree's or its project's", async () => {
    const daemon = daemonOpen();
    const { container, conversationPrefetch, onChatSelect, ready } = view(daemon);
    await ready();
    // Where each opens while still listed: through its worktree's row, and
    // its project's row, which opens the project's own session.
    fireEvent.click(row(container, "wt_fix"));
    expect(onChatSelect).toHaveBeenLastCalledWith("local", "wt_fix", FIX_SESSION);
    fireEvent.click(row(container, "prj_one"));
    expect(onChatSelect).toHaveBeenLastCalledWith("local", "prj_one", ROOT_SESSION);

    await elsewhere(daemon, FIX_SESSION, true);
    await elsewhere(daemon, ROOT_SESSION, true);
    await vi.waitFor(() =>
        expect(section(container, "Archived · 2")?.rows).toEqual([
            `local/${ROOT_SESSION}`,
            `local/${FIX_SESSION}`,
        ]),
    );

    // Under Archived each still opens in its own place, never as a place of its own.
    fireEvent.click(row(container, FIX_SESSION));
    expect(onChatSelect).toHaveBeenLastCalledWith("local", "wt_fix", FIX_SESSION);
    fireEvent.click(row(container, ROOT_SESSION));
    expect(onChatSelect).toHaveBeenLastCalledWith("local", "prj_one", ROOT_SESSION);
    // And pointing at one loads that same conversation ahead.
    conversationPrefetch.mockClear();
    fireEvent.pointerDown(row(container, FIX_SESSION));
    fireEvent.pointerDown(row(container, ROOT_SESSION));
    expect(conversationPrefetch.mock.calls).toEqual([[FIX_SESSION], [ROOT_SESSION]]);
});

it("keeps an unpublished draft in Recent even if another client put its id away", async () => {
    const daemon = daemonOpen();
    await elsewhere(daemon, TASK_AGENT, true);
    const { container, lifecycle, ready } = view(daemon, { ...TASK, draft: true, subtasks: [] });
    await ready();

    expect(section(container, "Recent")?.rows).toEqual(["local/ws_launch"]);
    expect(archivedSection(container)).toBeUndefined();
    const menu = menuOpen(container, "ws_launch");
    expect(menu.labels).toContain("Discard draft");
    expect(menu.labels).not.toContain("Move to Archived");
    expect(menu.labels).not.toContain("Restore");
    expect(lifecycle.taskArchive).not.toHaveBeenCalled();
    expect(lifecycle.taskLeave).not.toHaveBeenCalled();
});
