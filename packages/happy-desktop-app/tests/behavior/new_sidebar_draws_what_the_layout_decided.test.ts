import { expect, it } from "vitest";
import {
    happyAgentSidebarFolderTintStoreCreate,
    type HappyAgentSidebarFolder,
    type HappyAgentSidebarItemKey,
    type HappyAgentSidebarLayoutSnapshot,
    type HappyAgentSidebarSpace,
} from "happy-desktop-state";
import type { SidebarItem } from "happy-desktop-ui";
import {
    SIDEBAR_LAYOUT_RECENTS_SECTION,
    sidebarLayoutAfterOf,
    sidebarLayoutFolderMenuItems,
    sidebarLayoutFolderMenuSelect,
    sidebarLayoutMenuItems,
    sidebarLayoutView,
    type SidebarLayoutEntries,
} from "../../sources/sidebarLayoutSections";

/* The new sidebar draws the layout the server keeps: a thread or draft it has
 * not placed yet stands on top of the recents, where it is about to be put;
 * an entry taken out stays out; every entry wears the ✕ that takes it out of
 * the sidebar and nothing more; an empty widget draws nothing; and a drop is
 * stated against rows the server has placed. */

const space = (patch: Partial<HappyAgentSidebarSpace>): HappyAgentSidebarLayoutSnapshot => {
    const shown: HappyAgentSidebarSpace = {
        id: "home",
        name: "Home",
        widgets: [
            { id: "w1", kind: "list", items: ["nav:activity", "task:t1"] },
            { id: "w2", kind: "list", items: [] },
            { id: "w3", kind: "icons", items: ["bot:b1"] },
        ],
        recents: ["task:t2", "channel:c1", "task:t3"],
        splits: [],
        hidden: [],
        ...patch,
    };
    return {
        status: "ready",
        spaces: [shown],
        space: shown,
        shared: new Map(),
        splitsOffered: true,
        folders: new Map(),
        links: new Map(),
        foldersOffered: false,
        folderSharesOffered: false,
        folderAvatarsOffered: false,
    };
};

const row = (id: string, extra: Partial<SidebarItem> = {}): SidebarItem => ({
    id,
    kind: "project",
    label: id,
    ...extra,
});

const entries = (listed: readonly HappyAgentSidebarItemKey[]): SidebarLayoutEntries => ({
    blocks: new Map<HappyAgentSidebarItemKey, readonly SidebarItem[]>([
        ["nav:activity", [row("activity")]],
        ["bot:b1", [row("b1", { status: "working" })]],
        [
            "task:t1",
            [
                row("t1", {
                    action: { icon: "close", label: "Leave t1", reveal: "hover" },
                    reorderable: false,
                }),
                row("t1-sub", { depth: 1 }),
            ],
        ],
        ["task:t2", [row("t2")]],
        ["task:t3", [row("t3")]],
        ["channel:c1", [row("c1")]],
        ["task:draft", [row("draft", { meta: "Draft" })]],
        ["task:new", [row("new")]],
    ]),
    listed,
});

const ids = (items: readonly SidebarItem[]) => items.map((item) => item.id);

it("draws only what the server placed, leaving a thread or draft it has not placed out", () => {
    const view = sidebarLayoutView(
        space({}),
        entries(["bot:b1", "task:t1", "task:t2", "task:t3", "task:new", "task:draft"]),
    );
    const recents = view.sections.find((section) => section.id === SIDEBAR_LAYOUT_RECENTS_SECTION)!;
    expect(ids(recents.items)).toEqual(["t2", "c1", "t3"]);
});

it("keeps an entry taken out of the sidebar out, though the server lists it", () => {
    const view = sidebarLayoutView(
        space({ recents: ["task:t2", "task:t3"], hidden: ["channel:c1", "task:draft"] }),
        entries(["task:t2", "task:t3", "task:draft", "channel:c1"]),
    );
    const recents = view.sections.find((section) => section.id === SIDEBAR_LAYOUT_RECENTS_SECTION)!;
    expect(ids(recents.items)).toEqual(["t2", "t3"]);
});

it("gives every entry the ✕ that only takes it out of the sidebar", () => {
    const view = sidebarLayoutView(space({}), entries([]));
    const tops = view.sections.flatMap((section) =>
        section.items.filter((item) => (item.depth ?? 0) === 0),
    );
    expect(tops.length).toBeGreaterThan(0);
    for (const item of tops) {
        expect(item.action).toEqual({
            icon: "close",
            label: "Remove from sidebar",
            reveal: "hover",
        });
        expect(item.reorderable).toBeUndefined();
    }
    // A tile keeps its agent's working state, which it shimmers with.
    const tiles = view.sections.find((section) => section.layout === "icons")!;
    expect(tiles.items[0]!.status).toBe("working");
    // Nested rows keep their own.
    const nested = view.sections.flatMap((section) =>
        section.items.filter((item) => (item.depth ?? 0) > 0),
    );
    expect(nested.map((item) => item.action)).toEqual([undefined]);
    // Every entry, the server's own included, can be removed from its menu too.
    expect(
        sidebarLayoutMenuItems(space({}), entries(["task:t2"]), "task:t2").map((item) =>
            item.kind === "item" ? item.label : "-",
        ),
    ).toContain("Remove from sidebar");
});

it("draws an empty widget as nothing at all, still a place to drop", () => {
    const view = sidebarLayoutView(space({}), entries([]));
    const empty = view.sections.find((section) => section.id === "layout:widget:w2")!;
    expect(empty).toMatchObject({ items: [], acceptsDrops: true });
    expect(empty.empty).toBeUndefined();
    expect(empty.label).toBeUndefined();
    const tiles = view.sections.find((section) => section.id === "layout:widget:w3")!;
    expect(tiles.empty).toBeUndefined();
});

it("states a drop against rows the server has placed", () => {
    const layout = space({});
    const view = sidebarLayoutView(layout, entries(["task:new", "task:t2"]));
    const after = (moved: HappyAgentSidebarItemKey, afterId: string | null) =>
        sidebarLayoutAfterOf(layout, view, SIDEBAR_LAYOUT_RECENTS_SECTION, moved, afterId);
    // After a row the server holds: that row.
    expect(after("task:t3", "c1")).toBe("channel:c1");
    // After a thread it has not placed yet, on top: first.
    expect(after("task:t3", "new")).toBeNull();
    // First is first.
    expect(after("task:t3", null)).toBeNull();
    // A pinned row's nested rows belong to it.
    expect(sidebarLayoutAfterOf(layout, view, "layout:widget:w1", "task:draft", "t1-sub")).toBe(
        "task:t1",
    );
});

/** The layout with one folder on top of the recents, holding two tasks. */
const foldered = (avatar: HappyAgentSidebarFolder["avatar"]): HappyAgentSidebarLayoutSnapshot => ({
    ...space({ recents: ["folder:f1", "channel:c1"] }),
    foldersOffered: true,
    folderAvatarsOffered: true,
    folders: new Map([
        [
            "f1",
            {
                id: "f1",
                name: "Cluster",
                avatar,
                items: ["task:t2", "task:t3"],
                createdBy: "u1",
                revision: 1,
                shared: false,
            },
        ],
    ]),
});

const folderRow = (view: ReturnType<typeof sidebarLayoutView>): SidebarItem =>
    view.sections.flatMap((section) => section.items).find((item) => item.kind === "folder")!;

it("draws a folder's own icon, and none for a folder given none", () => {
    const bare = folderRow(sidebarLayoutView(foldered(null), entries([])));
    expect(bare).toMatchObject({ label: "Cluster", iconless: true });
    expect(bare.icon).toBeUndefined();
    expect(bare.imageUrl).toBeUndefined();

    const worn = folderRow(
        sidebarLayoutView(foldered({ url: "/folder.png", thumbhash: "" }), entries([])),
    );
    expect(worn.imageUrl).toBe("/folder.png");
    expect(worn.iconless).toBeUndefined();
});

it("tints a folder's card from its menu, and takes it back to neutral", () => {
    const layout = foldered(null);
    const tintStore = happyAgentSidebarFolderTintStoreCreate();
    const calls: string[] = [];
    const store = {
        folderCreate: () => calls.push("create"),
        folderItemMove: () => calls.push("move"),
        folderItemRemove: () => calls.push("remove"),
        folderDelete: () => calls.push("delete"),
    };
    const menu = () =>
        sidebarLayoutFolderMenuItems(layout, "folder:f1", false, tintStore.get().tints).flatMap(
            (item) => (item.kind === "item" && item.swatch ? [item] : []),
        );
    const drawn = () =>
        folderRow(sidebarLayoutView(layout, entries([]), tintStore.get().tints)).cardTint;
    const choose = (label: string) =>
        sidebarLayoutFolderMenuSelect(
            store,
            tintStore,
            layout,
            "folder:f1",
            menu().find((item) => item.label === label)!.id,
        );
    const checked = () => menu().flatMap((item) => (item.checked ? [item.label] : []));

    expect(menu().map((item) => item.label)).toEqual([
        "Neutral",
        "Blue",
        "Teal",
        "Green",
        "Orange",
        "Red",
        "Purple",
    ]);
    expect(checked()).toEqual(["Neutral"]);
    expect(drawn()).toBeUndefined();
    expect(choose("Teal")).toBe(true);
    expect(checked()).toEqual(["Teal"]);
    expect(drawn()).toBe("teal");
    expect(choose("Neutral")).toBe(true);
    expect(checked()).toEqual(["Neutral"]);
    expect(drawn()).toBeUndefined();
    expect(calls).toEqual([]);
});

it("offers no tint where the window keeps none, nor on a row that is no folder", () => {
    const layout = foldered(null);
    const swatches = (items: ReturnType<typeof sidebarLayoutFolderMenuItems>) =>
        items.filter((item) => item.kind === "item" && item.swatch !== undefined);
    expect(swatches(sidebarLayoutFolderMenuItems(layout, "folder:f1"))).toEqual([]);
    expect(swatches(sidebarLayoutFolderMenuItems(layout, "task:t2", false, new Map()))).toEqual([]);
});
