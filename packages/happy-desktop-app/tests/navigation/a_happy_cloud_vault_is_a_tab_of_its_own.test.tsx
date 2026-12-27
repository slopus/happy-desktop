import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { RouterProvider } from "@tanstack/react-router";
import { expect, it, onTestFinished, vi } from "vitest";
import {
    appearanceStoreCreate,
    experimentsStoreCreate,
    happyAgentGroupAccessRefused,
    happyAgentHostNoop,
    happyAgentSettingsStoreCreate,
    happyAgentSurfaceCatalogStoreNoop,
    happyAgentSurfaceSupportStoreNone,
    HAPPY_AGENT_GROUP_UNLISTED_REFUSAL,
    HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
    type HappyAgentFilesSnapshot,
    type HappyAgentSurface,
    type HappyAgentSurfaceCatalogSnapshot,
    type HappyAgentSurfaceId,
    type HappyAgentVaultSnapshot,
    UserError,
} from "happy-desktop-state";
import type { AppHappyAgentDirectoryStore } from "../../sources/AppHappyAgentView";
import {
    happyAgentMemoryHistoryCreate,
    happyAgentRouterCreate,
    happyAgentRouterHappyLinkOpen,
    happyAgentRouterSurfaceOpen,
    type HappyAgentRouterContext,
} from "../../sources/navigation/happyAgentRouter";

/*
 * On Happy Cloud, Files is the list of vaults and nothing else, and a vault is
 * a tab of its own. Every way to a vault leads to that tab, older addresses
 * included, and none of them joins anything. A computer's Happy Agent keeps
 * the list with the chosen vault beside it.
 */

const NOW = 1_764_000_000_000;

const vault = (id: string, name: string): HappyAgentSurface => ({
    id: id as HappyAgentSurfaceId,
    type: { kind: "vault" },
    name,
    image: null,
    members: [],
    creatorUserId: null,
    chatAgentId: null,
    version: "1",
    updatedAt: NOW,
});
const FILES = { ...vault("vlt_files", "Files of the team"), defaultVault: true as const };
const STUDIO = vault("vlt_studio", "Studio");

/** A store that never changes. */
const still = <T,>(value: T) => ({
    get: () => value,
    subscribe: () => () => undefined,
    [Symbol.dispose]: () => undefined,
});

/** A store whose every act does nothing. */
const inert = <T extends object>(known: T): T =>
    new Proxy(known, {
        get: (target, key) =>
            key in target ? (target as Record<PropertyKey, unknown>)[key] : () => undefined,
    });

const workspace = () =>
    inert({
        ...still({
            list: {
                bots: [],
                tasks: [],
                taskDirectory: [],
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
        }),
        deviceBridgeSupport: () => undefined,
        conversationsRetained: HAPPY_AGENT_RETAINED_CONVERSATIONS_NONE,
        agentTitles: () => ({ ...still(new Map()), request: () => undefined }),
        panel: inert(still({ open: false, tabs: [] })),
    });

async function windowOpen(address: string, happyCloud: boolean) {
    const surfaceJoin = vi.fn();
    const itemOpen = vi.fn();
    let listing: HappyAgentSurfaceCatalogSnapshot = {
        ...happyAgentSurfaceCatalogStoreNoop.get(),
        availability: "available",
        surfaces: [FILES, STUDIO],
        joined: happyCloud ? [FILES, STUDIO] : [],
        ...(happyCloud ? { vaultsOnly: true } : {}),
    };
    let failure: UserError | undefined;
    const readers = new Set<() => void>();
    const catalog = {
        ...happyAgentSurfaceCatalogStoreNoop,
        get: () => listing,
        subscribe: (reader: () => void) => {
            readers.add(reader);
            return () => void readers.delete(reader);
        },
        surfaceJoin,
    };
    /** The server lists these vaults now, and `lost` is what became of the reader's changes. */
    const vaultsList = (surfaces: readonly HappyAgentSurface[], lost?: UserError) =>
        act(() => {
            listing = { ...listing, surfaces, joined: surfaces };
            failure = lost;
            for (const reader of readers) reader();
        });
    const vaultOf = (surfaceId: HappyAgentSurfaceId) =>
        inert({
            ...still({
                ...(failure === undefined ? {} : { failure }),
                surfaceId,
                status: "ready",
                items: new Map(),
                children: new Map(),
                location: { kind: "folder", folderId: null },
                crumbs: [{ id: null, name: "Files" }],
                rows: [],
                trash: { status: "loading" },
                uploads: [],
                settings: { status: "loading" },
                folderRoles: false,
                people: new Map(),
                agents: new Map(),
            } as HappyAgentVaultSnapshot),
            itemOpen,
        });
    const session = {
        clock: still(NOW),
        connection: still({ connection: "connected", daemon: "ready", attempt: 0 }),
        host: happyAgentHostNoop,
        models: still({ type: "loading" }),
        workspace: workspace(),
        surfaces: {
            catalog: () => catalog,
            vault: vaultOf,
            files: () =>
                still({
                    availability: "available",
                    vaults: [FILES, STUDIO].map((surface) => ({
                        surface,
                        contents: { status: "loading" },
                        defaultVault: surface === FILES,
                    })),
                } satisfies HappyAgentFilesSnapshot),
            support: () => happyAgentSurfaceSupportStoreNone,
        },
    };
    const directory = {
        ...still({
            activeHappyAgentId: "one",
            happyAgents: [
                {
                    bots: [],
                    id: "one",
                    label: "One",
                    projects: [],
                    projectsStatus: "ready",
                    session,
                    status: "connected",
                    ...(happyCloud ? { happyCloud: true } : {}),
                },
            ],
        }),
        happyAgentActivate: () => undefined,
    } as unknown as AppHappyAgentDirectoryStore;
    const router = happyAgentRouterCreate(happyAgentMemoryHistoryCreate(address));
    onTestFinished(() => router.history.destroy());
    const context: HappyAgentRouterContext = {
        appearance: appearanceStoreCreate({ mode: "light" }),
        happyAgents: directory,
        settings: happyAgentSettingsStoreCreate(),
        experiments: experimentsStoreCreate(),
    };
    router.update({ context });
    await router.load();
    const { container } = render(<RouterProvider context={context} router={router} />);
    const at = (pathname: string) =>
        waitFor(() => expect(router.state.location.pathname).toBe(pathname));
    const heading = () =>
        [...container.querySelectorAll("h1")].map((element) => element.textContent);
    const listed = () =>
        [...container.querySelectorAll<HTMLElement>("[data-vault-id]")].map(
            (row) => row.dataset.vaultId,
        );
    return { router, context, container, at, heading, listed, vaultsList, surfaceJoin, itemOpen };
}

it("lists the vaults alone in Files and opens the chosen one in its own tab", async () => {
    const window = await windowOpen("/files/one", true);
    await waitFor(() => expect(window.listed()).toEqual(["vlt_files", "vlt_studio"]));
    // None is open beside the list, and the list marks none as chosen.
    expect(window.heading()).toEqual(["Files"]);
    expect(window.container.querySelector("[data-vault-id][aria-current]")).toBeNull();
    expect(window.container.textContent).toContain("Default");

    fireEvent.click(window.container.querySelector('[data-vault-id="vlt_studio"]')!);
    await window.at("/vaults/one/vlt_studio");
    await waitFor(() => expect(window.heading()).toEqual(["Studio"]));
    expect(window.listed()).toEqual([]);

    // Back comes out at the list.
    await act(() => window.router.history.back());
    await window.at("/files/one");
    await waitFor(() => expect(window.listed()).toEqual(["vlt_files", "vlt_studio"]));
});

it.each([
    ["/files/one/vlt_studio", "/vaults/one/vlt_studio"],
    ["/files/one/vlt_studio/itm_plan", "/vaults/one/vlt_studio/itm_plan"],
    ["/surfaces/one/vlt_studio", "/vaults/one/vlt_studio"],
])("takes the older address %s to the vault's tab", async (older, tab) => {
    const window = await windowOpen(older, true);
    await window.at(tab);
    await waitFor(() => expect(window.heading()).toEqual(["Studio"]));
    if (tab.endsWith("itm_plan")) expect(window.itemOpen).toHaveBeenCalledWith("itm_plan");
});

it.each([
    ["happy://vaults/vlt_studio", "/vaults/one/vlt_studio"],
    ["happy://surfaces/vlt_studio", "/vaults/one/vlt_studio"],
    ["happy://surfaces/vlt_studio/files/reports/plan.md", "/vaults/one/vlt_studio"],
])("opens the link %s on the vault's tab, joining nothing", async (link, tab) => {
    const window = await windowOpen("/files/one", true);
    await act(async () => {
        expect(happyAgentRouterHappyLinkOpen(window.router, link)).toEqual({ kind: "opened" });
    });
    await window.at(tab);
    expect(window.surfaceJoin).not.toHaveBeenCalled();
});

it("opens a vault from search on its tab without joining it", async () => {
    const window = await windowOpen("/files/one", true);
    act(() => happyAgentRouterSurfaceOpen(window.router, window.context, "one", "vlt_studio"));
    await window.at("/vaults/one/vlt_studio");
    expect(window.surfaceJoin).not.toHaveBeenCalled();
});

it("says a vault the reader cannot see is not available", async () => {
    const window = await windowOpen("/vaults/one/vlt_gone", true);
    await waitFor(() =>
        expect(window.container.textContent?.toLowerCase()).toContain("not available"),
    );
});

it("turns the tab of a vault the reader loses into not available, and back when it returns", async () => {
    const window = await windowOpen("/vaults/one/vlt_studio", true);
    await waitFor(() => expect(window.heading()).toEqual(["Studio"]));
    window.vaultsList([FILES], new UserError("Two changes were kept."));
    await waitFor(() => expect(window.heading()).toEqual([]));
    expect(window.container.textContent?.toLowerCase()).toContain("not available");
    expect(window.container.textContent).toContain("Two changes were kept.");
    expect(window.router.state.location.pathname).toBe("/vaults/one/vlt_studio");
    window.vaultsList([FILES, STUDIO]);
    await waitFor(() => expect(window.heading()).toEqual(["Studio"]));
});

it("keeps a computer's Files list with the chosen vault beside it", async () => {
    const window = await windowOpen("/files/one", false);
    await waitFor(() => expect(window.heading()).toEqual(["Files", "Files of the team"]));
    fireEvent.click(window.container.querySelector('[data-vault-id="vlt_studio"]')!);
    await window.at("/files/one/vlt_studio");
    await waitFor(() => expect(window.heading()).toEqual(["Files", "Studio"]));
    expect(window.listed()).toEqual(["vlt_files", "vlt_studio"]);
});
