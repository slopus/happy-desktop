import type { ConversationSummary } from "../conversation/conversationSummary.js";
import {
    happyAgentSidebarTree,
    type HappyAgentSidebarProject,
    type HappyAgentSidebarTreeInput,
} from "./happyAgentSidebarTree.js";
import type { HappyAgentBot, HappyAgentBotSubtask, HappyAgentTask } from "./happyAgentTypes.js";

/**
 * What a conversation that can be put away stands for in the sidebar: a bot's
 * or a task's own conversation, a subtask nested under one at any depth, or a
 * top-level session of a project or of one of its worktrees.
 */
export type HappyAgentArchivableKind = "bot" | "task" | "subtask" | "session";

/**
 * Whether a bot's own conversation can be put away. The person's own bots
 * can; Chief of Staff stays where every client keeps it. Its subtasks are
 * the person's work and can, like any other.
 */
export function happyAgentBotArchivable(bot: HappyAgentBot): boolean {
    return bot.systemKey !== "chief_of_staff";
}

/** An unpublished draft stays in the task list until it is sent or discarded. */
export function happyAgentTaskArchivable(task: HappyAgentTask): boolean {
    return task.draft !== true;
}

const archivables = new WeakMap<object, ReadonlyMap<string, HappyAgentArchivableKind>>();

/**
 * Every conversation one Happy Agent's sidebar can put away or bring back, by
 * agent id — the id its archive key is written under — before anything is left
 * out of the list: by being put away, under a hidden bot, or with the Projects
 * list hidden. A conversation put away beneath something else out of sight is
 * still one of these, so it can always be found and brought back.
 *
 * A bot's and a task's row are addressed by their workspace, but the key is
 * always their own conversation's, the agent the daemon carries with them. A
 * session delegated to another is in no list, and a worktree a subtask works
 * in is that subtask's, never a project's.
 */
export function happyAgentArchivableConversations(
    entry: HappyAgentSidebarTreeInput,
): ReadonlyMap<string, HappyAgentArchivableKind> {
    const tree = happyAgentSidebarTree(entry);
    const cached = archivables.get(tree);
    if (cached) return cached;
    const listed = new Map<string, HappyAgentArchivableKind>();
    const subtasksAdd = (subtasks: readonly HappyAgentBotSubtask[]): void => {
        for (const subtask of subtasks) {
            listed.set(subtask.conversation.id, "subtask");
            subtasksAdd(subtask.subtasks);
        }
    };
    for (const bot of tree.bots) {
        if (happyAgentBotArchivable(bot)) listed.set(bot.conversation.id, "bot");
        subtasksAdd(bot.subtasks);
    }
    for (const task of tree.tasks) {
        if (happyAgentTaskArchivable(task)) listed.set(task.conversation.id, "task");
        subtasksAdd(task.subtasks);
    }
    for (const { project, worktrees } of tree.projects) {
        for (const conversation of project.conversations)
            if (!listed.has(conversation.id)) listed.set(conversation.id, "session");
        for (const worktree of worktrees)
            for (const conversation of worktree.conversations)
                if (!listed.has(conversation.id)) listed.set(conversation.id, "session");
    }
    archivables.set(tree, listed);
    return listed;
}

/**
 * `subtasks` less every one put away, each leaving with everything nested
 * under it; the same array when none is.
 */
export function happyAgentSubtasksUnarchived(
    subtasks: readonly HappyAgentBotSubtask[],
    archived: ReadonlySet<string>,
): readonly HappyAgentBotSubtask[] {
    if (archived.size === 0 || subtasks.length === 0) return subtasks;
    let changed = false;
    const kept: HappyAgentBotSubtask[] = [];
    for (const subtask of subtasks) {
        if (archived.has(subtask.conversation.id)) {
            changed = true;
            continue;
        }
        const children = happyAgentSubtasksUnarchived(subtask.subtasks, archived);
        if (children !== subtask.subtasks) {
            changed = true;
            kept.push({ ...subtask, subtasks: children });
        } else kept.push(subtask);
    }
    return changed ? kept : subtasks;
}

/**
 * Whether a project's or a worktree's row has everything it lists put away:
 * at least one session, and every one of them. An empty one never has.
 */
export function happyAgentSessionsArchived(
    conversations: readonly ConversationSummary[],
    archived: ReadonlySet<string>,
): boolean {
    return (
        conversations.length > 0 &&
        conversations.every((conversation) => archived.has(conversation.id))
    );
}

/**
 * Whether a project's row has everything under it put away: at least one
 * session in it or in its listed worktrees, every one of them put away, and no
 * worktree left showing. A worktree with nothing in it keeps its project's row.
 */
export function happyAgentProjectArchived(
    { project, worktrees }: HappyAgentSidebarProject,
    archived: ReadonlySet<string>,
): boolean {
    if (archived.size === 0) return false;
    const sessions = worktrees.reduce(
        (count, worktree) => count + worktree.conversations.length,
        project.conversations.length,
    );
    return (
        sessions > 0 &&
        (project.conversations.length === 0 ||
            happyAgentSessionsArchived(project.conversations, archived)) &&
        worktrees.every((worktree) => happyAgentSessionsArchived(worktree.conversations, archived))
    );
}
