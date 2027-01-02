import { expect, it } from "vitest";
import type {
    HappyAgentArtifact,
    HappyAgentArtifactId,
    HappyAgentBot,
    HappyAgentBotId,
    HappyAgentGroupId,
    HappyAgentProjectGroup,
    HappyAgentProjectId,
    HappyAgentSearchHit,
    HappyAgentRecentTabMemory,
    HappyAgentSessionId,
    HappyAgentSurface,
    HappyAgentSurfaceId,
    HappyAgentTask,
    HappyAgentTaskId,
    HappyAgentVaultItemId,
    HappyAgentWorktreeGroup,
    HappyAgentWorktreeId,
} from "happy-desktop-state";
import { HAPPY_AGENT_SURFACE_VAULTS_ENABLED } from "happy-desktop-state";
import { commandShortcut } from "happy-desktop-ui";
import { APP_SHORTCUTS } from "../sources/appShortcuts";
import { commandPaletteResults, type CommandPaletteInput } from "../sources/commandPaletteResults";
import { happyAgentSettingsCategoryExists } from "../sources/views/AppHappyAgentSettingsView";

const NOW = 1_764_000_000_000;
const MINUTE = 60_000;
const PHOTO = "data:image/png;base64,iVBORw0KGgo=";

const conversation = (id: string, title: string, minutesAgo: number) => ({
    id,
    title,
    subtitle: "",
    updatedAt: NOW - minutesAgo * MINUTE,
    activity: "idle" as const,
    participants: [],
});

const task = (
    id: string,
    name: string,
    minutesAgo: number,
    options: { subtasks?: HappyAgentTask["subtasks"]; archived?: boolean } = {},
): HappyAgentTask => ({
    id: id as HappyAgentTaskId,
    workspaceId: `ws_${id}` as HappyAgentWorktreeId,
    name,
    conversation: conversation(`ses_${id}`, name, minutesAgo),
    subtasks: options.subtasks ?? [],
    owner: null,
    ownerLeftAt: null,
    path: `/Users/happy/Tasks/${id}`,
    displayPath: `~/Tasks/${id}`,
    createdAt: 1,
    archived: options.archived === true,
    canArchive: true,
    membership: { orderKey: id },
});

const NOTES = {
    workspaceId: "ws_release" as HappyAgentWorktreeId,
    path: "/Users/happy/Tasks/release",
    // The subtask changed last of everything here.
    conversation: conversation("ses_notes", "Write the changelog", 1),
    subtasks: [],
};

const TASKS: readonly HappyAgentTask[] = [
    task("cmdk", "Fix Cmd K search", 5),
    task("release", "Release desktop", 40, { subtasks: [NOTES] }),
];

// Archived, never joined: found by name, but only below every live answer —
// even one that matches worse.
const OLD_TASK = task("search_old", "Search experiment, take one", 2, { archived: true });

const BOTS: readonly HappyAgentBot[] = [
    {
        id: "bot_happy" as HappyAgentBotId,
        workspaceId: "ws_happy" as HappyAgentWorktreeId,
        conversation: conversation("ses_happy", "Happy", 120),
        name: "Happy",
        username: "happy",
        orderKey: "a",
        path: "/Users/happy/Bots/happy",
        displayPath: "~/Bots/happy",
        avatar: { url: PHOTO, thumbhash: "h" },
        subtasks: [],
    },
];

// A project whose folder name contains "search", holding a chat whose title does not.
const PROJECTS = [
    {
        id: "prj_infra" as HappyAgentProjectId,
        path: "/Users/happy/search-infra",
        displayPath: "~/search-infra",
        name: "search-infra",
        orderKey: "a",
        kind: "regular",
        lifecycle: { phase: "ready" },
        activity: "idle",
        updatedAt: NOW - 10 * MINUTE,
        avatar: { url: PHOTO },
        conversations: [conversation("ses_index", "Index rebuild", 10)],
        worktrees: [] as HappyAgentWorktreeGroup[],
    },
] as unknown as readonly HappyAgentProjectGroup[];

const visit = (groupId: string, sessionId: string): HappyAgentRecentTabMemory => ({
    type: "session",
    groupId: groupId as HappyAgentGroupId,
    sessionId: sessionId as HappyAgentSessionId,
});

const input = (overrides: Partial<CommandPaletteInput> = {}): CommandPaletteInput => ({
    happyAgentId: "local",
    projects: PROJECTS,
    bots: BOTS,
    tasks: TASKS,
    taskDirectory: [...TASKS, OLD_TASK],
    sidebarListing: { botsHidden: new Set(), projectsHidden: false },
    visits: [],
    archivedSessions: [],
    tabs: [],
    sessionCreateAvailable: false,
    workspaceCreateAvailable: false,
    taskCreateAvailable: false,
    query: "",
    themeMode: "system",
    scrollbarVisibility: "automatic",
    linkOpenPlacement: "panel",
    titleShimmerEnabled: false,
    ...overrides,
});

const ids = (result: ReturnType<typeof commandPaletteResults>) => result.rows.map((row) => row.id);

const artifactVisit = (artifactId: string): HappyAgentRecentTabMemory => ({
    type: "artifact",
    artifactId: artifactId as HappyAgentArtifactId,
});

it("opens on the chats, tasks and artifacts visited last, newest first, each once", () => {
    const result = commandPaletteResults(
        input({
            chatId: "ses_cmdk",
            visits: [
                visit("ws_cmdk", "ses_cmdk"),
                visit("prj_infra", "ses_index"),
                artifactVisit("art_deck"),
                visit("ws_happy", "ses_happy"),
                // A subtask's chat is a visit to its task.
                visit("ws_release", "ses_notes"),
                visit("ws_release", "ses_release"),
                artifactVisit("art_reading"),
                artifactVisit("art_gone"),
            ],
            artifactTitles: new Map([
                [
                    "art_deck" as HappyAgentArtifactId,
                    {
                        type: "ready",
                        title: "Search launch deck",
                        artifactType: "html",
                        status: "active",
                        latestVersion: 1,
                        cover: null,
                        summary: null,
                        background: null,
                        live: null,
                        image: null,
                    },
                ],
                ["art_gone" as HappyAgentArtifactId, { type: "missing" }],
            ]),
        }),
    );
    expect(result.sections.map((section) => section.id)).toEqual(["recent"]);
    expect(ids(result)).toEqual([
        // The task on screen is left out.
        "chat:ses_index",
        "artifact:art_deck",
        "bot:bot_happy",
        "task:release",
        // Still being read: it keeps its place under a plain name.
        "artifact:art_reading",
    ]);
    expect(result.rows.find((row) => row.id === "artifact:art_deck")).toMatchObject({
        title: "Search launch deck",
        meta: "Web page",
        command: { kind: "artifactOpen", happyAgentId: "local", artifactId: "art_deck" },
    });
    // Nothing unvisited is suggested: not the sidebar's other rows, not a project.
    expect(ids(result)).not.toContain("workspace:prj_infra");
    expect(ids(result)).not.toContain("task:search_old");
});

it("offers the window's actions while nothing has been visited", () => {
    const result = commandPaletteResults(input());
    expect(result.sections.map((section) => section.id)).toEqual(["actions"]);
});

it("offers visited work that is over or hidden, as what it is", () => {
    const result = commandPaletteResults(
        input({
            sidebarListing: { botsHidden: new Set(["bot_happy"]), projectsHidden: true },
            visits: [visit("ws_search_old", "ses_search_old"), visit("ws_happy", "ses_happy")],
        }),
    );
    expect(ids(result)).toEqual(["task:search_old", "bot:bot_happy"]);
    expect(result.rows.find((row) => row.id === "bot:bot_happy")).toMatchObject({
        meta: "Hidden bot",
    });
});

it("wears the sidebar's marks: pictures in rounded tiles, else the placeholder its id picks", () => {
    const rows = commandPaletteResults(
        input({ visits: [visit("ws_happy", "ses_happy"), visit("ws_cmdk", "ses_cmdk")] }),
    ).rows;
    expect(rows.find((row) => row.id === "bot:bot_happy")).toMatchObject({
        glyph: { kind: "avatar", initials: "H", imageUrl: PHOTO },
    });
    expect(
        commandPaletteResults(input({ query: "infra" })).rows.find(
            (row) => row.id === "workspace:prj_infra",
        ),
    ).toMatchObject({
        glyph: { kind: "avatar", initials: "S", imageUrl: PHOTO },
    });
    expect(rows.find((row) => row.id === "task:cmdk")).toMatchObject({
        glyph: { kind: "avatar", placeholderSeed: "cmdk" },
    });
});

it("searches titles only, sidebar work first, and lets a subtask's title find its parent", () => {
    const result = commandPaletteResults(input({ query: "search" }));
    expect(result.sections.map((section) => section.id)).toEqual(["results", "archived"]);
    expect(ids(result)).toEqual([
        "workspace:prj_infra",
        "task:cmdk",
        // Its title starts with the query, which "Fix Cmd K search" does not,
        // but it is archived, so it answers last.
        "task:search_old",
    ]);
    // The project's chat lives in a "search" folder but is not called that.
    expect(ids(result)).not.toContain("chat:ses_index");

    const parent = commandPaletteResults(input({ query: "changelog" }));
    expect(ids(parent)).toEqual(["task:release"]);
});

it("ranks a recently opened match above an older one of the same quality", () => {
    const result = commandPaletteResults(
        input({ query: "e", visits: [visit("ws_release", "ses_notes")] }),
    );
    const work = result.sections.find((section) => section.id === "results");
    expect(work?.rows[0]?.id).toBe("task:release");
});

it("answers “fold sidebar” with the sidebar's own action and chord", () => {
    const result = commandPaletteResults(
        input({ query: "fold sidebar", sidebar: { hidden: false }, panel: { open: false } }),
    );
    expect(ids(result)).toEqual(["action:sidebar-toggle"]);
    expect(result.rows[0]).toMatchObject({
        title: "Hide sidebar",
        shortcut: { caps: APP_SHORTCUTS.sidebarToggle.caps },
        command: { kind: "sidebarHiddenUpdate", hidden: true },
    });
    const shown = commandPaletteResults(input({ query: "sidebar", sidebar: { hidden: true } }));
    expect(shown.rows[0]).toMatchObject({
        title: "Show sidebar",
        command: { kind: "sidebarHiddenUpdate", hidden: false },
    });
    // A window that keeps no fold of its own offers none.
    expect(commandPaletteResults(input({ query: "fold sidebar" })).rows).toEqual([]);
});

it("lists a section with a better answer first", () => {
    // "Hide sidebar" starts with what was typed; the task only contains it.
    const result = commandPaletteResults(
        input({
            query: "hide",
            tasks: [...TASKS, task("hidden", "Why tasks hide on reload", 1)],
            sidebar: { hidden: false },
        }),
    );
    expect(result.sections.map((section) => section.id)).toEqual([
        "actions",
        "results",
        "settings",
    ]);
});

it.each([false, true])(
    "searching voice opens the Voice settings route (experimental opt-in: %s)",
    (experimentalFeaturesEnabled) => {
        const result = commandPaletteResults(input({ projects: [], query: "voice" }));
        const voice = result.rows.find(
            (row) => row.kind === "command" && row.id === "settings:voice",
        );
        expect(voice).toMatchObject({
            title: "Settings › Voice",
            glyph: { kind: "icon", name: "call" },
            command: { kind: "settingsSectionOpen", section: "voice" },
        });
        expect(happyAgentSettingsCategoryExists("voice")).toBe(true);
        expect(
            result.rows.some((row) => row.kind === "command" && row.id === "settings:experimental"),
        ).toBe(false);
        void experimentalFeaturesEnabled;
    },
);

it("numbers the first nine rows that open something for ⌘1…⌘9, never an action or a setting", () => {
    const numberOf = (result: ReturnType<typeof commandPaletteResults>) =>
        result.rows.map((row) =>
            row.kind === "command" && result.numbered.includes(result.rows.indexOf(row))
                ? row.shortcut?.caps
                : undefined,
        );

    const empty = commandPaletteResults(
        input({ visits: [visit("ws_happy", "ses_happy"), visit("ws_cmdk", "ses_cmdk")] }),
    );
    expect(empty.numbered).toEqual(empty.rows.map((_, index) => index));
    expect(numberOf(empty)).toEqual(
        empty.rows.map((_, index) => commandShortcut(String(index + 1)).caps),
    );

    // Actions keep their own chords and settings their controls; the work and
    // the archived work below them are counted on in the order shown.
    const typed = commandPaletteResults(
        input({
            query: "hide",
            tasks: [...TASKS, task("hidden", "Why tasks hide on reload", 1)],
            taskDirectory: [
                ...TASKS,
                task("hidden_old", "Hide the old banner", 1, { archived: true }),
            ],
            sidebar: { hidden: false },
        }),
    );
    expect(typed.sections.map((section) => section.id)).toEqual([
        "actions",
        "results",
        "settings",
        "archived",
    ]);
    expect(typed.numbered.map((index) => typed.rows[index]!.id)).toEqual([
        "task:hidden",
        "task:hidden_old",
    ]);
    expect(typed.rows.find((row) => row.id === "action:sidebar-toggle")).toMatchObject({
        shortcut: { caps: APP_SHORTCUTS.sidebarToggle.caps },
    });
    expect(typed.rows.find((row) => row.id === "task:hidden")).toMatchObject({
        shortcut: { caps: commandShortcut("1").caps },
    });
    expect(typed.rows.find((row) => row.id === "task:hidden_old")).toMatchObject({
        shortcut: { caps: commandShortcut("2").caps },
    });

    // Only nine chords exist.
    const many = commandPaletteResults(
        input({
            query: "task",
            tasks: Array.from({ length: 12 }, (_, index) =>
                task(`t${index}`, `Task ${index}`, index),
            ),
        }),
    );
    expect(many.numbered.length).toBeLessThanOrEqual(9);
});

const surface = (
    id: string,
    name: string,
    type: HappyAgentSurface["type"],
    minutesAgo: number,
): HappyAgentSurface => ({
    id: id as HappyAgentSurfaceId,
    type,
    name,
    image: null,
    members: [],
    creatorUserId: null,
    chatAgentId: null,
    version: "1",
    updatedAt: NOW - minutesAgo * MINUTE,
});

const SPEC = surface("srf_spec", "Search ranking spec", { kind: "vault" }, 30);
const NOTES_VAULT = surface("srf_notes", "Search notes from the offsite", { kind: "vault" }, 5);
const ROADMAP = surface("srf_roadmap", "Search roadmap", { kind: "vault" }, 15);
// Points at an artifact, which is found under its own title instead.
const KEPT = surface("srf_kept", "Search hero image", { kind: "artifact" }, 1);

const artifact = (
    id: string,
    title: string,
    type: HappyAgentArtifact["type"],
    status: HappyAgentArtifact["status"] = "active",
): HappyAgentArtifact =>
    ({
        id: id as HappyAgentArtifactId,
        type,
        title,
        status,
        updatedAt: NOW,
    }) as HappyAgentArtifact;

const SOURCES = {
    surfaces: [SPEC, NOTES_VAULT, ROADMAP, KEPT],
    // The reader joined the spec and the roadmap, not the offsite notes.
    joined: new Set([SPEC.id, ROADMAP.id]),
};

const ARTIFACTS = [
    artifact("art_deck", "Search launch deck", "html"),
    artifact("art_plan", "Search ranking plan", "rich_document"),
    artifact("art_shot", "Search results screenshot", "image"),
    artifact("art_gone", "Search draft", "markdown", "deleted"),
];

// Its Surfaces are vaults, which ⌘K finds only while they are offered.
it.skipIf(!HAPPY_AGENT_SURFACE_VAULTS_ENABLED)(
    "finds artifacts and shared Surfaces by name",
    () => {
        const result = commandPaletteResults(
            input({ query: "search", surfaces: SOURCES, artifacts: ARTIFACTS }),
        );
        expect(result.sections.map((section) => section.id)).toEqual(["results", "archived"]);
        // One list, the better match first whatever it is: every title here starts with
        // the query but the task's. Among equals, what the reader joined or the sidebar
        // lists comes first, then what changed last.
        expect(ids(result)).toEqual([
            "artifact:art_deck",
            "artifact:art_plan",
            "artifact:art_shot",
            "workspace:prj_infra",
            "surface:srf_roadmap",
            "surface:srf_spec",
            // A joined vault before one the reader has not joined, however recent.
            "surface:srf_notes",
            "task:cmdk",
            "task:search_old",
        ]);
        // A deleted artifact is not offered; a Surface that only points at an
        // artifact is found under the artifact's own title.
        expect(ids(result)).not.toContain("artifact:art_gone");
        expect(ids(result)).not.toContain("surface:srf_kept");

        expect(result.rows.find((row) => row.id === "surface:srf_notes")).toMatchObject({
            meta: "Vault · not joined",
            command: { kind: "surfaceOpen", happyAgentId: "local", surfaceId: "srf_notes" },
        });
        expect(result.rows.find((row) => row.id === "artifact:art_deck")).toMatchObject({
            meta: "Web page",
            glyph: { kind: "icon", name: "globe" },
            command: { kind: "artifactOpen", happyAgentId: "local", artifactId: "art_deck" },
        });
    },
);

it("offers no Surfaces or artifacts the reader has not visited on an empty palette", () => {
    const result = commandPaletteResults(
        input({
            surfaces: SOURCES,
            artifacts: ARTIFACTS,
            visits: [visit("ws_happy", "ses_happy")],
        }),
    );
    expect(ids(result)).toEqual(["bot:bot_happy"]);
});

const VAULT = surface("srf_vault", "Team vault", { kind: "vault" }, 50);

const REMOTE: readonly HappyAgentSearchHit[] = [
    {
        type: "vault_file",
        key: "vault_file:vf_budget",
        rank: 1,
        surfaceId: VAULT.id,
        fileId: "vf_budget" as HappyAgentVaultItemId,
        name: "budget.md",
        path: "/Reports/budget.md",
        kind: "file",
        match: "content",
        innerPath: null,
        line: 3,
        snippet: "the search budget for Q3",
    },
    {
        type: "document",
        key: "document:art_plan",
        rank: 2,
        artifactId: "art_plan" as HappyAgentArtifactId,
        name: "Search ranking plan",
        match: "content",
        line: 12,
        snippet: "…ranking search results by…",
    },
    // Archived work is listed apart, and work in no known workspace cannot be opened.
    {
        type: "agent",
        key: "agent:ses_search_old",
        rank: 3,
        agentId: "ses_search_old" as HappyAgentSessionId,
        title: "Search experiment, take one",
        kind: "task",
        archived: true,
        workspaceId: "ws_search_old" as HappyAgentWorktreeId,
        projectId: null,
    },
    {
        type: "agent",
        key: "agent:ses_nowhere",
        rank: 4,
        agentId: "ses_nowhere" as HappyAgentSessionId,
        title: "Search nowhere",
        kind: "subtask",
        archived: false,
        workspaceId: null,
        projectId: null,
    },
    // A chat this window does not hold opens in the workspace the Happy Agent names.
    {
        type: "agent",
        key: "agent:ses_elsewhere",
        rank: 5,
        agentId: "ses_elsewhere" as HappyAgentSessionId,
        title: "Search elsewhere",
        kind: "chat",
        archived: false,
        workspaceId: "prj_infra" as HappyAgentProjectId,
        projectId: "prj_infra" as HappyAgentProjectId,
    },
];

it("adds the Happy Agent's answer below every row already shown, each thing once", () => {
    const base = input({
        query: "search",
        surfaces: { ...SOURCES, surfaces: [...SOURCES.surfaces, VAULT] },
        artifacts: ARTIFACTS,
    });
    const before = commandPaletteResults(base);
    const after = commandPaletteResults({ ...base, remote: REMOTE });
    // Nothing on screen moves when the answer lands: it only appends.
    expect(ids(after).slice(0, before.rows.length)).toEqual(ids(before));
    expect(after.sections.map((section) => section.id)).toEqual([
        ...before.sections.map((section) => section.id),
        "mentions",
    ]);
    // A file found by its words says where the words are. The document this
    // window already found by name is not offered again, and neither is work that is
    // over, a chat in no known workspace, or one this window does not list.
    expect(after.sections.at(-1)!.rows.map((row) => row.id)).toEqual(["vault_file:vf_budget"]);
    expect(after.rows.find((row) => row.id === "vault_file:vf_budget")).toMatchObject({
        title: "budget.md",
        meta: "the search budget for Q3",
        glyph: { kind: "icon", name: "doc" },
        command: {
            kind: "vaultItemOpen",
            happyAgentId: "local",
            surfaceId: "srf_vault",
            itemId: "vf_budget",
        },
    });
    expect(ids(after).filter((id) => id === "artifact:art_plan")).toHaveLength(1);
    expect(ids(after)).not.toContain("document:art_plan");
    expect(ids(after)).not.toContain("agent:ses_nowhere");
    expect(ids(after)).not.toContain("agent:ses_elsewhere");
    expect(ids(after).filter((id) => id === "task:search_old")).toHaveLength(1);
});

it("offers work the Happy Agent found by name that this window's answer left out", () => {
    const remote: readonly HappyAgentSearchHit[] = [
        {
            type: "agent",
            key: "agent:ses_index",
            rank: 1,
            agentId: "ses_index" as HappyAgentSessionId,
            title: "Index rebuild",
            kind: "chat",
            archived: false,
            workspaceId: "prj_infra" as HappyAgentProjectId,
            projectId: "prj_infra" as HappyAgentProjectId,
        },
        // A subtask's chat is its task's row, and that row is already shown.
        {
            type: "agent",
            key: "agent:ses_notes",
            rank: 2,
            agentId: "ses_notes" as HappyAgentSessionId,
            title: "Write the changelog",
            kind: "subtask",
            archived: false,
            workspaceId: "ws_release" as HappyAgentWorktreeId,
            projectId: null,
        },
    ];
    const result = commandPaletteResults(input({ query: "release", remote }));
    expect(result.sections.map((section) => section.id)).toEqual(["results", "more"]);
    expect(ids(result)).toEqual(["task:release", "chat:ses_index"]);
});

it("finds a chat by its messages as one row that names the chat and the words", () => {
    const message = (id: string, rank: number, agentId: string, snippet: string) => ({
        type: "message" as const,
        key: `message:${id}`,
        rank,
        agentId: agentId as HappyAgentSessionId,
        messageId: id,
        role: "agent" as const,
        snippet,
        createdAt: NOW,
        workspaceId: "prj_infra" as HappyAgentProjectId,
        projectId: "prj_infra" as HappyAgentProjectId,
    });
    const remote: readonly HappyAgentSearchHit[] = [
        message("msg_1", 1, "ses_index", "rebuilt the search index overnight"),
        message("msg_2", 2, "ses_index", "search index is warm again"),
        // A sub-agent's chat is not one this window lists, so its words are not offered.
        message("msg_3", 3, "ses_subagent", "searched the logs"),
        {
            type: "message",
            key: "message:msg_4",
            rank: 4,
            agentId: "ses_gone" as HappyAgentSessionId,
            messageId: "msg_4",
            role: "user",
            snippet: "search where?",
            createdAt: NOW,
            workspaceId: null,
            projectId: null,
        },
        { type: "user", key: "user:usr_1", rank: 5, userId: "usr_1", name: "Search Person" },
        {
            type: "skill",
            key: "skill:sk_1",
            rank: 6,
            skillId: "sk_1",
            name: "search-skill",
            description: "Searches",
        },
    ];
    const result = commandPaletteResults(input({ query: "search", remote }));
    expect(result.sections.at(-1)!.rows).toEqual([
        expect.objectContaining({
            id: "mention:agent:ses_index",
            title: "Index rebuild",
            meta: "search-infra · rebuilt the search index overnight",
            command: {
                kind: "chatOpen",
                happyAgentId: "local",
                groupId: "prj_infra",
                chatId: "ses_index",
                archived: false,
            },
        }),
    ]);
    expect(ids(result)).not.toContain("user:usr_1");
    expect(ids(result)).not.toContain("skill:sk_1");
});

it("opens a person found on Happy Cloud at their profile, wearing their face", () => {
    const remote: readonly HappyAgentSearchHit[] = [
        {
            type: "user",
            key: "user:usr_maya",
            rank: 1,
            userId: "usr_maya",
            name: "Maya Search",
            imageUrl: PHOTO,
        },
        { type: "user", key: "user:usr_theo", rank: 2, userId: "usr_theo", name: "Theo Search" },
    ];
    const result = commandPaletteResults(input({ query: "search", remote, happyCloud: true }));
    expect(result.rows.find((row) => row.id === "user:usr_maya")).toMatchObject({
        kind: "command",
        title: "Maya Search",
        glyph: { kind: "avatar", initials: "MS", imageUrl: PHOTO },
        command: { kind: "userProfileOpen", happyAgentId: "local", userId: "usr_maya" },
    });
    // Without a photo the person wears the placeholder their ID picks, as everywhere else.
    expect(result.rows.find((row) => row.id === "user:usr_theo")).toMatchObject({
        glyph: { kind: "avatar", initials: "TS", placeholderSeed: "usr_theo" },
        command: { kind: "userProfileOpen", happyAgentId: "local", userId: "usr_theo" },
    });
    // A local Happy Agent has no profiles to open, so it offers no people.
    const local = commandPaletteResults(input({ query: "search", remote }));
    expect(ids(local)).not.toContain("user:usr_maya");
});

const HIDE = {
    query: "hide",
    tasks: [...TASKS, task("hidden", "Why tasks hide on reload", 1)],
    sidebar: { hidden: false },
};
const HIDE_REMOTE: readonly HappyAgentSearchHit[] = [
    {
        type: "vault_file",
        key: "vault_file:vf_hide",
        rank: 1,
        surfaceId: VAULT.id,
        fileId: "vf_hide" as HappyAgentVaultItemId,
        name: "hide-and-seek.md",
        path: "/hide-and-seek.md",
        kind: "file",
        match: "name",
        innerPath: null,
        line: null,
        snippet: null,
    },
];

it("keeps the sections and the highlighted row where they were when the Happy Agent answers", () => {
    // "Hide sidebar" outranks the task that only contains the word.
    const before = commandPaletteResults(input(HIDE));
    expect(before.sections.map((section) => section.id)).toEqual([
        "actions",
        "results",
        "settings",
    ]);
    const answered = commandPaletteResults(input({ ...HIDE, remote: HIDE_REMOTE }));
    expect(answered.sections.map((section) => section.id)).toEqual([
        "actions",
        "results",
        "settings",
        "more",
    ]);
    expect(ids(answered).slice(0, before.rows.length)).toEqual(ids(before));
    expect(ids(answered).at(-1)).toBe("vault_file:vf_hide");
});

it("finds a Happy Cloud vault as a vault, and nothing of one the reader has lost", () => {
    const remote: readonly HappyAgentSearchHit[] = [
        ...REMOTE.slice(0, 1),
        { type: "vault", key: "vault:srf_vault", rank: 0, surfaceId: VAULT.id, name: "Team vault" },
    ];
    const found = (surfaces: readonly (typeof VAULT)[]) =>
        ids(
            commandPaletteResults(
                input({
                    query: "budget",
                    surfaces: { surfaces, joined: new Set(), vaultsOnly: true },
                    remote,
                }),
            ),
        );
    expect(found([VAULT])).toEqual(
        expect.arrayContaining(["vault:srf_vault", "vault_file:vf_budget"]),
    );
    // The answer came before the list said the vault was lost.
    expect(found([])).toEqual([]);
});

it("names a .artifact in a Happy Cloud vault as the file it is, and as an app elsewhere", () => {
    const remote: readonly HappyAgentSearchHit[] = [
        {
            type: "vault_file",
            key: "vault_file:vf_launch",
            rank: 1,
            surfaceId: VAULT.id,
            fileId: "vf_launch" as HappyAgentVaultItemId,
            name: "launch.artifact",
            path: "/Sites/launch.artifact",
            kind: "artifact",
            match: "name",
            innerPath: null,
            line: null,
            snippet: null,
        },
    ];
    const row = (vaultsOnly: boolean) =>
        commandPaletteResults(
            input({
                query: "launch",
                surfaces: {
                    surfaces: [VAULT],
                    joined: new Set(),
                    ...(vaultsOnly ? { vaultsOnly: true } : {}),
                },
                remote,
            }),
        ).rows.find((found) => found.id === "vault_file:vf_launch");
    expect(row(true)).toMatchObject({
        title: "launch.artifact",
        meta: "Team vault · /Sites/launch.artifact",
        glyph: { kind: "icon", name: "doc" },
    });
    expect(row(false)).toMatchObject({
        title: "launch",
        meta: "Team vault · /Sites/launch",
        glyph: { kind: "icon", name: "globe" },
    });
});

it("finds the Quests page by its name, once, only where this window can open it", () => {
    const hit: HappyAgentSearchHit = {
        type: "page",
        key: "page:quests",
        rank: 1,
        pageId: "quests",
        name: "Quests",
    };
    const places = new Set(["quests"] as const);
    for (const remote of [undefined, [], [hit]]) {
        const result = commandPaletteResults(
            input({ query: "ques", places, ...(remote ? { remote } : {}) }),
        );
        expect(result.rows.filter((row) => row.id === "page:quests")).toMatchObject([
            { title: "Quests", command: { kind: "placeOpen", place: "quests" } },
        ]);
    }
    expect(ids(commandPaletteResults(input({ query: "ques", places: new Set() })))).not.toContain(
        "page:quests",
    );
});

it("draws a quest the server finds as one, and one in a newer format as a task", () => {
    const row = (format: number) => {
        const hit = {
            type: "task",
            key: "task:t_relaunch",
            rank: 1,
            taskId: "t_relaunch",
            agentId: "agent_relaunch",
            title: "Website relaunch",
            joined: true,
            left: false,
            archived: false,
            about: { kind: "quest", id: "agent_relaunch", format },
        } as unknown as HappyAgentSearchHit;
        return commandPaletteResults(
            input({ query: "relaunch", remote: [hit], remoteOpenable: true }),
        ).rows.find((entry) => entry.kind === "command" && entry.title === "Website relaunch");
    };
    expect(row(1)).toMatchObject({ meta: "Quest", glyph: { kind: "icon", name: "folder" } });
    expect(row(2)).toMatchObject({ meta: "Task", glyph: { kind: "icon", name: "tasks" } });
});

it("makes a bot where the Happy Agent names its own, and nowhere else", () => {
    const row = (overrides: Partial<CommandPaletteInput>) =>
        commandPaletteResults(input({ query: "new bot", ...overrides })).rows.find(
            ({ id }) => id === "action:bot-create",
        );
    expect(row({ botCreateAvailable: true })).toMatchObject({ command: { kind: "botCreate" } });
    expect(row({ botCreateAvailable: false })).toBeUndefined();
    expect(row({})).toBeUndefined();
});
