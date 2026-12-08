import { expect, it } from "vitest";
import { taskLayoutRead } from "../happyAgentConnection/taskLayout.js";
import {
    happyAgentTaskLayoutProject,
    happyAgentTaskLayoutTabClose,
    happyAgentTaskLayoutTabMove,
    happyAgentTaskLayoutTabOpen,
    happyAgentTaskLayoutTabsOver,
    type HappyAgentTaskLayout,
    type HappyAgentTaskLayoutTabId,
} from "./happyAgentTaskLayout.js";
import type { HappyAgentSessionId } from "./happyAgentTypes.js";

const own = "agent-own" as HappyAgentSessionId;
const subtask = "agent-sub" as HappyAgentSessionId;
const id = (value: string) => value as HappyAgentTaskLayoutTabId;

/** The task's own chat in main, a document beside it. */
const split: HappyAgentTaskLayout = {
    kind: "split",
    main: { tabs: [{ id: id("chat"), kind: "chat", agentId: own }], active: id("chat") },
    side: {
        tabs: [{ id: id("doc"), kind: "artifact", artifactId: "art" as never, version: null }],
        active: id("doc"),
    },
    size: null,
    sideCollapsed: false,
};

it("opens a file beside the plain chat as a split at half the room", () => {
    const next = happyAgentTaskLayoutTabOpen(null, own, {
        kind: "file",
        agentId: own,
        path: "src/a.ts",
        view: "file",
    });
    expect(next?.kind).toBe("split");
    if (next?.kind !== "split") return;
    expect(next.main.tabs).toEqual([{ id: "chat", kind: "chat", agentId: own }]);
    expect(next.side.tabs).toMatchObject([{ kind: "file", path: "src/a.ts" }]);
    expect(next.side.active).toBe(next.side.tabs[0]!.id);
    expect(next.size).toEqual({ kind: "ratio", main: 1, side: 1 });
});

it("brings what is open already to the front instead of opening it twice", () => {
    const next = happyAgentTaskLayoutTabOpen(split, own, {
        kind: "artifact",
        artifactId: "art" as never,
        version: 3,
    });
    expect(next?.kind).toBe("split");
    if (next?.kind !== "split") return;
    expect(next.main.tabs).toHaveLength(1);
    expect(next.side.tabs).toEqual([
        { id: "doc", kind: "artifact", artifactId: "art", version: 3 },
    ]);
});

it("collapses an emptied side pane, and the last tab closing leaves the plain chat", () => {
    expect(happyAgentTaskLayoutTabClose(split, own, id("doc"))).toBeNull();
    const two: HappyAgentTaskLayout = {
        ...split,
        side: {
            tabs: [...split.side.tabs, { id: id("files"), kind: "files", agentId: own }],
            active: id("doc"),
        },
    };
    const closed = happyAgentTaskLayoutTabClose(two, own, id("doc"));
    // The neighbour sliding into the closed tab's place comes to the front.
    expect(closed?.kind === "split" && closed.side).toEqual({
        tabs: [{ id: "files", kind: "files", agentId: own }],
        active: "files",
    });
});

it("moves a side tab to a slot among the side's tabs", () => {
    const two: HappyAgentTaskLayout = {
        ...split,
        side: {
            tabs: [...split.side.tabs, { id: id("files"), kind: "files", agentId: own }],
            active: id("doc"),
        },
    };
    expect(happyAgentTaskLayoutTabMove(two, own, id("files"), 0)).toEqual({
        ...split,
        side: { tabs: [two.side.tabs[1], two.side.tabs[0]], active: "files" },
    });
});

it("reads a stored overlay as a split, its floated chat a tab of the side pane", () => {
    const overlay = { kind: "overlay", main: split.side, agentId: subtask };
    const read = happyAgentTaskLayoutProject(taskLayoutRead(overlay), own);
    expect(read).toEqual({
        kind: "split",
        main: split.main,
        side: {
            tabs: [...split.side.tabs, { id: "dockedchat", kind: "chat", agentId: subtask }],
            active: "doc",
        },
        size: null,
        sideCollapsed: false,
    });
    // The same stored layout always reads as the same split.
    expect(happyAgentTaskLayoutProject(taskLayoutRead(overlay), own)).toEqual(read);
});

it("reads a main holding more than the own chat as the chat, the rest beside it", () => {
    const tabs = {
        kind: "split",
        main: { tabs: [...split.side.tabs, ...split.main.tabs], active: "doc" },
        side: { tabs: [{ id: "files", kind: "files", agentId: own }], active: "files" },
        size: { kind: "ratio", main: 3, side: 1 },
        sideCollapsed: true,
    };
    expect(happyAgentTaskLayoutProject(taskLayoutRead(tabs), own)).toEqual({
        ...split,
        side: { tabs: [...split.side.tabs, tabs.side.tabs[0]], active: "doc" },
        size: tabs.size,
    });
    // A main without the own chat gains it, and the plain chat stays the plain chat.
    expect(
        happyAgentTaskLayoutProject(taskLayoutRead({ kind: "single", main: split.side }), own),
    ).toEqual(split);
    expect(happyAgentTaskLayoutProject(null, own)).toBeNull();
});

it("refuses a 65th tab rather than dropping anybody's", () => {
    const full: HappyAgentTaskLayout = {
        ...split,
        side: {
            // With the own chat in main, the server's 64.
            tabs: Array.from({ length: 63 }, (_, index) => ({
                id: id(`f${String(index)}`),
                kind: "file" as const,
                agentId: own,
                path: `f${String(index)}.ts`,
                view: "file" as const,
            })),
            active: id("f0"),
        },
    };
    expect(happyAgentTaskLayoutTabsOver(full)).toBe(false);
    const next = happyAgentTaskLayoutTabOpen(full, own, { kind: "files", agentId: own });
    expect(happyAgentTaskLayoutTabsOver(next)).toBe(true);
    expect(next?.kind === "split" && next.side.tabs.filter((tab) => tab.kind === "file")).toEqual(
        full.side.tabs,
    );
});

it("reads the server's layout, and refuses a malformed one without throwing", () => {
    const wire = JSON.parse(JSON.stringify(split)) as unknown;
    expect(happyAgentTaskLayoutProject(taskLayoutRead(wire), own)).toEqual(split);
    expect(taskLayoutRead(null)).toBeNull();
    for (const malformed of [
        undefined,
        "split",
        [],
        { kind: "split", main: split.main },
        { kind: "single", main: { tabs: [], active: "x" } },
        { kind: "single", main: { tabs: [{ id: "a", kind: "chat" }], active: "a" } },
        { kind: "single", main: { tabs: [{ id: "a", kind: "files", agentId: own }], active: "b" } },
        { ...split, size: { kind: "ratio", main: 0, side: 1 } },
        { ...split, sideCollapsed: "no" },
        { kind: "grid", main: split.main },
    ])
        expect(taskLayoutRead(malformed)).toBeUndefined();
});
