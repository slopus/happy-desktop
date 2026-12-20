import type { HappyAgentProject, HappyAgentWorktree } from "./happyAgentTypes.js";
import { t } from "happy-desktop-i18n";

/*
 * The refusals below are each a constant, in English, for code and tests that
 * name them, and a function with the words in the window's language, which is
 * what every refusal shown to the person reads.
 */
export const happyAgentGroupUnreadRefusal = (): string => t().desktop.refusals.groupUnread;
export const happyAgentGroupUnlistedRefusal = (): string => t().desktop.refusals.groupUnlisted;
export const happyAgentTaskArchivedRefusal = (): string => t().desktop.refusals.taskArchived;
export const happyAgentTaskArchivedOpenRefusal = (): string =>
    t().desktop.refusals.taskArchivedOpen;
export const happyAgentTaskRestoringRefusal = (): string => t().desktop.refusals.taskRestoring;
export const happyAgentTaskArchivingRefusal = (): string => t().desktop.refusals.taskArchiving;
export const happyAgentAgentArchivedRefusal = (): string => t().desktop.refusals.agentArchived;
export const happyAgentBotDisabledRefusal = (): string => t().desktop.refusals.botDisabled;
export const happyAgentSurfaceChatOtherRefusal = (): string =>
    t().desktop.refusals.surfaceChatOther;

/**
 * What may be done in one project or worktree right now.
 *
 * Conversing, writing, and stopping are separate permissions on purpose.
 *
 * A checkout the host is still preparing has no directory to save a file into
 * or open a shell in. Happy may accept the intent to start a conversation, but
 * holds it locally until the checkout is ready; everything that reaches for the
 * directory itself must wait too.
 *
 * Stopping is separate again: a checkout that has gone away still has whatever
 * was already running in it, and the reader must be able to end that. Tying the
 * three together would leave work the reader can see, cannot write to, and
 * cannot stop either.
 */
export interface HappyAgentGroupAccess {
    /**
     * Whether the checkout itself may be written into: files, shells, forks,
     * and everything else whose effect is a change on disk here and now.
     */
    readonly canWrite: boolean;
    /**
     * Whether work already running here may be stopped. Always true: stopping
     * acts on a process the host is running, not on the directory, so it does
     * not need the directory to be there.
     */
    readonly canAbort: boolean;
    /** Why writing is refused, in the host's terms. Absent exactly when `canWrite`. */
    readonly writeRefusal?: string;
    /**
     * Whether a conversation may be requested here or sent to. Broader than
     * `canWrite`: Happy can retain a request while the workspace is prepared,
     * then create the session once the checkout is ready.
     */
    readonly canConverse: boolean;
    /** Why conversing is refused. Absent exactly when `canConverse`. */
    readonly conversationRefusal?: string;
    /**
     * Whether its conversations may be read at all. Narrower than the other
     * two: only a place the reader has lost outright, such as a bot the
     * server's policies took away, refuses it. Nothing there is loaded, and
     * the reason stands in for the conversation itself.
     */
    readonly canRead: boolean;
    /** Why reading is refused. Absent exactly when `canRead`. */
    readonly readRefusal?: string;
}

/** Everything is allowed; the shared value for the ordinary case. */
export const HAPPY_AGENT_GROUP_ACCESS_OPEN: HappyAgentGroupAccess = {
    canWrite: true,
    canAbort: true,
    canConverse: true,
    canRead: true,
};

/**
 * Why an id the catalog does not describe is refused.
 *
 * Not finding a group is never permission to write into it. There are exactly
 * two ways an id can be absent and they are not the same situation, so they are
 * not the same sentence: the catalog has not been read yet and nothing is known,
 * or it has been read and this id is not in it, which means the host has
 * withdrawn it. Both refuse; only the second is a removal.
 */
export const HAPPY_AGENT_GROUP_UNREAD_REFUSAL =
    "Happy is still reading this Happy Agent's workspaces.";
export const HAPPY_AGENT_GROUP_UNLISTED_REFUSAL = "That project or workspace is no longer listed.";
/**
 * Why an archived task takes nothing new from a reader who may not bring it
 * back; its conversation stays readable.
 */
export const HAPPY_AGENT_TASK_ARCHIVED_REFUSAL =
    "This task is archived. Only its owner or a team owner can bring it back.";
/**
 * Why a task archived while the reader had it open takes nothing new, when
 * they may bring it back: whoever archived it meant to, so it is not undone
 * under them, and opening it again is how they say they want it back.
 */
export const HAPPY_AGENT_TASK_ARCHIVED_OPEN_REFUSAL =
    "This task was archived. Open it again to bring it back.";
/**
 * Why an archived task the reader opened takes nothing new for the moment:
 * opening it is bringing it back, and it takes messages once the host lists
 * it active again.
 */
export const HAPPY_AGENT_TASK_RESTORING_REFUSAL = "Bringing this task back…";
/**
 * Why a task still being archived takes nothing new: its agent is cleaning up
 * after itself, and a reader who may bring it back has it brought back once
 * the host lets them.
 */
export const HAPPY_AGENT_TASK_ARCHIVING_REFUSAL =
    "Being archived… This task comes back as soon as the archive finishes.";

/**
 * Where the open task or agent stands in being archived, absent while it is
 * active: `archiving` while the host is still archiving it, `restoring` while
 * an archived task the reader may bring back is on its way back, and
 * `archived` for one that stays archived: a task the reader may not bring
 * back, or an archived subtask, which stays archived for good.
 */
export type HappyAgentArchiveStatus = "archiving" | "restoring" | "archived";
/** Why an archived agent read by id takes nothing new; its conversation stays readable. */
export const HAPPY_AGENT_AGENT_ARCHIVED_REFUSAL =
    "This agent is archived. Its conversation stays here to read.";
/**
 * Why a bot the server's agent policies took from the reader is closed: its
 * conversation is neither read nor written, and opens again when a policy
 * gives the bot back.
 */
export const HAPPY_AGENT_BOT_DISABLED_REFUSAL =
    "The server’s policies no longer let you use this bot.";
/** Why a Surface chat's workspace refuses anything but that chat's own conversation. */
export const HAPPY_AGENT_SURFACE_CHAT_OTHER_REFUSAL =
    "A shared chat’s folder holds only that chat’s conversation.";

/**
 * Why work cannot be written into this worktree's checkout, read from the host's
 * raw record, or `undefined` when it can.
 *
 * This is deliberately the raw `status`/`presence` pair rather than the reduced
 * lifecycle the rows are drawn from. The lifecycle answers "what should the
 * reader be told", and it folds several states into `ready` because they look
 * alike on screen — a worktree being archived is still a present directory. That
 * reduction must never decide whether a session may be started: an archiving
 * checkout is about to be deleted, and starting work in it would race the
 * removal. Only the exact pair `status === "ready" && presence === "present"`
 * means a directory that is there and is going to stay there.
 */
export function happyAgentWorktreeWriteRefusal(worktree: HappyAgentWorktree): string | undefined {
    if (worktree.status === "initializing") return t().desktop.refusals.worktreeCreating;
    if (worktree.status === "failed") {
        return worktree.error === undefined
            ? t().desktop.refusals.worktreeFailed
            : `${t().desktop.refusals.worktreeFailed} ${worktree.error}`;
    }
    if (worktree.status === "archiving") return t().desktop.refusals.worktreeRemoving;
    if (worktree.status === "archived") return t().desktop.refusals.worktreeRemoved;
    if (worktree.presence === "missing") return t().desktop.refusals.worktreeMissing;
    // Everything that is left is `ready` and `present`. The check is written
    // this way round so a status added upstream is refused until it is
    // understood, rather than silently treated as usable.
    return worktree.status === "ready" ? undefined : t().desktop.refusals.worktreeNotReady;
}

/** Whether this worktree's checkout can take work, from the host's raw record. */
export function happyAgentWorktreeWritable(worktree: HappyAgentWorktree): boolean {
    return happyAgentWorktreeWriteRefusal(worktree) === undefined;
}

/**
 * Why a conversation cannot be started in this worktree or sent to, or
 * `undefined` when it can.
 *
 * A workspace the host is still preparing is deliberately not refused. Happy
 * can retain the reader's request locally until the checkout becomes ready.
 * What is refused here is only what will never work: a workspace that failed,
 * one on its way out, and one whose folder is gone.
 */
export function happyAgentWorktreeConversationRefusal(
    worktree: HappyAgentWorktree,
): string | undefined {
    if (worktree.status === "initializing") return undefined;
    return happyAgentWorktreeWriteRefusal(worktree);
}

/**
 * Why work cannot be written into this project's directory, or `undefined` when
 * it can. A local project may be a folder Happy pointed at; a managed project
 * may still be cloning or may have failed before its checkout existed.
 */
export function happyAgentProjectWriteRefusal(project: HappyAgentProject): string | undefined {
    if (project.status === "initializing") return t().desktop.refusals.projectCloning;
    if (project.status === "failed")
        return project.error === undefined
            ? t().desktop.refusals.projectFailed
            : `${t().desktop.refusals.projectFailed} ${project.error}`;
    if (project.presence === "missing") return t().desktop.refusals.projectMissing;
    return project.status === "ready" ? undefined : t().desktop.refusals.projectNotReady;
}

/**
 * The access one sentence describes, when that one sentence answers both
 * questions. An id the catalog does not describe at all is the case that
 * matters: nothing is known about the place, so nothing may be done there, and
 * saying it once is how it cannot say two different things by accident.
 */
export function happyAgentGroupAccessRefused(refusal: string): HappyAgentGroupAccess {
    return happyAgentGroupAccessOf(refusal, refusal);
}

/**
 * The access these refusals describe. Stopping is allowed either way; reading
 * is refused only when a read refusal is given.
 *
 * Both answers are always given, and neither is derived from the other. The one
 * situation this whole distinction exists for — a workspace whose checkout Happy Agent
 * is still preparing — is exactly the situation where writing is refused and
 * conversing is not, so a conversation answer that fell back to the write one
 * would close the composer there with the directory's own reason and defeat the
 * split at the only moment it matters. A caller holding a single sentence for
 * the whole group says so through `happyAgentGroupAccessRefused`.
 */
export function happyAgentGroupAccessOf(
    writeRefusal: string | undefined,
    conversationRefusal: string | undefined,
    readRefusal?: string,
): HappyAgentGroupAccess {
    if (
        writeRefusal === undefined &&
        conversationRefusal === undefined &&
        readRefusal === undefined
    )
        return HAPPY_AGENT_GROUP_ACCESS_OPEN;
    return {
        canWrite: writeRefusal === undefined,
        canAbort: true,
        ...(writeRefusal === undefined ? {} : { writeRefusal }),
        canConverse: conversationRefusal === undefined,
        ...(conversationRefusal === undefined ? {} : { conversationRefusal }),
        canRead: readRefusal === undefined,
        ...(readRefusal === undefined ? {} : { readRefusal }),
    };
}
