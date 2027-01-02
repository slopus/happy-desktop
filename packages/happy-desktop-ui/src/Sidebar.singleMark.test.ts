import { expect, it } from "vitest";
import { sidebarItemMarked, type SidebarItem } from "./Sidebar";

/* A project's row is one row for many agents, and shows one mark at a time. */

const row = (marks: Partial<SidebarItem>): SidebarItem => ({
    id: "launch",
    kind: "project",
    label: "Launch",
    singleMark: true,
    ...marks,
});
/** What the row draws of its marks. */
const shown = (marks: Partial<SidebarItem>): string[] => {
    const { item, dot } = sidebarItemMarked(row(marks));
    return [
        ...(item.status === undefined ? [] : [item.status]),
        ...(item.attention === undefined ? [] : ["form"]),
        ...(item.badge === undefined ? [] : [`@${item.badge}`]),
        ...(dot && item.unread === true && item.badge === undefined ? ["dot"] : []),
    ];
};

it("shows a question, else a mention, else work, else what is new", () => {
    const all = { badge: 2, badgeMention: true, unread: true, unreadMentioned: true } as const;
    expect(shown({ ...all, status: "awaitingInput" })).toEqual(["awaitingInput"]);
    expect(shown({ ...all, status: "working" })).toEqual(["@2"]);
    expect(shown({ status: "working", unread: true, unreadMentioned: true })).toEqual(["dot"]);
    expect(shown({ status: "working", unread: true })).toEqual(["working"]);
    expect(shown({ status: "waiting", unread: true })).toEqual(["waiting"]);
    expect(shown({ unread: true })).toEqual(["dot"]);
    expect(shown({})).toEqual([]);
    const attention = { label: "Approve", count: 1 };
    expect(shown({ ...all, status: "working", attention })).toEqual(["form"]);
});

it("keeps the heavier name of an unread row whichever mark it shows", () => {
    expect(sidebarItemMarked(row({ status: "working", unread: true })).item.unread).toBe(true);
});

it("leaves every other row as it is", () => {
    const item = row({ badge: 2, status: "working", unread: true, singleMark: false });
    expect(sidebarItemMarked(item)).toEqual({ item, dot: true });
    expect(sidebarItemMarked(item).item).toBe(item);
});
