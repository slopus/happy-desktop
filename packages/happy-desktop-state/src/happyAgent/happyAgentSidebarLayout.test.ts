import { expect, it } from "vitest";
import {
    happyAgentSidebarLayoutRead,
    happyAgentSidebarOpApply,
    type HappyAgentSidebarLayout,
} from "./happyAgentSidebarLayout.js";

/*
 * An entry taken out of the sidebar stays out, the server's own recents
 * included, until it is opened or moved back; a draft moves like any other
 * entry; and what the server says is hidden is read per space.
 */

const layout: HappyAgentSidebarLayout = {
    revision: 3,
    shared: new Map(),
    folders: new Map(),
    links: new Map(),
    spaces: [
        {
            id: "home",
            name: "Home",
            widgets: [{ id: "w1", kind: "list", items: ["nav:activity", "task:pinned"] }],
            recents: ["task:a", "channel:c", "task:b"],
            splits: [],
            hidden: [],
        },
        {
            id: "work",
            name: "Work",
            widgets: [],
            recents: ["channel:c"],
            splits: [],
            hidden: [],
        },
    ],
};

it("hides a removed entry in its space alone, pinned or in the recents", () => {
    const removed = happyAgentSidebarOpApply(layout, {
        kind: "itemRemove",
        spaceId: "home",
        item: "channel:c",
    });
    expect(removed.spaces[0]!.recents).toEqual(["task:a", "task:b"]);
    expect(removed.spaces[0]!.hidden).toEqual(["channel:c"]);
    expect(removed.spaces[1]).toBe(layout.spaces[1]);
    const unpinned = happyAgentSidebarOpApply(removed, {
        kind: "itemRemove",
        spaceId: "home",
        item: "task:pinned",
    });
    expect(unpinned.spaces[0]!.widgets[0]!.items).toEqual(["nav:activity"]);
    expect(unpinned.spaces[0]!.hidden).toEqual(["channel:c", "task:pinned"]);
    // Removing it again changes nothing.
    expect(
        happyAgentSidebarOpApply(unpinned, {
            kind: "itemRemove",
            spaceId: "home",
            item: "task:pinned",
        }),
    ).toBe(unpinned);
});

it("hides an entry the server lists on its own though it stood nowhere yet", () => {
    const removed = happyAgentSidebarOpApply(layout, {
        kind: "itemRemove",
        spaceId: "home",
        item: "task:fresh",
    });
    expect(removed.spaces[0]!.hidden).toEqual(["task:fresh"]);
});

it("brings a hidden entry back on top when it is opened, or where it is dropped", () => {
    const removed = happyAgentSidebarOpApply(layout, {
        kind: "itemRemove",
        spaceId: "home",
        item: "task:b",
    });
    const opened = happyAgentSidebarOpApply(removed, {
        kind: "itemOpen",
        spaceId: "home",
        item: "task:b",
    });
    expect(opened.spaces[0]!.recents).toEqual(["task:b", "task:a", "channel:c"]);
    expect(opened.spaces[0]!.hidden).toEqual([]);
    const moved = happyAgentSidebarOpApply(removed, {
        kind: "itemMove",
        spaceId: "home",
        item: "task:b",
        widgetId: "w1",
        afterItem: "nav:activity",
    });
    expect(moved.spaces[0]!.widgets[0]!.items).toEqual(["nav:activity", "task:b", "task:pinned"]);
    expect(moved.spaces[0]!.hidden).toEqual([]);
    const defaulted = happyAgentSidebarOpApply(removed, {
        kind: "itemMove",
        spaceId: "home",
        item: "task:b",
        widgetId: null,
    });
    expect(defaulted.spaces[0]!.recents).toEqual(["task:b", "task:a", "channel:c"]);
});

it("moves a draft the server has not placed, anywhere, and keeps the place it is given", () => {
    const pinned = happyAgentSidebarOpApply(layout, {
        kind: "itemMove",
        spaceId: "home",
        item: "task:draft",
        widgetId: "w1",
        afterItem: null,
    });
    expect(pinned.spaces[0]!.widgets[0]!.items).toEqual([
        "task:draft",
        "nav:activity",
        "task:pinned",
    ]);
    const recents = happyAgentSidebarOpApply(pinned, {
        kind: "itemMove",
        spaceId: "home",
        item: "task:draft",
        widgetId: null,
        afterItem: "channel:c",
    });
    expect(recents.spaces[0]!.recents).toEqual(["task:a", "channel:c", "task:draft", "task:b"]);
    expect(recents.spaces[0]!.widgets[0]!.items).toEqual(["nav:activity", "task:pinned"]);
});

it("reads what the server says is hidden, per space", () => {
    const read = happyAgentSidebarLayoutRead("https://team.example", {
        revision: 9,
        spaces: [
            { id: "home", name: "Home", orderKey: "a", widgets: [] },
            { id: "work", name: "Work", orderKey: "b", widgets: [] },
        ],
        entries: [{ spaceId: "home", item: "task:a", widgetId: null, orderKey: "a" }],
        hidden: [
            { spaceId: "home", item: "channel:c" },
            { spaceId: "work", item: "task:a" },
            { spaceId: "home", item: "not an item" },
        ],
    });
    expect(read?.spaces.map((space) => [space.id, space.recents, space.hidden])).toEqual([
        ["home", ["task:a"], ["channel:c"]],
        ["work", [], ["task:a"]],
    ]);
    // A server that says nothing about hidden entries hides nothing.
    const older = happyAgentSidebarLayoutRead("https://team.example", {
        revision: 1,
        spaces: [{ id: "home", name: "Home", orderKey: "a", widgets: [] }],
        entries: [],
    });
    expect(older?.spaces[0]!.hidden).toEqual([]);
});
