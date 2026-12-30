import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import type {
    HappyAgentArtifact,
    HappyAgentArtifactCatalogSnapshot,
    HappyAgentArtifactId,
    HappyAgentBot,
    HappyAgentClockStore,
    HappyAgentConnectionStore,
    HappyAgentEntityAvatarsSnapshot,
    HappyAgentEntityAvatarsStore,
    HappyAgentEntityIconPickerTarget,
    HappyAgentModelStore,
    HappyAgentPanelStore,
    HappyAgentQuestsSnapshot,
    HappyAgentSidebarLayoutSnapshot,
    HappyAgentSpaces,
    HappyAgentSurface,
    HappyAgentSurfaceCatalogStore,
    HappyAgentSurfaceId,
    HappyAgentSurfaces,
    HappyAgentTask,
    HappyAgentVaultStore,
    HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import {
    appearanceStoreCreate,
    HAPPY_AGENT_GROUP_UNLISTED_REFUSAL,
    HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
    happyAgentGroupAccessRefused,
    happyAgentHostNoop,
    happyAgentSidebarLayoutStoreNone,
    happyAgentSurfaceCatalogStoreNoop,
    happyAgentSurfaceSupportStoreNone,
    happyMessagingStoreNoop,
} from "happy-desktop-state";
import {
    EntityEditContext,
    type EntityEditSubject,
    HappyAgentArtifactsPage,
} from "happy-desktop-ui";
import {
    AppHappyAgentView,
    type AppHappyAgentDirectorySnapshot,
    rowMenuItems,
} from "../../sources/AppHappyAgentView";

/* Whatever a person can rename or give a picture offers one Edit where it is
 * shown, open screens included, and one picker answers it. Edit is greyed out,
 * never hidden, for someone who may not change the thing. */

const NOW = 1_764_000_000_000;
const NONE = () => () => undefined;
const DISPOSE = { [Symbol.dispose]: () => undefined };
const TITLES_EMPTY = new Map();
const TITLES = {
    get: () => TITLES_EMPTY,
    subscribe: NONE,
    request: () => undefined,
    ...DISPOSE,
};

beforeAll(() => {
    Element.prototype.scrollIntoView ??= () => undefined;
    // jsdom lays nothing out, and a virtualized list draws only what fits.
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(600);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(800);
});
afterEach(cleanup);
afterAll(() => vi.restoreAllMocks());

/** The picker's own store, as far as opening and naming go. */
function avatars() {
    let snapshot: HappyAgentEntityAvatarsSnapshot = {};
    const listeners = new Set<() => void>();
    const publish = (next: HappyAgentEntityAvatarsSnapshot) => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const vaultRename = vi.fn();
    const store = {
        get: () => snapshot,
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        everywhereOffered: () => true,
        spaceRenameOffered: () => true,
        vaultRename,
        pickerOpen: (
            target: HappyAgentEntityIconPickerTarget,
            at: { x: number; y: number },
            current: unknown,
        ) =>
            publish({
                picker: {
                    target,
                    at,
                    tabs: [],
                    tab: "icons",
                    pictured: current !== false,
                    custom: false,
                    tiles: [],
                    art: [],
                    emoji: [],
                    colors: [],
                    darkColors: [],
                    catalog: "ready",
                    color: "",
                },
            }),
        pickerClose: () => publish({}),
        ...DISPOSE,
    } as unknown as HappyAgentEntityAvatarsStore;
    return { store, vaultRename };
}

function workspace(taskDirectory: readonly HappyAgentTask[] = []): HappyAgentWorkspaceStore {
    const snapshot = {
        list: {
            bots: [],
            tasks: [],
            taskDirectory,
            tasksArchived: [],
            archivedSessions: [],
            projects: { type: "ready" as const, value: [] },
        },
        conversation: { type: "unloaded" as const },
        address: {},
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
    const panel = { open: false, tabs: [] };
    return {
        get: () => snapshot,
        deviceBridgeSupport: () => undefined,
        conversationsRetained: HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
        agentTitles: () => TITLES,
        panel: {
            get: () => panel,
            subscribe: NONE,
            ...DISPOSE,
        } as unknown as HappyAgentPanelStore,
        subscribe: NONE,
        sidebarRowsUpdate: () => undefined,
        conversationPrefetch: () => undefined,
        ...DISPOSE,
    } as unknown as HappyAgentWorkspaceStore;
}

const MESSAGING = {
    ...happyMessagingStoreNoop.get(),
    viewerId: "usrme",
    people: new Map([["usrme", { id: "usrme", name: "Maya Okafor" }]]),
} as unknown as ReturnType<typeof happyMessagingStoreNoop.get>;

const VAULT = "srf_files" as HappyAgentSurfaceId;

function view(
    options: {
        readonly vault?: Partial<HappyAgentSurface>;
        readonly spaces?: HappyAgentSpaces;
        readonly chatWindow?: boolean;
        /** Shows Files, the list of vaults, rather than the vault's own tab. */
        readonly files?: boolean;
        /** A computer's own Happy Agent, whose vault is a Surface, rather than Happy Cloud. */
        readonly local?: boolean;
        /** The server's quests, on their page. */
        readonly quests?: HappyAgentQuestsSnapshot;
        /** The tasks the reader may read and has not joined. */
        readonly taskDirectory?: readonly HappyAgentTask[];
        readonly onHappyLinkOpen?: (url: string) => void;
        readonly onQuestsOpen?: (happyAgentId: string) => void;
    } = {},
) {
    const vault: HappyAgentSurface = {
        id: VAULT,
        type: { kind: "vault" },
        name: "Files",
        image: null,
        members: [],
        creatorUserId: null,
        chatAgentId: null,
        version: "1",
        updatedAt: NOW,
        ...options.vault,
    };
    const catalog = {
        ...happyAgentSurfaceCatalogStoreNoop.get(),
        availability: "available" as const,
        surfaces: [vault],
        ...(options.local ? {} : { vaultsOnly: true as const }),
    };
    const files = {
        availability: "available" as const,
        vaults: [{ surface: vault, contents: { status: "loading" }, defaultVault: true }],
    };
    const layout: HappyAgentSidebarLayoutSnapshot = {
        ...happyAgentSidebarLayoutStoreNone.get(),
        status: "ready",
    };
    const space = {
        ...layout.space,
        widgets: [],
        recents: options.quests ? (["nav:quests"] as const) : [`vault:${VAULT}` as const],
    };
    const placed = { ...layout, space, spaces: [space] };
    const vaultSnapshot = {
        surfaceId: VAULT,
        status: "ready",
        items: new Map(),
        children: new Map(),
        location: { kind: "folder", folderId: null },
        crumbs: [{ id: null, name: "Vault" }],
        rows: [],
        trash: { status: "loading" },
        uploads: [],
        settings: { status: "loading" },
        folderRoles: false,
        people: new Map(),
        agents: new Map(),
    };
    const surfaces = {
        catalog: () =>
            ({
                ...happyAgentSurfaceCatalogStoreNoop,
                get: () => catalog,
            }) as HappyAgentSurfaceCatalogStore,
        support: () => happyAgentSurfaceSupportStoreNone,
        files: () => ({ get: () => files, subscribe: NONE, ...DISPOSE }),
        vault: () =>
            ({
                get: () => vaultSnapshot,
                subscribe: NONE,
                observe: NONE,
                ...DISPOSE,
            }) as unknown as HappyAgentVaultStore,
    } as unknown as HappyAgentSurfaces;
    const picker = avatars();
    const connected = { connection: "connected", daemon: "ready", attempt: 0 };
    const models = { type: "loading" };
    const snapshot: AppHappyAgentDirectorySnapshot = {
        happyAgents: [
            {
                bots: [],
                id: "cloud",
                label: "Cloud",
                ...(options.local ? {} : { happyCloud: true as const }),
                projects: [],
                projectsStatus: "ready",
                session: {
                    clock: {
                        get: () => NOW,
                        subscribe: NONE,
                        ...DISPOSE,
                    } as unknown as HappyAgentClockStore,
                    connection: {
                        get: () => connected,
                        subscribe: NONE,
                        ...DISPOSE,
                    } as unknown as HappyAgentConnectionStore,
                    host: happyAgentHostNoop,
                    models: {
                        get: () => models,
                        subscribe: NONE,
                        ...DISPOSE,
                    } as unknown as HappyAgentModelStore,
                    workspace: workspace(options.taskDirectory),
                    surfaces,
                    entityAvatars: () => picker.store,
                    sidebarLayoutOffered: () => true,
                    sidebarLayout: () => ({
                        ...happyAgentSidebarLayoutStoreNone,
                        get: () => placed,
                    }),
                    ...(options.spaces ? { spaces: () => options.spaces } : {}),
                    ...(options.quests
                        ? {
                              quests: () => ({
                                  get: () => options.quests!,
                                  subscribe: NONE,
                                  questsRetry: () => undefined,
                                  ...DISPOSE,
                              }),
                              messaging: () => ({
                                  ...happyMessagingStoreNoop,
                                  get: () => MESSAGING,
                              }),
                          }
                        : {}),
                },
                status: "connected",
            },
        ],
    };
    render(
        <AppHappyAgentView
            appearance={appearanceStoreCreate({ mode: "light" })}
            onChatSelect={() => undefined}
            onFileClose={() => undefined}
            onFileSelect={() => undefined}
            onSettingsOpen={() => undefined}
            onSpaceOpen={() => undefined}
            onHappyLinkOpen={options.onHappyLinkOpen}
            onQuestsOpen={options.onQuestsOpen}
            {...(options.quests
                ? { questsOpen: true }
                : options.spaces
                  ? { spacesOpen: true }
                  : options.files
                    ? { filesOpen: true }
                    : options.local
                      ? { surfaceId: VAULT }
                      : { vaultId: VAULT })}
            {...(options.chatWindow ? { chatWindow: { close: () => undefined } } : {})}
            happyAgentId="cloud"
            happyAgents={{
                get: () => snapshot,
                subscribe: NONE,
                happyAgentActivate: () => undefined,
            }}
        />,
    );
    return picker;
}

const editButton = () =>
    document.querySelector<HTMLButtonElement>('[data-testid="entity-edit-button"]')!;
const pickers = () =>
    document.querySelectorAll<HTMLElement>('[data-happy-desktop-ui="entity-icon-picker"]');

/** Types a new name in the one picker open, and says what was asked of the store. */
const vaultRenamed = (vaultRename: ReturnType<typeof avatars>["vaultRename"]) => {
    // One picker, whatever else the window draws.
    expect(pickers()).toHaveLength(1);
    const name = pickers()[0]!.querySelector("input")!;
    expect(name.value).toBe("Files");
    expect(name.readOnly).toBe(false);
    fireEvent.input(name, { target: { value: "Design specs" } });
    fireEvent.keyDown(name, { key: "Enter" });
    expect(vaultRename).toHaveBeenCalledExactlyOnceWith(VAULT, "Design specs");
};
const editChoose = () =>
    fireEvent.click(document.querySelector('[role="menuitem"][data-item-id="edit"]')!);

it.each([false, true])(
    "renames a Happy Cloud vault from its own tab, in a window without a sidebar too (%s)",
    (chatWindow) => {
        const { vaultRename } = view({ vault: { access: "write" }, chatWindow });
        expect(editButton().disabled).toBe(false);
        fireEvent.click(editButton());
        vaultRenamed(vaultRename);
    },
);

it("renames a Happy Cloud vault from its row in Files", () => {
    const { vaultRename } = view({ vault: { access: "write" }, files: true });
    fireEvent.contextMenu(document.querySelector(`[data-vault-id="${VAULT}"]`)!);
    editChoose();
    vaultRenamed(vaultRename);
});

it("renames a Happy Cloud vault from its sidebar row", () => {
    const { vaultRename } = view({ vault: { access: "write" } });
    fireEvent.contextMenu(
        document.querySelector(
            `[data-happy-desktop-ui="sidebar-item"][data-item-id="vault:${VAULT}"]`,
        )!,
        { clientX: 20, clientY: 20 },
    );
    editChoose();
    vaultRenamed(vaultRename);
});

it("greys Edit out on a vault the reader may only read", () => {
    view({ vault: { access: "read" } });
    expect(editButton().disabled).toBe(true);
});

it("keeps a computer's Policy vault's name, whose picture may still change", () => {
    view({ local: true, vault: { access: "write", policyVault: true } });
    fireEvent.click(editButton());
    expect(pickers()).toHaveLength(1);
    expect(pickers()[0]!.querySelector("input")!.readOnly).toBe(true);
});

it("edits a Happy Space from its row in the list, under the Space's own name", () => {
    const space = {
        id: "s".repeat(24),
        type: "html",
        title: "Budget",
        ownerUserId: "usrme",
        version: "1",
        publishedVersion: 1,
        draftVersion: null,
        createdAt: NOW,
        updatedAt: NOW,
        forkedFrom: null,
        avatar: { kind: "image", thumbhash: "h" },
    };
    const catalog = {
        query: "",
        filter: "all",
        spaces: [space, { ...space, id: "l".repeat(24), title: "Locked", canEdit: false }],
        hasMore: false,
        loading: false,
        loadingMore: false,
        changing: new Set(),
    };
    const navigation = {
        opened: [],
        titles: new Map(),
        avatars: new Map(),
        icons: new Map(),
        shareable: new Set(),
        locked: new Set(),
    };
    const detailsRequest = vi.fn();
    const titleUpdate = vi.fn(() => Promise.resolve());
    view({
        spaces: {
            get: () => navigation,
            subscribe: NONE,
            detailsRequest,
            titleUpdate,
            avatarOf: () => ({ url: "data:image/png;base64,iVBORw0KGgo=" }),
            catalog: () => ({ get: () => catalog, subscribe: NONE, ...DISPOSE }),
            ...DISPOSE,
        } as unknown as HappyAgentSpaces,
    });
    const rows = document.querySelectorAll<HTMLElement>('[data-happy-desktop-ui="space-row"]');
    expect(rows).toHaveLength(2);
    // The Space wears its own picture in the list.
    expect(rows[0]!.querySelector('[data-happy-desktop-ui="avatar-image"]')).not.toBeNull();

    const editItem = () =>
        document.querySelector<HTMLButtonElement>(
            '[data-testid="entity-edit-menu"] [data-item-id="edit"]',
        )!;
    fireEvent.contextMenu(rows[1]!, { clientX: 20, clientY: 20 });
    expect(editItem().getAttribute("aria-disabled") ?? String(editItem().disabled)).toBe("true");
    // A press anywhere else puts the menu away, as it does before the next right-click.
    fireEvent.click(document.querySelector('[data-happy-desktop-ui="context-menu-backdrop"]')!);

    fireEvent.contextMenu(rows[0]!, { clientX: 20, clientY: 20 });
    act(() => void fireEvent.click(editItem()));
    expect(detailsRequest).toHaveBeenCalledWith([space.id]);
    const name = pickers()[0]!.querySelector("input")!;
    expect(name.value).toBe("Budget");
    fireEvent.input(name, { target: { value: "Forecast" } });
    fireEvent.keyDown(name, { key: "Enter" });
    expect(titleUpdate).toHaveBeenCalledExactlyOnceWith(space.id, "Forecast");
});

it("edits an artifact from its row, and leaves a deleted one alone", () => {
    const artifact = {
        id: "art_report" as HappyAgentArtifactId,
        type: "markdown",
        title: "Report",
        status: "active",
        latestVersion: 1,
        thumbnail: null,
        image: null,
        background: null,
        source: { kind: "user" },
        createdBy: { kind: "user", userId: null },
        updatedAt: NOW,
        deletedAt: null,
    } as unknown as HappyAgentArtifact;
    const open = vi.fn();
    const asked: EntityEditSubject[] = [];
    const rowOf = (shown: HappyAgentArtifact) => (
        <EntityEditContext
            value={(subject) => {
                asked.push(subject);
                return { disabled: false, open };
            }}
        >
            <HappyAgentArtifactsPage
                catalog={
                    {
                        status: "ready",
                        artifacts: [shown],
                        hasMore: false,
                        loadingMore: false,
                        deletedShown: true,
                        filter: { includeDeleted: true },
                    } as unknown as HappyAgentArtifactCatalogSnapshot
                }
                sources={[]}
                labels={{
                    author: () => "You",
                    face: () => ({ initials: "", type: "human" }),
                    source: () => "You",
                    time: () => "Today",
                }}
                onArtifactOpen={() => undefined}
                onDeletedShownChange={() => undefined}
                onLoadMore={() => undefined}
                onSourceChange={() => undefined}
                onTypeChange={() => undefined}
            />
        </EntityEditContext>
    );
    const { container, rerender } = render(rowOf(artifact));
    const row = () =>
        [...container.querySelectorAll("button")].find((button) =>
            button.textContent?.includes("Report"),
        )!;
    fireEvent.contextMenu(row(), { clientX: 12, clientY: 34 });
    fireEvent.click(
        document.querySelector(
            '[data-testid="happy-agent-artifact-row-menu"] [data-item-id="edit"]',
        )!,
    );
    expect(open).toHaveBeenCalledExactlyOnceWith({ x: 12, y: 34 });
    expect(asked[0]).toMatchObject({ kind: "artifact", artifact: { id: "art_report" } });

    rerender(rowOf({ ...artifact, status: "deleted", deletedAt: NOW }));
    fireEvent.contextMenu(row(), { clientX: 12, clientY: 34 });
    expect(
        document.querySelector(
            '[data-testid="happy-agent-artifact-row-menu"] [data-item-id="edit"]',
        ),
    ).toBeNull();
});

it("offers Edit on a task's row whether or not the reader joined it, greyed out by the server's answer", () => {
    const task = (id: string, extra: Partial<HappyAgentTask>): HappyAgentTask =>
        ({
            id,
            workspaceId: `ws_${id}`,
            name: id,
            conversation: { id: `ses_${id}` },
            subtasks: [],
            canArchive: true,
            ...extra,
        }) as unknown as HappyAgentTask;
    const items = (shown: HappyAgentTask, visitingId?: string) =>
        rowMenuItems(
            [],
            [],
            [shown],
            { id: shown.workspaceId, kind: "agent", label: shown.name },
            true,
            undefined,
            true,
            true,
            visitingId,
        ).flatMap((item) => (item.kind === "item" ? [[item.id, item.disabled === true]] : []));

    // Just created, before the server has said anything: not greyed out.
    expect(items(task("fresh", {}))).toEqual([
        ["edit", false],
        ["leave", false],
        ["archive", false],
    ]);
    expect(items(task("told", { canEdit: false }))[0]).toEqual(["edit", true]);
    // One only looked at is not the reader's to leave.
    expect(items(task("visited", { canEdit: true }), "visited")).toEqual([["edit", false]]);
});

it("greys Edit out on a bot whose name and picture are both the server's to keep", () => {
    const bot = (extra: Partial<HappyAgentBot>) =>
        ({
            id: "bot",
            workspaceId: "ws_bot",
            name: "Helper",
            kind: "shared",
            conversation: { id: "ses_bot" },
            subtasks: [],
            ...extra,
        }) as unknown as HappyAgentBot;
    const edit = (shown: HappyAgentBot) =>
        rowMenuItems(
            [],
            [shown],
            [],
            { id: "ws_bot", kind: "agent", label: "Helper" },
            true,
            undefined,
            true,
            true,
        ).find((item) => item.kind === "item" && item.id === "edit");
    expect(edit(bot({ canRename: false }))).toMatchObject({ disabled: true });
    expect(edit(bot({ canRename: false, canEdit: true }))).not.toHaveProperty("disabled");
    expect(edit(bot({ canRename: true }))).not.toHaveProperty("disabled");
});

const quest = (
    id: string,
    name: string,
    ownerUserId: string | null,
    taskId: string | undefined = `task_${id}`,
) => ({
    id,
    ...(taskId === "" ? {} : { taskId: taskId as HappyAgentTask["id"] }),
    name,
    avatar: null,
    ownerUserId,
    creatorAgentId: null,
    createdAt: NOW,
    updatedAt: NOW,
    version: 1,
});

it("lists every quest on its page alone, opens each on its task, and edits one as its task is", () => {
    const onHappyLinkOpen = vi.fn();
    const onQuestsOpen = vi.fn();
    const task = (id: string, name: string, canEdit: boolean) =>
        ({
            id: `task_${id}`,
            workspaceId: `ws_${id}`,
            name,
            conversation: { id, activity: "idle" },
            subtasks: [],
            canEdit,
        }) as unknown as HappyAgentTask;
    view({
        quests: {
            enabled: true,
            loading: false,
            quests: [
                quest("theirs", "Hiring", "usrtheo"),
                quest("mine", "Relaunch", "usrme"),
                // From a server whose quests have no chat yet.
                quest("early", "Planning", null, ""),
            ],
        },
        // Neither joined; whether they may be edited is not who owns them.
        taskDirectory: [task("theirs", "Hiring", true), task("mine", "Relaunch", false)],
        onHappyLinkOpen,
        onQuestsOpen,
    });
    const sidebar = [
        ...document.querySelectorAll<HTMLElement>('[data-happy-desktop-ui="sidebar-item"]'),
    ].map((item) => item.dataset.itemId);
    expect(sidebar.filter((id) => id?.startsWith("quest"))).toEqual(["quests"]);
    fireEvent.click(document.querySelector('[data-item-id="quests"]')!);
    expect(onQuestsOpen).toHaveBeenCalledExactlyOnceWith("cloud");

    const rows = [...document.querySelectorAll<HTMLElement>("[data-quest-id]")];
    expect(
        rows.map((row) =>
            [...row.querySelectorAll(".happy-files__vault-text > span")].map(
                (line) => line.textContent,
            ),
        ),
    ).toEqual([
        ["Hiring", ""],
        ["Relaunch", "Maya Okafor"],
        ["Planning", ""],
    ]);
    fireEvent.click(rows[2]!);
    expect(onHappyLinkOpen).not.toHaveBeenCalled();
    fireEvent.click(rows[0]!);
    expect(onHappyLinkOpen).toHaveBeenCalledExactlyOnceWith("happy://agents/theirs");

    const menu = () => document.querySelector('[data-testid="entity-edit-menu"]');
    const editItem = () => menu()!.querySelector<HTMLButtonElement>('[data-item-id="edit"]')!;
    const disabled = () => editItem().getAttribute("aria-disabled") ?? String(editItem().disabled);
    fireEvent.contextMenu(rows[2]!);
    expect(menu()).toBeNull();
    fireEvent.contextMenu(rows[1]!);
    expect(disabled()).toBe("true");
    fireEvent.click(document.querySelector('[data-happy-desktop-ui="context-menu-backdrop"]')!);
    fireEvent.contextMenu(rows[0]!);
    expect(disabled()).toBe("false");
    editChoose();
    expect(pickers()).toHaveLength(1);
    expect(pickers()[0]!.querySelector("input")!.value).toBe("Hiring");
});

it("draws no Quests entry and an address that says so where quests are off", () => {
    view({ quests: { enabled: false, loading: false, quests: [] } });
    expect(document.querySelector('[data-item-id="quests"]')).toBeNull();
    expect(document.querySelector('[data-happy-desktop-ui="happy-quests"]')!.textContent).toContain(
        "Quests are off on this server.",
    );
});
