import { expect, it } from "vitest";
import { taskLayoutRead } from "../happyAgentConnection/taskLayout.js";
import {
    happyAgentTaskLayoutChatBeside,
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
    const next = happyAgentTaskLayoutTabOpen(
        null,
        own,
        { kind: "file", agentId: own, path: "src/a.ts", view: "file" },
        "side",
    );
    expect(next?.kind).toBe("split");
    if (next?.kind !== "split") return;
    expect(next.main.tabs).toEqual([{ id: "chat", kind: "chat", agentId: own }]);
    expect(next.side.tabs).toMatchObject([{ kind: "file", path: "src/a.ts" }]);
    expect(next.side.active).toBe(next.side.tabs[0]!.id);
    expect(next.size).toEqual({ kind: "ratio", main: 1, side: 1 });
});

it("brings what is open already to the front instead of opening it twice", () => {
    const next = happyAgentTaskLayoutTabOpen(
        split,
        own,
        { kind: "artifact", artifactId: "art" as never, version: 3 },
        "main",
    );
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

it("moves a tab into main's strip at a slot, and the emptied side goes", () => {
    const next = happyAgentTaskLayoutTabMove(split, own, id("doc"), "main", 0);
    expect(next).toEqual({
        kind: "single",
        main: {
            tabs: [
                { id: "doc", kind: "artifact", artifactId: "art", version: null },
                { id: "chat", kind: "chat", agentId: own },
            ],
            active: "doc",
        },
    });
});

it("trades a side pane's lone document moved to main whole with the task's own chat", () => {
    expect(happyAgentTaskLayoutTabMove(split, own, id("doc"), "main")).toEqual({
        ...split,
        main: split.side,
        side: split.main,
    });
});

it("reads a stored overlay as a split, its floated chat the side pane's one tab", () => {
    const overlay = { kind: "overlay", main: split.side, agentId: subtask };
    const read = happyAgentTaskLayoutProject(taskLayoutRead(overlay));
    expect(read).toEqual({
        kind: "split",
        main: split.side,
        side: {
            tabs: [{ id: "dockedchat", kind: "chat", agentId: subtask }],
            active: "dockedchat",
        },
        size: null,
        sideCollapsed: false,
    });
    // The same stored layout always reads as the same split.
    expect(happyAgentTaskLayoutProject(taskLayoutRead(overlay))).toEqual(read);
});

it("moves the task's chat beside what main shows, and leaves a lone chat where it is", () => {
    const tabs: HappyAgentTaskLayout = {
        kind: "single",
        main: { tabs: [...split.main.tabs, ...split.side.tabs], active: id("doc") },
    };
    expect(happyAgentTaskLayoutChatBeside(tabs, own, own)).toEqual({
        ...split,
        main: split.side,
        side: split.main,
    });
    expect(happyAgentTaskLayoutChatBeside(null, own, own)).toBeNull();
});

it("refuses a 65th tab rather than dropping anybody's", () => {
    const full: HappyAgentTaskLayout = {
        kind: "single",
        main: {
            tabs: Array.from({ length: 64 }, (_, index) => ({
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
    const next = happyAgentTaskLayoutTabOpen(full, own, { kind: "files", agentId: own }, "main");
    expect(happyAgentTaskLayoutTabsOver(next)).toBe(true);
    expect(next?.main.tabs.filter((tab) => tab.kind === "file")).toEqual(full.main.tabs);
});

it("reads the server's layout, and refuses a malformed one without throwing", () => {
    const wire = JSON.parse(JSON.stringify(split)) as unknown;
    expect(happyAgentTaskLayoutProject(taskLayoutRead(wire))).toEqual(split);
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
