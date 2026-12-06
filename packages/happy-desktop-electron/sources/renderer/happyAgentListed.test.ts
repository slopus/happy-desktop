import { expect, it } from "vitest";
import {
    happyAgentAttentionStoreNoop,
    projectsVisibilityStoreNoop,
    type ConversationSummary,
    type HappyAgentArchivedAgentsSnapshot,
    type HappyAgentBot,
    type HappyAgentBotSubtask,
    type HappyAgentProjectGroup,
    type HappyAgentSessionId,
    type HappyAgentTask,
} from "happy-desktop-state";
import { happyAgentEntryUnreadCount } from "./dockUnread";
import type { HappyAgentDirectoryEntry } from "./happyAgentDirectoryStore";
import { happyAgentListedConversations } from "./happyAgentListed";

/* A conversation the reader put away is out of the window's list, and so out
 * of everything that speaks for it — the rail's spinner and dot, the Dock's
 * count, the completion chime — with whatever is nested under it, exactly as a
 * hidden bot is. What the sidebar keeps in place is never taken out. */

const conversation = (id: string, unread = false): ConversationSummary => ({
    id,
    title: id,
    updatedAt: 1,
    activity: "running",
    participants: [],
    ...(unread ? { unread: true } : {}),
});
const subtask = (id: string, subtasks: readonly HappyAgentBotSubtask[] = []) =>
    ({
        workspaceId: `ws_${id}`,
        path: "",
        conversation: conversation(id, true),
        subtasks,
    }) as HappyAgentBotSubtask;

const ENTRY = {
    id: "local",
    bots: [
        {
            id: "bot_writer",
            workspaceId: "ws_writer",
            conversation: conversation("kwriter", true),
            subtasks: [subtask("kdraft")],
        },
        // Chief of Staff stays put whatever a key says; its subtasks can go.
        {
            id: "bot_chief",
            systemKey: "chief_of_staff",
            workspaceId: "ws_chief",
            conversation: conversation("kchief", true),
            subtasks: [subtask("kchieftask")],
        },
    ] as unknown as HappyAgentBot[],
    tasks: [
        {
            id: "tsk_launch",
            workspaceId: "ws_launch",
            conversation: conversation("klaunch", true),
            subtasks: [subtask("kchecklist", [subtask("knotes")])],
        },
    ] as unknown as HappyAgentTask[],
    projects: [
        {
            id: "prj",
            conversations: [conversation("kroot", true)],
            worktrees: [{ id: "wt_fix", conversations: [conversation("kfix", true)] }],
        },
    ] as unknown as HappyAgentProjectGroup[],
} as unknown as HappyAgentDirectoryEntry;

const putAway = (
    agentIds: readonly string[],
    connectionId = "local",
): HappyAgentArchivedAgentsSnapshot => ({
    connections: new Map([
        [
            connectionId,
            {
                agents: new Set(agentIds as readonly HappyAgentSessionId[]),
                ready: true,
                saving: false,
            },
        ],
    ]),
});

const listed = (archived: HappyAgentArchivedAgentsSnapshot) =>
    happyAgentListedConversations(
        ENTRY,
        projectsVisibilityStoreNoop.get(),
        happyAgentAttentionStoreNoop.get(),
        archived,
    ).map((entry) => entry.id);

it("leaves out what was put away, with everything nested under it, and nothing the sidebar keeps", () => {
    const everything = [
        "kwriter",
        "kchief",
        "klaunch",
        "kdraft",
        "kchieftask",
        "kchecklist",
        "knotes",
        "kroot",
        "kfix",
    ];
    expect(listed(putAway([]))).toEqual(everything);
    expect(listed(putAway(["klaunch", "kdraft", "kfix", "kchief", "kchieftask"]))).toEqual([
        "kwriter",
        "kchief",
        "kroot",
    ]);
    // A subtask alone takes only itself and what is under it.
    expect(listed(putAway(["kchecklist"]))).toEqual(
        everything.filter((id) => id !== "kchecklist" && id !== "knotes"),
    );
    // Another connection's choices are not this one's.
    expect(listed(putAway(["klaunch"], "remote"))).toEqual(everything);
});

it("counts nothing put away as unread on the rail or in the Dock", () => {
    const unread = (archived: HappyAgentArchivedAgentsSnapshot, subtaskUnreadShown: boolean) =>
        happyAgentEntryUnreadCount(
            ENTRY,
            projectsVisibilityStoreNoop.get(),
            happyAgentAttentionStoreNoop.get(),
            archived,
            subtaskUnreadShown,
        );
    expect(unread(putAway([]), true)).toBe(9);
    expect(unread(putAway(["klaunch", "kfix"]), true)).toBe(5);
    expect(unread(putAway([]), false)).toBe(5);
    expect(unread(putAway(["klaunch", "kfix"]), false)).toBe(3);
});
