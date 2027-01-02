import { act, fireEvent, render } from "@testing-library/react";
import { beforeAll, expect, it, vi } from "vitest";
import type {
    HappyAgentAgentSettingsOpen,
    HappyAgentAgentSettingsStore,
    HappyAgentBot,
    HappyAgentBotId,
    HappyAgentClockStore,
    HappyAgentConnectionStore,
    HappyAgentModelStore,
    HappyAgentPanelStore,
    HappyAgentWorkspaceStore,
    HappyAgentWorktreeId,
} from "happy-desktop-state";
import {
    appearanceStoreCreate,
    happyAgentAttentionStoreCreate,
    happyAgentGroupAccessRefused,
    happyAgentHostNoop,
    HAPPY_AGENT_GROUP_UNLISTED_REFUSAL,
} from "happy-desktop-state";
import {
    AppHappyAgentView,
    type AppHappyAgentDirectoryStore,
    type AppHappyAgentEntry,
} from "../../sources/AppHappyAgentView";

/* Happy Cloud's Bots section is led by the reader's own Chief of Staff; every
 * bot there is personal, and none is a row of the first group. Its New bot asks
 * the Chief of Staff, and only a bot the host reports editable offers its
 * settings. A Happy Agent daemon sends no kind, and its bots are listed and
 * offered exactly as before. */

const CONNECTED = { connection: "connected", daemon: "ready", attempt: 0 } as const;
const PANEL_CLOSED = { open: false, tabs: [] } as const;
const MODELS_LOADING = { type: "loading" } as const;
const AGENT_TITLES_EMPTY = new Map();
const AGENT_TITLES = {
    get: () => AGENT_TITLES_EMPTY,
    subscribe: () => () => undefined,
    request: () => undefined,
    [Symbol.dispose]: () => undefined,
};

beforeAll(() => {
    // jsdom lays nothing out, so it has nothing to scroll into view.
    Element.prototype.scrollIntoView ??= () => undefined;
});

function bot(id: string, name: string, fields: Partial<HappyAgentBot> = {}): HappyAgentBot {
    return {
        id: id as HappyAgentBotId,
        workspaceId: `ws_${id}` as HappyAgentWorktreeId,
        conversation: {
            id: `ses_${id}`,
            title: name,
            subtitle: "",
            updatedAt: 1_763_999_000_000,
            activity: "idle",
            participants: [],
        },
        subtasks: [],
        name,
        username: id,
        orderKey: id,
        path: `/bots/${id}`,
        displayPath: `/bots/${id}`,
        ...fields,
    };
}

const CHIEF = bot("chief", "Chief of Staff", {
    kind: "personal",
    editable: false,
    systemKey: "chief_of_staff",
});
const WRITER = bot("writer", "Writer", {
    kind: "personal",
    editable: true,
    instructions: "Write release notes.",
    revision: 2,
});
const READER = bot("reader", "Reader", { kind: "personal", editable: false });
const CHIEF_LEGACY = bot("chief", "Chief of Staff", { systemKey: "chief_of_staff" });
const HELPER = bot("helper", "Helper");

/** The settings dialog's store, open on `open` where given, noting what it is asked. */
function agentSettings(open: HappyAgentAgentSettingsOpen | null) {
    const snapshot = { open };
    return {
        get: () => snapshot,
        subscribe: () => () => undefined,
        offered: () => false,
        settingsOpen: vi.fn(),
        nameUpdate: vi.fn(),
        instructionsUpdate: vi.fn(),
        settingsSubmit: vi.fn(),
        settingsClose: vi.fn(),
    };
}

function workspace(bots: readonly HappyAgentBot[]): HappyAgentWorkspaceStore {
    const snapshot = {
        list: {
            bots,
            tasks: [],
            taskDirectory: [],
            tasksArchived: [],
            archivedSessions: [],
            tasksJoining: new Set(),
            taskFailures: new Map(),
            projects: { type: "ready" as const, value: [] },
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
        agentTitles: () => AGENT_TITLES,
        deviceBridgeSupport: () => undefined,
        panel: {
            get: () => PANEL_CLOSED,
            subscribe: () => () => undefined,
            [Symbol.dispose]: () => undefined,
        } as unknown as HappyAgentPanelStore,
        subscribe: () => () => undefined,
        [Symbol.dispose]: () => undefined,
    } as unknown as HappyAgentWorkspaceStore;
}

function view(
    bots: readonly HappyAgentBot[],
    options: {
        happyCloud?: true;
        settings?: HappyAgentAgentSettingsOpen;
    } = {},
) {
    const settings = agentSettings(options.settings ?? null);
    const entry: AppHappyAgentEntry = {
        bots,
        tasks: [],
        version: "0.4.87-preview.6",
        id: "local",
        label: "local",
        projects: [],
        projectsStatus: "ready",
        ...(options.happyCloud ? { happyCloud: true as const } : {}),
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
            workspace: workspace(bots),
            agentSettings: () => settings as unknown as HappyAgentAgentSettingsStore,
        },
        status: "connected",
    };
    const snapshot = { happyAgents: [entry] };
    const directory: AppHappyAgentDirectoryStore = {
        get: () => snapshot,
        subscribe: () => () => undefined,
        happyAgentActivate: () => undefined,
    };
    const onChatSelect = vi.fn();
    const rendered = render(
        <AppHappyAgentView
            appearance={appearanceStoreCreate({ mode: "light" })}
            attention={happyAgentAttentionStoreCreate()}
            onBotCreateOpen={() => undefined}
            onChatSelect={onChatSelect}
            onFileClose={() => undefined}
            onFileSelect={() => undefined}
            onSettingsOpen={() => undefined}
            happyAgentId="local"
            happyAgents={directory}
        />,
    );
    return { ...rendered, settings, onChatSelect };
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

const row = (container: HTMLElement, id: string) =>
    container.querySelector<HTMLElement>(`[data-item-id="local/${id}"]`)!;

const menuLabels = () =>
    [
        ...document.querySelectorAll(
            '[data-happy-desktop-ui="sidebar-item-menu"] [data-happy-desktop-ui="menu-item-label"]',
        ),
    ].map((item) => item.textContent);

const menuClose = () =>
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

it("puts Chief of Staff first in the Bots section", () => {
    const { container, onChatSelect } = view([WRITER, READER, CHIEF], { happyCloud: true });
    const bots = sections(container).find((section) => section.label === "Bots");
    expect(bots).toEqual({
        label: "Bots",
        rows: ["local/ws_chief", "local/ws_writer", "local/ws_reader"],
    });

    fireEvent.click(row(container, "ws_chief"));
    expect(onChatSelect).toHaveBeenLastCalledWith("local", "ws_chief", "ses_chief");
    fireEvent.click(row(container, "ws_writer"));
    expect(onChatSelect).toHaveBeenLastCalledWith("local", "ws_writer", "ses_writer");
});

it("offers a new bot on Happy Cloud's Bots heading and omits an empty bot section", () => {
    const { container, unmount } = view([CHIEF, WRITER], { happyCloud: true });
    expect(container.querySelector('[aria-label="New bot"]')).not.toBeNull();
    unmount();

    const empty = view([], { happyCloud: true });
    expect(sections(empty.container).find((section) => section.label === "Bots")).toBeUndefined();
});

it("offers an admin bot no edits and an editable personal bot its settings", () => {
    const { container, settings } = view([CHIEF, WRITER, READER], { happyCloud: true });

    fireEvent.contextMenu(row(container, "ws_chief"), { clientX: 40, clientY: 40 });
    const chief = menuLabels();
    expect(chief).toEqual(expect.arrayContaining(["Mute bot", "Hide from sidebar"]));
    for (const edit of ["Rename bot", "Settings…", "Archive bot"])
        expect(chief).not.toContain(edit);
    menuClose();

    fireEvent.contextMenu(row(container, "ws_reader"), { clientX: 40, clientY: 40 });
    const locked = menuLabels();
    for (const edit of ["Rename bot", "Settings…", "Archive bot"])
        expect(locked).not.toContain(edit);
    menuClose();

    fireEvent.contextMenu(row(container, "ws_writer"), { clientX: 40, clientY: 40 });
    expect(menuLabels()).toContain("Settings…");
    expect(menuLabels()).not.toContain("Rename bot");
    expect(menuLabels()).not.toContain("Archive bot");
    fireEvent.click(
        document.querySelector(
            '[data-happy-desktop-ui="sidebar-item-menu"] [data-item-id="agent-settings"]',
        )!,
    );
    expect(settings.settingsOpen).toHaveBeenCalledExactlyOnceWith({ kind: "bot", botId: "writer" });
});

it("lists a daemon's bots, which carry no kind, under Bots with New bot and Rename as before", () => {
    const { container } = view([HELPER, CHIEF_LEGACY]);
    const [first, ...rest] = sections(container);
    expect(first!.rows).toEqual(["feed", "artifacts"]);
    expect(rest.find((section) => section.label === "Bots")?.rows).toEqual([
        "local/ws_helper",
        "local/ws_chief",
    ]);
    expect(container.querySelector('[aria-label="New bot"]')).not.toBeNull();

    fireEvent.contextMenu(row(container, "ws_helper"), { clientX: 40, clientY: 40 });
    expect(menuLabels()).toEqual(
        expect.arrayContaining(["Rename bot", "Mute bot", "Hide from sidebar", "Archive bot"]),
    );
    expect(menuLabels()).not.toContain("Settings…");
});

it("edits a personal bot's name and instructions in its settings and saves them", () => {
    const { settings } = view([CHIEF, WRITER], {
        happyCloud: true,
        settings: {
            target: { kind: "bot", botId: WRITER.id },
            agentId: WRITER.conversation.id,
            section: "general",
            currentName: "Writer",
            name: "Writer",
            nameEditable: true,
            instructions: {
                value: "Write release notes.",
                bytes: 20,
                maximumBytes: 32 * 1024,
                editable: true,
            },
            settings: "unsupported",
            changed: new Set(["general"]),
            errors: new Map(),
            editable: true,
            saving: false,
        },
    });
    const field = (id: string) =>
        document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
            `[data-testid="${id}"] input, [data-testid="${id}"] textarea, input[data-testid="${id}"], textarea[data-testid="${id}"]`,
        )!;
    expect(field("agent-settings-name").value).toBe("Writer");
    const instructions = field("agent-settings-instructions");
    expect(instructions.tagName).toBe("TEXTAREA");
    expect(instructions.value).toBe("Write release notes.");

    fireEvent.input(instructions, { target: { value: "Write short release notes." } });
    expect(settings.instructionsUpdate).toHaveBeenLastCalledWith("Write short release notes.");
    fireEvent.input(field("agent-settings-name"), { target: { value: "Scribe" } });
    expect(settings.nameUpdate).toHaveBeenLastCalledWith("Scribe");

    act(() => {
        fireEvent.click(
            document.querySelector<HTMLButtonElement>('[data-testid="agent-settings-save"]')!,
        );
    });
    expect(settings.settingsSubmit).toHaveBeenCalledOnce();
});
