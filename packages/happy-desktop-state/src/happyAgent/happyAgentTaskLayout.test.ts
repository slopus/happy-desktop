import { expect, it } from "vitest";
import { taskLayoutRead } from "../happyAgentConnection/taskLayout.js";
import {
    happyAgentTaskLayoutChatFloat,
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

it("floats the task's own chat over a side pane's lone document moved to main whole", () => {
    expect(happyAgentTaskLayoutTabMove(split, own, id("doc"), "main")).toEqual({
        kind: "overlay",
        main: {
            tabs: [{ id: "doc", kind: "artifact", artifactId: "art", version: null }],
            active: "doc",
        },
        agentId: own,
    });
});

it("keeps no tab of the floated chat in main, and refuses to float the only thing shown", () => {
    const withSub: HappyAgentTaskLayout = {
        ...split,
        main: {
            tabs: [...split.main.tabs, { id: id("sub"), kind: "chat", agentId: subtask }],
            active: id("sub"),
        },
    };
    const floated = happyAgentTaskLayoutChatFloat(withSub, own, subtask);
    expect(floated?.kind).toBe("overlay");
    if (floated?.kind !== "overlay") return;
    expect(floated.agentId).toBe(subtask);
    expect(floated.main.tabs.map((tab) => tab.id)).toEqual(["chat", "doc"]);
    expect(floated.main.active).toBe("doc");
    expect(happyAgentTaskLayoutChatFloat(null, own, own)).toBeNull();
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
