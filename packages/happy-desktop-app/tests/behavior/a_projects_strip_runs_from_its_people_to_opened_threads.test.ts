import type {
    HappyAgentSessionListSnapshot,
    HappyAgentTask,
    HappyMessagingPerson,
} from "happy-desktop-state";
import { expect, it } from "vitest";
import {
    messageReferenceAgentIsChat,
    messageReferenceEntities,
} from "../../sources/messageReferences";
import { teamProjectTabs, type TeamProjectView } from "../../sources/teamProjects";

/*
 * A project's strip in groups: the reader's own agent, the other people's, and
 * then the conversations the reader opened, whose tabs alone close.
 */

const conversation = (id: string, title: string, activity = "idle", unread = false) => ({
    id,
    title,
    activity,
    unread,
});
const thread = (id: string, title: string, ...state: [string?, boolean?]) => ({
    conversation: conversation(id, title, ...state),
    subtasks: [],
});

const view = (change: Partial<TeamProjectView> = {}): TeamProjectView => ({
    task: {
        name: "Launch",
        conversation: conversation("coordinator", "Launch"),
        subtasks: [
            {
                member: true,
                actsForUserId: "ann",
                conversation: conversation("anns", "Ann"),
                subtasks: [
                    {
                        ...thread("pricing", "Pricing page", "running"),
                        subtasks: [thread("copy", "Pricing copy", "idle", true)],
                    },
                ],
            },
            {
                member: true,
                actsForUserId: "bob",
                conversation: conversation("bobs", "Bob"),
                subtasks: [],
            },
        ],
        membership: { orderKey: "a1" },
    } as unknown as HappyAgentTask,
    project: {
        members: [
            { userId: "bob", agentId: "bobs", joinedAt: 1, hasMessages: true },
            { userId: "ann", agentId: "anns", joinedAt: 2, hasMessages: true },
        ],
        me: { agentId: "anns" },
    } as unknown as TeamProjectView["project"] & object,
    people: new Map([
        ["ann", { name: "Ann" }],
        ["bob", { name: "Bob" }],
    ]) as unknown as ReadonlyMap<string, HappyMessagingPerson>,
    viewerId: "ann",
    threadTabs: ["copy", "pricing", "coordinator"],
    ...change,
});

it("puts people first, then what was opened, in the order it was", () => {
    const tabs = teamProjectTabs(view(), false);
    expect(tabs.map(({ label, closable }) => [label, closable !== false])).toEqual([
        ["Ann (you)", false],
        ["Bob", false],
        ["Pricing copy", true],
        ["Pricing page", true],
        ["Coordinator", true],
    ]);
    expect(tabs.map(({ busy, unread }) => [busy, unread])).toEqual([
        [false, false],
        [false, false],
        [false, true],
        [true, false],
        [false, false],
    ]);
});

it("keeps the tab of a thread that left the project while it is on screen", () => {
    const opened = { threadTabs: ["archived"] };
    const last = (change: Partial<TeamProjectView>) =>
        teamProjectTabs(view({ ...opened, ...change }), false).at(-1);
    expect(last({})?.label).toBe("Bob");
    expect(last({ open: { id: "archived", title: "Old work" } })).toMatchObject({
        id: "archived",
        label: "Old work",
        busy: false,
    });
});

it("opens a link to a project's people and threads for good, which no other agent's is", () => {
    const subtask = (id: string, member = false) => ({
        ...thread(id, id),
        workspaceId: "ws",
        ...(member ? { member } : {}),
    });
    const task = (id: string, kind?: string) => ({
        name: id,
        workspaceId: `ws_${id}`,
        conversation: conversation(id, id),
        ...(kind === undefined ? {} : { about: { kind, id, format: 1 } }),
        subtasks: [subtask(`${id}-person`, kind === "project"), subtask(`${id}-thread`)],
    });
    const list = {
        projects: { type: "ready", value: [] },
        bots: [],
        tasks: [task("launch", "project"), task("plain")],
        taskDirectory: [],
        tasksArchived: [],
        archivedSessions: [],
    } as unknown as HappyAgentSessionListSnapshot;
    const peeks = (id: string, shown: readonly string[]) =>
        messageReferenceAgentIsChat(id, messageReferenceEntities(list), new Map(), {
            shown,
            loading: false,
            plain: new Set(),
        } as Parameters<typeof messageReferenceAgentIsChat>[3]);
    expect(peeks("launch-person", ["project"])).toBe(false);
    expect(peeks("launch-thread", ["project"])).toBe(false);
    expect(peeks("plain-thread", ["project"])).toBe(true);
    expect(peeks("plain", ["project"])).toBe(true);
    // With projects off it is a task's subtask, as any other.
    expect(peeks("launch-thread", [])).toBe(true);
});
