import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type {
    HappyAgentAgentTitlesSnapshot,
    HappyAgentAgentTitlesStore,
    HappyAgentClockStore,
    HappyAgentConnectionStore,
    HappyAgentModelStore,
    HappyAgentTask,
    HappyAgentTaskId,
    HappyAgentTeamProjects,
    HappyAgentWorkspaceStore,
    HappyAgentWorktreeId,
} from "happy-desktop-state";
import {
    appearanceStoreCreate,
    HAPPY_AGENT_GROUP_UNLISTED_REFUSAL,
    HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
    happyAgentGroupAccessRefused,
    happyAgentHostNoop,
    happyAgentPanelStoreCreate,
    happyMessagingStoreNoop,
} from "happy-desktop-state";
import {
    AppHappyAgentView,
    type AppHappyAgentDirectorySnapshot,
    type AppHappyAgentDirectoryStore,
} from "../../sources/AppHappyAgentView";

/* A private document shared with people stays its owner's to delete and to
 * time; the server refuses both to everyone else. Its header offers them to
 * its owner alone, by whose the server says it is, and follows that live. */

const ANN = "usrann";
const BOB = "usrbob";
const NOW = 1_764_000_000_000;
const CONNECTED = { connection: "connected", daemon: "ready", attempt: 0 } as const;
const MODELS_LOADING = { type: "loading" } as const;
const NONE = () => () => undefined;

afterEach(cleanup);

const task = (change: Partial<HappyAgentTask> = {}): HappyAgentTask => ({
    id: "plan" as HappyAgentTaskId,
    workspaceId: "ws_plan" as HappyAgentWorktreeId,
    name: "Launch plan",
    conversation: {
        id: "ses_plan",
        title: "Launch plan",
        subtitle: "",
        updatedAt: NOW,
        activity: "idle" as const,
        participants: [],
    },
    subtasks: [],
    about: { kind: "document", id: "ses_plan" },
    owner: { userId: ANN, name: "Ann" },
    ownerLeftAt: null,
    path: "",
    displayPath: "",
    createdAt: 1,
    archived: false,
    canArchive: false,
    private: true,
    membership: { orderKey: "plan" },
    layout: null,
    ...change,
});

/** The window of `viewer` with `first` open, and how the server's next word of it arrives. */
function view(first: HappyAgentTask, viewer: string | undefined) {
    const titles: HappyAgentAgentTitlesSnapshot = new Map();
    const agentTitles: HappyAgentAgentTitlesStore = {
        get: () => titles,
        subscribe: NONE,
        request: () => undefined,
        [Symbol.dispose]: () => undefined,
    };
    const snapshotOf = (open: HappyAgentTask) => ({
        list: {
            bots: [],
            tasks: [open],
            taskDirectory: [open],
            tasksArchived: [],
            archivedSessions: [],
            tasksJoining: new Set(),
            taskFailures: new Map(),
            projects: { type: "ready" as const, value: [] },
        },
        privateTasksSupported: true as const,
        // A cloud task keeps a layout, whose main pane wears the header.
        layoutOwner: { kind: "task" as const, task: open },
        ...(open.about?.kind === "project" ? { teamProject: open } : {}),
        conversation: { type: "unloaded" as const },
        address: { groupId: open.workspaceId, conversationId: open.conversation.id },
        groupAccess: happyAgentGroupAccessRefused(HAPPY_AGENT_GROUP_UNLISTED_REFUSAL),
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
    });
    let snapshot = snapshotOf(first);
    const listeners = new Set<() => void>();
    const taskDelete = vi.fn(() => Promise.resolve(true));
    const taskSelfDestructUpdate = vi.fn();
    const store = {
        get: () => snapshot,
        agentTitles: () => agentTitles,
        deviceBridgeSupport: () => undefined,
        conversationsRetained: HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
        panel: happyAgentPanelStoreCreate({
            terminalOpen: () => {
                throw new Error("Unexpected terminal in the private-document fixture");
            },
        }),
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        taskDelete,
        taskSelfDestructUpdate,
        [Symbol.dispose]: () => undefined,
    };
    const workspace = new Proxy(store, {
        get: (target, property) =>
            property in target ? target[property as keyof typeof target] : () => undefined,
    }) as unknown as HappyAgentWorkspaceStore;
    const directoryOf = (open: HappyAgentTask): AppHappyAgentDirectorySnapshot => ({
        happyAgents: [
            {
                bots: [],
                tasks: [open],
                id: "cloud",
                label: "Cloud",
                happyCloud: true as const,
                projects: [],
                projectsStatus: "ready",
                session: {
                    clock: {
                        get: () => NOW,
                        subscribe: NONE,
                        [Symbol.dispose]: () => undefined,
                    } as unknown as HappyAgentClockStore,
                    connection: {
                        get: () => CONNECTED,
                        subscribe: NONE,
                        [Symbol.dispose]: () => undefined,
                    } as unknown as HappyAgentConnectionStore,
                    host: happyAgentHostNoop,
                    models: {
                        get: () => MODELS_LOADING,
                        subscribe: NONE,
                        [Symbol.dispose]: () => undefined,
                    } as unknown as HappyAgentModelStore,
                    workspace,
                    // The connection knows who reads, on a server without messaging too.
                    messaging: () => happyMessagingStoreNoop,
                    teamProjects: () =>
                        ({
                            viewerId: () => viewer,
                            project: () => undefined,
                        }) as unknown as HappyAgentTeamProjects,
                },
                status: "connected",
            },
        ],
    });
    let directorySnapshot = directoryOf(first);
    const directory: AppHappyAgentDirectoryStore = {
        get: () => directorySnapshot,
        subscribe: store.subscribe,
        happyAgentActivate: () => undefined,
    };
    const { container } = render(
        <AppHappyAgentView
            appearance={appearanceStoreCreate({ mode: "light" })}
            onChatSelect={() => undefined}
            onFileClose={() => undefined}
            onFileSelect={() => undefined}
            onSettingsOpen={() => undefined}
            happyAgentId="cloud"
            groupId={first.workspaceId}
            chatId={first.conversation.id}
            happyAgents={directory}
        />,
    );
    const bar = () => container.querySelector('[data-happy-desktop-ui="private-task-bar"]')!;
    return {
        bar,
        /** What the lock says, in the header and on the row. */
        readers: () => [
            bar().querySelector(".happy-tooltip__detail")?.textContent,
            container
                .querySelector('[data-happy-desktop-ui="sidebar-item-mark"]')
                ?.getAttribute("title")
                ?.replace("Private\n", ""),
        ],
        controls: () =>
            [...bar().querySelectorAll("button")].map((button) =>
                button.getAttribute("aria-label"),
            ),
        told: (next: HappyAgentTask) =>
            act(async () => {
                snapshot = snapshotOf(next);
                directorySnapshot = directoryOf(next);
                for (const listener of listeners) listener();
                // The window draws what it is told on the next frame.
                await new Promise((resolve) => requestAnimationFrame(resolve));
            }),
        taskDelete,
        taskSelfDestructUpdate,
    };
}

const OWNERS = ["Self-destruct timer", "Delete"];

it.each(["document", "todo_list", "quest", "artifact"])(
    "offers its owner the timer and Delete on a private %s",
    (kind) => {
        expect(view(task({ about: { kind, id: "ses_plan" } }), ANN).controls()).toEqual(OWNERS);
    },
);

it("offers them on a private thread of the reader's own", () => {
    const { about: _about, ...thread } = task();
    expect(view(thread, ANN).controls()).toEqual(OWNERS);
});

it("does both for its owner, once Delete is confirmed", () => {
    const window = view(task(), ANN);
    const press = (label: string) =>
        fireEvent.click(window.bar().querySelector(`button[aria-label="${label}"]`)!);
    press("Self-destruct timer");
    fireEvent.click(document.querySelector('[role^="menuitem"][data-item-id="1d"]')!);
    expect(window.taskSelfDestructUpdate).toHaveBeenCalledExactlyOnceWith("plan", "1d");
    press("Delete");
    expect(window.taskDelete).not.toHaveBeenCalled();
    fireEvent.click(
        [...document.querySelectorAll("button")].find((entry) => entry.textContent === "Delete")!,
    );
    expect(window.taskDelete).toHaveBeenCalledExactlyOnceWith("plan");
});

it("offers neither to someone it is shared with, who still reads when it goes", () => {
    const window = view(task({ selfDestructAt: NOW + 86_400_000 }), BOB);
    expect(window.controls()).toEqual([]);
    expect(window.bar().textContent).toContain("Private");
    expect(window.bar().textContent).toContain("Deletes");
});

it("offers them on a private project to its owner, and not to who was invited", () => {
    const project = task({ about: { kind: "project", id: "ses_plan" }, sharedWith: [BOB] });
    expect(view(project, ANN).controls()).toEqual(OWNERS);
    cleanup();
    expect(view(project, BOB).controls()).toEqual([]);
});

it("offers neither until it is known who reads it or whose it is", () => {
    expect(view(task(), undefined).controls()).toEqual([]);
    cleanup();
    expect(view(task({ owner: {} }), ANN).controls()).toEqual([]);
});

it("follows a change of sharing and of owner live, in both windows", async () => {
    const ann = view(task(), ANN);
    await ann.told(task({ sharedWith: [BOB] }));
    expect(ann.controls()).toEqual(OWNERS);
    await ann.told(task({ owner: { userId: BOB, name: "Bob" }, sharedWith: [ANN] }));
    expect(ann.controls()).toEqual([]);
    cleanup();

    const bob = view(task({ sharedWith: [BOB] }), BOB);
    expect(bob.controls()).toEqual([]);
    await bob.told(task({ owner: { userId: BOB, name: "Bob" } }));
    expect(bob.controls()).toEqual(OWNERS);
});

const ALONE = "Only you can read it";
const WITH_YOU = "Only you and the people it’s shared with can read it";
const WITH_OWNER = "Only its owner and the people it’s shared with can read it";

it("says who reads it to its owner, and follows sharing live", async () => {
    const window = view(task(), ANN);
    expect(window.readers()).toEqual([ALONE, ALONE]);
    await window.told(task({ sharedWith: [BOB] }));
    expect(window.readers()).toEqual([WITH_YOU, WITH_YOU]);
    expect(window.bar().textContent).toContain("Private");
    expect(window.bar().querySelector('[data-name="lock"]')).not.toBeNull();
    await window.told(task());
    expect(window.readers()).toEqual([ALONE, ALONE]);
});

it("says who reads it to someone it is shared with", () => {
    expect(view(task({ sharedWith: [BOB] }), BOB).readers()).toEqual([WITH_OWNER, WITH_OWNER]);
});
