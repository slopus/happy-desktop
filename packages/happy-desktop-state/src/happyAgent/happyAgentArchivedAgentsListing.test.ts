import { expect, it } from "vitest";
import type { ConversationSummary } from "../conversation/conversationSummary.js";
import {
    happyAgentArchivableConversations,
    happyAgentProjectArchived,
    happyAgentSessionsArchived,
    happyAgentSubtasksUnarchived,
} from "./happyAgentArchivedAgentsListing.js";
import type {
    HappyAgentProjectGroup,
    HappyAgentWorktreeGroup,
} from "./happyAgentProjectGroupProject.js";
import type { HappyAgentSidebarProject } from "./happyAgentSidebarTree.js";
import type {
    HappyAgentBot,
    HappyAgentBotSubtask,
    HappyAgentTask,
    HappyAgentWorktreeId,
} from "./happyAgentTypes.js";

const conversation = (id: string): ConversationSummary => ({
    id,
    title: id,
    updatedAt: 1,
    activity: "idle",
    participants: [],
});
const subtask = (
    id: string,
    subtasks: readonly HappyAgentBotSubtask[] = [],
    workspaceId = `ws_${id}`,
): HappyAgentBotSubtask => ({
    workspaceId: workspaceId as HappyAgentWorktreeId,
    path: `/work/${id}`,
    conversation: conversation(id),
    subtasks,
});
const bot = (
    agentId: string,
    fields: Partial<HappyAgentBot> = {},
    subtasks: readonly HappyAgentBotSubtask[] = [],
): HappyAgentBot =>
    ({
        id: `bot_${agentId}`,
        workspaceId: `ws_${agentId}`,
        conversation: conversation(agentId),
        subtasks,
        name: agentId,
        username: agentId,
        orderKey: agentId,
        path: "",
        displayPath: "",
        ...fields,
    }) as HappyAgentBot;
const task = (agentId: string, subtasks: readonly HappyAgentBotSubtask[] = []): HappyAgentTask =>
    ({
        id: `tsk_${agentId}`,
        workspaceId: `ws_${agentId}`,
        name: agentId,
        conversation: conversation(agentId),
        subtasks,
        owner: null,
        path: "",
        displayPath: "",
        createdAt: 1,
        archived: false,
        canArchive: true,
    }) as HappyAgentTask;
const worktree = (id: string, sessions: readonly string[]): HappyAgentWorktreeGroup =>
    ({
        id,
        name: id,
        conversations: sessions.map(conversation),
    }) as unknown as HappyAgentWorktreeGroup;
const project = (
    id: string,
    sessions: readonly string[],
    worktrees: readonly HappyAgentWorktreeGroup[],
): HappyAgentProjectGroup =>
    ({
        id,
        name: id,
        kind: "regular",
        conversations: sessions.map(conversation),
        worktrees,
    }) as unknown as HappyAgentProjectGroup;
const sidebarProject = (
    sessions: readonly string[],
    worktrees: readonly HappyAgentWorktreeGroup[],
): HappyAgentSidebarProject => ({ project: project("prj", sessions, worktrees), worktrees });

it("names every conversation the sidebar can put away by its agent id, before anything is left out", () => {
    const listed = happyAgentArchivableConversations({
        bots: [
            bot("kwriter", {}, [subtask("kdraft", [subtask("knotes")])]),
            // Kept in place everywhere, though the work under them is the person's.
            bot("kchief", { systemKey: "chief_of_staff" }),
            bot("klobby", { kind: "shared" }, [subtask("klobbytask")]),
        ],
        tasks: [task("klaunch", [subtask("kchecklist")])],
        projects: [
            project(
                "prj",
                ["krootsession"],
                [
                    worktree("wt_fix", ["kfixsession"]),
                    // A subtask's worktree is that subtask's, never a project's.
                    worktree("ws_kchecklist", ["kchecklist"]),
                ],
            ),
        ],
    });
    expect(Object.fromEntries(listed)).toEqual({
        kwriter: "bot",
        kdraft: "subtask",
        knotes: "subtask",
        klobbytask: "subtask",
        klaunch: "task",
        kchecklist: "subtask",
        krootsession: "session",
        kfixsession: "session",
    });
});

it("takes a subtask put away out with everything under it, and keeps the same list when none is", () => {
    const subtasks = [subtask("kdraft", [subtask("knotes")]), subtask("kreview")];
    expect(happyAgentSubtasksUnarchived(subtasks, new Set())).toBe(subtasks);
    expect(happyAgentSubtasksUnarchived(subtasks, new Set(["kmissing"]))).toBe(subtasks);
    expect(
        happyAgentSubtasksUnarchived(subtasks, new Set(["kdraft"])).map(
            (entry) => entry.conversation.id,
        ),
    ).toEqual(["kreview"]);
    const nested = happyAgentSubtasksUnarchived(subtasks, new Set(["knotes"]));
    expect(nested.map((entry) => entry.conversation.id)).toEqual(["kdraft", "kreview"]);
    expect(nested[0]!.subtasks).toEqual([]);
    // The one left untouched is the very same row.
    expect(nested[1]).toBe(subtasks[1]);
});

it("takes a worktree's or a project's row only once everything it lists is put away", () => {
    const away = new Set(["kfix", "kroot"]);
    expect(happyAgentSessionsArchived([conversation("kfix")], away)).toBe(true);
    expect(happyAgentSessionsArchived([conversation("kfix"), conversation("klive")], away)).toBe(
        false,
    );
    // An empty one never goes.
    expect(happyAgentSessionsArchived([], away)).toBe(false);

    expect(
        happyAgentProjectArchived(sidebarProject(["kroot"], [worktree("wt_fix", ["kfix"])]), away),
    ).toBe(true);
    expect(
        happyAgentProjectArchived(sidebarProject([], [worktree("wt_fix", ["kfix"])]), away),
    ).toBe(true);
    expect(happyAgentProjectArchived(sidebarProject(["kroot"], []), away)).toBe(true);
    // A session still listed, or a worktree with nothing in it, keeps the project.
    expect(
        happyAgentProjectArchived(sidebarProject(["klive"], [worktree("wt_fix", ["kfix"])]), away),
    ).toBe(false);
    expect(
        happyAgentProjectArchived(sidebarProject(["kroot"], [worktree("wt_spike", [])]), away),
    ).toBe(false);
    expect(happyAgentProjectArchived(sidebarProject([], []), away)).toBe(false);
    expect(happyAgentProjectArchived(sidebarProject(["kroot"], []), new Set())).toBe(false);
});
