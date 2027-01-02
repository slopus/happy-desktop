import type {
    CloudFirstMessage,
    CreateTaskContent,
    MutationRejectedDelta,
    HappyAgentConnection,
} from "../happyAgentConnection/index.js";
import type { HappyAgentClient } from "happy-desktop-client";
import { createStore } from "zustand/vanilla";
import { happyAgentBotSubtasks, type HappyAgentSubtaskRoot } from "./happyAgentBotSubtasks.js";
import {
    happyAgentTasksArchived,
    happyAgentTasksBrowsable,
    happyAgentTasksJoined,
} from "./happyAgentTasks.js";
import {
    happyAgentTaskLayoutNormalise,
    happyAgentTaskLayoutSame,
    happyAgentTaskLayoutTabsOver,
    type HappyAgentTaskLayout,
} from "./happyAgentTaskLayout.js";
import type { ConversationSummary } from "../conversation/conversationSummary.js";
import type { Loadable } from "../conversation/loadable.js";
import { UserError } from "../types.js";
import { happyAgentProfilePhotoRead } from "./happyAgentProfilePhoto.js";
import {
    happyAgentProjectGroupsPreserve,
    happyAgentProjectGroupsProjectorCreate,
    type HappyAgentSessionCatalogGroup,
    happyAgentSessionGroupIdOf,
    type HappyAgentProjectGroup,
} from "./happyAgentProjectGroupProject.js";
import {
    happyAgentAgentTitleOfWorkspace,
    type HappyAgentAgentTitlesSnapshot,
} from "./happyAgentAgentTitlesStore.js";
import {
    happyAgentAgentArchivedRefusal,
    happyAgentGroupUnlistedRefusal,
    happyAgentBotDisabledRefusal,
    happyAgentTaskArchivedOpenRefusal,
    happyAgentTaskArchivedRefusal,
    happyAgentTaskArchivingRefusal,
    happyAgentTaskRestoringRefusal,
    type HappyAgentArchiveStatus,
    happyAgentSurfaceChatOtherRefusal,
    happyAgentGroupUnreadRefusal,
    happyAgentProjectWriteRefusal,
    happyAgentWorktreeConversationRefusal,
    happyAgentWorktreeWriteRefusal,
} from "./happyAgentGroupAccess.js";
import {
    deepEqual,
    happyAgentAvatarImageDataUrl,
    happyAgentUserError,
    referencesPreserve,
} from "./happyAgentSupport.js";
import {
    happyAgentProjectSettingsProject,
    happyAgentProjectSettingsRequest,
} from "./happyAgentProject.js";
import { happyAgentWorkspaceGeneratedName } from "./happyAgentWorkspaceNames.js";
import type { HappyAgentSurfaceChatGroups } from "../surfaces/surfaceChatGroups.js";
import { t } from "happy-desktop-i18n";

/**
 * The groups Happy Cloud holds automata in: an automaton's root agent and
 * every subtask under it, named by that root agent's id, as the connection
 * names an agent tree no bot or task owns (`happyAgentConnection/workspaceless.ts`).
 */
export interface HappyAgentAutomatonGroups {
    has(groupId: HappyAgentGroupId): boolean;
    /** Told whenever the automata change. */
    subscribe(listener: () => void): () => void;
}
import type { HappyAgentWorkspaceMemoryStore } from "./happyAgentWorkspaceMemory.js";
import type {
    HappyAgentBot,
    HappyAgentAvatarImage,
    HappyAgentBotCreating,
    HappyAgentBotId,
    HappyAgentBotSubtask,
    HappyAgentGroupId,
    HappyAgentChiefOfStaff,
    HappyAgentProjectCatalog,
    HappyAgentProjectSettingsInput,
    HappyAgentProjectSettingsState,
    HappyAgentProjectId,
    HappyAgentSelection,
    HappyAgentSession,
    HappyAgentSessionCreateInput,
    HappyAgentSessionId,
    HappyAgentSessionSummary,
    HappyAgentSlashCommand,
    HappyAgentTask,
    HappyAgentTaskId,
    HappyAgentTaskSelfDestruct,
    HappyAgentWorktree,
    HappyAgentWorktreeId,
} from "./happyAgentTypes.js";
import { HAPPY_AGENT_TASK_SELF_DESTRUCT_MS } from "./happyAgentTypes.js";

/** How many outstanding Happy Agent mutations this surface can attribute a refusal to. */
const PENDING_MUTATION_LIMIT = 256;

/** Whose window a layout is: a task's, or a subtask's by its conversation. */
type LayoutTarget =
    | { readonly kind: "task"; readonly taskId: HappyAgentTaskId }
    | { readonly kind: "subtask"; readonly sessionId: HappyAgentSessionId };

/**
 * The list surface of the local workspace: a `Loadable` of projects, each
 * carrying its sessions — and its worktrees' sessions — as ordinary conversation
 * rows. Local sessions are conversations like any other; nothing here is
 * Happy Agent-shaped, and nothing here is selected — the open group and conversation are
 * addressed by the URL.
 */
export interface HappyAgentSessionListSnapshot {
    readonly projects: Loadable<readonly HappyAgentProjectGroup[]>;
    /**
     * The host's bots, in its own order. They are listed apart from the projects
     * because they are not projects: a bot is one permanent conversation with
     * nothing to add to it, and it is shown above the project list rather than
     * inside it.
     */
    readonly bots: readonly HappyAgentBot[];
    /**
     * Bots this window has asked for that the host has not listed yet, in the
     * order they were asked for. Each stands under the Bots heading as a row
     * being made — the way a worktree does while its checkout is prepared —
     * and leaves the moment `bots` carries it. Never both at once: a bot the
     * host lists is taken out of here in the same publication that lists it.
     */
    readonly botsCreating: readonly HappyAgentBotCreating[];
    /**
     * The server's Chief of Staff and the name it goes by there, a rename this
     * window sent already worn; null while the server has none.
     */
    readonly chiefOfStaff: HappyAgentChiefOfStaff | null;
    /**
     * The reader's own tasks: the active ones they have joined, in their own
     * order. A task they have just left or moved is shown that way at once and
     * kept so until the host's own list agrees or refuses.
     */
    readonly tasks: readonly HappyAgentTask[];
    /** Every active task, joined or not, oldest first: what the reader can browse and join. */
    readonly taskDirectory: readonly HappyAgentTask[];
    /** Every archived task, oldest first: an open one stays readable where it is. */
    readonly tasksArchived: readonly HappyAgentTask[];
    /** Tasks this window has asked to join and the host has not listed as joined yet. */
    readonly tasksJoining: ReadonlySet<HappyAgentTaskId>;
    /**
     * Task acts the host refused, by task. The reason stays beside the task until
     * the reader acts on it again; archive refusals name who may archive it.
     */
    readonly taskFailures: ReadonlyMap<HappyAgentTaskId, HappyAgentTaskFailure>;
    /** Sessions the host still holds but has taken out of their workspace strips. */
    readonly archivedSessions: readonly HappyAgentSessionSummary[];
    /** Last failed create/fork/reset, surfaced without rejecting the action. */
    readonly mutationError?: UserError;
    /**
     * Why the last act was refused, when nothing else on screen says so: a
     * rename, a reorder, a closed conversation. A refusal kept beside its own
     * row, page or dialog is left out. It stays until it is put away or the
     * reader acts again.
     */
    readonly actionFailure?: UserError;
    /**
     * How many times the host's own answer has actually changed what this list
     * describes, counting from zero. It is what tells an optimistic publication
     * apart from the host's own answer: a surface that must not act on a row this
     * list only *believes* has gone — navigation away from an addressed group,
     * above all — waits for this to advance rather than for the row to disappear.
     *
     * It counts changes, not reads. A read that comes back describing exactly the
     * catalog the last read described establishes nothing new to act on, so it
     * leaves this alone and the snapshot with it. How many reads have landed is a
     * separate, private question — one of read ordering, not of what the list
     * says — and it is answered by the read sequence rather than by this.
     */
    readonly catalogRevision: number;
    /** Managed projects whose optimistic clone request this window saw refused. */
    readonly projectCreateFailures: ReadonlyMap<HappyAgentProjectId, UserError>;
    /** Sessions whose optimistic peer creation this window saw refused. */
    readonly sessionCreateFailures: ReadonlyMap<HappyAgentSessionId, UserError>;
    /**
     * Bot subtasks whose archive, move or layout this window asked for and the host
     * refused, by the task's conversation. The task is still where the host
     * keeps it, so the reason is kept beside it until the reader acts on that
     * task again.
     */
    readonly subtaskFailures: ReadonlyMap<HappyAgentSessionId, HappyAgentSubtaskFailure>;
    /**
     * Bots whose archive this window asked for and the host refused, such as a
     * server's Chief of Staff or its last admin bot. The bot is still listed,
     * so the reason stays beside it until the reader archives it again.
     */
    readonly botFailures: ReadonlyMap<HappyAgentBotId, HappyAgentBotFailure>;
    /**
     * Worktrees this window asked for that the host refused, by the identity it
     * refused them under — which is the identity the worktree would have had, so
     * the reader who was sent to that address finds the refusal waiting there
     * instead of an empty screen.
     *
     * A refused creation leaves nothing behind on the host: it never made the
     * worktree, and it keeps no record of having declined to. So this is the
     * only place the refusal exists, and it is kept for as long as the window is
     * open rather than pretended to be durable. Each attempt carries its own
     * identity, so a refusal can never land on a later attempt's row.
     */
    readonly worktreeCreateFailures: ReadonlyMap<HappyAgentWorktreeId, UserError>;
}

/** A refused act on one task, and the host's reason. */
export interface HappyAgentTaskFailure {
    readonly action:
        | "join"
        | "leave"
        | "reorder"
        | "archive"
        | "unarchive"
        | "rename"
        | "layout"
        | "privacy"
        | "delete";
    readonly error: UserError;
}

/** A refused act on one bot subtask, and the host's reason. */
export interface HappyAgentSubtaskFailure {
    readonly action: "archive" | "reorder" | "layout";
    readonly error: UserError;
}

export interface HappyAgentBotFailure {
    readonly action: "archive" | "picture";
    readonly error: UserError;
}

/**
 * What became of one project archive, as the caller that asked for it needs to
 * read it. Deliberately not a `void` promise resolved on the host's answer: a
 * request the host accepted is not proof that the project is gone, and the
 * absence of a row is not proof either while the read that would establish it
 * may itself have failed. `archived` is reported only once a successful
 * authoritative catalog read no longer holds the project, so it also covers the
 * project another window archived first. Everything else is `failed`, carrying
 * the reason to show and leaving the caller free to ask again — the host takes
 * the same request on an already archived project unchanged.
 *
 * Returned by value rather than recorded in `mutationError`, so a concurrent
 * unrelated mutation can neither clear nor overwrite this answer.
 */
export type HappyAgentProjectArchiveResult =
    | { readonly type: "archived" }
    | { readonly type: "failed"; readonly error: UserError };

/** Verified outcome of removing one worktree and its checkout. */
export type HappyAgentWorktreeArchiveResult = HappyAgentProjectArchiveResult;

/** Authoritative outcome of returning one archived session to its strip. */
export type HappyAgentSessionRestoreResult =
    | { readonly type: "restored" }
    | { readonly type: "failed"; readonly error: UserError };

/**
 * What came of one attempt to change where a project's sessions run.
 *
 * `saved` carries the host's own read-back rather than the value that was asked
 * for: a write that raced another window reports the setting that actually won,
 * so a caller can never show a choice as saved that the host does not hold.
 * `failed` carries the reason, and the setting is whatever the next read says —
 * the host either applied nothing or applied it and lost the answer, and only a
 * read can tell those apart.
 *
 * Returned by value rather than recorded in `mutationError` so an unrelated
 * concurrent mutation can neither clear nor stand in for this answer.
 */
export type HappyAgentProjectSettingsResult =
    | { readonly type: "saved"; readonly state: HappyAgentProjectSettingsState }
    | { readonly type: "failed"; readonly error: UserError };

/**
 * Where a session lives: both halves of its address, since a local session is
 * addressed by its group — its project, or the worktree inside it — and then by
 * itself.
 */
export interface HappyAgentSessionLocation {
    readonly sessionId: HappyAgentSessionId;
    readonly groupId: HappyAgentGroupId;
}

/**
 * What `botCreate` answers with: the bot, and the address of its one
 * conversation. The list carries the bot by the time this is handed back, so
 * the address is one every guard of the list answers for.
 */
export interface HappyAgentBotCreation {
    readonly botId: HappyAgentBotId;
    readonly location: HappyAgentSessionLocation;
}

/**
 * Everything decided about a bot before the host is asked for it. Nothing is
 * required: an absent name has the host call the bot "New Bot" until its first
 * message says what it is for; an absent selection leaves the conversation on
 * the host's own defaults. A bot is made with no picture: its row wears the
 * placeholder its id picks.
 */
export interface HappyAgentBotCreateInput {
    readonly name?: string;
    /**
     * The model, effort, access mode, and speed the bot's conversation starts
     * with — what the composer showed while the first message was written, so
     * the bot runs the way the reader was told it would.
     */
    readonly selection?: HappyAgentSelection;
}

/** What `botUpdate` changes on a Happy Cloud personal bot; a field left out stays as it is. */
export interface HappyAgentBotUpdate {
    readonly name?: string;
    readonly instructions?: string;
}

/** A task and the address of its one conversation. */
export interface HappyAgentTaskCreation {
    readonly taskId: HappyAgentTaskId;
    readonly location: HappyAgentSessionLocation;
}

/** An immediately addressable task, followed by host confirmation and mode setup. */
export interface HappyAgentTaskCreating extends HappyAgentTaskCreation {
    readonly queued?: Promise<void>;
    /** Confirms creation, even if the reader already closed the row. */
    readonly created: Promise<void>;
    /** Confirms creation and initial mode saves; rejects with a displayable error. */
    readonly ready: Promise<void>;
}

/**
 * Everything decided about a task before the host is asked for it. Nothing is
 * required: an absent name has the host call it "New Task" until its first
 * message says what it is for; an absent selection leaves the conversation on
 * the host's own defaults.
 */
export interface HappyAgentTaskCreateInput {
    readonly first?: CloudFirstMessage;
    readonly name?: string;
    /** The model, effort, access mode, and speed its conversation starts with. */
    readonly selection?: HappyAgentSelection;
    /**
     * Makes it a draft: the reader's alone and not started, until their first
     * message to its agent publishes it.
     */
    readonly draft?: true;
    /**
     * Makes it hold empty content of this kind, private from the start or not.
     * Whoever asks says why one was not made, rather than the sidebar.
     */
    readonly content?: CreateTaskContent;
    /**
     * Starts it from this home card of the server's: the server makes it,
     * named `name`, and gives its agent the card's hidden context and prompt
     * as its first input. Never with `draft` or `first`.
     */
    readonly homeCardId?: string;
}

export type HappyAgentSessionListOutput = {
    readonly type: "sessionCreated";
    readonly location: HappyAgentSessionLocation;
};

export interface HappyAgentSessionListStore {
    /**
     * Waits for a session this store started to exist on the daemon, resolving
     * with the slash commands its agent offers from the start.
     */
    sessionCreationWait(sessionId: HappyAgentSessionId): Promise<readonly HappyAgentSlashCommand[]>;
    workspaceCreationWait(workspaceId: HappyAgentWorktreeId): Promise<void>;
    get(): HappyAgentSessionListSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Reconciles the durable list from the live catalog. Not a user-facing refresh
     * button: it runs on hydration and after mutations to converge on server truth.
     */
    sessionsRefresh(): Promise<void>;
    /**
     * Where one session lives, for a caller holding nothing but its id — a
     * question in the machine's inbox names the session that asked and nothing
     * more. A listed session answers from the rows already reconciled; anything
     * else is read from the host, which is what keeps a subagent addressable: it
     * syncs and opens by id, but it never takes a row to be found in. Resolves
     * with `undefined` when the session is gone or its group is not listed,
     * since then there is no address to send a reader to.
     */
    sessionLocationRead(
        sessionId: HappyAgentSessionId,
    ): Promise<HappyAgentSessionLocation | undefined>;
    /**
     * Marks the session's latest completed work as seen. The mark is durable:
     * a session read before the window closed is not unread when it opens again.
     * `knownUnread` carries the folder view's observation for a chat that is not
     * part of this code-session list.
     */
    /**
     * `readThrough` names the newest message the reader has had on screen, on
     * a server that keeps their place: the read goes no further.
     */
    sessionRead(sessionId: HappyAgentSessionId, knownUnread?: boolean, readThrough?: string): void;
    /**
     * Marks every unread conversation this list holds as seen at once: the
     * sessions, the bots, the joined tasks, and their subtasks at any depth.
     * Each mark is the same durable one `sessionRead` sends.
     */
    sessionReadAll(): void;
    /**
     * Creates a session and resolves with its address, or with `undefined` when
     * the mutation failed and was recorded in `mutationError`. That address is
     * what lets the caller navigate to the new conversation; this store never
     * selects.
     */
    sessionCreate(
        input: HappyAgentSessionCreateInput,
    ): Promise<HappyAgentSessionLocation | undefined>;
    /**
     * Closes a session: it leaves this list immediately and stays out of it
     * durably, without ending the session itself. A failure is recorded in
     * `mutationError` and the row returns on the following reconcile.
     */
    sessionArchive(sessionId: HappyAgentSessionId): Promise<void>;
    /** Returns an archived session to its workspace strip and verifies the host's answer. */
    sessionRestore(sessionId: HappyAgentSessionId): Promise<HappyAgentSessionRestoreResult>;
    /** Moves one session after `afterId`, or to the front of its workspace when null. */
    sessionReorder(
        sessionId: HappyAgentSessionId,
        afterId: HappyAgentSessionId | null,
    ): Promise<void>;

    /** Moves one project after `afterId`, or to the front of the list when null. */
    projectReorder(
        projectId: HappyAgentProjectId,
        afterId: HappyAgentProjectId | null,
    ): Promise<void>;

    /**
     * Creates a bot and answers with the address of the one conversation it is
     * made of, so the caller can open what it just made.
     *
     * The row is in `botsCreating` before the host is asked, wearing the name
     * and the face from its first frame, and the bot is handed back only once
     * `bots` carries it — which is the same publication that takes the row out
     * of `botsCreating`, so the reader never sees two. The face is sent up as
     * soon as the host holds the bot, and the row keeps the local copy until
     * the host serves its own back; the selection is applied to the bot's
     * conversation the same way. Rejects with a displayable reason when the
     * host refuses creation, having withdrawn the row.
     */
    botCreate(input: HappyAgentBotCreateInput): Promise<HappyAgentBotCreation>;
    /** Renames a bot the way `taskRename` renames a task. */
    botRename(botId: string, name: string): Promise<boolean>;
    /**
     * Changes a Happy Cloud personal bot's name, instructions, or both. A new
     * name is on the row at once, the way `botRename` puts it there. Resolves
     * once the host took the change; rejects with a displayable reason when it
     * refused, and the row is back on the host's name.
     */
    botUpdate(botId: HappyAgentBotId, update: HappyAgentBotUpdate): Promise<void>;
    /**
     * Puts a picture on a bot. The row wears it at once and keeps it until the
     * host serves its own copy back; a refusal takes it off again.
     */
    botAvatarUpdate(botId: HappyAgentBotId, image: HappyAgentAvatarImage): void;
    /**
     * Puts a picture the reader picked on a bot, as `botAvatarUpdate` does,
     * once the file is one a bot can wear; one it cannot is reported in
     * `botFailures`, sends nothing, and resolves `false`. A newer choice or
     * removal made while the file is read supersedes it: nothing is sent or
     * reported for it.
     */
    botPictureChoose(botId: HappyAgentBotId, file: Blob): Promise<boolean>;
    /**
     * Takes a bot's picture away. The row is bare at once and stays so until
     * the host serves the bot back without one; a refusal puts it back.
     */
    botAvatarRemove(botId: HappyAgentBotId): void;
    /**
     * Archives a bot, preserving its dedicated folder for a later restore. It
     * goes from `bots` at once and stays gone through any read that still
     * lists it, unless the host refuses. Resolves `false` when the host refused,
     * the row back; `true` once the catalog no longer lists the bot, or at
     * once when it already does not. A second call joins the first.
     */
    botArchive(botId: HappyAgentBotId): Promise<boolean>;
    /** Moves one bot after `afterId`, or to the front of the bot list when null. */
    botReorder(botId: HappyAgentBotId, afterId: HappyAgentBotId | null): Promise<void>;
    /**
     * Creates a task owned by the reader, which the host puts at the top of
     * their own list. The row stands there before the host is asked, and its
     * conversation can be opened and written into at once: its draft and first
     * message wait for the host on their own. A refusal withdraws the row.
     */
    taskCreate(input: HappyAgentTaskCreateInput): HappyAgentTaskCreating;
    /** Puts a draft task nothing was written into on what a new one would start on. */
    taskDraftSelectionUpdate(sessionId: HappyAgentSessionId, selection: HappyAgentSelection): void;
    /**
     * Renames a task for everyone. The row wears the new name at once and
     * keeps it through any read that predates the rename; resolves `true` once
     * the host has taken it, `false` when it refused and the old name is back.
     */
    taskRename(taskId: HappyAgentTaskId, name: string): Promise<boolean>;
    /**
     * Sets the reader's layout of a task's window, `null` for the plain chat,
     * kept on this machine alone. A layout over the tab limit is refused, and
     * why is stated in `taskFailures`. Does nothing for a task that keeps no
     * layout, which is any task off Happy Cloud.
     */
    taskLayoutUpdate(taskId: HappyAgentTaskId, layout: HappyAgentTaskLayout | null): void;
    /**
     * Sets the reader's layout of a subtask's window, by its conversation, the
     * way `taskLayoutUpdate` sets a task's; a refusal states why in
     * `subtaskFailures`. Does nothing for a subtask that keeps no layout.
     */
    subtaskLayoutUpdate(sessionId: HappyAgentSessionId, layout: HappyAgentTaskLayout | null): void;
    /** Joins a task, which the host puts at the top of the reader's own list. */
    taskJoin(taskId: HappyAgentTaskId): Promise<void>;
    /**
     * Leaves a task: it goes from the reader's list at once and stays gone
     * unless the host refuses. It never archives the task for anyone else.
     * Answers the way `botArchive` does.
     */
    taskLeave(taskId: HappyAgentTaskId): Promise<boolean>;
    /** Moves one joined task after `afterId` in the reader's list, or first when null. */
    taskReorder(taskId: HappyAgentTaskId, afterId: HappyAgentTaskId | null): Promise<void>;
    /**
     * Makes the reader's own task private, or takes their unpublished draft
     * back out of private. The row says so at once and keeps it through any
     * read that predates the host's answer; a refusal puts the host's own
     * back, with the reason in `taskFailures`.
     */
    taskPrivateUpdate(taskId: HappyAgentTaskId, isPrivate: boolean): void;
    /**
     * Sets the reader's private task to delete itself after one of the offered
     * timers, or clears it with `off`. The row names the choice at once as
     * `selfDestructChoice`; `selfDestructAt` is the host's answer.
     */
    taskSelfDestructUpdate(taskId: HappyAgentTaskId, choice: HappyAgentTaskSelfDestruct): void;
    /**
     * Deletes the reader's own private task for good, stopping its work. It
     * goes from the reader's list at once and stays gone unless the host
     * refuses. Answers the way `botArchive` does.
     */
    taskDelete(taskId: HappyAgentTaskId): Promise<boolean>;
    /**
     * Archives a task for everyone. It goes from the reader's list at once; the
     * host decides who may, and its refusal brings the row back with the reason
     * in `taskFailures`. Answers the way `botArchive` does.
     */
    taskArchive(taskId: HappyAgentTaskId): Promise<boolean>;
    taskUnarchive(taskId: HappyAgentTaskId): Promise<void>;
    /**
     * Brings a task back into the reader's list, whatever has become of it:
     * an archived one is unarchived, then joined; one still being archived is
     * asked to stop (a host that cannot yet is asked again once the archive
     * finishes), then unarchived and joined; an active one is joined. Does
     * nothing for a task the reader may not unarchive and has not joined but
     * is archived. A refusal ends it, with the reason in `taskFailures`.
     */
    taskRestore(taskId: HappyAgentTaskId): void;
    /**
     * Archives one bot subtask by its conversation. The host stops the task and
     * its descendants but archives only the task, keeping its history and its
     * workspace. The row leaves its parent's tree at once, with everything
     * under it, and comes back if the host refuses, the reason in
     * `subtaskFailures`. Answers the way `botArchive` does.
     */
    subtaskArchive(sessionId: HappyAgentSessionId): Promise<boolean>;
    /** Stops what one subtask is doing, and nothing else of its tree here; the host says what stopped. */
    subtaskStop(sessionId: HappyAgentSessionId): Promise<void>;
    /**
     * Moves one bot subtask after `afterId`, or to the front of its siblings
     * when null. A subtask only moves among the children of its own parent;
     * an `afterId` that is not one of them leaves the tree as it is.
     */
    subtaskReorder(
        sessionId: HappyAgentSessionId,
        afterId: HappyAgentSessionId | null,
    ): Promise<void>;
    /** Puts away the reason the task's last act was refused, without acting on it again. */
    taskFailureDismiss(taskId: HappyAgentTaskId): void;
    /** Puts away the reason the subtask's last act was refused, without acting on it again. */
    subtaskFailureDismiss(sessionId: HappyAgentSessionId): void;
    /** Puts away the reason the bot's last archive was refused, without archiving it again. */
    botFailureDismiss(botId: HappyAgentBotId): void;
    /** States a refusal its caller was handed and has nowhere of its own to show. */
    actionFailureReport(error: UserError): void;
    /** Puts away `actionFailure`, without acting again. */
    actionFailureDismiss(): void;
    /** Starts one peer-owned managed project and returns its optimistic identity. */
    projectCloneGithub(repository: string, name: string): HappyAgentProjectId;

    /**
     * Archives a project: it leaves the list with its conversations and
     * worktrees, and the host archives those worktrees and removes their
     * checkouts. Deliberately not optimistic — the row goes when a successful
     * authoritative read says it is gone, which is also the only thing that
     * resolves this as `archived`. A refused request, an unreadable catalog, and
     * a project still listed afterwards are all `failed`, and the list is left
     * showing the project that is still there.
     */
    projectArchive(projectId: HappyAgentProjectId): Promise<HappyAgentProjectArchiveResult>;

    /**
     * Reads what one project says about its new workspaces: where their sessions
     * run, what a checkout runs to set itself up, and what its first agent is
     * told. Not part of the list snapshot: the host's live catalog does not
     * describe these, so they belong to the surface that asks for them rather
     * than to every row.
     */
    projectSettingsRead(projectId: HappyAgentProjectId): Promise<HappyAgentProjectSettingsState>;

    /**
     * Replaces the settings a project accepts new values for — where sessions
     * run, and the first message — or stops the project stating one when the
     * field is absent. Deliberately not optimistic and not recorded in
     * `mutationError`: the answer is the host's own read-back of the project,
     * returned to the one caller that asked.
     *
     * `mutationId` is the caller's identity for this submission and must be
     * reused by every attempt at it, so a request whose answer was lost can be
     * sent again without the host applying it a second time.
     */
    projectSettingsUpdate(
        projectId: HappyAgentProjectId,
        settings: HappyAgentProjectSettingsInput,
        mutationId: string,
    ): Promise<HappyAgentProjectSettingsResult>;

    /**
     * Notifies whenever the host says a project changed, whether or not the
     * grouped list can see the change.
     *
     * The list itself reconciles on the same events, but a project's compute
     * setting is not in the catalog those events are reconciled into, so a change
     * to it alone leaves every row identical and announces nothing. A surface
     * showing that setting subscribes here instead and re-reads it. Independent
     * of `subscribe`, because it is a different question — "the host says
     * something changed" rather than "these are the rows" — and because a surface
     * asking it does not want the list materialized on its behalf.
     */
    projectsChangedSubscribe(listener: () => void): () => void;

    /** Renames a project; the new name shows before the host confirms it. */
    projectRename(projectId: HappyAgentProjectId, name: string): Promise<void>;

    /**
     * Reserves a worktree in the project and returns its id at once, in the
     * caller's own call stack, so the caller can list and address it while the
     * host is still preparing the checkout. Returns `undefined` when the
     * reservation failed, with the reason recorded in `mutationError`.
     */
    worktreeCreate(projectId: HappyAgentProjectId): HappyAgentWorktreeId | undefined;

    /**
     * Why the host's checkout for a group cannot be written to right now, or
     * `undefined` when it can. Answered from the raw catalog record rather than
     * from the projected rows: a group on its way out is deliberately absent
     * from the rows, and an absence there must never read as permission.
     *
     * `sessionId` is the conversation the write is for, when it is for one. A
     * Surface chat's workspace is written to only for its own agent.
     */
    groupWriteRefusal(
        groupId: HappyAgentGroupId,
        sessionId?: HappyAgentSessionId,
    ): string | undefined;

    /**
     * Whether the host's own catalog says this group has no folder to read: a
     * workspace still being created, one that failed, one being or already
     * removed, a project still cloning, or a folder gone from disk. The host
     * refuses every file read there, so nothing is asked of it.
     *
     * Also `true` for an archived task and for an id the catalog has been read
     * and does not hold, which is how the host withdraws a workspace the moment
     * its removal starts. Until the catalog is read nothing is known, so
     * nothing is refused here and the host is the one to say.
     */
    groupCheckoutUnavailable(groupId: HappyAgentGroupId): boolean;

    /**
     * Why a conversation cannot be started in a group or sent to, or `undefined`
     * when it can. Broader than `groupWriteRefusal`: a workspace whose checkout
     * is still being prepared may accept the user's intent, but Happy holds that
     * intent locally until the workspace is ready. Answered from the raw catalog
     * record for the same reason as its sibling.
     *
     * `sessionId` is the conversation being sent to; without one the question
     * is whether a new conversation may start there. A Surface chat's
     * workspace holds one conversation, its agent's, and takes no other.
     */
    groupConversationRefusal(
        groupId: HappyAgentGroupId,
        sessionId?: HappyAgentSessionId,
    ): string | undefined;

    /**
     * Where the group stands in being archived: an archived task's, one still
     * being archived, or an archived agent read by id; `undefined` for
     * anything active. Answered from the raw catalog record, as its siblings
     * are.
     */
    groupArchiveStatus(
        groupId: HappyAgentGroupId,
        sessionId?: HappyAgentSessionId,
    ): HappyAgentArchiveStatus | undefined;

    /**
     * Why a group's conversations may not be read at all, or `undefined` when
     * they may. Only a bot the server's policies took from the reader is
     * refused: its conversation is not loaded, and the reason stands in for it.
     */
    groupReadRefusal(groupId: HappyAgentGroupId): string | undefined;

    /**
     * Whether this session belongs to another session rather than to a list.
     *
     * The host says so outright, by naming the session that spawned it: a
     * subagent syncs and can be opened by id, but it belongs to its parent and
     * never takes a row. Parentage is asked for here rather than worked out
     * from the rows or from ordering, because a session can be missing from
     * both for ordinary reasons — chiefly that it was named a moment ago —
     * and reading that absence as delegation locks the reader out of the chat
     * they just made.
     *
     * A session this Happy Agent has never heard of is not delegated. Nothing is known
     * about it, which is not the same as knowing it belongs to someone else.
     */
    sessionDelegated(sessionId: HappyAgentSessionId): boolean;

    /**
     * Starts the first conversation in a worktree and returns its address in
     * the caller's own call stack. It is split from `worktreeCreate` so
     * addressing the worktree does not wait on the host at all, and it is
     * synchronous so the workspace and its first tab appear in the same frame:
     * there is never a rendered moment where the place exists and its
     * conversation does not.
     *
     * The address is real from the first moment: the connection names the agent
     * itself and announces it locally, so the workspace has its tab, its id, and
     * its composer while the checkout is still being prepared. The daemon does
     * not queue an agent created against an initializing checkout, so the
     * request alone waits for the catalog to report a ready, present workspace
     * at a canonical nonempty path — and everything addressed to the session
     * meanwhile queues behind that request. A checkout that never arrives
     * withdraws the session rather than leaving one that can never run.
     *
     * `create` configures that conversation. Its `cwd` and `worktreeId` are
     * supplied here, since only this call knows which checkout is meant.
     * Returns `undefined` when starting failed, with the reason recorded in
     * `mutationError`.
     */
    worktreeSessionStart(
        worktreeId: HappyAgentWorktreeId,
        create?: Omit<HappyAgentSessionCreateInput, "cwd" | "worktreeId">,
    ): HappyAgentSessionLocation | undefined;

    /** Archives a worktree: it leaves the list and the host removes its checkout. */
    worktreeArchive(
        projectId: HappyAgentProjectId,
        worktreeId: HappyAgentWorktreeId,
    ): Promise<HappyAgentWorktreeArchiveResult>;
    /** Renames a worktree; the new name shows before the host confirms it. */
    worktreeRename(
        projectId: HappyAgentProjectId,
        worktreeId: HappyAgentWorktreeId,
        name: string,
    ): Promise<void>;

    /** Moves one worktree after `afterId` within its project, or to the front when null. */
    worktreeReorder(
        projectId: HappyAgentProjectId,
        worktreeId: HappyAgentWorktreeId,
        afterId: HappyAgentWorktreeId | null,
    ): Promise<void>;
    [Symbol.dispose](): void;
}

export interface HappyAgentSessionListDeps {
    readonly client: Pick<HappyAgentClient, "getAgent" | "getProject" | "replaceProjectSettings">;
    /** The one stream-owned catalog authority for this Happy Agent connection. */
    readonly catalogSource: HappyAgentSessionCatalogSource;
    /**
     * Happy Agent mutation authority paired with `catalogSource`. An unavailable
     * authority makes the operation unavailable instead of sending a second
     * protocol.
     */
    readonly connectActions: Pick<
        HappyAgentConnection,
        | "archiveBot"
        | "archiveTask"
        | "archiveWorkspace"
        | "createBot"
        | "createSession"
        | "createTask"
        | "startHomeCard"
        | "createWorkspace"
        | "joinTask"
        | "leaveTask"
        | "sessionCreationWait"
        | "workspaceCreationWait"
        | "markSessionRead"
        | "renameGroup"
        | "reorderBot"
        | "reorderProject"
        | "reorderSession"
        | "reorderSubtask"
        | "reorderTask"
        | "reorderWorkspace"
        | "renameTask"
        | "renameWait"
        | "setBotAvatar"
        | "deleteBotAvatar"
        | "avatarWait"
        | "taskPrivacyWait"
        | "updateBot"
        | "setEffort"
        | "setPermissionMode"
        | "setServiceTier"
        | "setSessionArchived"
        | "stopRun"
        | "switchModel"
        | "sessionModeSaveWait"
        | "unarchiveTask"
        | "setTaskPrivate"
        | "setTaskSelfDestruct"
        | "deleteTask"
    > & {
        readonly projects: Pick<HappyAgentConnection["projects"], "archive" | "clone">;
    };
    /**
     * Terminal failures for mutations issued through `connectActions`. They
     * arrive here rather than as a rejected promise, because such a mutation is
     * accepted locally and can only fail later.
     */
    readonly connectMutationSubscribe: (
        listener: (rejection: MutationRejectedDelta) => void,
    ) => () => void;
    readonly output?: (event: HappyAgentSessionListOutput) => void;
    /**
     * The workspaces Surface chats are held in, each with its one agent. No
     * listing names them, so a Surface chat's workspace is accepted from here,
     * and for that agent alone.
     */
    readonly surfaceChatGroups?: HappyAgentSurfaceChatGroups;
    /**
     * The groups automata are held in. No listing names them, so each is
     * accepted from here for its whole tree, as a task's workspace is.
     */
    readonly automatonGroups?: HappyAgentAutomatonGroups;
    /**
     * The agents read by id that no listing holds, such as an archived subtask
     * a message links to. Each one's workspace is readable, and takes nothing
     * new once the agent is archived.
     */
    readonly agentsRead?: () => HappyAgentAgentTitlesSnapshot | undefined;
    /**
     * Where the reader's window layouts are kept, on Happy Cloud, whose tasks
     * and subtasks each draw one. Absent, no task or subtask keeps a layout.
     */
    readonly taskLayouts?: Pick<
        HappyAgentWorkspaceMemoryStore,
        "taskLayoutRead" | "taskLayoutWrite"
    >;
    /** A task is being made here; `made` settles as the host makes it or refuses. */
    readonly taskCreating?: (taskId: HappyAgentTaskId, made: Promise<unknown>) => void;
}

export interface HappyAgentSessionCatalogSnapshot {
    /** Opaque identity for incremental lineage, without retaining a predecessor snapshot. */
    readonly revision?: symbol;
    readonly catalog: HappyAgentProjectCatalog;
    readonly sessions: readonly HappyAgentSessionSummary[];
    /** The host's complete archived catalog in newest-archived-first presentation order. */
    readonly archivedSessions: readonly HappyAgentSessionSummary[];
    /** How this snapshot differs from the one its source handed out just before it, when known. */
    readonly changes?: HappyAgentSessionCatalogChanges;
    /** One project's contents, stated without listing the whole catalog. */
    group?(projectId: HappyAgentProjectId): HappyAgentSessionCatalogGroup | undefined;
}

/**
 * The projects one snapshot changed since the snapshot identified by `previous`.
 * Every other project is unchanged, and none was added, removed, or moved. A reader
 * holding that predecessor projects the changed groups alone; other readers rebuild.
 * Only its identity is carried here: owning the predecessor would retain all history.
 */
export interface HappyAgentSessionCatalogChanges {
    readonly previous: symbol;
    readonly projects: ReadonlySet<HappyAgentProjectId>;
}

export interface HappyAgentSessionCatalogSource {
    read(): Promise<HappyAgentSessionCatalogSnapshot>;
    subscribe(listener: () => void, onError: (error: unknown) => void): () => void;
    [Symbol.dispose](): void;
}

/**
 * Owns the local conversation catalog grouped by project: the host's projects
 * and worktrees are read together with the flat session list, already in the
 * host's presentation order — with archived sessions carried explicitly beside
 * the active set — and projected into project rows, keeping that order inside
 * each group and putting the most recently active project first. The
 * constructor opens nothing; the first subscriber triggers hydration and one
 * global-event subscription, and the last unsubscribe tears both down.
 *
 * Daemon global events are delivery hints only: receiving one schedules a
 * reconcile of the durable list rather than trusting the payload it carried, so
 * a dropped, reordered, or partial event can never leave a row that the daemon
 * does not actually have.
 */
export function happyAgentSessionListStoreCreate(
    deps: HappyAgentSessionListDeps,
): HappyAgentSessionListStore {
    const output = deps.output ?? (() => undefined);

    const NO_WORKTREE_CREATE_FAILURES: ReadonlyMap<HappyAgentWorktreeId, UserError> = new Map();
    const NO_PROJECT_CREATE_FAILURES: ReadonlyMap<HappyAgentProjectId, UserError> = new Map();
    const NO_SESSION_CREATE_FAILURES: ReadonlyMap<HappyAgentSessionId, UserError> = new Map();
    const NO_SUBTASK_FAILURES: ReadonlyMap<HappyAgentSessionId, HappyAgentSubtaskFailure> =
        new Map();
    const NO_BOT_FAILURES: ReadonlyMap<HappyAgentBotId, HappyAgentBotFailure> = new Map();
    const NO_BOTS_CREATING: readonly HappyAgentBotCreating[] = [];
    const NO_TASKS: readonly HappyAgentTask[] = [];
    const NO_TASK_FAILURES: ReadonlyMap<HappyAgentTaskId, HappyAgentTaskFailure> = new Map();
    const NO_TASKS_JOINING: ReadonlySet<HappyAgentTaskId> = new Set();

    const store = createStore<HappyAgentSessionListSnapshot>()(() => ({
        archivedSessions: [],
        botFailures: NO_BOT_FAILURES,
        bots: [],
        botsCreating: NO_BOTS_CREATING,
        catalogRevision: 0,
        chiefOfStaff: null,
        projectCreateFailures: NO_PROJECT_CREATE_FAILURES,
        projects: { type: "loading" },
        sessionCreateFailures: NO_SESSION_CREATE_FAILURES,
        subtaskFailures: NO_SUBTASK_FAILURES,
        taskDirectory: NO_TASKS,
        tasksArchived: NO_TASKS,
        taskFailures: NO_TASK_FAILURES,
        tasks: NO_TASKS,
        tasksJoining: NO_TASKS_JOINING,
        worktreeCreateFailures: NO_WORKTREE_CREATE_FAILURES,
    }));

    const EMPTY_CATALOG: HappyAgentProjectCatalog = {
        bots: [],
        chiefOfStaff: null,
        projects: [],
        tasks: [],
        worktrees: [],
    };

    /**
     * The durable rows this surface last reconciled, kept apart from the public
     * snapshot so a projection can be rebuilt without refetching and so
     * unchanged rows keep their references.
     */
    interface HappyAgentSessionListInternalState {
        readonly catalog: HappyAgentProjectCatalog;
        // Whether the catalog has ever been read. An empty catalog is not the
        // same claim as an unread one, and neither of them is permission:
        // before the first read nothing is known, and after it an id that is
        // not there has been withdrawn. Both refuse, and they say different
        // things.
        readonly catalogListed: boolean;
        /** The catalog read last applied, whose session list is this surface's own unless overridden. */
        readonly snapshot: HappyAgentSessionCatalogSnapshot | undefined;
        /**
         * This window's own session list while it differs from the snapshot's:
         * a pending archive or restore, a row read here, a row taken out ahead
         * of the host. `undefined` while the snapshot's list stands as it is.
         */
        readonly sessionsLocal: readonly HappyAgentSessionSummary[] | undefined;
        readonly archivedSessions: readonly HappyAgentSessionSummary[];
        /**
         * Counts the changes the authoritative reads have made to what this
         * list describes. An optimistic publication leaves it alone, so a
         * subscriber can tell "the host says this row is gone" from "this
         * store took a row out ahead of the host".
         */
        readonly catalogRevision: number;
        readonly optimisticProjectOrder: readonly HappyAgentProjectId[] | undefined;
        readonly optimisticWorkspaceOrders: ReadonlyMap<
            HappyAgentProjectId,
            readonly HappyAgentWorktreeId[]
        >;
        /**
         * The list as the last successful authoritative read described it, kept
         * apart from what is currently published because the published rows
         * also carry optimistic changes the host has not answered yet.
         * Comparing each read against this — rather than against the snapshot —
         * is what makes a removal the reader performed here still count as the
         * host's own answer when it is read back, while a read that changed
         * nothing counts as nothing.
         */
        readonly authoritativeProjects: readonly HappyAgentProjectGroup[] | undefined;
        readonly authoritativeArchivedSessions: readonly HappyAgentSessionSummary[] | undefined;
    }

    const internal = createStore<HappyAgentSessionListInternalState>()(() => ({
        archivedSessions: [],
        authoritativeArchivedSessions: undefined,
        authoritativeProjects: undefined,
        catalog: EMPTY_CATALOG,
        catalogListed: false,
        catalogRevision: 0,
        optimisticProjectOrder: undefined,
        optimisticWorkspaceOrders: new Map(),
        sessionsLocal: undefined,
        snapshot: undefined,
    }));

    /**
     * `referencesPreserve`, answering `next` itself when every reference it kept
     * is `next`'s, so the next read can be judged against it by identity.
     */
    const referencesSettle = <T>(previous: readonly T[], next: readonly T[]): readonly T[] => {
        const kept = referencesPreserve(previous, next);
        return kept !== previous &&
            kept.length === next.length &&
            kept.every((entry, index) => entry === next[index])
            ? next
            : kept;
    };

    /** The active sessions this surface lists, the snapshot's unless overridden here. */
    const sessionsOf = (
        state: HappyAgentSessionListInternalState = internal.getState(),
    ): readonly HappyAgentSessionSummary[] => state.sessionsLocal ?? state.snapshot?.sessions ?? [];

    /*
     * The snapshot's sessions by id, kept beside it so a lookup on every list
     * update does not walk the list. Patched with each changed snapshot, built
     * again on first use after any other one.
     */
    let sessionIndex: Map<HappyAgentSessionId, HappyAgentSessionSummary> | undefined;
    let sessionIndexOf: HappyAgentSessionCatalogSnapshot | undefined;

    const sessionFind = (sessionId: string): HappyAgentSessionSummary | undefined => {
        const state = internal.getState();
        if (state.sessionsLocal !== undefined)
            return state.sessionsLocal.find((candidate) => candidate.id === sessionId);
        const snapshot = state.snapshot;
        if (snapshot === undefined) return undefined;
        if (sessionIndex === undefined || sessionIndexOf !== snapshot) {
            sessionIndex = new Map(snapshot.sessions.map((session) => [session.id, session]));
            sessionIndexOf = snapshot;
        }
        return sessionIndex.get(sessionId as HappyAgentSessionId);
    };

    /** Brings the session index from `changes.previous` forward to `snapshot`. */
    const sessionIndexAdvance = (
        snapshot: HappyAgentSessionCatalogSnapshot,
        changes: HappyAgentSessionCatalogChanges,
    ): void => {
        const previous = sessionIndexOf;
        if (sessionIndex === undefined || previous?.revision !== changes.previous) {
            sessionIndex = undefined;
            sessionIndexOf = undefined;
            return;
        }
        const index = sessionIndex;
        // Every list's departures before any list's arrivals, so a session that
        // moved between two lists of the batch is not taken out after it arrived.
        const added: (readonly HappyAgentSessionSummary[])[] = [];
        const listReplace = (
            before: readonly HappyAgentSessionSummary[] | undefined,
            after: readonly HappyAgentSessionSummary[] | undefined,
        ): void => {
            if (before === after) return;
            for (const session of before ?? [])
                if (index.get(session.id) === session) index.delete(session.id);
            if (after !== undefined) added.push(after);
        };
        for (const projectId of changes.projects) {
            const before = previous.group?.(projectId);
            const after = snapshot.group?.(projectId);
            if (before === after) continue;
            listReplace(before?.sessions, after?.sessions);
            const worktrees = new Set([
                ...(before?.worktreeSessions.keys() ?? []),
                ...(after?.worktreeSessions.keys() ?? []),
            ]);
            for (const worktreeId of worktrees)
                listReplace(
                    before?.worktreeSessions.get(worktreeId),
                    after?.worktreeSessions.get(worktreeId),
                );
        }
        for (const list of added) for (const session of list) index.set(session.id, session);
        sessionIndexOf = snapshot;
    };

    /*
     * One projector for the list as published, another for the host's own
     * answer while local intents make the two differ. Each rebuilds only the
     * groups whose inputs changed since its own last projection.
     */
    const projectGroups = happyAgentProjectGroupsProjectorCreate();
    const authoritativeGroups = happyAgentProjectGroupsProjectorCreate();
    /**
     * The snapshot whose own lists `projectGroups` last projected, so the next
     * snapshot that names it as its previous one projects only what it changed.
     * Any other projection — of this window's own list — forgets it.
     */
    let projectedSnapshot: HappyAgentSessionCatalogSnapshot | undefined;
    /** What `authoritativeProjects` was last brought forward from. */
    let authoritativeProjectedLast: readonly HappyAgentProjectGroup[] | undefined;
    let authoritativeArchivedObserved: readonly HappyAgentSessionSummary[] | undefined;
    /** Projects this window's own lists, which no snapshot states. */
    const projectLocal = (
        catalog: HappyAgentProjectCatalog,
        sessions: readonly HappyAgentSessionSummary[],
    ): readonly HappyAgentProjectGroup[] => {
        projectedSnapshot = undefined;
        return projectGroups(catalog, sessions);
    };

    const listeners = new Set<() => void>();
    let active = false;
    let disposed = false;
    /** Tokens handed to catalog reads in the order they are issued. */
    let readSequence = 0;
    /**
     * The newest read token whose snapshot was actually applied here; nothing
     * older may write. It says a newer authoritative observation exists, so it
     * advances only when one really did land — never to cancel work.
     */
    let appliedSequence = 0;
    /**
     * Reads issued up to here have been retired by a stop and may no longer
     * write, whatever they come back with. Kept apart from `appliedSequence`
     * because retiring a read establishes nothing about the host: a retired read
     * still holds the only fresh answer its caller has.
     */
    let retiredSequence = 0;
    let reconciling = false;
    let reconcileAgain = false;
    let unsubscribeGlobal: (() => void) | undefined;
    let unsubscribeMutationRejections: (() => void) | undefined;
    let unsubscribeSurfaceChatGroups: (() => void) | undefined;
    let unsubscribeAutomatonGroups: (() => void) | undefined;
    // Mutations issued through `connectActions` and not yet refused, newest last.
    // The bound keeps a long-lived list from remembering every mutation it ever
    // made; a refusal that arrives after this many later ones is not worth the
    // memory to attribute.
    const pendingMutationIds = new Set<string>();
    /** Mutations whose own caller waits for the answer and shows a refusal itself. */
    const answeredMutationIds = new Set<string>();
    const pendingMutationOrder: string[] = [];
    interface SessionArchiveIntent {
        readonly archived: boolean;
        readonly mutationId: string;
        readonly summary?: HappyAgentSessionSummary;
    }
    const sessionArchiveIntents = new Map<HappyAgentSessionId, SessionArchiveIntent>();
    const sessionArchiveMutationIds = new Map<string, HappyAgentSessionId>();
    /** One unread mark of the host's: when it was made, and how much it counts, where known. */
    interface UnreadMark {
        readonly since: number | undefined;
        readonly count: number | undefined;
    }
    interface SessionReadIntent {
        readonly mutationId: string;
        /** The host's unread mark the reader cleared. */
        readonly cleared: UnreadMark;
    }
    const sessionReadIntents = new Map<string, SessionReadIntent>();
    const sessionReadMutationIds = new Map<string, string>();
    /** Mutations acting on one bot subtask, by mutation, so a refusal finds its task. */
    const subtaskMutations = new Map<
        string,
        { readonly sessionId: HappyAgentSessionId; readonly action: "archive" | "reorder" }
    >();
    /** Mutations acting on one task, by mutation, so a refusal finds its task. */
    const taskMutations = new Map<
        string,
        { readonly taskId: HappyAgentTaskId; readonly action: HappyAgentTaskFailure["action"] }
    >();
    /**
     * Tasks the reader left here, by the mutation leaving them. Each stays out of
     * the reader's list until the host's own catalog no longer lists the
     * membership, or the leave is refused.
     */
    const taskLeaves = new Map<HappyAgentTaskId, string>();
    /**
     * Tasks, bots and bot subtasks archived here, by the mutation archiving
     * them. Like a leave, each stays out of the lists until the host's catalog
     * no longer carries it as it was, or the archive is refused.
     */
    const taskArchives = new Map<HappyAgentTaskId, string>();
    /** Private tasks deleted here, by the mutation deleting them, held out as an archive is. */
    const taskDeletes = new Map<HappyAgentTaskId, string>();
    /**
     * Privacy the reader asked for here, by task, laid over the host's catalog
     * until it agrees or the ask is refused.
     */
    const taskPrivacyIntents = new Map<
        HappyAgentTaskId,
        { readonly mutationId: string; readonly private: boolean }
    >();
    /**
     * The self-destruct timer the reader last chose for each task here, and
     * the mutation still carrying it. Once the host has answered, the choice
     * stays only while the host's timer agrees with it being on or off.
     */
    const taskSelfDestructChoices = new Map<
        HappyAgentTaskId,
        { readonly mutationId: string | undefined; readonly choice: HappyAgentTaskSelfDestruct }
    >();
    const botArchives = new Map<HappyAgentBotId, string>();
    const subtaskArchives = new Map<HappyAgentSessionId, string>();
    /** Who waits on each pending leave or archive: `true` once the catalog agrees, `false` if refused. */
    const removalWaiters = new Map<string, ((taken: boolean) => void)[]>();
    const removalSettle = (mutationId: string, taken: boolean): void => {
        const waiting = removalWaiters.get(mutationId);
        removalWaiters.delete(mutationId);
        for (const waiter of waiting ?? []) waiter(taken);
    };
    /** A removal on its way, answered the way `removalWaiters` says. */
    const removalWait = (mutationId: string): Promise<boolean> =>
        new Promise((resolve) => {
            const waiting = removalWaiters.get(mutationId);
            if (waiting) waiting.push(resolve);
            else removalWaiters.set(mutationId, [resolve]);
        });
    /** Forgets the pending leave or archive one mutation made, wherever it is held. */
    const removalForget = (mutationId: string): void => {
        for (const pending of [
            taskLeaves,
            taskArchives,
            taskDeletes,
            botArchives,
            subtaskArchives,
        ] as Map<string, string>[])
            for (const [id, held] of pending) if (held === mutationId) pending.delete(id);
    };
    /** Tasks the reader asked to join, by the mutation joining them. */
    const taskJoins = new Map<HappyAgentTaskId, string>();
    /**
     * Tasks being brought back into the reader's list (`taskRestore`), with
     * what has been asked of the host so far: an unarchive while it was still
     * being archived, one once it was archived, and the join once active.
     */
    interface TaskRestore {
        archivingAsked: boolean;
        archivedAsked: boolean;
        joinAsked: boolean;
        readonly mutationIds: Set<string>;
    }
    const taskRestores = new Map<HappyAgentTaskId, TaskRestore>();
    /**
     * Asks the host to join the reader to an active task they are not in, once
     * however often it is asked, and answers the mutation on its way.
     */
    const taskJoinSend = (taskId: HappyAgentTaskId): string | undefined => {
        const task = internal.getState().catalog.tasks.find((entry) => entry.id === taskId);
        if (task === undefined || task.archived || task.membership !== undefined) return undefined;
        const pending = taskJoins.get(taskId);
        if (pending !== undefined) return pending;
        const mutationId = connectMutationTrack(deps.connectActions.joinTask(taskId));
        taskMutations.set(mutationId, { taskId, action: "join" });
        taskJoins.set(taskId, mutationId);
        publish();
        return mutationId;
    };

    /**
     * Takes each restore one step on from what the catalog says now. Asked
     * after the publication that showed it, never inside it, since every ask
     * publishes again.
     */
    const taskRestoresAdvance = (catalogTasks: readonly HappyAgentTask[]): void => {
        for (const [taskId, restore] of taskRestores) {
            const task = catalogTasks.find((entry) => entry.id === taskId);
            if (task === undefined || (!task.archived && task.membership !== undefined)) {
                taskRestores.delete(taskId);
                continue;
            }
            if (!task.archived) {
                if (restore.joinAsked) continue;
                restore.joinAsked = true;
                queueMicrotask(() => {
                    if (disposed || taskRestores.get(taskId) !== restore) return;
                    taskFailureWithdraw(taskId);
                    const joining = taskJoinSend(taskId);
                    if (joining !== undefined) restore.mutationIds.add(joining);
                });
                continue;
            }
            // A new archive after we started joining is a separate decision.
            if (!task.canArchive || restore.joinAsked) {
                taskRestores.delete(taskId);
                continue;
            }
            const phase = task.archiving === true ? "archivingAsked" : "archivedAsked";
            if (restore[phase]) continue;
            restore[phase] = true;
            queueMicrotask(() => {
                if (disposed || taskRestores.get(taskId) !== restore) return;
                const current = internal
                    .getState()
                    .catalog.tasks.find((entry) => entry.id === taskId);
                if (!current?.archived || current.archiving !== task.archiving) return;
                taskFailureWithdraw(taskId);
                // Stopping an archive is best effort. Its refusal, even a late
                // one, cannot cancel the request against the finished archive.
                if (current.archiving) {
                    deps.connectActions.unarchiveTask(taskId);
                    return;
                }
                const mutationId = connectMutationTrack(deps.connectActions.unarchiveTask(taskId));
                taskMutations.set(mutationId, { taskId, action: "unarchive" });
                restore.mutationIds.add(mutationId);
                publish();
            });
        }
    };
    /**
     * The reader's list as this window last arranged it, held over every read
     * until the host lists the same order or refuses the move.
     */
    let taskOrder: { readonly mutationId: string; readonly order: readonly string[] } | undefined;

    /**
     * A picture for a bot that the host has not served back yet. The row wears
     * the local copy meanwhile, so a bot made and given a face in one act has
     * the face from its first frame rather than a moment later.
     */
    interface BotAvatarIntent {
        /**
         * The mutation carrying the picture up. Absent while the bot itself is
         * still being made: the picture is decided before the host is asked,
         * and can only be sent once the host holds a bot to put it on.
         */
        readonly mutationId?: string;
        /**
         * The local copy, as a URL the row can draw without the host, or
         * `null` for a picture being taken away.
         */
        readonly avatar: { readonly url: string } | null;
    }
    const botAvatarIntents = new Map<HappyAgentBotId, BotAvatarIntent>();
    const botAvatarMutationIds = new Map<string, HappyAgentBotId>();
    /**
     * The latest picture the reader chose for each bot, while it is still
     * being read: a newer choice or a removal replaces it, and a slow read of
     * an older file then lands on nothing.
     */
    const botPictureChoices = new Map<HappyAgentBotId, Blob>();
    /**
     * Bots asked for and not yet listed, by their own id, in the order asked.
     * Published as `botsCreating` less any the catalog has since come to
     * carry, so the row is never shown twice.
     */
    const botCreations = new Map<HappyAgentBotId, HappyAgentBotCreating>();
    interface SessionRestoreWaiter {
        readonly resolve: (result: HappyAgentSessionRestoreResult) => void;
        stopObservation?: () => void;
    }
    const sessionRestoreWaiters = new Map<string, SessionRestoreWaiter>();
    interface ProjectArchiveWaiter {
        readonly projectId: HappyAgentProjectId;
        readonly resolve: (result: HappyAgentProjectArchiveResult) => void;
        stopObservation?: () => void;
    }
    const projectArchiveWaiters = new Map<string, ProjectArchiveWaiter>();
    interface WorktreeArchiveWaiter {
        readonly worktreeId: HappyAgentWorktreeId;
        readonly resolve: (result: HappyAgentWorktreeArchiveResult) => void;
        stopObservation?: () => void;
    }
    const worktreeArchiveWaiters = new Map<string, WorktreeArchiveWaiter>();
    const reorderMutations = new Map<
        string,
        | { readonly kind: "project"; readonly order: readonly HappyAgentProjectId[] }
        | {
              readonly kind: "workspace";
              readonly projectId: HappyAgentProjectId;
              readonly order: readonly HappyAgentWorktreeId[];
          }
    >();
    // Callers waiting for a freshly reserved worktree to be given its canonical
    // path. Settled from every reconcile, so the wait is driven by the host's
    // own catalog rather than by polling it. Each waiter keeps both halves: a
    // creation the host refuses, a checkout it could not prepare, a row it
    // withdrew, and disposal all have to end the wait, or the caller's action
    // never returns and its spinner never stops.
    interface HappyAgentWorktreeWaiter {
        readonly resolve: (worktree: HappyAgentWorktree) => void;
        readonly reject: (error: Error) => void;
        /** Whether the catalog has ever listed this worktree, so a later absence is a withdrawal. */
        listed: boolean;
    }
    /**
     * Several waits per worktree, not one.
     *
     * A workspace now takes work from the moment it is asked for, so two things
     * can be waiting on the same one at once — the composer's first message and
     * an agent's slot action, say. Holding a single waiter per id would let the
     * second arrival silently replace the first, and the intent it displaced
     * would never be consumed at all: no session, no message, no error, and a
     * promise pending for the life of the window.
     *
     * Every settlement takes its waiter out of this structure before calling it,
     * so an intent is acted on exactly once however many reconciles arrive.
     */
    const worktreeWaiters = new Map<HappyAgentWorktreeId, HappyAgentWorktreeWaiter[]>();
    /**
     * Callers waiting for a bot the host has answered for to be listed here.
     * The connection announces a made bot to the catalog source in the same
     * call stack as its answer, so the read that lists it is already on its
     * way; the wait is only for that read to land. Settled from every
     * reconcile, like a worktree's, and ended by disposal.
     */
    interface HappyAgentBotWaiter {
        readonly resolve: () => void;
        readonly reject: (error: Error) => void;
    }
    const botWaiters = new Map<HappyAgentBotId, HappyAgentBotWaiter[]>();
    /** Takes every waiter on one worktree out of the registry, ready to settle. */
    const worktreeWaitersTake = (
        worktreeId: HappyAgentWorktreeId,
    ): readonly HappyAgentWorktreeWaiter[] => {
        const waiting = worktreeWaiters.get(worktreeId);
        if (!waiting) return [];
        worktreeWaiters.delete(worktreeId);
        return waiting;
    };

    /** Ends every wait on one worktree with a reason. */
    const worktreeWaiterReject = (worktreeId: HappyAgentWorktreeId, message: string): void => {
        for (const waiter of worktreeWaitersTake(worktreeId)) waiter.reject(new Error(message));
    };

    const projectArchiveSettle = (
        mutationId: string,
        result: HappyAgentProjectArchiveResult,
    ): void => {
        const waiter = projectArchiveWaiters.get(mutationId);
        if (waiter === undefined) return;
        projectArchiveWaiters.delete(mutationId);
        pendingMutationIds.delete(mutationId);
        waiter.stopObservation?.();
        waiter.resolve(result);
    };

    const worktreeArchiveSettle = (
        mutationId: string,
        result: HappyAgentWorktreeArchiveResult,
    ): void => {
        const waiter = worktreeArchiveWaiters.get(mutationId);
        if (waiter === undefined) return;
        worktreeArchiveWaiters.delete(mutationId);
        pendingMutationIds.delete(mutationId);
        waiter.stopObservation?.();
        waiter.resolve(result);
    };

    const sessionRestoreSettle = (
        mutationId: string,
        result: HappyAgentSessionRestoreResult,
    ): void => {
        const waiter = sessionRestoreWaiters.get(mutationId);
        if (waiter === undefined) return;
        sessionRestoreWaiters.delete(mutationId);
        pendingMutationIds.delete(mutationId);
        waiter.stopObservation?.();
        waiter.resolve(result);
    };

    const projectArchivesConfirmAbsent = (): void => {
        for (const [mutationId, waiter] of projectArchiveWaiters) {
            if (
                !internal
                    .getState()
                    .catalog.projects.some((project) => project.id === waiter.projectId)
            ) {
                projectArchiveSettle(mutationId, { type: "archived" });
            }
        }
    };

    const worktreeArchivesConfirmAbsent = (): void => {
        for (const [mutationId, waiter] of worktreeArchiveWaiters) {
            if (
                !internal
                    .getState()
                    .catalog.worktrees.some((worktree) => worktree.id === waiter.worktreeId)
            ) {
                worktreeArchiveSettle(mutationId, { type: "archived" });
            }
        }
    };

    /** Keeps a local archive/restore visible until an authoritative read confirms it. */
    const sessionArchiveIntentsApply = (
        sessions: readonly HappyAgentSessionSummary[],
        archivedSessions: readonly HappyAgentSessionSummary[],
    ): {
        readonly sessions: readonly HappyAgentSessionSummary[];
        readonly archivedSessions: readonly HappyAgentSessionSummary[];
    } => {
        if (sessionArchiveIntents.size === 0) return { sessions, archivedSessions };
        let active = [...sessions];
        let archived = [...archivedSessions];
        for (const [sessionId, intent] of sessionArchiveIntents) {
            const activeSummary = active.find((session) => session.id === sessionId);
            const archivedSummary = archived.find((session) => session.id === sessionId);
            if (
                (intent.archived && archivedSummary !== undefined) ||
                (!intent.archived && activeSummary !== undefined)
            ) {
                sessionArchiveIntents.delete(sessionId);
                sessionArchiveMutationIds.delete(intent.mutationId);
                pendingMutationIds.delete(intent.mutationId);
                if (!intent.archived) sessionRestoreSettle(intent.mutationId, { type: "restored" });
                continue;
            }
            const summary = activeSummary ?? archivedSummary ?? intent.summary;
            active = active.filter((session) => session.id !== sessionId);
            archived = archived.filter((session) => session.id !== sessionId);
            if (summary === undefined) continue;
            if (intent.archived) archived.unshift(summary);
            else active.push(summary);
        }
        return { sessions: active, archivedSessions: archived };
    };

    /**
     * Lays each pending local picture over the host's bots. An intent is
     * settled only by its own mutation's answer (`botAvatarAwait`), never by
     * what the host happens to hold: an earlier change's answer arriving
     * while a later one is on its way must not take the later one off.
     */
    const botAvatarIntentsApply = (bots: readonly HappyAgentBot[]): readonly HappyAgentBot[] => {
        if (botAvatarIntents.size === 0) return bots;
        let changed = false;
        const applied = bots.map((bot) => {
            const intent = botAvatarIntents.get(bot.id);
            if (intent === undefined) return bot;
            changed = true;
            if (intent.avatar !== null) return { ...bot, avatar: intent.avatar };
            const { avatar: _removed, ...bare } = bot;
            return bare;
        });
        return changed ? applied : bots;
    };

    /**
     * The rows still being made, less any the catalog has come to list. A bot
     * the host lists has arrived; its creation row is dropped in the same
     * publication so the two never stand together.
     */
    const botsCreatingProject = (
        bots: readonly HappyAgentBot[],
        previous: readonly HappyAgentBotCreating[],
    ): readonly HappyAgentBotCreating[] => {
        if (botCreations.size === 0) return NO_BOTS_CREATING;
        for (const bot of bots) botCreations.delete(bot.id);
        if (botCreations.size === 0) return NO_BOTS_CREATING;
        const next = [...botCreations.values()];
        return next.length === previous.length &&
            next.every((row, index) => row === previous[index])
            ? previous
            : next;
    };

    /** Drops one pending local picture; the next read shows what the host actually holds. */
    const botAvatarIntentWithdraw = (mutationId: string): boolean => {
        const botId = botAvatarMutationIds.get(mutationId);
        botAvatarMutationIds.delete(mutationId);
        if (botId === undefined || botAvatarIntents.get(botId)?.mutationId !== mutationId)
            return false;
        botAvatarIntents.delete(botId);
        return true;
    };

    /**
     * Takes a sent picture's local copy off once the host has taken it. The
     * connection adopts the host's bot before this answer resolves, so the
     * reconcile it starts reads the host's own picture. A refusal is the
     * rejection path's (`mutationRejected`) to report.
     */
    const botAvatarAwait = (botId: HappyAgentBotId, mutationId: string): void => {
        deps.connectActions.avatarWait(mutationId).then(
            () => {
                if (disposed || botAvatarIntents.get(botId)?.mutationId !== mutationId) return;
                botAvatarIntents.delete(botId);
                botAvatarMutationIds.delete(mutationId);
                pendingMutationIds.delete(mutationId);
                void reconcile();
            },
            () => undefined,
        );
    };

    /**
     * Names this window gave tasks and bots that the host has not listed yet,
     * by the task's or bot's id. Each is laid over every catalog read until a
     * read carries it, so a read taken before the rename landed never puts the
     * old name back for a frame; a refusal takes it off. Once the host has
     * answered, a read with neither this name nor the one before it carries a
     * later rename, someone else's or the host's own spelling, and wins.
     */
    interface NameIntent {
        readonly name: string;
        readonly mutationId: string;
        /** The host's name when this one was given. */
        readonly was: string | undefined;
        readonly answered?: true;
    }
    const nameIntents = new Map<string, NameIntent>();
    const nameIntentSet = (
        kind: "tasks" | "bots",
        id: string,
        name: string,
        mutationId: string,
    ): void => {
        const rows: readonly { readonly id: string; readonly name: string }[] =
            internal.getState().catalog[kind];
        const held = nameIntents.get(id);
        const was = held === undefined ? rows.find((row) => row.id === id)?.name : held.was;
        nameIntents.set(id, { name, mutationId, was });
    };
    /** The host took a rename, so what it lists from now on is no older than it. */
    const nameIntentAnswered = (mutationId: string): void => {
        for (const [id, intent] of nameIntents)
            if (intent.mutationId === mutationId) {
                nameIntents.set(id, { ...intent, answered: true });
                if (!disposed) void reconcile();
            }
    };
    const nameIntentsApply = <Row extends { readonly id: string; readonly name: string }>(
        rows: readonly Row[],
    ): readonly Row[] => {
        if (nameIntents.size === 0) return rows;
        let changed = false;
        const applied = rows.map((row) => {
            const intent = nameIntents.get(row.id);
            if (intent === undefined) return row;
            if (row.name === intent.name || (intent.answered === true && row.name !== intent.was)) {
                nameIntents.delete(row.id);
                return row;
            }
            changed = true;
            return { ...row, name: intent.name };
        });
        return changed ? applied : rows;
    };
    /**
     * The catalog's Chief of Staff, wearing a rename sent here that the host has
     * not stated yet; `previous` while it says the same.
     */
    const chiefOfStaffProject = (
        previous: HappyAgentChiefOfStaff | null,
        listed: HappyAgentChiefOfStaff | null,
    ): HappyAgentChiefOfStaff | null => {
        const intent = listed === null ? undefined : nameIntents.get(listed.botId);
        const next =
            listed === null || intent === undefined ? listed : { ...listed, name: intent.name };
        return previous !== null &&
            next !== null &&
            previous.botId === next.botId &&
            previous.name === next.name
            ? previous
            : next;
    };
    /** Drops one rename's intent, if it is still the latest for its row. */
    const nameIntentWithdraw = (mutationId: string): void => {
        for (const [id, intent] of nameIntents)
            if (intent.mutationId === mutationId) nameIntents.delete(id);
    };
    /**
     * Renames a task or a bot in place and sends it: the row wears the name at
     * once, and the answer says whether the host took it.
     */
    const nameSave = async (
        kind: "tasks" | "bots",
        id: string,
        name: string,
        send: () => string,
    ): Promise<boolean> => {
        const mutationId = await mutate(async () => {
            const rows: readonly { readonly id: string }[] = internal.getState().catalog[kind];
            if (!rows.some((row) => row.id === id)) return undefined;
            if (kind === "tasks") taskFailureWithdraw(id as HappyAgentTaskId);
            const sent = connectMutationTrack(send());
            nameIntentSet(kind, id, name, sent);
            internal.setState((state) => ({
                catalog:
                    kind === "tasks"
                        ? { ...state.catalog, tasks: nameIntentsApply(state.catalog.tasks) }
                        : { ...state.catalog, bots: nameIntentsApply(state.catalog.bots) },
            }));
            publish();
            return sent;
        });
        if (mutationId === undefined) return false;
        return deps.connectActions.renameWait(mutationId).then(
            () => {
                nameIntentAnswered(mutationId);
                return true;
            },
            () => false,
        );
    };

    /**
     * Sibling orders of bot subtasks this window moved and the host has not yet
     * echoed, keyed by the parent's conversation — the bot's own or a task's.
     * Each is laid over every catalog read until the host's tree lists the
     * same order, and dropped when the move it belongs to is refused.
     */
    const subtaskOrders = new Map<
        string,
        { readonly mutationId: string; readonly order: readonly string[] }
    >();

    /** Acting on a task again withdraws the reason its last act was refused. */
    const subtaskFailureWithdraw = (sessionId: HappyAgentSessionId): void => {
        const { subtaskFailures } = store.getState();
        if (!subtaskFailures.has(sessionId)) return;
        const failures = new Map(subtaskFailures);
        failures.delete(sessionId);
        store.setState({ ...store.getState(), subtaskFailures: failures });
    };

    /** Archiving a bot again withdraws the reason its last archive was refused. */
    const botFailureWithdraw = (botId: HappyAgentBotId): void => {
        const { botFailures } = store.getState();
        if (!botFailures.has(botId)) return;
        const failures = new Map(botFailures);
        failures.delete(botId);
        store.setState({ ...store.getState(), botFailures: failures });
    };

    /** The conversation whose children `sessionId` is listed among. */
    const subtaskParentFind = (
        bots: readonly HappyAgentSubtaskRoot[],
        sessionId: string,
    ): string | undefined => {
        const visit = (
            tasks: readonly HappyAgentBotSubtask[],
            parentId: string,
        ): string | undefined => {
            for (const task of tasks) {
                if (task.conversation.id === sessionId) return parentId;
                const found = visit(task.subtasks, task.conversation.id);
                if (found !== undefined) return found;
            }
            return undefined;
        };
        for (const bot of bots) {
            const found = visit(bot.subtasks, bot.conversation.id);
            if (found !== undefined) return found;
        }
        return undefined;
    };

    /** The children of one parent conversation, as the tree lists them. */
    const subtaskSiblingsFind = (
        bots: readonly HappyAgentSubtaskRoot[],
        parentId: string,
    ): readonly HappyAgentBotSubtask[] | undefined => {
        const visit = (
            tasks: readonly HappyAgentBotSubtask[],
        ): readonly HappyAgentBotSubtask[] | undefined => {
            for (const task of tasks) {
                if (task.conversation.id === parentId) return task.subtasks;
                const found = visit(task.subtasks);
                if (found !== undefined) return found;
            }
            return undefined;
        };
        for (const bot of bots) {
            if (bot.conversation.id === parentId) return bot.subtasks;
            const found = visit(bot.subtasks);
            if (found !== undefined) return found;
        }
        return undefined;
    };

    /**
     * Keeps a chat the reader cleared read until the host lists it read too.
     * Clearing several chats sends one mark each, and the read that follows
     * the first answer would otherwise lay the others' dots back down until
     * their own answers arrived.
     */
    const sessionReadIntentWithdraw = (mutationId: string): void => {
        const sessionId = sessionReadMutationIds.get(mutationId);
        if (sessionId === undefined) return;
        sessionReadMutationIds.delete(mutationId);
        pendingMutationIds.delete(mutationId);
        if (sessionReadIntents.get(sessionId)?.mutationId === mutationId)
            sessionReadIntents.delete(sessionId);
    };
    /** Whether a pending read still covers what the host now marks unread; `undefined` is read. */
    const sessionReadIntentHolds = (sessionId: string, mark: UnreadMark | undefined): boolean => {
        const intent = sessionReadIntents.get(sessionId);
        if (intent === undefined) return false;
        // Read on the host, or marked or written to again since: either way the
        // host's answer is the one to show.
        if (
            mark === undefined ||
            (mark.since ?? 0) > (intent.cleared.since ?? 0) ||
            (mark.count ?? 0) > (intent.cleared.count ?? 0)
        ) {
            sessionReadIntentWithdraw(intent.mutationId);
            return false;
        }
        return true;
    };
    const sessionReadIntentsApply = (
        sessions: readonly HappyAgentSessionSummary[],
    ): readonly HappyAgentSessionSummary[] => {
        if (sessionReadIntents.size === 0) return sessions;
        let changed = false;
        const applied = sessions.map((session) => {
            if (!sessionReadIntentHolds(session.id, sessionUnreadMark(session))) return session;
            changed = true;
            return sessionReadLocally(session);
        });
        return changed ? applied : sessions;
    };
    const conversationReadIntentsApply = <
        Root extends HappyAgentSubtaskRoot & {
            readonly conversation: HappyAgentBot["conversation"];
        },
    >(
        roots: readonly Root[],
    ): readonly Root[] => {
        if (sessionReadIntents.size === 0) return roots;
        const conversationApply = (conversation: ConversationSummary): ConversationSummary =>
            sessionReadIntentHolds(conversation.id, conversationUnreadMark(conversation))
                ? conversationReadLocally(conversation)
                : conversation;
        const tasksApply = (
            tasks: readonly HappyAgentBotSubtask[],
        ): readonly HappyAgentBotSubtask[] => {
            let changed = false;
            const next = tasks.map((task) => {
                const subtasks = tasksApply(task.subtasks);
                const conversation = conversationApply(task.conversation);
                if (subtasks === task.subtasks && conversation === task.conversation) return task;
                changed = true;
                return { ...task, subtasks, conversation };
            });
            return changed ? next : tasks;
        };
        let changed = false;
        const next = roots.map((root) => {
            const subtasks = tasksApply(root.subtasks);
            const conversation = conversationApply(root.conversation);
            if (subtasks === root.subtasks && conversation === root.conversation) return root;
            changed = true;
            return { ...root, subtasks, conversation };
        });
        return changed ? next : roots;
    };
    const sessionUnreadMark = (session: HappyAgentSessionSummary): UnreadMark | undefined =>
        session.unreadReason === undefined
            ? undefined
            : { since: session.unreadSince, count: session.unreadCount };
    const conversationUnreadMark = (conversation: ConversationSummary): UnreadMark | undefined =>
        conversation.unread === true
            ? { since: conversation.unreadSince, count: conversation.unreadCount }
            : undefined;
    /**
     * Marks a chat read on the host, holding the mark it clears read here until the host agrees.
     * A read of a chat with no mark, which only says how far the reader is, holds nothing: it
     * would hide the next mark the host makes.
     */
    const sessionReadSend = (
        sessionId: string,
        mark: UnreadMark | undefined,
        readThrough?: string,
    ): void => {
        const mutationId = connectMutationTrack(
            deps.connectActions.markSessionRead(sessionId, readThrough),
        );
        const previous = sessionReadIntents.get(sessionId);
        // A mark already cleared here shows read, and is still the one to hold.
        const cleared = mark ?? previous?.cleared;
        if (cleared === undefined) return;
        if (previous !== undefined) sessionReadMutationIds.delete(previous.mutationId);
        sessionReadIntents.set(sessionId, { mutationId, cleared });
        sessionReadMutationIds.set(mutationId, sessionId);
    };

    /** Lays each pending sibling order over the host's tree, settling the ones it now lists. */
    const subtaskOrdersApply = <Root extends HappyAgentSubtaskRoot>(
        bots: readonly Root[],
    ): readonly Root[] => {
        if (subtaskOrders.size === 0) return bots;
        const arrange = (
            parentId: string,
            tasks: readonly HappyAgentBotSubtask[],
        ): readonly HappyAgentBotSubtask[] => {
            let children = tasks;
            const pending = subtaskOrders.get(parentId);
            if (pending !== undefined) {
                const listed = tasks.map((task) => ({ id: task.conversation.id, task }));
                if (orderListed(listed, pending.order)) subtaskOrders.delete(parentId);
                else children = orderWithin(listed, pending.order).map(({ task }) => task);
            }
            let changed = children !== tasks;
            const next = children.map((task) => {
                const subtasks = arrange(task.conversation.id, task.subtasks);
                if (subtasks === task.subtasks) return task;
                changed = true;
                return { ...task, subtasks };
            });
            return changed ? next : tasks;
        };
        let changed = false;
        const next = bots.map((bot) => {
            const subtasks = arrange(bot.conversation.id, bot.subtasks);
            if (subtasks === bot.subtasks) return bot;
            changed = true;
            return { ...bot, subtasks };
        });
        return changed ? next : bots;
    };

    const orderByIds = <T extends { readonly id: string }>(
        entries: readonly T[],
        order: readonly string[],
    ): readonly T[] => {
        const position = new Map(order.map((id, index) => [id, index]));
        return entries
            .map((entry, index) => ({ entry, index }))
            .sort(
                (left, right) =>
                    (position.get(left.entry.id) ?? order.length + left.index) -
                    (position.get(right.entry.id) ?? order.length + right.index),
            )
            .map(({ entry }) => entry);
    };

    /**
     * `entries` with the ones `order` names in that order, each taking the
     * place of one of them as the host lists it; every other entry keeps the
     * place the host gave it.
     */
    const orderWithin = <T extends { readonly id: string }>(
        entries: readonly T[],
        order: readonly string[],
    ): readonly T[] => {
        const held = new Set(order);
        const arranged = orderByIds(
            entries.filter((entry) => held.has(entry.id)),
            order,
        );
        let next = 0;
        return entries.map((entry) => (held.has(entry.id) ? arranged[next++]! : entry));
    };

    const orderMatches = (
        entries: readonly { readonly id: string }[],
        expected: readonly string[],
    ): boolean =>
        entries.length === expected.length &&
        entries.every((entry, index) => entry.id === expected[index]);

    /**
     * Whether the host lists what a move arranged in the move's order. Judged among the rows
     * it arranged that are still there: one listed since is the host's to place, and one gone
     * since has no place, so neither keeps the move from settling.
     */
    const orderListed = (
        entries: readonly { readonly id: string }[],
        order: readonly string[],
    ): boolean => {
        const arranged = new Set(order);
        const present = new Set(entries.map((entry) => entry.id));
        return orderMatches(
            entries.filter((entry) => arranged.has(entry.id)),
            order.filter((id) => present.has(id)),
        );
    };

    const optimisticOrderApply = (
        projected: readonly HappyAgentProjectGroup[],
    ): readonly HappyAgentProjectGroup[] => {
        const { optimisticProjectOrder, optimisticWorkspaceOrders } = internal.getState();
        if (optimisticProjectOrder === undefined && optimisticWorkspaceOrders.size === 0)
            return projected;
        const arranged = projected.map((project) => {
            const order = optimisticWorkspaceOrders.get(project.id);
            if (order === undefined) return project;
            return { ...project, worktrees: orderWithin(project.worktrees, order) };
        });
        return optimisticProjectOrder === undefined
            ? arranged
            : orderWithin(arranged, optimisticProjectOrder);
    };

    const optimisticOrdersConfirm = (projected: readonly HappyAgentProjectGroup[]): void => {
        const { optimisticProjectOrder, optimisticWorkspaceOrders } = internal.getState();
        if (optimisticProjectOrder === undefined && optimisticWorkspaceOrders.size === 0) return;
        let nextProjectOrder = optimisticProjectOrder;
        if (
            optimisticProjectOrder !== undefined &&
            orderListed(projected, optimisticProjectOrder)
        ) {
            nextProjectOrder = undefined;
            for (const [mutationId, target] of reorderMutations)
                if (target.kind === "project") reorderMutations.delete(mutationId);
        }
        let nextWorkspaceOrders:
            | Map<HappyAgentProjectId, readonly HappyAgentWorktreeId[]>
            | undefined;
        for (const project of projected) {
            const expected = optimisticWorkspaceOrders.get(project.id);
            if (expected === undefined || !orderListed(project.worktrees, expected)) continue;
            nextWorkspaceOrders ??= new Map(optimisticWorkspaceOrders);
            nextWorkspaceOrders.delete(project.id);
            for (const [mutationId, target] of reorderMutations)
                if (target.kind === "workspace" && target.projectId === project.id)
                    reorderMutations.delete(mutationId);
        }
        if (nextProjectOrder !== optimisticProjectOrder || nextWorkspaceOrders !== undefined)
            internal.setState({
                optimisticProjectOrder: nextProjectOrder,
                ...(nextWorkspaceOrders === undefined
                    ? {}
                    : { optimisticWorkspaceOrders: nextWorkspaceOrders }),
            });
    };

    /** Each root with the bot subtasks archived here taken out of its tree, at any depth. */
    const subtaskArchivesApply = <Root extends HappyAgentSubtaskRoot>(
        roots: readonly Root[],
    ): readonly Root[] => {
        if (subtaskArchives.size === 0) return roots;
        const prune = (tasks: readonly HappyAgentBotSubtask[]): readonly HappyAgentBotSubtask[] => {
            let changed = false;
            const kept = tasks.flatMap((task) => {
                if (subtaskArchives.has(task.conversation.id as HappyAgentSessionId)) {
                    changed = true;
                    return [];
                }
                const subtasks = prune(task.subtasks);
                if (subtasks === task.subtasks) return [task];
                changed = true;
                return [{ ...task, subtasks }];
            });
            return changed ? kept : tasks;
        };
        let changed = false;
        const next = roots.map((root) => {
            const subtasks = prune(root.subtasks);
            if (subtasks === root.subtasks) return root;
            changed = true;
            return { ...root, subtasks };
        });
        return changed ? next : roots;
    };

    /**
     * Bots and bot subtasks archived here, laid over the host's catalog. An
     * archive is settled the moment the catalog no longer lists what it took.
     */
    const botsProject = (catalog: HappyAgentProjectCatalog): readonly HappyAgentBot[] => {
        for (const [botId, mutationId] of botArchives)
            if (!catalog.bots.some((bot) => bot.id === botId)) {
                botArchives.delete(botId);
                pendingMutationIds.delete(mutationId);
                removalSettle(mutationId, true);
            }
        if (subtaskArchives.size > 0) {
            const listed = new Set(
                happyAgentBotSubtasks(subtaskRoots(catalog)).map((task) => task.conversation.id),
            );
            for (const [sessionId, mutationId] of subtaskArchives)
                if (!listed.has(sessionId)) {
                    subtaskArchives.delete(sessionId);
                    subtaskMutations.delete(mutationId);
                    pendingMutationIds.delete(mutationId);
                    removalSettle(mutationId, true);
                }
        }
        const bots =
            botArchives.size === 0
                ? catalog.bots
                : catalog.bots.filter((bot) => !botArchives.has(bot.id));
        return subtaskArchivesApply(bots);
    };

    /**
     * The three task lists depend only on the immutable catalog array. A project-session
     * update keeps that array, so it must not filter/sort all tasks or deep-compare the
     * resulting lists again. Local intents are applied below, never stored in this cache.
     */
    let taskCatalogLists:
        | {
              readonly source: readonly HappyAgentTask[];
              readonly joined: readonly HappyAgentTask[];
              readonly joinedPositions: readonly number[];
              readonly browsable: readonly HappyAgentTask[];
              readonly archived: readonly HappyAgentTask[];
          }
        | undefined;

    /**
     * The reader's tasks with the privacy they asked for here and the timer
     * they last chose laid over the host's. A choice the host's timer no
     * longer agrees with, once its answer is in, is let go.
     */
    const taskPrivacyApply = (tasks: readonly HappyAgentTask[]): readonly HappyAgentTask[] => {
        if (taskPrivacyIntents.size === 0 && taskSelfDestructChoices.size === 0) return tasks;
        return tasks.map((task) => {
            const intent = taskPrivacyIntents.get(task.id);
            let held = taskSelfDestructChoices.get(task.id);
            if (
                held !== undefined &&
                held.mutationId === undefined &&
                (held.choice === "off") !== (task.selfDestructAt === undefined)
            ) {
                taskSelfDestructChoices.delete(task.id);
                held = undefined;
            }
            if (intent === undefined && held === undefined) return task;
            const { private: _private, ...rest } = task;
            const isPrivate = intent?.private ?? task.private === true;
            return {
                ...rest,
                ...(isPrivate ? { private: true as const } : {}),
                ...(held === undefined ? {} : { selfDestructChoice: held.choice }),
            };
        });
    };

    /**
     * The reader's list and the browsable directory, with this window's pending
     * leaves and moves laid over the host's catalog. Each pending act is settled
     * here the moment the catalog agrees with it, so it never outlives the
     * answer it was waiting for.
     */
    const tasksProject = (
        catalogTasks: readonly HappyAgentTask[],
    ): {
        readonly tasks: readonly HappyAgentTask[];
        readonly taskDirectory: readonly HappyAgentTask[];
        readonly tasksArchived: readonly HappyAgentTask[];
    } => {
        if (taskRestores.size > 0) taskRestoresAdvance(catalogTasks);
        for (const [taskId, mutationId] of taskLeaves) {
            const task = catalogTasks.find((candidate) => candidate.id === taskId);
            if (task?.membership === undefined) {
                taskLeaves.delete(taskId);
                taskMutations.delete(mutationId);
                pendingMutationIds.delete(mutationId);
                removalSettle(mutationId, true);
            }
        }
        for (const [taskId, mutationId] of taskArchives) {
            const task = catalogTasks.find((candidate) => candidate.id === taskId);
            if (task === undefined || task.archived) {
                taskArchives.delete(taskId);
                taskMutations.delete(mutationId);
                pendingMutationIds.delete(mutationId);
                removalSettle(mutationId, true);
            }
        }
        for (const [taskId, mutationId] of taskDeletes) {
            if (!catalogTasks.some((candidate) => candidate.id === taskId)) {
                taskDeletes.delete(taskId);
                taskMutations.delete(mutationId);
                pendingMutationIds.delete(mutationId);
                removalSettle(mutationId, true);
            }
        }
        for (const [taskId, intent] of taskPrivacyIntents) {
            const task = catalogTasks.find((candidate) => candidate.id === taskId);
            if (task === undefined || (task.private === true) === intent.private) {
                taskPrivacyIntents.delete(taskId);
                taskMutations.delete(intent.mutationId);
                pendingMutationIds.delete(intent.mutationId);
            }
        }
        for (const [taskId, held] of taskSelfDestructChoices) {
            const task = catalogTasks.find((candidate) => candidate.id === taskId);
            if (task === undefined) taskSelfDestructChoices.delete(taskId);
            else if (
                held.mutationId !== undefined &&
                (held.choice === "off") === (task.selfDestructAt === undefined)
            ) {
                taskMutations.delete(held.mutationId);
                pendingMutationIds.delete(held.mutationId);
                taskSelfDestructChoices.set(taskId, { mutationId: undefined, choice: held.choice });
            }
        }
        for (const [taskId, mutationId] of taskJoins) {
            const task = catalogTasks.find((candidate) => candidate.id === taskId);
            if (task === undefined || task.membership !== undefined) {
                taskJoins.delete(taskId);
                taskMutations.delete(mutationId);
                pendingMutationIds.delete(mutationId);
            }
        }
        if (taskCatalogLists?.source !== catalogTasks) {
            const previous = taskCatalogLists;
            let joined: readonly HappyAgentTask[];
            let joinedPositions: readonly number[];
            // Metadata and conversation updates cannot change membership order. Reuse
            // its source positions only while every partition/sort input is unchanged.
            if (
                previous !== undefined &&
                previous.source.length === catalogTasks.length &&
                catalogTasks.every((task, index) => {
                    const before = previous.source[index]!;
                    return (
                        task === before ||
                        (task.id === before.id &&
                            task.archived === before.archived &&
                            task.membership?.orderKey === before.membership?.orderKey)
                    );
                })
            ) {
                joinedPositions = previous.joinedPositions;
                joined = joinedPositions.map((position) => catalogTasks[position]!);
            } else {
                joined = happyAgentTasksJoined(catalogTasks);
                const positions = new Map(catalogTasks.map((task, index) => [task, index]));
                joinedPositions = joined.map((task) => positions.get(task)!);
            }
            taskCatalogLists = {
                source: catalogTasks,
                joined,
                joinedPositions,
                browsable: happyAgentTasksBrowsable(catalogTasks),
                archived: happyAgentTasksArchived(catalogTasks),
            };
        }
        const listed = taskPrivacyApply(taskCatalogLists.joined);
        let joined = subtaskArchivesApply(
            taskLeaves.size === 0 && taskArchives.size === 0 && taskDeletes.size === 0
                ? listed
                : listed.filter(
                      (task) =>
                          !taskLeaves.has(task.id) &&
                          !taskArchives.has(task.id) &&
                          !taskDeletes.has(task.id),
                  ),
        );
        if (taskOrder !== undefined) {
            // One joined since the move (a task an agent made for the reader,
            // say) must not be pushed below everything it arranged.
            if (orderListed(joined, taskOrder.order)) {
                taskMutations.delete(taskOrder.mutationId);
                taskOrder = undefined;
            } else joined = orderWithin(joined, taskOrder.order);
        }
        return {
            tasks: joined,
            taskDirectory: taskCatalogLists.browsable,
            tasksArchived: taskCatalogLists.archived,
        };
    };

    /** Keeps each unchanged row's previous object, and the previous list when nothing moved. */
    const tasksPreserve = <Row extends { readonly id: string }>(
        previous: readonly Row[],
        next: readonly Row[],
    ): readonly Row[] => {
        if (previous === next) return previous;
        // Most catalog updates replace a few rows without moving them. Match those
        // unique entity IDs in place; build an index only if a row actually moved.
        let byId: Map<string, Row> | undefined;
        let changed = previous.length !== next.length;
        let merged: Row[] | undefined;
        for (let index = 0; index < next.length; index += 1) {
            const task = next[index]!;
            let before: Row | undefined = previous[index];
            if (before?.id !== task.id) {
                byId ??= new Map(previous.map((row) => [row.id, row]));
                before = byId.get(task.id);
            }
            const kept = before !== undefined && deepEqual(before, task) ? before : task;
            if (kept !== previous[index]) changed = true;
            if (kept !== task) {
                merged ??= next.slice();
                merged[index] = kept;
            }
        }
        // Preserve the projector's array too when its rows already have the right identity.
        // Its next unchanged publication can then take the constant-time identity check.
        return changed ? (merged ?? next) : previous;
    };

    const tasksJoiningProject = (
        previous: ReadonlySet<HappyAgentTaskId>,
    ): ReadonlySet<HappyAgentTaskId> => {
        if (taskJoins.size === 0) return NO_TASKS_JOINING;
        if (
            previous.size === taskJoins.size &&
            [...taskJoins.keys()].every((id) => previous.has(id))
        )
            return previous;
        return new Set(taskJoins.keys());
    };

    /** The reader's layout of the window whose own agent is `agentId`; `null` is its plain chat. */
    const layoutOf = (agentId: string): HappyAgentTaskLayout | null =>
        deps.taskLayouts?.taskLayoutRead(agentId as HappyAgentSessionId) ?? null;
    /** What each entry and list was last laid as, by the catalog's own. */
    const laid = new WeakMap<object, object>();
    /** `next`, or what `source` was laid as last where that holds the very same entries. */
    const listLaid = <Entry>(
        source: readonly Entry[],
        next: readonly Entry[],
    ): readonly Entry[] => {
        const held = laid.get(source) as readonly Entry[] | undefined;
        if (
            held !== undefined &&
            held.length === next.length &&
            held.every((entry, at) => entry === next[at])
        )
            return held;
        laid.set(source, next);
        return next;
    };
    /**
     * `entry` with its subtasks laid, and its own layout where `ownAgentId`
     * names its window: the same object as last time while neither changed.
     */
    const entryLaid = <
        Entry extends HappyAgentSubtaskRoot & { readonly layout?: HappyAgentTaskLayout | null },
    >(
        entry: Entry,
        ownAgentId: string | undefined,
    ): Entry => {
        const subtasks = subtasksLaid(entry.subtasks);
        const layout = ownAgentId === undefined ? entry.layout : layoutOf(ownAgentId);
        const held = laid.get(entry) as Entry | undefined;
        if (held !== undefined && held.subtasks === subtasks && held.layout === layout) return held;
        const next = { ...entry, subtasks, ...(ownAgentId === undefined ? {} : { layout }) };
        laid.set(entry, next);
        return next;
    };
    const subtasksLaid = (
        tasks: readonly HappyAgentBotSubtask[],
    ): readonly HappyAgentBotSubtask[] =>
        listLaid(
            tasks,
            tasks.map((task) => entryLaid(task, task.conversation.id)),
        );
    /**
     * The bots or tasks with the reader's layouts laid on, a task's and every
     * subtask's at whatever depth, from what this machine keeps; a window
     * with none is its plain chat. An entry or list whose layouts did not
     * change is the very same object, so nothing else re-renders. Off Happy
     * Cloud nothing keeps a layout, and the catalog's own come back.
     */
    const layoutsLay = <Root extends HappyAgentSubtaskRoot>(
        roots: readonly Root[],
        own: boolean,
    ): readonly Root[] =>
        deps.taskLayouts === undefined
            ? roots
            : listLaid(
                  roots,
                  roots.map((root) => entryLaid(root, own ? root.conversation.id : undefined)),
              );
    /** Puts why a layout change was refused beside the target's layout. */
    const layoutFailureSet = (target: LayoutTarget, error: UserError): void => {
        const failure = { action: "layout", error } as const;
        store.setState(
            target.kind === "task"
                ? {
                      ...store.getState(),
                      taskFailures: new Map(store.getState().taskFailures).set(
                          target.taskId,
                          failure,
                      ),
                  }
                : {
                      ...store.getState(),
                      subtaskFailures: new Map(store.getState().subtaskFailures).set(
                          target.sessionId,
                          failure,
                      ),
                  },
        );
        publish();
    };
    /**
     * Keeps `layout` as the reader's layout of the target's window, normalised
     * around `ownAgentId`, the agent whose chat it always keeps. A layout the
     * same as the one drawn does nothing.
     */
    const layoutUpdate = (
        target: LayoutTarget,
        ownAgentId: HappyAgentSessionId,
        layout: HappyAgentTaskLayout | null,
    ): void => {
        if (deps.taskLayouts === undefined) return;
        // A layout keeps 64 tabs; one more is refused rather than dropping a
        // tab the reader has open.
        if (happyAgentTaskLayoutTabsOver(layout)) {
            layoutFailureSet(target, new UserError(t().desktop.sessions.layoutTabsMax));
            return;
        }
        const next = happyAgentTaskLayoutNormalise(layout, ownAgentId);
        if (happyAgentTaskLayoutSame(layoutOf(ownAgentId), next)) return;
        if (target.kind === "task") taskFailureWithdraw(target.taskId);
        else subtaskFailureWithdraw(target.sessionId);
        deps.taskLayouts.taskLayoutWrite(ownAgentId, next);
        publish();
    };

    /** Acting on a task again withdraws the reason its last act was refused. */
    const taskFailureWithdraw = (taskId: HappyAgentTaskId): void => {
        const { taskFailures } = store.getState();
        if (!taskFailures.has(taskId)) return;
        const failures = new Map(taskFailures);
        failures.delete(taskId);
        store.setState({ ...store.getState(), taskFailures: failures });
    };

    /** Every conversation that delegates subtasks: the bots', then the tasks'. */
    const subtaskRoots = (
        catalog: HappyAgentProjectCatalog = internal.getState().catalog,
    ): readonly HappyAgentSubtaskRoot[] => [...catalog.bots, ...catalog.tasks];

    const publish = (
        projected: readonly HappyAgentProjectGroup[] = projectLocal(
            internal.getState().catalog,
            sessionsOf(),
        ),
        archivedSessions: readonly HappyAgentSessionSummary[] = internal.getState()
            .archivedSessions,
    ): void => {
        const { catalogRevision } = internal.getState();
        const ordered = optimisticOrderApply(projected);
        // Bots are taken from the catalog, less what was archived here: the
        // host owns their order, and nothing in this surface rearranges them.
        const projectedBots = layoutsLay(botsProject(internal.getState().catalog), false);
        const catalog = internal.getState().catalog;
        const taskLists = tasksProject(layoutsLay(catalog.tasks, true));
        store.setState((previous) => {
            const bots = tasksPreserve(previous.bots, projectedBots);
            // An unchanged project keeps its previous object — and with it the
            // identity of the worktrees and conversation rows nested inside it — so a
            // reconcile that changed one session does not replace every project row,
            // and a worktree changing phase does not replace its siblings.
            // The projector already hands back every group, worktree and row it did
            // not change as the very object it was, and a changed one only when it
            // is not equal to the last, so its list is published as it stands.
            // Rows moved here ahead of the host are new objects, and only those
            // are matched by id against what is on screen.
            const projects =
                previous.projects.type === "ready" && ordered !== projected
                    ? happyAgentProjectGroupsPreserve(previous.projects.value, ordered)
                    : ordered;
            const botsCreating = botsCreatingProject(bots, previous.botsCreating);
            const chiefOfStaff = chiefOfStaffProject(previous.chiefOfStaff, catalog.chiefOfStaff);
            const tasks = tasksPreserve(previous.tasks, taskLists.tasks);
            const taskDirectory = tasksPreserve(previous.taskDirectory, taskLists.taskDirectory);
            const tasksArchived = tasksPreserve(previous.tasksArchived, taskLists.tasksArchived);
            const tasksJoining = tasksJoiningProject(previous.tasksJoining);
            // The revision alone is worth a notification: a read that confirmed the
            // list is unchanged is still the host's answer, and it is what a
            // subscriber waiting on authoritative truth is waiting for. A
            // publish that changed nothing returns the previous snapshot
            // untouched, so no subscriber is notified for it.
            if (
                previous.projects.type === "ready" &&
                previous.projects.value === projects &&
                previous.bots === bots &&
                previous.botsCreating === botsCreating &&
                previous.chiefOfStaff === chiefOfStaff &&
                previous.tasks === tasks &&
                previous.taskDirectory === taskDirectory &&
                previous.tasksArchived === tasksArchived &&
                previous.tasksJoining === tasksJoining &&
                previous.archivedSessions === archivedSessions &&
                previous.catalogRevision === catalogRevision
            )
                return previous;
            return {
                ...previous,
                archivedSessions,
                bots,
                botsCreating,
                catalogRevision,
                chiefOfStaff,
                projects: { type: "ready", value: projects },
                taskDirectory,
                tasks,
                tasksArchived,
                tasksJoining,
            };
        });
    };

    /**
     * What one catalog read observed, and whether it was still the newest one
     * when it came back. A superseded read is not wrong, only late: its value
     * describes an earlier moment, so the caller judging something against it
     * must use the winner's snapshot instead — which is what `superseded` says.
     *
     * A read the surface retired on its way back is not superseded: nothing
     * newer was observed, the surface simply stopped listening. Its value is
     * still the freshest thing anyone has, and the caller that asked for it is
     * meant to judge from that value rather than from what the store kept.
     */
    interface CatalogObservation {
        readonly snapshot: HappyAgentSessionCatalogSnapshot;
        readonly superseded: boolean;
    }

    /**
     * Every authoritative catalog read in this store goes through here, and the
     * order they are allowed to land in is decided before any of them starts.
     *
     * A token is taken when the read is issued, not when it returns. Only a read
     * whose token is newer than the last applied one may write, so a slow read
     * can never roll the catalog back over a later one that already landed, and
     * a read that lost the race neither publishes nor counts as a new revision.
     * That ordering is what keeps a project or worktree created, unarchived, or
     * renamed while a read was in flight from being wiped out by its answer.
     *
     * A read that fails keeps its place in that order rather than losing it: it
     * reports the token it was issued and whether something newer landed while
     * it was failing, so a caller holding an error can still see that a later
     * read has already answered its question.
     */
    const catalogRead = async (): Promise<
        | { readonly ok: true; readonly observed: CatalogObservation; readonly token: number }
        | {
              readonly ok: false;
              readonly error: unknown;
              readonly superseded: boolean;
              readonly token: number;
          }
    > => {
        const token = ++readSequence;
        try {
            const snapshot = await deps.catalogSource.read();
            const observedArchivedSessions = snapshot.archivedSessions;
            if (disposed)
                return {
                    ok: false,
                    error: new Error("The session list was closed."),
                    superseded: token <= appliedSequence,
                    token,
                };
            const superseded = token <= appliedSequence;
            // Two different questions: whether something newer was observed, and
            // whether this read is still allowed to write. Only the first one
            // may advance `appliedSequence`, because only the first one means a
            // snapshot actually landed here.
            if (!superseded && token > retiredSequence) {
                // The read landed, whatever it turned out to say: `appliedSequence`
                // is the read order, and a later read must not be allowed to think
                // this one never happened just because the host had nothing new.
                appliedSequence = token;
                // Only a pending archive or restore makes this window's list
                // differ from the snapshot's, and only then is that list read.
                const pending =
                    sessionArchiveIntents.size === 0
                        ? undefined
                        : sessionArchiveIntentsApply(snapshot.sessions, observedArchivedSessions);
                const sessionsRead = sessionReadIntentsApply(
                    pending?.sessions ?? snapshot.sessions,
                );
                const sessionsLocal = sessionsRead === snapshot.sessions ? undefined : sessionsRead;
                const archivedSessions = pending?.archivedSessions ?? observedArchivedSessions;
                const bots = conversationReadIntentsApply(
                    nameIntentsApply(
                        subtaskOrdersApply(botAvatarIntentsApply(snapshot.catalog.bots)),
                    ),
                );
                const tasks = conversationReadIntentsApply(
                    nameIntentsApply(subtaskOrdersApply(snapshot.catalog.tasks)),
                );
                const previousCatalog = internal.getState().snapshot?.catalog;
                const rootsChanged =
                    !deepEqual(previousCatalog?.bots, snapshot.catalog.bots) ||
                    !deepEqual(previousCatalog?.tasks, snapshot.catalog.tasks);
                internal.setState({
                    archivedSessions,
                    catalog:
                        bots === snapshot.catalog.bots && tasks === snapshot.catalog.tasks
                            ? snapshot.catalog
                            : { ...snapshot.catalog, bots, tasks },
                    catalogListed: true,
                    sessionsLocal,
                    snapshot,
                });
                // A snapshot that says what it changed since the one projected
                // last costs only those projects.
                const { changes } = snapshot;
                const changed =
                    sessionsLocal === undefined &&
                    changes !== undefined &&
                    changes.previous === projectedSnapshot?.revision &&
                    snapshot.group !== undefined
                        ? projectGroups.changed(changes.projects, (projectId) =>
                              snapshot.group!(projectId),
                          )
                        : undefined;
                if (changes !== undefined) sessionIndexAdvance(snapshot, changes);
                const projected =
                    changed ?? projectGroups(snapshot.catalog, sessionsLocal ?? snapshot.sessions);
                projectedSnapshot = sessionsLocal === undefined ? snapshot : undefined;
                const authoritativeProjected =
                    sessionsLocal === undefined
                        ? projected
                        : authoritativeGroups(snapshot.catalog, snapshot.sessions);
                optimisticOrdersConfirm(authoritativeProjected);
                // Judged against the previous authoritative read, so a row this
                // store took out optimistically is still a change when the host
                // confirms it, and a read describing the same catalog twice is
                // not. Reusing that read's references keeps the equal case
                // identical rather than merely equal, which is what lets the
                // comparison be an identity check. A projection of changed
                // projects alone already hands back every other group as it was
                // and each changed one only when it is not equal to the last, so
                // when the authoritative list is that last one it is judged by
                // identity alone.
                const { authoritativeArchivedSessions, authoritativeProjects } =
                    internal.getState();
                const authoritative =
                    authoritativeProjects === undefined
                        ? authoritativeProjected
                        : authoritativeProjected === authoritativeProjectedLast
                          ? authoritativeProjects
                          : changed !== undefined &&
                              authoritativeProjects === authoritativeProjectedLast
                            ? authoritativeProjected
                            : referencesSettle(authoritativeProjects, authoritativeProjected);
                authoritativeProjectedLast = authoritativeProjected;
                const archived =
                    authoritativeArchivedSessions === undefined
                        ? observedArchivedSessions
                        : observedArchivedSessions === authoritativeArchivedObserved
                          ? authoritativeArchivedSessions
                          : referencesSettle(
                                authoritativeArchivedSessions,
                                observedArchivedSessions,
                            );
                authoritativeArchivedObserved = observedArchivedSessions;
                if (
                    authoritative !== authoritativeProjects ||
                    archived !== authoritativeArchivedSessions ||
                    rootsChanged
                ) {
                    internal.setState((state) => ({
                        authoritativeArchivedSessions: archived,
                        authoritativeProjects: authoritative,
                        catalogRevision: state.catalogRevision + 1,
                    }));
                }
                publish(projected, archivedSessions);
                worktreesSettle();
                botsSettle();
                projectArchivesConfirmAbsent();
                worktreeArchivesConfirmAbsent();
            }
            return { ok: true, observed: { snapshot, superseded }, token };
        } catch (error) {
            return { ok: false, error, superseded: token <= appliedSequence, token };
        }
    };

    /**
     * Settles everyone waiting on a worktree the host now reports ready and
     * present, and ends the wait for one the catalog has stopped listing after
     * having listed it — a withdrawn row is an answer, not a reason to keep
     * waiting.
     *
     * The optimistic row a creation publishes carries no path, so an id that has
     * only ever been predicted keeps waiting here until the host's own answer
     * arrives. A canonical path alone is insufficient: Happy waits for a ready,
     * present checkout because the daemon rejects agents created while workspace
     * initialization is still in flight.
     */
    const worktreesSettle = (): void => {
        if (worktreeWaiters.size === 0) return;
        const listed = new Set<HappyAgentWorktreeId>();
        for (const worktree of internal.getState().catalog.worktrees) {
            const waiting = worktreeWaiters.get(worktree.id);
            if (!waiting) continue;
            listed.add(worktree.id);
            for (const waiter of waiting) waiter.listed = true;
            // Initializing is pending, not a refusal, even when the daemon has
            // already assigned the future checkout path.
            if (worktree.status === "initializing") continue;
            // Everything else must satisfy the exact disk-write invariant:
            // ready, present, and a nonempty canonical path.
            const refusal = happyAgentWorktreeWriteRefusal(worktree);
            if (refusal !== undefined) {
                for (const waiter of worktreeWaitersTake(worktree.id))
                    waiter.reject(new Error(refusal));
                continue;
            }
            if (worktree.path === "") continue;
            for (const waiter of worktreeWaitersTake(worktree.id)) waiter.resolve(worktree);
        }
        for (const [worktreeId, waiting] of worktreeWaiters) {
            if (waiting.some((waiter) => waiter.listed) && !listed.has(worktreeId)) {
                worktreeWaiterReject(worktreeId, t().desktop.sessions.workspaceUnlisted);
            }
        }
    };

    /** Settles everyone waiting on a bot this list now carries. */
    const botsSettle = (): void => {
        if (botWaiters.size === 0) return;
        for (const bot of internal.getState().catalog.bots) {
            const waiting = botWaiters.get(bot.id);
            if (!waiting) continue;
            botWaiters.delete(bot.id);
            for (const waiter of waiting) waiter.resolve();
        }
    };

    /**
     * Resolves once this list carries the bot. A bot the host has just made is
     * already in the catalog source's snapshot, so the read asked for here is
     * what lists it; a bot the list never comes to carry leaves this pending
     * until disposal, like a worktree's wait.
     */
    const botListed = (botId: HappyAgentBotId): Promise<void> => {
        if (internal.getState().catalog.bots.some((bot) => bot.id === botId))
            return Promise.resolve();
        return new Promise<void>((resolve, reject) => {
            const waiting = botWaiters.get(botId);
            const waiter: HappyAgentBotWaiter = { resolve, reject };
            if (waiting) waiting.push(waiter);
            else botWaiters.set(botId, [waiter]);
            void reconcile();
        });
    };

    /**
     * Resolves once the host reports this worktree ready at a canonical path, or
     * rejects when it failed to prepare, was refused, or was withdrawn. A
     * worktree the host has not answered for yet leaves this pending; the caller
     * is a user action, so it is cancelled by disposal rather than by a timeout
     * that would report a failure the host never had.
     */
    const worktreePathed = (worktreeId: HappyAgentWorktreeId): Promise<HappyAgentWorktree> => {
        const refused = store.getState().worktreeCreateFailures.get(worktreeId);
        if (refused) return Promise.reject(new Error(refused.message));
        const known = internal
            .getState()
            .catalog.worktrees.find((candidate) => candidate.id === worktreeId);
        if (known) {
            if (known.status === "initializing") {
                // Keep waiting below even when an initializing workspace already
                // advertises the path it will eventually use.
            } else {
                const refusal = happyAgentWorktreeWriteRefusal(known);
                if (refusal !== undefined) return Promise.reject(new Error(refusal));
                if (known.path !== "") return Promise.resolve(known);
            }
        }
        return new Promise<HappyAgentWorktree>((resolve, reject) => {
            const waiting = worktreeWaiters.get(worktreeId);
            const waiter: HappyAgentWorktreeWaiter = {
                resolve,
                reject,
                listed: known !== undefined,
            };
            if (waiting) waiting.push(waiter);
            else worktreeWaiters.set(worktreeId, [waiter]);
        });
    };

    const reconcile = async (): Promise<void> => {
        if (reconciling) {
            reconcileAgain = true;
            return;
        }
        reconciling = true;
        try {
            // The catalog and its sessions are read together so a project and the
            // sessions filed under it are never one tick apart: a session whose
            // project the catalog does not yet describe would otherwise vanish
            // from the list for a moment. Ordering, application, and supersession
            // all belong to the coordinator.
            const read = await catalogRead();
            if (read.ok || disposed) return;
            const previous = store.getState();
            // A failed refresh of an already loaded list keeps the rows on screen.
            if (previous.projects.type !== "ready")
                store.setState({
                    ...previous,
                    projects: { type: "error", error: happyAgentUserError(read.error) },
                });
        } finally {
            reconciling = false;
            if (reconcileAgain && !disposed && active) {
                reconcileAgain = false;
                void reconcile();
            }
        }
    };

    const mutationRejected = (rejection: MutationRejectedDelta): void => {
        // Another surface's refusal is not this list's to report, and the
        // withdrawal of an optimistic created row is the connection's own
        // doing. What remains here is attributing the failure and reconciling
        // any optimistic ordering, name, or archive projection.
        if (disposed || !pendingMutationIds.delete(rejection.mutationId)) return;
        const error = happyAgentUserError(new Error(rejection.message));
        const archivedSessionId = sessionArchiveMutationIds.get(rejection.mutationId);
        sessionArchiveMutationIds.delete(rejection.mutationId);
        if (
            archivedSessionId !== undefined &&
            sessionArchiveIntents.get(archivedSessionId)?.mutationId === rejection.mutationId
        )
            sessionArchiveIntents.delete(archivedSessionId);
        sessionReadIntentWithdraw(rejection.mutationId);
        // A picture the host refused must come off the row now rather than at
        // the next incidental read: what the row shows is the host's face or
        // none, never one the host does not have.
        // A refusal of a picture a later change has since replaced is not
        // reported: what the reader now asked for is still on its way.
        const pictureBot = botAvatarMutationIds.get(rejection.mutationId);
        const pictureRefused = botAvatarIntentWithdraw(rejection.mutationId)
            ? pictureBot
            : undefined;
        if (pictureRefused !== undefined) void reconcile();
        // A refused sibling move lets go of its order, so the reconcile below
        // lays the host's own arrangement back down.
        for (const [parentId, pending] of subtaskOrders)
            if (pending.mutationId === rejection.mutationId) subtaskOrders.delete(parentId);
        const reordered = reorderMutations.get(rejection.mutationId);
        reorderMutations.delete(rejection.mutationId);
        const { optimisticProjectOrder, optimisticWorkspaceOrders } = internal.getState();
        if (reordered?.kind === "project" && optimisticProjectOrder === reordered.order)
            internal.setState({ optimisticProjectOrder: undefined });
        if (
            reordered?.kind === "workspace" &&
            optimisticWorkspaceOrders.get(reordered.projectId) === reordered.order
        ) {
            const nextWorkspaceOrders = new Map(optimisticWorkspaceOrders);
            nextWorkspaceOrders.delete(reordered.projectId);
            internal.setState({ optimisticWorkspaceOrders: nextWorkspaceOrders });
        }
        const previous = store.getState();
        const worktreeCreateFailures =
            rejection.action === "create_workspace"
                ? new Map(previous.worktreeCreateFailures).set(
                      rejection.mutationId as HappyAgentWorktreeId,
                      error,
                  )
                : previous.worktreeCreateFailures;
        const projectCreateFailures =
            rejection.action === "create_project"
                ? new Map(previous.projectCreateFailures).set(
                      rejection.mutationId as HappyAgentProjectId,
                      error,
                  )
                : previous.projectCreateFailures;
        const sessionCreateFailures =
            rejection.action === "create_session"
                ? new Map(previous.sessionCreateFailures).set(
                      rejection.mutationId as HappyAgentSessionId,
                      error,
                  )
                : previous.sessionCreateFailures;
        // A refused rename's name comes off; the reconcile below puts the host's back.
        nameIntentWithdraw(rejection.mutationId);
        const refusedTask = taskMutations.get(rejection.mutationId);
        taskMutations.delete(rejection.mutationId);
        if (refusedTask !== undefined) {
            if (taskLeaves.get(refusedTask.taskId) === rejection.mutationId)
                taskLeaves.delete(refusedTask.taskId);
            if (taskArchives.get(refusedTask.taskId) === rejection.mutationId)
                taskArchives.delete(refusedTask.taskId);
            if (taskDeletes.get(refusedTask.taskId) === rejection.mutationId)
                taskDeletes.delete(refusedTask.taskId);
            if (taskPrivacyIntents.get(refusedTask.taskId)?.mutationId === rejection.mutationId)
                taskPrivacyIntents.delete(refusedTask.taskId);
            if (
                taskSelfDestructChoices.get(refusedTask.taskId)?.mutationId === rejection.mutationId
            )
                taskSelfDestructChoices.delete(refusedTask.taskId);
            if (taskJoins.get(refusedTask.taskId) === rejection.mutationId)
                taskJoins.delete(refusedTask.taskId);
            if (taskOrder?.mutationId === rejection.mutationId) taskOrder = undefined;
            const restore = taskRestores.get(refusedTask.taskId);
            if (restore?.mutationIds.has(rejection.mutationId) === true)
                taskRestores.delete(refusedTask.taskId);
        }
        const taskFailures =
            refusedTask === undefined
                ? store.getState().taskFailures
                : new Map(store.getState().taskFailures).set(refusedTask.taskId, {
                      action: refusedTask.action,
                      error,
                  });
        const refusedSubtask = subtaskMutations.get(rejection.mutationId);
        subtaskMutations.delete(rejection.mutationId);
        if (
            refusedSubtask !== undefined &&
            subtaskArchives.get(refusedSubtask.sessionId) === rejection.mutationId
        )
            subtaskArchives.delete(refusedSubtask.sessionId);
        let botFailures = previous.botFailures;
        if (pictureRefused !== undefined)
            botFailures = new Map(botFailures).set(pictureRefused, { action: "picture", error });
        for (const [botId, mutationId] of botArchives)
            if (mutationId === rejection.mutationId) {
                botArchives.delete(botId);
                botFailures = new Map(botFailures).set(botId, { action: "archive", error });
            }
        // A refused leave or archive puts its row back in this same publication.
        const refusedRemoval = removalWaiters.has(rejection.mutationId);
        const subtaskFailures =
            refusedSubtask === undefined
                ? previous.subtaskFailures
                : new Map(previous.subtaskFailures).set(refusedSubtask.sessionId, {
                      action: refusedSubtask.action,
                      error,
                  });
        // Whatever has a row, a page or a waiting caller to say this keeps it
        // there. Marking read is nothing the reader asked for by name.
        const shownElsewhere =
            answeredMutationIds.delete(rejection.mutationId) ||
            refusedTask !== undefined ||
            refusedSubtask !== undefined ||
            botFailures !== previous.botFailures ||
            projectArchiveWaiters.has(rejection.mutationId) ||
            worktreeArchiveWaiters.has(rejection.mutationId) ||
            sessionRestoreWaiters.has(rejection.mutationId) ||
            rejection.action === "create_workspace" ||
            rejection.action === "create_project" ||
            rejection.action === "create_session" ||
            rejection.action === "mark_session_read";
        projectArchiveSettle(rejection.mutationId, {
            type: "failed",
            error,
        });
        worktreeArchiveSettle(rejection.mutationId, {
            type: "failed",
            error,
        });
        sessionRestoreSettle(rejection.mutationId, {
            type: "failed",
            error,
        });
        store.setState({
            ...previous,
            botFailures,
            mutationError: error,
            ...(shownElsewhere ? {} : { actionFailure: error }),
            projectCreateFailures,
            sessionCreateFailures,
            subtaskFailures,
            taskFailures,
            worktreeCreateFailures,
        });
        if (reordered !== undefined || refusedTask !== undefined || refusedRemoval) publish();
        removalSettle(rejection.mutationId, false);
        if (rejection.action === "create_workspace") {
            worktreeWaiterReject(rejection.mutationId as HappyAgentWorktreeId, error.message);
        }
        void reconcile();
    };

    const start = (): void => {
        active = true;
        // A new watching epoch begins with nothing known about the host. Cleared
        // here rather than on the way out because a mutation issued while nobody
        // was watching still reconciles, and its read would otherwise leave a
        // baseline behind that the startup read below matches — announcing
        // nothing to a subscriber that has just arrived and knows nothing. The
        // first read of an epoch therefore always counts as a change, however
        // familiar it looks, so a group is confirmed present before its later
        // absence can be reported as a removal.
        internal.setState({ authoritativeProjects: undefined });
        unsubscribeGlobal = deps.catalogSource.subscribe(
            () => {
                if (!disposed && active) void reconcile();
            },
            () => {
                if (!disposed && active) void reconcile();
            },
        );
        unsubscribeMutationRejections = deps.connectMutationSubscribe(mutationRejected);
        // A Surface chat's workspace learned is somewhere a reader may now write.
        unsubscribeSurfaceChatGroups = deps.surfaceChatGroups?.subscribe(() => notify());
        // So is an automaton's group, from the moment the automaton is known.
        unsubscribeAutomatonGroups = deps.automatonGroups?.subscribe(() => notify());
        void reconcile();
    };

    const stop = (): void => {
        active = false;
        // Every read already in flight loses its right to write: retiring the
        // whole issued range means none of them may publish here, while a read
        // issued after this takes a newer token and applies normally. It is
        // deliberately not `appliedSequence` — stopping observes nothing about
        // the host, and claiming otherwise would let a retired read pass for a
        // newer authoritative snapshot that never existed.
        retiredSequence = readSequence;
        unsubscribeGlobal?.();
        unsubscribeGlobal = undefined;
        unsubscribeMutationRejections?.();
        unsubscribeMutationRejections = undefined;
        unsubscribeSurfaceChatGroups?.();
        unsubscribeSurfaceChatGroups = undefined;
        unsubscribeAutomatonGroups?.();
        unsubscribeAutomatonGroups = undefined;
    };

    const notify = (): void => {
        for (const listener of listeners) listener();
    };
    const storeUnsub = store.subscribe(notify);

    /**
     * Whether a task in the reader's list is addressed through this workspace.
     * One being left or archived here still answers until the host agrees, so
     * its open conversation is not refused while its row is already gone.
     */
    const taskWorkspaceListed = (groupId: HappyAgentGroupId): boolean =>
        store.getState().tasks.some((task) => task.workspaceId === groupId) ||
        internal
            .getState()
            .catalog.tasks.some(
                (task) =>
                    task.workspaceId === groupId &&
                    (taskLeaves.has(task.id) || taskArchives.has(task.id)),
            );

    /**
     * Whether a group is something active the reader can work in, joined or
     * not: a project, a worktree, a bot, a task, or a subtask under one.
     */
    const groupActive = (groupId: HappyAgentGroupId): boolean =>
        groupListed(groupId) ||
        internal
            .getState()
            .catalog.tasks.some((task) => !task.archived && task.workspaceId === groupId);

    /**
     * Why an archived task's workspace takes nothing new, or `undefined` when
     * no archived task has it. Opening one the reader may bring back brings it
     * back (the workspace's `taskVisit`), so theirs says so, or why the host
     * refused; a subtask sharing it is archived for good.
     */
    const taskArchivedRefusal = (
        catalog: HappyAgentProjectCatalog,
        groupId: HappyAgentGroupId,
        sessionId: HappyAgentSessionId | undefined,
    ): string | undefined => {
        const task = catalog.tasks.find((entry) => entry.archived && entry.workspaceId === groupId);
        if (task === undefined) return undefined;
        if (sessionId !== undefined && sessionId !== task.conversation.id)
            return happyAgentAgentArchivedRefusal();
        const refused = store.getState().taskFailures.get(task.id);
        if (refused?.action === "unarchive") return refused.error.message;
        if (!task.canArchive) return happyAgentTaskArchivedRefusal();
        if (!taskRestores.has(task.id)) return happyAgentTaskArchivedOpenRefusal();
        return task.archiving === true
            ? happyAgentTaskArchivingRefusal()
            : happyAgentTaskRestoringRefusal();
    };

    /** Whether the agent read by id for a workspace no listing holds is archived. */
    const agentArchivedRead = (groupId: HappyAgentGroupId): boolean => {
        const agentsRead = deps.agentsRead?.();
        return (
            agentsRead !== undefined &&
            happyAgentAgentTitleOfWorkspace(agentsRead, groupId)?.archived === true
        );
    };

    const automatonGroup = (groupId: HappyAgentGroupId): boolean =>
        deps.automatonGroups?.has(groupId) === true;

    /** Whether a group id still names something this list would show a reader. */
    const groupListed = (groupId: HappyAgentGroupId): boolean => {
        const { catalog } = internal.getState();
        return (
            catalog.projects.some((project) => project.id === groupId) ||
            catalog.worktrees.some((worktree) => worktree.id === groupId) ||
            // A bot is addressed through its own workspace, which belongs to no
            // project and so appears in neither list above. It is listed for as
            // long as the bot is.
            catalog.bots.some((bot) => bot.workspaceId === groupId) ||
            // An automaton's tree is held in its own group, for as long as
            // the server lists the automaton.
            automatonGroup(groupId) ||
            // A task is addressed the same way, through a workspace of its own,
            // and is listed for as long as it is in the reader's list.
            taskWorkspaceListed(groupId) ||
            happyAgentBotSubtasks(subtaskRoots(catalog)).some(
                (task) => task.workspaceId === groupId,
            )
        );
    };

    /**
     * Whether a session's place is one this list would show a reader. A
     * Surface's chat is addressed through the workspace made for it, which
     * holds that chat's agent and shows nothing else.
     */
    const locationListed = (location: HappyAgentSessionLocation): boolean => {
        const surfaceChatAgent = deps.surfaceChatGroups?.agentOf(location.groupId);
        if (surfaceChatAgent !== undefined) return surfaceChatAgent === location.sessionId;
        return groupListed(location.groupId);
    };

    /**
     * Why a Surface chat's workspace refuses something, or `undefined` when it
     * is for that chat's own agent; `null` when `groupId` is no Surface chat's.
     */
    const surfaceChatRefusal = (
        groupId: HappyAgentGroupId,
        sessionId: HappyAgentSessionId | undefined,
    ): string | undefined | null => {
        const agent = deps.surfaceChatGroups?.agentOf(groupId);
        if (agent === undefined) return null;
        return agent === sessionId ? undefined : happyAgentSurfaceChatOtherRefusal();
    };

    /**
     * Remembers a mutation issued through `connectActions` so its later refusal
     * can be told apart from one belonging to another surface, and returns its
     * id, which for a create is also the identity of what it created.
     */
    const connectMutationTrack = (mutationId: string): string => {
        pendingMutationIds.add(mutationId);
        pendingMutationOrder.push(mutationId);
        while (pendingMutationOrder.length > PENDING_MUTATION_LIMIT) {
            const expired = pendingMutationOrder.shift();
            if (expired) {
                pendingMutationIds.delete(expired);
                answeredMutationIds.delete(expired);
                subtaskMutations.delete(expired);
                const expiredTask = taskMutations.get(expired);
                if (expiredTask !== undefined) {
                    const { taskId } = expiredTask;
                    if (taskJoins.get(taskId) === expired) taskJoins.delete(taskId);
                    if (taskRestores.get(taskId)?.mutationIds.has(expired))
                        taskRestores.delete(taskId);
                    taskMutations.delete(expired);
                }
                const sessionId = sessionArchiveMutationIds.get(expired);
                sessionArchiveMutationIds.delete(expired);
                if (sessionId && sessionArchiveIntents.get(sessionId)?.mutationId === expired)
                    sessionArchiveIntents.delete(sessionId);
                sessionReadIntentWithdraw(expired);
                botAvatarIntentWithdraw(expired);
                nameIntentWithdraw(expired);
                // Too old for an answer to be heard: the row goes back to
                // whatever the host lists, and its waiters are told so.
                removalForget(expired);
                removalSettle(expired, false);
                // A move whose answer can no longer be heard stops holding
                // the list: the host's own order stands.
                if (taskOrder?.mutationId === expired) taskOrder = undefined;
            }
        }
        return mutationId;
    };

    /** Records an act that never left this window, which nothing else reports. */
    const actionRefused = (error: unknown): void => {
        const failure = happyAgentUserError(error);
        store.setState({ ...store.getState(), actionFailure: failure, mutationError: failure });
    };

    const mutate = async <T>(run: () => Promise<T>): Promise<T | undefined> => {
        try {
            store.setState({
                ...store.getState(),
                actionFailure: undefined,
                mutationError: undefined,
            });
            return await run();
        } catch (error) {
            if (!disposed) {
                actionRefused(error);
            }
            return undefined;
        }
    };

    /**
     * A leave or archive that takes its row away under the hand that asked.
     * `send` records the pending removal and answers its mutation, the one
     * already on its way for the same row, `true` when the row is already gone
     * or `false` when it cannot be removed. The row goes in the same call; the
     * answer is `false` once the host refuses, and `true` once the catalog no
     * longer carries the row as it was.
     */
    const removal = (send: () => string | boolean): Promise<boolean> => {
        store.setState({ ...store.getState(), actionFailure: undefined, mutationError: undefined });
        let mutationId: string | boolean;
        try {
            mutationId = send();
        } catch (error) {
            if (!disposed) actionRefused(error);
            return Promise.resolve(false);
        }
        if (typeof mutationId === "boolean") return Promise.resolve(mutationId);
        const answer = removalWait(mutationId);
        publish();
        return answer;
    };

    /**
     * Sends a bot's picture up to the host. The row already wears the local
     * copy; this records which mutation carries it, so the host's own copy
     * coming back — or a refusal — is what finally takes the local one off.
     */
    const botAvatarSend = (botId: HappyAgentBotId, image: HappyAgentAvatarImage): void => {
        botPictureChoices.delete(botId);
        const mutationId = connectMutationTrack(deps.connectActions.setBotAvatar(botId, image));
        const current = internal.getState().catalog.bots.find((bot) => bot.id === botId);
        const unsent = botAvatarIntents.get(botId);
        botAvatarIntents.set(botId, {
            // A picture decided before its bot existed is this very picture:
            // keep its URL so the row does not redraw. Any sent one is older.
            avatar:
                unsent?.mutationId === undefined && unsent?.avatar
                    ? unsent.avatar
                    : { url: happyAgentAvatarImageDataUrl(image) },
            mutationId,
        });
        botAvatarMutationIds.set(mutationId, botId);
        botAvatarAwait(botId, mutationId);
        if (current === undefined) return;
        internal.setState((state) => ({
            catalog: { ...state.catalog, bots: botAvatarIntentsApply(state.catalog.bots) },
        }));
        publish();
    };

    /**
     * Configures a bot's conversation the way its composer showed it: each of
     * the four settings is its own mutation on the session, as the pickers in
     * an open conversation send them. A refusal is reported the way any refused
     * session mutation is, and leaves the bot on the host's defaults.
     */
    const botSelectionApply = (sessionId: string, selection: HappyAgentSelection): string[] => {
        const mutations = [
            connectMutationTrack(
                deps.connectActions.switchModel(sessionId, {
                    modelId: selection.modelId,
                    providerId: selection.providerId,
                }),
            ),
        ];
        if (selection.effort !== undefined)
            mutations.push(
                connectMutationTrack(deps.connectActions.setEffort(sessionId, selection.effort)),
            );
        mutations.push(
            connectMutationTrack(
                deps.connectActions.setPermissionMode(sessionId, selection.permissionMode),
            ),
        );
        if (selection.serviceTier !== undefined)
            mutations.push(
                connectMutationTrack(
                    deps.connectActions.setServiceTier(sessionId, selection.serviceTier),
                ),
            );
        return mutations;
    };

    /**
     * The synchronous shape of `mutate`, for the acts that only name things
     * locally. It exists so a caller can have the name in hand — and the row on
     * screen — in the same call stack as the click, with no interim frame where
     * the place exists and its conversation does not.
     */
    const mutateSync = <T>(run: () => T): T | undefined => {
        try {
            store.setState({
                ...store.getState(),
                actionFailure: undefined,
                mutationError: undefined,
            });
            return run();
        } catch (error) {
            if (!disposed) {
                actionRefused(error);
            }
            return undefined;
        }
    };

    const sessionCreateRun = (
        input: HappyAgentSessionCreateInput,
        checkoutReady?: Promise<unknown>,
    ): HappyAgentSessionLocation => {
        const { catalog } = internal.getState();
        const worktree =
            input.worktreeId === undefined
                ? undefined
                : catalog.worktrees.find((entry) => entry.id === input.worktreeId);
        const project =
            worktree === undefined
                ? catalog.projects.find((entry) => entry.path === input.cwd)
                : catalog.projects.find((entry) => entry.id === worktree.projectId);
        const groupId = input.worktreeId ?? project?.id;
        if (groupId === undefined) throw new UserError(t().desktop.refusals.groupUnlisted);
        const sessionId = connectMutationTrack(
            deps.connectActions.createSession(
                {
                    cwd: input.cwd,
                    ...(input.providerId === undefined ? {} : { providerId: input.providerId }),
                    ...(input.modelId === undefined ? {} : { modelId: input.modelId }),
                    ...(input.effort === undefined ? {} : { effort: input.effort }),
                    ...(input.serviceTier === undefined ? {} : { serviceTier: input.serviceTier }),
                    ...(input.permissionMode === undefined
                        ? {}
                        : { permissionMode: input.permissionMode }),
                    ...(project === undefined ? {} : { projectId: project.id }),
                    ...(input.worktreeId === undefined ? {} : { workspaceId: input.worktreeId }),
                },
                checkoutReady,
            ),
        ) as HappyAgentSessionId;
        const location = { groupId, sessionId };
        output({ type: "sessionCreated", location });
        return location;
    };

    const reorderedIds = <Id extends string>(
        ids: readonly Id[],
        id: Id,
        afterId: Id | null,
    ): readonly Id[] => {
        const remaining = ids.filter((candidate) => candidate !== id);
        const index = afterId === null ? 0 : Math.max(0, remaining.indexOf(afterId) + 1);
        return [...remaining.slice(0, index), id, ...remaining.slice(index)];
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1 && !disposed) start();
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        sessionsRefresh: () => reconcile(),
        groupWriteRefusal(groupId, sessionId) {
            const { catalog, catalogListed } = internal.getState();
            const worktree = catalog.worktrees.find((entry) => entry.id === groupId);
            if (worktree !== undefined) return happyAgentWorktreeWriteRefusal(worktree);
            const project = catalog.projects.find((entry) => entry.id === groupId);
            if (project !== undefined) return happyAgentProjectWriteRefusal(project);
            if (botDisabled(catalog, groupId)) return happyAgentBotDisabledRefusal();
            if (
                catalog.bots.some((bot) => bot.workspaceId === groupId) ||
                automatonGroup(groupId) ||
                taskWorkspaceListed(groupId) ||
                happyAgentBotSubtasks(subtaskRoots(catalog)).some(
                    (task) => task.workspaceId === groupId,
                )
            )
                return undefined;
            // A task the reader has not joined is open to them all the same:
            // joining only puts it in their list.
            if (catalog.tasks.some((task) => !task.archived && task.workspaceId === groupId))
                return undefined;
            // An archived task still answers for its conversation, which stays
            // readable where it is open, and takes nothing new.
            const archived = taskArchivedRefusal(catalog, groupId, sessionId);
            if (archived !== undefined) return archived;
            // A Surface chat's workspace is made with the chat, like a bot's,
            // and is there for that chat alone.
            const surfaceChat = surfaceChatRefusal(groupId, sessionId);
            if (surfaceChat !== null) return surfaceChat;
            if (agentArchivedRead(groupId)) return happyAgentAgentArchivedRefusal();
            return catalogListed
                ? happyAgentGroupUnlistedRefusal()
                : happyAgentGroupUnreadRefusal();
        },
        groupArchiveStatus(groupId, sessionId) {
            if (groupActive(groupId)) return undefined;
            const task = internal
                .getState()
                .catalog.tasks.find((entry) => entry.archived && entry.workspaceId === groupId);
            if (
                task !== undefined &&
                (sessionId === undefined || sessionId === task.conversation.id)
            )
                return task.archiving === true
                    ? "archiving"
                    : taskRestores.has(task.id)
                      ? "restoring"
                      : "archived";
            return task !== undefined || agentArchivedRead(groupId) ? "archived" : undefined;
        },
        groupReadRefusal(groupId) {
            return botDisabled(internal.getState().catalog, groupId)
                ? happyAgentBotDisabledRefusal()
                : undefined;
        },
        groupCheckoutUnavailable(groupId) {
            const { catalog, catalogListed } = internal.getState();
            const worktree = catalog.worktrees.find((entry) => entry.id === groupId);
            if (worktree !== undefined)
                return happyAgentWorktreeWriteRefusal(worktree) !== undefined;
            const project = catalog.projects.find((entry) => entry.id === groupId);
            if (project !== undefined) return happyAgentProjectWriteRefusal(project) !== undefined;
            // A bot's, a task's and a Surface chat's folder is made with it and
            // stays for as long as it is listed.
            if (
                catalog.bots.some((bot) => bot.workspaceId === groupId) ||
                automatonGroup(groupId) ||
                taskWorkspaceListed(groupId) ||
                happyAgentBotSubtasks(subtaskRoots(catalog)).some(
                    (task) => task.workspaceId === groupId,
                ) ||
                catalog.tasks.some((task) => !task.archived && task.workspaceId === groupId) ||
                surfaceChatRefusal(groupId, undefined) !== null
            )
                return false;
            // What is left is an archived task, or an id the catalog has been
            // read and does not hold: the host has withdrawn it, as it does a
            // workspace the moment its removal starts.
            return catalogListed;
        },
        groupConversationRefusal(groupId, sessionId) {
            const { catalog, catalogListed } = internal.getState();
            const worktree = catalog.worktrees.find((entry) => entry.id === groupId);
            if (worktree !== undefined) return happyAgentWorktreeConversationRefusal(worktree);
            const project = catalog.projects.find((entry) => entry.id === groupId);
            // A project is the folder Happy was pointed at rather than one Happy Agent
            // is making, so there is no interval where it can take a chat but
            // not a change: the same sentence answers both questions.
            if (project !== undefined) return happyAgentProjectWriteRefusal(project);
            // A bot the server's policies took from the reader takes nothing
            // new; its conversation is not read either (`groupReadRefusal`).
            if (botDisabled(catalog, groupId)) return happyAgentBotDisabledRefusal();
            // A bot's workspace exists from the moment the bot does — the daemon
            // makes the two together — so there is no phase in which it is being
            // prepared and nothing to refuse. It answers both questions the same
            // way for the same reason a project does.
            if (
                catalog.bots.some((bot) => bot.workspaceId === groupId) ||
                automatonGroup(groupId) ||
                taskWorkspaceListed(groupId) ||
                happyAgentBotSubtasks(subtaskRoots(catalog)).some(
                    (task) => task.workspaceId === groupId,
                )
            )
                return undefined;
            // A task the reader has not joined is open to them all the same:
            // joining only puts it in their list.
            if (catalog.tasks.some((task) => !task.archived && task.workspaceId === groupId))
                return undefined;
            // An archived task still answers for its conversation, which stays
            // readable where it is open, and takes nothing new: a message that
            // brings it back is the workspace's to send (`groupArchiveStatus`).
            const archived = taskArchivedRefusal(catalog, groupId, sessionId);
            if (archived !== undefined) return archived;
            // A Surface chat's workspace is made with the chat, like a bot's,
            // and is there for that chat alone.
            const surfaceChat = surfaceChatRefusal(groupId, sessionId);
            if (surfaceChat !== null) return surfaceChat;
            // An archived subtask, read by id, stays archived for good.
            if (agentArchivedRead(groupId)) return happyAgentAgentArchivedRefusal();
            return catalogListed
                ? happyAgentGroupUnlistedRefusal()
                : happyAgentGroupUnreadRefusal();
        },
        sessionDelegated(sessionId) {
            if (
                happyAgentBotSubtasks(subtaskRoots()).some(
                    (task) => task.conversation.id === sessionId,
                )
            )
                return false;
            const known = sessionFind(sessionId);
            return known !== undefined && known.parentSessionId !== undefined;
        },
        async sessionLocationRead(sessionId) {
            const listed = sessionFind(sessionId);
            // A session the list does not carry is not necessarily gone: a
            // subagent never takes a row, and a session started a moment ago
            // may not have been reconciled yet. Asking the host is what tells
            // those apart from a session that really has left.
            if (listed) {
                const location = sessionLocationOf(listed);
                return locationListed(location) ? location : undefined;
            }
            const response = await deps.client.getAgent(sessionId).catch(() => undefined);
            if (!response) return undefined;
            const location = {
                sessionId,
                groupId: response.agent.workspaceId as HappyAgentGroupId,
            };
            return locationListed(location) ? location : undefined;
        },
        sessionRead(sessionId, knownUnread, readThrough) {
            const { catalog } = internal.getState();
            const session = sessionFind(sessionId);
            // A bot's one conversation is carried on the bot itself and never
            // joins the flat session list, so both halves of reading it happen
            // on the catalog copy instead. Both halves matter: the open chat is
            // asked to report itself read on every list update, and a bot
            // looked for among the sessions is never found — so a bot whose
            // reply arrives while its chat is on screen would keep its dot
            // until something else cleared it.
            const bot = catalog.bots.find((candidate) => candidate.conversation.id === sessionId);
            const ownTask = catalog.tasks.find(
                (candidate) => candidate.conversation.id === sessionId,
            );
            const subtask = happyAgentBotSubtasks(subtaskRoots(catalog)).find(
                (task) => task.conversation.id === sessionId,
            );
            const conversation = (bot ?? ownTask ?? subtask)?.conversation;
            const mark =
                session !== undefined
                    ? sessionUnreadMark(session)
                    : conversation !== undefined
                      ? conversationUnreadMark(conversation)
                      : undefined;
            if (mark === undefined && knownUnread !== true) return;
            if (session?.unreadReason !== undefined) {
                internal.setState({
                    sessionsLocal: sessionsOf().map((candidate) =>
                        candidate.id === sessionId ? sessionReadLocally(candidate) : candidate,
                    ),
                });
                publish();
            } else if (
                bot?.conversation.unread === true ||
                ownTask?.conversation.unread === true ||
                subtask?.conversation.unread === true
            ) {
                const tasksRead = (
                    tasks: readonly HappyAgentBotSubtask[],
                ): readonly HappyAgentBotSubtask[] => {
                    let changed = false;
                    const next = tasks.map((task) => {
                        const children = tasksRead(task.subtasks);
                        if (task.conversation.id !== sessionId && children === task.subtasks)
                            return task;
                        changed = true;
                        return {
                            ...task,
                            subtasks: children,
                            conversation:
                                task.conversation.id === sessionId
                                    ? conversationReadLocally(task.conversation)
                                    : task.conversation,
                        };
                    });
                    return changed ? next : tasks;
                };
                const rootRead = <
                    Root extends HappyAgentSubtaskRoot & {
                        readonly conversation: HappyAgentBot["conversation"];
                    },
                >(
                    candidate: Root,
                ): Root => {
                    const own = candidate.conversation.id === sessionId;
                    const subtasks = tasksRead(candidate.subtasks);
                    if (!own && subtasks === candidate.subtasks) return candidate;
                    return {
                        ...candidate,
                        subtasks,
                        conversation: own
                            ? conversationReadLocally(candidate.conversation)
                            : candidate.conversation,
                    };
                };
                internal.setState((state) => ({
                    catalog: {
                        ...state.catalog,
                        bots: state.catalog.bots.map(rootRead),
                        tasks: state.catalog.tasks.map(rootRead),
                    },
                }));
                publish();
            }
            sessionReadSend(sessionId, mark, readThrough);
        },
        sessionReadAll() {
            const { catalog } = internal.getState();
            const sessions = sessionsOf();
            const sessionIds = sessions
                .filter((session) => session.unreadReason !== undefined)
                .map((session) => session.id);
            // A task the reader has not joined keeps no unread of theirs to clear.
            const roots: readonly (HappyAgentBot | HappyAgentTask)[] = [
                ...catalog.bots,
                ...catalog.tasks.filter((task) => task.membership !== undefined),
            ];
            const unreadConversations = [...roots, ...happyAgentBotSubtasks(roots)]
                .filter((entry) => entry.conversation.unread === true)
                .map((entry) => entry.conversation);
            const conversationIds = new Set(
                unreadConversations.map((conversation) => conversation.id),
            );
            if (sessionIds.length === 0 && conversationIds.size === 0) return;
            const tasksRead = (
                tasks: readonly HappyAgentBotSubtask[],
            ): readonly HappyAgentBotSubtask[] => {
                let changed = false;
                const next = tasks.map((task) => {
                    const children = tasksRead(task.subtasks);
                    const own = conversationIds.has(task.conversation.id);
                    if (!own && children === task.subtasks) return task;
                    changed = true;
                    return {
                        ...task,
                        subtasks: children,
                        conversation: own
                            ? conversationReadLocally(task.conversation)
                            : task.conversation,
                    };
                });
                return changed ? next : tasks;
            };
            const rootRead = <
                Root extends HappyAgentSubtaskRoot & {
                    readonly conversation: HappyAgentBot["conversation"];
                },
            >(
                candidate: Root,
            ): Root => {
                const own = conversationIds.has(candidate.conversation.id);
                const subtasks = tasksRead(candidate.subtasks);
                if (!own && subtasks === candidate.subtasks) return candidate;
                return {
                    ...candidate,
                    subtasks,
                    conversation: own
                        ? conversationReadLocally(candidate.conversation)
                        : candidate.conversation,
                };
            };
            const unreadSessions = new Set(sessionIds);
            internal.setState((state) => ({
                ...(unreadSessions.size === 0
                    ? {}
                    : {
                          sessionsLocal: sessions.map((candidate) =>
                              unreadSessions.has(candidate.id)
                                  ? sessionReadLocally(candidate)
                                  : candidate,
                          ),
                      }),
                catalog:
                    conversationIds.size === 0
                        ? state.catalog
                        : {
                              ...state.catalog,
                              bots: state.catalog.bots.map(rootRead),
                              tasks: state.catalog.tasks.map(rootRead),
                          },
            }));
            publish();
            const marks = new Map<string, UnreadMark | undefined>([
                ...sessions
                    .filter((session) => session.unreadReason !== undefined)
                    .map((session) => [session.id, sessionUnreadMark(session)] as const),
                ...unreadConversations.map(
                    (conversation) =>
                        [conversation.id, conversationUnreadMark(conversation)] as const,
                ),
            ]);
            for (const [sessionId, mark] of marks) sessionReadSend(sessionId, mark);
        },
        sessionCreationWait: (sessionId) =>
            deps.connectActions.sessionCreationWait(sessionId).then((catalog) =>
                catalog.map((command) => ({
                    name: command.name,
                    description: command.description,
                    hasArguments: command.hasArguments,
                    ...(command.kind === undefined ? {} : { kind: command.kind }),
                })),
            ),
        workspaceCreationWait: (workspaceId) =>
            deps.connectActions.workspaceCreationWait(workspaceId),
        sessionCreate: (input) => mutate(async () => sessionCreateRun(input)),
        projectCloneGithub(repository, name) {
            return connectMutationTrack(
                deps.connectActions.projects.clone({
                    name,
                    source: { kind: "github", repository },
                }),
            ) as HappyAgentProjectId;
        },
        sessionArchive: (sessionId) =>
            mutate(async () => {
                // The row leaves the list before the host confirms, because
                // closing a tab must feel immediate. A failed archive is
                // recorded in `mutationError`; its rejection then reconciles
                // the authoritative catalog and puts the row back.
                const closing = sessionFind(sessionId);
                internal.setState((state) => {
                    return {
                        archivedSessions: closing
                            ? [
                                  closing,
                                  ...state.archivedSessions.filter(
                                      (existing) => existing.id !== sessionId,
                                  ),
                              ]
                            : state.archivedSessions,
                        sessionsLocal: sessionsOf(state).filter(
                            (existing) => existing.id !== sessionId,
                        ),
                    };
                });
                publish();
                const mutationId = connectMutationTrack(
                    deps.connectActions.setSessionArchived(sessionId, true),
                );
                sessionArchiveIntents.set(sessionId, {
                    archived: true,
                    mutationId,
                    ...(closing === undefined ? {} : { summary: closing }),
                });
                sessionArchiveMutationIds.set(mutationId, sessionId);
            }),
        async sessionRestore(sessionId) {
            const state = internal.getState();
            if (sessionFind(sessionId) !== undefined) return { type: "restored" };
            const restoring = state.archivedSessions.find((existing) => existing.id === sessionId);
            store.setState({
                ...store.getState(),
                actionFailure: undefined,
                mutationError: undefined,
            });
            internal.setState((current) => ({
                archivedSessions: current.archivedSessions.filter(
                    (existing) => existing.id !== sessionId,
                ),
                sessionsLocal:
                    restoring === undefined ||
                    sessionsOf(current).some((existing) => existing.id === sessionId)
                        ? current.sessionsLocal
                        : [...sessionsOf(current), restoring],
            }));
            publish();
            return await new Promise<HappyAgentSessionRestoreResult>((resolve) => {
                const mutationId = connectMutationTrack(
                    deps.connectActions.setSessionArchived(sessionId, false),
                );
                sessionArchiveIntents.set(sessionId, {
                    archived: false,
                    mutationId,
                    ...(restoring === undefined ? {} : { summary: restoring }),
                });
                sessionArchiveMutationIds.set(mutationId, sessionId);
                const waiter: SessionRestoreWaiter = { resolve };
                sessionRestoreWaiters.set(mutationId, waiter);
                const unsubscribeCatalog = deps.catalogSource.subscribe(
                    () => {
                        void reconcile();
                    },
                    () => {
                        void reconcile();
                    },
                );
                const unsubscribeMutation = deps.connectMutationSubscribe(mutationRejected);
                waiter.stopObservation = () => {
                    unsubscribeCatalog();
                    unsubscribeMutation();
                };
                void reconcile();
            });
        },
        sessionReorder: (sessionId, afterId) =>
            mutate(async () => {
                connectMutationTrack(deps.connectActions.reorderSession(sessionId, afterId));
            }),
        worktreeCreate: (projectId) =>
            mutateSync(() => {
                // The connection names the worktree itself and returns that name
                // synchronously, so the row is in the catalog — through the same
                // stream that carries the authoritative one — before the request
                // is even sent, and the id can be addressed immediately. A
                // refusal withdraws the row and arrives as a rejection rather
                // than as a thrown error, which is why it is tracked below.
                const { catalog } = internal.getState();
                return connectMutationTrack(
                    deps.connectActions.createWorkspace({
                        // No base is named: a ref given here is taken as a
                        // deliberate choice and forked verbatim, while leaving
                        // it out has Happy Agent fork the project's trunk.
                        name: happyAgentWorkspaceGeneratedName(catalog, projectId),
                        projectId,
                    }),
                ) as HappyAgentWorktreeId;
            }),
        worktreeSessionStart: (worktreeId, create) =>
            mutateSync(() => {
                // The session is named here, in the caller's own call stack,
                // and requested when the checkout is there. Anything slower
                // would give the reader a frame with a workspace and no tab in
                // it, and then rebuild the surface around them when the tab
                // arrived. The daemon is still never asked for an agent in a
                // workspace it is preparing: the wait moved behind the name
                // rather than in front of it.
                const pathed = worktreePathed(worktreeId);
                // The wait now belongs to the creation rather than to this
                // call, so it is marked handled here: a create refused before
                // it is passed on must not leave this rejection with nobody
                // listening to it.
                void pathed.catch(() => undefined);
                // Whatever the host has already said about where the checkout
                // is going. It is the workspace's id that names the agent's
                // home, so a checkout with no path yet costs nothing.
                const known = internal
                    .getState()
                    .catalog.worktrees.find((entry) => entry.id === worktreeId);
                return sessionCreateRun({ ...create, cwd: known?.path ?? "", worktreeId }, pathed);
            }),
        async worktreeArchive(projectId, worktreeId) {
            if (
                !internal
                    .getState()
                    .catalog.worktrees.some((worktree) => worktree.id === worktreeId)
            )
                return { type: "archived" };
            store.setState({
                ...store.getState(),
                actionFailure: undefined,
                mutationError: undefined,
            });
            // The row leaves immediately, but the promise below answers only
            // after the authoritative catalog confirms removal or the mutation
            // stream reports a refusal.
            internal.setState((state) => ({
                catalog: {
                    ...state.catalog,
                    worktrees: state.catalog.worktrees.filter((entry) => entry.id !== worktreeId),
                },
            }));
            publish();
            return await new Promise<HappyAgentWorktreeArchiveResult>((resolve) => {
                const mutationId = connectMutationTrack(
                    deps.connectActions.archiveWorkspace(projectId, worktreeId),
                );
                const waiter: WorktreeArchiveWaiter = { worktreeId, resolve };
                worktreeArchiveWaiters.set(mutationId, waiter);
                const unsubscribeCatalog = deps.catalogSource.subscribe(
                    () => {
                        void reconcile();
                    },
                    () => {
                        void reconcile();
                    },
                );
                const unsubscribeMutation = deps.connectMutationSubscribe(mutationRejected);
                waiter.stopObservation = () => {
                    unsubscribeCatalog();
                    unsubscribeMutation();
                };
                void reconcile();
            });
        },
        worktreeReorder: (projectId, worktreeId, afterId) =>
            mutate(async () => {
                const { catalog } = internal.getState();
                const projected = projectLocal(catalog, sessionsOf());
                const current = store.getState().projects;
                const peers =
                    (current.type === "ready" ? current.value : projected).find(
                        (project) => project.id === projectId,
                    )?.worktrees ?? [];
                if (!peers.some((entry) => entry.id === worktreeId)) return;
                const order = reorderedIds(
                    peers.map((entry) => entry.id),
                    worktreeId,
                    afterId,
                );
                internal.setState((state) => ({
                    optimisticWorkspaceOrders: new Map(state.optimisticWorkspaceOrders).set(
                        projectId,
                        order,
                    ),
                }));
                publish(projected);
                const mutationId = connectMutationTrack(
                    deps.connectActions.reorderWorkspace(worktreeId, afterId),
                );
                reorderMutations.set(mutationId, { kind: "workspace", projectId, order });
            }),
        projectReorder: (projectId, afterId) =>
            mutate(async () => {
                const { catalog } = internal.getState();
                const projected = projectLocal(catalog, sessionsOf());
                const current = store.getState().projects;
                const visible = current.type === "ready" ? current.value : projected;
                if (!visible.some((project) => project.id === projectId)) return;
                const order = reorderedIds(
                    visible.map((project) => project.id),
                    projectId,
                    afterId,
                );
                internal.setState({ optimisticProjectOrder: order });
                publish(projected);
                const mutationId = connectMutationTrack(
                    deps.connectActions.reorderProject(projectId, afterId),
                );
                reorderMutations.set(mutationId, { kind: "project", order });
            }),
        botCreate: async (input) => {
            store.setState({
                ...store.getState(),
                actionFailure: undefined,
                mutationError: undefined,
            });
            const name = input.name?.trim();
            // The connection names the bot, its workspace, and its agent in
            // this call stack, so the row stands under the Bots heading before
            // the request has left — wearing the name it was given — and the
            // reader is not made to wait on the host to see that anything
            // happened.
            const request = deps.connectActions.createBot(
                name === undefined || name.length === 0 ? undefined : name,
            );
            const botId = request.botId as HappyAgentBotId;
            botCreations.set(botId, {
                id: botId,
                workspaceId: request.workspaceId as HappyAgentWorktreeId,
                // What the host will call it too, so the row does not change
                // its name when the host's own listing takes over.
                name: name === undefined || name.length === 0 ? "New Bot" : name,
            });
            publish();
            try {
                const bot = await request.bot;
                // What the composer showed while the first message was written
                // is what the conversation runs with. The daemon knows the
                // agent by now, so each setting lands as an ordinary session
                // mutation.
                if (input.selection !== undefined) botSelectionApply(bot.agent.id, input.selection);
                // Handed back only once this list carries the bot. The address
                // is judged by this list's own guards when a file is placed in
                // the bot's workspace, and they refuse a group not listed here
                // — which for a moment after the host's answer it is not.
                await botListed(botId);
                // A bot's workspace is its group and its one agent is its one
                // conversation, so the bot the host answered with already holds
                // the whole address.
                return {
                    botId,
                    location: {
                        groupId: bot.workspaceId as HappyAgentGroupId,
                        sessionId: bot.agent.id as HappyAgentSessionId,
                    },
                };
            } catch (error) {
                // Nothing was made, so the row goes: what the reader watched
                // being created is not there to open. The creation surface
                // reports why.
                const failure = happyAgentUserError(error);
                if (!disposed) {
                    botCreations.delete(botId);
                    if (botAvatarIntents.get(botId)?.mutationId === undefined)
                        botAvatarIntents.delete(botId);
                    store.setState({ ...store.getState(), mutationError: failure });
                    publish();
                }
                throw failure;
            }
        },
        botRename: (botId, name) =>
            nameSave("bots", botId, name, () =>
                deps.connectActions.renameGroup({ kind: "bot", botId }, name),
            ),
        botUpdate: async (botId, update) => {
            store.setState({
                ...store.getState(),
                actionFailure: undefined,
                mutationError: undefined,
            });
            if (!internal.getState().catalog.bots.some((bot) => bot.id === botId))
                throw new UserError(t().desktop.sessions.botGone);
            const sent = connectMutationTrack(deps.connectActions.updateBot(botId, update));
            answeredMutationIds.add(sent);
            if (update.name !== undefined) {
                nameIntentSet("bots", botId, update.name, sent);
                internal.setState((state) => ({
                    catalog: { ...state.catalog, bots: nameIntentsApply(state.catalog.bots) },
                }));
                publish();
            }
            try {
                await deps.connectActions.renameWait(sent);
                nameIntentAnswered(sent);
            } catch (error) {
                throw happyAgentUserError(error);
            }
        },
        botAvatarUpdate: (botId, image) => botAvatarSend(botId, image),
        botPictureChoose: async (botId, file) => {
            botFailureWithdraw(botId);
            botPictureChoices.set(botId, file);
            let image: HappyAgentAvatarImage;
            try {
                image = await happyAgentProfilePhotoRead(file);
            } catch {
                if (disposed || botPictureChoices.get(botId) !== file) return true;
                botPictureChoices.delete(botId);
                // The checks are the profile photo's; the words are a bot's.
                const { botFailures } = store.getState();
                store.setState({
                    ...store.getState(),
                    botFailures: new Map(botFailures).set(botId, {
                        action: "picture",
                        error: new UserError(t().desktop.pictures.botPictureInvalid),
                    }),
                });
                publish();
                return false;
            }
            if (!disposed && botPictureChoices.get(botId) === file) botAvatarSend(botId, image);
            return true;
        },
        botAvatarRemove: (botId) => {
            botFailureWithdraw(botId);
            botPictureChoices.delete(botId);
            const current = internal.getState().catalog.bots.find((bot) => bot.id === botId);
            if (current?.avatar === undefined) return;
            const mutationId = connectMutationTrack(deps.connectActions.deleteBotAvatar(botId));
            botAvatarIntents.set(botId, { avatar: null, mutationId });
            botAvatarMutationIds.set(mutationId, botId);
            botAvatarAwait(botId, mutationId);
            internal.setState((state) => ({
                catalog: { ...state.catalog, bots: botAvatarIntentsApply(state.catalog.bots) },
            }));
            publish();
        },
        botArchive: (botId) =>
            removal(() => {
                const pending = botArchives.get(botId);
                if (pending !== undefined) return pending;
                if (!internal.getState().catalog.bots.some((bot) => bot.id === botId)) return true;
                botFailureWithdraw(botId);
                const mutationId = connectMutationTrack(deps.connectActions.archiveBot(botId));
                botArchives.set(botId, mutationId);
                return mutationId;
            }),
        subtaskArchive: (sessionId) =>
            removal(() => {
                const pending = subtaskArchives.get(sessionId);
                if (pending !== undefined) return pending;
                if (
                    !happyAgentBotSubtasks(subtaskRoots()).some(
                        (task) => task.conversation.id === sessionId,
                    )
                )
                    return true;
                subtaskFailureWithdraw(sessionId);
                const mutationId = connectMutationTrack(
                    deps.connectActions.setSessionArchived(sessionId, true),
                );
                subtaskMutations.set(mutationId, { sessionId, action: "archive" });
                subtaskArchives.set(sessionId, mutationId);
                return mutationId;
            }),
        subtaskStop: (sessionId) =>
            mutate(async () => {
                connectMutationTrack(deps.connectActions.stopRun(sessionId));
            }),
        subtaskReorder: (sessionId, afterId) =>
            mutate(async () => {
                // The row moves under the hand that dragged it, among its own
                // siblings only. The host's answer carries the moved task's new
                // place, and the next reconcile replaces this tree with its own.
                const siblingsReorder = (
                    tasks: readonly HappyAgentBotSubtask[],
                ): readonly HappyAgentBotSubtask[] => {
                    const ids = tasks.map((task) => task.conversation.id as HappyAgentSessionId);
                    if (ids.includes(sessionId)) {
                        if (afterId !== null && !ids.includes(afterId)) return tasks;
                        const byId = new Map(tasks.map((task) => [task.conversation.id, task]));
                        return reorderedIds(ids, sessionId, afterId).flatMap((id) => {
                            const task = byId.get(id);
                            return task === undefined ? [] : [task];
                        });
                    }
                    let changed = false;
                    const next = tasks.map((task) => {
                        const subtasks = siblingsReorder(task.subtasks);
                        if (subtasks === task.subtasks) return task;
                        changed = true;
                        return { ...task, subtasks };
                    });
                    return changed ? next : tasks;
                };
                const { bots, tasks } = internal.getState().catalog;
                const parentId = subtaskParentFind(subtaskRoots(), sessionId);
                if (parentId === undefined) return;
                let moved = false;
                const rootReorder = <Root extends HappyAgentSubtaskRoot>(root: Root): Root => {
                    const subtasks = siblingsReorder(root.subtasks);
                    if (subtasks === root.subtasks) return root;
                    moved = true;
                    return { ...root, subtasks };
                };
                const nextBots = bots.map(rootReorder);
                const nextTasks = tasks.map(rootReorder);
                if (!moved) return;
                internal.setState((state) => ({
                    catalog: { ...state.catalog, bots: nextBots, tasks: nextTasks },
                }));
                publish();
                subtaskFailureWithdraw(sessionId);
                const mutationId = connectMutationTrack(
                    deps.connectActions.reorderSubtask(sessionId, afterId),
                );
                subtaskMutations.set(mutationId, { sessionId, action: "reorder" });
                // Held over every read until the host's own tree agrees, so a
                // catalog published for something else meanwhile cannot put
                // the row back under the hand that just moved it.
                subtaskOrders.set(parentId, {
                    mutationId,
                    order: (subtaskSiblingsFind([...nextBots, ...nextTasks], parentId) ?? []).map(
                        (task) => task.conversation.id,
                    ),
                });
            }),
        botReorder: (botId, afterId) =>
            mutate(async () => {
                const { bots } = internal.getState().catalog;
                if (!bots.some((bot) => bot.id === botId)) return;
                // The row moves under the hand that dragged it. The catalog is
                // the one place bots are held, so reordering it there is what
                // the next publish reads; the host's own answer replaces the
                // whole catalog on the next reconcile.
                const order = reorderedIds(
                    bots.map((bot) => bot.id),
                    botId,
                    afterId,
                );
                const byId = new Map(bots.map((bot) => [bot.id, bot]));
                internal.setState((state) => ({
                    catalog: {
                        ...state.catalog,
                        bots: order.flatMap((id) => {
                            const bot = byId.get(id);
                            return bot === undefined ? [] : [bot];
                        }),
                    },
                }));
                publish();
                connectMutationTrack(deps.connectActions.reorderBot(botId, afterId));
            }),
        taskCreate: (input) => {
            store.setState({
                ...store.getState(),
                actionFailure: undefined,
                mutationError: undefined,
            });
            const name = input.name?.trim();
            const selection = input.selection;
            const { createTask, startHomeCard } = deps.connectActions;
            const named = name === undefined || name.length === 0 ? undefined : name;
            const draft = input.draft === true;
            const request =
                input.homeCardId !== undefined
                    ? startHomeCard(input.homeCardId, name ?? "", selection)
                    : input.content
                      ? createTask(named, selection, draft, input.first, input.content)
                      : input.first
                        ? createTask(named, selection, draft, input.first)
                        : createTask(named, selection, draft);
            const taskId = request.taskId as HappyAgentTaskId;
            deps.taskCreating?.(taskId, request.task);

            const failed = (failure: UserError): UserError => {
                if (!disposed && input.content === undefined)
                    store.setState({ ...store.getState(), mutationError: failure });
                return failure;
            };
            const created = request.task.then(
                () => undefined,
                (error: unknown) => {
                    // Whoever asked for content says it in words of its own.
                    if (input.content !== undefined) throw happyAgentUserError(error);
                    throw failed(
                        new UserError(
                            name
                                ? t().desktop.sessions.threadNotCreatedNamed({
                                      name,
                                      error: happyAgentUserError(error).message,
                                  })
                                : t().desktop.sessions.threadNotCreated({
                                      error: happyAgentUserError(error).message,
                                  }),
                        ),
                    );
                },
            );
            // Queue initial mode saves before the conversation can accept newer choices.
            const saved = Promise.all(
                selection === undefined
                    ? []
                    : botSelectionApply(request.agentId, selection).map((id) => {
                          answeredMutationIds.add(id);
                          return deps.connectActions.sessionModeSaveWait(id);
                      }),
            );
            void saved.catch(() => undefined);
            const ready = created.then(async () => {
                try {
                    await saved;
                } catch (error) {
                    throw failed(
                        new UserError(
                            name
                                ? t().desktop.sessions.threadSetupUnconfirmedNamed({
                                      name,
                                      error: happyAgentUserError(error).message,
                                  })
                                : t().desktop.sessions.threadSetupUnconfirmed({
                                      error: happyAgentUserError(error).message,
                                  }),
                        ),
                    );
                }
            });
            void created.catch(() => undefined);
            void ready.catch(() => undefined);
            return {
                taskId,
                ...(request.queued ? { queued: request.queued } : {}),
                location: {
                    groupId: request.workspaceId as HappyAgentGroupId,
                    sessionId: request.agentId as HappyAgentSessionId,
                },
                created,
                ready,
            };
        },
        taskDraftSelectionUpdate: (sessionId, selection) => {
            if (!disposed) botSelectionApply(sessionId, selection);
        },
        taskFailureDismiss: taskFailureWithdraw,
        subtaskFailureDismiss: subtaskFailureWithdraw,
        botFailureDismiss: botFailureWithdraw,
        actionFailureReport: (error) => {
            if (!disposed) store.setState({ ...store.getState(), actionFailure: error });
        },
        actionFailureDismiss: () => {
            if (!disposed && store.getState().actionFailure !== undefined)
                store.setState({ ...store.getState(), actionFailure: undefined });
        },
        taskRename: (taskId, name) =>
            nameSave("tasks", taskId, name, () => {
                const mutationId = deps.connectActions.renameTask(taskId, name);
                taskMutations.set(mutationId, { taskId, action: "rename" });
                return mutationId;
            }),
        taskLayoutUpdate: (taskId, layout) => {
            if (disposed) return;
            const task = internal.getState().catalog.tasks.find((entry) => entry.id === taskId);
            if (task === undefined) return;
            layoutUpdate(
                { kind: "task", taskId },
                task.conversation.id as HappyAgentSessionId,
                layout,
            );
        },
        subtaskLayoutUpdate: (sessionId, layout) => {
            if (disposed) return;
            const subtask = happyAgentBotSubtasks(subtaskRoots()).find(
                (entry) => entry.conversation.id === sessionId,
            );
            if (subtask === undefined) return;
            layoutUpdate({ kind: "subtask", sessionId }, sessionId, layout);
        },
        taskJoin: (taskId) =>
            mutate(async () => {
                const task = internal.getState().catalog.tasks.find((entry) => entry.id === taskId);
                if (task === undefined || task.archived) return;
                taskFailureWithdraw(taskId);
                taskJoinSend(taskId);
            }),
        taskLeave: (taskId) =>
            removal(() => {
                const pending = taskLeaves.get(taskId);
                if (pending !== undefined) return pending;
                const task = internal.getState().catalog.tasks.find((entry) => entry.id === taskId);
                if (task?.membership === undefined) return true;
                taskFailureWithdraw(taskId);
                // The row goes under the hand that closed it. The host's answer
                // takes the membership away; a refusal brings the row back.
                const mutationId = connectMutationTrack(deps.connectActions.leaveTask(taskId));
                taskMutations.set(mutationId, { taskId, action: "leave" });
                taskLeaves.set(taskId, mutationId);
                return mutationId;
            }),
        taskReorder: (taskId, afterId) =>
            mutate(async () => {
                const listed = store.getState().tasks;
                if (!listed.some((task) => task.id === taskId)) return;
                if (afterId !== null && !listed.some((task) => task.id === afterId)) return;
                taskFailureWithdraw(taskId);
                const order = reorderedIds(
                    listed.map((task) => task.id),
                    taskId,
                    afterId,
                );
                const mutationId = connectMutationTrack(
                    deps.connectActions.reorderTask(taskId, afterId),
                );
                taskMutations.set(mutationId, { taskId, action: "reorder" });
                // Held over every read until the host's own list agrees, so a
                // catalog published for something else meanwhile cannot put the
                // row back under the hand that just moved it.
                taskOrder = { mutationId, order };
                publish();
            }),
        taskArchive: (taskId) =>
            removal(() => {
                const pending = taskArchives.get(taskId);
                if (pending !== undefined) return pending;
                const task = internal.getState().catalog.tasks.find((entry) => entry.id === taskId);
                if (task === undefined || task.archived) return true;
                if (!task.canArchive) return false;
                taskFailureWithdraw(taskId);
                // The row goes under the hand that archived it; a refusal,
                // which names who may archive it, brings the row back.
                const mutationId = connectMutationTrack(deps.connectActions.archiveTask(taskId));
                taskMutations.set(mutationId, { taskId, action: "archive" });
                taskArchives.set(taskId, mutationId);
                return mutationId;
            }),
        taskPrivateUpdate: (taskId, isPrivate) => {
            if (disposed) return;
            const task = internal.getState().catalog.tasks.find((entry) => entry.id === taskId);
            if (task === undefined) return;
            taskFailureWithdraw(taskId);
            // Only a private task has a timer: one leaving private goes
            // without it, cleared first so the host never sees the two apart.
            if (
                !isPrivate &&
                (task.selfDestructAt !== undefined ||
                    (taskSelfDestructChoices.get(taskId)?.choice ?? "off") !== "off")
            ) {
                const cleared = connectMutationTrack(
                    deps.connectActions.setTaskSelfDestruct(taskId, null),
                );
                taskMutations.set(cleared, { taskId, action: "privacy" });
                taskSelfDestructChoices.set(taskId, { mutationId: cleared, choice: "off" });
            }
            const mutationId = connectMutationTrack(
                deps.connectActions.setTaskPrivate(taskId, isPrivate),
            );
            taskMutations.set(mutationId, { taskId, action: "privacy" });
            taskPrivacyIntents.set(taskId, { mutationId, private: isPrivate });
            publish();
            // The connection adopts the host's task before this answers, so what it
            // lists then, a change made since included, is what shows.
            deps.connectActions.taskPrivacyWait?.(mutationId).then(
                () => {
                    if (disposed || taskPrivacyIntents.get(taskId)?.mutationId !== mutationId)
                        return;
                    taskPrivacyIntents.delete(taskId);
                    taskMutations.delete(mutationId);
                    pendingMutationIds.delete(mutationId);
                    void reconcile();
                },
                () => undefined,
            );
        },
        taskSelfDestructUpdate: (taskId, choice) => {
            if (disposed) return;
            const task = internal.getState().catalog.tasks.find((entry) => entry.id === taskId);
            if (task === undefined) return;
            taskFailureWithdraw(taskId);
            const mutationId = connectMutationTrack(
                deps.connectActions.setTaskSelfDestruct(
                    taskId,
                    HAPPY_AGENT_TASK_SELF_DESTRUCT_MS[choice],
                ),
            );
            taskMutations.set(mutationId, { taskId, action: "privacy" });
            taskSelfDestructChoices.set(taskId, { mutationId, choice });
            publish();
        },
        taskDelete: (taskId) =>
            removal(() => {
                const pending = taskDeletes.get(taskId);
                if (pending !== undefined) return pending;
                const task = internal.getState().catalog.tasks.find((entry) => entry.id === taskId);
                if (task === undefined) return true;
                taskFailureWithdraw(taskId);
                const mutationId = connectMutationTrack(deps.connectActions.deleteTask(taskId));
                taskMutations.set(mutationId, { taskId, action: "delete" });
                taskDeletes.set(taskId, mutationId);
                return mutationId;
            }),
        taskUnarchive: (taskId) =>
            mutate(async () => {
                const task = internal.getState().catalog.tasks.find((entry) => entry.id === taskId);
                if (task === undefined || !task.archived || !task.canArchive) return;
                taskFailureWithdraw(taskId);
                const mutationId = connectMutationTrack(deps.connectActions.unarchiveTask(taskId));
                taskMutations.set(mutationId, { taskId, action: "unarchive" });
            }),
        taskRestore: (taskId) => {
            if (disposed || taskRestores.has(taskId)) return;
            taskRestores.set(taskId, {
                archivingAsked: false,
                archivedAsked: false,
                joinAsked: false,
                mutationIds: new Set(),
            });
            taskRestoresAdvance(internal.getState().catalog.tasks);
            publish();
        },
        projectRename: (projectId, name) =>
            mutate(async () => {
                // The new name shows immediately: renaming is a direct
                // manipulation of a label, and a name that lags behind the
                // typing that produced it reads as the rename having failed.
                // The reconcile below is what makes the host's answer final.
                internal.setState((state) => ({
                    catalog: {
                        ...state.catalog,
                        projects: state.catalog.projects.map((project) =>
                            project.id === projectId ? { ...project, name } : project,
                        ),
                    },
                }));
                publish();
                connectMutationTrack(
                    deps.connectActions.renameGroup({ kind: "project", projectId }, name),
                );
            }),
        worktreeRename: (projectId, worktreeId, name) =>
            mutate(async () => {
                internal.setState((state) => ({
                    catalog: {
                        ...state.catalog,
                        worktrees: state.catalog.worktrees.map((worktree) =>
                            worktree.id === worktreeId ? { ...worktree, name } : worktree,
                        ),
                    },
                }));
                publish();
                connectMutationTrack(
                    deps.connectActions.renameGroup(
                        { kind: "workspace", projectId, workspaceId: worktreeId },
                        name,
                    ),
                );
            }),
        async projectArchive(projectId) {
            if (!internal.getState().catalog.projects.some((project) => project.id === projectId)) {
                return { type: "archived" };
            }

            return await new Promise<HappyAgentProjectArchiveResult>((resolve) => {
                const mutationId = connectMutationTrack(
                    deps.connectActions.projects.archive(projectId),
                );
                const waiter: ProjectArchiveWaiter = { projectId, resolve };
                projectArchiveWaiters.set(mutationId, waiter);

                // The mounted workspace normally owns equivalent subscriptions,
                // but this result must remain truthful if that reader unmounts
                // while the archive is in flight. Keep a scoped observation
                // until the authoritative project disappears or is refused.
                const unsubscribeCatalog = deps.catalogSource.subscribe(
                    () => {
                        void reconcile();
                    },
                    () => {
                        void reconcile();
                    },
                );
                const unsubscribeMutation = deps.connectMutationSubscribe(mutationRejected);
                waiter.stopObservation = () => {
                    unsubscribeCatalog();
                    unsubscribeMutation();
                };
                void reconcile();
            });
        },
        async projectSettingsRead(projectId) {
            const { project } = await deps.client.getProject(projectId);
            return happyAgentProjectSettingsProject(project);
        },
        async projectSettingsUpdate(projectId, settings, mutationId) {
            try {
                // The `/v0` answer is the host's own read of the project
                // after the write, not an echo of the request, so this is the
                // authoritative read-back rather than the question asked twice.
                // A disposed store still returns it: the caller asked, the host
                // answered, and losing the surface does not unmake either.
                return {
                    type: "saved",
                    state: await deps.client.getProject(projectId).then(async ({ project }) => {
                        const updated = await deps.client.replaceProjectSettings(
                            projectId,
                            { ...happyAgentProjectSettingsRequest(settings), mutationId },
                            { ifMatch: project.version },
                        );
                        return happyAgentProjectSettingsProject(updated.project);
                    }),
                };
            } catch (error) {
                return { type: "failed", error: happyAgentUserError(error) };
            }
        },
        projectsChangedSubscribe(listener) {
            return deps.catalogSource.subscribe(
                () => {
                    if (!disposed) listener();
                },
                () => {
                    if (!disposed) listener();
                },
            );
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            // A wait that outlives its surface would leave its caller's promise
            // pending for the life of the process, so disposal answers it.
            const cancelled = new Error("The workspace list was closed.");
            const waiters = [...worktreeWaiters.values()].flat();
            worktreeWaiters.clear();
            for (const waiter of waiters) waiter.reject(cancelled);
            for (const mutationId of removalWaiters.keys()) removalSettle(mutationId, false);
            const botWaiting = [...botWaiters.values()].flat();
            botWaiters.clear();
            for (const waiter of botWaiting) waiter.reject(cancelled);
            for (const mutationId of projectArchiveWaiters.keys()) {
                projectArchiveSettle(mutationId, {
                    type: "failed",
                    error: happyAgentUserError(cancelled),
                });
            }
            for (const mutationId of worktreeArchiveWaiters.keys()) {
                worktreeArchiveSettle(mutationId, {
                    type: "failed",
                    error: happyAgentUserError(cancelled),
                });
            }
            for (const mutationId of sessionRestoreWaiters.keys()) {
                sessionRestoreSettle(mutationId, {
                    type: "failed",
                    error: happyAgentUserError(cancelled),
                });
            }
            sessionArchiveIntents.clear();
            sessionArchiveMutationIds.clear();
            botAvatarIntents.clear();
            botAvatarMutationIds.clear();
            botPictureChoices.clear();
            nameIntents.clear();
            botCreations.clear();
            stop();
            storeUnsub();
            listeners.clear();
        },
    };
}

/** The address of a session: its group, then itself. */
/** Whether a group is the workspace of a bot the server's policies took from the reader. */
function botDisabled(catalog: HappyAgentProjectCatalog, groupId: HappyAgentGroupId): boolean {
    return catalog.bots.some((bot) => bot.workspaceId === groupId && bot.disabledAt !== undefined);
}

function sessionLocationOf(
    session:
        | {
              readonly id: HappyAgentSessionId;
              readonly scope: HappyAgentSession["scope"];
          }
        | {
              readonly id: HappyAgentSessionId;
              readonly projectId: HappyAgentProjectId;
              readonly worktreeId?: HappyAgentWorktreeId;
          },
): HappyAgentSessionLocation {
    return {
        sessionId: session.id,
        groupId:
            "scope" in session
                ? session.scope.kind === "workspace"
                    ? session.scope.worktreeId
                    : session.scope.projectId
                : happyAgentSessionGroupIdOf(session),
    };
}

/** A session the reader just opened: nothing in it is unread any more. */
function sessionReadLocally(session: HappyAgentSessionSummary): HappyAgentSessionSummary {
    const {
        unreadReason: _reason,
        unreadSince: _since,
        unreadCount: _count,
        unreadMentioned: _mentioned,
        unreadMentionAgentId: _mentionAgentId,
        ...read
    } = session;
    return read;
}

/** A bot's or task's chat the reader just opened: nothing in it is unread any more. */
function conversationReadLocally(conversation: ConversationSummary): ConversationSummary {
    const {
        unreadSince: _since,
        unreadCount: _count,
        unreadMentioned: _mentioned,
        unreadMentionAgentId: _mentionAgentId,
        ...read
    } = conversation;
    return { ...read, unread: false };
}
