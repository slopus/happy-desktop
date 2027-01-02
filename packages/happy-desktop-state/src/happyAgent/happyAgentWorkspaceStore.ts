import { agentContextFilePathValid } from "happy-desktop-client";
import {
    HAPPY_AGENT_TASK_UNNAMED,
    taskContentFormat,
    type HappyAgentTaskContent,
    type HappyAgentTaskContentMadeKind,
} from "../taskContent/taskContentRead.js";
import { happyAgentTaskContentShown } from "../taskContent/taskContents.js";
import {
    projectOverviewAppTabId,
    type HappyAgentProjectOverviewApp,
} from "../teamProjects/projectOverview.js";
import {
    happyAgentTeamProjectAgentOf,
    happyAgentTeamProjectAgents,
    happyAgentTeamProjectConversations,
    happyAgentTeamProjectOpens,
} from "../teamProjects/teamProject.js";
import type {
    HappyMessagingForwarding,
    HappyMessagingReplying,
} from "../messaging/messagingTypes.js";
import type { HappyMessagePinsStore } from "../pins/messagePinsStore.js";
import type { HappyReceiptsStore } from "../receipts/receiptsStore.js";
import type { HappyTypingStore } from "../typing/typingStore.js";
import type { ConversationAuthor } from "../conversation/conversationAuthor.js";
import type {
    HappyAgentAutomatonLogLine,
    HappyAgentTranscriptDisplay,
} from "./happyAgentConversationProject.js";
import {
    HAPPY_CLOUD_ATTACHMENT_MAX_BYTES,
    happyCloudAttachmentValidate,
    type HappyCloudAttachmentFile,
    HAPPY_CLOUD_MESSAGE_MAX_FILES,
} from "./happyAgentAttachmentPlacement.js";
import {
    happyAgentAttachmentCompressionsCreate,
    happyAgentAttachmentCompressionsNone,
    type HappyAgentAttachmentCompressionsStore,
} from "./happyAgentAttachmentCompression.js";
import {
    HAPPY_AGENT_TASK_LAYOUT_FILE_SIZE,
    happyAgentTaskLayoutFilePathValid,
    happyAgentLayoutOwnerEntry,
    happyAgentTaskLayoutSizeClamp,
    happyAgentTaskLayoutSizeSame,
    happyAgentTaskLayoutTabOpen,
    type HappyAgentTaskLayout,
    type HappyAgentTaskLayoutSize,
} from "./happyAgentTaskLayout.js";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type { SidebarReadAheadRows } from "../happyAgentConnection/types.js";
import { happyAgentPanelChatOpen, type HappyAgentPanelChatHandle } from "./happyAgentPanelChat.js";
import type { HappyAgentDeviceBridgesStore } from "./happyAgentDeviceBridgesStore.js";
import type { HappyAgentDeviceBridgeSupportStore } from "./happyAgentDeviceBridgeSupportStore.js";
import type { HappyAgentToolMediaDocumentStore } from "./happyAgentToolMediaDocumentStore.js";
import type { HappyAgentAgentTitlesStore } from "./happyAgentAgentTitlesStore.js";
import type { HappyAgentGlobalSkill } from "./happyAgentGlobalSkillsStore.js";
import { createStore } from "zustand/vanilla";
import {
    happyAgentBotSubtasks,
    happyAgentTaskDepths,
    type HappyAgentSubtaskRoot,
} from "./happyAgentBotSubtasks.js";
import {
    entryKey,
    entryTrace,
    entryTraceWith,
    type ConversationEntry,
    type ConversationErrorAssistance,
    type ConversationErrorAssistanceEntry,
    type ConversationRetrying,
    type ConversationTurnEnd,
} from "../conversation/conversationEntry.js";
import type { HappyAgentSticker } from "../stickers/stickerTypes.js";
import { happyAgentChatDraftAppend } from "./happyAgentChatDraftAppend.js";
import {
    happyAgentChiefOfStaffRequestText,
    type HappyAgentChiefOfStaffRequest,
} from "./happyAgentChiefOfStaffRequest.js";
import {
    happyAgentErrorAssistanceOffer,
    happyAgentErrorAssistanceText,
} from "./happyAgentErrorAssistance.js";
import {
    happyAgentChannelMentionPlaces,
    happyAgentMentionPlaces,
} from "./happyAgentMentionPlaces.js";
import {
    HAPPY_AGENT_FILE_LINK_READ_ONLY_REFUSAL,
    happyAgentFileLinkReadOnlyRefusal,
    happyAgentFileLinkReadFailure,
    type HappyAgentFileLink,
    type HappyAgentFileLinkTarget,
} from "./happyAgentFileLink.js";
import type { ConversationSummary } from "../conversation/conversationSummary.js";
import type { Loadable } from "../conversation/loadable.js";
import { UserError, type AgentTurnTraceSummary } from "../types.js";
import {
    composerStoreCreate,
    composerCarriedMessageIs,
    composerHeldDraft,
    type ComposerAttachment,
    type ComposerCarriedMessage,
    type ComposerCommand,
    type ComposerMention,
    type ComposerMentionTrigger,
    type ComposerMessageQuote,
    type ComposerReviewComment,
    type ComposerSnapshot,
    type ComposerSource,
    composerSourceOf,
    type ComposerStore,
} from "../modules/composer/composerState.js";
import type {
    HappyAgentChatHandle,
    HappyAgentWorkspaceClient,
    HappyAgentWorkspaceFilesChanged,
} from "./happyAgentClient.js";
import type {
    HappyAgentTeamProjectTab,
    HappyAgentFileTabMemory,
    HappyAgentRecentTabMemory,
} from "./happyAgentWorkspaceMemory.js";
import {
    HAPPY_AGENT_RETAINED_PAGE_SIZE,
    happyAgentConversationRetentionNormalize,
    type HappyAgentConversationRetention,
    type HappyAgentRetainedConversationsSnapshot,
    type HappyAgentRetainedConversationsStore,
} from "./happyAgentConversationRetention.js";
import {
    HAPPY_AGENT_VIEW_PREFERENCES_EMPTY,
    happyAgentViewPreferencesParse,
    happyAgentViewPreferencesTiersUpdate,
    happyAgentViewPreferencesUpdate,
    type HappyAgentGroupViewPreferences,
    type HappyAgentViewPreferencesDocument,
    type HappyAgentViewPreferencesPersistence,
} from "./happyAgentViewPreferences.js";
import {
    happyAgentScrollMemoryDocument,
    happyAgentScrollMemoryParse,
    type HappyAgentScrollMemoryPersistence,
} from "./happyAgentScrollMemory.js";
import {
    HAPPY_AGENT_TASK_CONTEXT_PATH,
    taskContextBrowseStart,
    taskContextEntriesKeep,
    taskContextParent,
    taskContextProject,
    taskContextWithin,
    type HappyAgentTaskContextPlace,
    type HappyAgentTaskContextSnapshot,
    type TaskContextBrowse,
} from "./happyAgentTaskContext.js";
import type { HappyAgentHost } from "./happyAgentHost.js";
import type {
    HappyAgentChatSnapshot,
    HappyAgentChatStore,
    HappyAgentOpenImage,
    HappyAgentTraceViewer,
    HappyAgentWorkingWait,
} from "./happyAgentChatStore.js";
import {
    happyAgentAttachmentTextAppend,
    happyAgentComposerAttachmentCreate,
    happyAgentComposerAttachmentPreviewRelease,
    happyAgentComposerAttachmentPreviewRenew,
    HAPPY_AGENT_COMPOSER_FILE_MAX_BYTES,
    happyAgentComposerAttachmentsValidate,
    happyAgentImageInputsOf,
    happyAgentMessageTextOf,
    happyAgentWorkspaceAttachmentData,
} from "./happyAgentComposerAttachment.js";
import {
    happyAgentChangeTiersStoreCreate,
    type HappyAgentChangeTiersStore,
} from "./happyAgentChangeTiersStore.js";
import {
    happyAgentPanelStoreCreate,
    type HappyAgentPanelSnapshot,
    type HappyAgentActivitySection,
    type HappyAgentPanelStore,
    type HappyAgentPanelTabId,
    type HappyAgentViewPlacement,
} from "./happyAgentPanelStore.js";
import {
    happyAgentSessionDraftStoreOwnedCreate,
    type HappyAgentSessionDraftSnapshot,
    type HappyAgentSessionDraftStore,
    type HappyAgentSessionDraftWriter,
} from "./happyAgentSessionDraftStore.js";
import {
    happyAgentGroupAccessOf,
    happyAgentGroupAccessRefused,
    happyAgentGroupUnlistedRefusal,
    type HappyAgentArchiveStatus,
    type HappyAgentGroupAccess,
} from "./happyAgentGroupAccess.js";
import {
    HAPPY_AGENT_ACTION_OK,
    happyAgentActionFailed,
    happyAgentUserError,
    deepEqual,
} from "./happyAgentSupport.js";
import type {
    HappyAgentActivity,
    HappyAgentActivityAddress,
    HappyAgentActivityModel,
    HappyAgentConversationSource,
} from "./happyAgentActivity.js";
import { orderKeyAfter } from "../utils/orderKeyAfter.js";
import { orderKeySequence } from "../utils/orderKeySequence.js";
import type {
    HappyAgentProjectArchiveResult,
    HappyAgentWorktreeArchiveResult,
    HappyAgentSessionListSnapshot,
    HappyAgentSessionListStore,
    HappyAgentSessionLocation,
    HappyAgentTaskCreation,
} from "./happyAgentSessionListStore.js";
import type {
    HappyAgentBackgroundProcess,
    HappyAgentBot,
    HappyAgentBotSubtask,
    HappyAgentChangedFileDocument,
    HappyAgentFileSearchResult,
    HappyAgentBotId,
    HappyAgentTask,
    HappyAgentTaskId,
    HappyAgentTaskSelfDestruct,
    HappyAgentGitChangedFile,
    HappyAgentGoal,
    HappyAgentGroupId,
    HappyAgentFailureSwitchTarget,
    HappyAgentLayoutOwner,
    HappyAgentMenusSnapshot,
    HappyAgentModelSelection,
    HappyAgentPermissionMode,
    HappyAgentProjectCompute,
    HappyAgentProjectSettingsState,
    HappyAgentProjectId,
    HappyAgentQueuedMessage,
    HappyAgentCompute,
    HappyAgentRepositoryBinding,
    HappyAgentContextGauge,
    HappyAgentOpenInTarget,
    HappyAgentWorkspaceFiles,
    HappyAgentWorkspaceFilesUnavailable,
    HappyAgentWorkspaceFileTreeDirectory,
    HappyAgentWorkspaceFileBytes,
    HappyAgentWorkspaceFileDocument,
    HappyAgentScrollPosition,
    HappyAgentSelection,
    HappyAgentServiceTier,
    HappyAgentSession,
    HappyAgentSessionCreateInput,
    HappyAgentSessionId,
    HappyAgentSessionUsage,
    SubagentSummary,
    HappyAgentTodo,
    HappyAgentThinkingLevel,
    HappyAgentUserInputAnswers,
    HappyAgentWorkingPhase,
    HappyAgentWorktreeId,
    HappyCloudFileBlock,
} from "./happyAgentTypes.js";
import { t } from "happy-desktop-i18n";

/** Happy Cloud serves no terminal routes, so its panel offers none. */
const happyCloudNoTerminals = (): string => t().desktop.workspace.cloudNoTerminals;

/** Desktop-owned commands appended after the selected agent's ordered catalog. */
export function happyAgentComposerCommands(): readonly ComposerCommand[] {
    const words = t().desktop.slashCommands;
    return [
        {
            id: "usage",
            label: "/usage",
            description: words.usage,
            hasArguments: false,
        },
        {
            id: "tasks",
            label: "/tasks",
            description: words.tasks,
            hasArguments: false,
        },
        {
            id: "agents",
            label: "/agents",
            description: words.agents,
            hasArguments: false,
        },
        {
            id: "goal",
            label: "/goal",
            description: words.goal,
            hasArguments: false,
        },
        {
            id: "ps",
            label: "/ps",
            description: words.ps,
            hasArguments: false,
        },
        {
            id: "abort",
            label: "/abort",
            description: words.abort,
            hasArguments: false,
        },
    ];
}

/** Groups commands ahead of skills while preserving the daemon's order within each group. */
function composerCommandsProject(
    commands: HappyAgentChatSnapshot["slashCommands"],
): readonly ComposerCommand[] {
    const provided = commands.map((command) => ({
        id: command.name,
        label: `/${command.name}`,
        description: command.description,
        hasArguments: command.hasArguments,
        ...(command.kind === undefined ? {} : { kind: command.kind }),
    }));
    const providedIds = new Set(provided.map((command) => command.id));
    const commandsProvided = provided.filter((command) => command.kind !== "skill");
    const skillsProvided = provided.filter((command) => command.kind === "skill");
    return [
        ...commandsProvided,
        ...happyAgentComposerCommands().filter((command) => !providedIds.has(command.id)),
        ...skillsProvided,
    ];
}

/**
 * What a group's composer offers before its first conversation exists: the
 * Happy Agent's global skills, as that conversation's agent would offer them.
 * Commands an agent runs are not offered, since there is no agent yet.
 */
function globalSkillCommandsProject(
    skills: readonly HappyAgentGlobalSkill[],
): readonly ComposerCommand[] {
    return skills.map((skill) => ({
        id: skill.name,
        label: `/${skill.name}`,
        description: skill.description,
        hasArguments: true,
        kind: "skill",
    }));
}

/** Number of `@`-mention candidates a local composer asks the workspace for. */
const MENTION_LIMIT = 8;

/**
 * How far back one group's tab history is kept. It exists to answer "what was
 * behind the tab I just closed", which a few dozen entries answer completely.
 */
const TAB_HISTORY_LIMIT = 50;

/** One open file's tab id: the file itself, inside the group it was opened from. */
function fileTabIdOf(groupId: HappyAgentGroupId, path: string): string {
    return `${groupId}\u0000${path}`;
}

/**
 * A linked file's tab id. It is not the id the same file has as a tab of its
 * own workspace: that one is editable and belongs to that workspace's strip,
 * and a preview read through a link must never be mistaken for it.
 */
function fileLinkTabIdOf(workspaceId: HappyAgentGroupId, path: string): string {
    return `link\u0000${workspaceId}\u0000${path}`;
}

/**
 * A file of a task's layout. It is neither of the workspace's strips'
 * tabs: the layout holds it, and the tab drawing it reads it.
 */
function taskFileTabIdOf(workspaceId: HappyAgentGroupId, path: string): string {
    return `task\u0000${workspaceId}\u0000${path}`;
}

/**
 * The open conversation: its shared entries plus run lifecycle, queued
 * steering, tasks and subagents, background processes, usage, and the
 * model/effort/permission pickers. Loading uses the shared `Loadable` vocabulary.
 */
export interface HappyAgentConversationSnapshot {
    readonly delivery?: HappyAgentChatSnapshot["delivery"];
    readonly conversationId: HappyAgentSessionId;
    readonly ready: boolean;
    readonly session: Loadable<HappyAgentSession>;
    readonly title?: string;
    readonly subtitle?: string;
    readonly entries: readonly ConversationEntry[];
    /** When live messages arrived; see `HappyAgentChatSnapshot`. */
    /** Its first message is on its way, and still in the composer (`HappyAgentChatSnapshot.sendHeld`). */
    readonly sendHeld?: true;
    readonly arrivals: HappyAgentChatSnapshot["arrivals"];
    /** Who signs the agent's messages, when not Happy; see `HappyAgentChatSnapshot`. */
    readonly agentAuthor?: ConversationAuthor;
    /** How much of the transcript is shown; see `HappyAgentTranscriptDisplay`. */
    readonly transcriptDisplay?: HappyAgentTranscriptDisplay;
    /** An automaton's log lines; see `HappyAgentChatSnapshot`. */
    readonly automatonLog?: readonly HappyAgentAutomatonLogLine[];
    readonly errorAssistance: readonly ConversationErrorAssistanceEntry[];
    /**
     * The conversation's composer. A source rather than the draft itself: a
     * keystroke changes the draft and nothing else, so it reaches whatever
     * reads the composer and leaves this snapshot, and every surface drawn
     * from it, as they were.
     */
    readonly composer: ComposerSource;
    readonly running: boolean;
    readonly steeringSendId?: string;
    /**
     * Agents this conversation delegated to are still working. With `running`
     * false, it is only their work that is going.
     */
    readonly subagentsRunning: boolean;
    readonly workingPhase: HappyAgentWorkingPhase;
    /** Display-ready activity text from the agent, when it describes its work. */
    readonly workingLabel?: string;
    /** The scheduled wait the agent is inside, so a surface can count it down. */
    readonly workingWait?: HappyAgentWorkingWait;
    /** The automatic recovery the turn is running, which the working line reports. */
    readonly retrying?: ConversationRetrying;
    readonly runStartedAt?: number;
    readonly turnElapsedMs?: number;
    readonly transcriptComplete: boolean;
    readonly loadingMore: boolean;
    readonly loadMoreError?: string;
    readonly queuedMessages: readonly HappyAgentQueuedMessage[];
    readonly requestSubmissions: HappyAgentChatSnapshot["requestSubmissions"];
    readonly requestSelections: HappyAgentChatSnapshot["requestSelections"];
    readonly tasks: readonly HappyAgentTodo[];
    readonly goal?: HappyAgentGoal;
    readonly subagents: readonly SubagentSummary[];
    readonly backgroundProcesses: readonly HappyAgentBackgroundProcess[];
    /** Every call that edited files, folded turns included; see `HappyAgentChatSnapshot`. */
    readonly fileEdits: HappyAgentChatSnapshot["fileEdits"];
    /** Background terminal ids classified from the live transcript/process projection. */
    readonly detachedBackgroundProcessIds: ReadonlySet<number>;
    readonly showReasoning: boolean;
    /** Finished turns the reader expanded, so their trace entries stay listed. */
    readonly expandedTurnIds: ReadonlySet<string>;
    readonly expandedMessageIds: ReadonlySet<string>;
    readonly usage?: HappyAgentSessionUsage;
    readonly usageLoading: boolean;
    readonly usageError?: string;
    /** Room left in the context window, when the model declares one. */
    readonly contextGauge?: HappyAgentContextGauge;
    /** Where its tools run, on a Happy Cloud server; absent on a Happy Agent. */
    readonly compute?: HappyAgentCompute;
    /** The repository its agent attached, on a Happy Cloud server. */
    readonly repository?: HappyAgentRepositoryBinding;
    readonly activityPanelOpen: boolean;
    /** The transcript image opened full size, if any. */
    readonly openImage?: HappyAgentOpenImage;
    readonly menus?: HappyAgentMenusSnapshot;
    /**
     * Whether the model can still be changed. The daemon refuses one while a run
     * is active or work is queued behind it, so the picker says so rather than
     * letting a choice be made that the next message would fail to apply.
     */
    readonly modelLocked: boolean;
    /** Whether a failure card may offer switching to another account and model. */
    readonly failureSwitchSupported: boolean;
    /**
     * Where this conversation was last being read, when it has been read before.
     * Absent opens at the newest message.
     */
    readonly scrollPosition?: HappyAgentScrollPosition;
    /**
     * Counts the times the reader was taken to a message of this conversation;
     * a new count lays the transcript out again at its scroll position.
     */
    readonly revealKey?: number;
    /** The transcript row the reader was just taken to, marked for a moment. */
    readonly revealEntryKey?: string;
    /** Its messages can be linked to, and a link to one opens the conversation there. */
    readonly messageLinks?: true;
    /** Its messages can be forwarded; `conversationMessageForwarding` says which. */
    readonly messageForwards?: true;
    /** Its messages can be answered; `conversationMessageReplying` says which. */
    readonly messageReplies?: true;
    /** Its messages take emoji reactions. */
    readonly reactions?: true;
    /** A link to one of its messages was followed, and the reader may not see that message. */
    readonly messageUnavailable?: true;
    /**
     * A link in it to another agent was followed, and that agent's
     * conversation is there but not the reader's to see.
     */
    readonly agentNoAccess?: true;
    /** The reader's last reaction here the server refused or could not be reached for. */
    readonly reactionFailure?: { readonly key: number; readonly message: string };
    /** Why the last sticker was not sent, until dismissed or another is sent. */
    readonly stickerFailure?: string;
    /**
     * Published as the conversation was left, standing in until it is read
     * back. Whatever it received while out of sight is not in it yet, so a
     * view kept for it waits for the read rather than showing it and then
     * moving to it.
     */
    readonly standIn?: true;
}

/**
 * What a workspace tab shows: the file's text, its working-tree diff, or the
 * file itself rendered. `media` is what a picture, a video, or anything else
 * with no useful text opens as — its bytes reach the viewer whole rather than
 * being refused by a read that only knows how to return a string. `document` is
 * a file that is both: an HTML page is text one edits and a page one looks at,
 * so such a tab carries the file's text and an address the page loads from.
 */
export type HappyAgentFileTabKind = "file" | "diff" | "media" | "document";

/** A task's shared file tab's hold on the file it reads; see `taskFileWatch`. */
export interface HappyAgentTaskFileLease extends Disposable {
    /** The snapshot's file tab holding the file. */
    readonly tabId: string;
}

/**
 * A run of lines in one file, counted from 1 and including both ends — the way
 * every editor, every review, and every agent writing `Store.ts:120-148` counts
 * them. A single line is a range whose ends are equal, so nothing downstream
 * has to tell one line apart from several.
 */
export interface HappyAgentFileLineRange {
    readonly startLine: number;
    readonly endLine: number;
}

/**
 * A region of an open file that something asked to be shown, and which asking
 * it was.
 *
 * The region alone cannot say "show me this again": clicking the same reference
 * twice, or following it back after scrolling away, hands the viewer the lines
 * it is already holding and nothing happens. `requestId` is what makes each ask
 * a distinct event, so the viewer scrolls every time it is asked to and never
 * between times.
 */
export interface HappyAgentFileReveal extends HappyAgentFileLineRange {
    readonly requestId: number;
}

/** The link a file of another workspace was opened from. */
export interface HappyAgentFileLinkOrigin {
    readonly target: HappyAgentFileLinkTarget;
}

/** One workspace text file opened as a main-content document tab. */
export interface HappyAgentFileTabSnapshot {
    readonly id: string;
    /**
     * The project or worktree the file lives in. That is the whole of its
     * address: a file belongs to a checkout, not to whichever conversation was
     * open when it was clicked, so a tab outlives every session in its group.
     */
    readonly groupId: HappyAgentGroupId;
    readonly path: string;
    /** Viewer selected from file type and the live in-memory Git snapshot. */
    readonly kind: HappyAgentFileTabKind;
    /**
     * Which of the workspace's two strips is drawing this file — the main
     * content, or the panel beside the conversation. It is the only difference
     * between a file opened from the Files listing and the same file opened out
     * of a transcript: one file, one read, one editor, drawn in one of two
     * places. `"task"` is a file a task's layout shows, read for the
     * shared tab drawing it (`taskFileWatch`) and in neither strip.
     */
    readonly placement: HappyAgentViewPlacement | "task";
    /**
     * A single-click preview may be replaced by the next file previewed in this
     * group. Opening it permanently or editing it clears this flag.
     */
    readonly preview: boolean;
    /**
     * The region this tab was last asked to show, for a file reached through a
     * reference that named one. Absent for a file opened whole, which is every
     * file opened from the listing.
     */
    readonly reveal?: HappyAgentFileReveal;
    /**
     * What a file link (`happy://` or `happy-file://`) named, for a file of another agent's or
     * workspace's folder opened beside this conversation. `groupId` is then
     * that folder's workspace, which this Happy Agent's catalog need not list.
     *
     * Such a tab is a read-only preview held in the panel: it cannot be typed
     * into, saved, moved into the main content, or remembered as one of that
     * workspace's tabs, because the reader never went there. Absent for every
     * file of the checkout being read, including one a link named in it.
     */
    readonly linked?: HappyAgentFileLinkOrigin;
    /** A task's shared files can be viewed and downloaded, never edited. */
    readonly taskContext?: true;
    readonly revision: string;
    readonly document: Loadable<
        | HappyAgentWorkspaceFileDocument
        | HappyAgentChangedFileDocument
        | HappyAgentWorkspaceFileBytes
    >;
    /**
     * Identity of this authoritative read/render attempt. It changes before
     * every read and is committed only after the corresponding body is ready,
     * so late renderer completions cannot reveal newer or older bytes.
     */
    readonly presentationId: string;
    /** The last presentation this tab committed to the main-content body. */
    readonly displayedPresentationId?: string;
    /** The viewer kind that committed `displayedDocument`. */
    readonly displayedKind?: HappyAgentFileTabKind;
    /** The path whose pixels are retained in `displayedDocument`. */
    readonly displayedPath?: string;
    /** The exact ready document behind `displayedPresentationId`. */
    readonly displayedDocument?: HappyAgentFileDocument;
    /** True only while no ready document is available for this tab. */
    readonly loading: boolean;
    /**
     * True while a ready document remains visible and the requested
     * authoritative revision is being read again.
     */
    readonly revalidating: boolean;
    /**
     * Unsaved edit to this file's working-tree text. Present only once it has
     * been typed in, so an untouched tab shows what was read rather than a copy
     * of it that reloading would silently discard.
     */
    readonly draft?: string;
    /**
     * The hash of the text the edit was begun from, `null` when it had none.
     * Saving names it, so a file changed since refuses the write rather than
     * losing what was written there meanwhile.
     */
    readonly draftHash?: string | null;
    /** True while this tab's edit is being written back. */
    readonly saving: boolean;
    /**
     * Where this file is served as a page, for a `document` tab whose address
     * has been resolved. Absent for every other kind, and until the host has
     * answered — a page has nowhere to load from until then.
     */
    readonly previewUrl?: string;
    /**
     * Why this document has no address, when asking for one failed. The file
     * itself is unaffected and still reads as source; this is what stops the
     * rendered face from waiting on an answer that is never coming.
     */
    readonly previewError?: string;
    /**
     * A background read failed while this tab still had ready bytes. The bytes
     * remain usable, but this explains that they may not match the requested
     * revision.
     */
    readonly revalidationError?: UserError;
    /**
     * Why the last attempt to write this tab's edit back failed. The draft is
     * still here and still the only copy of what was typed; this is what says
     * so, because a save that reports nothing is indistinguishable from one
     * that worked.
     */
    readonly saveError?: UserError;
}

/** Confirm which version of this file may be discarded. */
export interface HappyAgentFileDiscardConfirmSnapshot {
    readonly replaceHash?: string;
    readonly tabId: string;
    readonly path: string;
}

type HappyAgentFileDocument =
    | HappyAgentWorkspaceFileDocument
    | HappyAgentChangedFileDocument
    | HappyAgentWorkspaceFileBytes;

type HappyAgentDocumentCacheIdentity = {
    readonly baseKey: string;
    readonly hash?: string;
};

type HappyAgentReadyDocumentCacheEntry = {
    readonly addressKey: string;
    readonly baseKey: string;
    readonly identity: HappyAgentDocumentCacheIdentity;
    readonly document: HappyAgentFileDocument;
    readonly weight: number;
};

type HappyAgentFileLoadRequest = {
    readonly controller: AbortController;
    readonly consumers: Set<string>;
    readonly promise: Promise<HappyAgentFileDocument>;
};

type HappyAgentWorkspaceFileTreeLoadRequest = {
    readonly cursor?: string;
    readonly generation: number;
    readonly groupId: HappyAgentGroupId;
    readonly path: string;
    /**
     * Re-reads a directory already listed because the disk under it changed. Its
     * answer replaces the listing instead of extending it, and the old rows stay
     * on screen until it lands.
     */
    readonly refresh?: true;
};

type HappyAgentFilePreprocessRequest = {
    readonly cacheBaseKey: string;
    readonly change?: HappyAgentGitChangedFile;
    readonly generation: number;
    readonly groupId: HappyAgentGroupId;
    readonly kind: HappyAgentFileTabKind;
    readonly path: string;
    readonly revision: string;
};

/** How long making content may take before it is opened without waiting for the server. */
const TASK_CONTENT_OPEN_MS = 1_500;

/** Bounds decoded source text retained between preview/tab lifetimes. */
const HAPPY_AGENT_READY_DOCUMENT_CACHE_MAX_ENTRIES = 48;
const HAPPY_AGENT_READY_DOCUMENT_CACHE_MAX_WEIGHT = 16 * 1024 * 1024;
/** Bounds speculative and reader-requested directory reads across the all-files tree. */
const HAPPY_AGENT_WORKSPACE_FILE_TREE_MAX_CONCURRENT_LOADS = 3;
/** Bounds speculative file reads started by pointer and keyboard intent. */
const HAPPY_AGENT_FILE_PREPROCESS_MAX_CONCURRENT_LOADS = 2;
/**
 * How often a workspace that stays on screen asks the host again which
 * applications a project can be opened in. Installing or removing one is rare
 * and nothing announces it, so this is slow enough to be free and quick enough
 * that an editor installed this morning is in the menu this afternoon.
 */
/** How long the event naming a main agent just made is waited for. */
const TEAM_PROJECT_AGENT_LISTED_MS = 10_000;
const OPEN_IN_TARGETS_REFRESH_MS = 60 * 60 * 1_000;
/** How often the task's own files are read again while their listing is on screen. */
const CONTEXT_REFRESH_MS = 5_000;
/** How far under the top of its listing a file revealed in Context stands, in pixels. */
const TASK_CONTEXT_REVEAL_INSET = 96;
/**
 * The renderer/UI uses the same ceiling when deciding whether to retain a
 * Pierre AST. A changed document at or above it must already carry the
 * daemon's authoritative base hash; it is never scanned just to make a cache
 * key.
 */
const HAPPY_AGENT_CHANGED_DOCUMENT_HASH_FALLBACK_MAX_TEXT_LENGTH = 512 * 1024;

/**
 * Produces a compact deterministic identity for small changed documents whose
 * revision response omitted `oldHash`. Two independent 32-bit lanes avoid
 * wide-integer allocations.
 */
function happyAgentCompactContentHash(content: string): string {
    // Include the UTF-16 length before scanning the small local value, so
    // equal prefixes of different lengths cannot share the same hash state
    // without bringing back the wide-integer work that made large reads costly.
    let left = Math.imul(0x811c9dc5 ^ content.length, 0x01000193);
    let right = Math.imul(0x9e3779b9 ^ content.length, 0x85ebca6b);
    for (let index = 0; index < content.length; index += 1) {
        const code = content.charCodeAt(index);
        left = Math.imul(left ^ code, 0x01000193);
        right = Math.imul(right ^ (code + (index & 0xffff)), 0x85ebca6b);
    }
    return `${(left >>> 0).toString(16).padStart(8, "0")}${(right >>> 0)
        .toString(16)
        .padStart(8, "0")}`;
}

function happyAgentChangedDocumentFallbackHashAllowed(
    document: HappyAgentChangedFileDocument,
): boolean {
    return (
        document.oldContent.length < HAPPY_AGENT_CHANGED_DOCUMENT_HASH_FALLBACK_MAX_TEXT_LENGTH &&
        document.newContent.length < HAPPY_AGENT_CHANGED_DOCUMENT_HASH_FALLBACK_MAX_TEXT_LENGTH
    );
}

function happyAgentFileDocumentCanonical(document: HappyAgentFileDocument): HappyAgentFileDocument {
    if (
        "oldContent" in document &&
        document.oldHash === undefined &&
        happyAgentChangedDocumentFallbackHashAllowed(document)
    )
        return { ...document, oldHash: happyAgentCompactContentHash(document.oldContent) };
    return document;
}

/** The text a file's edit starts from and saves over, for a document that has one. */
function fileDocumentText(document: Loadable<HappyAgentFileDocument>): string | undefined {
    if (document.type !== "ready") return undefined;
    if ("newContent" in document.value) return document.value.newContent;
    return "content" in document.value ? document.value.content : undefined;
}

/** The hash an edit begun on this document saves against. */
function fileDocumentHash(document: Loadable<HappyAgentFileDocument>): string | null {
    return document.type === "ready" ? (document.value.hash ?? null) : null;
}

/** Whether a file tab holds text its file does not. */
function fileTabUnsaved(tab: HappyAgentFileTabSnapshot): boolean {
    return tab.draft !== undefined && tab.draft !== fileDocumentText(tab.document);
}

/**
 * The same document, as an accepted write leaves it: the bytes that were
 * written and the identity the checkout gave them.
 *
 * A write is first-hand knowledge of what a file says, so the tab that made it
 * is told directly rather than shown the bytes read before it while a reload
 * catches up. A document of a kind a write cannot describe — a picture, a
 * recording — is left exactly as it was.
 */
function fileDocumentSaved(
    document: Loadable<HappyAgentFileDocument>,
    content: string,
    hash: string,
): Loadable<HappyAgentFileDocument> {
    if (document.type !== "ready") return document;
    const value = document.value;
    if ("oldContent" in value)
        return { type: "ready", value: { ...value, newContent: content, hash } };
    if ("content" in value) return { type: "ready", value: { ...value, content, hash } };
    return document;
}

function happyAgentReadyDocumentCacheBaseKey(
    groupId: HappyAgentGroupId,
    path: string,
    kind: HappyAgentFileTabKind,
    revision: string,
): string {
    return `${groupId}\u0000${path}\u0000${kind}\u0000${revision}`;
}

function happyAgentReadyDocumentCacheAddressKey(baseKey: string): string {
    return baseKey.slice(0, baseKey.lastIndexOf("\u0000"));
}

function happyAgentReadyDocumentCacheKey(
    baseKey: string,
    document: HappyAgentFileDocument,
): { readonly key: string; readonly identity: HappyAgentDocumentCacheIdentity } {
    const hash =
        "oldContent" in document
            ? `${document.hash ?? ""}:${document.oldHash ?? ""}`
            : "hash" in document
              ? document.hash
              : undefined;
    const identity = { baseKey, ...(hash ? { hash } : {}) };
    return { key: `${baseKey}\u0000${hash ?? ""}`, identity };
}

function happyAgentReadyDocumentWeight(document: HappyAgentFileDocument): number {
    if ("content" in document) return Math.max(1, document.content.length * 2);
    if ("oldContent" in document)
        return Math.max(1, (document.oldContent.length + document.newContent.length) * 2);
    return 1024;
}

/**
 * Combined, immutable projection of the whole local workspace: the conversation
 * list plus the open conversation. A single subscription fans out both, so a
 * React surface reads the entire workspace through one `useSyncExternalStore`
 * without joining independent stores in the view.
 */
/**
 * What this workspace is addressing, as navigation last set it: the project or
 * worktree on screen, and the conversation inside it when one is open. A group
 * route carries a group and no conversation; the Happy Agent's own root carries
 * neither.
 *
 * It is published rather than left inside the store because it is the only
 * synchronous authority on where the reader actually is. A surface that has to
 * decide something at the moment a person acts — whether an agent's
 * contribution may still be performed here, for instance — cannot ask the route
 * that drew it, because that render may no longer be the one on screen.
 */
export interface HappyAgentWorkspaceAddress {
    readonly groupId?: HappyAgentGroupId;
    readonly conversationId?: HappyAgentSessionId;
}

/**
 * What a workspace nobody is looking at is addressing: nowhere. A stopped or
 * disposed store publishes this, so a control retained from a surface that has
 * since gone away cannot read a place out of it and act there.
 */
const ADDRESS_NOWHERE: HappyAgentWorkspaceAddress = {};

const THREAD_TABS_NONE: readonly HappyAgentTeamProjectTab[] = [];

export interface HappyAgentWorkspaceSnapshot {
    /** Where the reader is, whether or not a conversation is materialized. */
    readonly address: HappyAgentWorkspaceAddress;
    readonly list: HappyAgentSessionListSnapshot;
    /**
     * What may be done in the addressed project or worktree: whether a chat can
     * be started or written there, whether the checkout itself can be written
     * to, whether work already running can be stopped, and why each of those is
     * refused when it is. Every surface that offers a control with a side effect
     * there reads this, so a control that is not offered and an action that is
     * refused always give the same reason.
     */
    readonly groupAccess: HappyAgentGroupAccess;
    /**
     * Where the addressed task or agent stands in being archived, absent while
     * it is active: on its way back after the reader opened it, still being
     * archived, or archived for good as far as this reader can say.
     */
    readonly archiveStatus?: HappyAgentArchiveStatus;
    /**
     * The task open here while it is not in the reader's own list: one they
     * had not joined, or had left, or an archived one. Opening it joins them
     * to it (bringing it back first when it is archived and they may), and
     * the sidebar stands it at the top of Recent, where a task they join
     * lands, until it is in their list or they move off it.
     */
    readonly taskVisiting?: HappyAgentTask;
    /**
     * The quest open here was taken from the reader: deleted, or made private
     * by its owner. The address stays, for the page to say so in its place,
     * and nothing else of the quest is held.
     */
    readonly questLost?: true;
    /**
     * Whether the addressed conversation belongs to another session rather than
     * to the addressed group's list. A delegated chat is readable but its runner
     * owns its input and configuration.
     *
     * Stated here rather than left to be worked out from the tab strip: a
     * session is addressed the instant it is named, which is before the list
     * carries it, and a surface reading its absence as delegation would lock the
     * reader out of the session they have just made.
     */
    readonly conversationDelegated: boolean;
    /**
     * Whose layout the open chat draws: the task's while it is the
     * task's own chat, the subtask's while it is a subtask's, and absent for
     * every other chat, which keeps the strip and the panel. Stated here so
     * every rule that names the agent whose chat always stays, and whose
     * folder a tab defaults to, names the right one.
     */
    readonly layoutOwner?: HappyAgentLayoutOwner;
    /**
     * The project the address is in, on whichever of its conversations, or on
     * none yet; absent anywhere else and where the server shows no projects.
     */
    readonly teamProject?: HappyAgentTask;
    /**
     * What the reader opened in that project as tabs after its people's, in the
     * order they opened it: its threads and its coordinator, by agent, and the
     * apps pinned on its Overview. What is on screen is among them; a thread no
     * longer in the project may be too. Present exactly while `teamProject` is.
     */
    readonly teamProjectThreadTabs?: readonly HappyAgentTeamProjectTab[];
    /** The one of those apps main shows, over the conversation the address names. */
    readonly teamProjectApp?: HappyAgentProjectOverviewApp;
    /**
     * What the open task holds besides its conversation, where its server shows
     * content: main shows it, and the conversation stands in the side pane.
     * Absent for a plain task, one of a kind or format this app does not know,
     * and everything that is not a task's own chat.
     */
    readonly taskContent?: HappyAgentTaskContent;
    /** Materialization state for the open conversation; unloaded means none is open. */
    readonly conversation: Loadable<HappyAgentConversationSnapshot>;
    readonly fileTabs: readonly HappyAgentFileTabSnapshot[];
    /** Local session and file destinations, newest first, retained after their tabs close. */
    readonly recentTabs: readonly HappyAgentRecentTabMemory[];
    /**
     * The addressed group's tab strip, by tab id, in the order it is shown. It
     * covers everything the strip holds — sessions and files alike — because the
     * reader arranges one strip, not one order per kind of thing in it. Empty
     * while no group is addressed.
     */
    readonly tabOrder: readonly string[];
    /**
     * What the main content is showing instead of the addressed conversation: an
     * open file tab, or a panel tab the reader moved into the main content.
     * Absent means the conversation itself is on screen.
     *
     * One field rather than one per kind of view, because the main content shows
     * exactly one thing at a time and two fields could disagree about which.
     */
    readonly activeMainViewId?: string;
    /**
     * What the main-content body has actually committed to showing. It normally
     * matches `activeMainViewId`; while a newly selected file is still being
     * read or highlighted it deliberately names the previous body instead.
     * Absent means the addressed conversation is still visible.
     */
    readonly displayedMainViewId?: string;
    /**
     * The file the panel's viewer is on, if any: the one member of `fileTabs`
     * placed in the panel. It is the identical object, offered here so the
     * panel does not scan the strip for it.
     */
    readonly panelFile?: HappyAgentFileTabSnapshot;
    /**
     * The session focusing each project or worktree should land on: the tab it
     * was left on, or the one behind that in its tab history when the reader has
     * since closed it. A group whose remembered tabs are all gone is absent, and
     * the surface falls back to the group's first session.
     */
    readonly groupResume: ReadonlyMap<HappyAgentGroupId, HappyAgentSessionId>;
    /**
     * The composer of an addressed group that holds no conversation yet. Sending
     * into it is what starts the group's first conversation, so a project or a
     * worktree can be opened and typed into before anything exists in it.
     */
    readonly groupComposer?: ComposerSource;
    /**
     * How that first conversation will be configured — model, effort, access
     * mode, tier — and the picker options behind those choices. Present only
     * once the model catalog has been read, so the composer never waits on it.
     */
    readonly groupSessionDraft?: HappyAgentSessionDraftSnapshot;
    /**
     * Applications the host can open the addressed group's directory in, read
     * once per workspace and empty until then. Empty is also the honest answer
     * on a host that offers none, and the surface shows no menu rather than an
     * empty one.
     */
    readonly openInTargets: readonly HappyAgentOpenInTarget[];
    /**
     * The application this machine opened a project in most recently, so the
     * control can offer it directly instead of making the reader find it in the
     * menu again. Undefined until something has been opened.
     *
     * It is whole rather than an id into `openInTargets`, and does not have to
     * be listed there: the host remembers the reader's choice across a reload,
     * while the list is a detection that has not finished yet for the first
     * moments of one.
     */
    readonly openInRecent?: HappyAgentOpenInTarget;
    /** The rename in progress, if any: what is being renamed and the draft name. */
    readonly rename?: HappyAgentRenameSnapshot;
    /** The project archive that has been asked for and not yet carried out, if any. */
    readonly projectArchive?: HappyAgentProjectArchiveSnapshot;
    /** The empty workspace/project Cmd-W has offered to archive, if any. */
    readonly groupArchive?: HappyAgentGroupArchiveSnapshot;
    /** The conversation a tab close has asked to archive, if any. It goes when the address changes. */
    readonly conversationArchiveConfirm?: HappyAgentConversationArchiveConfirmSnapshot;
    /** The project the reader asked to leave, while they are asked whether they mean it. */
    readonly teamProjectLeave?: HappyAgentTeamProjectLeaveSnapshot;
    /** The file being closed with an unsaved edit, while the reader is asked. */
    readonly fileDiscardConfirm?: HappyAgentFileDiscardConfirmSnapshot;
    /**
     * Where the project whose settings are open runs its sessions. Present only
     * while a project's settings are open — a worktree has no compute of its own
     * — and it goes when they close.
     */
    readonly projectSettings?: HappyAgentProjectSettingsSnapshot;
    /**
     * How changed files are being read. One preference for the workspace rather
     * than one per tab: it is how this reader likes to look at diffs, and
     * having it reset on every file they open would make it not a preference.
     */
    readonly fileViewMode: HappyAgentFileViewMode;
    /**
     * Whether long diff lines wrap to the pane or scroll out of it. One
     * preference for the workspace, like the mode: it is how this reader reads
     * long lines, not a fact about any one file.
     */
    readonly fileViewWrap: boolean;
    /** Whether the panel lists only changed files or every file in the checkout. */
    readonly fileScope: HappyAgentFileScope;
    /** Whether Changes nests paths into folders or lists them whole. All Files is always lazy. */
    readonly fileLayout: HappyAgentFileLayout;
    /** What the reader is looking for in the file listing, and what was found. */
    readonly fileSearch: HappyAgentFileSearch;
    /** Review notes left on this checkout's files, and the one being written. */
    readonly fileComments: HappyAgentFileComments;
    /** The last reference that named a file the checkout does not have, until put away. */
    readonly fileOpenFailure?: HappyAgentFileOpenFailure;
    /**
     * The open review streams, by the group whose changes each is. One per
     * checkout, because a review is about a working tree rather than about a
     * session, and it stays open across the sessions read beside it.
     */
    readonly reviews: ReadonlyMap<HappyAgentGroupId, HappyAgentReview>;
    /**
     * How the reader sized the split beside the right panel in the addressed
     * checkout, or nothing where they never have and the product's own default
     * applies. Absent rather than pre-filled, because a remembered size and a
     * size nobody chose are different things and only the first should survive
     * a change to the default.
     */
    readonly panelSize?: HappyAgentTaskLayoutSize;
    /**
     * Directories the reader opened in the tree, by full path.
     *
     * What is recorded is the decision, not the shape it produced: the tree
     * stands part way open on its own, so "absent from this set" has to mean
     * "nothing was said about it" rather than "closed" — otherwise every
     * listing that redrew would reopen the directories the reader deliberately
     * shut.
     */
    readonly fileTreeExpanded: ReadonlySet<string>;
    /** Directories the reader closed, including ones that open on their own. */
    readonly fileTreeCollapsed: ReadonlySet<string>;
    /** The lazily materialized directories of the open group's all-files tree. */
    readonly workspaceFiles?: HappyAgentWorkspaceFiles;
    /** The open task's Context as the reader browses it; absent outside a task. */
    readonly taskContext?: HappyAgentTaskContextSnapshot;
    /** True while the all-files root directory is being read. */
    readonly workspaceFilesLoading: boolean;
    /** The bot being made, while that surface is open. */
    readonly botCreate?: HappyAgentBotCreateSnapshot;
    /** The task being made, while that surface is open. */
    readonly taskCreate?: HappyAgentTaskCreateSnapshot;
    /**
     * Present while the server makes draft tasks. A new thread is then a draft
     * task, opened at once, rather than the surface `taskCreate` is.
     */
    readonly taskDraftsSupported?: true;
    /**
     * Present while the server makes private tasks: a new thread may be made
     * private, and a private task may be timed to delete itself or deleted.
     */
    readonly privateTasksSupported?: true;
    /** Present while the list of every task is open for the reader to join one. */
    readonly taskBrowseOpen?: true;
    /** Where adding a folder to this machine as a project stands. */
    readonly projectAdd: HappyAgentProjectAddSnapshot;
    /** GitHub project being cloned onto a peer Happy Agent, while its dialog is open. */
    readonly projectClone?: HappyAgentProjectCloneSnapshot;
}

/**
 * Adding a folder on this machine as a project: whether one is being added right
 * now, and why the last attempt was refused.
 *
 * Both halves exist because the act spans a native dialog and a daemon round
 * trip, which is long enough for the reader to press the control again — and a
 * refusal has no row of its own to be reported on, since the project it would
 * have been never came into being.
 */
export interface HappyAgentProjectAddSnapshot {
    /**
     * True from the moment the folder picker is asked for until the project has
     * been registered or the attempt has ended. It is what makes a second press
     * do nothing rather than open a second picker.
     */
    readonly pending: boolean;
    /**
     * Why the last attempt was refused, in the reader's terms. Starting another
     * attempt clears it: the refusal described a folder the reader has already
     * gone back to the picker over. Cancelling that attempt reports nothing of
     * its own, since choosing nothing is a complete act with nothing to say.
     */
    readonly error?: string;
}

/** Controlled draft for creating one managed project on another Happy Agent. */
export interface HappyAgentProjectCloneSnapshot {
    readonly repository: string;
    readonly submitting: boolean;
    readonly error?: string;
}

/**
 * The id the panel's file viewer is drawn under. It is the panel's own tab id
 * rather than the file's, because the viewer is one slot that shows whichever
 * file was last pointed at.
 */
export const HAPPY_AGENT_PANEL_FILE_VIEW_ID = "file";

/**
 * A bot being made.
 *
 * A bot is a colleague that does not end: one permanent conversation with a
 * folder of its own. Nothing here is required. A bot is given no picture: it
 * wears the placeholder its id picks, as the phone draws it; a name left blank
 * is given by the host from the first message; and the first message is what
 * most of a bot's making is, so it is written here and sent the moment the bot
 * exists.
 */
export interface HappyAgentBotCreateSnapshot {
    /** The chosen display name. Blank, the host names the bot from its first message. */
    readonly name: string;
    /**
     * The composer the first message is written in. It is the same composer the
     * bot's conversation will have, standing where that one will stand: sending
     * from it makes the bot and says the first thing to it in one act, and
     * making the bot without sending carries its text into the conversation as
     * the draft, so nothing the reader wrote moves or disappears.
     */
    readonly composer: ComposerSource;
    /**
     * The model, effort, access mode, and speed the bot's conversation will
     * start with, and the options behind those choices — the same pickers the
     * conversation's composer carries, over a draft instead of a live session,
     * so the bot runs the way its composer said it would. Absent until the
     * model catalog has been read, which is what keeps the composer from
     * waiting on it.
     */
    readonly menus?: HappyAgentMenusSnapshot;
    /** True while the bot is being made; the surface stays up and inert. */
    readonly submitting: boolean;
    /** A refused creation, said on the surface rather than thrown away. */
    readonly error?: string;
}

/**
 * A task being made. It is made the way a bot is — a name that may be left
 * blank for the host to give from the first message, and the first message
 * written in the composer its conversation will have.
 */
export interface HappyAgentTaskCreateSnapshot {
    /**
     * What the task is for: an ordinary task, or a bug report. A bug report is
     * the same task with a draft of its own, so making one never touches the
     * ordinary new-task draft, and coming back to either finds it as it was.
     */
    readonly purpose: HappyAgentTaskCreatePurpose;
    /** The chosen name. Blank, the host names the task from its first message. */
    readonly name: string;
    /** The composer the first message is written in; see `HappyAgentBotCreateSnapshot`. */
    readonly composer: ComposerSource;
    /** The pickers the task's conversation will start with, once the catalog is read. */
    readonly menus?: HappyAgentMenusSnapshot;
    /** True while the task is being made; the surface stays up and inert. */
    readonly submitting: boolean;
    /** A refused creation, said on the surface rather than thrown away. */
    readonly error?: string;
}

/** What a task being made is for; each purpose keeps its own draft. */
/**
 * How files reached a composer: picked from disk, pasted, dropped on it, or
 * captured from a page beside it as a screenshot or recording.
 */
export type HappyAgentAttachmentsOrigin = "picked" | "pasted" | "dropped" | "captured";

export type HappyAgentTaskCreatePurpose = "task" | "bugReport";

/** Which files the panel lists. */
export type HappyAgentFileScope = "changed" | "all";

/**
 * How the panel arranges them. Flat suits a handful of changed files, where a
 * folder per file is only indentation; tree suits a whole repository, where the
 * shape is the point.
 */
export type HappyAgentFileLayout = "tree" | "flat";

/**
 * How Changes arranges itself before the reader says otherwise.
 *
 * A tree, because a change is read as "what did this touch", and the folders
 * are the answer's shape: a flat run of paths makes the reader rebuild that
 * shape by comparing prefixes down the column. Someone working through a
 * handful of files can still ask for the list, and that choice is remembered
 * per checkout.
 */
const HAPPY_AGENT_FILE_LAYOUT_DEFAULT: HappyAgentFileLayout = "tree";

/**
 * What the reader typed into the file listing, and what the checkout answered.
 *
 * The two scopes answer it from different places, which is why the results are
 * optional rather than always present. Changes is already complete in memory,
 * so a query there is filtered where the rows are built and needs nothing from
 * the daemon. All Files is a lazy directory tree, so filtering the part of it
 * that happens to be loaded would quietly hide most of the checkout; the daemon
 * ranks the whole thing instead, and `results` is its answer.
 */
export interface HappyAgentFileSearch {
    readonly query: string;
    /** Ranked whole-checkout matches, absent until the daemon has answered one. */
    readonly results?: readonly HappyAgentFileSearchResult[];
    /** True while an answer for the current query is still outstanding. */
    readonly searching: boolean;
}

/**
 * Which column of a diff a comment is attached to. The same line number means
 * two different lines on the two sides, so the side is part of the address
 * rather than a detail of how it is drawn.
 */
export type HappyAgentCommentSide = "deletions" | "additions";

export type HappyAgentCommentId = string & { readonly __brand: "HappyAgentCommentId" };

/**
 * Where a comment is attached, and to which text.
 *
 * The hash is what makes the anchor honest. A line number alone is a claim
 * about a file that an agent may already have rewritten: it would still point
 * somewhere, just not at the line that was being talked about. Recording the
 * content the comment was written against lets the surface say "this was left
 * on an older version of this file" instead of silently pointing at whatever
 * now occupies that row.
 *
 * `lineNumber: 0` addresses the file rather than a line in it, which is the
 * renderer's own convention for a file-level annotation.
 */
export interface HappyAgentCommentAnchor {
    readonly path: string;
    readonly lineNumber: number;
    readonly side: HappyAgentCommentSide;
    /** The file's content hash when the comment was written, when one was known. */
    readonly hash?: string;
}

export interface HappyAgentFileComment {
    readonly id: HappyAgentCommentId;
    readonly anchor: HappyAgentCommentAnchor;
    readonly text: string;
    /**
     * The file has changed since this was written, so the anchor no longer
     * describes the text on screen. Stated rather than repaired: guessing where
     * the line went is exactly the kind of reconstruction that produces a
     * comment confidently attached to the wrong code.
     */
    readonly stale: boolean;
}

/** A comment being written, before it becomes one. */
export interface HappyAgentCommentDraft {
    readonly anchor: HappyAgentCommentAnchor;
    readonly text: string;
}

/**
 * The review notes left on this checkout's changed files.
 *
 * Memory-only and deliberately so: a note here exists to become a request to
 * the agent, and it is spent when it does. Nothing about it is worth surviving
 * a restart, and persisting it would make an unsent remark look like a record.
 * It does survive the reader stepping into another checkout and back: the
 * notes are kept with the checkout they are about for as long as this window
 * is open, so a glance at another project does not silently throw them away.
 */
export interface HappyAgentFileComments {
    readonly comments: readonly HappyAgentFileComment[];
    readonly draft?: HappyAgentCommentDraft;
}

const FILE_COMMENTS_IDLE: HappyAgentFileComments = { comments: [] };

/** Presentation only. Requests, tab identity and links always keep the original path. */
export function happyAgentTaskFileDisplayPath(path: string): string {
    if (path !== HAPPY_AGENT_TASK_CONTEXT_PATH && !agentContextFilePathValid(path)) return path;
    return t().desktop.files.taskFiles + path.slice(HAPPY_AGENT_TASK_CONTEXT_PATH.length);
}

/**
 * Why a file a reference named could not be opened: the path as it was
 * written, and what the checkout said. Held until the reader puts it away or
 * follows another reference, because a click that opens nothing and says
 * nothing reads as a click that did not register.
 */
export interface HappyAgentFileOpenFailure {
    readonly path: string;
    readonly displayPath?: string;
    readonly message: string;
}

/** One changed file in the review stream: its address and both of its sides. */
export interface HappyAgentReviewFile {
    readonly path: string;
    /** The path before a rename, when Git reports one. */
    readonly oldPath?: string;
    readonly status: HappyAgentGitChangedFile["status"];
    /** Disk identity the loaded document answers for, so a stale read is known. */
    readonly revision: string;
    readonly document: Loadable<HappyAgentChangedFileDocument>;
    /**
     * True when this file's bytes have moved since the document here was read
     * and a fresh read is due. The document it replaces stays until the new one
     * lands: taking the file out of the stream while it is re-read moves every
     * line below it, and the agent writes while the reader is reading.
     */
    readonly stale?: boolean;
}

/**
 * How a change is shown: as one scroll, or one file at a time.
 *
 * Reading a change is reading it in order, so a change that can be drawn at
 * once is drawn at once. A change that cannot — hundreds of files, or hundreds
 * of thousands of lines — is not made readable by arriving in pieces while the
 * reader scrolls: the ground moves under them and every address they were
 * travelling to moves with it. Such a change is read a file at a time instead,
 * which is a whole file with a next and a previous rather than a moving floor.
 */
export type HappyAgentReviewPresentation = "stream" | "one-file";

/**
 * Every changed file in one checkout, read in the order they will be read in.
 *
 * A change is rarely about one file, so the review is the unit: this exists
 * while the reader has the stream open. Everything it will draw is read before
 * it is drawn — the stream's height, its file order, and the addresses its
 * steps travel to are all settled from the first frame — and a change too large
 * for that is shown one file at a time, where the same is true of the file on
 * screen.
 *
 * It is memory-only — it is a read of the working tree, and the working tree is
 * the durable thing.
 */
export interface HappyAgentReview {
    readonly id: string;
    readonly groupId: HappyAgentGroupId;
    readonly files: readonly HappyAgentReviewFile[];
    /** Whether this change is drawn as one scroll or a file at a time. */
    readonly presentation: HappyAgentReviewPresentation;
    /**
     * Which file is on screen while the change is read one file at a time.
     * A stream has every file on screen and names none of them here.
     */
    readonly activePath?: string;
    /**
     * Files shown as a header only, by path. A reviewer closes a file they have
     * finished with so the ones they have not stay together.
     */
    readonly collapsed: ReadonlySet<string>;
    /**
     * Files the reviewer has said they are done with, by path. Marking one
     * closes it; unmarking only takes the mark off, because a reviewer who
     * changes their mind about a file is not asking to read it again this
     * second.
     */
    readonly viewed: ReadonlySet<string>;
    /** True while a file this review is meant to be showing has no document. */
    readonly loading: boolean;
    /**
     * True once everything the review was showing had been read at the same
     * time — the change has been drawn whole at least once.
     *
     * Until then the surface waits rather than drawing a stream that grows
     * under the reader. After it, a file the agent has just added arrives on
     * its own when it is read, which moves one file's worth of the stream
     * instead of taking the whole change off the screen and putting it back.
     */
    readonly drawn: boolean;
}

/** The strip id a checkout's review stream occupies. */
const reviewIdOf = (groupId: HappyAgentGroupId): string => `review:${groupId}`;

/**
 * How much change one scroll holds.
 *
 * Both limits are about the same thing from two directions: a stream is read
 * whole, so everything in it is read before any of it is drawn. Beyond this the
 * wait to open it stops being a wait and the change is shown a file at a time
 * instead. Git already counts the lines for every changed file, so which it is
 * is known before a single file has been read.
 */
const REVIEW_STREAM_FILE_LIMIT = 40;
const REVIEW_STREAM_LINE_LIMIT = 20000;

/** Which of the two ways this change is read, from the counts Git gives us. */
const reviewPresentationOf = (
    changes: readonly HappyAgentGitChangedFile[],
): HappyAgentReviewPresentation => {
    if (changes.length > REVIEW_STREAM_FILE_LIMIT) return "one-file";
    const lines = changes.reduce(
        (sum, change) => sum + (change.addedLines ?? 0) + (change.deletedLines ?? 0),
        0,
    );
    return lines > REVIEW_STREAM_LINE_LIMIT ? "one-file" : "stream";
};

/** The files on screen: all of them in a stream, the current one otherwise. */
const reviewShown = (review: HappyAgentReview): readonly HappyAgentReviewFile[] => {
    if (review.presentation === "stream") return review.files;
    const at = review.files.findIndex((file) => file.path === review.activePath);
    return at < 0 ? review.files.slice(0, 1) : review.files.slice(at, at + 1);
};

/**
 * The files a review reads, which is what it shows plus, one file at a time,
 * the files either side of it — so stepping through a change is a step rather
 * than a round trip at every step.
 */
const reviewRead = (review: HappyAgentReview): readonly HappyAgentReviewFile[] => {
    if (review.presentation === "stream") return review.files;
    const at = review.files.findIndex((file) => file.path === review.activePath);
    if (at < 0) return review.files.slice(0, 1);
    return review.files.slice(Math.max(at - 1, 0), at + 2);
};

/**
 * Whether a review is still waiting for something it is meant to be showing.
 * A file read ahead of the reader is not one of those, and a file that failed
 * has an answer — the wrong one, which the stream says out loud.
 */
const reviewWaiting = (review: HappyAgentReview): boolean =>
    reviewShown(review).some(
        (file) => file.document.type === "loading" || file.document.type === "unloaded",
    );

/**
 * The same review, saying what it is waiting for and whether it has ever been
 * whole. Every write to a review goes through this, so those two answers are
 * never something a caller can forget to keep true.
 */
const reviewSettle = (review: HappyAgentReview): HappyAgentReview => {
    const waiting = reviewWaiting(review);
    return { ...review, loading: waiting, drawn: review.drawn || !waiting };
};

/**
 * The one attachment a draft carries its review notes in. Fixed rather than
 * minted, so notes added while the chip is already waiting rewrite that chip
 * in place instead of stacking a second one beside it.
 */
const HAPPY_AGENT_REVIEW_COMMENTS_ATTACHMENT_ID = "review-comments";

/** The notes a draft carries, flattened out of their anchors for the composer. */
function happyAgentCommentsAttach(
    comments: readonly HappyAgentFileComment[],
): readonly ComposerReviewComment[] {
    return comments.map((comment) => ({
        path: comment.anchor.path,
        lineNumber: comment.anchor.lineNumber,
        side: comment.anchor.side,
        text: comment.text,
        stale: comment.stale,
    }));
}

/** How many ranked matches the file listing asks the daemon for. */
const FILE_SEARCH_LIMIT = 50;

/** Nothing typed, nothing found — the listing's resting state. */
const FILE_SEARCH_IDLE: HappyAgentFileSearch = { query: "", searching: false };

/**
 * How a changed file is displayed. Mirrors the UI's `ChangedFileDiffMode`.
 *
 * `rendered` is the change read as the document it changes, which only a
 * Markdown file with a committed version has; any other file asked for it
 * shows the unified diff. `file` is the file itself rather than the change to
 * it — read or written, one face. Reading a file and writing it are not two
 * places to be.
 */
export type HappyAgentFileViewMode = "rendered" | "file" | "unified" | "split";

/**
 * A rename the reader has opened but not committed. The draft lives here rather
 * than in the field so the surface stays a pure function of this snapshot, and
 * so an in-flight rename survives the row list being republished underneath it.
 */
export type HappyAgentRenameSnapshot = {
    /** What it is called now, for the dialog's title. */
    readonly currentName: string;
    readonly draft: string;
    /** True while the host is being told; the dialog stays up and inert. */
    readonly submitting: boolean;
} & (
    | { readonly kind: "bot"; readonly botId: string }
    | { readonly kind: "task"; readonly taskId: HappyAgentTaskId }
    | { readonly kind: "project"; readonly projectId: HappyAgentProjectId }
    | {
          readonly kind: "workspace";
          readonly projectId: HappyAgentProjectId;
          readonly worktreeId: HappyAgentWorktreeId;
      }
);

/**
 * A project archive the reader has asked for and has not yet gone through with.
 * Archiving takes the project's conversations and every worktree checkout under
 * it, so it is confirmed against the name it is about to remove rather than
 * carried out on the click that asked for it.
 *
 * Kept beside the rename it is reached from, so the settings surface reads one
 * snapshot for what it is showing and what it is in the middle of.
 */
export interface HappyAgentProjectArchiveSnapshot {
    readonly projectId: HappyAgentProjectId;
    /** What the project is called, for the sentence the confirmation states. */
    readonly name: string;
    /** True while the host is being told; the confirmation stays up and inert. */
    readonly submitting: boolean;
    /**
     * Why the last attempt did not archive it, in the reader's words. Present
     * only after the list reconciled the project back, which is what makes a
     * failure a failure rather than a slow success.
     */
    readonly error?: string;
}

/**
 * The project or worktree an empty main pane has offered to archive. This is a
 * separate confirmation from project settings: Cmd-W names the open group
 * directly and must never perform the destructive act on the keystroke itself.
 */
export type HappyAgentGroupArchiveSnapshot =
    | {
          readonly kind: "project";
          readonly projectId: HappyAgentProjectId;
          readonly name: string;
          readonly submitting: boolean;
          readonly error?: string;
      }
    | {
          readonly kind: "worktree";
          readonly projectId: HappyAgentProjectId;
          readonly worktreeId: HappyAgentWorktreeId;
          readonly name: string;
          readonly submitting: boolean;
          readonly error?: string;
      };

/**
 * The conversation Cmd-W or a tab's close has asked to archive, waiting on
 * the reader's yes.
 * Archiving one is light — it can be found again and revived — so this is a
 * small question rather than a warning, and only work someone started stops
 * here: new work nobody has written in goes at once.
 */
export type HappyAgentConversationArchiveConfirmSnapshot =
    | { readonly kind: "session"; readonly conversationId: HappyAgentSessionId }
    | { readonly kind: "subtask"; readonly conversationId: HappyAgentSessionId };

/** A Happy Cloud project the reader asked to leave, waiting on their yes. */
export interface HappyAgentTeamProjectLeaveSnapshot {
    readonly taskId: HappyAgentTaskId;
    readonly name: string;
}

/** Which of the three things a project can say about where its sessions run. */
export type HappyAgentProjectComputeMode = "default" | "local" | "docker";

/**
 * Where the project whose settings are open runs its sessions: what the host
 * holds, and what the reader is in the middle of choosing instead.
 *
 * It lives beside the rename it is shown with rather than in a store of its own
 * because the dialog goes inert as a whole — one request in flight disables the
 * name, the compute controls, and the commit together — and a surface cannot
 * make that decision from two snapshots that notify independently.
 *
 * The setting is not part of the project row: the host's live catalog does not
 * describe it, so it is read for the project this dialog names and re-read
 * whenever the host says a project changed.
 */
export interface HappyAgentProjectSettingsSnapshot {
    readonly projectId: HappyAgentProjectId;
    /**
     * Whether the host's own answer is in hand yet. Until it is `ready` nothing
     * here states what the project is set to, and the controls have nothing
     * truthful to show as chosen.
     */
    readonly status: "loading" | "ready" | "error";
    /** What the host holds, once `status` is `ready`. Absent means the project states nothing. */
    readonly current?: HappyAgentProjectCompute;
    /**
     * How many times the host has recorded a change to this project's choice. It
     * names the containers the choice builds, so a reader can see that changing
     * the setting starts a new one rather than reusing what is there.
     */
    readonly generation: number;
    /** The choice being made. Seeded from `current` when the host's answer arrives. */
    readonly mode: HappyAgentProjectComputeMode;
    /**
     * The image being typed. Kept across a switch away from Docker and back, so
     * looking at another option does not throw away what was written — and kept
     * verbatim, because an image name with a space in it is wrong rather than
     * one space shorter.
     */
    readonly image: string;
    /**
     * The shell commands a new workspace runs once its checkout exists, as the
     * host last read them from the project's own `happy.toml`. Shown, never set:
     * the file is where they live.
     */
    readonly setupCommands: readonly string[];
    /** What the host holds as the first message to a new workspace's agent. Absent means nothing. */
    readonly initialPrompt?: string;
    /** The first message being written. Seeded from `initialPrompt` when the host's answer arrives. */
    readonly initialPromptDraft: string;
    /** True while the host is being told; the whole dialog stays up and inert. */
    readonly submitting: boolean;
    /** Why the last submission did not save, in the reader's words. */
    readonly error?: string;
    /** Why the setting could not be read, when `status` is `error`. */
    readonly readError?: string;
}

/**
 * What the workspace asks its owner to navigate to. The store never decides
 * which conversation is open — it reports that a conversation it just created
 * through the compose action is the one to address next, and the
 * router turns that into a URL.
 */
/** Where content just made opens; without a conversation while there is none to open yet. */
export interface HappyAgentTaskContentLocation {
    readonly groupId: HappyAgentGroupId;
    readonly sessionId?: HappyAgentSessionId;
}

export type HappyAgentWorkspaceOutput =
    | {
          readonly type: "conversationOpenRequested";
          readonly location: HappyAgentSessionLocation;
          /** It takes the place of the address the reader is on, which led only here. */
          readonly replace?: true;
          /**
           * The text just added to that conversation's draft from outside it,
           * when that is why it opens: the owner puts the caret at the end of
           * the draft once it shows, so the reader can go on writing.
           */
          readonly draftAppended?: string;
      }
    /** A group to address before it holds a conversation, such as a new worktree. */
    | { readonly type: "groupOpenRequested"; readonly groupId: HappyAgentGroupId }
    /** Close navigation with the optimistic row removal; a refusal restores only the row. */
    | { readonly type: "groupCloseRequested"; readonly groupId: HappyAgentGroupId }
    /**
     * A group is gone from the host's own catalog: a project archived, here or
     * from another window or another machine's Happy, with its worktrees; a bot
     * archived; a task left or closed. Every such group is reported, addressed
     * or not, so the owner can take each out of its navigation: an address
     * naming it names nothing, and a window that steps back must not land on
     * one. A reader standing in it is moved; anyone else stays where they are.
     *
     * Removal is emitted only after an authoritative catalog read, and only for
     * a group a previous authoritative read listed, so a group still arriving
     * is never reported gone — or when the host refuses a task this window
     * listed and turned to ahead of its answer.
     */
    | { readonly type: "groupRemoved"; readonly groupId: HappyAgentGroupId }
    /**
     * Bot subtasks the host's tree no longer lists — archived here, from another
     * window, or by the agent that made them. Archiving keeps a task's
     * workspace, so the group-removal report never covers them. `removed` names
     * every conversation that left, so the owner can take each out of its
     * navigation; `open` is present when the reader stood in one of them, and
     * names the nearest conversation above it the tree still lists.
     */
    | {
          readonly type: "subtasksRemoved";
          readonly removed: readonly HappyAgentSessionLocation[];
          readonly open?: HappyAgentSessionLocation;
      }
    /**
     * A new thread was asked for and the reader's empty draft task opened
     * instead. It is new to the reader, so the owner puts it where a new
     * draft stands: on top of the sidebar's recents, as the host does with
     * the one it makes.
     */
    | { readonly type: "taskDraftReopened"; readonly taskId: string }
    /** A reader-initiated act finished; the owner decides whether anyone hears of it. */
    | { readonly type: "activityRecorded"; readonly activity: HappyAgentActivity };

export interface HappyAgentWorkspaceDeps {
    readonly output?: (event: HappyAgentWorkspaceOutput) => void;
    /**
     * The window this workspace is shown in, for the one act that needs it:
     * choosing a folder is something only the application window can ask, and
     * the answer is a path this store then hands to Happy Agent. Absent leaves the
     * workspace unable to add a project, which is the honest state of a host
     * with no folder picker — Blueprint and tests included.
     */
    readonly host?: HappyAgentHost;
    /**
     * Where this window keeps how each checkout is arranged — panel width, and
     * how its files are listed. Omitted, the arrangements last as long as the
     * window and no longer, which is what Blueprint and tests want.
     */
    readonly viewPreferences?: HappyAgentViewPreferencesPersistence;
    /**
     * Where this window keeps the place the reader left each conversation they
     * had scrolled up in, so a restart reopens it there. Omitted, the places
     * last as long as the window, which is what Blueprint and tests want.
     */
    readonly scrollMemory?: HappyAgentScrollMemoryPersistence;
    /**
     * How many of the conversations just left are kept for the window to keep
     * their views, and how much those views may hold; see
     * `happyAgentConversationRetentionFor`. Omitted keeps none.
     */
    readonly conversationRetention?: HappyAgentConversationRetention;
}

export interface HappyAgentWorkspaceNewChatInput {
    readonly projectId?: HappyAgentProjectId;
    readonly workspaceId?: HappyAgentWorktreeId;
    readonly model?: string;
    readonly effort?: HappyAgentThinkingLevel;
    readonly prompt?: string;
}

/** A retained existing conversation projection; voice does not create a second sync system. */
export interface HappyAgentVoiceSession {
    get(): HappyAgentChatSnapshot;
    draftRead(): ComposerSnapshot | undefined;
    subscribe(listener: () => void): () => void;
    draftAppend(text: string, expectedDraft: string): Promise<void>;
    /**
     * Sends exact text to this conversation as the person's message, the way
     * the composer's Send does, without opening it or touching its composer.
     * Refused while the conversation is not this person's to write in, or
     * waits on an answer only the person can give.
     */
    messageSend(text: string): Promise<void>;
    /**
     * Switches the model the next message runs on, the way the composer's
     * model picker does: effort and speed follow the model, and the draft, its
     * attachments, the access mode, and any running turn are left alone.
     * Resolves once the session reports the new model.
     */
    modelChange(input: { readonly providerId: string; readonly modelId: string }): Promise<void>;
    [Symbol.dispose](): void;
}

/** The pages a window keeps live; see `HappyAgentWorkspaceStore.browsersLive`. */
export interface HappyAgentBrowsersLiveStore {
    get(): { readonly browserTabs: HappyAgentPanelSnapshot["browserTabs"] };
    subscribe(listener: () => void): () => void;
}

export interface HappyAgentWorkspaceStore {
    get(): HappyAgentWorkspaceSnapshot;
    subscribe(listener: () => void): () => void;

    /**
     * The workspace's right-hand tool panel. It is a store of its own, not part of
     * the snapshot above, because a terminal in it repaints far faster than the
     * conversation does and must not drag the whole workspace through a render to
     * do it. The workspace keeps it pointed at the addressed group.
     */
    readonly panel: HappyAgentPanelStore;
    /**
     * The sections Changes splits secondary files into, one list for every
     * listing. A store of its own because editing a tier's patterns is typed a
     * keystroke at a time and has nothing to do with the rest of the workspace;
     * it is remembered with this connection's other view preferences. The
     * window reads the host's: every node's Changes is split by those.
     */
    readonly changeTiers: HappyAgentChangeTiersStore;
    /**
     * How far each large draft video has got with being made smaller, for the
     * composer's tiles. Its own store because it moves once a percent for
     * minutes while the draft around it stands still.
     */
    readonly attachmentCompressions: HappyAgentAttachmentCompressionsStore;
    /**
     * The document a presented-file preview shows, read for the host's viewer.
     * Materialized on first access; the preview leases which document it holds.
     */
    toolMediaDocument(): HappyAgentToolMediaDocumentStore;
    /**
     * The titles of agents messages name that the session list does not hold,
     * such as an archived subtask. Materialized on first access.
     */
    agentTitles(): HappyAgentAgentTitlesStore;
    /** The workspace subscription for a surface searching every task. */
    readonly taskDirectory?: { subscribe(listener: () => void): () => void };
    /**
     * One workspace's local bridges, for the panel's Devices tab and the control
     * that opens it. Absent where this Happy Agent runs on this computer.
     */
    deviceBridges(groupId: HappyAgentGroupId): HappyAgentDeviceBridgesStore | undefined;
    /** Whether this Happy Agent serves local bridges; absent exactly where `deviceBridges` is. */
    deviceBridgeSupport(): HappyAgentDeviceBridgeSupportStore | undefined;

    // Navigation-applied conversation lifetime. These are not user selection:
    // the router applies them from the addressed URL.
    /**
     * Materializes the addressed conversation, releasing any previously open
     * one. The group comes from the URL when available so group-scoped surfaces
     * can follow navigation without deriving identity from an asynchronous
     * conversation read.
     */
    conversationOpen(conversationId: HappyAgentSessionId, groupId?: HappyAgentGroupId): void;
    /** Opens the exact bot named by onboarding and waits for its first transcript. */
    onboardingConversationOpen(
        agentId: string,
        open: (location: HappyAgentSessionLocation) => Promise<void> | void,
        signal: AbortSignal,
    ): Promise<void>;
    /**
     * The conversations left most recently that are kept, so a window can keep
     * their views mounted out of sight and show one again at once. Opening one
     * publishes it as it was left until it is read back, never an empty
     * transcript; the workspace's `conversationRetention` bounds how many there
     * are.
     */
    readonly conversationsRetained: HappyAgentRetainedConversationsStore;
    /**
     * Reports how much one conversation's view holds while it is out of sight,
     * in the unit `conversationRetention.size` is given in. Kept views that no
     * longer fit together are released, the least recently left first.
     */
    conversationViewSizeUpdate(conversationId: HappyAgentSessionId, size: number): void;
    /**
     * Reports how much one tab's view, in either strip, holds while it is out
     * of sight, in the same unit. Tabs share the kept conversations' budget.
     */
    tabViewSizeUpdate(tabId: HappyAgentPanelTabId, size: number): void;
    /** The same, for one group's side panel artifact tab. */
    panelArtifactViewSizeUpdate(groupId: HappyAgentGroupId, size: number): void;
    /**
     * The pages a window keeps a live guest for: the ones on screen and the
     * ones kept behind them. A page that leaves this list is closed, and opens
     * again where it was when it is next shown, so pages live and are let go
     * exactly as the workspace's other views are.
     */
    readonly browsersLive: HappyAgentBrowsersLiveStore;
    /**
     * The reader is likely to open this conversation next, such as by pointing at its row: load
     * it ahead so that opening it shows it at once. Only a hint; nothing visible changes.
     */
    conversationPrefetch(conversationId: HappyAgentSessionId): void;
    /**
     * The conversations the sidebar draws, top to bottom, and which are on screen: the
     * read-ahead loads those first, then the nearest off screen. Each report replaces the last.
     */
    sidebarRowsUpdate(rows: SidebarReadAheadRows): void;
    /**
     * Applies an addressed group that holds no conversation, giving it a composer
     * whose first submission starts one. Releases any open conversation, since
     * the URL now names a group rather than a conversation.
     */
    groupOpen(groupId: HappyAgentGroupId): void;
    /** Releases the open conversation; the workspace is addressing no conversation. */
    conversationClose(): void;
    /** Retries a failed authoritative conversation-list read. */
    conversationListRetry(): void;
    /**
     * Where one session lives, for a surface that knows only its id — the
     * machine's inbox names the session that asked a question and nothing else,
     * and only its group makes it addressable. Resolves with `undefined` when
     * there is nowhere to send a reader.
     */
    sessionLocationRead(
        sessionId: HappyAgentSessionId,
    ): Promise<HappyAgentSessionLocation | undefined>;
    /** Retries a failed acquisition for the currently open conversation. */
    conversationRetry(): void;
    /** Sends agent-authored slot text to the conversation currently addressed. */
    messageSendCurrent(message: string): Promise<void>;
    /** Sends agent-authored slot text to one explicitly addressed conversation. */
    messageSend(sessionId: HappyAgentSessionId, message: string): Promise<void>;
    /**
     * Sends a sticker to a conversation at once, leaving whatever is written
     * in its composer alone. One the server refuses stays on its row, to try
     * again or discard, as any message does.
     */
    stickerSend(sessionId: HappyAgentSessionId, sticker: HappyAgentSticker): void;
    /** Follows one conversation's transcript without opening it, until the handle is disposed. */
    conversationWatch(sessionId: HappyAgentSessionId): HappyAgentPanelChatHandle;
    /**
     * Adds one quoted error to this daemon's Chief of Staff draft, below anything
     * already typed there, then requests navigation. Nothing is sent.
     */
    errorAssistanceRequest(entryId: string): void;
    /**
     * Adds one labelled request to this daemon's Chief of Staff draft, below
     * anything already typed there, then requests navigation. Nothing is sent,
     * and the draft keeps the Chief of Staff's own model and access mode.
     */
    chiefOfStaffDraftAppend(request: HappyAgentChiefOfStaffRequest): Promise<void>;
    /** Asks the owner to open the Chief of Staff's conversation as it is; nothing where there is none. */
    chiefOfStaffOpen(): void;
    /** Replaces one explicitly addressed conversation's composer draft. */
    draftUpdate(sessionId: HappyAgentSessionId, message: string): Promise<void>;
    /** Adds an unsent suggestion without replacing an existing draft or duplicating an unchanged retry. */
    draftAppend(sessionId: HappyAgentSessionId, message: string): Promise<void>;
    /** Retains a concrete target for public-text reads, watches and guarded voice drafts. */
    voiceSessionAcquire(sessionId: HappyAgentSessionId): Promise<HappyAgentVoiceSession>;
    /**
     * Creates a task the way the sidebar's New task does, its conversation
     * starting on the named model or else the connection's most recent
     * selection. Nothing is sent; the controller then opens it and stages its
     * opening text as a draft.
     */
    voiceTaskCreate(input: {
        readonly name?: string;
        readonly model?: { readonly providerId: string; readonly modelId: string };
    }): Promise<HappyAgentTaskCreation>;
    /** Starts the new conversation described by a slot action and optionally submits its prompt. */
    chatStart(input: HappyAgentWorkspaceNewChatInput): Promise<void>;
    /**
     * Starts a conversation in the named group. The group is named rather than
     * inferred: `input.worktreeId` is absent for a project-root session, and an
     * absent id identifies nothing, so it can neither be checked nor refused.
     */
    conversationCreate(
        groupId: HappyAgentGroupId,
        input: HappyAgentSessionCreateInput,
        source: HappyAgentConversationSource,
    ): Promise<void>;
    /**
     * Closes a conversation: it leaves the list durably without ending the
     * session. The caller addresses somewhere else first when the closed
     * conversation is the open one; this store does not navigate.
     */
    conversationArchive(conversationId: HappyAgentSessionId): Promise<void>;
    /** Returns an archived conversation to its workspace strip. Navigation remains the caller's. */
    conversationRestore(conversationId: HappyAgentSessionId): Promise<void>;
    /**
     * Moves one tab of the addressed group directly after `afterId`, or to the
     * front of the strip when null. The order is this client's own and takes
     * effect at once: nothing is asked of the daemon, which orders sessions but
     * cannot order a strip that also holds files.
     */
    tabReorder(tabId: string, afterId: string | null): void;
    /**
     * Adds a folder on this machine to the list as a project: asks the host for
     * one, registers it with Happy Agent, and addresses it.
     *
     * Returns immediately and reports through the snapshot, because the act
     * spans a native dialog the reader may take any amount of time over. Exactly
     * one is ever in flight: asking again while one is pending does nothing at
     * all, so a second press cannot open a second picker or register a second
     * time. Cancelling the picker ends the act silently.
     *
     * Nothing is started in the project. The new project is addressed the way a
     * new worktree already is — as a group holding no conversation, whose
     * composer starts the first one when something is sent into it — so adding a
     * project never leaves an unwanted session behind.
     */
    projectAdd(): void;
    /** Opens the GitHub project dialog for the addressed peer Happy Agent. */
    projectCloneOpen(): void;
    projectRepositoryUpdate(value: string): void;
    projectCloneCancel(): void;
    projectCloneSubmit(): void;
    /** Moves one project after `afterId`, or to the front of the list when null. */
    projectReorder(
        projectId: HappyAgentProjectId,
        afterId: HappyAgentProjectId | null,
    ): Promise<void>;
    /**
     * Archives a bot, preserving its dedicated folder for a later restore. Its
     * row goes at once, reported as `groupCloseRequested`; resolves `false` if
     * the host refused and it is back.
     */
    botArchive(botId: HappyAgentBotId): Promise<boolean>;
    /** Moves one bot after `afterId`, or to the front of the bot list when null. */
    botReorder(botId: HappyAgentBotId, afterId: HappyAgentBotId | null): Promise<void>;
    /** Joins a task; the host puts it at the top of the reader's own list. */
    taskJoin(taskId: HappyAgentTaskId): Promise<void>;
    /**
     * Leaves a task, taking it out of the reader's list at once and reporting
     * `groupCloseRequested`. It never archives the task.
     */
    taskLeave(taskId: HappyAgentTaskId): Promise<boolean>;
    /** Moves one joined task after `afterId` in the reader's list, or first when null. */
    taskReorder(taskId: HappyAgentTaskId, afterId: HappyAgentTaskId | null): Promise<void>;
    /**
     * Archives a task for everyone, when the host says the reader may. Its row
     * goes at once and `groupCloseRequested` reports it.
     */
    taskArchive(taskId: HappyAgentTaskId): Promise<boolean>;
    /** Opens the list of every task this Happy Agent holds, to join one. */
    taskBrowseOpen(): void;
    taskBrowseClose(): void;
    /** Archives one bot subtask by its conversation, keeping its history and workspace. */
    subtaskArchive(sessionId: HappyAgentSessionId): Promise<boolean>;
    /** Stops one subtask's agent without opening it. */
    subtaskStop(sessionId: HappyAgentSessionId): Promise<void>;
    /** Moves one bot subtask among its siblings, after `afterId` or first when null. */
    subtaskReorder(
        sessionId: HappyAgentSessionId,
        afterId: HappyAgentSessionId | null,
    ): Promise<void>;
    /** Puts away the reason the task's last act was refused, without acting on it again. */
    taskFailureDismiss(taskId: HappyAgentTaskId): void;
    /** Puts away the reason the subtask's last act was refused, without acting on it again. */
    subtaskFailureDismiss(sessionId: HappyAgentSessionId): void;
    /** Marks every unread conversation on this Happy Agent as seen; see `HappyAgentSessionListStore.sessionReadAll`. */
    sessionReadAll(): void;
    /** Puts away the reason the bot's last archive was refused, without archiving it again. */
    botFailureDismiss(botId: HappyAgentBotId): void;
    /** See `HappyAgentSessionListStore.actionFailureReport`. */
    actionFailureReport(error: UserError): void;
    /** Puts away the task list's `actionFailure`, without acting again. */
    actionFailureDismiss(): void;
    /**
     * Archives a project, taking its conversations and its worktrees' checkouts
     * with it, and resolves with the verified outcome. The caller does not
     * navigate off the result: a group that the host's catalog no longer holds
     * is reported through `groupRemoved`, which covers the
     * archive another window or another machine performed just the same.
     */
    projectArchive(projectId: HappyAgentProjectId): Promise<HappyAgentProjectArchiveResult>;
    /**
     * Adds a worktree to the project and opens a first conversation in it once
     * the host has prepared its checkout.
     */
    worktreeCreate(projectId: HappyAgentProjectId): Promise<void>;
    /**
     * Archives a worktree, removing it and its checkout. Its row goes at once
     * and `groupCloseRequested` reports it; the answer waits for the host.
     */
    worktreeArchive(
        projectId: HappyAgentProjectId,
        worktreeId: HappyAgentWorktreeId,
    ): Promise<HappyAgentWorktreeArchiveResult>;
    /** Moves one worktree after `afterId` within its project, or to the front when null. */
    worktreeReorder(
        projectId: HappyAgentProjectId,
        worktreeId: HappyAgentWorktreeId,
        afterId: HappyAgentWorktreeId | null,
    ): Promise<void>;

    /**
     * Previews one workspace file in the main-content tab strip. A new preview
     * replaces this group's previous preview without disturbing permanent tabs.
     */
    filePreview(groupId: HappyAgentGroupId, path: string, kind: HappyAgentFileTabKind): void;
    /**
     * Opens one workspace file permanently, promoting its preview when present.
     *
     * `selection` is the region a reference named — the lines behind a
     * `Store.ts:120-148` in a message. The tab scrolls to them and marks them;
     * opening the same file with no region named puts the mark away.
     */
    fileOpen(
        groupId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
        selection?: HappyAgentFileLineRange,
    ): void;
    /** Warms one file after pointer or keyboard intent without opening a tab. */
    filePreprocess(groupId: HappyAgentGroupId, path: string, kind: HappyAgentFileTabKind): void;
    /**
     * Opens an attachment the agent produced on the host as a file of the
     * checkout it lives in, reported by whether it could.
     *
     * An attachment names an absolute path on the machine Happy Agent runs on, and a
     * path inside a checkout this workspace already reads is a file like any
     * other: it opens in a tab, and a document opens as a rendered page rather
     * than as bytes to save. Anything outside every checkout — generated media,
     * a file elsewhere on that machine — is not something this store can read,
     * and saying so is what lets the surface fall back to downloading it.
     */
    attachmentFileOpen(source: string, kind: HappyAgentFileTabKind): boolean;
    /**
     * The bytes of a file the open Happy Cloud conversation names, by attachment
     * ID; undefined where files are not kept by the server. A failure is also
     * put up as `fileOpenFailure`, under the file's name, until that file
     * arrives or the failure is dismissed.
     */
    attachmentDownload(attachment: string, name: string): Promise<Blob> | undefined;
    /**
     * Opens one workspace file in the panel's viewer, beside the conversation
     * that named it. This is what a link in a message and the file a tool call
     * worked on resolve to: the file is read for showing, the panel's viewer tab
     * appears immediately with that read's loading state, and the main content
     * — the transcript the reader is following — is left exactly as it was.
     *
     * It is `fileOpen` with the other placement, and opens the same tab, read
     * the same way, into the same editor. The panel holds one file at a time,
     * so this replaces whichever file was in it.
     */
    filePanelOpen(
        groupId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
        selection?: HappyAgentFileLineRange,
    ): void;
    /**
     * Closes the panel's file viewer and stops its pending read. One holding an
     * unsaved edit is asked about first, as `fileCloseAsk` does.
     */
    filePanelClose(): void;
    /**
     * Reads one file of a task's layout for the shared tab drawing it,
     * as `kind` (the tab's view), until the lease is let go. The file is the
     * snapshot's file tab `tabId`, placed `"task"`: read, re-read on change,
     * and edited like any file tab, and drawn in neither strip. Tabs leasing
     * the same file share it; it is let go with the last of them.
     */
    taskFileWatch(
        groupId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
    ): HappyAgentTaskFileLease;
    /**
     * Follows a reference — a `Store.ts:120` in a message, a link in a
     * document — into the panel's file viewer, after asking the checkout
     * whether the file is there. A reference is written by hand or by a model,
     * and either can name a file that does not exist; opening a tab on it
     * would put an error where the reader expected the file. When the checkout
     * has no such file, nothing opens and `fileOpenFailure` says so.
     */
    fileReferenceOpen(
        groupId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
        selection?: HappyAgentFileLineRange,
    ): void;
    /**
     * Follows a `happy://` or `happy-file://` file link — a file in another agent's or workspace's
     * folder — into the panel's file viewer, without leaving this
     * conversation. The host is asked first whether the agent or workspace the
     * link names is there and ready, and whether the file is in it; when any
     * answer is no, nothing opens and `fileOpenFailure` says which.
     *
     * The file opens as a read-only preview read from that workspace. A link
     * into the checkout being read is an ordinary reference to it, and opens
     * exactly as `fileReferenceOpen` would.
     */
    fileLinkOpen(link: HappyAgentFileLink, kind: HappyAgentFileTabKind): void;
    /**
     * Selects a file in the machine's file manager. `path` is relative to the
     * group's root, or absolute for a file anywhere on that machine. When the
     * host cannot show it, `fileOpenFailure` says why.
     */
    fileReveal(groupId: HappyAgentGroupId, path: string): void;
    /** Selects the file a `happy://` or `happy-file://` file link names in the machine's file manager. */
    fileLinkReveal(link: HappyAgentFileLink): void;
    /**
     * Where one workspace file's whole bytes are served, for saving it to the
     * reader's machine: from the host for a local workspace, from the
     * conversation's computer through the server in Happy Cloud. `path` is
     * relative to the group's root, or as an agent links a file on its
     * computer. A failure is also put up as `fileOpenFailure`, under the path.
     */
    fileDownloadUrl(groupId: HappyAgentGroupId, path: string): Promise<string>;
    /**
     * `fileDownloadUrl` for the file a `happy://` or `happy-file://` file link
     * names, read from the workspace the link names.
     */
    fileLinkDownloadUrl(link: HappyAgentFileLink): Promise<string>;
    /** Puts away the notice about a reference that could not be followed. */
    fileOpenFailureDismiss(): void;
    /**
     * Moves one view to the other side of the workspace: the panel's file viewer
     * into a main-content tab, a file tab into the panel's viewer, or a live
     * terminal or browser page between the two strips.
     *
     * This is a change of placement and nothing else. A file keeps its identity,
     * its read, and anything typed into it and not yet saved, because moving it
     * writes one field on the tab it already was; a terminal keeps its process
     * and a page keeps its address. The conversation has only one home and says
     * so by refusing: it belongs to the address bar rather than to a strip.
     *
     * `viewId` is a file tab id, a panel tab id, or `"file"` for the panel's
     * file viewer — the same ids the two strips are drawn from.
     */
    viewPlacementUpdate(viewId: string, placement: HappyAgentViewPlacement): void;
    /**
     * Moves an artifact to the other side of the workspace: the panel's
     * artifact tab (`viewId` `"artifact"`) into a main-content tab of its own,
     * or such a tab (`viewId` its tab id) back into the panel's artifact tab.
     *
     * `version` is the version the reader has on screen, absent when they are
     * following the latest. It is the caller's to say because the version on
     * screen belongs to the artifact viewer drawing it, and the artifact lands
     * on it again on the other side.
     */
    artifactPlacementUpdate(
        viewId: string,
        placement: HappyAgentViewPlacement,
        version: number | undefined,
    ): void;
    /**
     * Opens an artifact as a main-content tab of its own and puts it on
     * screen, at `version` or following the latest, without opening the
     * panel or changing what it shows: a peeked artifact kept as main.
     */
    artifactMainOpen(artifactId: HappyAgentArtifactId, version: number | undefined): void;
    /**
     * Puts one main-content view on screen — an open file tab or a tool tab
     * moved into the main content — or clears it so the addressed conversation
     * is what the main content shows.
     */
    mainViewSelect(viewId: string | undefined): void;
    /**
     * Commits the selected main-content view after its renderer says it is
     * complete. A stale completion is ignored when another tab was selected in
     * the meantime.
     */
    mainViewDisplay(presentationId: string): void;
    fileClose(tabId: string): void;
    fileRetry(tabId: string): void;
    /**
     * Opens the checkout's whole change as one stream, in the main content.
     *
     * One per checkout, and selecting it again brings the one already open
     * forward rather than starting a second read of the same working tree.
     */
    reviewOpen(groupId: HappyAgentGroupId): void;
    reviewClose(groupId: HappyAgentGroupId): void;
    /**
     * Shows the next or the previous file of a change being read one file at a
     * time. Saying it about a stream, or past either end of the change, does
     * nothing.
     */
    reviewFileNext(groupId: HappyAgentGroupId): void;
    reviewFilePrevious(groupId: HappyAgentGroupId): void;
    /** Reads the files in a review whose last read failed, again. */
    reviewRetry(groupId: HappyAgentGroupId): void;
    /** Shows one file in a review as a header only, or opens it again. */
    reviewFileCollapsedToggle(groupId: HappyAgentGroupId, path: string): void;
    /** Shows every file in a review as a header only, or opens them all. */
    reviewFilesCollapsedSet(groupId: HappyAgentGroupId, collapsed: boolean): void;
    /**
     * Marks one file in a review as reviewed, or takes the mark off. Marking
     * closes the file; unmarking leaves it as it is.
     */
    reviewFileViewedToggle(groupId: HappyAgentGroupId, path: string): void;
    /** Chooses how changed files are displayed, for every tab. */
    fileViewModeUpdate(mode: HappyAgentFileViewMode): void;
    /** Chooses whether long diff lines wrap or scroll, for every tab. */
    fileViewWrapUpdate(wrap: boolean): void;
    /**
     * Chooses whether Files lists changed files or all of them, until it is
     * next opened: it always opens on all of them.
     */
    fileScopeUpdate(groupId: HappyAgentGroupId, scope: HappyAgentFileScope): void;
    /** Chooses whether the panel nests paths into folders, for this checkout. */
    fileLayoutUpdate(groupId: HappyAgentGroupId, layout: HappyAgentFileLayout): void;
    /**
     * Records what the reader is looking for in the file listing. Under All
     * Files this asks the daemon to rank the whole checkout, because the tree
     * on screen is only the part of it that has been opened.
     */
    fileSearchUpdate(query: string): void;
    /**
     * Starts a review note on one line of a file, or on the file itself with
     * `lineNumber: 0`. One note is written at a time, so opening a second
     * replaces an untouched first rather than leaving two composers open.
     */
    commentDraftOpen(anchor: HappyAgentCommentAnchor): void;
    commentDraftUpdate(text: string): void;
    commentDraftCancel(): void;
    /** Keeps the written note. An empty one is a cancel, not an empty comment. */
    commentDraftSubmit(): void;
    commentRemove(commentId: HappyAgentCommentId): void;
    /** Records how the reader sized the split beside the right panel in this checkout. */
    panelSizeUpdate(groupId: HappyAgentGroupId, size: HappyAgentTaskLayoutSize): void;
    /**
     * Records that the reader wants one directory open or closed.
     *
     * The wanted state is passed rather than derived, because whether a
     * directory was open is a question about the drawn tree — where depth
     * decides what has not been spoken for — and the store does not build one.
     */
    fileTreeExpandedUpdate(path: string, expanded: boolean): void;
    /** Warms one all-files directory after pointer or keyboard interest. */
    fileTreeDirectoryPrefetch(path: string): void;
    /** Goes into a folder of the open task's Context, or to its top with `null`. */
    taskContextFolderOpen(folder: string | null): void;
    /**
     * Picks a row of the folder shown, or none. `front` is the file in front of
     * the reader as they pick it, which the row's mark gives way to as it changes.
     */
    taskContextSelect(path: string | undefined, front?: string): void;
    /** Goes to the folder holding a file of the open task's Context, with the file picked and in view. */
    taskContextReveal(path: string): void;
    /** Where the reader last was in the folder a Context shows; absent at its start. */
    taskContextPlaceRead(
        context: Pick<HappyAgentTaskContextSnapshot, "agentId" | "folder">,
    ): HappyAgentTaskContextPlace | undefined;
    /** Remembers where the reader is in it. Nothing is announced: nothing shown changes. */
    taskContextPlaceUpdate(
        context: Pick<HappyAgentTaskContextSnapshot, "agentId" | "folder">,
        place: HappyAgentTaskContextPlace | undefined,
    ): void;
    /** Reads the next page of one already expanded all-files directory. */
    fileTreeLoadMore(path: string): void;
    /** Records an unsaved edit to one file's working-tree text. */
    fileDraftUpdate(tabId: string, draft: string): void;
    /**
     * Whether a file tab may close now. One holding an unsaved edit may not:
     * it is asked about through `fileDiscardConfirm`, after any asked before it.
     */
    fileCloseAsk(tabId: string): boolean;
    /** Discards the edit being asked about, leaving its tab free to close. */
    fileDiscardConfirmAccept(): void;
    /** Keeps every file being asked about open, with its edit. */
    fileDiscardConfirmClose(): void;
    /** Discards one file's unsaved edit and returns to its last loaded text. */
    fileDraftRevert(tabId: string): void;
    /** Writes one file's pending edit back to the checkout. */
    fileDraftSave(tabId: string): Promise<void>;

    // Composer actions for the open conversation (no draft lives in React).
    /**
     * The text and focus of a composer, named by the draft (`ComposerSnapshot.scopeId`)
     * its control was editing, and applied only while that draft is the open
     * one. A view kept for a conversation the reader left still holds its own
     * text control, and the browser can fire input on it after the move — its
     * one undo history for the whole window replays into that control — so an
     * edit that names no live draft is not this draft's.
     */
    composerTextUpdate(scopeId: string, text: string): void;
    composerFocusUpdate(scopeId: string, focused: boolean): void;
    composerTextSubmit(): void;
    composerCommandInvoke(commandId: string): void;
    /**
     * Attaches picked, pasted, or dropped files to the addressed draft. Small
     * images are prepared inline; larger media and ordinary files retain their
     * browser `File` until send so selection itself never serializes a video.
     * A paste is then followed by whatever else the system clipboard held that
     * the browser left out, attached after it to the same draft.
     */
    composerAttachmentsAdd(files: readonly File[], origin: HappyAgentAttachmentsOrigin): void;
    /** Removes one attachment from the addressed draft. */
    composerAttachmentRemove(attachmentId: string): void;
    /**
     * Quotes a passage of the transcript into the addressed draft, with the
     * reader's reply to it. Quotes are kept with the draft they wait in, and
     * across a reload, until the message carrying them is sent. The id is the
     * caller's, so the window that drew the passage can find it again by it.
     */
    composerQuoteAdd(quote: ComposerMessageQuote): void;
    /**
     * Puts a message on a conversation's draft, opened yet or not, to be
     * forwarded to its agent with whatever is written there; a newer one takes
     * its place. Needs `capabilities.agentForwards`.
     */
    conversationForwardStart(
        conversationId: HappyAgentSessionId,
        forwarding: HappyMessagingForwarding,
    ): void;
    /**
     * What forwarding one message of the open conversation sends, or undefined
     * where it can't be: see `HappyAgentChatStore.messageForwarding`.
     */
    conversationMessageForwarding(
        conversationId: HappyAgentSessionId,
        messageId: string,
    ): HappyMessagingForwarding | undefined;
    /**
     * Answers one message with whatever is written in its conversation's
     * draft; it takes the place of another answered or forwarded there.
     */
    conversationReplyStart(
        conversationId: HappyAgentSessionId,
        replying: HappyMessagingReplying,
    ): void;
    /**
     * What answering one message of the open conversation quotes, or undefined
     * where it can't be: see `HappyAgentChatStore.messageReplying`.
     */
    conversationMessageReplying(
        conversationId: HappyAgentSessionId,
        messageId: string,
    ): HappyMessagingReplying | undefined;
    /** Rewrites the reply to one quote in the addressed draft. */
    composerQuoteCommentUpdate(quoteId: string, comment: string): void;

    /*
     * How the next turn will be configured. Picking states an intent and sending
     * is what applies it, whether or not a session exists yet: for an addressed
     * group with nothing in it the choice configures the session the first
     * message creates, and for an open conversation it is applied to that
     * session just before the message it was chosen for. One act, one meaning,
     * either side of a session's existence.
     *
     * They are local and synchronous, so choosing is instant and cannot fail.
     */
    sessionModelUpdate(input: HappyAgentModelSelection): void;
    sessionEffortUpdate(effort?: HappyAgentThinkingLevel): void;
    sessionPermissionModeUpdate(permissionMode: HappyAgentPermissionMode): void;
    sessionServiceTierUpdate(serviceTier?: HappyAgentServiceTier): void;

    // Conversation actions (forwarded to the currently open chat store).
    runAbort(): Promise<void>;
    /** Stops the open conversation's working subagents; see `HappyAgentChatStore.subagentsAbort`. */
    subagentsAbort(): Promise<void>;
    answerInput(input: HappyAgentUserInputAnswers): Promise<void>;
    /**
     * Records the options ticked into the open conversation's pending question
     * before it is submitted, so switching views preserves the card's choices.
     */
    requestSelectionUpdate(
        requestId: string,
        answers: Readonly<Record<string, readonly string[]>>,
    ): void;
    compact(): Promise<void>;
    /** Runs the turn a failure card in the open conversation failed again. */
    failureRetry(entryId: string): Promise<void>;
    /** Continues the failed turn on an account and model the live catalog offers. */
    failureSwitch(entryId: string, target: HappyAgentFailureSwitchTarget): Promise<void>;
    /**
     * Records that the reader chose New chat on a failure card in the open
     * conversation; the caller opens the new chat.
     */
    failureNewChat(entryId: string): void;
    /** Loads the next page before the active conversation's current window. */
    deliveryAction?(id: string, action: "retry" | "discard"): void;
    historyLoadMore(): void;
    /** Requests termination of one background terminal in the active session (`/stop`). */
    backgroundProcessStop(processId: number): Promise<void>;
    processCommandsRead?(sessionId: HappyAgentSessionId): void;
    /** Reads the active session's token/cost usage snapshot for the `/usage` panel. */
    usageGet(): Promise<HappyAgentSessionUsage>;
    usagePanelOpen(): void;
    usagePanelClose(): void;
    /** Opens the Activity tab, on `section` or on the one it was left on. */
    activityPanelOpen(section?: HappyAgentActivitySection): void;
    activityPanelToggle(): void;
    activityPanelClose(): void;
    reasoningToggle(): void;
    /** Opens one transcript image of the open conversation full size. */
    imageOpen(messageId: string, attachmentId: string): void;
    /** Opens one picture a tool call of the open conversation presented, full size. */
    toolImageOpen(entryId: string, index: number): void;
    /** Shows the conversation's next image, wrapping past the last one. */
    imageNext(): void;
    /** Shows the conversation's previous image, wrapping past the first one. */
    imagePrevious(): void;
    /** Closes the full-size image viewer. */
    imageClose(): void;
    /**
     * Opens one project or worktree root in one of `openInTargets`. The group is
     * named, not the directory: the host resolves the path from its own catalog.
     * The whole target is passed because it also becomes `openInRecent`, which
     * the host remembers across a reload and a control draws before detection
     * has answered.
     */
    openIn(groupId: HappyAgentGroupId, target: HappyAgentOpenInTarget): Promise<void>;
    /**
     * Materializes the surface for a new bot. A draft from a previous visit is
     * offered back: leaving the surface is how a draft is put down, not how it
     * is thrown away, and only the bot actually being made clears it.
     */
    botCreateOpen(): void;
    /** Edits the name of the bot being made. */
    botCreateNameUpdate(name: string): void;
    /** Edits the first message, in the composer that will become the conversation's. */
    botCreateTaskUpdate(text: string): void;
    /** Whether that composer's text control owns focus. */
    botCreateTaskFocusUpdate(focused: boolean): void;
    /**
     * Attaches picked, pasted, or dropped files to the first message, exactly
     * as `composerAttachmentsAdd` does for a conversation's: the composer here
     * is the one the conversation will have, and takes the same things.
     */
    botCreateAttachmentsAdd(files: readonly File[], origin: HappyAgentAttachmentsOrigin): void;
    /** Removes one attachment from the first message. */
    botCreateAttachmentRemove(attachmentId: string): void;
    /** Chooses the model the bot's conversation starts on; effort and speed follow it. */
    botCreateModelUpdate(input: HappyAgentModelSelection): void;
    botCreateEffortUpdate(effort?: HappyAgentThinkingLevel): void;
    botCreatePermissionModeUpdate(permissionMode: HappyAgentPermissionMode): void;
    botCreateServiceTierUpdate(serviceTier?: HappyAgentServiceTier): void;
    /**
     * Sends the first message, which makes the bot on the way: the bot's row
     * stands in the list before the host is asked, the message is said to the
     * bot the moment the host holds it — its images inline and its files
     * placed in the bot's workspace, as any conversation's are — which is also
     * what names an unnamed bot, and its one conversation is reported through
     * `conversationOpenRequested` with that message already in it. A creation
     * the host refuses is reported as an unsent message, with the host's
     * reason, and can be retried from the composer.
     */
    botCreateTaskSend(): void;
    /**
     * Makes the bot without saying anything to it. The composer's text and
     * attachments follow the reader into the conversation as its draft, in the
     * same composer in the same place, so making the bot changes nothing about
     * what they were writing. A refused creation is reported on the surface.
     */
    botCreateSubmit(): Promise<void>;
    /**
     * Opens the surface a task is made on, or comes back to the one already
     * open. It is made the way a bot's is: a name, and the first message in
     * the composer the task's conversation will have. Opening it puts down a
     * bot being made, since one surface is made on at a time.
     */
    taskCreateOpen(): void;
    /**
     * Opens the surface a bug report is made on: a task, with its own draft
     * beside the ordinary new-task draft rather than in place of it. Each is
     * kept while the other is open.
     */
    bugReportCreateOpen(): void;
    /** Edits the name of the task being made. */
    taskCreateNameUpdate(name: string): void;
    /** Edits the first message, in the composer that will become the conversation's. */
    taskCreateMessageUpdate(text: string): void;
    /** Whether that composer's text control owns focus. */
    taskCreateMessageFocusUpdate(focused: boolean): void;
    /** Attaches files to the first message, as `botCreateAttachmentsAdd` does. */
    taskCreateAttachmentsAdd(files: readonly File[], origin: HappyAgentAttachmentsOrigin): void;
    /** Removes one attachment from the first message. */
    taskCreateAttachmentRemove(attachmentId: string): void;
    /** Chooses the model the task's conversation starts on; effort and speed follow it. */
    taskCreateModelUpdate(input: HappyAgentModelSelection): void;
    taskCreateEffortUpdate(effort?: HappyAgentThinkingLevel): void;
    taskCreatePermissionModeUpdate(permissionMode: HappyAgentPermissionMode): void;
    taskCreateServiceTierUpdate(serviceTier?: HappyAgentServiceTier): void;
    /**
     * Sends the first message, which makes the task on the way. Nothing waits
     * on the host: the task stands at the top of the reader's own list, its
     * conversation is reported through `conversationOpenRequested`, and the
     * message is in it, all before the host answers. A refusal takes the task
     * back out, reports it through `groupRemoved`, and puts the draft back on
     * this surface with the reason on its composer.
     */
    taskCreateMessageSend(): void;
    /** Picks a command from the task draft composer's menu. */
    taskCreateCommandInvoke(commandId: string): void;
    /**
     * Starts a new thread on a server that makes draft tasks: a draft task,
     * the reader's alone and not started, whose conversation is reported
     * through `conversationOpenRequested` at once, before the host answers. An
     * empty draft the reader already has — unnamed, nothing said in it or
     * written in its composer, not pinned — is opened instead of making
     * another. `text`, when given, is written into its composer, as a bug
     * report's template is. A refusal takes the row back out and closes the
     * conversation through `groupRemoved`. Does nothing on a server without
     * draft tasks.
     */
    taskDraftOpen(text?: string): void;
    /**
     * Makes a draft task that holds empty content of a kind, or finds the
     * reader's empty one, and says where to open it. Asked again from the same
     * `scope`, a New Tab's own draft, before the server answered, it is the one
     * being made; undefined when none was made, which `taskContents` says why.
     * One the server is slow to answer for is opened before it is made, and
     * keeps what is written in it until then. A project is not: it opens on
     * the reader's own agent in it, whose input would otherwise be swapped
     * again under their hands, so it answers once that agent is there.
     * It has no name: its server names it from what is written in it.
     */
    taskContentMake(
        kind: HappyAgentTaskContentMadeKind,
        options: { readonly private: boolean; readonly scope: string },
    ): Promise<HappyAgentTaskContentLocation | undefined>;
    /**
     * Gives another conversation what is written in the open one's composer,
     * text and attachments alike, so it opens with the same draft. The open
     * one keeps showing it until then.
     */
    conversationDraftCopy(to: HappyAgentSessionId): void;
    /**
     * Starts a chat from one of the server's home cards: a task named with the
     * card's title, on the reader's default model, whose conversation is
     * reported through `conversationOpenRequested` at once. The server gives
     * its agent the card's context and prompt as a hidden first input, so the
     * transcript begins with the agent's reply. A refusal takes the row back
     * out, says why in the task list's `mutationError`, and closes the
     * conversation through `groupRemoved`.
     */
    homeCardStart(cardId: string, title: string): void;
    /** Opens the name dialog for a task. Any member may rename it. */
    taskRenameOpen(taskId: HappyAgentTaskId): void;
    /**
     * Saves a sidebar label without opening a settings dialog; resolves
     * whether the host took it.
     */
    taskRename(taskId: HappyAgentTaskId, name: string): Promise<boolean>;
    /**
     * Makes the reader's own task private, or takes their unpublished draft
     * back out of private; see `HappyAgentSessionListStore.taskPrivateUpdate`.
     * Does nothing on a server without private tasks.
     */
    taskPrivateUpdate(taskId: HappyAgentTaskId, isPrivate: boolean): void;
    /**
     * Sets or clears the reader's private task's self-destruct timer; see
     * `HappyAgentSessionListStore.taskSelfDestructUpdate`.
     */
    taskSelfDestructUpdate(taskId: HappyAgentTaskId, choice: HappyAgentTaskSelfDestruct): void;
    /**
     * Deletes the reader's own private task for good. Its row goes at once,
     * which closes it; a refusal brings it back with the reason in
     * `taskFailures`. Resolves whether it was deleted.
     */
    taskDelete(taskId: HappyAgentTaskId): Promise<boolean>;
    /** Sets the reader's layout of a task's window; see `HappyAgentSessionListStore.taskLayoutUpdate`. */
    taskLayoutUpdate(taskId: HappyAgentTaskId, layout: HappyAgentTaskLayout | null): void;
    /** Sets the reader's layout of a subtask's window; see `HappyAgentSessionListStore.subtaskLayoutUpdate`. */
    subtaskLayoutUpdate(sessionId: HappyAgentSessionId, layout: HappyAgentTaskLayout | null): void;
    /**
     * Opens a file as a tab of the reader's layout of the window whose own
     * chat is `chatId`, a task's or a subtask's, in its side pane, and in front
     * of this window's own side views. `groupId` is the folder of
     * the owner's agent or of one of its subtasks, and the tab's view is
     * `kind` as `fileOpen` would show it, its changes where it was modified.
     * Reported by whether it could: false where `chatId` owns no layout,
     * `groupId` is not a folder of its tree, or `path` is not one a tab can
     * name. `"diff"` is kept even
     * where Git has no change for it: the tab shows the conversation's edits.
     * `selection` is the region a reference named: this viewer's own view of
     * the tab scrolls to it and marks it, and nothing of it is written to the
     * layout.
     */
    taskFileOpen(
        chatId: HappyAgentSessionId,
        groupId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
        selection?: HappyAgentFileLineRange,
    ): boolean;
    botRename(botId: string, name: string): Promise<boolean>;
    /** Puts a picture the reader picked on a bot; see `HappyAgentSessionListStore.botPictureChoose`. */
    botPictureChoose(botId: HappyAgentBotId, file: Blob): Promise<boolean>;
    /** Takes a bot's picture away; see `HappyAgentSessionListStore.botAvatarRemove`. */
    botAvatarRemove(botId: HappyAgentBotId): void;
    projectRename(projectId: HappyAgentProjectId, name: string): Promise<void>;
    worktreeRename(
        projectId: HappyAgentProjectId,
        worktreeId: HappyAgentWorktreeId,
        name: string,
    ): Promise<void>;
    /** Starts renaming a project, or one of its worktrees, from its current name. */
    renameOpen(projectId: HappyAgentProjectId, worktreeId: HappyAgentWorktreeId | undefined): void;
    /** Opens the same name dialog for a bot's persistent identity. */
    botRenameOpen(botId: string): void;
    /** Edits the pending name. */
    renameDraftUpdate(draft: string): void;
    /** Abandons the rename. */
    renameCancel(): void;
    /** Commits the pending name; a blank one is not a rename and closes instead. */
    renameSubmit(): Promise<void>;
    /** Offers to archive the open empty project or worktree; it archives nothing yet. */
    groupArchiveOpen(groupId: HappyAgentGroupId): void;
    /** Dismisses the empty-group archive confirmation. */
    groupArchiveCancel(): void;
    /** Confirms the pending empty-group archive. */
    groupArchiveSubmit(): Promise<void>;
    /**
     * Asks whether to archive a conversation; it archives nothing yet. The
     * archive itself is the caller's, which also decides where the reader
     * lands, so the answer is read from the snapshot and this is closed.
     */
    conversationArchiveConfirmOpen(target: HappyAgentConversationArchiveConfirmSnapshot): void;
    /** Puts the question away, whether it was answered or dismissed. */
    conversationArchiveConfirmClose(): void;
    /**
     * Opens one person's agent in the open project, made when they have none
     * yet. Why one could not be made is said by the project's own store.
     */
    teamProjectAgentOpen(userId: string): void;
    /**
     * Closes a thread's tab in the open project, and nothing of the thread. The
     * one on screen gives way to the tab read before it.
     */
    teamProjectThreadTabClose(agentId: HappyAgentSessionId): void;
    /** Shows an app of the open project in main, in its tab, which it opens when it has none. */
    teamProjectAppOpen(app: HappyAgentProjectOverviewApp): void;
    /** Shows the conversation under the app again; the app's tab stays. */
    teamProjectAppHide(): void;
    /** Closes an app's tab; the conversation under one on screen shows again. */
    teamProjectAppClose(app: HappyAgentProjectOverviewApp): void;
    /**
     * Asks whether to leave a project, which ends the reader's agent there and
     * every thread that acts for them. Nothing is asked about one they are not
     * in, or own.
     */
    teamProjectLeaveOpen(taskId: HappyAgentTaskId): void;
    teamProjectLeaveCancel(): void;
    /** Leaves it, as a task is left: its row goes at once, and comes back if the host refuses. */
    teamProjectLeaveSubmit(): void;
    /**
     * Asks to archive a project, which puts the confirmation in front of the
     * reader rather than archiving anything. A project the list no longer holds
     * is not asked about.
     */
    projectArchiveOpen(projectId: HappyAgentProjectId): void;
    /** Abandons the pending archive, leaving the project where it is. */
    projectArchiveCancel(): void;
    /**
     * Goes through with the pending archive. Resolves once the list has
     * reconciled: gone means archived — here, or already archived elsewhere —
     * and the confirmation and the settings dialog over it both close; still
     * listed means the host refused, and the reason stays on the confirmation
     * for another attempt.
     */
    projectArchiveSubmit(): Promise<void>;
    /**
     * Chooses what the open project should say about where its sessions run.
     * Local and nothing at all commit on their own; Docker needs an image, so it
     * only moves the choice and waits for the reader to write one.
     */
    projectComputeModeUpdate(mode: HappyAgentProjectComputeMode): void;
    /** Edits the Docker image being chosen. */
    projectComputeImageUpdate(image: string): void;
    /**
     * Saves the chosen setting on the open project, and resolves once the host
     * has answered with what it holds. A choice equal to what the host already
     * holds is not a change and is not sent.
     *
     * The submission carries one identity for its whole life, so a repeat of a
     * request whose answer was lost cannot apply it twice; changing the choice
     * makes it a different submission with a different identity. Nothing is
     * shown as saved until the host's own read-back says so, and a project that
     * is renamed, archived, or navigated away from while this is in flight can
     * never have another project's answer applied to it.
     */
    projectComputeSubmit(): Promise<void>;
    /** Edits the first message a new workspace's agent is sent. Nothing is saved here. */
    projectInitialPromptUpdate(value: string): void;
    /**
     * Saves the first message on the open project, and resolves once the host has
     * answered with what it holds. A blank message means the project says
     * nothing. It follows the same rules as `projectComputeSubmit`: one identity
     * per distinct submission, nothing shown as saved until the host's read-back
     * says so, and a superseded answer applied nowhere.
     */
    projectInitialPromptSubmit(): Promise<void>;
    /** Shows or hides one finished turn's intermediate entries in the transcript. */
    turnTraceToggle(turnId: string): void;
    messageExpandedSet(messageId: string, expanded: boolean): void;
    toolDetailsRead?(messageId: string, toolCallId: string): void;
    /** Reports the watched-to-the-end turns one view has on screen; see `HappyAgentChatStore`. */
    turnTracesSeen(viewer: HappyAgentTraceViewer, turnIds: ReadonlySet<string>): void;
    /**
     * Reports which entries of the open conversation its main view has on
     * screen, to the owner only: nothing in the workspace changes. The viewer
     * says whether that view is still on screen.
     */
    conversationEntriesSeen(viewer: HappyAgentTraceViewer, entryIds: ReadonlySet<string>): void;
    /**
     * Takes the reader to one message of a conversation they open: reads the
     * messages around it when they are not held, lays the transcript out at it,
     * and marks it. `missing` when the conversation does not hold it for them.
     */
    messageReveal(
        conversationId: HappyAgentSessionId,
        messageId: string,
        /** Says nothing when the message is gone, as from a quote that already shows it. */
        options?: { readonly quiet?: boolean },
    ): Promise<"shown" | "missing" | "superseded">;
    /** Puts away the notice that a message linked to is not available. */
    messageUnavailableDismiss(): void;
    /**
     * Says, in the conversation on screen, that an agent a link in it names
     * is one the reader does not have access to, until put away or left.
     */
    agentNoAccessShow(): void;
    /** Puts away the notice that an agent linked to is not the reader's to see. */
    agentNoAccessDismiss(): void;
    /** Puts away what was said about a reaction that did not go through. */
    reactionFailureDismiss(conversationId: HappyAgentSessionId): void;
    stickerFailureDismiss(conversationId: HappyAgentSessionId): void;
    /** A conversation's pinned messages, on a server that keeps them. */
    messagePins(conversationId: HappyAgentSessionId): HappyMessagePinsStore | undefined;
    /** The read receipts of the reader's own messages in a conversation, where the server keeps them. */
    receipts(conversationId: HappyAgentSessionId): HappyReceiptsStore | undefined;
    /** Who is typing in a conversation, and the reader's own typing, where the server relays it. */
    typing(conversationId: HappyAgentSessionId): HappyTypingStore | undefined;
    /** Puts the reader's own reaction with this emoji on a message of the open conversation, or takes it off. */
    messageReactionSet(
        conversationId: HappyAgentSessionId,
        messageId: string,
        emoji: string,
        on: boolean,
    ): void;
    /**
     * Records where one conversation is being read, so returning to it resumes
     * there rather than at the newest message. Kept for the workspace's lifetime
     * and never persisted: a reading position is worth restoring while switching
     * between sessions, not weeks later on another machine.
     */
    conversationScrollUpdate(
        conversationId: HappyAgentSessionId,
        position: HappyAgentScrollPosition,
    ): void;
    [Symbol.dispose](): void;
}

function noOpenConversation(): Promise<never> {
    return Promise.reject(new Error("No local conversation is open."));
}

/** Nothing is being added and nothing was refused: one shared idle value. */
const PROJECT_ADD_IDLE: HappyAgentProjectAddSnapshot = { pending: false };

function githubRepositoryParse(
    value: string,
): { readonly repository: string; readonly name: string } | undefined {
    const match =
        /^(?:(?:https?:\/\/)?github\.com\/|git@github\.com:)?([^/\s]+)\/([^/?#\s]+?)(?:\.git)?\/?$/iu.exec(
            value.trim(),
        );
    if (!match) return undefined;
    const owner = match[1];
    const name = match[2];
    if (!owner || !name) return undefined;
    return { repository: `${owner}/${name}`, name };
}

/**
 * Every listed bot subtask by its conversation: where it is addressed, and the
 * conversation it was made by — a bot's own, or another task's.
 */
function subtaskIndex(
    bots: readonly HappyAgentSubtaskRoot[],
): ReadonlyMap<
    string,
    { readonly location: HappyAgentSessionLocation; readonly parentId: string }
> {
    const index = new Map<
        string,
        { readonly location: HappyAgentSessionLocation; readonly parentId: string }
    >();
    const visit = (tasks: readonly HappyAgentBotSubtask[], parentId: string): void => {
        for (const task of tasks) {
            index.set(task.conversation.id, {
                location: {
                    groupId: task.workspaceId,
                    sessionId: task.conversation.id as HappyAgentSessionId,
                },
                parentId,
            });
            visit(task.subtasks, task.conversation.id);
        }
    };
    for (const bot of bots) visit(bot.subtasks, bot.conversation.id);
    return index;
}

/**
 * The creation fields one selection names. Absent optionals are left out rather
 * than sent as undefined, so a create request carries only what was chosen and
 * the daemon still supplies its own default for the rest.
 */
function selectionCreateFields(
    selection: HappyAgentSelection,
): Partial<HappyAgentSessionCreateInput> {
    return {
        providerId: selection.providerId,
        modelId: selection.modelId,
        ...(selection.effort !== undefined ? { effort: selection.effort } : {}),
        ...(selection.serviceTier !== undefined ? { serviceTier: selection.serviceTier } : {}),
        permissionMode: selection.permissionMode,
    };
}

/**
 * Owns the join between the conversation list and the open conversation for one
 * connected `HappyAgentWorkspaceClient`. Which conversation is open is decided by the URL and
 * applied here through `conversationOpen`/`conversationClose`; each time it
 * changes this store acquires (ref-counted) the matching chat handle from the
 * client, materializes a composer for it, and disposes the previous pair — all
 * outside React, so the app layer never manages this lifetime in an effect.
 *
 * The composer is the shared composer store: its `textSubmitted`,
 * `shellCommandSubmitted`, `commandInvoked`, and `mentionQueryUpdated` output is
 * what drives the daemon, so no draft, mention query, or command palette state
 * lives in a React component.
 *
 * The connection/daemon health surface is deliberately not part of this store: it
 * is owned by the host (the desktop connection loader) and read separately, so
 * this framework-free product store depends only on the injected `HappyAgentWorkspaceClient`.
 */

/** The composer scope of a bot being made; one per workspace, so one id. */
const BOT_CREATE_COMPOSER_SCOPE = "bot-create";
/** The composer scope of a bug report being made, kept apart from the ordinary task's. */
const BUG_REPORT_CREATE_COMPOSER_SCOPE = "bug-report-create";

/** Whether a draft kind is a task, of either purpose. */
function createKindTask(
    kind: "bot" | HappyAgentTaskCreatePurpose,
): kind is HappyAgentTaskCreatePurpose {
    return kind === "task" || kind === "bugReport";
}

/**
 * What a conversation being left holds. `empty`: its whole transcript is
 * read and empty, nothing runs or waits in it, and its composer holds no
 * draft, neither text nor an attachment, and no send on its way. `unread`:
 * nothing of that is here, but the transcript has not been read yet, so what
 * the daemon holds for it is not known. `started`: something was sent or
 * drafted.
 */
export type HappyAgentConversationContent = "empty" | "unread" | "started";

/**
 * What the open conversation holds, or `undefined` when `conversationId` is
 * not the open one, whose composer and transcript are not here to look at.
 */
export function happyAgentConversationContent(
    conversation: Loadable<HappyAgentConversationSnapshot>,
    conversationId: HappyAgentSessionId,
): HappyAgentConversationContent | undefined {
    if (conversation.type !== "ready") return undefined;
    const open = conversation.value;
    if (open.conversationId !== conversationId) return undefined;
    const composer = open.composer.get();
    if (
        open.entries.length > 0 ||
        open.running ||
        open.queuedMessages.length > 0 ||
        composer.submission.status === "pending" ||
        composer.text.trim() !== "" ||
        composer.attachments.length > 0
    )
        return "started";
    return open.standIn || !open.ready || !open.transcriptComplete ? "unread" : "empty";
}

export function happyAgentWorkspaceStoreCreate(
    client: HappyAgentWorkspaceClient,
    deps: HappyAgentWorkspaceDeps = {},
): HappyAgentWorkspaceStore {
    const list: HappyAgentSessionListStore = client.sessionList();
    const output = deps.output ?? (() => undefined);
    /** The largest file a draft may carry, by the route this connection sends files through. */
    const attachmentFileMaxBytes = client.attachmentUpload
        ? HAPPY_CLOUD_ATTACHMENT_MAX_BYTES
        : HAPPY_AGENT_COMPOSER_FILE_MAX_BYTES;
    /**
     * Large videos are re-encoded smaller only on a route that uploads them.
     * A local chat names the file where it lies, so its size costs nothing.
     */
    const compressions = client.attachmentUpload
        ? happyAgentAttachmentCompressionsCreate(HAPPY_CLOUD_ATTACHMENT_MAX_BYTES)
        : undefined;
    /** Lets go of an attachment that will not be sent from here: its preview, and any work on it. */
    const attachmentRelease = (attachment: ComposerAttachment): void => {
        happyAgentComposerAttachmentPreviewRelease(attachment);
        compressions?.release(attachment);
    };
    /**
     * Refuses a draft whose files cannot go, before anything is made for it: a
     * file over its route's limit, or a large video already found too large to
     * make fit.
     */
    const attachmentsValidate = (attachments: readonly ComposerAttachment[]): void => {
        happyAgentComposerAttachmentsValidate(attachments, attachmentFileMaxBytes);
        const settled = compressions?.store.get();
        for (const attachment of attachments) {
            const compression = settled?.get(attachment.id);
            if (compression?.status === "failed")
                throw new UserError(compression.message, "attachment_too_large");
        }
    };
    /** An attachment back in a draft, with a preview of its own and its work shown again. */
    const attachmentRenew = (attachment: ComposerAttachment): ComposerAttachment => {
        compressions?.renew(attachment);
        return happyAgentComposerAttachmentPreviewRenew(attachment);
    };
    const activityRecord = (activity: HappyAgentActivity): void =>
        output({ type: "activityRecorded", activity });
    /** The reader acted on a failure row of the open conversation. */
    const failureActionRecord = (
        entryId: string,
        action: Extract<HappyAgentActivity, { kind: "failureActionClicked" }>["action"],
    ): void => {
        if (conversation.type !== "ready") return;
        const entry = conversation.value.entries.find(
            (candidate) => candidate.kind === "notice" && candidate.id === entryId,
        );
        if (entry?.kind !== "notice" || entry.variant !== "notice") return;
        activityRecord({ kind: "failureActionClicked", action, failure: entry.failure?.kind });
    };
    /**
     * Names a model the way activity reports it: the provider by the kind of
     * service its catalog entry says it is, so two accounts with one service
     * are reported as that service.
     */
    const activityModel = (selection: {
        readonly providerId?: string;
        readonly modelId?: string;
        readonly effort?: HappyAgentThinkingLevel;
    }): HappyAgentActivityModel => {
        const models = client.models.get();
        const providerType =
            models.type === "ready" && selection.providerId !== undefined
                ? models.catalog.providers.find((provider) => provider.id === selection.providerId)
                      ?.type
                : undefined;
        return {
            ...(providerType === undefined ? {} : { providerType }),
            ...(selection.modelId === undefined ? {} : { modelId: selection.modelId }),
            ...(selection.effort === undefined ? {} : { effort: selection.effort }),
        };
    };
    /**
     * Who a message to this conversation is addressed to and how deep it sits:
     * a bot's own conversation and any project session are top-level, a task
     * a bot delegated is one below it, and a conversation found nowhere has
     * no depth to report.
     */
    const activityAddress = (conversationId: HappyAgentSessionId): HappyAgentActivityAddress => {
        const snapshot = list.get();
        const bot = snapshot.bots.find((entry) => entry.conversation.id === conversationId);
        if (bot)
            return {
                target: bot.systemKey === "chief_of_staff" ? "chief_of_staff" : "bot",
                botSystemKey: bot.systemKey ?? null,
                taskDepth: 0,
            };
        const depth = happyAgentTaskDepths([...snapshot.bots, ...snapshot.tasks]).get(
            conversationId,
        );
        if (depth !== undefined) return { target: "session", botSystemKey: null, taskDepth: depth };
        const projects = snapshot.projects;
        const listed =
            projects.type === "ready" &&
            projects.value.some(
                (project) =>
                    project.conversations.some((summary) => summary.id === conversationId) ||
                    project.worktrees.some((worktree) =>
                        worktree.conversations.some((summary) => summary.id === conversationId),
                    ),
            );
        return { target: "session", botSystemKey: null, taskDepth: listed ? 0 : null };
    };
    const draftOrigin = `happy_${Math.random().toString(36).slice(2)}`;
    let draftUpdatedAt = 0;
    const nextDraftUpdatedAt = (): number => {
        draftUpdatedAt = Math.max(Date.now(), draftUpdatedAt + 1);
        return draftUpdatedAt;
    };
    /**
     * True while this store records a visit itself. Its own actions publish
     * when they are done, so a visit recorded halfway through one must not
     * recompute the snapshot from state the action has not finished writing.
     */
    let recentTabsWriting = false;
    const recentTabRemember = (tab: HappyAgentRecentTabMemory): void => {
        recentTabsWriting = true;
        try {
            client.memory.recentTabRemember(tab);
        } finally {
            recentTabsWriting = false;
        }
    };
    const panel: HappyAgentPanelStore = happyAgentPanelStoreCreate({
        terminalOpen: (sessionId) => client.terminalOpen(sessionId),
        chatOpen: (agentId) => happyAgentPanelChatOpen(() => client.chat(agentId)),
        memoryRead: (groupId) => client.memory.groupRead(groupId)?.panel,
        memoryWrite: (groupId, memory) => client.memory.groupPanelWrite(groupId, memory),
        // What the reader opens beside the conversation is a visit, as a page is.
        chatOpened: (agentId) => client.sidebarLayout()?.itemVisited(`agent:${agentId}`),
        artifactOpened: (artifactId) => {
            client.memory.recentTabRemember({ type: "artifact", artifactId });
            client.sidebarLayout()?.itemVisited(`artifact:${artifactId}`);
        },
        computerNetwork: async (computerId, watch, agentId) => {
            const links = client.links();
            if (!links) throw new UserError(t().app.links.unsupported);
            return links.computerNetwork(computerId, watch, agentId);
        },
        // A file or its changes opened beside the conversation of a checkout
        // nobody has sized takes half the room, kept from then on; a size
        // already set is the reader's and stays, and a file moved across by
        // drag sizes nothing.
        detailOpened: () => {
            const groupId = addressedGroupId;
            if (
                groupId === undefined ||
                disposed ||
                viewPlacing ||
                groupView(groupId).panelSize !== undefined
            )
                return;
            viewPreferencesWrite(groupId, { panelSize: HAPPY_AGENT_TASK_LAYOUT_FILE_SIZE });
            recompute();
        },
    });

    const listeners = new Set<() => void>();
    let active = false;
    let disposed = false;
    /** True while a view is being moved between the strips, which sizes nothing. */
    let viewPlacing = false;
    let unsubscribeList: (() => void) | undefined;
    let unsubscribeConversationReads: (() => void) | undefined;
    let unsubscribeWorkspaceFiles: (() => void) | undefined;
    let unsubscribeComputeRunners: (() => void) | undefined;
    let unsubscribeModels: (() => void) | undefined;
    let unsubscribeContents: (() => void) | undefined;
    let unsubscribeTaskAccess: (() => void) | undefined;
    /** True while the drafts re-derive from a catalog the daemon changed, which nobody chose. */
    let draftsCatalogApplying = false;
    /** Ready bytes may have changed while this store had no live file-hint subscription. */
    let fileDocumentsReconcileOnStart = false;

    // Open conversation lease. `acquisitionGeneration` invalidates an in-flight
    // acquisition when the addressed conversation changes or the store stops.
    // `mentionGeneration` rejects both ABA query responses and responses for a
    // composer whose conversation lease has already been released.
    let openId: HappyAgentSessionId | undefined;
    let acquiringId: HappyAgentSessionId | undefined;
    let handle: HappyAgentChatHandle | undefined;
    let chatStore: HappyAgentChatStore | undefined;
    let unsubscribeChat: (() => void) | undefined;
    let composer: ComposerStore | undefined;
    // The chat store of the open conversation once it is acquired. Composer
    // output that lands before then waits on this rather than being dropped.
    let chatArrival: Promise<HappyAgentChatStore> | undefined;
    /** A message the reader is being taken to, until it is laid out on screen. */
    let revealPending: { readonly conversationId: string; readonly nonce: number } | undefined;
    let revealNonce = 0;
    /** The last message the reader was taken to: its count keys the transcript, its row glows. */
    let revealShown:
        | { readonly conversationId: string; readonly nonce: number; readonly entryKey?: string }
        | undefined;
    let revealGlowTimer: ReturnType<typeof setTimeout> | undefined;
    /** The conversation whose linked message could not be shown, until dismissed or left. */
    let revealMissing: string | undefined;
    /** The conversation a link to an inaccessible agent was followed in, until dismissed or left. */
    let agentNoAccessIn: string | undefined;
    /**
     * A message just laid out for the reader: until a view reports it on
     * screen, what views report is from before it moved them, and reads none.
     */
    let revealSighting:
        | { readonly conversationId: string; readonly entryKey: string; readonly until: number }
        | undefined;
    /**
     * Per conversation, the newest committed message its main view has shown,
     * and when a read through it was last sent; see `conversationRead`.
     */
    const readThrough = new Map<
        string,
        {
            seen: string;
            sentAt: number;
            sent?: string;
            timer?: ReturnType<typeof setTimeout>;
            /** The message the last read went through, for "Seen by" (5). */
            seenSent?: string;
            /** When that read was sent; the server keeps a reader's "here" a minute. */
            seenSentAt?: number;
            /** The next "still here" read, while the conversation is open and on screen. */
            beat?: ReturnType<typeof setTimeout>;
            /** Whether the view that last showed the conversation is still on screen. */
            live?: () => boolean;
        }
    >();
    let acquisitionGeneration = 0;
    let mentionGeneration = 0;
    // Names one attached file within its draft; the daemon never sees this id.
    let attachmentSequence = 0;

    let conversation: Loadable<HappyAgentConversationSnapshot> = { type: "unloaded" };
    // One confirmed handoff per error for this surface lifetime. Across reloads
    // the complete diagnostic block is compared against the authoritative draft.
    const errorAssistanceAttempts = new Map<
        HappyAgentSessionId,
        Map<
            string,
            Extract<ConversationErrorAssistance, { status: "pending" | "failed" | "prepared" }>
        >
    >();
    // An addressed group with nothing in it yet: its composer is live, and the
    // first thing sent into it is what creates the conversation.
    let openGroupId: HappyAgentGroupId | undefined;
    /* Read while a surface is on screen. Detecting installed applications costs
       a process launch or several, so it is not read at construction; but which
       applications exist changes whenever the reader installs or removes one,
       and nothing announces that, so it is re-read on a slow cadence rather
       than remembered for the life of the window. */
    let openInTargets: readonly HappyAgentOpenInTarget[] = [];
    let openInRecent: HappyAgentOpenInTarget | undefined;
    let openInTargetsReading = false;
    let openInTargetsTimer: ReturnType<typeof setInterval> | undefined;
    let rename: HappyAgentRenameSnapshot | undefined;
    let taskBrowseOpen = false;
    let taskBrowseRelease: (() => void) | undefined;
    let projectArchive: HappyAgentProjectArchiveSnapshot | undefined;
    let groupArchive: HappyAgentGroupArchiveSnapshot | undefined;
    /** Which submission owns the empty-group confirmation. */
    let groupArchiveSubmission = 0;
    let conversationArchiveConfirm: HappyAgentConversationArchiveConfirmSnapshot | undefined;
    let teamProjectLeave: HappyAgentTeamProjectLeaveSnapshot | undefined;
    /** Files asked to close with an unsaved edit, the first being asked about. */
    let fileDiscardAsked: readonly HappyAgentFileDiscardConfirmSnapshot[] = [];
    /**
     * Unsaved edits of files no longer open, by tab id: another file took the
     * panel's one place, or its conversation was left. Each is back in its
     * file when that opens again.
     */
    const fileDraftsAside = new Map<
        string,
        Pick<HappyAgentFileTabSnapshot, "draft" | "draftHash">
    >();
    /** Which submission the pending archive belongs to, so a superseded one's answer is dropped. */
    let projectArchiveSubmission = 0;
    let projectSettings: HappyAgentProjectSettingsSnapshot | undefined;
    /**
     * Which read of the compute setting is the current one. Every read takes a
     * token when it is issued, and only the newest may write, so a slow read
     * cannot put an older value back over a newer one — including the read that
     * was in flight when the reader opened another project's settings.
     */
    let projectSettingsReadToken = 0;
    /** Which submission owns the compute block, so a superseded one's answer is dropped. */
    let projectComputeSubmission = 0;
    /**
     * The identity of the submission the reader is on, and the choice it belongs
     * to. Sending the same choice again — after a failure, or after a lost answer
     * — reuses the identity, so the host can recognize the repeat; choosing
     * something else makes it a different submission and mints a new one.
     */
    let projectComputeMutationId: string | undefined;
    let projectComputeMutationChoice: string | undefined;
    /** The same three, for the first message: its own submission, so a compute save cannot retire it. */
    let projectPromptSubmission = 0;
    let projectPromptMutationId: string | undefined;
    let projectPromptMutationChoice: string | undefined;
    /** The host's "a project changed" feed, open only while a project's settings are. */
    let unsubscribeProjectsChanged: (() => void) | undefined;

    /**
     * One submission's identity. The host adopts it only to recognize a repeat of
     * a request it has already applied, so it has no format to satisfy beyond
     * being different every time.
     */
    const computeMutationIdCreate = (): string =>
        `compute_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
    /**
     * The last authoritative catalog read this workspace acted on. The list
     * publishes optimistically too, so this is what makes "the host says the row
     * is gone" a different event from "the row is not in the snapshot".
     */
    let catalogRevisionSeen = -1;
    /**
     * Every group id the last authoritative read listed: projects and their
     * worktrees, bots, tasks, and subtasks. A later read missing one is its removal.
     */
    let authoritativeGroupIds: ReadonlySet<string> = new Set();
    /**
     * Tasks the reader archived from this window. Closing one is what they asked
     * for, so its archive takes them off it; a task archived anywhere else stays
     * readable where it is.
     */
    const tasksArchivedHere = new Set<HappyAgentTaskId>();
    /**
     * The task the addressed group belongs to, and whether this visit to it
     * has acted for the reader yet. Decided once per visit, the first time the
     * list holds the task, so a task the reader leaves while on it is not
     * joined again under them, and one archived while they are on it stays
     * archived.
     */
    let taskVisit:
        | { readonly groupId: HappyAgentGroupId; readonly visitingId?: HappyAgentTaskId }
        | undefined;
    /** The quest the reader lost while its own page was open, by its group. */
    let questLost: HappyAgentGroupId | undefined;
    // A changed document opens as the rendered change; every other file, having
    // no rendering, opens on the unified diff it falls back to.
    let fileViewMode: HappyAgentFileViewMode = "rendered";
    let fileViewWrap = false;
    /**
     * Looking for a file is not a preference, so it is neither written to the
     * view preferences nor carried to the next checkout: it is what this reader
     * is doing right now, and moving to another project ends it.
     */
    let fileSearch: HappyAgentFileSearch = FILE_SEARCH_IDLE;
    /** Which search request is still wanted; a later query retires an earlier one. */
    let fileSearchGeneration = 0;
    /**
     * Review notes on the addressed checkout. Like the search, this is what the
     * reader is doing rather than how they like things, so it is not persisted.
     * Unlike the search it is not dropped at the checkout boundary either: a
     * note is work, and work is not thrown away because the reader looked at
     * another project for a minute.
     */
    let fileComments: HappyAgentFileComments = FILE_COMMENTS_IDLE;
    /** The reference that last failed to open, while the reader has not put it away. */
    let fileOpenFailure: HappyAgentFileOpenFailure | undefined;
    /** Which reference is still being followed; a later one retires an earlier. */
    let fileReferenceGeneration = 0;
    /**
     * The notes of every checkout the reader has stepped away from with notes
     * still unsent, by checkout. A checkout's notes leave this the moment it is
     * addressed again, and it holds nothing for a checkout left with none.
     */
    const fileCommentsHeld = new Map<HappyAgentGroupId, HappyAgentFileComments>();
    let reviews: ReadonlyMap<HappyAgentGroupId, HappyAgentReview> = new Map();
    /** Retires reads belonging to a review that has since been rebuilt or closed. */
    const reviewGenerations = new Map<string, number>();
    /** The files of each open review whose reads have not answered yet. */
    const reviewReading = new Map<HappyAgentGroupId, Set<string>>();
    let commentSequence = 0;
    /** True while the chip is being written from the notes; see `commentsWrite`. */
    let commentsProjecting = false;
    /**
     * How each checkout this window has arranged is arranged, read once here.
     *
     * Per checkout rather than per workspace: how someone wants to look at a
     * project is a fact about that project's work — a repository whose diffs are
     * wide wants a wide panel, one with three changed files wants a flat list —
     * and imposing one checkout's arrangement on the next is a setting rather
     * than a memory of what they did.
     */
    let viewPreferences: HappyAgentViewPreferencesDocument = (() => {
        try {
            return (
                happyAgentViewPreferencesParse(deps.viewPreferences?.read()) ??
                HAPPY_AGENT_VIEW_PREFERENCES_EMPTY
            );
        } catch {
            // Storage the host refused is a window that remembers nothing, which
            // is the same as one nobody has arranged yet.
            return HAPPY_AGENT_VIEW_PREFERENCES_EMPTY;
        }
    })();
    /**
     * What the addressed checkout says about itself, or nothing where it has
     * never been arranged. Changes falls back to a flat list: the work in
     * progress is short and reads better than a tree of one-file folders.
     */
    const groupView = (groupId: HappyAgentGroupId | undefined): HappyAgentGroupViewPreferences =>
        groupId === undefined ? {} : (viewPreferences.groups[groupId] ?? {});
    /**
     * The group whose Files the reader switched to Changes. Files always opens
     * on every file, so this lasts only until it is next opened.
     */
    let filesChangedGroupId: HappyAgentGroupId | undefined;
    /**
     * Whose Files is open, whether or not another tab is in front of it: a
     * task's or subtask's agent, each with a folder of its own, else the group.
     */
    let filesOpenOwnerId: HappyAgentSessionId | HappyAgentGroupId | undefined;
    /** Which of the two listings that was: the computer's files, or the task's own. */
    let filesOpenSection: "files" | "context" | undefined;
    /** Reads the task's own files again while they are on screen: no event says they changed. */
    let contextTimer: ReturnType<typeof setInterval> | undefined;
    const fileScopeOf = (groupId: HappyAgentGroupId | undefined): HappyAgentFileScope =>
        groupId !== undefined && groupId === filesChangedGroupId ? "changed" : "all";
    /** The listing the addressed pane is open on: Activity's Files or Context section. */
    const filesSectionOpen = (): "files" | "context" | undefined => {
        const side = panel.get();
        const section = side.activitySection;
        return (section === "files" || section === "context") && (side.taskSide?.shown ?? side.open)
            ? section
            : undefined;
    };
    const viewPreferencesWrite = (
        groupId: HappyAgentGroupId,
        change: HappyAgentGroupViewPreferences,
    ): void => {
        viewPreferences = happyAgentViewPreferencesUpdate(viewPreferences, groupId, change);
        try {
            deps.viewPreferences?.write(viewPreferences);
        } catch {
            // A storage-denied window still keeps the arrangement on screen for
            // as long as it stays open.
        }
    };
    const changeTiers: HappyAgentChangeTiersStore = happyAgentChangeTiersStoreCreate({
        initial: viewPreferences.changeTiers,
        output(event) {
            viewPreferences = happyAgentViewPreferencesTiersUpdate(viewPreferences, event.tiers);
            try {
                deps.viewPreferences?.write(viewPreferences);
            } catch {
                // Kept on screen for as long as the window stays open.
            }
        },
    });
    let fileTreeExpanded: ReadonlySet<string> = new Set();
    let fileTreeCollapsed: ReadonlySet<string> = new Set();
    /** Counts the asks to show a region, so each one is its own event. */
    let fileRevealRequests = 0;
    /** The parts of a new bot the store holds itself; the composer is a store of its own. */
    interface BotCreateDraft {
        readonly name: string;
        readonly submitting: boolean;
        readonly error?: string;
        readonly initialSelection?: HappyAgentSelection;
    }
    /** A whole draft held off the surface: its own parts, its composer, and its pickers. */
    interface CreateDraftHeld {
        readonly draft: BotCreateDraft;
        readonly composer: ComposerStore;
        readonly sessionDraft: HappyAgentSessionDraftStore | undefined;
        readonly sessionDraftWriter: HappyAgentSessionDraftWriter | undefined;
        readonly unsubscribeSessionDraft: (() => void) | undefined;
    }
    let botCreateDraft: BotCreateDraft | undefined;
    /**
     * What the draft is making. A task is made on the bot's own machinery —
     * the same name, composer, and pickers — so one draft serves both and
     * this says which surface it is published as.
     */
    let createKind: "bot" | HappyAgentTaskCreatePurpose = "bot";
    /**
     * The task draft of the other purpose, put aside while this one is open:
     * an ordinary task and a bug report each keep their own words, name,
     * attachments and pickers. A bot being made still puts the open one down.
     */
    const createDraftsParked = new Map<HappyAgentTaskCreatePurpose, CreateDraftHeld>();
    /**
     * Task drafts already sent while the host makes their task. The window has
     * turned to the task by then; one the host refuses comes back from here.
     */
    const createDraftsSent = new Set<CreateDraftHeld>();
    let botCreateComposer: ComposerStore | undefined;
    /**
     * How the bot's conversation will be configured, materialized from the
     * model catalog once it has been read — the same draft a group with no
     * conversation carries, so the pickers under the first message are the
     * ones every composer has.
     */
    let botCreateSessionDraft: HappyAgentSessionDraftStore | undefined;
    let botCreateSessionDraftWriter: HappyAgentSessionDraftWriter | undefined;
    let unsubscribeBotCreateSessionDraft: (() => void) | undefined;
    /** The task draft composer the global skills are offered in, and its follower. */
    let createSkillsComposer: ComposerStore | undefined;
    let unsubscribeCreateSkills: (() => void) | undefined;
    /** Invalidates a catalog read still in flight once the draft it was for is put down. */
    let botCreateSessionDraftGeneration = 0;
    /** The parts composed for the snapshot, rebuilt only when one has changed. */
    let botCreate: HappyAgentBotCreateSnapshot | undefined;
    let taskCreate: HappyAgentTaskCreateSnapshot | undefined;
    let botCreateComposedFrom:
        | {
              readonly draft: BotCreateDraft;
              readonly composer: ComposerSource;
              readonly session: HappyAgentSessionDraftSnapshot | undefined;
          }
        | undefined;
    /**
     * Where adding a folder as a project stands. One value for the workspace
     * rather than one per attempt, because exactly one add is ever in flight —
     * which is the thing `pending` both reports and enforces.
     */
    let projectAdd: HappyAgentProjectAddSnapshot = PROJECT_ADD_IDLE;
    let projectClone: HappyAgentProjectCloneSnapshot | undefined;
    /** Clone requests awaiting either a durable lifecycle or a mutation refusal. */
    const pendingProjectClones = new Map<
        HappyAgentProjectId,
        { readonly generation: number; readonly repository: string }
    >();
    let projectCloneGeneration = 0;
    let workspaceFiles: HappyAgentWorkspaceFiles | undefined;
    let workspaceFilesLoading = false;
    let workspaceFilesGroupId: HappyAgentGroupId | undefined;
    let workspaceContextAgent: HappyAgentSessionId | undefined;
    /** Where the reader is in each task's Context they browsed. */
    const contextBrowses = new Map<HappyAgentSessionId, TaskContextBrowse>();
    const contextBrowseOf = (agentId: HappyAgentSessionId): TaskContextBrowse => {
        const held = contextBrowses.get(agentId);
        if (held) return held;
        const started = taskContextBrowseStart();
        contextBrowses.set(agentId, started);
        return started;
    };
    let taskContext: HappyAgentTaskContextSnapshot | undefined;
    const taskContextRecompute = (): HappyAgentTaskContextSnapshot | undefined =>
        (taskContext =
            workspaceContextAgent === undefined || workspaceFilesGroupId !== addressedGroupId
                ? undefined
                : taskContextProject(
                      taskContext,
                      workspaceContextAgent,
                      contextBrowseOf(workspaceContextAgent),
                      workspaceFiles,
                  ));
    /** The agent whose computer's files are listed, where the group has several. */
    let workspaceFilesAgent: HappyAgentSessionId | undefined;
    let workspaceFilesGeneration = 0;
    /** Most-recent intent first; a repeated hover moves its pending read back to the front. */
    let workspaceFileTreeLoadQueue: HappyAgentWorkspaceFileTreeLoadRequest[] = [];
    let workspaceFileTreeLoadsActive = 0;
    /** Directories that changed while their read was in flight; each reads again after it. */
    let workspaceFilesRefreshPending = new Set<string>();
    /**
     * Whether the open conversation has somewhere to list files from, as last
     * seen on its chat; absent on a Happy Agent, which states no compute, and
     * until the conversation's chat arrives.
     */
    let workspaceFilesCompute: "none" | "offline" | "attached" | undefined;
    let groupComposer: ComposerStore | undefined;
    /** How the addressed group's first session will be configured. */
    let groupDraft: HappyAgentSessionDraftStore | undefined;
    let groupDraftWriter: HappyAgentSessionDraftWriter | undefined;
    let unsubscribeGroupDraft: (() => void) | undefined;
    let groupDraftGeneration = 0;
    /** Follows the global skills the group's composer offers, while it is open. */
    let unsubscribeGroupSkills: (() => void) | undefined;
    /**
     * Where each conversation was last being read, by conversation id. Switching
     * sessions disposes the transcript that held the position, so it is kept
     * here — outside any component's lifetime — and handed back when that
     * conversation is opened again. The places above the bottom outlive the
     * window too: they are read back from the host's storage here, and written
     * to it as they change.
     */
    let scrollPositions: ReadonlyMap<HappyAgentSessionId, HappyAgentScrollPosition> = (() => {
        try {
            return happyAgentScrollMemoryParse(deps.scrollMemory?.read());
        } catch {
            // Storage the host refused is a window that remembers no places,
            // which is the same as one that has never been scrolled.
            return new Map();
        }
    })();
    let fileTabs: readonly HappyAgentFileTabSnapshot[] = [];
    let activeMainViewId: string | undefined;
    /** The selected view whose complete pixels are currently on screen. */
    let displayedMainViewId: string | undefined;
    /**
     * The group the main content's tool view belongs to, when it is one. A tool
     * tab is the panel's, and the panel shows one group at a time, so knowing
     * whose it is separates "this tab has ended" from "we are looking at another
     * project just now". Undefined whenever the main view is a file tab, which
     * carries its own group already.
     */
    let activeMainViewGroupId: HappyAgentGroupId | undefined;
    /** The addressed group's tab strip, in the order the reader arranged it. */
    let tabOrder: readonly string[] = [];
    /**
     * The main-content view each group was left showing over one of its
     * conversations — a file, an artifact, a page, a terminal — so going back
     * to that conversation in that group shows it again. A group left on its
     * conversation has no entry.
     */
    const mainViewByGroup = new Map<
        HappyAgentGroupId,
        { readonly viewId: string; readonly conversationId: HappyAgentSessionId | undefined }
    >();
    const fileLoadGenerations = new Map<string, number>();
    let filePresentationId = 0;
    const filePresentationIdNext = (): string =>
        `file-presentation:${String((filePresentationId += 1))}`;
    const readyDocumentCache = new Map<string, HappyAgentReadyDocumentCacheEntry>();
    let readyDocumentCacheWeight = 0;
    const fileLoadRequests = new Map<string, HappyAgentFileLoadRequest>();
    const fileLoadOwnerKeys = new Map<string, string>();
    const fileLoadOwnerRequests = new Map<string, HappyAgentFileLoadRequest>();
    const fileTabLoadedIdentities = new Map<string, HappyAgentDocumentCacheIdentity>();
    const fileTabRevalidations = new Map<string, { readonly revision: string }>();
    /** Most-recent file intent first; completed documents remain in the bounded LRU. */
    let filePreprocessQueue: HappyAgentFilePreprocessRequest[] = [];
    let filePreprocessLoadsActive = 0;
    let filePreprocessGeneration = 0;

    const readyDocumentCacheRead = (
        baseKey: string,
        allowPreviousRevision = false,
    ): HappyAgentReadyDocumentCacheEntry | undefined => {
        const addressKey = happyAgentReadyDocumentCacheAddressKey(baseKey);
        let exact: [string, HappyAgentReadyDocumentCacheEntry] | undefined;
        let previous: [string, HappyAgentReadyDocumentCacheEntry] | undefined;
        for (const [key, entry] of readyDocumentCache) {
            if (entry.baseKey === baseKey) exact = [key, entry];
            else if (allowPreviousRevision && entry.addressKey === addressKey)
                previous = [key, entry];
        }
        const found = exact ?? previous;
        if (found === undefined) return undefined;
        const [foundKey, entry] = found;
        readyDocumentCache.delete(foundKey);
        readyDocumentCache.set(foundKey, entry);
        return entry;
    };

    const readyDocumentCacheWrite = (
        baseKey: string,
        document: HappyAgentFileDocument,
        expectedHash?: string,
    ): HappyAgentDocumentCacheIdentity | undefined => {
        const cachedDocument = happyAgentFileDocumentCanonical(document);
        if ("oldContent" in cachedDocument && cachedDocument.oldHash === undefined)
            return undefined;
        const identity = happyAgentReadyDocumentCacheKey(baseKey, cachedDocument);
        const addressKey = happyAgentReadyDocumentCacheAddressKey(baseKey);
        if (expectedHash !== undefined && identity.identity.hash !== expectedHash) return undefined;
        const weight = happyAgentReadyDocumentWeight(cachedDocument);
        // A single giant document must remain owned by its open surface, never
        // by this auxiliary cache. The LRU byte budget below bounds aggregate
        // retained text; this guard also avoids briefly inserting an entry that
        // can only be evicted immediately.
        if (weight > HAPPY_AGENT_READY_DOCUMENT_CACHE_MAX_WEIGHT) return undefined;
        for (const [key, entry] of readyDocumentCache) {
            if (entry.addressKey !== addressKey) continue;
            readyDocumentCache.delete(key);
            readyDocumentCacheWeight -= entry.weight;
        }
        readyDocumentCache.set(identity.key, {
            addressKey,
            baseKey,
            identity: identity.identity,
            document: cachedDocument,
            weight,
        });
        readyDocumentCacheWeight += weight;
        while (
            readyDocumentCache.size > HAPPY_AGENT_READY_DOCUMENT_CACHE_MAX_ENTRIES ||
            readyDocumentCacheWeight > HAPPY_AGENT_READY_DOCUMENT_CACHE_MAX_WEIGHT
        ) {
            const oldest = readyDocumentCache.entries().next().value as
                | [string, HappyAgentReadyDocumentCacheEntry]
                | undefined;
            if (oldest === undefined) break;
            readyDocumentCache.delete(oldest[0]);
            readyDocumentCacheWeight -= oldest[1].weight;
        }
        return identity.identity;
    };

    const fileLoadRequestRelease = (
        owner: string,
        expectedRequest?: HappyAgentFileLoadRequest,
    ): void => {
        const key = fileLoadOwnerKeys.get(owner);
        if (key === undefined) return;
        const request = fileLoadOwnerRequests.get(owner) ?? fileLoadRequests.get(key);
        if (expectedRequest !== undefined && request !== expectedRequest) return;
        fileLoadOwnerKeys.delete(owner);
        fileLoadOwnerRequests.delete(owner);
        if (request === undefined) return;
        if (fileLoadRequests.get(key) !== request) return;
        request.consumers.delete(owner);
        if (request.consumers.size > 0) return;
        request.controller.abort();
        fileLoadRequests.delete(key);
    };

    const fileLoadRequestOwns = (owner: string, request: HappyAgentFileLoadRequest): boolean =>
        fileLoadOwnerRequests.get(owner) === request;

    /** Retires cached and pending reads covered by one filesystem hint. */
    const fileAddressesInvalidate = (
        groupId: HappyAgentGroupId,
        paths: readonly string[] | null,
    ): void => {
        const changedPaths = paths === null ? undefined : new Set(paths);
        const affected = (baseKey: string): boolean => {
            const [candidateGroupId, path] = baseKey.split("\u0000");
            return (
                candidateGroupId === groupId &&
                path !== undefined &&
                (changedPaths === undefined || changedPaths.has(path))
            );
        };
        for (const [key, entry] of readyDocumentCache) {
            if (!affected(entry.baseKey)) continue;
            readyDocumentCache.delete(key);
            readyDocumentCacheWeight -= entry.weight;
        }
        for (const [key, request] of fileLoadRequests) {
            if (!affected(key)) continue;
            fileLoadRequests.delete(key);
            request.controller.abort();
            for (const owner of request.consumers) {
                if (fileLoadOwnerRequests.get(owner) !== request) continue;
                fileLoadOwnerKeys.delete(owner);
                fileLoadOwnerRequests.delete(owner);
            }
        }
        filePreprocessQueue = filePreprocessQueue.filter(
            (request) =>
                request.groupId !== groupId ||
                (changedPaths !== undefined && !changedPaths.has(request.path)),
        );
    };

    const fileLoadRequestAcquire = (
        owner: string,
        key: string,
        read: (signal: AbortSignal) => Promise<HappyAgentFileDocument>,
    ): HappyAgentFileLoadRequest => {
        fileLoadRequestRelease(owner);
        let request = fileLoadRequests.get(key);
        if (request === undefined) {
            const controller = new AbortController();
            const promise = read(controller.signal);
            request = {
                controller,
                consumers: new Set(),
                promise,
            };
            fileLoadRequests.set(key, request);
            const settle = (): void => {
                if (fileLoadRequests.get(key) === request) fileLoadRequests.delete(key);
            };
            void promise.then(settle, settle);
        }
        request.consumers.add(owner);
        fileLoadOwnerKeys.set(owner, key);
        fileLoadOwnerRequests.set(owner, request);
        return request;
    };
    /** The group the URL currently names, so tab memory knows what it describes. */
    let addressedGroupId: HappyAgentGroupId | undefined;
    /**
     * The published address. It is kept beside `addressedGroupId` rather than
     * derived from it because the two answer different questions: that one is
     * how long a group's tabs, files, and panel scope are held, and this one is
     * only where navigation last pointed. Closing a conversation to sit on the
     * Happy Agent's own root leaves the former alone and empties this.
     */
    let address: HappyAgentWorkspaceAddress = ADDRESS_NOWHERE;
    /**
     * The bot subtasks the list last held, so one that leaves the host's tree
     * can be told apart from one that was never there.
     */
    let subtasksListed: ReturnType<typeof subtaskIndex> | undefined;
    /**
     * The address as the outside is allowed to act on it. Navigation is kept
     * privately across a remount, because the URL still names the same place
     * and `start` re-acquires it; but while no surface is running there is
     * nowhere to act, and a stale handler asking must be told so.
     */
    const addressPublic = (): HappyAgentWorkspaceAddress =>
        active && !disposed ? address : ADDRESS_NOWHERE;
    /** Groups whose remembered file tabs have already been reopened in this run. */
    const restoredGroupIds = new Set<HappyAgentGroupId>();
    /** True while reopening remembered tabs, so the reopening is not itself remembered. */
    let restoring = false;
    let groupResume: ReadonlyMap<HappyAgentGroupId, HappyAgentSessionId> = new Map();
    // What `groupResume` was last resolved against. A transcript frame does not
    // change where a group resumes, and resolving every group's history on every
    // one of them would spend the whole list's projection to learn nothing.
    let groupResumeList: HappyAgentSessionListSnapshot | undefined;
    let groupResumeRevision = -1;
    let memoryRevision = 0;
    /**
     * The files remembered for a group not restored yet and not opened since,
     * kept in its memory until `groupRestore` has reopened them.
     */
    const groupFilesUnrestored = new Map<HappyAgentGroupId, readonly HappyAgentFileTabMemory[]>();
    const snapshotStore = createStore<HappyAgentWorkspaceSnapshot>()(() => ({
        address: addressPublic(),
        list: list.get(),
        conversation,
        conversationDelegated: false,
        groupAccess: happyAgentGroupAccessRefused(happyAgentGroupUnlistedRefusal()),
        fileTabs,
        recentTabs: client.memory.recentTabsRead(),
        tabOrder,
        groupResume,
        openInTargets,
        fileViewMode,
        fileViewWrap,
        fileScope: "all",
        fileLayout: HAPPY_AGENT_FILE_LAYOUT_DEFAULT,
        fileSearch: FILE_SEARCH_IDLE,
        fileComments: FILE_COMMENTS_IDLE,
        reviews: new Map(),
        fileTreeExpanded,
        fileTreeCollapsed,
        workspaceFilesLoading,
        projectAdd,
        ...(projectClone ? { projectClone } : {}),
        ...(client.taskDraftsSupported() ? { taskDraftsSupported: true as const } : {}),
        ...(client.privateTasksSupported() ? { privateTasksSupported: true as const } : {}),
    }));

    const notify = (): void => {
        for (const listener of listeners) listener();
    };
    /**
     * True while the snapshot is being replaced without an announcement.
     * Stopping rebuilds the published snapshot for a surface that is no longer
     * watching, and disposal can run while subscribers still exist; neither has
     * ever notified, so the store's own subscription is gated rather than the
     * behavior changed.
     */
    let snapshotSilent = false;
    const unsubscribeSnapshot = snapshotStore.subscribe(() => {
        if (!snapshotSilent) notify();
    });

    /**
     * Depth of a change made of several steps. Moving a file across the window
     * is one act built from two — opened on the far side, closed on this one —
     * and a subscriber that saw the middle of it would see the file in both
     * places at once, or in neither. So the steps are taken with the store
     * silent and one snapshot is published when they are all done.
     */
    let composing = 0;
    const compose = (act: () => void): void => {
        composing += 1;
        try {
            act();
        } finally {
            composing -= 1;
        }
        recompute();
    };

    /** The bot the server names as its Chief of Staff, while it lists one. */
    const chiefOfStaffBot = (): HappyAgentBot | undefined => {
        const { bots, chiefOfStaff } = list.get();
        return chiefOfStaff === null
            ? undefined
            : bots.find((bot) => bot.id === chiefOfStaff.botId);
    };

    const errorAssistanceProject = (
        chat: HappyAgentChatSnapshot,
    ): readonly ConversationErrorAssistanceEntry[] => {
        const chief = chiefOfStaffBot();
        const attempts = errorAssistanceAttempts.get(chat.sessionId);
        const offer = happyAgentErrorAssistanceOffer({
            sessionId: chat.sessionId,
            live: chat.connection === "live",
            ...(chief
                ? {
                      chief: {
                          sessionId: chief.conversation.id,
                          refusal: list.groupConversationRefusal(chief.workspaceId),
                      },
                  }
                : {}),
        });
        const projected: ConversationErrorAssistanceEntry[] = [];
        for (const entry of offer.kind === "none" ? [] : chat.entries) {
            if (entry.kind !== "notice" || entry.variant !== "notice" || entry.level !== "error")
                continue;
            if (entry.error !== undefined && !entry.error.recovery.actions.includes("ask_chief"))
                continue;
            const attempt = attempts?.get(entry.id);
            const assistance: ConversationErrorAssistance =
                attempt?.status === "pending"
                    ? attempt
                    : offer.kind === "refused"
                      ? { status: "unavailable", reason: offer.reason }
                      : (attempt ?? { status: "ready" });
            projected.push({
                entryId: entry.id,
                assistance: chief
                    ? { ...assistance, chiefName: list.get().chiefOfStaff?.name ?? chief.name }
                    : assistance,
            });
        }
        const previous =
            conversation.type === "ready"
                ? conversation.value.errorAssistance
                : NO_ERROR_ASSISTANCE;
        return projected.length === previous.length &&
            projected.every((entry, index) => {
                const old = previous[index]!;
                return (
                    entry.entryId === old.entryId &&
                    entry.assistance.status === old.assistance.status &&
                    (!("reason" in entry.assistance) ||
                        ("reason" in old.assistance &&
                            entry.assistance.reason === old.assistance.reason))
                );
            })
            ? previous
            : projected;
    };

    const conversationProject = (
        chat: HappyAgentChatSnapshot,
        draft: ComposerSource,
        /** Stands in only until this session states its own; see `recompute`. */
        pendingMenus: HappyAgentMenusSnapshot | undefined,
    ): HappyAgentConversationSnapshot => {
        return {
            conversationId: chat.sessionId,
            ready: chat.ready,
            session: chat.session,
            ...(chat.title ? { title: chat.title } : {}),
            ...(chat.cwd ? { subtitle: chat.cwd } : {}),
            entries: chat.entries,
            ...(chat.sendHeld ? { sendHeld: true as const } : {}),
            arrivals: chat.arrivals,
            ...(chat.delivery ? { delivery: chat.delivery } : {}),
            fileEdits: chat.fileEdits,
            errorAssistance: errorAssistanceProject(chat),
            composer: draft,
            running: chat.runStatus === "running",
            ...(chat.steeringSendId === undefined ? {} : { steeringSendId: chat.steeringSendId }),
            subagentsRunning: chat.subagentsRunning,
            workingPhase: chat.workingPhase,
            ...(chat.workingLabel !== undefined ? { workingLabel: chat.workingLabel } : {}),
            ...(chat.workingWait !== undefined ? { workingWait: chat.workingWait } : {}),
            ...(chat.retrying !== undefined ? { retrying: chat.retrying } : {}),
            ...(chat.runStartedAt !== undefined ? { runStartedAt: chat.runStartedAt } : {}),
            ...(chat.turnElapsedMs !== undefined ? { turnElapsedMs: chat.turnElapsedMs } : {}),
            transcriptComplete: chat.transcriptComplete,
            loadingMore: chat.loadingMore,
            ...(chat.loadMoreError ? { loadMoreError: chat.loadMoreError } : {}),
            queuedMessages: chat.queuedMessages,
            requestSubmissions: chat.requestSubmissions,
            requestSelections: chat.requestSelections,
            tasks: chat.tasks,
            ...(chat.goal ? { goal: chat.goal } : {}),
            subagents: chat.subagents,
            backgroundProcesses: chat.backgroundProcesses,
            detachedBackgroundProcessIds: chat.detachedBackgroundProcessIds,
            showReasoning: chat.showReasoning,
            ...(chat.agentAuthor === undefined ? {} : { agentAuthor: chat.agentAuthor }),
            transcriptDisplay: chat.transcriptDisplay,
            automatonLog: chat.automatonLog,
            expandedTurnIds: chat.expandedTurnIds,
            expandedMessageIds: chat.expandedMessageIds,
            ...(chat.usage ? { usage: chat.usage } : {}),
            usageLoading: chat.usageLoading,
            ...(chat.usageError !== undefined ? { usageError: chat.usageError } : {}),
            ...(chat.contextGauge ? { contextGauge: chat.contextGauge } : {}),
            ...(chat.compute ? { compute: chat.compute } : {}),
            ...(chat.repository ? { repository: chat.repository } : {}),
            activityPanelOpen: chat.activityPanelOpen,
            ...(chat.openImage ? { openImage: chat.openImage } : {}),
            ...(chat.menus ? { menus: chat.menus } : pendingMenus ? { menus: pendingMenus } : {}),
            modelLocked: chat.modelLocked,
            failureSwitchSupported: chat.failureSwitchSupported,
            ...(scrollPositions.has(chat.sessionId)
                ? { scrollPosition: scrollPositions.get(chat.sessionId)! }
                : {}),
            ...(client.messageWindowSupported() ? { messageLinks: true as const } : {}),
            ...(client.agentMessageForwardsSupported() ? { messageForwards: true as const } : {}),
            ...(client.agentRepliesSupported() ? { messageReplies: true as const } : {}),
            ...(client.reactionsSupported() ? { reactions: true as const } : {}),
            ...(revealMissing === chat.sessionId ? { messageUnavailable: true as const } : {}),
            ...(agentNoAccessIn === chat.sessionId ? { agentNoAccess: true as const } : {}),
            ...(chat.reactionFailure ? { reactionFailure: chat.reactionFailure } : {}),
            ...(chat.stickerFailure ? { stickerFailure: chat.stickerFailure } : {}),
            ...(revealShown?.conversationId === chat.sessionId
                ? {
                      revealKey: revealShown.nonce,
                      ...(revealShown.entryKey === undefined
                          ? {}
                          : { revealEntryKey: revealShown.entryKey }),
                  }
                : {}),
        };
    };

    /**
     * Whether this server keeps the reader's place and mentions in agent
     * conversations: `undefined` until the reads listing has said, so nothing
     * is read in either way before then.
     */
    const conversationReadsKept = (): boolean | undefined => {
        const availability = client.conversationReads()?.get().availability ?? "unsupported";
        return availability === "unknown" ? undefined : availability === "available";
    };

    /**
     * Reports a conversation read. Where the server keeps the reader's place,
     * the read goes only as far as the newest message the reader has had on
     * screen, so a mention above it stays unread; and not at all while the
     * reader is being taken to a message, until it is laid out. A mention not
     * yet read is reported as soon as the reader has seen past it, whether or
     * not the conversation counts as unread.
     */
    const conversationRead = (
        conversationId: HappyAgentSessionId,
        knownUnread?: boolean,
        beat?: boolean,
    ): void => {
        if (revealPending?.conversationId === conversationId) return;
        if (revealSighting?.conversationId === conversationId) return;
        const kept = conversationReadsKept();
        if (kept === undefined) return;
        if (!kept) {
            list.sessionRead(conversationId, knownUnread);
            return;
        }
        const through = readThrough.get(conversationId);
        if (through === undefined) return;
        const read = client.conversationReads()?.get().reads.get(conversationId);
        // Whatever is unread, a read goes whenever the newest message on screen
        // moves on, no more often than reads are spaced, and once a minute while
        // the reader stays (`beat`): it is how the others see how far the reader
        // read, and that they were here. One held back by the spacing goes from
        // the timer `conversationReadSchedule` set when the message moved on.
        const now = Date.now();
        const seen =
            beat === true ||
            (through.seenSent !== through.seen && now - through.sentAt >= READ_THROUGH_SPACING_MS);
        // A read through a message already sent is waited on, not sent again.
        const mentioned =
            read !== undefined &&
            read.mentions > 0 &&
            read.readMessageId !== through.seen &&
            through.sent !== through.seen;
        if (mentioned) through.sent = through.seen;
        if (seen || mentioned || knownUnread === true) {
            through.seenSentAt = now;
            through.seenSent = through.seen;
            through.sentAt = now;
            conversationReadBeat(conversationId);
        }
        list.sessionRead(conversationId, knownUnread === true || mentioned || seen, through.seen);
    };

    /** At most one read every two seconds for a reader scrolling through (5). */
    const READ_THROUGH_SPACING_MS = 2_000;
    /** The server writes when a reader was last here at most once a minute (5). */
    const SEEN_SPACING_MS = 60_000;
    /** Says again, a minute after the last read, that the reader is still here. */
    const conversationReadBeat = (conversationId: HappyAgentSessionId): void => {
        const through = readThrough.get(conversationId);
        if (through === undefined) return;
        clearTimeout(through.beat);
        const wait = Math.max(0, (through.seenSentAt ?? 0) + SEEN_SPACING_MS - Date.now());
        through.beat = setTimeout(() => {
            through.beat = undefined;
            // Left, or no longer on screen: the next sight of it starts again.
            if (
                disposed ||
                openId !== conversationId ||
                readThrough.get(conversationId) !== through
            )
                return;
            if (through.live?.() !== true) return;
            conversationRead(conversationId, undefined, true);
        }, wait);
    };
    const conversationReadSchedule = (conversationId: HappyAgentSessionId): void => {
        const through = readThrough.get(conversationId);
        if (through === undefined || through.timer !== undefined) return;
        const wait = through.sentAt + READ_THROUGH_SPACING_MS - Date.now();
        if (wait <= 0) {
            conversationRead(conversationId);
            return;
        }
        through.timer = setTimeout(() => {
            through.timer = undefined;
            if (disposed || openId !== conversationId) return;
            conversationRead(conversationId);
        }, wait);
    };

    /** The newest message among these entries that the server has committed, if any. */
    const committedNewestOf = (
        entries: readonly ConversationEntry[],
        shown: ReadonlySet<string>,
    ): string | undefined => {
        for (let index = entries.length - 1; index >= 0; index -= 1) {
            const entry = entries[index]!;
            if (entry.kind !== "message" || !shown.has(entryKey(entry))) continue;
            if (entry.source !== "server" || entry.pendingSend === true) continue;
            if (entry.delivery !== "sent" || entry.message.generationStatus === "streaming")
                continue;
            return entry.messageId ?? entry.message.id;
        }
        return undefined;
    };

    /** The transcript row that shows a message, its first when it takes several. */
    const messageEntryKeyOf = (
        entries: readonly ConversationEntry[],
        messageId: string,
    ): string | undefined => {
        const entry =
            entries.find(
                (candidate) =>
                    candidate.kind === "message" &&
                    (candidate.messageId ?? candidate.message.id) === messageId,
            ) ??
            // One of no words is there as what it showed.
            entries.find(
                (candidate) =>
                    candidate.kind === "agentActivity" && candidate.messageId === messageId,
            );
        return entry === undefined ? undefined : entryKey(entry);
    };

    /** Waits until the open chat's snapshot satisfies `found`, while it stays open. */
    const chatAwait = <T>(
        store: HappyAgentChatStore,
        found: (chat: HappyAgentChatSnapshot) => T | undefined,
        stillWanted: () => boolean,
    ): Promise<T | undefined> =>
        new Promise((resolve) => {
            const now = found(store.get());
            if (now !== undefined || !stillWanted()) {
                resolve(now);
                return;
            }
            const timer = setTimeout(() => finish(undefined), 15_000);
            const unsubscribe = store.subscribe(() => {
                if (!stillWanted()) finish(undefined);
                else {
                    const value = found(store.get());
                    if (value !== undefined) finish(value);
                }
            });
            function finish(value: T | undefined): void {
                clearTimeout(timer);
                unsubscribe();
                resolve(value);
            }
        });

    /** The sessions a group holds right now, in list order, or none while it is not ready. */
    const groupConversationIdList = (groupId: HappyAgentGroupId): readonly string[] => {
        const projects = list.get().projects;
        if (projects.type !== "ready") return [];
        for (const project of projects.value) {
            if (project.id === groupId) return project.conversations.map((summary) => summary.id);
            const worktree = project.worktrees.find((candidate) => candidate.id === groupId);
            if (worktree) return worktree.conversations.map((summary) => summary.id);
        }
        return [];
    };

    /** The sessions a group holds right now, or none while the list is not ready. */
    const groupConversationIds = (groupId: HappyAgentGroupId): ReadonlySet<string> =>
        new Set(groupConversationIdList(groupId));

    /**
     * One group's tab strip in the order it is shown. Tabs the reader has
     * dragged carry a fractional order key and sort by it; everything else
     * follows in the order it arrived, which is what puts a newly opened tab
     * last without anything having to be written down for it.
     *
     * The keys are this client's own. The daemon orders sessions, but the strip
     * holds sessions and files together and will hold more than that, so an
     * order it can only see part of could never be the one on screen.
     */
    const groupTabOrderCompute = (groupId: HappyAgentGroupId | undefined): readonly string[] => {
        if (groupId === undefined) return [];
        const arrival = [
            ...groupConversationIdList(groupId),
            // The whole change, where it is open. It belongs to the checkout the
            // same way a file of it does, so it is arranged in the same strip.
            ...(reviews.has(groupId) ? [reviewIdOf(groupId)] : []),
            ...fileTabs
                .filter((tab) => tab.groupId === groupId && tab.placement === "main")
                .map((tab) => tab.id),
            // A terminal or a page the reader moved out of the panel is in this
            // strip too, and is arranged in it like everything else. The panel
            // lists only the addressed group's tabs, so it can answer for that
            // group and no other.
            ...(groupId === addressedGroupId
                ? panel
                      .get()
                      .tabs.filter((tab) => tab.placement === "main")
                      .map((tab) => tab.id)
                : []),
        ];
        const order = client.memory.groupRead(groupId)?.order;
        if (!order) return arrival;
        const keyed = arrival.filter((id) => order[id] !== undefined);
        keyed.sort((left, right) => {
            const leftKey = order[left]!;
            const rightKey = order[right]!;
            if (leftKey !== rightKey) return leftKey < rightKey ? -1 : 1;
            return left < right ? -1 : 1;
        });
        return [...keyed, ...arrival.filter((id) => order[id] === undefined)];
    };

    /**
     * Resolves each group's remembered tabs against the sessions it still has,
     * answering with the session focusing that group should open. A file tab
     * resolves to the session it was read in, which is the session its content
     * belongs to; opening that group reopens the file over it.
     */
    const groupResumeCompute = (): ReadonlyMap<HappyAgentGroupId, HappyAgentSessionId> => {
        const listSnapshot = list.get();
        if (groupResumeList === listSnapshot && groupResumeRevision === memoryRevision)
            return groupResume;
        groupResumeList = listSnapshot;
        groupResumeRevision = memoryRevision;
        const projects = listSnapshot.projects;
        const next = new Map<HappyAgentGroupId, HappyAgentSessionId>();
        const resolve = (
            groupId: HappyAgentGroupId,
            conversationIds: ReadonlySet<string>,
        ): void => {
            const memory = client.memory.groupRead(groupId);
            if (!memory) return;
            // Only sessions answer this question. A file tab is reopened by
            // `groupRestore` and shown over whatever conversation the group
            // resumes on, so it is passed over here rather than standing in for
            // a session it no longer belongs to.
            for (const tabId of memory.history)
                if (conversationIds.has(tabId)) {
                    next.set(groupId, tabId as HappyAgentSessionId);
                    return;
                }
        };
        if (projects.type === "ready") {
            for (const project of projects.value) {
                resolve(project.id, new Set(project.conversations.map((summary) => summary.id)));
                for (const worktree of project.worktrees)
                    resolve(
                        worktree.id,
                        new Set(worktree.conversations.map((summary) => summary.id)),
                    );
            }
        }
        if (
            next.size === groupResume.size &&
            [...next].every(([groupId, sessionId]) => groupResume.get(groupId) === sessionId)
        )
            return groupResume;
        return next;
    };

    // Only an open Preview tab follows changes to a call. A hidden, previously
    // inspected command must not fetch its output again on an update or reconnect.
    const previewRead = (): void => {
        const side = panel.get();
        if (
            !active ||
            !openId ||
            !side.open ||
            (side.taskSide && (!side.taskSide.shown || side.taskSide.front !== "local")) ||
            side.activeViewId !== "preview" ||
            !side.previewEntryId ||
            side.previewMediaIndex !== undefined ||
            conversation.type !== "ready" ||
            conversation.value.conversationId !== openId
        )
            return;
        const entry = conversation.value.entries.find(
            (item) => item.kind === "agentActivity" && item.id === side.previewEntryId,
        );
        if (entry?.kind !== "agentActivity" || entry.activity.kind !== "tool") return;
        const { details, toolCallId } = entry.activity.tool;
        if (details && !details.preview && details.error === undefined)
            client.toolDetailsRead?.(openId, details.messageId, toolCallId);
    };

    // Rebuilds the combined snapshot only when a component snapshot actually
    // changed, so `get()` stays referentially stable across no-op ticks.
    const recompute = (): void => {
        if (composing > 0) return;
        snapshotCompute();
        filesOpenFollow();
    };

    /**
     * Files opening, or coming back in another group, shows every file and is
     * what reads the checkout's listing: a reader who never opens it costs
     * nothing. Context is the same for the task's own files, which are read
     * again every few seconds while they are open.
     */
    const filesOpenFollow = (): void => {
        if (disposed || !active) return;
        const section = filesSectionOpen();
        const groupId = section === undefined ? undefined : addressedGroupId;
        const chatId = address.conversationId;
        const ownerId =
            groupId !== undefined &&
            chatId !== undefined &&
            layoutOwnerFind(chatId, groupId) !== undefined
                ? chatId
                : groupId;
        if (ownerId === filesOpenOwnerId && section === filesOpenSection) return;
        filesOpenOwnerId = ownerId;
        filesOpenSection = section;
        contextPollStop();
        if (groupId === undefined) return;
        filesChangedGroupId = undefined;
        if (section === "context") {
            workspaceContextEnsure(groupId);
            contextPollStart();
        } else workspaceFilesEnsure(groupId);
        recompute();
    };

    const contextPollStart = (): void => {
        contextTimer ??= setInterval(workspaceContextRefresh, CONTEXT_REFRESH_MS);
    };

    const contextPollStop = (): void => {
        clearInterval(contextTimer);
        contextTimer = undefined;
    };

    /** The thread last seen on screen, so one whose tab was closed there is not opened again by staying. */
    let teamProjectThreadSeen: string | undefined;
    /**
     * Opens a tab for the thread on screen, wherever it was opened from: a list,
     * a link, a step back. It is asked of the address rather than of each way
     * in, and waits for the project itself, which a restart reads later.
     */
    const teamProjectThreadTabsFollow = (project: HappyAgentTask | undefined): void => {
        const shown = project === undefined ? undefined : openId;
        if (shown === teamProjectThreadSeen) return;
        teamProjectThreadSeen = shown;
        if (project === undefined || openId === undefined) return;
        if (happyAgentTeamProjectAgents(project).some((entry) => entry.conversation.id === openId))
            return;
        const open = client.memory.groupRead(project.workspaceId)?.threadTabs ?? [];
        if (open.includes(openId)) return;
        client.memory.groupThreadTabsWrite(project.workspaceId, [
            ...teamProjectThreadTabsListed(project, open),
            openId,
        ]);
    };
    /** Those of the open tabs the project still has, every app among them. */
    const teamProjectThreadTabsListed = (
        project: HappyAgentTask,
        open: readonly HappyAgentTeamProjectTab[],
    ): readonly HappyAgentTeamProjectTab[] => {
        const held = new Set<string>(
            happyAgentTeamProjectConversations(project).map((conversation) => conversation.id),
        );
        return open.filter((tab) => typeof tab !== "string" || held.has(tab));
    };
    /** The app on screen, and the place it was opened over: it stands only while the reader is there. */
    let teamProjectAppShown:
        | {
              readonly app: HappyAgentProjectOverviewApp;
              readonly groupId: HappyAgentGroupId;
              readonly conversationId: HappyAgentSessionId | undefined;
          }
        | undefined;
    const teamProjectAppOn = (
        project: HappyAgentTask | undefined,
    ): HappyAgentProjectOverviewApp | undefined => {
        if (
            teamProjectAppShown?.groupId !== project?.workspaceId ||
            teamProjectAppShown?.conversationId !== openId
        )
            teamProjectAppShown = undefined;
        return teamProjectAppShown?.app;
    };

    const snapshotCompute = (): void => {
        retainedTabsFollow();
        const listSnapshot = list.get();
        groupResume = groupResumeCompute();
        const nextTabOrder = groupTabOrderCompute(addressedGroupId);
        // The strip keeps its identity across ticks that did not move anything,
        // so a transcript frame does not re-render every tab in it.
        if (
            nextTabOrder.length !== tabOrder.length ||
            nextTabOrder.some((id, index) => tabOrder[index] !== id)
        )
            tabOrder = nextTabOrder;
        const chat = chatStore?.get();
        const draft = composer && composerSourceOf(composer);
        const conversationDelegated = openId !== undefined && list.sessionDelegated(openId);
        // A failed acquisition stays failed until something retries it; the
        // composer must not paint over the error the reader has to act on.
        if (draft && openId && conversation.type !== "error") {
            const models = client.models.get();
            /* Until a session states its own selection, the machine's default
               stands in for it — which is honest for a conversation this reader
               writes into, because it is what a message sent right now would
               use, and false for a delegated one. That chat's model, reasoning,
               access mode, and speed belong to the runner that started it, so it
               shows nothing rather than another session's model until its own
               arrives. So does any chat not read yet: a message sent before the
               read waits for it and goes out with the session's own selection,
               which may well not be the default. */
            const pendingMenus =
                conversationDelegated || models.type !== "ready" || !chat?.ready
                    ? undefined
                    : models.menus;
            if (chat?.ready || reopened?.conversationId !== openId) reopened = undefined;
            const next: HappyAgentConversationSnapshot = reopened
                ? { ...reopened, composer: draft, standIn: true }
                : chat
                  ? conversationProject(chat, draft, pendingMenus)
                  : conversationAcquiring(openId, draft, conversationSummaryFind(openId));
            if (conversation.type !== "ready" || !conversationEqual(conversation.value, next)) {
                conversation = { type: "ready", value: next };
                previewRead();
            }
        }
        const groupComposerDraft = groupComposer && composerSourceOf(groupComposer);
        const groupSessionDraft = groupDraft?.get();
        botCreateCompose();
        const nextAddress = addressPublic();
        const recentTabs = client.memory.recentTabsRead();
        // How this checkout is arranged travels with the address: moving to
        // another project shows that project the way it was left, rather than
        // carrying the last one's panel width and listing across to it.
        const nextView = groupView(nextAddress.groupId);
        const nextFileScope = fileScopeOf(nextAddress.groupId);
        // The daemon's all-files contract is a lazy directory tree. Flattening
        // it would require recursively opening every directory before the first
        // row could be truthful, which turns one panel open into a request storm.
        const nextFileLayout =
            nextFileScope === "all"
                ? "tree"
                : (nextView.fileLayout ?? HAPPY_AGENT_FILE_LAYOUT_DEFAULT);
        const nextPanelSize = nextView.panelSize;
        // Recomputed here rather than remembered: it is derived from the same
        // list snapshot this projection is built from, so it cannot lag behind
        // the rows it describes. The panel is told too, since a shell is started
        // from there and the checkout may have gone away while it was open.
        const groupAccess = happyAgentGroupAccessOf(
            openGroupWorkRefusal(),
            openGroupConversationRefusal(),
            openGroupReadRefusal(),
        );
        const archiveStatus = openGroupArchiveStatus();
        const visitedId = taskVisit?.visitingId;
        const taskVisiting =
            visitedId === undefined || listSnapshot.tasks.some((task) => task.id === visitedId)
                ? undefined
                : (listSnapshot.taskDirectory.find((task) => task.id === visitedId) ??
                  listSnapshot.tasksArchived.find((task) => task.id === visitedId));
        const terminalRefusal = client.happyCloud
            ? happyCloudNoTerminals()
            : groupAccess.writeRefusal;
        const layoutOwner = layoutOwnerPreserve(
            snapshotStore.getState().layoutOwner,
            addressedGroupId === undefined
                ? undefined
                : layoutOwnerAddressed(openId, addressedGroupId),
        );
        panelScopeApply(openId, terminalRefusal, layoutOwner);
        const taskContent = taskContentOpenOf(layoutOwner);
        const teamProject =
            addressedGroupId === undefined ? undefined : teamProjectFind(addressedGroupId);
        teamProjectThreadTabsFollow(teamProject);
        const teamProjectApp = teamProjectAppOn(teamProject);
        const teamProjectThreadTabs =
            teamProject &&
            (client.memory.groupRead(teamProject.workspaceId)?.threadTabs ?? THREAD_TABS_NONE);
        const questGone = questLost !== undefined && questLost === addressedGroupId;
        // The panel's file is not a second thing to keep in step: it is the one
        // member of the strip placed there, found rather than mirrored.
        const panelFile = fileTabs.find((tab) => tab.placement === "panel");
        // The connection records health before it publishes anything that
        // follows from it, so every rebuild after a reconnect reads it fresh.
        const nextTaskContext = taskContextRecompute();
        const taskDraftsSupported = client.taskDraftsSupported() === true;
        const privateTasksSupported = client.privateTasksSupported() === true;
        // Returning the previous snapshot keeps its identity and announces
        // nothing; a changed one replaces it wholesale and the store's own
        // subscription is what notifies.
        snapshotStore.setState(
            (snapshot) =>
                snapshot.address === nextAddress &&
                snapshot.groupAccess.writeRefusal === groupAccess.writeRefusal &&
                snapshot.groupAccess.conversationRefusal === groupAccess.conversationRefusal &&
                snapshot.groupAccess.readRefusal === groupAccess.readRefusal &&
                snapshot.archiveStatus === archiveStatus &&
                snapshot.taskVisiting === taskVisiting &&
                (snapshot.questLost === true) === questGone &&
                snapshot.list === listSnapshot &&
                snapshot.conversationDelegated === conversationDelegated &&
                snapshot.layoutOwner === layoutOwner &&
                snapshot.taskContent?.kind === taskContent?.kind &&
                snapshot.taskContent?.agentId === taskContent?.agentId &&
                snapshot.conversation === conversation &&
                snapshot.groupComposer === groupComposerDraft &&
                snapshot.groupSessionDraft === groupSessionDraft &&
                snapshot.fileTabs === fileTabs &&
                snapshot.recentTabs === recentTabs &&
                snapshot.tabOrder === tabOrder &&
                snapshot.activeMainViewId === activeMainViewId &&
                snapshot.displayedMainViewId === displayedMainViewId &&
                snapshot.panelFile === panelFile &&
                snapshot.groupResume === groupResume &&
                snapshot.openInTargets === openInTargets &&
                snapshot.openInRecent === openInRecent &&
                snapshot.rename === rename &&
                snapshot.projectArchive === projectArchive &&
                snapshot.groupArchive === groupArchive &&
                snapshot.conversationArchiveConfirm === conversationArchiveConfirm &&
                snapshot.teamProject === teamProject &&
                snapshot.teamProjectThreadTabs === teamProjectThreadTabs &&
                snapshot.teamProjectApp === teamProjectApp &&
                snapshot.teamProjectLeave === teamProjectLeave &&
                snapshot.fileDiscardConfirm === fileDiscardAsked[0] &&
                snapshot.projectSettings === projectSettings &&
                snapshot.fileViewMode === fileViewMode &&
                snapshot.fileViewWrap === fileViewWrap &&
                snapshot.fileScope === nextFileScope &&
                snapshot.fileLayout === nextFileLayout &&
                snapshot.fileSearch === fileSearch &&
                snapshot.fileComments === fileComments &&
                snapshot.fileOpenFailure === fileOpenFailure &&
                snapshot.reviews === reviews &&
                snapshot.panelSize === nextPanelSize &&
                snapshot.fileTreeExpanded === fileTreeExpanded &&
                snapshot.fileTreeCollapsed === fileTreeCollapsed &&
                snapshot.workspaceFiles === workspaceFiles &&
                snapshot.taskContext === nextTaskContext &&
                snapshot.workspaceFilesLoading === workspaceFilesLoading &&
                snapshot.botCreate === botCreate &&
                snapshot.taskCreate === taskCreate &&
                (snapshot.taskDraftsSupported === true) === taskDraftsSupported &&
                (snapshot.privateTasksSupported === true) === privateTasksSupported &&
                (snapshot.taskBrowseOpen === true) === taskBrowseOpen &&
                snapshot.projectAdd === projectAdd &&
                snapshot.projectClone === projectClone
                    ? snapshot
                    : {
                          address: nextAddress,
                          list: listSnapshot,
                          conversation,
                          conversationDelegated,
                          ...(layoutOwner === undefined ? {} : { layoutOwner }),
                          ...(taskContent === undefined ? {} : { taskContent }),
                          groupAccess,
                          ...(archiveStatus === undefined ? {} : { archiveStatus }),
                          ...(taskVisiting === undefined ? {} : { taskVisiting }),
                          ...(questGone ? { questLost: true as const } : {}),
                          fileTabs,
                          recentTabs,
                          tabOrder,
                          groupResume,
                          openInTargets,
                          fileViewMode,
                          fileViewWrap,
                          fileScope: nextFileScope,
                          fileLayout: nextFileLayout,
                          fileSearch,
                          fileComments,
                          ...(fileOpenFailure === undefined ? {} : { fileOpenFailure }),
                          reviews,
                          ...(nextPanelSize === undefined ? {} : { panelSize: nextPanelSize }),
                          fileTreeExpanded,
                          fileTreeCollapsed,
                          ...(workspaceFiles ? { workspaceFiles } : {}),
                          ...(nextTaskContext ? { taskContext: nextTaskContext } : {}),
                          ...(openInRecent ? { openInRecent } : {}),
                          workspaceFilesLoading,
                          projectAdd,
                          ...(projectClone ? { projectClone } : {}),
                          ...(botCreate ? { botCreate } : {}),
                          ...(taskCreate ? { taskCreate } : {}),
                          ...(taskDraftsSupported ? { taskDraftsSupported: true as const } : {}),
                          ...(privateTasksSupported
                              ? { privateTasksSupported: true as const }
                              : {}),
                          ...(taskBrowseOpen ? { taskBrowseOpen: true as const } : {}),
                          ...(activeMainViewId ? { activeMainViewId } : {}),
                          ...(displayedMainViewId ? { displayedMainViewId } : {}),
                          ...(panelFile ? { panelFile } : {}),
                          ...(groupComposerDraft ? { groupComposer: groupComposerDraft } : {}),
                          ...(groupSessionDraft ? { groupSessionDraft } : {}),
                          ...(rename ? { rename } : {}),
                          ...(projectArchive ? { projectArchive } : {}),
                          ...(groupArchive ? { groupArchive } : {}),
                          ...(conversationArchiveConfirm ? { conversationArchiveConfirm } : {}),
                          ...(teamProject ? { teamProject } : {}),
                          ...(teamProjectThreadTabs ? { teamProjectThreadTabs } : {}),
                          ...(teamProjectApp ? { teamProjectApp } : {}),
                          ...(teamProjectLeave ? { teamProjectLeave } : {}),
                          ...(fileDiscardAsked[0]
                              ? { fileDiscardConfirm: fileDiscardAsked[0] }
                              : {}),
                          ...(projectSettings ? { projectSettings } : {}),
                      },
            true,
        );
    };

    /** Commits already-ready bytes in the same state action that selects their tab. */
    const fileReadyDisplay = (tabId: string): void => {
        const file = fileTabs.find((tab) => tab.id === tabId);
        if (
            file === undefined ||
            file.placement !== "main" ||
            activeMainViewId !== tabId ||
            file.document.type !== "ready"
        )
            return;
        const document = file.document.value;
        displayedMainViewId = tabId;
        if (
            file.displayedPresentationId === file.presentationId &&
            file.displayedDocument === document &&
            file.displayedKind === file.kind &&
            file.displayedPath === file.path
        )
            return;
        fileTabs = fileTabs.map((tab) =>
            tab.id === tabId
                ? {
                      ...tab,
                      displayedDocument: document,
                      displayedKind: file.kind,
                      displayedPath: file.path,
                      displayedPresentationId: file.presentationId,
                  }
                : tab,
        );
    };

    /**
     * The strip holds tabs the panel owns, so what the panel does to one reaches
     * this snapshot: a page moved into the main content joins the order, and one
     * closed there leaves it. The panel notifies on its own changes only, so
     * this cannot loop back into it.
     */
    /**
     * The recent destinations are read into the snapshot, and some are written
     * from outside this store — an artifact opened in its own viewer — so a
     * change to them is a change to the snapshot.
     */
    const unsubscribeRecentTabs = client.memory.recentTabsSubscribe(() => {
        if (disposed || !active || recentTabsWriting) return;
        recompute();
    });

    const unsubscribePanel = panel.subscribe(() => {
        if (disposed) return;
        previewRead();
        // A tool tab the main content was showing can end from the panel's own
        // side — its shell exits, or it is closed — and the main content must
        // not go on naming a view that is gone.
        //
        // Only while its own group is the addressed one, though. The panel lists
        // one group at a time, so a tool belonging to a project the reader has
        // navigated away from is absent rather than ended, and clearing then
        // would mean coming back to that project no longer showed what was left
        // on screen in it. A file tab is this store's own and carries its own
        // group, so it is never in question here.
        if (
            activeMainViewId !== undefined &&
            activeMainViewGroupId !== undefined &&
            activeMainViewGroupId === addressedGroupId &&
            !fileTabs.some((tab) => tab.id === activeMainViewId && tab.placement === "main") &&
            !panel.get().tabs.some((tab) => tab.id === activeMainViewId && tab.placement === "main")
        ) {
            if (displayedMainViewId === activeMainViewId) displayedMainViewId = undefined;
            activeMainViewId = undefined;
            activeMainViewGroupId = undefined;
            groupTabRemember(addressedGroupId, openId);
        }
        recompute();
    });

    /**
     * Loads the directories this checkout was left with, forgetting the last
     * one's entirely. These are remembered by path for the same reason a
     * selection is, and a path stops meaning anything at the checkout boundary:
     * `src` in one repository is not `src` in the next, so carrying the sets
     * across would not merely open the wrong folders — a directory closed here
     * would arrive in another repository already closed, and the listing there
     * would open half shut for no stated reason.
     */
    const fileTreeExpansionLoad = (groupId: HappyAgentGroupId | undefined): void => {
        const view = groupView(groupId);
        fileTreeExpanded = new Set(view.fileTreeOpened ?? []);
        fileTreeCollapsed = new Set(view.fileTreeClosed ?? []);
    };

    /**
     * Ends the search when the listing stops being about the same checkout. A
     * query is about the files in front of the reader, and carrying it to
     * another project would filter that project by what was wanted from this
     * one. Any answer still in flight is retired with it.
     */
    const fileSearchReset = (): void => {
        fileSearchGeneration += 1;
        fileSearch = FILE_SEARCH_IDLE;
    };

    /**
     * Forgets a reference that could not be followed, and stops waiting on one
     * still being asked about. Both were about the checkout being left.
     */
    const fileReferenceReset = (): void => {
        fileReferenceGeneration += 1;
        fileOpenFailure = undefined;
    };

    /**
     * Moves the notes from the checkout being left to the one being entered.
     *
     * Review notes belong to the checkout they were written about, so the ones
     * left unsent are put aside under it rather than dropped, and whatever was
     * put aside for the next checkout comes back as its notes. The draft's chip
     * follows: projecting takes the leaving checkout's chip out of its draft,
     * and the entering checkout's draft is built with its own notes in it.
     */
    const fileCommentsSwitch = (
        from: HappyAgentGroupId | undefined,
        to: HappyAgentGroupId | undefined,
    ): void => {
        if (from !== undefined) {
            if (fileComments.comments.length === 0 && fileComments.draft === undefined)
                fileCommentsHeld.delete(from);
            else fileCommentsHeld.set(from, fileComments);
        }
        fileComments = FILE_COMMENTS_IDLE;
        fileCommentsProject();
        if (to === undefined) return;
        const held = fileCommentsHeld.get(to);
        if (held === undefined) return;
        fileCommentsHeld.delete(to);
        fileComments = held;
    };

    /** Whether two projections of the notes say the same thing in the same order. */
    const commentsSame = (
        left: readonly ComposerReviewComment[],
        right: readonly ComposerReviewComment[],
    ): boolean =>
        left.length === right.length &&
        left.every((comment, index) => {
            const other = right[index];
            return (
                other !== undefined &&
                comment.path === other.path &&
                comment.lineNumber === other.lineNumber &&
                comment.side === other.side &&
                comment.text === other.text &&
                comment.stale === other.stale
            );
        });

    /** The notes as the one chip a draft carries them in, or nothing to carry. */
    const fileCommentsAttachments = (): readonly ComposerAttachment[] =>
        fileComments.comments.length === 0
            ? []
            : [
                  {
                      kind: "reviewComments",
                      id: HAPPY_AGENT_REVIEW_COMMENTS_ATTACHMENT_ID,
                      comments: happyAgentCommentsAttach(fileComments.comments),
                  },
              ];

    /**
     * Keeps the draft's chip saying what the notes say.
     *
     * The notes live here, with the change they are about, because that is what
     * the diff draws them under. The chip is how the same notes appear where
     * they are going to be sent from, so it is written from them every time
     * they change rather than kept alongside them.
     */
    const fileCommentsProject = (): void => {
        const target = groupComposer ?? composer;
        // What is being sent stays as it was sent, so its confirmation clears
        // it; the chip is written again once the send settles.
        if (target === undefined || target.getState().submission.status === "pending") return;
        const waiting = target
            .getState()
            .attachments.find(
                (attachment) => attachment.id === HAPPY_AGENT_REVIEW_COMMENTS_ATTACHMENT_ID,
            );
        const next = fileCommentsAttachments()[0];
        if (next === undefined) {
            if (waiting) commentsWrite(() => target.getState().attachmentRemove(waiting.id));
            return;
        }
        if (
            waiting?.kind === "reviewComments" &&
            next.kind === "reviewComments" &&
            commentsSame(waiting.comments, next.comments)
        )
            return;
        commentsWrite(() => {
            if (waiting) target.getState().attachmentRemove(waiting.id);
            target.getState().attachmentAdd(next);
        });
    };

    /**
     * Runs one write of the chip without hearing it back as the reader dropping
     * it. Replacing the chip removes the old one first, and that removal is this
     * store's own doing rather than the reader saying they are done with the
     * notes — which is what dropping the chip means, and what it still means
     * whenever this is not running.
     */
    const commentsWrite = (write: () => void): void => {
        commentsProjecting = true;
        try {
            write();
        } finally {
            commentsProjecting = false;
        }
    };

    /**
     * The reader dropped the chip, so the notes are dropped with it. A note
     * exists to become a request; taking the request out of the draft is saying
     * that request is not going, and leaving the notes drawn on the diff would
     * make that a lie the next send would tell.
     */
    const fileCommentsDrop = (attachmentId: string): void => {
        if (commentsProjecting || attachmentId !== HAPPY_AGENT_REVIEW_COMMENTS_ATTACHMENT_ID)
            return;
        if (fileComments.comments.length === 0) return;
        fileComments = { ...fileComments, comments: [] };
        recompute();
    };

    /**
     * The notes went with a message that was sent, so they are spent.
     *
     * The draft that carried them clears itself on confirmation, but a send
     * from a group opens the conversation it created before it returns, and
     * that new draft was built while the notes were still waiting. Projecting
     * again is what takes the spent chip back out of it.
     */
    const fileCommentsSpend = (
        groupId: HappyAgentGroupId,
        attachments: readonly ComposerAttachment[],
    ): void => {
        const sent = attachments.flatMap((attachment) =>
            attachment.kind === "reviewComments" ? attachment.comments : [],
        );
        if (sent.length === 0) return;
        const unsent = (notes: HappyAgentFileComments): HappyAgentFileComments => {
            const left = [...sent];
            return {
                ...notes,
                comments: notes.comments.filter(({ anchor, text }) => {
                    const at = left.findIndex(
                        (comment) =>
                            comment.path === anchor.path &&
                            comment.lineNumber === anchor.lineNumber &&
                            comment.side === anchor.side &&
                            comment.text === text,
                    );
                    if (at >= 0) left.splice(at, 1);
                    return at < 0;
                }),
            };
        };
        // The reader may have stepped to another checkout while it was sent:
        // that one's notes were never part of it.
        if (groupId !== addressedGroupId) {
            const held = fileCommentsHeld.get(groupId);
            if (held === undefined) return;
            const next = unsent(held);
            if (next.comments.length === 0 && next.draft === undefined)
                fileCommentsHeld.delete(groupId);
            else fileCommentsHeld.set(groupId, next);
            return;
        }
        fileComments = unsent(fileComments);
        fileCommentsProject();
        recompute();
    };

    /**
     * Marks the notes on changed paths as written against older text.
     *
     * Deliberately a statement and not a repair. Once the bytes move, where a
     * commented line went is a question only a diff of the two versions could
     * answer, and answering it by guessing is how a note ends up confidently
     * attached to code nobody meant. A note that knows it is stale can still be
     * sent — it carries the caveat with it.
     */
    const fileCommentsStale = (
        groupId: HappyAgentGroupId,
        paths: readonly string[] | null,
    ): void => {
        const changed = paths === null ? undefined : new Set(paths);
        const affected = (path: string): boolean => changed === undefined || changed.has(path);
        const staled = (notes: HappyAgentFileComments): HappyAgentFileComments | undefined => {
            let touched = false;
            const comments = notes.comments.map((comment) => {
                if (comment.stale || !affected(comment.anchor.path)) return comment;
                touched = true;
                return { ...comment, stale: true };
            });
            return touched ? { ...notes, comments } : undefined;
        };
        // A checkout the reader has stepped away from can still be written to,
        // by an agent or by anything else, and its notes go stale just the same.
        if (groupId !== addressedGroupId) {
            const held = fileCommentsHeld.get(groupId);
            const next = held === undefined ? undefined : staled(held);
            if (next !== undefined) fileCommentsHeld.set(groupId, next);
            return;
        }
        const next = staled(fileComments);
        if (next === undefined) return;
        fileComments = next;
        // The caveat travels with the note, so the chip is rewritten for it.
        fileCommentsProject();
    };

    /**
     * Sets what is being looked for and, where the answer has to come from the
     * daemon, asks for it. Only All Files does: Changes is already whole in
     * memory and is filtered where its rows are built, so a query there is
     * recorded and nothing is fetched for it.
     *
     * Does not `recompute` — the caller publishes, because switching scope
     * changes more than the search and should announce once.
     */
    const fileSearchApply = (query: string): void => {
        // A later query retires whatever an earlier one is still waiting for,
        // so a slow answer to an abandoned prefix cannot land on a newer one.
        const generation = ++fileSearchGeneration;
        const groupId = addressedGroupId;
        const ask = query !== "" && groupId !== undefined && fileScopeOf(groupId) === "all";
        fileSearch = { query, searching: ask };
        if (!ask || groupId === undefined) return;
        void client.filesSearch(groupId, query, FILE_SEARCH_LIMIT).then(
            (results) => {
                if (generation !== fileSearchGeneration) return;
                fileSearch = { query, results, searching: false };
                recompute();
            },
            () => {
                // A refused search leaves the query showing with no claim about
                // what it matched, which is the honest answer: an empty result
                // list would say the checkout holds nothing by that name.
                if (generation !== fileSearchGeneration) return;
                fileSearch = { query, searching: false };
                recompute();
            },
        );
    };

    /**
     * A file a Happy Cloud checkout changed, by its path in the folder that
     * holds the checkout: a bot's or task's, named by its own ID, or a
     * subtask's, named by its agent's, since every agent has a folder of its
     * own. The checkouts are read from that agent while something shows them;
     * a file in none of them is not a change.
     */
    const checkoutChangeFind = (
        groupId: HappyAgentGroupId,
        path: string,
    ): HappyAgentGitChangedFile | undefined => {
        const snapshot = list.get();
        const roots = [...snapshot.bots, ...snapshot.tasks, ...snapshot.taskDirectory];
        const agentIds = [
            ...roots.filter((root) => root.workspaceId === groupId),
            ...happyAgentBotSubtasks(roots).filter((task) => task.conversation.id === groupId),
        ].map((entry) => entry.conversation.id);
        for (const agentId of new Set(agentIds)) {
            for (const checkout of client.checkouts(agentId)?.get().checkouts ?? []) {
                const folder = checkout.folder.replace(/\/+$/u, "");
                if (folder === "" || !path.startsWith(`${folder}/`)) continue;
                const change = checkout.changes?.files.find(
                    (file) => file.path === path.slice(folder.length + 1),
                );
                if (change === undefined) continue;
                // Read from the workspace, every path names the checkout's folder too.
                return {
                    ...change,
                    path,
                    ...(change.previousPath === undefined
                        ? {}
                        : { previousPath: `${folder}/${change.previousPath}` }),
                };
            }
        }
        return undefined;
    };

    const taskContextFile = (path: string): boolean =>
        client.happyCloud === true && agentContextFilePathValid(path);

    const fileFailure = (path: string, error: unknown): HappyAgentFileOpenFailure => {
        const message = happyAgentUserError(error).message;
        if (!taskContextFile(path)) return { path, message };
        const displayPath = happyAgentTaskFileDisplayPath(path);
        return { path, displayPath, message: message.replaceAll(path, () => displayPath) };
    };

    // A subtask shares the group with its owner. Its own file and download
    // requests must still use the agent of the chat where the link was read.
    const contextAgentOf = (
        groupId: HappyAgentGroupId,
        path: string,
    ): HappyAgentSessionId | undefined => {
        if (!taskContextFile(path)) return undefined;
        return groupId === addressedGroupId
            ? address.conversationId
            : (groupId as string as HappyAgentSessionId);
    };

    const fileChangeFind = (
        groupId: HappyAgentGroupId,
        path: string,
    ): HappyAgentGitChangedFile | undefined => {
        if (taskContextFile(path)) return undefined;
        const projects = list.get().projects;
        if (projects.type !== "ready") return undefined;
        for (const project of projects.value) {
            if (project.id === groupId)
                return project.changes?.find((change) => change.path === path);
            const worktree = project.worktrees.find((candidate) => candidate.id === groupId);
            if (worktree) return worktree.changes?.find((change) => change.path === path);
        }
        return checkoutChangeFind(groupId, path);
    };

    /** Every changed file in one checkout, as the live Git snapshot has them. */
    const groupChangesRead = (
        groupId: HappyAgentGroupId,
    ): readonly HappyAgentGitChangedFile[] | undefined => {
        const projects = list.get().projects;
        if (projects.type !== "ready") return undefined;
        for (const project of projects.value) {
            if (project.id === groupId) return project.changes;
            const worktree = project.worktrees.find((candidate) => candidate.id === groupId);
            if (worktree) return worktree.changes;
        }
        return undefined;
    };

    /**
     * Resolves every ordinary source-file intent from the live catalog only.
     * A missing Git snapshot and an unchanged path both deliberately resolve to
     * the raw file; neither starts a Git read to discover a different answer.
     * A newly created file has nothing to compare against, so it opens as the
     * file itself and becomes a diff once a later change has a base.
     */
    const fileKindResolve = (
        groupId: HappyAgentGroupId,
        path: string,
        requestedKind: HappyAgentFileTabKind,
    ): HappyAgentFileTabKind => {
        // Context HTML is source. The host's HTML server serves a computer checkout only.
        if (taskContextFile(path)) return requestedKind === "media" ? "media" : "file";
        if (requestedKind === "media" || requestedKind === "document") return requestedKind;
        const change = fileChangeFind(groupId, path);
        if (change === undefined || change.status === "added" || change.status === "untracked")
            return "file";
        return "diff";
    };

    const fileDocumentRead = (
        groupId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
        change?: HappyAgentGitChangedFile,
    ): ((signal: AbortSignal) => Promise<HappyAgentFileDocument>) => {
        if (kind === "file" || kind === "document")
            return (signal) =>
                client.workspaceFileRead(groupId, path, signal, contextAgentOf(groupId, path));
        if (kind === "media")
            return (signal) =>
                client.workspaceFileBytesRead(groupId, path, signal, contextAgentOf(groupId, path));
        return (signal) =>
            change === undefined
                ? Promise.reject(new Error("That file is no longer changed."))
                : client
                      .changedFileRead(groupId, path, change, signal)
                      .catch(async (error: unknown) => {
                          // A server that cannot give the old side still has
                          // the file: it is shown as it is now, saying so.
                          if (
                              !(error instanceof UserError && error.code === "diffUnavailable") ||
                              change.status === "deleted"
                          )
                              throw error;
                          const file = await client.workspaceFileRead(groupId, path, signal);
                          return { ...file, diffUnavailable: error.message };
                      });
    };

    const filePreprocessLoadPump = (): void => {
        while (
            active &&
            filePreprocessLoadsActive < HAPPY_AGENT_FILE_PREPROCESS_MAX_CONCURRENT_LOADS &&
            filePreprocessQueue.length > 0
        ) {
            const warm = filePreprocessQueue.shift()!;
            filePreprocessLoadsActive += 1;
            const owner = `file-preprocess\u0000${warm.cacheBaseKey}`;
            const request = fileLoadRequestAcquire(
                owner,
                warm.cacheBaseKey,
                fileDocumentRead(warm.groupId, warm.path, warm.kind, warm.change),
            );
            const finish = (): void => {
                fileLoadRequestRelease(owner, request);
                if (warm.generation !== filePreprocessGeneration) return;
                filePreprocessLoadsActive = Math.max(0, filePreprocessLoadsActive - 1);
                filePreprocessLoadPump();
            };
            void request.promise.then((document) => {
                const currentKind = fileKindResolve(warm.groupId, warm.path, warm.kind);
                const currentRevision = fileChangeFind(warm.groupId, warm.path)?.revision ?? "";
                if (
                    warm.generation === filePreprocessGeneration &&
                    currentKind === warm.kind &&
                    currentRevision === warm.revision
                )
                    readyDocumentCacheWrite(warm.cacheBaseKey, document);
                finish();
            }, finish);
        }
    };

    const filePreprocessEnqueue = (
        groupId: HappyAgentGroupId,
        path: string,
        requestedKind: HappyAgentFileTabKind,
    ): void => {
        if (!active || disposed) return;
        const kind = fileKindResolve(groupId, path, requestedKind);
        const found = fileChangeFind(groupId, path);
        const change = kind === "diff" ? found : undefined;
        // Keyed by the Git revision whatever the kind, as an opened tab is, so
        // a warmed new file is the one its tab reads.
        const revision = found?.revision ?? "";
        const cacheBaseKey = happyAgentReadyDocumentCacheBaseKey(groupId, path, kind, revision);
        if (readyDocumentCacheRead(cacheBaseKey) !== undefined) return;
        if (fileLoadRequests.has(cacheBaseKey)) return;
        const queued = filePreprocessQueue.findIndex(
            (candidate) => candidate.cacheBaseKey === cacheBaseKey,
        );
        if (queued >= 0) filePreprocessQueue.splice(queued, 1);
        filePreprocessQueue.unshift({
            cacheBaseKey,
            ...(change === undefined ? {} : { change }),
            generation: filePreprocessGeneration,
            groupId,
            kind,
            path,
            revision,
        });
        filePreprocessLoadPump();
    };

    /** Drops warmed diffs as soon as their in-memory Git identity moves on. */
    const readyDocumentCacheReconcileGit = (): void => {
        for (const [key, entry] of readyDocumentCache) {
            const [groupIdValue, path, kind] = entry.baseKey.split("\u0000");
            if (groupIdValue === undefined || path === undefined || kind !== "diff") continue;
            const groupId = groupIdValue as HappyAgentGroupId;
            const change = fileChangeFind(groupId, path);
            const currentBaseKey =
                change === undefined
                    ? undefined
                    : happyAgentReadyDocumentCacheBaseKey(groupId, path, "diff", change.revision);
            if (entry.baseKey === currentBaseKey) continue;
            readyDocumentCache.delete(key);
            readyDocumentCacheWeight -= entry.weight;
        }
        filePreprocessQueue = filePreprocessQueue.filter((warm) => {
            const currentKind = fileKindResolve(warm.groupId, warm.path, warm.kind);
            const currentRevision = fileChangeFind(warm.groupId, warm.path)?.revision ?? "";
            return currentKind === warm.kind && currentRevision === warm.revision;
        });
    };

    /**
     * Writes one group's tab memory: the tab now being read moves to the front
     * of its history, and the group's open files are recorded as they stand.
     * Entries for sessions the group no longer has are dropped once the list is
     * ready to say so, so a closed session falls out of the memory instead of
     * shadowing the tab behind it forever.
     */
    const groupTabRemember = (groupId: HappyAgentGroupId, tabId: string | undefined): void => {
        if (restoring) return;
        memoryRevision += 1;
        const previous = client.memory.groupRead(groupId);
        // A preview is remembered like any other tab: closing the window is not
        // a decision to throw the file away, and it comes back as the preview it
        // was rather than as a tab the reader never asked to keep.
        const open = fileTabs
            .filter((tab) => tab.groupId === groupId && tab.placement === "main")
            .map((tab) => ({
                path: tab.path,
                kind: tab.kind,
                ...(tab.preview ? { preview: true } : {}),
            }));
        // Files remembered from before stay so until the group is restored:
        // one addressed before the list is read has not reopened them yet.
        let unrestored: readonly HappyAgentFileTabMemory[] = [];
        if (restoredGroupIds.has(groupId)) groupFilesUnrestored.delete(groupId);
        else {
            unrestored = (groupFilesUnrestored.get(groupId) ?? previous?.files ?? []).filter(
                (file) => !open.some((tab) => tab.path === file.path),
            );
            groupFilesUnrestored.set(groupId, unrestored);
        }
        const files = [...unrestored, ...open];
        const conversationIds = groupConversationIds(groupId);
        const fileTabIds = new Set(files.map((file) => fileTabIdOf(groupId, file.path)));
        const known = (id: string): boolean =>
            conversationIds.size === 0 || conversationIds.has(id) || fileTabIds.has(id);
        const history = [
            ...(tabId === undefined ? [] : [tabId]),
            ...(previous?.history ?? []).filter((id) => id !== tabId && known(id)),
        ].slice(0, TAB_HISTORY_LIMIT);
        const activeTabId = tabId ?? previous?.activeTabId;
        // An unsent draft is remembered on its own account: a group with no tabs
        // and no files is still worth remembering when somebody has typed into
        // it and not sent it.
        client.memory.groupTabsWrite(groupId, {
            ...(activeTabId ? { activeTabId } : {}),
            history,
            files,
        });
    };

    /** Drops one tab from a group's memory, for a tab that has just been closed. */
    const groupTabForget = (groupId: HappyAgentGroupId, tabId: string): void => {
        memoryRevision += 1;
        const previous = client.memory.groupRead(groupId);
        if (!previous) return;
        const history = previous.history.filter((id) => id !== tabId);
        const files = previous.files.filter((file) => fileTabIdOf(groupId, file.path) !== tabId);
        client.memory.groupTabsWrite(groupId, {
            ...(previous.activeTabId && previous.activeTabId !== tabId
                ? { activeTabId: previous.activeTabId }
                : {}),
            history,
            files,
        });
    };

    /**
     * Reopens the files a group was left with, the first time that group is
     * addressed in this run, and selects the tab it was left on when that tab was
     * one of them. It waits for the session list, since a file belongs to a
     * session and a group whose sessions are unknown cannot say which of its
     * remembered files still have one.
     */
    const groupRestore = (groupId: HappyAgentGroupId): void => {
        if (restoredGroupIds.has(groupId)) return;
        const conversationIds = groupConversationIds(groupId);
        if (conversationIds.size === 0) return;
        restoredGroupIds.add(groupId);
        const memory = client.memory.groupRead(groupId);
        if (!memory || memory.files.length === 0) return;
        const activeBeforeRestore = activeMainViewId;
        const activeGroupBeforeRestore = activeMainViewGroupId;
        const displayedBeforeRestore = displayedMainViewId;
        restoring = true;
        try {
            for (const file of memory.files) {
                if (fileTabs.some((tab) => tab.id === fileTabIdOf(groupId, file.path))) continue;
                fileTabOpen(groupId, file.path, file.kind, file.preview === true);
            }
        } finally {
            restoring = false;
        }
        // Reopening moved the selection through every restored file. It may
        // choose the remembered one only while navigation has not already
        // named a session or file. A deep link can arrive before the catalog;
        // its delayed restore must not cover that explicit destination later.
        if (openId === undefined && activeBeforeRestore === undefined) {
            activeMainViewId =
                memory.activeTabId && fileTabs.some((tab) => tab.id === memory.activeTabId)
                    ? memory.activeTabId
                    : undefined;
            activeMainViewGroupId = undefined;
        } else {
            activeMainViewId = activeBeforeRestore;
            activeMainViewGroupId = activeGroupBeforeRestore;
            displayedMainViewId = displayedBeforeRestore;
        }
    };

    const fileTabCacheStore = (tab: HappyAgentFileTabSnapshot): void => {
        if (
            tab.draft !== undefined ||
            tab.document.type !== "ready" ||
            tab.revalidating ||
            tab.revalidationError !== undefined
        )
            return;
        const identity = fileTabLoadedIdentities.get(tab.id);
        if (identity === undefined) return;
        readyDocumentCacheWrite(
            identity.baseKey,
            happyAgentFileDocumentCanonical(tab.document.value),
            identity.hash,
        );
    };

    /** Stops pending work for a file tab that is being closed or replaced. */
    const fileTabRelease = (tabId: string): void => {
        fileLoadGenerations.delete(tabId);
        fileTabLoadedIdentities.delete(tabId);
        fileTabRevalidations.delete(tabId);
        fileLoadRequestRelease(tabId);
    };

    /**
     * Asks the host where one HTML file is served as a page and puts that
     * address on its tab.
     *
     * It is a separate request from reading the file because the two answer
     * different questions: the text is what the reader edits, the address is
     * where the rendered page loads from, and the source view must not wait on
     * the page. A failure is kept on the tab rather than dropped, because a tab
     * with neither an address nor a reason is a rendered face that waits for
     * ever; the source view is unaffected either way.
     */
    const filePreviewAddressResolve = (
        tabId: string,
        generation: number,
        tab: HappyAgentFileTabSnapshot,
    ): void => {
        const settle = (resolved: { url: string } | { error: string }): void => {
            if (disposed || fileLoadGenerations.get(tabId) !== generation) return;
            fileTabs = fileTabs.map((candidate) =>
                candidate.id === tabId
                    ? "url" in resolved
                        ? { ...candidate, previewUrl: resolved.url, previewError: undefined }
                        : { ...candidate, previewUrl: undefined, previewError: resolved.error }
                    : candidate,
            );
            recompute();
        };
        void client.htmlPreviewOpen(tab.groupId, tab.path).then(
            (url) => settle({ url }),
            // The reader still has the file; only its rendered face is
            // unavailable, and the surface says why without a failed tab.
            (error: unknown) => settle({ error: happyAgentUserError(error).message }),
        );
    };

    const fileLoad = (
        tabId: string,
        revision: string,
        presentationId = filePresentationIdNext(),
    ): void => {
        const before = fileTabs.find((tab) => tab.id === tabId);
        if (!before) return;
        const generation = (fileLoadGenerations.get(tabId) ?? 0) + 1;
        fileLoadGenerations.set(tabId, generation);
        const cacheBaseKey = happyAgentReadyDocumentCacheBaseKey(
            before.groupId,
            before.path,
            before.kind,
            revision,
        );
        const cachedEntry = readyDocumentCacheRead(cacheBaseKey);
        const cached = cachedEntry?.document;
        if (cachedEntry) {
            fileTabLoadedIdentities.set(tabId, cachedEntry.identity);
        } else if (fileTabLoadedIdentities.get(tabId)?.baseKey !== cacheBaseKey) {
            fileTabLoadedIdentities.delete(tabId);
        }
        const existingReady =
            before.document.type === "ready" &&
            (before.kind === "media"
                ? "contentType" in before.document.value
                : before.kind === "file" || before.kind === "document"
                  ? "content" in before.document.value
                  : "oldContent" in before.document.value);
        const document = cached
            ? { type: "ready" as const, value: cached }
            : existingReady
              ? before.document
              : { type: "loading" as const };
        const loading = document.type !== "ready";
        const revalidating = cachedEntry === undefined && document.type === "ready";
        if (revalidating) fileTabRevalidations.set(tabId, { revision });
        else fileTabRevalidations.delete(tabId);
        const documentSame =
            document.type === "ready"
                ? before.document.type === "ready" && before.document.value === document.value
                : before.document.type === "loading";
        const displayReady =
            document.type === "ready" && before.placement === "main" && activeMainViewId === tabId;
        if (displayReady) displayedMainViewId = tabId;
        if (
            before.revision !== revision ||
            before.loading !== loading ||
            before.revalidating !== revalidating ||
            before.revalidationError !== undefined ||
            !documentSame
        ) {
            fileTabs = fileTabs.map((tab) =>
                tab.id === tabId
                    ? {
                          ...tab,
                          revision,
                          document,
                          presentationId,
                          loading,
                          revalidating,
                          revalidationError: undefined,
                          ...(displayReady && document.type === "ready"
                              ? {
                                    displayedDocument: document.value,
                                    displayedKind: before.kind,
                                    displayedPath: before.path,
                                    displayedPresentationId: presentationId,
                                }
                              : {}),
                      }
                    : tab,
            );
            recompute();
        }
        if (cachedEntry !== undefined) {
            fileLoadRequestRelease(tabId);
            if (before.kind === "document") filePreviewAddressResolve(tabId, generation, before);
            return;
        }
        const change =
            before.kind === "diff" ? fileChangeFind(before.groupId, before.path) : undefined;
        const read = fileDocumentRead(before.groupId, before.path, before.kind, change);
        const request = fileLoadRequestAcquire(tabId, cacheBaseKey, read);
        if (before.kind === "document") filePreviewAddressResolve(tabId, generation, before);
        void request.promise.then(
            (document) => {
                const valid =
                    !disposed &&
                    fileLoadRequestOwns(tabId, request) &&
                    fileLoadGenerations.get(tabId) === generation &&
                    fileTabs.some((tab) => tab.id === tabId);
                if (!valid) {
                    fileLoadRequestRelease(tabId, request);
                    return;
                }
                const loaded = happyAgentFileDocumentCanonical(document);
                const current = fileTabs.find((tab) => tab.id === tabId);
                const settledPresentationId =
                    current?.document.type === "ready" &&
                    happyAgentReadyDocumentCacheKey(cacheBaseKey, current.document.value).key !==
                        happyAgentReadyDocumentCacheKey(cacheBaseKey, loaded).key
                        ? filePresentationIdNext()
                        : (current?.presentationId ?? presentationId);
                const identity = readyDocumentCacheWrite(cacheBaseKey, loaded);
                if (identity) fileTabLoadedIdentities.set(tabId, identity);
                else fileTabLoadedIdentities.delete(tabId);
                fileTabRevalidations.delete(tabId);
                fileLoadRequestRelease(tabId, request);
                const displayLoaded = current?.placement === "main" && activeMainViewId === tabId;
                if (displayLoaded) displayedMainViewId = tabId;
                fileTabs = fileTabs.map((tab) =>
                    tab.id === tabId
                        ? {
                              ...tab,
                              document: { type: "ready" as const, value: loaded },
                              presentationId: settledPresentationId,
                              loading: false,
                              revalidating: false,
                              revalidationError: undefined,
                              ...(displayLoaded
                                  ? {
                                        displayedDocument: loaded,
                                        displayedKind: tab.kind,
                                        displayedPath: tab.path,
                                        displayedPresentationId: settledPresentationId,
                                    }
                                  : {}),
                          }
                        : tab,
                );
                recompute();
            },
            (error: unknown) => {
                const valid =
                    !disposed &&
                    fileLoadRequestOwns(tabId, request) &&
                    fileLoadGenerations.get(tabId) === generation &&
                    fileTabs.some((tab) => tab.id === tabId);
                if (!valid) {
                    fileLoadRequestRelease(tabId, request);
                    return;
                }
                const current = fileTabs.find((tab) => tab.id === tabId);
                const currentReady = current?.document.type === "ready";
                const failure = happyAgentUserError(error);
                const identity = fileTabLoadedIdentities.get(tabId);
                if (identity?.baseKey === cacheBaseKey) fileTabLoadedIdentities.delete(tabId);
                fileTabRevalidations.delete(tabId);
                fileLoadRequestRelease(tabId, request);
                fileTabs = fileTabs.map((tab) =>
                    tab.id === tabId
                        ? currentReady
                            ? {
                                  ...tab,
                                  loading: false,
                                  revalidating: false,
                                  revalidationError: failure,
                              }
                            : {
                                  ...tab,
                                  document: { type: "error" as const, error: failure },
                                  loading: false,
                                  revalidating: false,
                                  revalidationError: undefined,
                              }
                        : tab,
                );
                recompute();
            },
        );
    };

    /**
     * Rebuilds an open review against the checkout's current changes, keeping
     * every document already read for a file whose bytes have not moved.
     *
     * The set of changed files is itself a moving thing: the agent adds one,
     * the reader reverts another. So the stream is recomputed from the live Git
     * snapshot rather than from what it held when it opened, and a file that
     * stopped being changed leaves it.
     */
    const reviewReconcile = (groupId: HappyAgentGroupId, moved: readonly string[] | null): void => {
        const open = reviews.get(groupId);
        if (open === undefined) return;
        // A rebuild is a different review from the one whose reads are in
        // flight: they answer for files at addresses that may no longer exist.
        reviewGenerations.set(
            reviewIdOf(groupId),
            (reviewGenerations.get(reviewIdOf(groupId)) ?? 0) + 1,
        );
        const changes = groupChangesRead(groupId) ?? [];
        // A file whose read this drops has not been read since it moved.
        const dropped = reviewReading.get(groupId);
        reviewReading.delete(groupId);
        const held = new Map(open.files.map((file) => [file.path, file]));
        const stale = (path: string): boolean =>
            moved === null ||
            moved.includes(path) ||
            dropped?.has(path) === true ||
            held.get(path)?.stale === true;
        const files = changes.map<HappyAgentReviewFile>((change) => {
            const previous = held.get(change.path);
            const read = previous?.document.type === "ready";
            const current = read && previous.revision === change.revision && !stale(change.path);
            return {
                path: change.path,
                ...(change.previousPath === undefined ? {} : { oldPath: change.previousPath }),
                status: change.status,
                revision: change.revision,
                // A file already read keeps what was read for it even when its
                // bytes have moved on: it is replaced when the new read lands,
                // rather than leaving a hole in the stream until then.
                document: read ? previous.document : { type: "unloaded" },
                ...(read && !current ? { stale: true as const } : {}),
            };
        });
        // What was said about a file belongs to that file. A file that has left
        // the change takes its mark with it, so a path that comes back is not
        // met by a decision made about an older version of it.
        const present = new Set(files.map((file) => file.path));
        const kept = (paths: ReadonlySet<string>): ReadonlySet<string> =>
            [...paths].every((path) => present.has(path))
                ? paths
                : new Set([...paths].filter((path) => present.has(path)));
        const presentation = reviewPresentationOf(changes);
        // A change read one file at a time keeps the reader where they were.
        // Where they were is a path, and a path that has left the change leaves
        // them at the file that took its place in the order.
        const was = open.files.findIndex((file) => file.path === open.activePath);
        const activePath =
            presentation === "stream"
                ? undefined
                : open.activePath !== undefined && present.has(open.activePath)
                  ? open.activePath
                  : (files[Math.min(Math.max(was, 0), Math.max(files.length - 1, 0))]?.path ??
                    files[0]?.path);
        // Written out rather than spread over the review it replaces: the file
        // on screen is named only while the change is read one file at a time,
        // and a stream that inherited a name would go on claiming one.
        const next: HappyAgentReview = {
            id: open.id,
            groupId: open.groupId,
            // A change that has grown past what one scroll holds, or shrunk
            // back inside it, is drawn a different way: what was on screen is
            // not what is going on screen, so it is waited for whole again.
            drawn: open.drawn && presentation === open.presentation,
            files,
            presentation,
            ...(activePath === undefined ? {} : { activePath }),
            collapsed: kept(open.collapsed),
            viewed: kept(open.viewed),
            loading: false,
        };
        reviews = new Map(reviews).set(groupId, reviewSettle(next));
        reviewLoad(groupId);
    };

    /** Rebuilds the open reviews whose checkout's changes Git now lists otherwise. */
    const reviewsReconcileGit = (): void => {
        for (const [groupId, open] of reviews) {
            const changes = groupChangesRead(groupId);
            if (
                changes === undefined ||
                (changes.length === open.files.length &&
                    changes.every((change, index) => {
                        const file = open.files[index]!;
                        return (
                            file.path === change.path &&
                            file.oldPath === change.previousPath &&
                            file.status === change.status &&
                            file.revision === change.revision
                        );
                    }))
            )
                continue;
            reviewReconcile(groupId, []);
        }
    };

    /**
     * Moves to the file before or after the one on screen, in a change being
     * read one file at a time.
     *
     * Said freely: a stream has no such step, and neither end of the change has
     * one past it.
     */
    const reviewFileStep = (groupId: HappyAgentGroupId, direction: -1 | 1): void => {
        const open = reviews.get(groupId);
        if (open === undefined || open.presentation !== "one-file") return;
        const at = open.files.findIndex((file) => file.path === open.activePath);
        const activePath = open.files[Math.max(at, 0) + direction]?.path;
        if (activePath === undefined) return;
        const next: HappyAgentReview = { ...open, activePath, loading: false };
        reviews = new Map(reviews).set(groupId, reviewSettle(next));
        reviewLoad(groupId);
        recompute();
    };

    /**
     * Closes every file in the review, or opens every one.
     *
     * Which it is, is the reader's to say rather than a guess from the current
     * mix: a review half closed has both answers, and only one of them is the
     * one being asked for.
     */
    const reviewFilesCollapsedSet = (groupId: HappyAgentGroupId, collapsedAll: boolean): void => {
        const open = reviews.get(groupId);
        if (open === undefined) return;
        reviews = new Map(reviews).set(groupId, {
            ...open,
            collapsed: collapsedAll ? new Set(open.files.map((file) => file.path)) : new Set(),
        });
        recompute();
    };

    /** Opens a closed file in the review, or closes an open one. */
    const reviewFileCollapsedToggle = (groupId: HappyAgentGroupId, path: string): void => {
        const open = reviews.get(groupId);
        if (open === undefined) return;
        const collapsed = new Set(open.collapsed);
        if (!collapsed.delete(path)) collapsed.add(path);
        reviews = new Map(reviews).set(groupId, { ...open, collapsed });
        recompute();
    };

    /**
     * Says a file has been reviewed, or takes that back.
     *
     * Marking one closes it, because saying "done with this" and still looking
     * at it is two different answers. Taking the mark off does not reopen it: a
     * reviewer correcting the record is not asking to read the file again, and
     * a file that sprang open under the pointer would move everything below it.
     */
    const reviewFileViewedToggle = (groupId: HappyAgentGroupId, path: string): void => {
        const open = reviews.get(groupId);
        if (open === undefined) return;
        const viewed = new Set(open.viewed);
        const marking = !viewed.delete(path);
        if (marking) viewed.add(path);
        const collapsed = marking ? new Set(open.collapsed).add(path) : open.collapsed;
        reviews = new Map(reviews).set(groupId, { ...open, viewed, collapsed });
        recompute();
    };

    /**
     * Reads again the files whose last read failed.
     *
     * A read that fails leaves its file with no diff to draw, and the stream
     * says so rather than quietly showing a change short of a file. This is what
     * saying "try again" there does.
     */
    const reviewRetry = (groupId: HappyAgentGroupId): void => {
        const open = reviews.get(groupId);
        if (open === undefined) return;
        if (!open.files.some((file) => file.document.type === "error")) return;
        const next: HappyAgentReview = {
            ...open,
            files: open.files.map((file) =>
                file.document.type === "error"
                    ? { ...file, document: { type: "unloaded" as const } }
                    : file,
            ),
            loading: false,
        };
        // A file nothing is going to draw is not something the review is
        // waiting for, so asking again does not leave it saying it is loading.
        reviews = new Map(reviews).set(groupId, reviewSettle(next));
        reviewLoad(groupId);
        recompute();
    };

    /**
     * Reads the files this review is going to draw and has not read yet.
     *
     * Only the ones nobody has asked about: a file already being read stays
     * being read, so stepping to it adds no second request. A read that lands
     * after the review it belonged to was rebuilt is dropped rather than
     * written into whatever the stream holds now.
     */
    const reviewLoad = (groupId: HappyAgentGroupId): void => {
        const id = reviewIdOf(groupId);
        const generation = reviewGenerations.get(id) ?? 0;
        const open = reviews.get(groupId);
        if (open === undefined) return;
        // Never read, or read before its bytes moved. A file already in flight
        // is neither, so stepping to it adds no second request.
        const asked = reviewRead(open).filter(
            (file) => file.document.type === "unloaded" || file.stale === true,
        );
        if (asked.length === 0) return;
        const reading = new Set(asked.map((file) => file.path));
        reviewReading.set(groupId, new Set([...(reviewReading.get(groupId) ?? []), ...reading]));
        reviews = new Map(reviews).set(groupId, {
            ...open,
            files: open.files.map((file) => {
                if (!reading.has(file.path)) return file;
                // A file with something to show goes on showing it while it is
                // read again; only a file with nothing says it is loading.
                const { stale: _asked, ...rest } = file;
                return file.document.type === "ready"
                    ? rest
                    : { ...rest, document: { type: "loading" as const } };
            }),
        });
        for (const file of asked) {
            const change = fileChangeFind(groupId, file.path);
            const settle = (document: Loadable<HappyAgentChangedFileDocument>): void => {
                if (reviewGenerations.get(id) !== generation) return;
                reviewReading.get(groupId)?.delete(file.path);
                const current = reviews.get(groupId);
                if (current === undefined) return;
                const files = current.files.map((candidate) => {
                    if (candidate.path !== file.path || candidate.revision !== file.revision)
                        return candidate;
                    const { stale: _answered, ...rest } = candidate;
                    return { ...rest, document };
                });
                reviews = new Map(reviews).set(groupId, reviewSettle({ ...current, files }));
                recompute();
            };
            // Each file answers for itself. Whatever one of them does — refused
            // by the checkout, or refusing even to start — the others are still
            // asked for, and the one that failed says so rather than staying
            // open forever as a file the review is silently short of.
            if (change === undefined) {
                settle({
                    type: "error",
                    error: happyAgentUserError(
                        new Error(t().desktop.workspace.fileNotChanged({ path: file.path })),
                    ),
                });
                continue;
            }
            try {
                void client
                    .changedFileRead(groupId, file.path, change)
                    .then((value) => {
                        settle({ type: "ready", value });
                    })
                    .catch((error: unknown) => {
                        settle({ type: "error", error: happyAgentUserError(error) });
                    });
            } catch (error: unknown) {
                settle({ type: "error", error: happyAgentUserError(error) });
            }
        }
    };

    /** Reconciles durable bytes once a filesystem change is known — reported by
     *  the daemon's watcher, or done by a write of our own. */
    const workspaceFilesChanged = (change: HappyAgentWorkspaceFilesChanged): void => {
        const affected = (path: string): boolean =>
            change.paths === null || change.paths.includes(path);
        fileAddressesInvalidate(change.groupId, change.paths);
        workspaceFilesTreeInvalidate(change.groupId, change.paths);
        fileCommentsStale(change.groupId, change.paths);
        reviewReconcile(change.groupId, change.paths);
        for (const tab of fileTabs) {
            if (tab.groupId !== change.groupId || !affected(tab.path)) continue;
            fileTabLoadedIdentities.delete(tab.id);
            fileLoad(tab.id, fileChangeFind(tab.groupId, tab.path)?.revision ?? tab.revision);
        }
    };

    /**
     * Opens a file with preview or permanent lifetime. Each group has at most
     * one preview; permanent tabs and previews in other groups keep their place.
     */
    const fileTabOpen = (
        groupId: HappyAgentGroupId,
        path: string,
        requestedKind: HappyAgentFileTabKind,
        preview: boolean,
        placement: HappyAgentViewPlacement = "main",
        selection?: HappyAgentFileLineRange,
    ): void => {
        const kind = fileKindResolve(groupId, path, requestedKind);
        // A fresh ask every time, so following the same reference twice scrolls
        // back to it twice. Opening the file with no region named clears the
        // last one rather than leaving a band marking lines nobody asked about.
        const reveal =
            selection === undefined
                ? undefined
                : { ...selection, requestId: (fileRevealRequests += 1) };
        const revealApply = (tab: HappyAgentFileTabSnapshot): HappyAgentFileTabSnapshot => {
            if (reveal !== undefined) return { ...tab, reveal };
            // A preview is not a second decision about the file: it is what a
            // click in the listing and the file's own address both resolve to,
            // and the address is re-applied moments after a reference opens the
            // file. Clearing here would take the region away from the reader
            // who just asked for it. Opening the file outright does clear it.
            if (tab.reveal === undefined || preview) return tab;
            const { reveal: _cleared, ...rest } = tab;
            return rest;
        };
        if (!restoring) recentTabRemember({ type: "file", groupId, path, fileKind: kind });
        const id = fileTabIdOf(groupId, path);
        const existing = fileTabs.find((tab) => tab.id === id);
        // Only the main content selects what it is showing. A file opening in
        // the panel is read beside the conversation, which stays on screen.
        if (placement === "main") {
            activeMainViewId = id;
            activeMainViewGroupId = undefined;
        } else if (activeMainViewId === id) {
            // The reader asked for this file beside the transcript, and it was
            // the main content's tab. It is one file, so it moves rather than
            // being copied, and the main content uncovers what it was over.
            activeMainViewId = undefined;
            displayedMainViewId = undefined;
        }
        // Whatever the panel was holding steps aside: the viewer is one slot.
        if (placement === "panel") panelFileTabClose(id);
        if (existing) {
            fileTabs = fileTabs.map((tab) => (tab.id === id ? revealApply(tab) : tab));
            if (existing.placement !== placement)
                fileTabs = fileTabs.map((tab) => (tab.id === id ? { ...tab, placement } : tab));
            const change = fileChangeFind(groupId, path);
            const revision = change?.revision ?? "";
            if (existing.kind !== kind) {
                fileTabs = fileTabs.map((tab) =>
                    tab.id === id
                        ? {
                              ...tab,
                              kind,
                              revision,
                              preview: preview && tab.preview,
                          }
                        : tab,
                );
                groupTabRemember(groupId, id);
                fileLoad(id, revision);
                return;
            }
            if (!preview && existing.preview)
                fileTabs = fileTabs.map((tab) =>
                    tab.id === id ? { ...tab, preview: false } : tab,
                );
            groupTabRemember(groupId, id);
            if (change && change.revision !== existing.revision) fileLoad(id, change.revision);
            else {
                fileReadyDisplay(id);
                recompute();
            }
            return;
        }

        const revision = fileChangeFind(groupId, path)?.revision ?? "";
        const presentationId = filePresentationIdNext();
        const cacheBaseKey = happyAgentReadyDocumentCacheBaseKey(groupId, path, kind, revision);
        const cached = readyDocumentCacheRead(cacheBaseKey)?.document;
        // An edit left unsaved here comes back with its file, which it keeps open.
        const aside = fileDraftsAside.get(id);
        fileDraftsAside.delete(id);
        const replaceable = preview && aside === undefined;
        let tab: HappyAgentFileTabSnapshot = {
            ...aside,
            id,
            groupId,
            path,
            kind,
            placement,
            preview: replaceable,
            ...(taskContextFile(path) ? { taskContext: true as const } : {}),
            ...(reveal === undefined ? {} : { reveal }),
            revision,
            presentationId,
            saving: false,
            document: cached ? { type: "ready", value: cached } : { type: "loading" },
            loading: cached === undefined,
            revalidating: false,
        };
        const replacedIndex =
            replaceable && placement === "main"
                ? fileTabs.findIndex(
                      (candidate) =>
                          candidate.groupId === groupId &&
                          candidate.preview &&
                          candidate.placement === "main",
                  )
                : -1;
        if (replacedIndex >= 0) {
            const replaced = fileTabs[replacedIndex]!;
            fileTabCacheStore(replaced);
            fileTabRelease(replaced.id);
            if (displayedMainViewId === replaced.id) {
                if (
                    replaced.displayedPresentationId !== undefined &&
                    replaced.displayedDocument !== undefined
                ) {
                    tab = {
                        ...tab,
                        displayedDocument: replaced.displayedDocument,
                        ...(replaced.displayedKind === undefined
                            ? {}
                            : { displayedKind: replaced.displayedKind }),
                        displayedPath: replaced.displayedPath ?? replaced.path,
                        displayedPresentationId: replaced.displayedPresentationId,
                    };
                    displayedMainViewId = tab.id;
                } else {
                    displayedMainViewId = undefined;
                }
            }
            fileTabs = fileTabs.map((candidate, index) =>
                index === replacedIndex ? tab : candidate,
            );
        } else {
            fileTabs = [...fileTabs, tab];
        }
        fileReadyDisplay(id);
        groupTabRemember(groupId, id);
        recompute();
        fileLoad(id, revision, presentationId);
    };

    /**
     * Puts one file of another workspace into the panel's viewer as a
     * read-only preview. It is read the way any tab is, but it is not one of
     * the addressed group's tabs: nothing remembers it, its kind is never
     * upgraded to a diff of a checkout the reader is not in, and the main
     * content is left alone.
     */
    const fileLinkTabOpen = (
        workspaceId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
        target: HappyAgentFileLinkTarget,
        selection?: HappyAgentFileLineRange,
    ): void => {
        // A linked preview has no diff face: what was linked is the file.
        const shown: HappyAgentFileTabKind = kind === "diff" ? "file" : kind;
        const reveal =
            selection === undefined
                ? undefined
                : { ...selection, requestId: (fileRevealRequests += 1) };
        const id = fileLinkTabIdOf(workspaceId, path);
        panelFileTabClose(id);
        const existing = fileTabs.find((tab) => tab.id === id);
        if (existing) {
            if (reveal !== undefined || existing.reveal !== undefined) {
                fileTabs = fileTabs.map((tab) => {
                    if (tab.id !== id) return tab;
                    if (reveal !== undefined) return { ...tab, reveal };
                    const { reveal: _cleared, ...rest } = tab;
                    return rest;
                });
            }
            recompute();
            return;
        }
        const presentationId = filePresentationIdNext();
        const cacheBaseKey = happyAgentReadyDocumentCacheBaseKey(workspaceId, path, shown, "");
        const cached = readyDocumentCacheRead(cacheBaseKey)?.document;
        fileTabs = [
            ...fileTabs,
            {
                id,
                groupId: workspaceId,
                path,
                kind: shown,
                placement: "panel",
                preview: true,
                linked: { target },
                ...(reveal === undefined ? {} : { reveal }),
                revision: "",
                presentationId,
                saving: false,
                document: cached ? { type: "ready", value: cached } : { type: "loading" },
                loading: cached === undefined,
                revalidating: false,
            },
        ];
        recompute();
        fileLoad(id, "", presentationId);
    };

    /** How many drawn shared tabs hold each task file, by its tab id. */
    const taskFileHolds = new Map<string, number>();
    /**
     * The region a reference asked a task's file to show, by its tab id, kept
     * until the shared tab drawing the file takes hold of it.
     */
    const taskFileReveals = new Map<string, HappyAgentFileTabSnapshot["reveal"]>();

    /** Shows `selection` in this viewer's view of a task's file, now or once it is drawn. */
    const taskFileRevealSet = (
        groupId: HappyAgentGroupId,
        path: string,
        selection: HappyAgentFileLineRange,
    ): void => {
        const id = taskFileTabIdOf(groupId, path);
        const reveal = { ...selection, requestId: (fileRevealRequests += 1) };
        if (!fileTabs.some((tab) => tab.id === id)) {
            taskFileReveals.set(id, reveal);
            return;
        }
        fileTabs = fileTabs.map((tab) => (tab.id === id ? { ...tab, reveal } : tab));
        recompute();
    };

    /** Reads a task's file for a shared tab drawing it; see `taskFileWatch`. */
    const taskFileTabHold = (
        groupId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
    ): string => {
        if (taskContextFile(path)) kind = fileKindResolve(groupId, path, kind);
        const id = taskFileTabIdOf(groupId, path);
        taskFileHolds.set(id, (taskFileHolds.get(id) ?? 0) + 1);
        const revision = fileChangeFind(groupId, path)?.revision ?? "";
        const existing = fileTabs.find((tab) => tab.id === id);
        const reveal = taskFileReveals.get(id);
        taskFileReveals.delete(id);
        if (existing) {
            if (existing.kind === kind && reveal === undefined) return id;
            fileTabs = fileTabs.map((tab) =>
                tab.id !== id
                    ? tab
                    : tab.kind === kind
                      ? { ...tab, reveal }
                      : { ...tab, kind, revision, ...(reveal === undefined ? {} : { reveal }) },
            );
            if (existing.kind === kind) recompute();
            else fileLoad(id, revision);
            return id;
        }
        const presentationId = filePresentationIdNext();
        const cacheBaseKey = happyAgentReadyDocumentCacheBaseKey(groupId, path, kind, revision);
        const cached = readyDocumentCacheRead(cacheBaseKey)?.document;
        fileTabs = [
            ...fileTabs,
            {
                id,
                groupId,
                path,
                kind,
                placement: "task",
                ...(taskContextFile(path) ? { taskContext: true as const } : {}),
                preview: false,
                ...(reveal === undefined ? {} : { reveal }),
                revision,
                presentationId,
                saving: false,
                document: cached ? { type: "ready", value: cached } : { type: "loading" },
                loading: cached === undefined,
                revalidating: false,
            },
        ];
        recompute();
        fileLoad(id, revision, presentationId);
        return id;
    };

    /** Lets go of one shared tab's hold on a task's file; the last one closes it. */
    const taskFileTabLetGo = (id: string): void => {
        const holds = (taskFileHolds.get(id) ?? 0) - 1;
        if (holds > 0) {
            taskFileHolds.set(id, holds);
            return;
        }
        taskFileHolds.delete(id);
        const held = fileTabs.find((tab) => tab.id === id);
        // A view let go only because it went out of sight takes it back when
        // shown again, so an unsaved edit, which the cache never keeps, stays
        // on the tab for it.
        if (!held || disposed || held.draft !== undefined) return;
        fileTabCacheStore(held);
        fileTabRelease(id);
        fileTabs = fileTabs.filter((tab) => tab.id !== id);
        recompute();
    };

    /**
     * Closes one file tab: its pending read is dropped, the strip forgets it,
     * and the group is left reading whatever the tab was covering — the next
     * file open in it, or the conversation behind them all.
     */
    /** Keeps the unsaved edit of a file tab that is going, for when its file opens again. */
    const fileDraftSetAside = ({ id, ...tab }: HappyAgentFileTabSnapshot): void => {
        if (fileTabUnsaved({ id, ...tab }))
            fileDraftsAside.set(id, { draft: tab.draft, draftHash: tab.draftHash });
    };

    /**
     * Empties the panel's viewer slot, keeping `except` if that is what is
     * already in it. The file's read stops and its parsed text goes to the
     * shared cache, so reopening it is immediate.
     */
    const panelFileTabClose = (except?: string): void => {
        const held = fileTabs.find((tab) => tab.placement === "panel" && tab.id !== except);
        if (!held) return;
        fileDraftSetAside(held);
        fileTabCacheStore(held);
        fileTabRelease(held.id);
        fileTabs = fileTabs.filter((tab) => tab.id !== held.id);
    };

    /**
     * Opens the whole change as one stream and selects it.
     *
     * The stream is built from the checkout's current changes and then read, so
     * selecting it a second time is only a selection — the files it already
     * holds are not read again.
     */
    const reviewTabOpen = (groupId: HappyAgentGroupId): void => {
        const id = reviewIdOf(groupId);
        activeMainViewId = id;
        activeMainViewGroupId = undefined;
        if (reviews.has(groupId)) {
            groupTabRemember(groupId, id);
            recompute();
            return;
        }
        reviews = new Map(reviews).set(groupId, {
            id,
            groupId,
            files: [],
            // What it is, is settled the moment the change's own counts are
            // read, which is the next thing that happens.
            presentation: "stream",
            drawn: false,
            collapsed: new Set(),
            viewed: new Set(),
            loading: true,
        });
        groupTabRemember(groupId, id);
        reviewReconcile(groupId, null);
        recompute();
    };

    const reviewTabClose = (groupId: HappyAgentGroupId): void => {
        const id = reviewIdOf(groupId);
        if (!reviews.has(groupId)) return;
        // Whatever is still in flight for it belongs to nothing now.
        reviewGenerations.set(id, (reviewGenerations.get(id) ?? 0) + 1);
        reviewReading.delete(groupId);
        const next = new Map(reviews);
        next.delete(groupId);
        reviews = next;
        if (activeMainViewId === id) activeMainViewId = undefined;
        if (displayedMainViewId === id) displayedMainViewId = undefined;
        recompute();
    };

    const fileDraftRevert = (tabId: string): void => {
        // Reverting leaves nothing to write back, so the reason the last
        // write failed is about text that no longer exists.
        fileTabs = fileTabs.map((tab) =>
            tab.id === tabId && !tab.saving && tab.draft !== undefined
                ? { ...tab, draft: undefined, draftHash: undefined, saveError: undefined }
                : tab,
        );
        recompute();
    };

    const fileCloseAsk = (tabId: string): boolean => {
        const tab = fileTabs.find((candidate) => candidate.id === tabId);
        // One being saved is not asked about: its edit is on its way, and is
        // put aside should the save fail.
        if (!tab || tab.saving || !fileTabUnsaved(tab)) return true;
        if (!fileDiscardAsked.some((asked) => asked.tabId === tabId))
            fileDiscardAsked = [...fileDiscardAsked, { tabId, path: tab.path }];
        recompute();
        return false;
    };

    const fileTabClose = (tabId: string): void => {
        const closing = fileTabs.find((tab) => tab.id === tabId);
        // A task's file is held by the shared tab drawing it, not closed here.
        if (!closing || closing.placement === "task") return;
        fileDraftSetAside(closing);
        fileTabCacheStore(closing);
        fileTabRelease(tabId);
        // The neighbours a closed tab can uncover are the ones beside it in its
        // own strip. Indexing the whole list would hand the main content a file
        // from another checkout, which the strip on screen does not even draw.
        const strip = fileTabs.filter(
            (tab) => tab.groupId === closing.groupId && tab.placement === "main",
        );
        const siblings = strip.filter((tab) => tab.id !== tabId);
        const among = Math.max(
            strip.findIndex((tab) => tab.id === tabId),
            0,
        );
        const next = siblings[Math.min(among, siblings.length - 1)];
        fileTabs = fileTabs.filter((tab) => tab.id !== tabId);
        if (activeMainViewId === tabId) {
            activeMainViewId = next?.id;
            activeMainViewGroupId = undefined;
        }
        if (displayedMainViewId === tabId) {
            displayedMainViewId = next?.id;
            if (
                next !== undefined &&
                next.displayedDocument === undefined &&
                closing.displayedPresentationId !== undefined &&
                closing.displayedDocument !== undefined
            )
                fileTabs = fileTabs.map((tab) =>
                    tab.id === next.id
                        ? {
                              ...tab,
                              displayedDocument: closing.displayedDocument,
                              ...(closing.displayedKind === undefined
                                  ? {}
                                  : { displayedKind: closing.displayedKind }),
                              displayedPath: closing.displayedPath ?? closing.path,
                              displayedPresentationId: closing.displayedPresentationId,
                          }
                        : tab,
                );
        }
        groupTabForget(closing.groupId, tabId);
        // What the closed tab uncovered in its own group: the next file
        // there, or the conversation behind it when the group is addressed.
        const uncovered =
            fileTabs.find((tab) => tab.id === activeMainViewId && tab.groupId === closing.groupId)
                ?.id ??
            (closing.groupId === addressedGroupId ? (activeMainViewId ?? openId) : undefined);
        groupTabRemember(closing.groupId, uncovered);
        recompute();
    };

    const fileTabsReconcile = (): void => {
        readyDocumentCacheReconcileGit();
        for (const tab of fileTabs) {
            // A linked preview is not a file of any checkout this catalog
            // reads changes for, whatever its workspace is.
            if (tab.linked) continue;
            const kind = fileKindResolve(tab.groupId, tab.path, tab.kind);
            const change = fileChangeFind(tab.groupId, tab.path);
            const revision = change?.revision ?? "";
            if (kind !== tab.kind) {
                fileTabs = fileTabs.map((candidate) =>
                    candidate.id === tab.id ? { ...candidate, kind, revision } : candidate,
                );
                fileLoad(tab.id, revision);
            } else if (revision !== tab.revision) {
                fileLoad(tab.id, revision);
            }
        }
    };

    /**
     * Runs an action against the open conversation's chat store, waiting for
     * acquisition when the reader got there first. Only the composer needs this:
     * it is on screen before the handle exists.
     */
    const withChatStore = <T>(run: (store: HappyAgentChatStore) => Promise<T>): Promise<T> => {
        if (chatStore) return run(chatStore);
        return chatArrival ? chatArrival.then(run) : noOpenConversation();
    };

    const releaseConversation = (): void => {
        mentionGeneration += 1;
        if (composer?.getState().voiceDraft)
            voiceComposers.set(composer.getState().scopeId as HappyAgentSessionId, composer);
        composer = undefined;
        unsubscribeChat?.();
        unsubscribeChat = undefined;
        chatStore = undefined;
        chatArrival = undefined;
        workspaceFilesCompute = undefined;
        handle?.[Symbol.dispose]();
        handle = undefined;
    };

    /*
     * The conversations left most recently, as they were last published: the
     * window keeps their views mounted out of sight, and these are what those
     * views show. Oldest first; a conversation left again moves to the end.
     *
     * A kept conversation holds no lease and follows nothing, so one streaming
     * out of sight costs nothing here; the connection keeps following it, and
     * opening it again reads it back from there. Until that read lands, the
     * snapshot kept for it stands in, so the view kept for it is never handed
     * an empty transcript in between.
     */
    const retention = happyAgentConversationRetentionNormalize(deps.conversationRetention);
    const retained = new Map<HappyAgentSessionId, HappyAgentConversationSnapshot>();
    /**
     * The tabs of either strip left most recently, of any group, oldest
     * first. A kept tab holds nothing here: its view keeps what it drew, its
     * terminal keeps running, and its artifact's own viewer keeps what it
     * read. A page is the exception that proves it: let go, it is closed.
     */
    const retainedTabs = new Set<string>();
    /**
     * Every kept view, conversations and tabs alike, the least recently left
     * first. They share one budget, so a heavy page lets an old transcript go
     * and the other way round.
     */
    const retainedOrder = new Set<string>();
    /** What each kept or shown view holds, as its host last measured it. */
    const viewSizes = new Map<string, number>();
    /**
     * The tabs on screen: the main content's, and the open panel's — one of
     * its tabs, or its artifact tab. Never kept.
     */
    let tabsOnScreen: ReadonlySet<string> = new Set();
    /** The open conversation's kept snapshot, standing in until its chat is read back. */
    let reopened: HappyAgentConversationSnapshot | undefined;
    const retainedListeners = new Set<() => void>();
    let retainedSnapshot: HappyAgentRetainedConversationsSnapshot = {
        conversationIds: [],
        mainTabIds: [],
        panelTabIds: [],
        panelArtifactGroupIds: [],
    };
    const browsersLiveListeners = new Set<() => void>();
    let browsersLiveSnapshot: { readonly browserTabs: HappyAgentPanelSnapshot["browserTabs"] } = {
        browserTabs: [],
    };

    /*
     * A kept tab is named by its tab id, and a group's panel artifact tab —
     * one per group, with no id of its own — by this key, which no tab id or
     * session id can be.
     */
    const panelArtifactGroups = new Map<string, HappyAgentGroupId>();
    const panelArtifactKey = (groupId: HappyAgentGroupId): string => {
        const key = `panel-artifact:${groupId}`;
        panelArtifactGroups.set(key, groupId);
        return key;
    };
    const panelArtifactGroupOf = (key: string): HappyAgentGroupId | undefined =>
        panelArtifactGroups.get(key);
    /** Whether the tab a key names is still open. */
    const tabKeyOpen = (key: string): boolean => {
        const groupId = panelArtifactGroupOf(key);
        return groupId === undefined
            ? panel.tabFind(key as HappyAgentPanelTabId) !== undefined
            : panel.artifactViewOf(groupId) !== undefined;
    };

    const idsSame = (left: readonly string[], right: readonly string[]): boolean =>
        left.length === right.length && left.every((id, index) => id === right[index]);

    /**
     * The pages a window keeps a live guest for: those on screen and those
     * kept. Every other page is closed until it is shown again.
     */
    const browsersLivePublish = (): void => {
        const all = panel.get().browserTabs;
        const live = all.filter((tab) => tabsOnScreen.has(tab.id) || retainedTabs.has(tab.id));
        const before = browsersLiveSnapshot.browserTabs;
        if (live.length === before.length && live.every((tab, index) => tab === before[index]))
            return;
        browsersLiveSnapshot = { browserTabs: live };
        for (const listener of browsersLiveListeners) listener();
    };

    const retainedPublish = (): void => {
        const conversationIds = [...retained.keys()].reverse();
        const mainTabIds: HappyAgentPanelTabId[] = [];
        const panelTabIds: HappyAgentPanelTabId[] = [];
        const panelArtifactGroupIds: HappyAgentGroupId[] = [];
        for (const key of [...retainedTabs].reverse()) {
            const groupId = panelArtifactGroupOf(key);
            if (groupId !== undefined) panelArtifactGroupIds.push(groupId);
            else
                (panel.tabFind(key as HappyAgentPanelTabId)?.tab.placement === "main"
                    ? mainTabIds
                    : panelTabIds
                ).push(key as HappyAgentPanelTabId);
        }
        browsersLivePublish();
        if (
            idsSame(conversationIds, retainedSnapshot.conversationIds) &&
            idsSame(mainTabIds, retainedSnapshot.mainTabIds) &&
            idsSame(panelTabIds, retainedSnapshot.panelTabIds) &&
            idsSame(panelArtifactGroupIds, retainedSnapshot.panelArtifactGroupIds)
        )
            return;
        retainedSnapshot = { conversationIds, mainTabIds, panelTabIds, panelArtifactGroupIds };
        for (const listener of retainedListeners) listener();
    };

    /** Lets one kept view go, a conversation or a tab. */
    const retainedRelease = (viewId: string): void => {
        if (viewId !== openId) conversationGroups.delete(viewId);
        retained.delete(viewId as HappyAgentSessionId);
        retainedTabs.delete(viewId);
        retainedOrder.delete(viewId);
        viewSizes.delete(viewId);
    };

    /** Marks a view as the most recently left. */
    const retainedOrderTouch = (viewId: string): void => {
        retainedOrder.delete(viewId);
        retainedOrder.add(viewId);
    };

    /** The group each open or kept conversation was read in, which is the group its view belongs to. */
    const conversationGroups = new Map<string, HappyAgentGroupId>();

    /** The group a kept or shown view belongs to. */
    const viewGroupOf = (viewId: string): HappyAgentGroupId | undefined =>
        panelArtifactGroupOf(viewId) ??
        panel.tabFind(viewId as HappyAgentPanelTabId)?.groupId ??
        conversationGroups.get(viewId);

    /**
     * Whether a view may be kept out of sight: only one of the group the
     * reader is in. A group the reader has left keeps nothing mounted; only
     * what is on screen is, and the budget is the open group's alone.
     */
    const viewKeepable = (viewId: string): boolean => {
        const groupId = viewGroupOf(viewId);
        return groupId === undefined || groupId === addressedGroupId;
    };

    /** Keeps the most recently left while they fit the count and the size; lets the rest go. */
    const retainedTrim = (): void => {
        let kept = 0;
        let size = 0;
        for (const viewId of [...retainedOrder].reverse()) {
            size += viewSizes.get(viewId) ?? 0;
            if (viewKeepable(viewId) && kept < retention.count && size <= retention.size) kept += 1;
            else retainedRelease(viewId);
        }
    };

    /**
     * The reader is leaving the group they are in: everything it kept out of
     * sight is let go — its transcripts, its artifacts, its pages, which
     * close — and what it shows now goes as it leaves the screen. Coming back
     * reads it all again, each switch held for its first frame.
     */
    const viewsLeave = (): void => {
        const groupId = addressedGroupId;
        if (groupId === undefined) return;
        let changed = false;
        for (const viewId of [...retainedOrder])
            if (viewGroupOf(viewId) === groupId) {
                retainedRelease(viewId);
                changed = true;
            }
        if (changed) retainedPublish();
    };

    /** What a tab's view weighs: a page never less than a heavy transcript. */
    const tabViewSize = (key: string, measured: number): number =>
        panel.tabFind(key as HappyAgentPanelTabId)?.tab.kind === "browser"
            ? Math.max(measured, HAPPY_AGENT_RETAINED_PAGE_SIZE)
            : measured;

    /** The tabs on screen now: the one the main content shows, and the open panel's. */
    const tabsShownFind = (): ReadonlySet<string> => {
        const shown = new Set<string>();
        const main =
            displayedMainViewId === undefined
                ? undefined
                : panel.tabFind(displayedMainViewId as HappyAgentPanelTabId);
        if (main?.tab.placement === "main") shown.add(main.tab.id);
        const side = panel.get();
        if (side.open) {
            if (
                side.activeViewId === "artifact" &&
                side.artifactView !== undefined &&
                addressedGroupId !== undefined
            )
                shown.add(panelArtifactKey(addressedGroupId));
            const tab = side.tabs.find(
                (candidate) =>
                    candidate.id === side.activeViewId && candidate.placement === "panel",
            );
            if (tab) shown.add(tab.id);
        }
        return shown;
    };

    /**
     * Follows the tabs of both strips into and out of the kept views: one
     * leaving the screen is kept, one arriving is taken back, and one closed
     * is let go. Runs with every recompute, after whatever moved them.
     */
    const retainedTabsFollow = (): void => {
        let changed = false;
        for (const key of retainedTabs)
            if (!tabKeyOpen(key)) {
                retainedRelease(key);
                changed = true;
            }
        const shown = tabsShownFind();
        let kept = false;
        for (const key of tabsOnScreen) {
            if (shown.has(key)) continue;
            if (retention.count > 0 && tabKeyOpen(key) && viewKeepable(key)) {
                retainedTabs.add(key);
                retainedOrderTouch(key);
                viewSizes.set(key, tabViewSize(key, viewSizes.get(key) ?? 0));
                kept = true;
            } else viewSizes.delete(key);
            changed = true;
        }
        for (const key of shown)
            if (retainedTabs.delete(key)) {
                retainedOrder.delete(key);
                changed = true;
            }
        if (!changed && [...shown].some((key) => !tabsOnScreen.has(key))) changed = true;
        tabsOnScreen = shown;
        if (kept) retainedTrim();
        // A page's own changes — its address, its network — reach its guest
        // through the live list even when nothing was kept or let go.
        if (changed) retainedPublish();
        else browsersLivePublish();
    };

    /** Records what one kept or shown tab's view holds, and lets go what no longer fits. */
    const tabViewSizeRecord = (key: string, size: number): void => {
        // A tab on screen is measured as it leaves, like a conversation.
        if (!tabsOnScreen.has(key) && !retainedTabs.has(key)) return;
        const measured = tabViewSize(key, Number.isFinite(size) ? Math.max(0, size) : 0);
        if (viewSizes.get(key) === measured) return;
        viewSizes.set(key, measured);
        if (!retainedTabs.has(key)) return;
        retainedTrim();
        retainedPublish();
    };

    /**
     * Keeps a conversation being left, as it was last published. Only one whose
     * transcript had arrived, and that the reader can go back to through the
     * list, is worth a view; anything else is let go as it always was.
     */
    const retainedAdd = (conversationId: HappyAgentSessionId): void => {
        const left =
            conversation.type === "ready" && conversation.value.conversationId === conversationId
                ? conversation.value
                : undefined;
        if (
            retention.count === 0 ||
            left === undefined ||
            !left.ready ||
            conversationSummaryFind(conversationId) === undefined ||
            !viewKeepable(conversationId)
        ) {
            viewSizes.delete(conversationId);
            conversationGroups.delete(conversationId);
            return;
        }
        retained.delete(conversationId);
        retainedOrderTouch(conversationId);
        // Scroll reports deliberately do not republish the active snapshot.
        // Capture its latest position as it leaves, so a stand-in mounted
        // after its DOM was evicted restores the reader's last actual place.
        const scrollPosition = scrollPositions.get(conversationId);
        retained.set(
            conversationId,
            scrollPosition === undefined ? left : { ...left, scrollPosition },
        );
        retainedTrim();
        retainedPublish();
    };

    /** The open draft's composer, if it is the draft named. */
    const composerLive = (scopeId: string): ComposerStore | undefined => {
        const live = groupComposer ?? composer;
        return live?.getState().scopeId === scopeId ? live : undefined;
    };

    /** Takes a kept conversation back to be opened again, if it is kept. */
    const retainedTake = (
        conversationId: HappyAgentSessionId,
    ): HappyAgentConversationSnapshot | undefined => {
        const kept = retained.get(conversationId);
        if (!kept) return undefined;
        retained.delete(conversationId);
        retainedOrder.delete(conversationId);
        retainedPublish();
        return conversationTracesFold(kept);
    };

    /** Lets go of kept conversations the list no longer has: archived, or gone. */
    const retainedListApply = (): void => {
        const before = retained.size;
        for (const conversationId of [...retained.keys()])
            if (conversationSummaryFind(conversationId) === undefined)
                retainedRelease(conversationId);
        if (retained.size !== before) retainedPublish();
    };

    const retainedClear = (): void => {
        retained.clear();
        retainedTabs.clear();
        retainedOrder.clear();
        viewSizes.clear();
        reopened = undefined;
        retainedPublish();
    };

    const browsersLive: HappyAgentBrowsersLiveStore = {
        get: () => browsersLiveSnapshot,
        subscribe(listener) {
            browsersLiveListeners.add(listener);
            return () => {
                browsersLiveListeners.delete(listener);
            };
        },
    };

    const conversationsRetained: HappyAgentRetainedConversationsStore = {
        get: () => retainedSnapshot,
        subscribe(listener) {
            retainedListeners.add(listener);
            return () => {
                retainedListeners.delete(listener);
            };
        },
    };

    /**
     * Runs one composer submission and reports its outcome back to the composer
     * that produced it. The target is passed in rather than read from the
     * current one: the group composer and the conversation composer both submit,
     * and the group's first message creates and opens a session, so by the time
     * it settles the composer it came from is no longer the current one.
     */
    const submitting = (
        target: ComposerStore | undefined,
        revision: number,
        run: () => Promise<void>,
        submittedAttachments: readonly ComposerAttachment[] = [],
        settled?: () => void,
    ): void => {
        void run().then(
            () => {
                target?.getState().composerInput({ type: "submissionConfirmed", revision });
                const retained = new Set(
                    target?.getState().attachments.map((attachment) => attachment.id) ?? [],
                );
                for (const attachment of submittedAttachments)
                    if (!retained.has(attachment.id)) attachmentRelease(attachment);
                settled?.();
                fileCommentsProject();
            },
            (error: unknown) => {
                target?.getState().composerInput({
                    type: "submissionFailed",
                    revision,
                    error: happyAgentUserError(error),
                });
                settled?.();
                fileCommentsProject();
            },
        );
    };

    const commandRun = (
        target: ComposerStore,
        commandId: string,
        argumentsValue: string | undefined,
        revision: number | undefined,
    ): void => {
        const run = () =>
            withChatStore((store) => {
                const provided = store
                    .get()
                    .slashCommands.find((command) => command.name === commandId);
                if (provided !== undefined) {
                    if (argumentsValue !== undefined && !provided.hasArguments)
                        return Promise.reject(
                            new Error(
                                t().desktop.workspace.commandNoArguments({ command: commandId }),
                            ),
                        );
                    return writeGuard(openGroupConversationRefusal(), () =>
                        store.slashCommandInvoke(provided, argumentsValue),
                    );
                }
                if (argumentsValue !== undefined)
                    return Promise.reject(
                        new Error(t().desktop.workspace.commandNoArguments({ command: commandId })),
                    );
                switch (commandId) {
                    case "abort":
                        return store.runAbort();
                    case "usage":
                        panel.usageSelect();
                        return Promise.resolve();
                    case "tasks":
                    case "agents":
                    case "goal":
                        store.activityPanelShow();
                        panel.activitySelect("threads");
                        return Promise.resolve();
                    // Terminals are listed with the computer they run on, and
                    // in Threads for a chat that has no Compute section.
                    case "ps":
                        store.activityPanelShow();
                        panel.activitySelect("compute");
                        return Promise.resolve();
                    default:
                        return Promise.reject(
                            new Error(t().desktop.workspace.commandGone({ command: commandId })),
                        );
                }
            });
        if (revision === undefined) void run().catch(() => undefined);
        else submitting(target, revision, run);
    };

    /**
     * Answers how the turn should name one attachment, placing it first only
     * when it has to be placed at all.
     *
     * A file the agent can already open is named where it lies. Nothing is read,
     * encoded, or written, so its size stops being a question and the checkout
     * stays as the reader left it — a video dropped on a chat does not become an
     * untracked file at the top of their repository.
     *
     * Only a file that exists nowhere but the browser, or work happening
     * somewhere the reader's disk is not, falls back to carrying the bytes into
     * the checkout. That route keeps its own ceiling, because it is the route
     * the ceiling was always about.
     */
    const attachmentReferenceOf = async (
        groupId: HappyAgentGroupId,
        attachment: Extract<ComposerAttachment, { kind: "workspaceFile" }>,
    ): Promise<string> => {
        if (
            attachment.sourcePath !== undefined &&
            (await client.attachmentSourceReachable(groupId, attachment.sourcePath))
        )
            return attachment.sourcePath;
        const data = await happyAgentWorkspaceAttachmentData(attachment);
        return `./${(await client.attachmentWrite(groupId, attachment.name, data)).path}`;
    };

    /** A file chosen on disk may change or disappear after the user sends it.
     * Keep a byte snapshot, with no host path, object URL or compression handle.
     * Reading a stream into a Blob lets Chromium spool large files to disk. */
    const cloudUploadsPrepare = async (
        attachments: readonly ComposerAttachment[],
    ): Promise<readonly HappyCloudAttachmentFile[]> => {
        attachmentsValidate(attachments);
        const uploads: HappyCloudAttachmentFile[] = [];
        const count = attachments.filter(
            (attachment) =>
                attachment.kind === "workspaceFile" || attachment.kind === "inlineImage",
        ).length;
        if (count > HAPPY_CLOUD_MESSAGE_MAX_FILES)
            throw new UserError(
                t().desktop.attachments.maxFiles({ count: String(HAPPY_CLOUD_MESSAGE_MAX_FILES) }),
                "attachment_unsupported",
            );
        for (const attachment of attachments) {
            if (attachment.kind !== "workspaceFile") continue;
            const compressed = await attachment.compression?.result;
            const { name, mediaType, size, file } = compressed
                ? {
                      name: compressed.name,
                      mediaType: compressed.type,
                      size: compressed.size,
                      file: compressed,
                  }
                : attachment;
            happyCloudAttachmentValidate({ name, mediaType, size, file });
            const bytes = await new Response(file.stream()).blob();
            if (bytes.size !== size)
                throw new UserError(t().desktop.attachments.changed, "attachment_failed");
            uploads.push({ name, mediaType, size, file: bytes });
        }
        return uploads;
    };

    /**
     * Names a draft's non-image attachments for the turn, placing the ones that
     * need placing. They are handled one at a time: their order in the draft is
     * the order they take names in, and two copies racing for the same name in
     * the checkout would settle it by luck. A failure fails the send, which is
     * the only place a reader is looking.
     */
    const attachmentsPlace = async (
        groupId: HappyAgentGroupId,
        sessionId: HappyAgentSessionId | undefined,
        text: string,
        attachments: readonly ComposerAttachment[],
    ): Promise<{ readonly text: string; readonly files: readonly HappyCloudFileBlock[] }> => {
        attachmentsValidate(attachments);
        const upload = client.attachmentUpload;
        if (upload) {
            // A Happy Cloud conversation keeps its files itself: each goes to
            // the server and the message names it, so nothing is copied into a
            // checkout and the text stays as it was written.
            const count = attachments.filter(
                (attachment) => attachment.kind === "workspaceFile",
            ).length;
            if (count > HAPPY_CLOUD_MESSAGE_MAX_FILES)
                throw new UserError(
                    t().desktop.attachments.maxFiles({
                        count: String(HAPPY_CLOUD_MESSAGE_MAX_FILES),
                    }),
                    "attachment_unsupported",
                );
            const files: HappyCloudFileBlock[] = [];
            for (const attachment of attachments) {
                if (attachment.kind !== "workspaceFile") continue;
                if (sessionId === undefined)
                    throw new UserError(
                        t().desktop.attachments.cloudChatOnly,
                        "attachment_unsupported",
                    );
                // A large video goes as the smaller copy made of it since it
                // was attached, so the send waits for that copy first.
                const file = await attachment.compression?.result;
                files.push(
                    await upload(
                        sessionId,
                        file === undefined
                            ? attachment
                            : { name: file.name, mediaType: file.type, size: file.size, file },
                    ),
                );
            }
            return {
                text: happyAgentMessageTextOf(text, attachments),
                files,
            };
        }
        const paths: string[] = [];
        for (const attachment of attachments) {
            if (attachment.kind !== "workspaceFile") continue;
            // A file copied beside the message lands on disk, which the message
            // itself does not: a workspace whose checkout is still being
            // prepared takes the sentence but has nowhere to put the file. The
            // refusal is raised here rather than swallowed so the composer keeps
            // the draft and its attachments for another attempt.
            const refusal = groupWorkRefusalFind(groupId, sessionId);
            if (refusal) throw new Error(refusal);
            paths.push(await attachmentReferenceOf(groupId, attachment));
        }
        return {
            text: happyAgentAttachmentTextAppend(happyAgentMessageTextOf(text, attachments), paths),
            files: [],
        };
    };

    /**
     * What is attached to each group's unsent draft. Unlike the text it is not
     * written to the host's storage: the bytes of a screenshot are not something
     * to keep on disk on the chance that somebody comes back to the sentence
     * they were writing. It outlives the composer rather than the window, so
     * looking at another project and returning finds the draft as it was left.
     */
    const groupAttachments = new Map<HappyAgentGroupId, readonly ComposerAttachment[]>();

    /** The same, for a conversation whose composer is rebuilt when it is reopened. */
    const conversationAttachments = new Map<HappyAgentSessionId, readonly ComposerAttachment[]>();

    // An upload belongs to this composer across navigation. Reopening its chat
    // must show the same pending draft, rather than permit a duplicate send.
    const composerSubmissions = new Map<
        HappyAgentSessionId | HappyAgentGroupId,
        { readonly composer: ComposerStore; pending: number }
    >();

    /**
     * Words carried into a conversation this window has not opened yet, for
     * the composer it will be given on arrival. The host is told the same
     * words, and its copy is what every later visit reads; this one is read
     * exactly once, by the first composer, so that composer opens holding
     * them rather than empty until the host's copy arrives.
     */
    const conversationDraftTexts = new Map<HappyAgentSessionId, string>();
    // Retain the owning composer, not a mirrored draft. Never persisted or shared with another window.
    const voiceComposers = new Map<HappyAgentSessionId, ComposerStore>();

    /** Quotes whose message is being handed over and has not yet left. */
    const quotesSending = new Set<string>();

    /**
     * Remembers what a draft holds. Files stay for the window's life. Quotes
     * and the message it forwards or answers are words rather than bytes, so
     * the host's storage keeps them too, and a window that closes or crashes
     * mid-thought gets them back; quotes on their way out stay written down
     * until their message has left.
     */
    const attachmentsRemember = <Key extends string>(
        held: Map<Key, readonly ComposerAttachment[]>,
        key: Key,
        target: ComposerStore,
    ): void => {
        const files: ComposerAttachment[] = [];
        const quotes = (client.memory.quoteDraftRead(key) ?? []).filter((quote) =>
            quotesSending.has(quote.id),
        );
        for (const attachment of target.getState().attachments) {
            if (attachment.kind === "messageQuote") {
                const { kind: _kind, ...quote } = attachment;
                if (!quotesSending.has(quote.id)) quotes.push(quote);
            }
            // The notes are not held here. They belong to the checkout's review and
            // are written into whichever draft is addressing it, so keeping a copy
            // per conversation would hand the same notes to two drafts at once.
            else if (attachment.kind !== "reviewComments") files.push(attachment);
        }
        if (files.length === 0) held.delete(key);
        else held.set(key, files);
        client.memory.quoteDraftWrite(key, quotes);
        client.memory.carriedDraftWrite(key, files.find(composerCarriedMessageIs));
    };

    /**
     * What this window last left a draft holding, quotes apart; before it held
     * anything, the message the draft forwarded or answered before a restart.
     */
    const attachmentsHeld = <Key extends string>(
        held: Map<Key, readonly ComposerAttachment[]>,
        key: Key,
    ): readonly ComposerAttachment[] => {
        const kept = held.get(key);
        if (kept) return kept;
        const carried = client.memory.carriedDraftRead(key);
        return carried ? [{ ...carried, id: `attachment:${++attachmentSequence}` }] : [];
    };

    /** What a draft starts holding: what it was last left holding. */
    const attachmentsRecall = <Key extends string>(
        held: Map<Key, readonly ComposerAttachment[]>,
        key: Key,
    ): readonly ComposerAttachment[] => [
        ...attachmentsHeld(held, key),
        ...(client.memory.quoteDraftRead(key) ?? []).flatMap((quote) =>
            quotesSending.has(quote.id) ? [] : [{ ...quote, kind: "messageQuote" as const }],
        ),
    ];

    /** A sent message's quotes are forgotten once it has left, or been refused. */
    const quotesSendSettle = (key: string, quoteIds: readonly string[]): void => {
        for (const id of quoteIds) quotesSending.delete(id);
        const record = client.memory.quoteDraftRead(key) ?? [];
        const kept = record.filter((quote) => !quoteIds.includes(quote.id));
        if (kept.length !== record.length) client.memory.quoteDraftWrite(key, kept);
    };

    /**
     * Attaches picked, dropped, or pasted files to one composer's draft. Every
     * composer here takes files the same way, whichever conversation — or
     * conversation to be — it writes into.
     */
    const filesAttach = (target: ComposerStore, files: readonly File[]): void => {
        for (const file of files) {
            const id = `attachment:${++attachmentSequence}`;
            // Asked for now, while the browser still has the object the host
            // can answer about, and kept with the draft: the send that needs
            // it may be minutes later and in another surface.
            const sourcePath = client.attachmentSourcePath(file);
            const attachment = happyAgentComposerAttachmentCreate(
                id,
                file,
                sourcePath,
                client.attachmentUpload === undefined,
            );
            target.getState().attachmentAdd(compressions?.attach(attachment) ?? attachment);
        }
    };

    /** Attaches files as they arrived, then whatever a paste of them left out. */
    const attachmentsAddTo = (
        target: ComposerStore,
        files: readonly File[],
        origin: HappyAgentAttachmentsOrigin,
        accepting: () => boolean,
    ): void => {
        filesAttach(target, files);
        if (origin !== "pasted") return;
        // The browser's paste may have carried only part of what was copied.
        // The rest follows once the host has read it, and only into a draft
        // that is still the one being written and still takes files.
        void client
            .pastedFilesMissing(files)
            .then((missing) => {
                if (missing.length > 0 && accepting()) filesAttach(target, missing);
            })
            .catch(() => undefined);
    };

    /** Takes one attachment out of a composer's draft, letting go of its preview. */
    const attachmentRemoveFrom = (target: ComposerStore, attachmentId: string): void => {
        const attachment = target
            .getState()
            .attachments.find((candidate) => candidate.id === attachmentId);
        target.getState().attachmentRemove(attachmentId);
        if (attachment) attachmentRelease(attachment);
    };

    /**
     * Puts attachments into a conversation's draft: into its composer when that
     * is live, otherwise held for the composer built when it is opened. The
     * open case adds rather than replaces, so what the reader has attached
     * since is kept beside what arrives.
     */
    const conversationAttachmentsCarry = (
        conversationId: HappyAgentSessionId,
        attachments: readonly ComposerAttachment[],
    ): void => {
        if (attachments.length === 0) return;
        if (conversationId === openId && composer) {
            for (const attachment of attachments) composer.getState().attachmentAdd(attachment);
            return;
        }
        const carries = attachments.some(composerCarriedMessageIs);
        conversationAttachments.set(conversationId, [
            // A draft forwards or answers one message, the newest.
            ...attachmentsHeld(conversationAttachments, conversationId).filter(
                (attachment) => !carries || !composerCarriedMessageIs(attachment),
            ),
            ...attachments,
        ]);
        if (carries)
            client.memory.carriedDraftWrite(
                conversationId,
                attachments.find(composerCarriedMessageIs),
            );
    };

    /**
     * The checkout one conversation runs in. Attachments land there and mentions
     * are searched there, and both are properties of the directory rather than
     * of the agent: a subagent addressed on its own still belongs to the project
     * it was delegated inside, which is the group the reader has open.
     */
    const conversationGroupId = (
        conversationId: HappyAgentSessionId,
    ): HappyAgentGroupId | undefined => {
        const snapshot = list.get();
        const bot = snapshot.bots.find((entry) => entry.conversation.id === conversationId);
        if (bot) return bot.workspaceId;
        const task = snapshot.tasks.find((entry) => entry.conversation.id === conversationId);
        if (task) return task.workspaceId;
        // A task the reader has not joined, opened from search.
        const unjoined = snapshot.taskDirectory.find(
            (entry) => entry.conversation.id === conversationId,
        );
        if (unjoined) return unjoined.workspaceId;
        const subtask = happyAgentBotSubtasks([...snapshot.bots, ...snapshot.tasks]).find(
            (entry) => entry.conversation.id === conversationId,
        );
        if (subtask) return subtask.workspaceId;
        const projects = snapshot.projects;
        if (projects.type === "ready")
            for (const project of projects.value) {
                if (project.conversations.some((summary) => summary.id === conversationId))
                    return project.id;
                for (const worktree of project.worktrees)
                    if (worktree.conversations.some((summary) => summary.id === conversationId))
                        return worktree.id;
            }
        // A Surface chat's workspace answers here too, and refuses every
        // conversation but its own agent's when asked whether it may be sent to.
        return addressedGroupId;
    };

    /**
     * The layout the chat `chatId` draws as its own, a task's or a subtask's,
     * where it keeps one (on Happy Cloud); `groupId`, when given, is the folder
     * the chat is open in.
     */
    const layoutOwnerFind = (
        chatId: HappyAgentSessionId,
        groupId?: HappyAgentGroupId,
    ): HappyAgentLayoutOwner | undefined => {
        const { bots, tasks, taskDirectory, tasksArchived } = list.get();
        const owns = (entry: HappyAgentTask | HappyAgentBotSubtask): boolean =>
            entry.layout !== undefined &&
            entry.conversation.id === chatId &&
            (groupId === undefined || entry.workspaceId === groupId);
        const task =
            [...tasks, ...taskDirectory].find(owns) ??
            // An archived task that holds something still shows it, its conversation beside it.
            tasksArchived.find((entry) => owns(entry) && taskContentOf(entry) !== undefined);
        if (task !== undefined) return { kind: "task", task };
        const subtask = happyAgentBotSubtasks([...bots, ...tasks, ...taskDirectory]).find(owns);
        return subtask === undefined ? undefined : { kind: "subtask", subtask };
    };

    /**
     * The layout of what is addressed: the conversation's own, and a project's
     * while its reader's agent there is still being made, so the window stands
     * the same once it is.
     */
    const layoutOwnerAddressed = (
        conversationId: HappyAgentSessionId | undefined,
        groupId: HappyAgentGroupId,
    ): HappyAgentLayoutOwner | undefined => {
        const chatId =
            conversationId ??
            (teamProjectFind(groupId)?.conversation.id as HappyAgentSessionId | undefined);
        return chatId === undefined ? undefined : layoutOwnerFind(chatId, groupId);
    };

    const contents = client.taskContents();
    /** What a task holds that is shown here. */
    const taskContentOf = (task: HappyAgentTask): HappyAgentTaskContent | undefined => {
        const content = contents && happyAgentTaskContentShown(task.about, contents.get());
        // A project holds nothing beside its agents' conversations.
        return content?.kind === "project" ? undefined : content;
    };
    const taskContentOpenOf = (
        owner: HappyAgentLayoutOwner | undefined,
    ): HappyAgentTaskContent | undefined =>
        owner?.kind === "task" ? taskContentOf(owner.task) : undefined;
    /** The project a group is, where the server shows projects. */
    const teamProjectFind = (groupId: HappyAgentGroupId): HappyAgentTask | undefined => {
        const { tasks, taskDirectory } = list.get();
        const shown = contents?.get();
        if (shown === undefined) return undefined;
        return [...tasks, ...taskDirectory].find(
            (task) =>
                task.workspaceId === groupId &&
                happyAgentTaskContentShown(task.about, shown)?.kind === "project",
        );
    };

    /** Tells the panel which projects have an Overview, from the first project opened on. */
    let overviewsStop: (() => void) | undefined;
    const panelScopeApply = (
        conversationId: HappyAgentSessionId | undefined,
        terminalRefusal: string | undefined,
        owner: HappyAgentLayoutOwner | undefined,
    ): void => {
        const layout = owner === undefined ? undefined : happyAgentLayoutOwnerEntry(owner).layout;
        const project =
            addressedGroupId === undefined ? undefined : teamProjectFind(addressedGroupId);
        if (project !== undefined && !disposed)
            overviewsStop ??= client
                .teamProjects()
                ?.overviewsFollow((taskId, has) => panel.taskProjectOverviewApply(taskId, has));
        panel.scopeApply(
            addressedGroupId,
            conversationId,
            terminalRefusal,
            layout?.kind === "split"
                ? { active: layout.side.active, collapsed: layout.sideCollapsed, size: layout.size }
                : owner === undefined
                  ? undefined
                  : null,
            taskContentOpenOf(owner) !== undefined,
            project?.id,
        );
    };

    /** The owner already published while it says the same, so the snapshot keeps its identity. */
    const layoutOwnerPreserve = (
        previous: HappyAgentLayoutOwner | undefined,
        next: HappyAgentLayoutOwner | undefined,
    ): HappyAgentLayoutOwner | undefined =>
        previous !== undefined && next !== undefined && deepEqual(previous, next) ? previous : next;

    const conversationSummaryFind = (
        conversationId: HappyAgentSessionId,
    ): ConversationSummary | undefined => {
        const listSnapshot = list.get();
        // A bot's one conversation is listed on the bot rather than under a
        // project, so it is looked for there first — it is the only row a bot's
        // chat could be, and the loop below would never reach it.
        const bot = listSnapshot.bots.find((entry) => entry.conversation.id === conversationId);
        if (bot) return bot.conversation;
        const task = listSnapshot.tasks.find((entry) => entry.conversation.id === conversationId);
        if (task) return task.conversation;
        const subtask = happyAgentBotSubtasks([...listSnapshot.bots, ...listSnapshot.tasks]).find(
            (entry) => entry.conversation.id === conversationId,
        );
        if (subtask) return subtask.conversation;
        // A task the reader has not joined, opened from search.
        const unjoined = listSnapshot.taskDirectory.find(
            (entry) => entry.conversation.id === conversationId,
        );
        if (unjoined) return unjoined.conversation;
        const archived = listSnapshot.tasksArchived.find(
            (entry) => entry.conversation.id === conversationId,
        );
        if (archived) return archived.conversation;
        const projects = listSnapshot.projects;
        if (projects.type !== "ready") return undefined;
        for (const project of projects.value) {
            const direct = project.conversations.find((summary) => summary.id === conversationId);
            if (direct) return direct;
            for (const worktree of project.worktrees) {
                const found = worktree.conversations.find(
                    (summary) => summary.id === conversationId,
                );
                if (found) return found;
            }
        }
        return undefined;
    };

    type MentionAnswerInput = {
        readonly target: ComposerStore;
        readonly query: string;
        readonly trigger: ComposerMentionTrigger;
        readonly groupId: HappyAgentGroupId | undefined;
        readonly conversationId?: HappyAgentSessionId;
        readonly present?: ReadonlySet<string>;
        readonly current: () => boolean;
    };
    /**
     * The composers with an `@` token open, each holding the lists it names
     * read and followed, with the token it last answered: a list that
     * changes answers it again.
     */
    const mentionHolds = new Map<
        ComposerStore,
        { readonly release: () => void; input: MentionAnswerInput }
    >();
    /** Lets go of the lists a composer's `@` token held, once it has none. */
    const mentionRelease = (target: ComposerStore): void => {
        mentionHolds.get(target)?.release();
        mentionHolds.delete(target);
    };
    /**
     * Answers an `@` token with what the client holds, the shared list every
     * `@` picker offers (`happyAgentMentionPlaces`), the files already found
     * for it standing after them.
     */
    const mentionPlacesAnswer = (input: MentionAnswerInput): readonly ComposerMention[] => {
        const { target, query, trigger } = input;
        const places = happyAgentMentionPlaces({
            query,
            lists: client.mentionSources().get(),
            ...(input.conversationId === undefined ? {} : { conversationId: input.conversationId }),
            ...(input.present === undefined ? {} : { present: input.present }),
        });
        const needle = query.toLowerCase();
        const filesStanding = target
            .getState()
            .mentionCandidates.filter(
                (candidate) =>
                    candidate.subject.kind === "file" &&
                    candidate.label.toLowerCase().includes(needle),
            );
        if (places.length > 0 || input.groupId === undefined)
            target.getState().composerInput({
                type: "mentionCandidatesReconciled",
                query,
                trigger,
                candidates: [...places, ...filesStanding],
            });
        return places;
    };

    /**
     * Answers one composer's `@` or `#` token. A `#` names the reader's
     * channels, held here. The people, chats, artifacts, Spaces, and
     * Surfaces an `@` names are held here too, so they answer at once, and
     * again as their lists are read; the files the token still names stand
     * beside them until the search of the group the draft is written in
     * answers. A draft with no group yet names no files. `current` is
     * whether the composer still wants this token answered.
     */
    const mentionAnswer = (input: MentionAnswerInput): void => {
        const { target, query, trigger } = input;
        if (trigger === "#") {
            mentionRelease(target);
            const messaging = client.messaging();
            const answer = (): void =>
                target.getState().composerInput({
                    type: "mentionCandidatesReconciled",
                    query,
                    trigger,
                    candidates: happyAgentChannelMentionPlaces({
                        query,
                        messaging: messaging?.get(),
                    }),
                });
            answer();
            if (messaging === undefined) return;
            // The server's public channels answer again once they are first read.
            if (messaging.get().channelsPublic === undefined) {
                const release = messaging.subscribe(() => {
                    if (!input.current()) release();
                    else if (messaging.get().channelsPublic !== undefined) {
                        release();
                        answer();
                    }
                });
            }
            messaging.channelsPublicRead();
            return;
        }
        const held = mentionHolds.get(target);
        if (held) held.input = input;
        else {
            const hold: { readonly release: () => void; input: MentionAnswerInput } = {
                input,
                release: client.mentionSources().hold(() => {
                    if (hold.input.current()) mentionPlacesAnswer(hold.input);
                    else mentionRelease(target);
                }),
            };
            mentionHolds.set(target, hold);
        }
        const places = mentionPlacesAnswer(input);
        const group = input.groupId;
        if (!group) return;
        void client.filesSearch(group, query, MENTION_LIMIT).then(
            (files: readonly HappyAgentFileSearchResult[]) => {
                if (!input.current()) return;
                target.getState().composerInput({
                    type: "mentionCandidatesReconciled",
                    query,
                    trigger,
                    candidates: [
                        ...places,
                        ...files.map((file) => ({
                            id: `file:${file.path}`,
                            label: file.path,
                            subject: { kind: "file" as const },
                            insertion: `@${file.path}`,
                        })),
                    ],
                });
            },
            () => undefined,
        );
    };

    const composerCreate = (conversationId: HappyAgentSessionId): ComposerStore => {
        const submittingComposer = composerSubmissions.get(conversationId)?.composer;
        if (submittingComposer) return submittingComposer;
        const retainedVoice = voiceComposers.get(conversationId);
        if (retainedVoice) {
            voiceComposers.delete(conversationId);
            return retainedVoice;
        }
        const carriedText = conversationDraftTexts.get(conversationId);
        conversationDraftTexts.delete(conversationId);
        const created: ComposerStore = composerStoreCreate(conversationId, {
            capabilities: {
                shellMode: false,
                commands: happyAgentComposerCommands(),
                mentions: true,
            },
            ...(carriedText === undefined ? {} : { text: carriedText }),
            attachments: [
                ...attachmentsRecall(conversationAttachments, conversationId),
                ...fileCommentsAttachments(),
            ],
            output: (event) => {
                switch (event.type) {
                    case "attachmentRemoved":
                        fileCommentsDrop(event.attachmentId);
                        attachmentsRemember(conversationAttachments, conversationId, created);
                        return;
                    case "attachmentAdded":
                    case "quoteCommentUpdated":
                        attachmentsRemember(conversationAttachments, conversationId, created);
                        return;
                    case "textUpdated":
                        if (
                            created.getState().voiceDraft ||
                            // What is written beside a message still being sent is
                            // stored once that message is out of the draft.
                            composerHeldDraft(created.getState().submission)
                        )
                            return;
                        void withAddressedChat(conversationId, (store) =>
                            store.draftSet(event.text, nextDraftUpdatedAt(), draftOrigin),
                        ).catch(() => undefined);
                        return;
                    case "textSubmitted":
                        if (created.getState().voiceDraft) {
                            submitting(created, event.revision, async () => {
                                if (openId !== conversationId || composer !== created)
                                    throw new Error(
                                        "Return to this conversation to send the voice draft.",
                                    );
                                const refusal = sessionConversationRefusal(conversationId);
                                if (refusal) throw new Error(refusal);
                                if (event.attachments.length > 0)
                                    throw new Error(
                                        "Remove attachments before sending a voice draft.",
                                    );
                                const target = chatStore;
                                const state = target?.get();
                                if (!target || state?.session.type !== "ready")
                                    throw new Error("The conversation is not ready.");
                                const steering = state.runStatus === "running";
                                await target.voiceMessageSendConfirmed(
                                    event.text,
                                    state.session.value.permissionMode,
                                );
                                activityRecord({
                                    kind: "messageSent",
                                    ...activityAddress(conversationId),
                                    source: "voice",
                                    model: activityModel(state.session.value),
                                    hasAttachment: false,
                                    steering,
                                });
                            });
                            return;
                        }
                        const submission = composerSubmissions.get(conversationId) ?? {
                            composer: created,
                            pending: 0,
                        };
                        const group = conversationGroupId(conversationId);
                        submission.pending += 1;
                        composerSubmissions.set(conversationId, submission);
                        // A conversation opens with its first message, so the message
                        // stays in the composer until the host took it. Later ones are
                        // queued on this device and leave at once.
                        const opening =
                            (openId !== conversationId ||
                                chatStore === undefined ||
                                (chatStore.get().entries.length === 0 &&
                                    chatStore.get().runStatus === "idle")) &&
                            !event.attachments.some(composerCarriedMessageIs);
                        if (opening)
                            created.getState().composerInput({
                                type: "submissionHeld",
                                revision: event.revision,
                            });
                        const confirm = (): void => {
                            created.getState().composerInput({
                                type: "submissionConfirmed",
                                revision: event.revision,
                            });
                        };
                        submitting(
                            created,
                            event.revision,
                            () =>
                                withLeasedChat(conversationId, async (store) => {
                                    if (!group)
                                        throw new Error(
                                            "That conversation is no longer in a project.",
                                        );
                                    const refusal = groupConversationRefusalFind(
                                        group,
                                        conversationId,
                                    );
                                    if (refusal) throw new Error(refusal);
                                    const images = await happyAgentImageInputsOf(event.attachments);
                                    const uploads =
                                        client.happyCloud === true &&
                                        event.attachments.some(
                                            (attachment) => attachment.kind === "workspaceFile",
                                        )
                                            ? await cloudUploadsPrepare(event.attachments)
                                            : undefined;
                                    const { text, files } = uploads
                                        ? {
                                              text: happyAgentMessageTextOf(
                                                  event.text,
                                                  event.attachments,
                                              ),
                                              files: [],
                                          }
                                        : await attachmentsPlace(
                                              group,
                                              conversationId,
                                              event.text,
                                              event.attachments,
                                          );
                                    const steering = store.get().runStatus === "running";
                                    const quoteIds = event.attachments.flatMap((attachment) =>
                                        attachment.kind === "messageQuote" ? [attachment.id] : [],
                                    );
                                    for (const id of quoteIds) quotesSending.add(id);
                                    let returned = false;
                                    const carried =
                                        event.attachments.find(composerCarriedMessageIs);
                                    const sent = store.messageSend(
                                        text,
                                        images,
                                        (error, carriedGone) => {
                                            returned = true;
                                            quotesSendSettle(conversationId, quoteIds);
                                            // Refused after it left the composer,
                                            // as a send racing the start of a drain
                                            // is: the words come back, unless
                                            // something newer has been written. One
                                            // refused for the message it carries
                                            // comes back ahead of that.
                                            const returnedComposer =
                                                (openId === conversationId
                                                    ? composer
                                                    : undefined) ??
                                                composerSubmissions.get(conversationId)?.composer ??
                                                created;
                                            const returnedDraft = returnedComposer.getState();
                                            // A message that can't be forwarded or
                                            // answered is not tried again: only what was written with it
                                            // comes back, saying why.
                                            const attachments = event.attachments.filter(
                                                (attachment) =>
                                                    !composerCarriedMessageIs(attachment) ||
                                                    (!carriedGone &&
                                                        !returnedDraft.attachments.some(
                                                            composerCarriedMessageIs,
                                                        )),
                                            );
                                            if (
                                                (carried === undefined &&
                                                    (returnedDraft.text.length > 0 ||
                                                        returnedDraft.attachments.length > 0)) ||
                                                returnedDraft.submission.status === "pending" ||
                                                returnedDraft.voiceDraft
                                            )
                                                return;
                                            returnedComposer.getState().composerInput({
                                                type: "submissionReturned",
                                                text: event.text,
                                                attachments: attachments.map(attachmentRenew),
                                                ...(carried === undefined ? {} : { error }),
                                            });
                                            const restored = returnedComposer.getState().text;
                                            if (!restored.startsWith(event.text)) return;
                                            attachmentsRemember(
                                                conversationAttachments,
                                                conversationId,
                                                returnedComposer,
                                            );
                                            void withAddressedChat(
                                                conversationId,
                                                (returnedStore) =>
                                                    returnedStore.draftSet(
                                                        restored,
                                                        nextDraftUpdatedAt(),
                                                        draftOrigin,
                                                    ),
                                            ).catch(() => undefined);
                                        },
                                        files,
                                        uploads,
                                        carried,
                                        opening
                                            ? {
                                                  // This device holds the message now, so a
                                                  // restart must not find it in the draft too.
                                                  queued: () =>
                                                      void store
                                                          .draftSet(
                                                              "",
                                                              nextDraftUpdatedAt(),
                                                              draftOrigin,
                                                          )
                                                          .catch(() => undefined),
                                                  taken() {
                                                      confirm();
                                                      const { text: written } = created.getState();
                                                      if (written.length > 0)
                                                          void store
                                                              .draftSet(
                                                                  written,
                                                                  nextDraftUpdatedAt(),
                                                                  draftOrigin,
                                                              )
                                                              .catch(() => undefined);
                                                  },
                                              }
                                            : undefined,
                                    );
                                    await sent.catch((error: unknown) => {
                                        for (const id of quoteIds) quotesSending.delete(id);
                                        if (opening)
                                            void store
                                                .draftSet(
                                                    created.getState().text,
                                                    nextDraftUpdatedAt(),
                                                    draftOrigin,
                                                )
                                                .catch(() => undefined);
                                        throw error;
                                    });
                                    // The quotes left inside the message's words,
                                    // as its text did, so the draft's copy of them
                                    // is spent whatever becomes of the message; a
                                    // refusal gives them back to the draft above.
                                    if (!returned) quotesSendSettle(conversationId, quoteIds);
                                    // Keep the persisted draft until every attachment
                                    // has arrived and this conversation accepts the send.
                                    // A draft edited during the upload owns its own text.
                                    if (!opening && created.getState().revision === event.revision)
                                        await store
                                            .draftSet("", nextDraftUpdatedAt(), draftOrigin)
                                            .catch(() => undefined);
                                    const session = store.get().session;
                                    activityRecord({
                                        kind: "messageSent",
                                        ...activityAddress(conversationId),
                                        source: "chat",
                                        model:
                                            session.type === "ready"
                                                ? activityModel(session.value)
                                                : {},
                                        hasAttachment: event.attachments.length > 0,
                                        steering,
                                    });
                                    // Confirmed before the quotes leave: taking
                                    // them out changes the draft, which a
                                    // confirmation would then no longer clear.
                                    confirm();
                                    created
                                        .getState()
                                        .composerInput({ type: "quotesSent", quoteIds });
                                    fileCommentsSpend(group, event.attachments);
                                }),
                            event.attachments,
                            () => {
                                attachmentsRemember(
                                    conversationAttachments,
                                    conversationId,
                                    created,
                                );
                                submission.pending -= 1;
                                if (submission.pending === 0)
                                    composerSubmissions.delete(conversationId);
                            },
                        );
                        return;
                    case "commandInvoked":
                        if (event.revision !== undefined)
                            void withChatStore((store) =>
                                store.draftSet("", nextDraftUpdatedAt(), draftOrigin),
                            ).catch(() => undefined);
                        commandRun(created, event.commandId, event.arguments, event.revision);
                        return;
                    case "mentionQueryUpdated": {
                        const requestGeneration = ++mentionGeneration;
                        const { query, trigger } = event;
                        const target = composer;
                        if (target === undefined) return;
                        if (query === undefined || trigger === undefined) {
                            mentionRelease(target);
                            return;
                        }
                        mentionAnswer({
                            target,
                            query,
                            trigger,
                            groupId: conversationGroupId(conversationId),
                            conversationId,
                            present: conversationPeople(
                                list.get(),
                                conversationId,
                                chatStore?.get().sessionId === conversationId
                                    ? chatStore.get().entries
                                    : [],
                            ),
                            current: () =>
                                requestGeneration === mentionGeneration && composer === target,
                        });
                        return;
                    }
                    default:
                        return;
                }
            },
        });
        return created;
    };

    /**
     * Acquires the chat handle behind an already visible conversation. The
     * composer exists before this runs, so nothing the reader can see waits on
     * it: only the transcript, header, and menus arrive here.
     */
    const acquireConversation = (conversationId: HappyAgentSessionId): void => {
        if (disposed || !active || openId !== conversationId || acquiringId === conversationId)
            return;
        // A conversation the reader may not read is not asked for at all.
        if (openGroupReadRefusal() !== undefined) {
            acquiringId = undefined;
            conversation = { type: "unloaded" };
            recompute();
            return;
        }
        const createFailure = list.get().sessionCreateFailures.get(conversationId);
        if (createFailure) {
            acquiringId = undefined;
            conversation = { type: "error", error: createFailure };
            recompute();
            return;
        }
        const current = ++acquisitionGeneration;
        acquiringId = conversationId;
        // The composer is local: it is created and published in this same call
        // stack, so addressing a conversation puts a usable, focusable input on
        // screen immediately and the transcript fills in behind it. Anything
        // typed before the chat handle arrives is submitted once it does. A
        // retry after a failure starts from the same live composer.
        if (!composer) composer = composerCreate(conversationId);
        if (conversation.type === "error") conversation = { type: "loading" };
        recompute();
        const acquisition = client.chat(conversationId);
        // What a message typed before the handle arrives is sent through. It is
        // resolved with the store rather than the handle so a submission never
        // has to know whether acquisition is still in flight.
        chatArrival = acquisition.then((acquired) => acquired.store);
        // The transcript may fail to acquire before anything has tried to send
        // through this promise. Mark that rejection handled here while keeping
        // the rejected promise for a later submission to observe.
        void chatArrival.catch(() => undefined);
        void acquisition.then(
            (acquired) => {
                if (
                    disposed ||
                    !active ||
                    openId !== conversationId ||
                    current !== acquisitionGeneration
                ) {
                    acquired[Symbol.dispose]();
                    return;
                }
                acquiringId = undefined;
                handle = acquired;
                chatStore = acquired.store;
                // A list with no saved position opens at its newest content.
                acquired.store.historyFollowingSet(
                    scrollPositions.get(conversationId)?.type !== "row",
                );
                let foldOnArrival = true;
                const reconcileComposer = (): void => {
                    const state = acquired.store.get();
                    if (foldOnArrival && state.ready) {
                        foldOnArrival = false;
                        acquired.store.turnTracesFold();
                    }
                    const currentComposer = composer;
                    if (!currentComposer) return;
                    currentComposer.getState().composerInput({
                        type: "commandsReconciled",
                        commands: composerCommandsProject(state.slashCommands),
                    });
                    if (!state.ready) return;
                    // A send in flight has already cleared the stored draft, and
                    // that empty draft arrives back here while the message is
                    // still going out. Reconciling it would count as a new
                    // revision of the composer, and the confirmation that
                    // follows — the thing that drops the text and its
                    // attachments together — is refused for a revision that has
                    // moved on. The send clears this composer itself.
                    if (currentComposer.getState().submission.status === "pending") return;
                    const remoteUpdatedAt = state.draftUpdatedAt ?? 0;
                    const localUpdatedAt = currentComposer.getState().textUpdatedAt ?? 0;
                    if (remoteUpdatedAt < localUpdatedAt) return;
                    const remote = state.draft ?? "";
                    if (currentComposer.getState().text !== remote)
                        currentComposer
                            .getState()
                            .composerInput({ type: "textReconciled", text: remote });
                };
                unsubscribeChat = acquired.store.subscribe(() => {
                    reconcileComposer();
                    workspaceFilesComputeReconcile(acquired.store.get().compute);
                    panel.computeApply(conversationId, acquired.store.get().compute);
                    recompute();
                });
                reconcileComposer();
                workspaceFilesComputeReconcile(acquired.store.get().compute);
                panel.computeApply(conversationId, acquired.store.get().compute);
                recompute();
            },
            (error: unknown) => {
                if (
                    disposed ||
                    !active ||
                    openId !== conversationId ||
                    current !== acquisitionGeneration
                )
                    return;
                acquiringId = undefined;
                conversation = { type: "error", error: happyAgentUserError(error) };
                recompute();
            },
        );
    };

    /** Records where navigation has just pointed this workspace. */
    const addressApply = (
        groupId: HappyAgentGroupId | undefined,
        conversationId: HappyAgentSessionId | undefined,
    ): void => {
        if (address.groupId === groupId && address.conversationId === conversationId) return;
        // The question was about what was on screen; elsewhere it names nothing.
        conversationArchiveConfirm = undefined;
        fileDiscardAsked = [];
        address =
            groupId === undefined && conversationId === undefined
                ? ADDRESS_NOWHERE
                : {
                      ...(groupId === undefined ? {} : { groupId }),
                      ...(conversationId === undefined ? {} : { conversationId }),
                  };
    };

    /** Applies the addressed conversation, releasing whichever one was open. */
    const openConversation = (conversationId: HappyAgentSessionId | undefined): void => {
        // The panel shows the addressed conversation's tabs, so it learns the new
        // address in this same call stack — before the chat handle is acquired, so
        // a terminal is never briefly attributed to the conversation just left.
        panelScopeApply(
            conversationId,
            client.happyCloud ? happyCloudNoTerminals() : openGroupWorkRefusal(),
            addressedGroupId === undefined
                ? undefined
                : layoutOwnerAddressed(conversationId, addressedGroupId),
        );
        // The panel's viewer showed a file out of the conversation being left,
        // named by a path that only means anything in that session's checkout.
        if (conversationId !== openId) panelFileTabClose();
        if (conversationId === openId) {
            // Re-addressing the same conversation is how a failed acquisition is
            // retried, which is what a repeated navigation to it should do.
            if (conversationId && conversation.type === "error")
                acquireConversation(conversationId);
            else recompute();
            return;
        }
        acquisitionGeneration += 1;
        acquiringId = undefined;
        // A conversation left a moment ago is published as it was left until
        // it is read back, so the view kept for it is shown again as it was
        // rather than through an empty transcript. It is taken out before the
        // one being left is kept, which could otherwise push it out.
        reopened = conversationId === undefined ? undefined : retainedTake(conversationId);
        if (openId !== undefined) retainedAdd(openId);
        if (conversationId !== undefined && addressedGroupId !== undefined)
            conversationGroups.set(conversationId, addressedGroupId);
        if (revealMissing !== conversationId) revealMissing = undefined;
        if (agentNoAccessIn !== conversationId) agentNoAccessIn = undefined;
        openId = conversationId;
        releaseConversation();
        if (!conversationId) {
            conversation = { type: "unloaded" };
            recompute();
            return;
        }
        acquireConversation(conversationId);
    };

    /** Whether the reader's list carries a row for this group: a worktree, a bot, or a joined task. */
    const groupRowListed = (groupId: HappyAgentGroupId): boolean => {
        const snapshot = list.get();
        return (
            snapshot.bots.some((bot) => bot.workspaceId === groupId) ||
            snapshot.tasks.some((task) => task.workspaceId === groupId) ||
            (snapshot.projects.type === "ready" &&
                snapshot.projects.value.some((project) =>
                    project.worktrees.some((worktree) => worktree.id === groupId),
                ))
        );
    };

    /**
     * Navigate only when the action synchronously removed a listed row. A bot
     * or task takes its subtasks with it, so each of their groups closes too:
     * a reader in one of them leaves with the row, not when the host answers.
     */
    const groupCloseRun = <Answer>(
        groupId: HappyAgentGroupId | undefined,
        act: () => Promise<Answer>,
    ): Promise<Answer> => {
        if (groupId === undefined) return act();
        const listed = groupRowListed(groupId);
        const snapshot = list.get();
        const root = [...snapshot.bots, ...snapshot.tasks].find(
            (entry) => entry.workspaceId === groupId,
        );
        const subtaskGroupIds = root
            ? happyAgentBotSubtasks([root]).map((subtask) => subtask.workspaceId)
            : [];
        const answer = act();
        if (listed && !groupRowListed(groupId))
            for (const closedId of [groupId, ...subtaskGroupIds])
                output({ type: "groupCloseRequested", groupId: closedId });
        return answer;
    };

    const taskLeaveRun = (taskId: HappyAgentTaskId): Promise<boolean> =>
        groupCloseRun(list.get().tasks.find((task) => task.id === taskId)?.workspaceId, () =>
            list.taskLeave(taskId),
        );

    /** What starting a conversation in an addressed group takes, from the list. */
    /**
     * Why this group cannot take new work, in the phase's own words, or
     * `undefined` when it can. Only a worktree can refuse: a project's directory
     * is the one Happy was pointed at, while a worktree's checkout may still be
     * being prepared, may have failed to be prepared, or may have been removed
     * from disk since. Every route that starts a session asks this first, so a
     * shortcut, a tab button, a composer, and a plugin all refuse for the same
     * reason rather than each starting a session that would fail on its first
     * command.
     */
    /*
       Asked of the raw catalog record, never of the rows: a checkout being
       removed is deliberately left out of the rows, and if permission were read
       from them its absence would look exactly like permission.
    */
    const groupWorkRefusalFind = (
        groupId: HappyAgentGroupId | undefined,
        sessionId?: HappyAgentSessionId,
    ): string | undefined =>
        groupId === undefined
            ? happyAgentGroupUnlistedRefusal()
            : list.groupWriteRefusal(groupId, sessionId);

    /**
     * The same question for a conversation rather than for the directory: why a
     * chat cannot be started here or sent to.
     *
     * It is a second question rather than a looser reading of the first because
     * a workspace Happy Agent is still preparing genuinely answers them differently. Its
     * directory is not there, so nothing may be saved into it or run in it —
     * but Happy Agent has already said where it will be and holds a session's work until
     * it exists, so a chat started in it is a chat that will run. Asking one
     * question for both would either lock the reader out of a workspace they
     * just made or let a file be written to a folder that is not there.
     */
    const groupConversationRefusalFind = (
        groupId: HappyAgentGroupId | undefined,
        sessionId?: HappyAgentSessionId,
    ): string | undefined => {
        if (groupId === undefined) return happyAgentGroupUnlistedRefusal();
        return list.groupConversationRefusal(groupId, sessionId);
    };

    /**
     * Why an operation naming one session rather than a place is refused: it is
     * checked against the checkout that session runs in, which is where its side
     * effect would land. A detached subagent resolves to the addressed group,
     * since that is the checkout it runs in too.
     */
    /** The same, for an operation that speaks to one session rather than its checkout. */
    const sessionConversationRefusal = (sessionId: HappyAgentSessionId): string | undefined =>
        groupConversationRefusalFind(conversationGroupId(sessionId), sessionId);

    /** The group an operation on the open conversation would act in. */
    const openGroupWorkRefusal = (): string | undefined =>
        groupWorkRefusalFind(
            (addressedGroupId ?? openGroupId) as HappyAgentGroupId | undefined,
            openId,
        );

    /** The same, for an operation that speaks to the open conversation. */
    const openGroupConversationRefusal = (): string | undefined =>
        groupConversationRefusalFind(
            (addressedGroupId ?? openGroupId) as HappyAgentGroupId | undefined,
            openId,
        );

    /** Where the open task or agent stands in being archived, absent while it is active. */
    const openGroupArchiveStatus = (): HappyAgentArchiveStatus | undefined => {
        const groupId = (addressedGroupId ?? openGroupId) as HappyAgentGroupId | undefined;
        return groupId === undefined ? undefined : list.groupArchiveStatus(groupId, openId);
    };

    /**
     * The task a group belongs to, by its own workspace or one of its
     * subtasks', among `tasks`.
     */
    const taskOfGroup = (
        tasks: readonly HappyAgentTask[],
        groupId: HappyAgentGroupId,
    ): HappyAgentTask | undefined =>
        tasks.find(
            (task) =>
                task.workspaceId === groupId ||
                happyAgentBotSubtasks([task]).some((subtask) => subtask.workspaceId === groupId),
        );

    /**
     * Follows the reader onto the task the address is on. A task they are not
     * in, reached by any route — a link, a search, the feed, an address — is
     * joined, so it goes back into their list, and an archived one they may
     * bring back is brought back and joined; a subtask's root task is joined
     * for it. A task they archived from this window is closed, not reopened.
     */
    const taskVisitApply = (): void => {
        const groupId = addressedGroupId;
        if (taskVisit !== undefined && taskVisit.groupId !== groupId) taskVisit = undefined;
        if (groupId === undefined) return;
        const listSnapshot = list.get();
        if (taskVisit !== undefined) {
            // Once joined, a later leave must never resurrect the temporary row.
            const id = taskVisit.visitingId;
            if (id !== undefined && listSnapshot.tasks.some((task) => task.id === id))
                taskVisit = { groupId };
            return;
        }
        if (taskOfGroup(listSnapshot.tasks, groupId) !== undefined) {
            taskVisit = { groupId };
            return;
        }
        const unlisted =
            taskOfGroup(listSnapshot.taskDirectory, groupId) ??
            taskOfGroup(listSnapshot.tasksArchived, groupId);
        if (unlisted === undefined) return;
        if (
            tasksArchivedHere.has(unlisted.id) ||
            (!unlisted.archived && unlisted.membership !== undefined)
        ) {
            taskVisit = { groupId };
            return;
        }
        taskVisit = { groupId, visitingId: unlisted.id };
        if (unlisted.archived && !unlisted.canArchive) return;
        list.taskRestore(unlisted.id);
    };

    /**
     * Why the open conversation may not be read at all. Such a conversation is
     * never acquired: the reason stands in for it instead of a transcript.
     */
    const openGroupReadRefusal = (): string | undefined => {
        const groupId = (addressedGroupId ?? openGroupId) as HappyAgentGroupId | undefined;
        return groupId === undefined ? undefined : list.groupReadRefusal(groupId);
    };

    /**
     * Releases the open conversation the moment it may no longer be read, and
     * acquires it again once it may: a policy can take a bot away, or give it
     * back, while its conversation is open.
     */
    const openConversationReadApply = (): void => {
        if (!openId) return;
        if (
            openGroupReadRefusal() !== undefined ||
            (questLost !== undefined && questLost === addressedGroupId)
        ) {
            if (conversation.type === "unloaded" && acquiringId === undefined) return;
            acquisitionGeneration += 1;
            acquiringId = undefined;
            releaseConversation();
            conversation = { type: "unloaded" };
            return;
        }
        if (conversation.type === "unloaded") acquireConversation(openId);
    };

    /**
     * Runs `work` only if the checkout it would act in can take it, and rejects
     * with that checkout's own reason otherwise.
     *
     * Every operation with a side effect in a checkout goes through one of these
     * two, so there is a single place that decides and a single sentence that
     * explains. Reading, stopping, and navigating deliberately do not: a
     * workspace that has gone away must still be readable, and work already
     * running in it must still be stoppable.
     */
    const writeGuard = <T>(refusal: string | undefined, work: () => Promise<T>): Promise<T> =>
        refusal === undefined ? work() : Promise.reject(new Error(refusal));

    /** The synchronous form: a local action that would write is simply not performed. */
    const writeAllowed = (refusal: string | undefined): boolean => refusal === undefined;

    /**
     * Where a session started in this group would run, and whether it is a
     * worktree. A worktree's `cwd` here is only what the row says right now: a
     * workspace Happy Agent has not answered for yet has no path at all, and the
     * worktree route replaces it with the one the host names before creating
     * anything, so this value is never the address a session is actually made
     * against.
     */
    const groupStartFind = (
        groupId: HappyAgentGroupId,
    ):
        | {
              readonly create: HappyAgentSessionCreateInput;
              readonly worktreeId?: HappyAgentWorktreeId;
          }
        | undefined => {
        const projects = list.get().projects;
        if (projects.type !== "ready") return undefined;
        for (const project of projects.value) {
            if (project.id === groupId) return { create: { cwd: project.path } };
            for (const worktree of project.worktrees)
                if (worktree.id === groupId)
                    return {
                        create: { cwd: worktree.path, worktreeId: worktree.id },
                        worktreeId: worktree.id,
                    };
        }
        return undefined;
    };

    /**
     * The group one absolute host path lies in, and the path relative to it.
     *
     * The deepest checkout containing the path wins, because a worktree made
     * inside its project is contained by both and only the worktree is the
     * checkout the file is actually being read in.
     */
    const groupPathResolve = (
        source: string,
    ): { readonly groupId: HappyAgentGroupId; readonly path: string } | undefined => {
        const projects = list.get().projects;
        if (projects.type !== "ready") return undefined;
        const normalized = source.replaceAll("\\", "/");
        let best: { groupId: HappyAgentGroupId; path: string; rootLength: number } | undefined;
        const consider = (groupId: HappyAgentGroupId, root: string): void => {
            const prefix = `${root.replaceAll("\\", "/").replace(/\/+$/u, "")}/`;
            if (!normalized.startsWith(prefix)) return;
            if (best !== undefined && prefix.length <= best.rootLength) return;
            best = {
                groupId,
                path: normalized.slice(prefix.length),
                rootLength: prefix.length,
            };
        };
        for (const project of projects.value) {
            consider(project.id, project.path);
            for (const worktree of project.worktrees) consider(worktree.id, worktree.path);
        }
        return best === undefined ? undefined : { groupId: best.groupId, path: best.path };
    };

    /**
     * This group's worktree id, or `undefined` when it is a project. It decides
     * which route a session start takes, and a project has no directory to wait
     * for: Happy was pointed at it.
     */
    const worktreeGroupIdOf = (groupId: HappyAgentGroupId): HappyAgentWorktreeId | undefined =>
        groupStartFind(groupId)?.worktreeId;

    /** Sends a first message written before the reader's own agent in the project was there. */
    const teamProjectSubmit = async (
        project: HappyAgentTask,
        text: string,
        attachments: readonly ComposerAttachment[],
        selection: HappyAgentSelection | undefined,
        skill: { readonly name: string; readonly arguments?: string } | undefined,
    ): Promise<HappyAgentSessionLocation> => {
        const images = await happyAgentImageInputsOf(attachments);
        const sessionId = await teamProjectAgentEnsure(project);
        if (sessionId === undefined)
            throw (
                client.teamProjects()?.project(project.conversation.id).get().agentFailure ??
                new Error(t().desktop.workspace.startFailed)
            );
        if (selection) list.taskDraftSelectionUpdate(sessionId, selection);
        const acquired = await client.chat(sessionId);
        try {
            const placed = await attachmentsPlace(
                project.workspaceId,
                sessionId,
                text,
                attachments,
            );
            if (skill === undefined)
                await acquired.store.messageSend(placed.text, images, undefined, placed.files);
            else await skillFirstRun(acquired.store, sessionId, skill, placed.text);
        } finally {
            acquired[Symbol.dispose]();
        }
        return { groupId: project.workspaceId, sessionId };
    };

    /**
     * Starts the addressed group's first conversation and sends `text` into it.
     * A worktree the host has only just been asked for has no directory named
     * yet, so that path waits for the host to name one; a project is ready by
     * definition. The address is reported before the message is delivered, so
     * the reader lands in the new conversation while it is being sent rather
     * than after.
     *
     * The wait is over the canonical path and not over the checkout being
     * prepared, so typing into a workspace the moment it is made is an ordinary
     * thing to do: the session is created against the directory Happy Agent named, and
     * Happy Agent releases its work when the checkout arrives. The composer holds one
     * submission pending for the whole of that wait, so a second Enter cannot
     * start a second session against the same new workspace.
     *
     * A draft that names a global skill runs it as the first turn instead,
     * once the new conversation has said which skills its agent offers. One
     * that agent does not offer under that name is sent as the words it is.
     */
    const groupSubmit = (
        groupId: HappyAgentGroupId,
        text: string,
        attachments: readonly ComposerAttachment[],
        selection: HappyAgentSelection | undefined,
        skill?: { readonly name: string; readonly arguments?: string },
    ): Promise<HappyAgentSessionLocation> => {
        const refusal = groupConversationRefusalFind(groupId);
        if (refusal) return Promise.reject(new Error(refusal));
        try {
            attachmentsValidate(attachments);
        } catch (error) {
            return Promise.reject(error);
        }
        // A file attached to this first message has to land in the checkout, and
        // that is asked for before anything is created rather than after: a
        // refusal discovered once the session exists would leave an empty
        // conversation behind that nobody asked for.
        if (attachments.some((attachment) => attachment.kind === "workspaceFile")) {
            const writeRefusal = groupWorkRefusalFind(groupId);
            if (writeRefusal) return Promise.reject(new Error(writeRefusal));
        }
        const project = teamProjectFind(groupId);
        if (project !== undefined)
            return teamProjectSubmit(project, text, attachments, selection, skill);
        const start = groupStartFind(groupId);
        if (!start) return Promise.reject(new Error(t().desktop.workspace.groupGone));
        const create = selection
            ? { ...start.create, ...selectionCreateFields(selection) }
            : start.create;
        // A workspace's own first conversation is started synchronously with
        // the workspace itself, so by the time anything can be typed at this
        // group that conversation already has its tab and its own composer.
        // A group submit therefore always means a further conversation here.
        return happyAgentImageInputsOf(attachments).then(async (images) => {
            // Transfer failures belong to the draft that initiated the send.
            // Finish transfers before creating or navigating to a conversation,
            // so a failed video upload leaves that draft and its error visible.
            // A Happy Cloud upload belongs to its conversation, so it goes once
            // that exists.
            const uploads = client.attachmentUpload !== undefined;
            const placedFirst = uploads
                ? undefined
                : await attachmentsPlace(groupId, undefined, text, attachments);
            const started = start.worktreeId
                ? Promise.resolve(list.worktreeSessionStart(start.worktreeId, create))
                : list.sessionCreate(create);
            return started.then(async (location) => {
                if (!location) throw new Error(t().desktop.workspace.startFailed);
                // The next new session starts the way this one did.
                if (selection) client.models.selectionStarted(selection);
                const model = activityModel(create);
                activityRecord({ kind: "conversationCreated", source: "workspace", model });
                output({ type: "conversationOpenRequested", location });
                const acquired = await client.chat(location.sessionId);
                try {
                    const { text: placed, files } =
                        placedFirst ??
                        (await attachmentsPlace(groupId, location.sessionId, text, attachments));
                    if (skill === undefined)
                        await acquired.store.messageSend(placed, images, undefined, files);
                    else await skillFirstRun(acquired.store, location.sessionId, skill, placed);
                } finally {
                    acquired[Symbol.dispose]();
                }
                activityRecord({
                    kind: "messageSent",
                    target: "session",
                    botSystemKey: null,
                    taskDepth: 0,
                    source: "new_session",
                    model,
                    hasAttachment: attachments.length > 0,
                    steering: false,
                });
                return location;
            });
        });
    };

    /**
     * Runs a global skill as a new conversation's or task's first turn. The
     * skill was offered from the Happy Agent's global catalog, but the agent
     * decides what its own name means: a project skill may shadow it, or it
     * may have been disabled since. So the catalog the daemon created the
     * agent with is read first, and a name it does not offer goes out as the
     * draft's words.
     */
    const skillFirstRun = async (
        store: HappyAgentChatStore,
        sessionId: HappyAgentSessionId,
        skill: { readonly name: string; readonly arguments?: string },
        text: string,
    ): Promise<void> => {
        const catalog = await list.sessionCreationWait(sessionId);
        const provided = catalog.find((command) => command.name === skill.name);
        if (provided === undefined || (skill.arguments !== undefined && !provided.hasArguments))
            return store.messageSend(text, []);
        return store.slashCommandInvoke(provided, skill.arguments);
    };

    /** Composes the published draft from its parts, keeping identity while none moved. */
    const botCreateCompose = (): void => {
        const composerState = botCreateComposer && composerSourceOf(botCreateComposer);
        if (botCreateDraft === undefined || composerState === undefined) {
            botCreate = undefined;
            taskCreate = undefined;
            botCreateComposedFrom = undefined;
            return;
        }
        const session = botCreateSessionDraft?.get();
        if (
            botCreateComposedFrom?.draft === botCreateDraft &&
            botCreateComposedFrom.composer === composerState &&
            botCreateComposedFrom.session === session
        )
            return;
        botCreateComposedFrom = { draft: botCreateDraft, composer: composerState, session };
        const menus = session === undefined ? {} : { menus: session.menus };
        if (createKindTask(createKind)) {
            botCreate = undefined;
            taskCreate = {
                purpose: createKind,
                name: botCreateDraft.name,
                submitting: botCreateDraft.submitting,
                ...(botCreateDraft.error === undefined ? {} : { error: botCreateDraft.error }),
                composer: composerState,
                ...menus,
            };
            return;
        }
        taskCreate = undefined;
        botCreate = { ...botCreateDraft, composer: composerState, ...menus };
    };

    /**
     * Follows a new session's draft: every change remembers that model's
     * effort and speed, and a model picked in it makes its provider the one
     * new sessions start on. A catalog the daemon changed is nobody's choice.
     */
    const draftSelectionFollow = (draft: HappyAgentSessionDraftStore): (() => void) => {
        let picked = draft.get().selection;
        return draft.subscribe(() => {
            const selection = draft.get().selection;
            if (!draftsCatalogApplying) {
                client.models.selectionUsed(selection);
                if (
                    selection.providerId !== picked.providerId ||
                    selection.modelId !== picked.modelId
                )
                    client.models.providerPicked(selection.providerId);
                if (
                    selection.providerId !== picked.providerId ||
                    selection.modelId !== picked.modelId ||
                    selection.effort !== picked.effort
                )
                    client.models.selectionPicked(selection);
            }
            picked = selection;
            recompute();
        });
    };

    /**
     * Materializes the pickers' draft from the model catalog, opened on what a
     * new session starts on: the default model on the provider picked last.
     */
    const botCreateSessionDraftEnsure = (): void => {
        const current = ++botCreateSessionDraftGeneration;
        void client.models.load().then(
            (loaded) => {
                if (disposed || botCreateSessionDraftGeneration !== current || !botCreateDraft)
                    return;
                // The catalog may have moved on since this load answered.
                const latest = client.models.get();
                const models = latest.type === "ready" ? latest : loaded;
                const owned = happyAgentSessionDraftStoreOwnedCreate({
                    catalog: models.catalog,
                    selection: models.defaultSelection,
                    modelSelect: (current, input) => client.models.modelSelect(current, input),
                    effortRemembered: (providerId, modelId) =>
                        client.models.effortRemembered(providerId, modelId),
                });
                botCreateSessionDraft = owned.store;
                botCreateDraft = {
                    ...botCreateDraft,
                    initialSelection: owned.store.get().selection,
                };
                botCreateSessionDraftWriter = owned.writer;
                unsubscribeBotCreateSessionDraft = draftSelectionFollow(owned.store);
                recompute();
            },
            () => undefined,
        );
    };

    /**
     * Puts the whole draft down: the next arrival meets an empty name and an
     * empty composer. The composer's attachments go on living where the bot
     * was made — in its first message or its conversation's draft — so their
     * previews are let go of only when the draft is dropped unsent.
     */
    const botCreateRelease = (dropped: boolean): void => {
        if (dropped)
            for (const attachment of botCreateComposer?.getState().attachments ?? [])
                attachmentRelease(attachment);
        botCreateComposer = undefined;
        unsubscribeBotCreateSessionDraft?.();
        unsubscribeBotCreateSessionDraft = undefined;
        botCreateSessionDraft = undefined;
        botCreateSessionDraftWriter = undefined;
        botCreateSessionDraftGeneration += 1;
        botCreateDraft = undefined;
        createSkillsFollow();
    };

    /** A first message as the composer hands it over: the words and what is attached to them. */
    interface BotCreateMessage {
        readonly text: string;
        readonly attachments: readonly ComposerAttachment[];
        /** A global skill the words name, run as the first turn of a task. */
        readonly skill?: { readonly name: string; readonly arguments?: string };
    }

    /**
     * Puts a whole draft, words and files, into a conversation ahead of the
     * reader. The words are seeded into the composer that conversation will
     * open with as well as saved to the host: the composer is made locally
     * the moment the conversation is addressed and only later hears what the
     * host holds, and words that vanished for that moment and came back would
     * not read as the same composer standing still.
     */
    const conversationDraftCarry = async (
        conversationId: HappyAgentSessionId,
        draft: BotCreateMessage,
    ): Promise<void> => {
        conversationAttachmentsCarry(conversationId, draft.attachments);
        if (draft.text.trim().length === 0) return;
        conversationDraftTexts.set(conversationId, draft.text);
        await withAddressedChat(conversationId, (store) =>
            store.draftSet(draft.text, nextDraftUpdatedAt(), draftOrigin),
        );
    };

    /**
     * The reader's empty draft task, if they have one: nothing said in it,
     * nothing written in its composer, and never named. It is the one the host
     * would answer a new draft with, so it is opened instead. A draft that
     * holds something is found only by its own `kind`: anything put in it would
     * have published it.
     */
    const taskDraftEmptyFind = (
        kind?: HappyAgentTaskContentMadeKind,
    ): HappyAgentTask | undefined => {
        const snapshot = list.get();
        return snapshot.tasks.find((task) => {
            // A project is written in through its maker's own agent.
            const own =
                kind === "project"
                    ? happyAgentTeamProjectAgentOf(task, client.teamProjects()?.viewerId())
                    : undefined;
            const conversation = own?.conversation ?? task.conversation;
            const conversationId = conversation.id as HappyAgentSessionId;
            return (
                task.draft === true &&
                !task.archived &&
                task.about?.kind === kind &&
                // One whose first message is on its way is no longer empty.
                !composerSubmissions.has(conversationId) &&
                task.name === HAPPY_AGENT_TASK_UNNAMED &&
                // A draft's agent has done nothing until its first message.
                (own !== undefined ||
                    (conversation.lastActivityAt ?? task.createdAt) <= task.createdAt) &&
                conversation.draftPreview === undefined &&
                (conversationDraftTexts.get(conversationId) ?? "").trim().length === 0 &&
                (conversationAttachments.get(conversationId)?.length ?? 0) === 0 &&
                client.memory.carriedDraftRead(conversationId) === undefined
            );
        });
    };

    /**
     * Opens a new thread on a server that makes draft tasks: the reader's
     * empty draft task, or a new one. A new one stands in the list and its
     * conversation opens before the host is asked; the host makes it without
     * starting it and shows it to nobody else, and the reader's first message
     * to it is what publishes it. A refusal takes the row back out, which
     * reports `groupRemoved` and so closes the conversation opened on it.
     */
    const taskDraftOpen = (text: string | undefined): void => {
        if (disposed || !client.taskDraftsSupported()) return;
        const existing = taskDraftEmptyFind();
        const models = client.models.get();
        const selection = models.type === "ready" ? models.defaultSelection : undefined;
        let location: HappyAgentSessionLocation;
        if (existing !== undefined) {
            location = {
                groupId: existing.workspaceId,
                sessionId: existing.conversation.id as HappyAgentSessionId,
            };
            // Pins may have changed since the draft was made. One on screen keeps
            // the model the reader sees.
            if (selection !== undefined && location.sessionId !== openId)
                list.taskDraftSelectionUpdate(location.sessionId, selection);
            output({ type: "taskDraftReopened", taskId: existing.id });
        } else {
            const creating = list.taskCreate({
                draft: true,
                ...(selection === undefined ? {} : { selection }),
            });
            location = creating.location;
            void creating.created.then(
                () =>
                    activityRecord({
                        kind: "taskCreated",
                        source: "sidebar",
                        result: HAPPY_AGENT_ACTION_OK,
                    }),
                (error: unknown) =>
                    activityRecord({
                        kind: "taskCreated",
                        source: "sidebar",
                        result: happyAgentActionFailed(error),
                    }),
            );
        }
        // Seeded before the window turns, so the composer opens holding it.
        if (text !== undefined && text.trim().length > 0)
            void conversationDraftCarry(location.sessionId, { text, attachments: [] }).catch(
                () => undefined,
            );
        output({ type: "conversationOpenRequested", location });
    };

    /** Content being made, by the draft it was asked for from and its kind: a second ask waits for it. */
    const taskContentMakes = new Map<string, Promise<HappyAgentTaskContentLocation | undefined>>();
    /** The projects asked for here that the server has not made yet, by their groups. */
    const teamProjectsCreating = new Set<HappyAgentGroupId>();
    /** Where a project opens: its reader's own agent, once it is known. */
    const teamProjectLocation = (
        groupId: HappyAgentGroupId,
    ): HappyAgentTaskContentLocation | undefined => {
        const project = teamProjectFind(groupId);
        if (project === undefined) return undefined;
        const sessionId = happyAgentTeamProjectOpens(project, client.teamProjects()?.viewerId());
        return { groupId, ...(sessionId === undefined ? {} : { sessionId }) };
    };
    /** The same, once the reader's own agent in it is there to be opened. */
    const teamProjectMadeLocation = async (
        groupId: HappyAgentGroupId,
    ): Promise<HappyAgentTaskContentLocation | undefined> => {
        const project = teamProjectFind(groupId);
        const sessionId =
            project === undefined
                ? undefined
                : await teamProjectAgentEnsure(project).catch(() => undefined);
        return { groupId, ...(sessionId === undefined ? {} : { sessionId }) };
    };
    /** Starts a main agent just made for the reader on their default model. */
    const teamProjectAgentStart = (sessionId: HappyAgentSessionId): void => {
        const models = client.models.get();
        if (models.type === "ready" && models.defaultSelection !== undefined)
            list.taskDraftSelectionUpdate(sessionId, models.defaultSelection);
    };
    /**
     * Once the project's tree lists an agent just made, which it may do after
     * the server answered: only then does a draft or a model given to it hold.
     */
    const teamProjectAgentListed = (groupId: HappyAgentGroupId, userId: string): Promise<void> =>
        new Promise((resolve) => {
            const listed = (): boolean => {
                const project = teamProjectFind(groupId);
                return (
                    disposed ||
                    project === undefined ||
                    happyAgentTeamProjectOpens(project, userId) !== undefined
                );
            };
            if (listed()) return resolve();
            const finish = (): void => {
                clearTimeout(late);
                unsubscribe();
                resolve();
            };
            const late = setTimeout(finish, TEAM_PROJECT_AGENT_LISTED_MS);
            const unsubscribe = list.subscribe(() => {
                if (listed()) finish();
            });
        });
    /** The reader's own agent in a project, made when they have none yet. */
    const teamProjectAgentEnsure = async (
        project: HappyAgentTask,
    ): Promise<HappyAgentSessionId | undefined> => {
        const projects = client.teamProjects();
        const viewerId = projects?.viewerId();
        if (projects === undefined || viewerId === undefined) return undefined;
        const held = happyAgentTeamProjectOpens(project, viewerId);
        if (held !== undefined) return held;
        const made = await projects.agentEnsure(project.conversation.id, viewerId);
        if (made === undefined) return undefined;
        await teamProjectAgentListed(project.workspaceId, viewerId);
        if (!disposed) teamProjectAgentStart(made);
        return made;
    };
    /** The project whose own agent is being looked for, for the address the reader is on. */
    let teamProjectOpening: HappyAgentGroupId | undefined;
    /**
     * Takes a reader who is on a project, and on no conversation of it, to
     * their own agent there, made first when they have none. What they wrote
     * meanwhile goes along. Someone with no agent there, such as one who left,
     * reads the project's own conversation.
     */
    const teamProjectOpenApply = (): void => {
        const { groupId } = address;
        const here = (): boolean =>
            !disposed && address.groupId === groupId && address.conversationId === undefined;
        if (groupId === undefined || !here()) {
            teamProjectOpening = undefined;
            return;
        }
        if (teamProjectOpening === groupId || teamProjectsCreating.has(groupId)) return;
        const project = teamProjectFind(groupId);
        if (project === undefined || client.teamProjects()?.viewerId() === undefined) return;
        // Who is not in it yet is being put in (`taskVisitApply`), which gives them an agent.
        if (
            project.membership === undefined &&
            taskVisit?.visitingId === project.id &&
            list.get().taskFailures.get(project.id)?.action !== "join"
        )
            return;
        teamProjectOpening = groupId;
        void teamProjectAgentEnsure(project).then((agentId) => {
            if (teamProjectOpening === groupId) teamProjectOpening = undefined;
            if (!here()) return;
            const sessionId = agentId ?? (project.conversation.id as HappyAgentSessionId);
            const draft = openGroupId === groupId ? groupComposer?.getState() : undefined;
            if (
                draft !== undefined &&
                !composerSubmissions.has(groupId) &&
                (draft.text.trim().length > 0 || draft.attachments.length > 0)
            ) {
                client.memory.groupDraftWrite(groupId, "");
                groupAttachments.delete(groupId);
                void conversationDraftCarry(sessionId, {
                    text: draft.text,
                    attachments: draft.attachments,
                }).catch(() => undefined);
            }
            output({
                type: "conversationOpenRequested",
                location: { groupId, sessionId },
                replace: true,
            });
        });
    };
    const taskContentMake = (
        kind: HappyAgentTaskContentMadeKind,
        options: { readonly private: boolean; readonly scope: string },
    ): Promise<HappyAgentTaskContentLocation | undefined> => {
        const writer = client.taskContentsWriter();
        if (disposed || contents === undefined || writer === undefined)
            return Promise.resolve(undefined);
        const key = `${options.scope}:${kind}`;
        const making = taskContentMakes.get(key);
        if (making !== undefined) return making;
        contents.makeFailureDismiss();
        const existing = taskDraftEmptyFind(kind);
        if (existing !== undefined) {
            if ((existing.private === true) !== options.private)
                list.taskPrivateUpdate(existing.id, options.private);
            if (kind === "project") return teamProjectMadeLocation(existing.workspaceId);
            writer.contentFocus(existing.conversation.id);
            return Promise.resolve({
                groupId: existing.workspaceId,
                sessionId: existing.conversation.id as HappyAgentSessionId,
            });
        }
        const models = client.models.get();
        const selection = models.type === "ready" ? models.defaultSelection : undefined;
        const creating = list.taskCreate({
            draft: true,
            content: { kind, format: taskContentFormat(kind), private: options.private },
            ...(selection === undefined ? {} : { selection }),
        });
        const { location } = creating;
        if (kind === "project") {
            teamProjectsCreating.add(location.groupId);
            writer.makeWaitingSet({ scope: options.scope, kind });
        } else writer.making(location.sessionId, creating.created);
        const answered = creating.created.then(
            ():
                | HappyAgentTaskContentLocation
                | Promise<HappyAgentTaskContentLocation | undefined> => {
                activityRecord({
                    kind: "taskCreated",
                    source: "sidebar",
                    result: HAPPY_AGENT_ACTION_OK,
                });
                if (kind !== "project") return location;
                teamProjectsCreating.delete(location.groupId);
                const opens = teamProjectLocation(location.groupId);
                if (opens?.sessionId !== undefined) teamProjectAgentStart(opens.sessionId);
                // It may have been opened from the sidebar before it was made.
                teamProjectOpenApply();
                return opens?.sessionId === undefined
                    ? teamProjectMadeLocation(location.groupId)
                    : opens;
            },
            (error: unknown) => {
                teamProjectsCreating.delete(location.groupId);
                writer.makeFailed({ scope: options.scope, error: happyAgentUserError(error) });
                activityRecord({
                    kind: "taskCreated",
                    source: "sidebar",
                    result: happyAgentActionFailed(error),
                });
                return undefined;
            },
        );
        let slow: ReturnType<typeof setTimeout> | undefined;
        const waited = new Promise<HappyAgentTaskContentLocation>((resolve) => {
            slow = setTimeout(() => resolve(location), TASK_CONTENT_OPEN_MS);
        });
        const made = (kind === "project" ? answered : Promise.race([answered, waited]))
            .then((at) => {
                if (at?.sessionId !== undefined && kind !== "project")
                    writer.contentFocus(at.sessionId);
                return at;
            })
            .finally(() => {
                clearTimeout(slow);
                taskContentMakes.delete(key);
                if (kind === "project") writer.makeWaitingSet(undefined);
            });
        taskContentMakes.set(key, made);
        return made;
    };

    const homeCardStart = (cardId: string, title: string): void => {
        if (disposed) return;
        const models = client.models.get();
        const selection = models.type === "ready" ? models.defaultSelection : undefined;
        const creating = list.taskCreate({
            homeCardId: cardId,
            name: title,
            ...(selection === undefined ? {} : { selection }),
        });
        void creating.created.catch(() => undefined);
        output({ type: "conversationOpenRequested", location: creating.location });
    };

    /** Detach a draft without releasing it, so a failed creation can restore it. */
    const createDraftHold = (draft: BotCreateDraft, composer: ComposerStore): CreateDraftHeld => {
        const held: CreateDraftHeld = {
            draft,
            composer,
            sessionDraft: botCreateSessionDraft,
            sessionDraftWriter: botCreateSessionDraftWriter,
            unsubscribeSessionDraft: unsubscribeBotCreateSessionDraft,
        };
        botCreateComposer = undefined;
        unsubscribeBotCreateSessionDraft = undefined;
        botCreateSessionDraft = undefined;
        botCreateSessionDraftWriter = undefined;
        botCreateSessionDraftGeneration += 1;
        botCreateDraft = undefined;
        createSkillsFollow();
        return held;
    };

    /** Lets go of a held draft that will not be put back, previews and all. */
    const createDraftHeldRelease = (held: CreateDraftHeld): void => {
        held.unsubscribeSessionDraft?.();
        for (const attachment of held.composer.getState().attachments)
            attachmentRelease(attachment);
    };

    /** Whether nothing has been written into the open draft yet. */
    const createDraftPristine = (): boolean => {
        const composerState = botCreateComposer?.getState();
        return (
            botCreateDraft !== undefined &&
            botCreateDraft.name.trim().length === 0 &&
            deepEqual(botCreateDraft.initialSelection, botCreateSessionDraft?.get().selection) &&
            (composerState === undefined ||
                (composerState.text.trim().length === 0 && composerState.attachments.length === 0))
        );
    };

    /** Restore a failed draft without overwriting newer edits or another purpose's draft. */
    const createDraftReturn = (
        purpose: HappyAgentTaskCreatePurpose,
        held: CreateDraftHeld,
    ): void => {
        if (botCreateDraft === undefined || (createKind === purpose && createDraftPristine())) {
            if (botCreateDraft !== undefined) botCreateRelease(true);
            createKind = purpose;
            botCreateDraft = held.draft;
            botCreateComposer = held.composer;
            botCreateSessionDraft = held.sessionDraft;
            botCreateSessionDraftWriter = held.sessionDraftWriter;
            unsubscribeBotCreateSessionDraft = held.unsubscribeSessionDraft;
            if (botCreateSessionDraft === undefined) botCreateSessionDraftEnsure();
        } else if (createKind !== purpose && !createDraftsParked.has(purpose))
            createDraftsParked.set(purpose, held);
        else createDraftHeldRelease(held);
        createSkillsFollow();
        recompute();
    };

    /** Open immediately, queue the first send, and retain the draft until creation settles. */
    const taskCreateRun = async (
        pending: BotCreateDraft,
        message: BotCreateMessage,
    ): Promise<void> => {
        const composerSent = botCreateComposer;
        if (composerSent === undefined || !createKindTask(createKind))
            throw new Error("No task is being made.");
        const purpose = createKind;
        const name = pending.name.trim();
        const selection = botCreateSessionDraft?.get().selection;
        const revision = composerSent.getState().revision;
        const preparing = client.happyCloud === true && !message.skill;
        const uploads =
            preparing &&
            message.attachments.some((attachment) => attachment.kind === "workspaceFile")
                ? await cloudUploadsPrepare(message.attachments)
                : undefined;
        const first = preparing
            ? {
                  text: happyAgentMessageTextOf(message.text, message.attachments),
                  images: message.attachments.length
                      ? await happyAgentImageInputsOf(message.attachments)
                      : [],
                  ...(uploads ? { uploads } : {}),
              }
            : undefined;
        if (disposed) return;
        // Another draft was opened while this one's files were read. Resolving
        // would clear what was written here with no task made for it.
        if (composerSent !== botCreateComposer)
            throw new UserError(t().desktop.cloudMessages.taskNotSavedRetry);
        if (composerSent.getState().revision !== revision) return;
        const creating = list.taskCreate({
            ...(first ? { first } : {}),
            ...(name.length === 0 ? {} : { name }),
            ...(selection === undefined ? {} : { selection }),
        });
        // No handoff until the task and its entire first message are safe.
        // In particular a quota failure leaves the same files in this composer.
        if (creating.queued) {
            try {
                await creating.queued;
            } catch {
                throw new UserError(t().desktop.cloudMessages.taskNotSavedRetry);
            }
            if (disposed || composerSent !== botCreateComposer) return;
        }
        const { location } = creating;
        // What was written since it was sent follows the reader into the task,
        // which is made: left here, sending it would make another.
        const written = composerSent.getState();
        if (written.revision !== revision)
            void conversationDraftCarry(location.sessionId, {
                text: written.text,
                attachments: written.attachments,
            }).catch(() => undefined);
        // The next new session starts the way this one did.
        if (selection) client.models.selectionStarted(selection);
        const held = createDraftHold(
            { ...pending, submitting: false, error: undefined },
            composerSent,
        );
        createDraftsSent.add(held);
        recompute();
        output({ type: "conversationOpenRequested", location });
        const created = creating.created.then(
            () => {
                activityRecord({
                    kind: "taskCreated",
                    source: "sidebar",
                    result: HAPPY_AGENT_ACTION_OK,
                });
                // Its words are the conversation's now; the composer that sent
                // them hears the send settle and is let go of.
                if (createDraftsSent.delete(held)) held.unsubscribeSessionDraft?.();
            },
            (error: unknown) => {
                activityRecord({
                    kind: "taskCreated",
                    source: "sidebar",
                    result: happyAgentActionFailed(error),
                });
                if (createDraftsSent.delete(held) && !disposed) {
                    createDraftReturn(purpose, held);
                }
                throw happyAgentUserError(error);
            },
        );
        void created.catch(() => undefined);
        try {
            if (!creating.queued) {
                // A file copied or uploaded beside the message needs the task's
                // folder, or its agent, to exist; the words and images do not.
                if (message.attachments.some((attachment) => attachment.kind === "workspaceFile"))
                    await created;
                const images = await happyAgentImageInputsOf(message.attachments);
                const { text, files } = await attachmentsPlace(
                    location.groupId,
                    location.sessionId,
                    message.text,
                    message.attachments,
                );
                await withAddressedChat(location.sessionId, (store) =>
                    message.skill === undefined
                        ? store.messageSend(text, images, undefined, files)
                        : skillFirstRun(store, location.sessionId, message.skill, text),
                );
            }
            activityRecord({
                kind: "messageSent",
                target: "session",
                botSystemKey: null,
                taskDepth: 0,
                source: "new_session",
                model: activityModel(selection ?? {}),
                hasAttachment: message.attachments.length > 0,
                steering: false,
            });
        } catch (error) {
            // Retry a failed send in its existing task, without creating another task.
            await created;
            if (!disposed) await conversationDraftCarry(location.sessionId, message);
            throw error;
        }
        await created;
    };

    /**
     * Makes the bot from the draft. Its row stands in the list before the host
     * is asked, so nothing the reader can see waits on the host.
     *
     * With a `message`, that is said to the bot as its first message the
     * moment the host holds it — its images inline, its files placed in the
     * bot's workspace, as a conversation's send does — and the window turns to
     * the conversation with the message already in it, the way a send in any
     * conversation moves the words from the composer into the transcript.
     * Without one, whatever the composer holds, text and attachments alike,
     * follows the reader into the conversation as its draft. Rejects with the
     * host's reason when the bot could not be made, having put the draft back
     * the way it was so the reader can try again rather than retype.
     */
    const botCreateRun = async (message: BotCreateMessage | undefined): Promise<void> => {
        const pending = botCreateDraft;
        const kind = createKindTask(createKind) ? "task" : "bot";
        // Thrown rather than returned: a send that resolved here would be
        // taken by its composer as confirmed, and clear the words it holds.
        if (!pending) throw new Error(`No ${kind} is being made.`);
        if (pending.submitting) throw new Error(t().desktop.workspace.alreadyBeingMade({ kind }));
        // Judged before anything is made, as a group's first message is: a
        // file too large to carry, found out once the bot exists, would leave
        // a bot behind that nobody asked for.
        if (message !== undefined) attachmentsValidate(message.attachments);
        if (kind === "task") {
            if (message === undefined) throw new Error(t().desktop.workspace.firstMessageNeeded);
            return taskCreateRun(pending, message);
        }
        const name = pending.name.trim();
        const selection = botCreateSessionDraft?.get().selection;
        botCreateDraft = { ...pending, submitting: true, error: undefined };
        recompute();
        let created: { readonly location: HappyAgentSessionLocation };
        try {
            // Blank is left out, not sent: an absent name is what asks the
            // host to name it from its first message.
            created = await list.botCreate({
                ...(name.length === 0 ? {} : { name }),
                ...(selection === undefined ? {} : { selection }),
            });
        } catch (error) {
            activityRecord({
                kind: "botCreated",
                source: "sidebar",
                result: happyAgentActionFailed(error),
            });
            if (disposed) return;
            botCreateDraft = { ...pending, submitting: false };
            recompute();
            throw happyAgentUserError(error);
        }
        activityRecord({ kind: "botCreated", source: "sidebar", result: HAPPY_AGENT_ACTION_OK });
        if (disposed) return;
        // The next new session starts the way this one did.
        if (selection) client.models.selectionStarted(selection);
        const { location } = created;
        // The surface stays up, composer and all, until the window turns to
        // the conversation. Everything between here and there is a wait on the
        // host, and a content region that went blank for it would be the one
        // thing on the screen that moved.
        const turn = (): void => {
            // Put down rather than kept. The window follows the bot that was
            // just made, and the next arrival here should meet a fresh draft
            // rather than the one already given away.
            botCreateRelease(false);
            recompute();
            output({ type: "conversationOpenRequested", location });
        };
        if (
            message === undefined ||
            (message.text.trim().length === 0 && message.attachments.length === 0)
        ) {
            // Read now rather than when the host was asked: the composer
            // stayed live while the host answered, and what was typed
            // meanwhile is part of the draft that follows the reader. Carried
            // before the window turns, so the conversation's composer opens
            // holding it: same text, same files, same place, still waiting to
            // be sent.
            const composerState = botCreateComposer?.getState();
            await conversationDraftCarry(location.sessionId, {
                text: composerState?.text ?? "",
                attachments: composerState?.attachments ?? [],
            });
            if (disposed) return;
            turn();
            return;
        }
        // The first message goes before the window turns, so the conversation
        // opens with it already in the transcript rather than with an empty
        // one the message arrives into a moment later — the way a send in any
        // conversation moves the words from the composer into the transcript.
        // It is also the thing that cannot be undone: it is what the host
        // names an unnamed bot from.
        try {
            const images = await happyAgentImageInputsOf(message.attachments);
            const { text, files } = await attachmentsPlace(
                location.groupId,
                location.sessionId,
                message.text,
                message.attachments,
            );
            await withAddressedChat(location.sessionId, (store) =>
                store.messageSend(text, images, undefined, files),
            );
            activityRecord({
                kind: "messageSent",
                // A bot made from here is always the reader's own, never a system bot.
                target: "bot",
                botSystemKey: null,
                taskDepth: 0,
                source: "new_session",
                model: activityModel(selection ?? {}),
                hasAttachment: message.attachments.length > 0,
                steering: false,
            });
        } catch (error) {
            // The bot exists but its first message did not go. It cannot be
            // retried from here — a second attempt would ask for a second bot
            // — so the message is put down in the conversation, the one place
            // the reader is about to look, for them to send again, and the
            // refusal is still reported as an unsent message.
            if (!disposed) {
                await conversationDraftCarry(location.sessionId, message);
                if (!disposed) turn();
            }
            throw error;
        }
        if (disposed) return;
        turn();
    };

    /**
     * Materializes the draft a bot or a task is made from, or comes back to the
     * one already open. Asking for the surface while it is already materialized
     * — coming back to it, or the heading action behind it — must not throw away
     * what is being written into it; asking for the other kind puts it down,
     * because one surface is made on at a time.
     */
    const createDraftOpen = (kind: "bot" | HappyAgentTaskCreatePurpose): void => {
        if (disposed) return;
        if (botCreateDraft && createKind === kind) return;
        if (botCreateDraft) {
            if (botCreateDraft.submitting) return;
            if (createKindTask(createKind) && createKindTask(kind) && botCreateComposer) {
                // A task of the other purpose is set aside, not put down.
                createDraftsParked.set(createKind, {
                    draft: botCreateDraft,
                    composer: botCreateComposer,
                    sessionDraft: botCreateSessionDraft,
                    sessionDraftWriter: botCreateSessionDraftWriter,
                    unsubscribeSessionDraft: unsubscribeBotCreateSessionDraft,
                });
                botCreateComposer = undefined;
                unsubscribeBotCreateSessionDraft = undefined;
                botCreateSessionDraft = undefined;
                botCreateSessionDraftWriter = undefined;
                botCreateSessionDraftGeneration += 1;
                botCreateDraft = undefined;
            } else botCreateRelease(true);
        }
        createKind = kind;
        const parked = createKindTask(kind) ? createDraftsParked.get(kind) : undefined;
        if (parked && createKindTask(kind)) {
            createDraftsParked.delete(kind);
            botCreateDraft = parked.draft;
            botCreateComposer = parked.composer;
            botCreateSessionDraft = parked.sessionDraft;
            botCreateSessionDraftWriter = parked.sessionDraftWriter;
            unsubscribeBotCreateSessionDraft = parked.unsubscribeSessionDraft;
            // A catalog read still in flight when it was set aside never landed.
            if (botCreateSessionDraft === undefined) botCreateSessionDraftEnsure();
            createSkillsFollow();
            recompute();
            return;
        }
        botCreateDraft = { name: "", submitting: false };
        const scope =
            kind === "bugReport" ? BUG_REPORT_CREATE_COMPOSER_SCOPE : BOT_CREATE_COMPOSER_SCOPE;
        const created: ComposerStore = composerStoreCreate(scope, {
            capabilities: { shellMode: false, commands: [], mentions: true },
            output: (event) => {
                // Nothing exists to search for files yet, so the token is
                // answered at once with the people, Surfaces, and chats.
                if (event.type === "mentionQueryUpdated") {
                    if (event.query === undefined || event.trigger === undefined) {
                        mentionRelease(created);
                        return;
                    }
                    mentionAnswer({
                        target: created,
                        query: event.query,
                        trigger: event.trigger,
                        groupId: undefined,
                        current: () => botCreateComposer === created,
                    });
                    return;
                }
                // The composer's own submission lifecycle carries the
                // whole act: pending while the bot is made and the message
                // sent, and failed — with the host's reason and a retry —
                // when the bot could not be made.
                if (event.type === "textSubmitted") {
                    submitting(
                        created,
                        event.revision,
                        () => botCreateRun({ text: event.text, attachments: event.attachments }),
                        event.attachments,
                    );
                    return;
                }
                // A task's first message that names a global skill runs it, as
                // a group's does. Only a submitted draft is run: a skill
                // picked from the menu is written into the draft instead.
                if (event.type !== "commandInvoked" || event.revision === undefined) return;
                if (!createKindTask(kind)) return;
                const text = created.getState().text;
                const skill = {
                    name: event.commandId,
                    ...(event.arguments === undefined ? {} : { arguments: event.arguments }),
                };
                submitting(created, event.revision, () =>
                    botCreateRun({ text, attachments: [], skill }),
                );
            },
        });
        botCreateComposer = created;
        botCreateSessionDraftEnsure();
        createSkillsFollow();
        recompute();
    };

    const createDraftNameUpdate = (name: string): void => {
        if (!botCreateDraft || botCreateDraft.submitting) return;
        botCreateDraft = { ...botCreateDraft, name };
        recompute();
    };

    const createDraftSubmit = async (): Promise<void> => {
        try {
            await botCreateRun(undefined);
        } catch (error) {
            // The surface stays up holding what was typed. It is the only
            // copy of it, and something that failed to be made is something
            // the reader will want to try again rather than retype.
            if (disposed || !botCreateDraft) return;
            botCreateDraft = { ...botCreateDraft, error: happyAgentUserError(error).message };
            recompute();
        }
    };

    const releaseGroup = (): void => {
        groupComposer = undefined;
        unsubscribeGroupSkills?.();
        unsubscribeGroupSkills = undefined;
        unsubscribeGroupDraft?.();
        unsubscribeGroupDraft = undefined;
        groupDraft = undefined;
        groupDraftWriter = undefined;
        // Invalidates a catalog read still in flight, so its draft cannot attach
        // itself to a group that has since been left.
        groupDraftGeneration += 1;
        openGroupId = undefined;
    };

    /**
     * Offers the global skills in a composer whose conversation does not exist
     * yet. Following starts with a fresh read, so the catalog is current each
     * time the composer opens, and `skills.updated` keeps it current while it
     * is open.
     */
    const globalSkillsFollow = (target: ComposerStore): (() => void) => {
        const skills = client.globalSkills();
        const reconcile = (): void =>
            target.getState().composerInput({
                type: "commandsReconciled",
                commands: globalSkillCommandsProject(skills.get().skills),
            });
        const unsubscribe = skills.subscribe(reconcile);
        reconcile();
        return unsubscribe;
    };

    /** Offers the global skills in the addressed group's composer. */
    const groupSkillsFollow = (target: ComposerStore): void => {
        unsubscribeGroupSkills?.();
        unsubscribeGroupSkills = globalSkillsFollow(target);
    };

    /**
     * Offers the global skills in the open task draft's composer, as a group's
     * does: a task's first message may run one. A bot's draft offers none.
     */
    const createSkillsFollow = (): void => {
        const target = createKindTask(createKind) ? botCreateComposer : undefined;
        if (target === createSkillsComposer) return;
        unsubscribeCreateSkills?.();
        createSkillsComposer = target;
        unsubscribeCreateSkills = target && globalSkillsFollow(target);
    };

    /**
     * Materializes the addressed group's session draft from the global model
     * store, seeded with what a new session starts on.
     */
    const groupDraftEnsure = (groupId: HappyAgentGroupId): void => {
        const current = ++groupDraftGeneration;
        void client.models.load().then(
            (loaded) => {
                if (disposed || groupDraftGeneration !== current || openGroupId !== groupId) return;
                // The catalog may have moved on since this load answered.
                const latest = client.models.get();
                const models = latest.type === "ready" ? latest : loaded;
                const owned = happyAgentSessionDraftStoreOwnedCreate({
                    catalog: models.catalog,
                    selection: models.defaultSelection,
                    modelSelect: (current, input) => client.models.modelSelect(current, input),
                    effortRemembered: (providerId, modelId) =>
                        client.models.effortRemembered(providerId, modelId),
                });
                groupDraft = owned.store;
                groupDraftWriter = owned.writer;
                unsubscribeGroupDraft = draftSelectionFollow(owned.store);
                recompute();
            },
            () => undefined,
        );
    };

    /** Reports a newly created conversation so the router can address it. */
    const openRequest = (location: HappyAgentSessionLocation | undefined): void => {
        if (location) output({ type: "conversationOpenRequested", location });
    };

    /**
     * Starts the conversation a newly created workspace comes with, and
     * addresses it.
     *
     * The configuration is what a new session starts on, exactly as a new tab
     * in an existing workspace takes it: this is that same act, performed for
     * the reader because asking for a workspace is asking to work in one.
     *
     * It is synchronous: the conversation is named in the same call stack that
     * named the workspace, which is before the checkout exists, so the reader
     * lands on a workspace that already has its tab and writes into that
     * session's own composer from the first frame. Only the daemon's side of
     * the creation waits for the directory.
     */
    const worktreeFirstConversationStart = (
        worktreeId: HappyAgentWorktreeId,
    ): HappyAgentSessionLocation | undefined => {
        const models = client.models.get();
        const selection = models.type === "ready" ? models.defaultSelection : undefined;
        const create: HappyAgentSessionCreateInput = {
            cwd: "",
            worktreeId,
            ...(selection ? selectionCreateFields(selection) : {}),
        };
        const location = list.worktreeSessionStart(worktreeId, create);
        openRequest(location);
        return location;
    };

    /**
     * Reads which applications this host can open a project in. Detecting them
     * costs process launches, so only one read is ever in flight; a failure
     * simply clears that flag, and the next start or tick asks again.
     */
    const openInTargetsRefresh = (): void => {
        if (openInTargetsReading) return;
        openInTargetsReading = true;
        void client.openInTargetsRead().then(
            (result) => {
                openInTargetsReading = false;
                if (disposed) return;
                openInTargets = result.targets;
                // What was opened last is the host's memory of this reader's
                // choice, so it stands even when detection did not list it;
                // anything already chosen in this run is newer and stands over
                // it. Detection does get the last word on how that application
                // looks, since a reinstall can change its icon or its name.
                const remembered = openInRecent ?? result.recent;
                openInRecent =
                    openInTargets.find((target) => target.id === remembered?.id) ?? remembered;
                recompute();
            },
            () => {
                openInTargetsReading = false;
            },
        );
    };

    /** Whether a listed directory is the task's own folder, or one inside it. */
    const contextDirectory = (path: string): boolean =>
        path === HAPPY_AGENT_TASK_CONTEXT_PATH || taskContextFile(path);

    /** Whether a directory is in a tree being shown: the task's own, or every file. */
    const fileTreeShown = (groupId: HappyAgentGroupId, path: string): boolean =>
        contextDirectory(path) || fileScopeOf(groupId) === "all";

    const workspaceFilesDirectorySet = (
        path: string,
        directory: HappyAgentWorkspaceFileTreeDirectory,
    ): void => {
        const directories = new Map(workspaceFiles?.directories ?? []);
        if (workspaceContextAgent !== undefined && path === "") {
            // The task's own files have a section of their own.
            const entries = directory.entries.filter(
                (entry) => entry.path !== HAPPY_AGENT_TASK_CONTEXT_PATH,
            );
            directories.set(path, { ...directory, entries });
        } else directories.set(path, directory);
        workspaceFiles = { ...workspaceFiles, directories };
    };

    /**
     * Starts one queued directory read. The root, and any folder of a task's
     * Context, follows all of its pages because it has no row on which to place
     * a "Show more" affordance; every other reads exactly one page and exposes the rest
     * explicitly. A refresh reads as far as the reader had already come.
     */
    function workspaceFilesDirectoryLoadStart(
        request: HappyAgentWorkspaceFileTreeLoadRequest,
    ): void {
        if (
            workspaceFilesGroupId !== request.groupId ||
            workspaceFilesGeneration !== request.generation
        )
            return;
        const previous = workspaceFiles?.directories.get(request.path);
        if (previous?.loading) return;
        workspaceFileTreeLoadsActive += 1;
        const shown = previous?.entries ?? [];
        let entries = request.refresh ? [] : [...shown];
        let nextCursor = request.cursor;
        workspaceFilesDirectorySet(request.path, {
            entries: shown,
            loading: true,
            ...(request.refresh ? { refreshing: true } : {}),
            ...(request.refresh && previous?.error ? { error: true } : {}),
            ...(request.refresh
                ? previous?.nextCursor === undefined
                    ? {}
                    : { nextCursor: previous.nextCursor }
                : request.cursor === undefined
                  ? {}
                  : { nextCursor: request.cursor }),
        });
        // A refresh keeps the listing in place, so it never turns the panel
        // back into a loading state under the reader.
        if (request.path === "" && !request.refresh) workspaceFilesLoading = true;
        recompute();

        const finish = (
            failed: boolean,
            unavailable?: HappyAgentWorkspaceFilesUnavailable | "gone",
        ): void => {
            workspaceFileTreeLoadsActive -= 1;
            if (
                !disposed &&
                request.generation === workspaceFilesGeneration &&
                request.groupId === workspaceFilesGroupId
            ) {
                if (unavailable === "gone") {
                    workspaceFilesRefreshPending.delete(request.path);
                    workspaceContextFolderGone(request.groupId, request.path);
                    workspaceFilesDirectoryLoadPump();
                    return;
                }
                // Nothing in this checkout can be listed, so what was listed
                // before is no longer shown either.
                if (unavailable !== undefined) {
                    workspaceFilesReset(unavailable);
                    recompute();
                    workspaceFilesDirectoryLoadPump();
                    return;
                }
                // A refresh that failed leaves the last good listing standing.
                const settled =
                    failed && request.refresh
                        ? shown
                        : contextDirectory(request.path)
                          ? taskContextEntriesKeep(shown, entries)
                          : entries;
                const cursor = failed && request.refresh ? previous?.nextCursor : nextCursor;
                workspaceFilesDirectorySet(request.path, {
                    entries: settled,
                    ...(failed ? { error: true } : {}),
                    loading: false,
                    ...(cursor === undefined ? {} : { nextCursor: cursor }),
                });
                if (request.path === "") workspaceFilesLoading = false;
                recompute();
                if (workspaceFilesRefreshPending.delete(request.path))
                    workspaceFilesDirectoryLoadSchedule(request.groupId, request.path, {
                        refresh: true,
                    });
                // What was just listed may hold folders already standing open.
                if (!failed) workspaceFilesOpenedEnsure(request.groupId);
            }
            workspaceFilesDirectoryLoadPump();
        };

        void (async (): Promise<HappyAgentWorkspaceFilesUnavailable | "gone" | undefined> => {
            do {
                const context =
                    workspaceContextAgent !== undefined && contextDirectory(request.path);
                const read = await client.workspaceFileTreeRead(
                    request.groupId,
                    request.path,
                    nextCursor,
                    context ? workspaceContextAgent : undefined,
                );
                if (read.kind === "gone") return "gone";
                if (read.kind === "unavailable") {
                    // An unavailable context directory must not reset the computer tree.
                    if (context) throw new UserError(t().desktop.fileLink.noSuchFile);
                    return read.reason;
                }
                entries = [...entries, ...read.page.entries];
                nextCursor = read.page.nextCursor;
            } while (
                nextCursor !== undefined &&
                (request.path === "" ||
                    contextDirectory(request.path) ||
                    (request.refresh === true && entries.length < shown.length))
            );
            return undefined;
        })().then(
            (unavailable) => finish(unavailable !== undefined, unavailable),
            () => finish(true),
        );
    }

    /** Fills the three transport slots from the most-recent-intent end of the queue. */
    function workspaceFilesDirectoryLoadPump(): void {
        if (!active || disposed) return;
        while (
            workspaceFileTreeLoadsActive < HAPPY_AGENT_WORKSPACE_FILE_TREE_MAX_CONCURRENT_LOADS &&
            workspaceFileTreeLoadQueue.length > 0
        ) {
            const request = workspaceFileTreeLoadQueue.shift()!;
            if (
                request.generation !== workspaceFilesGeneration ||
                request.groupId !== workspaceFilesGroupId ||
                workspaceFiles?.directories.get(request.path)?.loading
            )
                continue;
            workspaceFilesDirectoryLoadStart(request);
        }
    }

    /** Adds or promotes one directory request, so the latest intent runs next. */
    function workspaceFilesDirectoryLoadSchedule(
        groupId: HappyAgentGroupId,
        path: string,
        read: { readonly cursor?: string; readonly refresh?: true } = {},
    ): void {
        if (disposed || workspaceFilesGroupId !== groupId) return;
        // A checkout the host says is not there answers every read with a
        // refusal, so it is not asked; its record changing is what asks again.
        if (workspaceFilesCheckoutReconcile()) return;
        if (workspaceFiles?.directories.get(path)?.loading) {
            if (read.refresh) workspaceFilesRefreshPending.add(path);
            return;
        }
        const queued = workspaceFileTreeLoadQueue.findIndex(
            (request) =>
                request.generation === workspaceFilesGeneration &&
                request.groupId === groupId &&
                request.path === path,
        );
        // A queued refresh already reads the directory from its first page,
        // which is everything a "Show more" for it could have asked for.
        const refresh = read.refresh ?? workspaceFileTreeLoadQueue[queued]?.refresh;
        if (queued >= 0) workspaceFileTreeLoadQueue.splice(queued, 1);
        workspaceFileTreeLoadQueue.unshift({
            ...(refresh || read.cursor === undefined ? {} : { cursor: read.cursor }),
            generation: workspaceFilesGeneration,
            groupId,
            path,
            ...(refresh ? { refresh } : {}),
        });
        if (path === "" && !refresh && !workspaceFilesLoading) {
            workspaceFilesLoading = true;
            recompute();
        }
        workspaceFilesDirectoryLoadPump();
    }

    /**
     * Keeps the tree in step with whether its checkout has a folder at all, and
     * answers whether it has none. A workspace that is still being created, or
     * is on its way out, lists nothing and says so; the moment its record says
     * the folder is there, the root is read without the reader reopening it.
     */
    function workspaceFilesCheckoutReconcile(): boolean {
        const groupId = workspaceFilesGroupId;
        if (groupId === undefined) return false;
        if (list.groupCheckoutUnavailable(groupId)) {
            if (workspaceFiles?.unavailable !== "checkoutUnavailable") {
                workspaceFilesReset("checkoutUnavailable");
                recompute();
            }
            return true;
        }
        if (workspaceFiles?.unavailable === "checkoutUnavailable") {
            workspaceFilesReset();
            // Through the same door as any other open, so a conversation with
            // no compute is still not asked.
            if (groupId === addressedGroupId && fileScopeOf(groupId) === "all")
                workspaceFilesEnsure(groupId);
            recompute();
        }
        return false;
    }

    /** Loads a directory once, or retries the page that most recently failed. */
    const workspaceFilesDirectoryEnsure = (groupId: HappyAgentGroupId, path: string): void => {
        const directory = workspaceFiles?.directories.get(path);
        if (directory !== undefined && directory.error !== true) return;
        workspaceFilesDirectoryLoadSchedule(
            groupId,
            path,
            directory?.nextCursor === undefined ? {} : { cursor: directory.nextCursor },
        );
    };

    /**
     * Reads every folder the reader can see standing open that has no listing
     * yet. Which folders are open is remembered per checkout, so a reload, a
     * return from another checkout, a decision made while the panel showed only
     * the changes, or a folder that has only just appeared on disk can all show
     * one open with nothing read behind it; a hover would be the only thing to
     * read it then. A folder whose read failed is listed already, as failed, so
     * this never retries it: that stays the reader's call. Nor does it promote a
     * read already waiting in the queue over whatever the reader asked for last.
     */
    function workspaceFilesOpenedEnsure(groupId: HappyAgentGroupId): void {
        // The open set belongs to the addressed checkout, and only the listing
        // of that same checkout, shown in All Files, is drawn with it.
        if (addressedGroupId !== groupId || workspaceFilesGroupId !== groupId) return;
        const visit = (path: string): void => {
            for (const entry of workspaceFiles?.directories.get(path)?.entries ?? []) {
                if (entry.kind !== "directory" || !fileTreeExpanded.has(entry.path)) continue;
                if (workspaceFiles?.directories.has(entry.path)) visit(entry.path);
                else if (
                    !workspaceFileTreeLoadQueue.some(
                        (request) =>
                            request.generation === workspaceFilesGeneration &&
                            request.path === entry.path,
                    )
                )
                    workspaceFilesDirectoryEnsure(groupId, entry.path);
            }
        };
        if (fileScopeOf(groupId) === "all") visit("");
    }

    /**
     * Re-reads every listed directory a disk change touched. The daemon names a
     * changed entry by its own path, and that entry is a row of its parent's
     * listing, so the parent is what reads again; a change without paths
     * (a lost watch, a reconnect) re-reads everything listed.
     */
    const workspaceFilesTreeInvalidate = (
        groupId: HappyAgentGroupId,
        paths: readonly string[] | null,
    ): void => {
        if (workspaceFilesGroupId !== groupId || workspaceFiles === undefined) return;
        const stale =
            paths === null
                ? [...workspaceFiles.directories.keys()]
                : [
                      ...new Set(
                          paths.map((path) => {
                              const slash = path.lastIndexOf("/");
                              return slash < 0 ? "" : path.slice(0, slash);
                          }),
                      ),
                  ].filter((path) => workspaceFiles?.directories.has(path));
        for (const path of stale)
            workspaceFilesDirectoryLoadSchedule(groupId, path, { refresh: true });
    };

    /**
     * Drops every listed directory of the checkout and retires reads in flight,
     * leaving the tree empty or, given a reason, saying why nothing can be
     * listed. The task's own files stand: no computer holds them.
     */
    function workspaceFilesReset(unavailable?: HappyAgentWorkspaceFilesUnavailable): void {
        const directories = new Map(
            [...(workspaceFiles?.directories ?? [])].flatMap(
                ([path, directory]): [string, HappyAgentWorkspaceFileTreeDirectory][] => {
                    if (!contextDirectory(path)) return [];
                    if (!directory.loading) return [[path, directory]];
                    // One being read again keeps what it listed.
                    const { refreshing: _refreshing, ...listed } = directory;
                    return directory.entries.length === 0
                        ? []
                        : [[path, { ...listed, loading: false }]];
                },
            ),
        );
        workspaceFiles = unavailable === undefined ? { directories } : { directories, unavailable };
        workspaceFileTreeLoadQueue = [];
        workspaceFilesRefreshPending = new Set();
        workspaceFilesGeneration += 1;
        workspaceFilesLoading = false;
        // A read of the task's own files this retired is asked for again.
        if (workspaceContextAgent !== undefined && filesOpenSection === "context")
            workspaceContextRefresh();
    }

    /**
     * The compute the addressed conversation states, when its chat has arrived.
     * The chat still held while navigation moves to another conversation says
     * nothing about the new one.
     */
    const addressedComputeOf = (): HappyAgentCompute | undefined => {
        const chat = chatStore?.get();
        return chat !== undefined && chat.sessionId === address.conversationId
            ? chat.compute
            : undefined;
    };

    /**
     * Points the listings at the addressed group and, in a task, at its agent's
     * own folder. A project has one context folder for everyone in it, so its
     * listing stands while the reader moves between its agents, whose
     * computers' files are each their own.
     */
    const workspaceFilesOwnerSet = (groupId: HappyAgentGroupId): void => {
        const chatId = address.conversationId;
        const project = teamProjectFind(groupId);
        const contextAgent =
            project !== undefined
                ? (project.conversation.id as HappyAgentSessionId)
                : client.happyCloud === true &&
                    chatId !== undefined &&
                    layoutOwnerFind(chatId, groupId) !== undefined
                  ? chatId
                  : undefined;
        const filesAgent = project === undefined ? undefined : chatId;
        if (workspaceFilesGroupId !== groupId || contextAgent !== workspaceContextAgent) {
            workspaceFilesGroupId = groupId;
            workspaceContextAgent = contextAgent;
            workspaceFilesAgent = filesAgent;
            // Another agent's files are none of this listing's.
            workspaceFiles = undefined;
            workspaceFilesReset();
        } else if (workspaceFilesAgent !== filesAgent) {
            workspaceFilesAgent = filesAgent;
            workspaceFilesReset();
        }
    };

    /** Lists the task's own files: what is missing now, and what was listed before again. */
    const workspaceContextEnsure = (groupId: HappyAgentGroupId): void => {
        workspaceFilesOwnerSet(groupId);
        workspaceContextRefresh();
    };

    /** Reads what the open section lists, if it is one of the two listings. */
    const filesSectionEnsure = (groupId: HappyAgentGroupId): void => {
        const section = filesSectionOpen();
        if (section === "context") workspaceContextEnsure(groupId);
        else if (section === "files" && fileScopeOf(groupId) === "all")
            workspaceFilesEnsure(groupId);
    };

    /** Reads the folder of the task's own files the reader is in again. */
    function workspaceContextRefresh(): void {
        const groupId = workspaceFilesGroupId;
        if (groupId === undefined || groupId !== addressedGroupId) return;
        if (workspaceContextAgent === undefined) return;
        const { folder } = contextBrowseOf(workspaceContextAgent);
        const directory = workspaceFiles?.directories.get(folder);
        // One being read already answers with what is there now.
        if (directory?.loading) return;
        workspaceFilesDirectoryLoadSchedule(
            groupId,
            folder,
            directory === undefined ? {} : { refresh: true },
        );
    }

    /** Shows the task's own files as the reader now browses them, and reads what is shown again. */
    const contextBrowseSet = (change: Partial<TaskContextBrowse>): void => {
        if (workspaceContextAgent === undefined) return;
        const browse = contextBrowseOf(workspaceContextAgent);
        const next = { ...browse, ...change };
        contextBrowses.set(workspaceContextAgent, next);
        if (next.folder !== browse.folder) workspaceContextRefresh();
        recompute();
    };

    /**
     * Takes a folder that is not there any more out of the task's own files.
     * A reader in it, or deeper, is taken to the folder that held it, which
     * is read again too, and so on up to one that is still there.
     */
    function workspaceContextFolderGone(groupId: HappyAgentGroupId, path: string): void {
        const parent = taskContextParent(path);
        const directories = new Map(workspaceFiles?.directories ?? []);
        for (const held of directories.keys())
            if (taskContextWithin(path, held)) directories.delete(held);
        const listed = directories.get(parent);
        if (listed?.entries.some((entry) => entry.path === path))
            directories.set(parent, {
                ...listed,
                entries: listed.entries.filter((entry) => entry.path !== path),
            });
        workspaceFiles = { ...workspaceFiles, directories };
        if (
            workspaceContextAgent !== undefined &&
            groupId === addressedGroupId &&
            taskContextWithin(path, contextBrowseOf(workspaceContextAgent).folder)
        )
            contextBrowseSet({ folder: parent, selection: undefined });
        else recompute();
    }

    /**
     * Opens the all-files tree at its root once per group. Switching sessions in
     * one checkout reuses every branch already materialized; switching checkouts
     * retires in-flight pages and starts with one root read. A root already
     * listed is still walked for open folders, because which ones stand open can
     * change while the panel shows only the changes.
     *
     * With no compute there is nothing to list until a computer is attached.
     */
    const workspaceFilesEnsure = (groupId: HappyAgentGroupId): void => {
        workspaceFilesOwnerSet(groupId);
        const root = workspaceFiles?.directories.get("");
        if (root !== undefined && root.error !== true) {
            workspaceFilesOpenedEnsure(groupId);
            return;
        }
        // A server without the route will not grow one by asking again.
        if (workspaceFiles?.unavailable === "unsupported") return;
        if (addressedComputeOf()?.kind === "none") {
            if (workspaceFiles?.unavailable !== "noCompute") {
                workspaceFilesReset("noCompute");
                recompute();
            }
            return;
        }
        if (workspaceFiles?.unavailable !== undefined)
            workspaceFiles = { directories: workspaceFiles.directories };
        workspaceFilesDirectoryEnsure(groupId, "");
    };

    /**
     * Follows the open conversation's compute into its checkout's tree. Losing
     * compute leaves nothing to list; gaining it, or its machine coming online,
     * reads the root and every folder standing open again, so the files appear
     * without the reader reopening the panel. A Happy Agent states no compute,
     * so its tree never passes through here.
     */
    const workspaceFilesComputeReconcile = (compute: HappyAgentCompute | undefined): void => {
        if (compute === undefined) return;
        const next =
            compute.kind === "none" ? "none" : compute.online === false ? "offline" : "attached";
        const previous = workspaceFilesCompute;
        if (next === previous) return;
        workspaceFilesCompute = next;
        const groupId = addressedGroupId;
        if (groupId === undefined || workspaceFilesGroupId !== groupId || !workspaceFiles) return;
        if (next === "none") {
            if (workspaceFiles.unavailable === "noCompute") return;
            workspaceFilesReset("noCompute");
            recompute();
            return;
        }
        // Bound to a machine that is still coming up is worth asking once; a
        // machine that went away keeps what was listed until it is back.
        if (next === "offline" && previous !== "none") return;
        const root = workspaceFiles.directories.get("");
        if (workspaceFiles.unavailable !== undefined || root === undefined || root.error) {
            // Open folders are read once the root lists them again.
            workspaceFilesReset();
            workspaceFilesDirectoryEnsure(groupId, "");
            recompute();
            return;
        }
        // A listing read before the machine went away may have moved on since.
        if (previous !== undefined) workspaceFilesTreeInvalidate(groupId, null);
    };

    /**
     * A machine coming online does not restate the compute of the agents it
     * serves, so a tree waiting on an offline machine asks again whenever any
     * runner changes. Nothing else listens: the hint names no agent.
     */
    const workspaceFilesRunnersChanged = (): void => {
        const groupId = workspaceFilesGroupId;
        if (
            groupId === undefined ||
            groupId !== addressedGroupId ||
            workspaceFiles?.unavailable !== "computeOffline"
        )
            return;
        workspaceFilesReset();
        workspaceFilesDirectoryEnsure(groupId, "");
        recompute();
    };

    /**
     * What the host's own answer means for this workspace's addressing and for a
     * destructive intent the reader is holding. It runs only when the list
     * reports a newly applied authoritative read, so nothing here can be
     * triggered by an optimistic row change or by a request still in flight.
     *
     * Two things are settled from it. A group the catalog no longer holds is no
     * longer addressable, however it went — archived here, from another window,
     * or on the machine itself — so its removal is reported once for the owner
     * to take out of its navigation. And a pending archive is checked against
     * the entity it names: gone means the outcome the reader asked for already
     * holds, and a renamed project means the sentence they are being asked to
     * confirm is about to stop matching, so the confirmation is restarted on the
     * new name rather than left standing over a stale copy.
     */
    /**
     * Reports the bot subtasks the list stopped carrying since the last read:
     * gone from the host's tree, or archived here, which takes the row at
     * once as the reader asked, before the host answers. A reader
     * inside one is sent to the nearest conversation above it still listed:
     * its parent task, or its bot.
     */
    const subtasksRemovedApply = (): void => {
        const snapshot = list.get();
        if (snapshot.projects.type !== "ready") return;
        const previous = subtasksListed;
        const current = subtaskIndex([...snapshot.bots, ...snapshot.tasks]);
        subtasksListed = current;
        if (previous === undefined) return;
        const removed = [...previous].filter(([id]) => !current.has(id));
        if (removed.length === 0) return;
        const bots = new Map(
            [...snapshot.bots, ...snapshot.tasks].map((root) => [
                root.conversation.id,
                {
                    groupId: root.workspaceId,
                    sessionId: root.conversation.id as HappyAgentSessionId,
                },
            ]),
        );
        const addressed =
            address.conversationId === undefined ? undefined : previous.get(address.conversationId);
        let open: HappyAgentSessionLocation | undefined;
        if (addressed !== undefined && !current.has(address.conversationId!)) {
            let parentId: string | undefined = addressed.parentId;
            while (parentId !== undefined && open === undefined) {
                open = current.get(parentId)?.location ?? bots.get(parentId);
                parentId = previous.get(parentId)?.parentId;
            }
        }
        output({
            type: "subtasksRemoved",
            removed: removed.map(([, entry]) => entry.location),
            ...(open === undefined ? {} : { open }),
        });
    };

    const catalogAuthoritativeApply = (): void => {
        const listSnapshot = list.get();
        if (listSnapshot.catalogRevision === catalogRevisionSeen) return;
        catalogRevisionSeen = listSnapshot.catalogRevision;
        const projects = listSnapshot.projects;
        if (projects.type !== "ready") return;
        const listedIds = new Set<string>();
        for (const project of projects.value) {
            listedIds.add(project.id);
            for (const worktree of project.worktrees) listedIds.add(worktree.id);
        }
        // A bot is addressed through its own workspace, which hangs off no
        // project. It is listed here so an open bot counts as confirmed rather
        // than as an address the host has never answered for, and so archiving
        // one moves the reader off it the way archiving a project does.
        for (const bot of listSnapshot.bots) listedIds.add(bot.workspaceId);
        // A joined task is addressed the same way; leaving one moves the reader
        // off it the way archiving a bot does.
        for (const task of listSnapshot.tasks) listedIds.add(task.workspaceId);
        // Unarchive and join arrive separately. Keep the address through the
        // active, unjoined read between them instead of reporting a removal.
        const visitingId = taskVisit?.visitingId;
        if (visitingId !== undefined) {
            const visiting = listSnapshot.taskDirectory.find((task) => task.id === visitingId);
            if (visiting) listedIds.add(visiting.workspaceId);
        }
        // An archived task stays addressable: its row leaves the sidebar, but a
        // reader with it open keeps reading it. One they archived themselves
        // from here is closed, the way leaving one is, and so is a draft
        // wherever it was archived: archiving a draft discards it, and there
        // is no conversation in it left to read.
        for (const task of listSnapshot.tasksArchived)
            if (!tasksArchivedHere.has(task.id) && task.draft !== true)
                listedIds.add(task.workspaceId);
        for (const subtask of happyAgentBotSubtasks([...listSnapshot.bots, ...listSnapshot.tasks]))
            listedIds.add(subtask.workspaceId);
        // A quest taken from the reader keeps its page, which says so. It is an
        // ordinary one again once it is given back, and forgotten once left.
        if (questLost !== undefined) {
            if (questLost !== addressedGroupId || listedIds.has(questLost)) questLost = undefined;
            else listedIds.add(questLost);
        }
        // Removed means it was here and is not any more. A group the host has
        // never confirmed is a group still arriving — a worktree just reserved,
        // a URL opened before the first read landed — and reporting one of
        // those would eject the reader from work they are in the middle of
        // starting. Each removal is reported once: the next read compares
        // against this one, which no longer lists it. The address itself is
        // left alone: replacing it is the owner's answer to this, and the
        // surfaces below still describe where the reader was until that lands.
        const removedGroupIds = [...authoritativeGroupIds].filter((id) => !listedIds.has(id));
        authoritativeGroupIds = listedIds;
        for (const groupId of removedGroupIds)
            output({ type: "groupRemoved", groupId: groupId as HappyAgentGroupId });
        if (groupArchive && !groupArchive.submitting) {
            const pendingArchive = groupArchive;
            const project = projects.value.find(
                (candidate) => candidate.id === pendingArchive.projectId,
            );
            const currentName =
                pendingArchive.kind === "project"
                    ? project?.name
                    : project?.worktrees.find(
                          (candidate) => candidate.id === pendingArchive.worktreeId,
                      )?.name;
            if (currentName === undefined) groupArchive = undefined;
            else if (currentName !== pendingArchive.name)
                groupArchive = { ...pendingArchive, name: currentName, error: undefined };
        }
        // A submission owns its own confirmation until it settles; the read that
        // proves it archived is the one that closes it, from `projectArchiveSubmit`.
        if (!projectArchive || projectArchive.submitting) return;
        const project = projects.value.find(
            (candidate) => candidate.id === projectArchive?.projectId,
        );
        if (!project) {
            projectArchive = undefined;
            return;
        }
        if (project.name === projectArchive.name) return;
        projectArchive = {
            projectId: projectArchive.projectId,
            name: project.name,
            submitting: false,
        };
    };

    const pendingProjectClonesApply = (): void => {
        if (pendingProjectClones.size === 0) return;
        const listSnapshot = list.get();
        const projects =
            listSnapshot.projects.type === "ready" ? listSnapshot.projects.value : undefined;
        for (const [projectId, pending] of pendingProjectClones) {
            const failure = listSnapshot.projectCreateFailures.get(projectId);
            if (failure) {
                pendingProjectClones.delete(projectId);
                activityRecord({
                    kind: "projectAdded",
                    source: "clone_github",
                    result: happyAgentActionFailed(failure),
                });
                if (pending.generation === projectCloneGeneration && projectClone === undefined) {
                    projectClone = {
                        repository: pending.repository,
                        submitting: false,
                        error: failure.message,
                    };
                }
                continue;
            }
            const project = projects?.find((candidate) => candidate.id === projectId);
            if (project && project.lifecycle.phase !== "creating") {
                pendingProjectClones.delete(projectId);
                // The host answered for the clone in the row's own lifecycle:
                // a checkout it could not prepare is a refusal, anything else
                // is a project to work in.
                activityRecord({
                    kind: "projectAdded",
                    source: "clone_github",
                    result:
                        project.lifecycle.phase === "failed"
                            ? { ok: false, failure: "refused" }
                            : HAPPY_AGENT_ACTION_OK,
                });
            }
        }
    };

    const sessionCreateFailureApply = (): void => {
        if (openId === undefined) return;
        const failure = list.get().sessionCreateFailures.get(openId);
        if (
            failure === undefined ||
            (conversation.type === "error" && conversation.error === failure)
        )
            return;
        acquisitionGeneration += 1;
        acquiringId = undefined;
        releaseConversation();
        conversation = { type: "error", error: failure };
    };

    /**
     * Hands the connection's current catalog to the open drafts, so their
     * pickers list what the daemon offers now rather than what it offered when
     * they were opened. The reader's selection stays as they left it.
     */
    const draftsCatalogApply = (): void => {
        const models = client.models.get();
        if (models.type !== "ready") return;
        draftsCatalogApplying = true;
        try {
            groupDraftWriter?.catalogChanged(models.catalog);
            botCreateSessionDraftWriter?.catalogChanged(models.catalog);
        } finally {
            draftsCatalogApplying = false;
        }
    };

    const start = (): void => {
        active = true;
        const reconcileFileDocuments = fileDocumentsReconcileOnStart;
        fileDocumentsReconcileOnStart = false;
        if (reconcileFileDocuments) {
            readyDocumentCache.clear();
            readyDocumentCacheWeight = 0;
            fileTabLoadedIdentities.clear();
            // The listing may also be stale for the same reason: nobody was
            // hearing about the disk while this surface was off screen.
            if (workspaceFilesGroupId !== undefined)
                workspaceFilesTreeInvalidate(workspaceFilesGroupId, null);
        }
        workspaceFilesDirectoryLoadPump();
        filePreprocessLoadPump();
        // A read held back until the server said whether it keeps the
        // reader's place goes once it has.
        let readsAvailability = client.conversationReads()?.get().availability;
        unsubscribeConversationReads = client.conversationReads()?.subscribe(() => {
            const availability = client.conversationReads()?.get().availability;
            if (availability === readsAvailability) return;
            readsAvailability = availability;
            if (openId) conversationRead(openId, conversationSummaryFind(openId)?.unread);
        });
        unsubscribeList = list.subscribe(() => {
            if (openId) conversationRead(openId);
            // A group addressed before its sessions arrived could not have its
            // remembered files reopened yet; the list saying which sessions it
            // has is what makes that possible.
            if (addressedGroupId !== undefined) groupRestore(addressedGroupId);
            fileTabsReconcile();
            reviewsReconcileGit();
            pendingProjectClonesApply();
            sessionCreateFailureApply();
            openConversationReadApply();
            workspaceFilesCheckoutReconcile();
            // A restored Files panel can be addressed before the task catalog arrives.
            if (
                client.happyCloud === true &&
                addressedGroupId !== undefined &&
                workspaceContextAgent === undefined &&
                filesSectionOpen() !== undefined &&
                address.conversationId !== undefined &&
                layoutOwnerFind(address.conversationId, addressedGroupId)
            )
                filesSectionEnsure(addressedGroupId);
            catalogAuthoritativeApply();
            subtasksRemovedApply();
            retainedListApply();
            taskVisitApply();
            teamProjectOpenApply();
            recompute();
        });
        // The tree already listed is where removals are counted from.
        subtasksRemovedApply();
        unsubscribeWorkspaceFiles = client.workspaceFilesSubscribe(workspaceFilesChanged);
        unsubscribeComputeRunners = client.computeRunnersSubscribe(() => {
            workspaceFilesRunnersChanged();
            panel.computeRunnersChanged();
        });
        // The addressed conversation survives losing every subscriber (the URL
        // still names it), so remounting re-acquires it rather than opening
        // nothing.
        if (openId) acquireConversation(openId);
        for (const tab of fileTabs) {
            const revalidation = fileTabRevalidations.get(tab.id);
            if (reconcileFileDocuments || tab.loading || revalidation !== undefined)
                fileLoad(tab.id, revalidation?.revision ?? tab.revision);
        }
        // Which applications exist is a property of the host, not of anything
        // being opened, so it is read once the workspace is actually on screen
        // rather than when it is constructed — and read again on every start,
        // because an application installed since the last one belongs in the
        // menu. There is no channel that announces an install, so a surface
        // left open all day polls for it; the cadence is hours rather than
        // seconds because that is how often the answer can change.
        openInTargetsRefresh();
        openInTargetsTimer ??= setInterval(openInTargetsRefresh, OPEN_IN_TARGETS_REFRESH_MS);
        if (filesOpenSection === "context") contextPollStart();
        // The daemon can change what it offers at any time — a provider
        // switched on, or a restart onto another configuration — and the open
        // drafts and a conversation still showing the machine's defaults list
        // exactly that. A catalog that moved while nobody watched lands now.
        // Whether the server shows what a task holds decides what main draws.
        unsubscribeContents = contents?.subscribe(() => {
            teamProjectOpenApply();
            recompute();
        });
        unsubscribeTaskAccess = client.taskAccessSubscribe?.((lost) => {
            const { layoutOwner, taskContent } = snapshotStore.getState();
            if (
                lost !== null &&
                taskContent?.kind === "quest" &&
                layoutOwner?.kind === "task" &&
                layoutOwner.task.id === lost.taskId &&
                layoutOwner.task.workspaceId === addressedGroupId
            )
                questLost = addressedGroupId;
        });
        unsubscribeModels = client.models.subscribe(() => {
            draftsCatalogApply();
            recompute();
        });
        draftsCatalogApply();
        recompute();
    };

    const stop = (): void => {
        active = false;
        acquisitionGeneration += 1;
        acquiringId = undefined;
        unsubscribeList?.();
        unsubscribeList = undefined;
        unsubscribeConversationReads?.();
        unsubscribeConversationReads = undefined;
        unsubscribeWorkspaceFiles?.();
        unsubscribeWorkspaceFiles = undefined;
        unsubscribeComputeRunners?.();
        unsubscribeComputeRunners = undefined;
        unsubscribeModels?.();
        unsubscribeModels = undefined;
        unsubscribeContents?.();
        unsubscribeContents = undefined;
        unsubscribeTaskAccess?.();
        unsubscribeTaskAccess = undefined;
        fileDocumentsReconcileOnStart = true;
        // A workspace nobody is looking at does not go asking the host what is
        // installed; the next start reads it fresh anyway.
        contextPollStop();
        if (openInTargetsTimer !== undefined) {
            clearInterval(openInTargetsTimer);
            openInTargetsTimer = undefined;
        }
        // The catalog is no longer being watched, so what was last known about
        // it is no longer a basis for reporting anything. Confirmation is
        // rebuilt from the reads taken after this store is on screen again,
        // which is what keeps a removal that happened while nobody was looking
        // from being announced as if the reader had just watched it.
        authoritativeGroupIds = new Set();
        catalogRevisionSeen = -1;
        for (const tab of fileTabs) fileTabCacheStore(tab);
        for (const request of fileLoadRequests.values()) request.controller.abort();
        fileLoadRequests.clear();
        fileLoadOwnerKeys.clear();
        fileLoadOwnerRequests.clear();
        filePreprocessGeneration += 1;
        filePreprocessQueue = [];
        filePreprocessLoadsActive = 0;
        for (const tab of fileTabs)
            fileLoadGenerations.set(tab.id, (fileLoadGenerations.get(tab.id) ?? 0) + 1);
        // A stopped surface has no in-flight authoritative read. Keep ready
        // bytes visible, but do not expose the old request as revalidating
        // until start() resumes it.
        fileTabs = fileTabs.map((tab) =>
            tab.revalidating ? { ...tab, revalidating: false } : tab,
        );
        releaseGroup();
        releaseConversation();
        // Nothing is on screen to keep views for.
        retainedClear();
        conversation = { type: "unloaded" };
        // Replaced without an announcement: a stopped surface has nobody left
        // to tell, and stopping has never notified.
        snapshotSilent = true;
        try {
            snapshotStore.setState(
                {
                    // Where navigation last pointed outlives the subscription privately,
                    // because the URL still names it and starting again re-acquires it.
                    // Publicly there is nowhere to act until that happens.
                    address: addressPublic(),
                    list: list.get(),
                    conversation,
                    conversationDelegated: false,
                    groupAccess: happyAgentGroupAccessRefused(happyAgentGroupUnlistedRefusal()),
                    fileTabs,
                    recentTabs: client.memory.recentTabsRead(),
                    tabOrder,
                    groupResume,
                    openInTargets,
                    fileViewMode,
                    fileViewWrap,
                    // Nothing is addressed here, so there is no checkout whose
                    // arrangement this could be: the defaults stand in.
                    fileScope: "all",
                    fileLayout: HAPPY_AGENT_FILE_LAYOUT_DEFAULT,
                    fileSearch,
                    fileComments,
                    ...(fileOpenFailure === undefined ? {} : { fileOpenFailure }),
                    reviews,
                    fileTreeExpanded,
                    fileTreeCollapsed,
                    ...(workspaceFiles ? { workspaceFiles } : {}),
                    ...(openInRecent ? { openInRecent } : {}),
                    workspaceFilesLoading,
                    projectAdd,
                    ...(projectClone ? { projectClone } : {}),
                    ...(botCreate ? { botCreate } : {}),
                    ...(taskCreate ? { taskCreate } : {}),
                    ...(client.taskDraftsSupported() ? { taskDraftsSupported: true as const } : {}),
                    ...(client.privateTasksSupported()
                        ? { privateTasksSupported: true as const }
                        : {}),
                    ...(activeMainViewId ? { activeMainViewId } : {}),
                    ...(displayedMainViewId ? { displayedMainViewId } : {}),
                },
                true,
            );
        } finally {
            snapshotSilent = false;
        }
    };

    const withChat = <T>(run: (store: HappyAgentChatStore) => Promise<T>): Promise<T> =>
        chatStore ? run(chatStore) : noOpenConversation();

    const withLeasedChat = async <T>(
        sessionId: HappyAgentSessionId,
        run: (store: HappyAgentChatStore) => Promise<T>,
    ): Promise<T> => {
        // Hold a lease for the entire action, including uploads. Navigation
        // releases the visible chat's lease while this action still needs it.
        const acquired = await client.chat(sessionId);
        try {
            return await run(acquired.store);
        } finally {
            acquired[Symbol.dispose]();
        }
    };

    const withAddressedChat = <T>(
        sessionId: HappyAgentSessionId,
        run: (store: HappyAgentChatStore) => Promise<T>,
    ): Promise<T> =>
        sessionId === openId && chatStore ? run(chatStore) : withLeasedChat(sessionId, run);

    const draftAppendRun = (
        sessionId: HappyAgentSessionId,
        message: string,
        confirmed = false,
    ): Promise<void> =>
        writeGuard(sessionConversationRefusal(sessionId), () =>
            withAddressedChat(sessionId, (store) =>
                happyAgentChatDraftAppend(store, message, {
                    updatedAt: nextDraftUpdatedAt,
                    origin: draftOrigin,
                    closed: () => disposed,
                    confirmed,
                }),
            ),
        );

    const slotGroupFind = (
        input: HappyAgentWorkspaceNewChatInput,
    ): HappyAgentGroupId | undefined => {
        const projects = list.get().projects;
        if (projects.type !== "ready")
            return (addressedGroupId ?? openGroupId) as HappyAgentGroupId | undefined;
        if (input.workspaceId) {
            for (const project of projects.value) {
                if (input.projectId && project.id !== input.projectId) continue;
                const worktree = project.worktrees.find(
                    (candidate) => candidate.id === input.workspaceId,
                );
                if (worktree) return worktree.id;
            }
            return undefined;
        }
        if (input.projectId) {
            return projects.value.some((project) => project.id === input.projectId)
                ? (input.projectId as HappyAgentProjectId)
                : undefined;
        }
        return addressedGroupId ?? openGroupId;
    };

    /**
     * One choice written as a value that can be compared. Two choices are the
     * same choice when this is the same string, which is what decides whether a
     * submission is a repeat of the one before it and whether the reader has
     * diverged from what the host holds.
     */
    const computeKey = (compute: HappyAgentProjectCompute | undefined): string =>
        compute === undefined
            ? "default"
            : compute.type === "local"
              ? "local"
              : `docker:${compute.image}`;

    /** The choice the compute block currently expresses, or `undefined` for stating nothing. */
    const computeOfDraft = (
        pending: HappyAgentProjectSettingsSnapshot,
    ): HappyAgentProjectCompute | undefined =>
        pending.mode === "default"
            ? undefined
            : pending.mode === "local"
              ? { type: "local" }
              : { type: "docker", image: pending.image.trim() };

    /**
     * Applies the host's answer to the open compute block.
     *
     * The reader's own choice survives it. A read only reseeds the controls while
     * they still express what the host last said — which is the case before the
     * reader has touched them, and stops being the case the moment they choose
     * something else. That is what lets another window's change show up here
     * without taking a half-made decision away from the person making it.
     */
    const projectSettingsApply = (state: HappyAgentProjectSettingsState): void => {
        const pending = projectSettings;
        if (!pending || pending.projectId !== state.projectId) return;
        const untouched =
            pending.status !== "ready" ||
            computeKey(computeOfDraft(pending)) === computeKey(pending.current);
        const seeded: Pick<HappyAgentProjectSettingsSnapshot, "image" | "mode"> = untouched
            ? {
                  mode: state.compute === undefined ? "default" : state.compute.type,
                  // An image the reader typed is kept when the host states none,
                  // so switching to Docker to look at it and back does not lose
                  // it; the host's own image replaces it when there is one.
                  image: state.compute?.type === "docker" ? state.compute.image : pending.image,
              }
            : { mode: pending.mode, image: pending.image };
        // The first message follows the same rule: reseeded only while the draft
        // still says what the host last said.
        const promptUntouched =
            pending.status !== "ready" ||
            pending.initialPromptDraft.trim() === (pending.initialPrompt ?? "").trim();
        projectSettings = {
            projectId: pending.projectId,
            status: "ready",
            generation: state.generation,
            ...(state.compute === undefined ? {} : { current: state.compute }),
            ...seeded,
            setupCommands: state.setupCommands,
            ...(state.initialPrompt === undefined ? {} : { initialPrompt: state.initialPrompt }),
            initialPromptDraft: promptUntouched
                ? (state.initialPrompt ?? "")
                : pending.initialPromptDraft,
            submitting: pending.submitting,
            ...(pending.error === undefined ? {} : { error: pending.error }),
        };
    };

    /**
     * Reads the open project's compute setting from the host.
     *
     * Every read takes a token when it is issued, and only the newest one may
     * write. That is what keeps the answer for one project from landing on
     * another: opening a second project's settings — or closing these — issues a
     * newer token (or none at all), and the earlier read simply has nothing left
     * to say. The block's own project is checked as well, so an answer can never
     * be applied to a project it was not asked about.
     */
    const projectSettingsLoad = (projectId: HappyAgentProjectId): void => {
        const token = ++projectSettingsReadToken;
        void list.projectSettingsRead(projectId).then(
            (state) => {
                if (disposed || token !== projectSettingsReadToken) return;
                if (projectSettings?.projectId !== projectId) return;
                projectSettingsApply(state);
                recompute();
            },
            (error) => {
                if (disposed || token !== projectSettingsReadToken) return;
                const pending = projectSettings;
                if (pending?.projectId !== projectId) return;
                // A read that failed after one succeeded keeps what is on screen:
                // the reader is looking at the host's last answer, which is more
                // than this failure can replace it with.
                if (pending.status === "ready") return;
                projectSettings = {
                    ...pending,
                    status: "error",
                    readError: happyAgentUserError(error).message,
                };
                recompute();
            },
        );
    };

    /**
     * Opens the compute block on one project and starts following it.
     *
     * The subscription is the host's own "a project changed" feed rather than the
     * grouped list: the setting is not in that list, so a change to it alone
     * leaves every row identical and the list announces nothing. It is opened
     * with the block and closed with it, so a dialog nobody has open follows
     * nothing.
     */
    const projectSettingsOpen = (projectId: HappyAgentProjectId): void => {
        projectSettingsClose();
        projectSettings = {
            projectId,
            status: "loading",
            generation: 0,
            mode: "default",
            image: "",
            setupCommands: [],
            initialPromptDraft: "",
            submitting: false,
        };
        unsubscribeProjectsChanged = list.projectsChangedSubscribe(() => {
            if (disposed || projectSettings?.projectId !== projectId) return;
            // Never while the host is being told: that request's own answer is
            // the read-back, and a read racing it could show the value from
            // before the write as though it were the result of it.
            if (projectSettings.submitting) return;
            projectSettingsLoad(projectId);
        });
        projectSettingsLoad(projectId);
    };

    /** Closes the compute block and retires every read still on its way back to it. */
    const projectSettingsClose = (): void => {
        unsubscribeProjectsChanged?.();
        unsubscribeProjectsChanged = undefined;
        // Retires the reads in flight rather than merely dropping the block: a
        // token taken after this is newer than all of them, so none of their
        // answers may write, whatever they were asked about.
        projectSettingsReadToken += 1;
        projectComputeSubmission += 1;
        projectComputeMutationId = undefined;
        projectComputeMutationChoice = undefined;
        projectPromptSubmission += 1;
        projectPromptMutationId = undefined;
        projectPromptMutationChoice = undefined;
        projectSettings = undefined;
    };

    /** Whether `viewId` is a view the main content draws for `groupId`, file or tool. */
    const mainViewOf = (
        groupId: HappyAgentGroupId,
        viewId: string,
    ): { readonly kind: "file" } | { readonly kind: "tool" } | undefined => {
        if (
            fileTabs.some(
                (tab) => tab.id === viewId && tab.groupId === groupId && tab.placement === "main",
            )
        )
            return { kind: "file" };
        const tool = panel.tabFind(viewId as HappyAgentPanelTabId);
        return tool?.groupId === groupId && tool.tab.placement === "main"
            ? { kind: "tool" }
            : undefined;
    };

    /**
     * Writes down what the addressed group's main content shows as the reader
     * leaves the group: the view over its conversation, or nothing when the
     * conversation itself was on screen.
     */
    const mainViewLeave = (): void => {
        if (addressedGroupId === undefined) return;
        viewsLeave();
        if (activeMainViewId !== undefined && mainViewOf(addressedGroupId, activeMainViewId))
            mainViewByGroup.set(addressedGroupId, {
                viewId: activeMainViewId,
                conversationId: openId,
            });
        else mainViewByGroup.delete(addressedGroupId);
    };

    /**
     * Shows again the view `groupId` was left showing, when the reader comes
     * back to the conversation it covered and the view is still open. Any
     * other conversation of the group is a destination of its own and opens
     * as itself.
     */
    const mainViewResume = (
        groupId: HappyAgentGroupId,
        conversationId: HappyAgentSessionId | undefined,
    ): void => {
        const left = mainViewByGroup.get(groupId);
        mainViewByGroup.delete(groupId);
        if (left === undefined || left.conversationId !== conversationId) return;
        const view = mainViewOf(groupId, left.viewId);
        if (view === undefined) return;
        activeMainViewId = left.viewId;
        if (view.kind === "file") {
            activeMainViewGroupId = undefined;
            // A file already read is on screen in this same action; one still
            // being read keeps the conversation until its bytes arrive.
            fileReadyDisplay(left.viewId);
        } else {
            activeMainViewGroupId = groupId;
            displayedMainViewId = left.viewId;
        }
        groupTabRemember(groupId, left.viewId);
    };

    /**
     * Puts the open conversation back on screen: no file tab, no tool tab.
     *
     * Selecting nothing is what "the conversation" means here, and the tab the
     * group is then being read on is remembered as such.
     */
    const mainViewClear = (): void => {
        activeMainViewId = undefined;
        displayedMainViewId = undefined;
        activeMainViewGroupId = undefined;
        if (addressedGroupId !== undefined && openId !== undefined)
            groupTabRemember(addressedGroupId, openId);
    };

    /**
     * Opens the file a reference named once the checkout says it is there.
     * `generation` is the ask this answers; a later reference supersedes it.
     */
    const fileReferenceFollow = (
        generation: number,
        groupId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
        selection?: HappyAgentFileLineRange,
    ): void => {
        // The checkout is asked for the file before a tab is given to it.
        // The read is not kept: the tab reads for itself, the same way it
        // does when opened from the listing, and what this settles is only
        // whether there is anything there to read.
        const probe =
            kind === "media"
                ? client.workspaceFileBytesRead(
                      groupId,
                      path,
                      undefined,
                      contextAgentOf(groupId, path),
                  )
                : client.workspaceFileRead(groupId, path, undefined, contextAgentOf(groupId, path));
        void probe.then(
            () => {
                if (disposed || generation !== fileReferenceGeneration) return;
                fileOpenFailure = undefined;
                fileTabOpen(groupId, path, kind, false, "panel", selection);
                panel.fileViewOpen();
                recompute();
            },
            (error: unknown) => {
                if (disposed || generation !== fileReferenceGeneration) return;
                fileOpenFailure = fileFailure(path, error);
                recompute();
            },
        );
    };

    const subscribe = (listener: () => void): (() => void) => {
        listeners.add(listener);
        if (listeners.size === 1 && !disposed) start();
        return () => {
            listeners.delete(listener);
            if (listeners.size === 0) stop();
        };
    };

    return {
        get: () => snapshotStore.getState(),
        panel,
        changeTiers,
        attachmentCompressions: compressions?.store ?? happyAgentAttachmentCompressionsNone,
        toolMediaDocument: () => client.toolMediaDocument(),
        agentTitles: () => client.agentTitles(),
        deviceBridges: (groupId) => client.deviceBridges(groupId),
        deviceBridgeSupport: () => client.deviceBridgeSupport(),
        subscribe,
        taskDirectory: {
            subscribe(listener) {
                const release = client.taskDirectoryHold?.();
                const unsubscribe = subscribe(listener);
                return () => {
                    release?.();
                    unsubscribe();
                };
            },
        },

        conversationPrefetch: (conversationId) => client.chatPrefetch(conversationId),
        async onboardingConversationOpen(agentId, open, signal) {
            const timeout = () => new UserError(t().desktop.connection.conversationOpenFailed);
            const wait = <T>(read: () => T | undefined, ms: number, fallback?: T): Promise<T> =>
                new Promise((resolve, reject) => {
                    const finish = () => {
                        unsubscribe();
                        clearTimeout(timer);
                        signal.removeEventListener("abort", abort);
                    };
                    const abort = () => {
                        finish();
                        reject(signal.reason);
                    };
                    const check = () => {
                        try {
                            if (signal.aborted) return abort();
                            const result = read();
                            if (result === undefined) return;
                            finish();
                            resolve(result);
                        } catch (error) {
                            finish();
                            reject(error);
                        }
                    };
                    const unsubscribe = snapshotStore.subscribe(check);
                    const timer = setTimeout(() => {
                        finish();
                        if (fallback === undefined) reject(timeout());
                        else resolve(fallback);
                    }, ms);
                    signal.addEventListener("abort", abort, { once: true });
                    check();
                });
            const location = await wait(() => {
                const bot = snapshotStore
                    .getState()
                    .list.bots.find((entry) => entry.conversation.id === agentId);
                return (
                    bot && {
                        sessionId: bot.conversation.id as HappyAgentSessionId,
                        groupId: bot.workspaceId,
                    }
                );
            }, 30_000);
            signal.throwIfAborted();
            await open(location);
            // A previous attempt may have addressed this chat but failed to
            // read its transcript. Navigating to the same URL need not reload it.
            if (openId === location.sessionId) {
                if (conversation.type === "error") acquireConversation(location.sessionId);
                else if (
                    conversation.type === "ready" &&
                    conversation.value.session.type === "error"
                )
                    chatStore?.sessionRetry();
            }
            const addressedChat = () => {
                const { address, conversation } = snapshotStore.getState();
                if (address.conversationId !== location.sessionId) return undefined;
                if (conversation.type === "error") throw conversation.error;
                if (conversation.type !== "ready") return undefined;
                const chat = conversation.value;
                return chat.conversationId === location.sessionId ? chat : undefined;
            };
            await wait(addressedChat, 30_000);
            // The first greeting is worth a short wait, but a bot without a
            // provider (or still preparing its first reply) must not trap setup.
            await wait(
                () =>
                    addressedChat()?.entries.some(
                        (entry) =>
                            entry.kind === "message" && entry.message.sender?.kind === "agent",
                    )
                        ? true
                        : undefined,
                6_000,
                false,
            );
        },
        sidebarRowsUpdate: (rows) => client.sidebarRowsUpdate(rows),

        conversationsRetained,
        conversationViewSizeUpdate(conversationId, size) {
            // The open conversation's size is remembered too: a view hidden
            // under a file and then left is measured only that once.
            if (conversationId !== openId && !retained.has(conversationId)) return;
            const measured = Number.isFinite(size) ? Math.max(0, size) : 0;
            if (viewSizes.get(conversationId) === measured) return;
            viewSizes.set(conversationId, measured);
            if (!retained.has(conversationId)) return;
            retainedTrim();
            retainedPublish();
        },
        tabViewSizeUpdate: (tabId, size) => tabViewSizeRecord(tabId, size),
        panelArtifactViewSizeUpdate: (groupId, size) =>
            tabViewSizeRecord(panelArtifactKey(groupId), size),
        browsersLive,

        conversationOpen: (conversationId, groupId) => {
            addressApply(groupId, conversationId);
            const groupChanged = groupId !== addressedGroupId;
            if (groupChanged) {
                mainViewLeave();
                fileTreeExpansionLoad(groupId);
                fileSearchReset();
                fileReferenceReset();
                fileCommentsSwitch(addressedGroupId, groupId);
            }
            releaseGroup();
            if (groupId !== undefined) {
                recentTabRemember({
                    type: "session",
                    groupId,
                    sessionId: conversationId,
                });
                addressedGroupId = groupId;
                taskVisitApply();
                // After the address, so the folders this checkout left open
                // are the ones its listing is read for.
                filesSectionEnsure(groupId);
                groupRestore(groupId);
                // Restoration reopens the group's tabs, but this address names
                // the session. A file address applies this action first and
                // explicitly selects its file immediately afterward; an
                // ordinary Back/Forward step therefore cannot be covered by a
                // remembered file or leave the wrong tab highlighted.
                activeMainViewId = undefined;
                activeMainViewGroupId = undefined;
                displayedMainViewId = undefined;
                groupTabRemember(groupId, conversationId);
                // Coming back to a group on the conversation it was left on
                // shows what was over it then: every tab keeps its state.
                if (groupChanged) mainViewResume(groupId, conversationId);
            }
            conversationRead(conversationId, conversationSummaryFind(conversationId)?.unread);
            openConversation(conversationId);
        },
        groupOpen: (groupId) => {
            addressApply(groupId, undefined);
            if (groupId !== addressedGroupId) {
                mainViewLeave();
                displayedMainViewId = undefined;
                fileTreeExpansionLoad(groupId);
                fileSearchReset();
                fileReferenceReset();
                fileCommentsSwitch(addressedGroupId, groupId);
            }
            // The panel belongs to this group, so it learns the address before
            // the conversation is released rather than after.
            addressedGroupId = groupId;
            taskVisitApply();
            openConversation(undefined);
            teamProjectOpenApply();
            groupRestore(groupId);
            // Applied even when this group already owns the empty-session composer.
            filesSectionEnsure(groupId);
            if (openGroupId === groupId) return;
            releaseGroup();
            openGroupId = groupId;
            const submittingComposer = composerSubmissions.get(groupId)?.composer;
            if (submittingComposer) {
                groupComposer = submittingComposer;
                groupSkillsFollow(submittingComposer);
                groupDraftEnsure(groupId);
                recompute();
                return;
            }
            /**
             * Starts the group's first conversation with one submission. The
             * configuration is read now, not after the session has been
             * created: creation navigates, which releases this group and its
             * draft with it.
             */
            const groupSubmitting = (
                revision: number,
                attachments: readonly ComposerAttachment[],
                run: (selection: HappyAgentSelection | undefined) => Promise<void>,
            ): void => {
                const selection = groupDraft?.get().selection;
                const submission = composerSubmissions.get(groupId) ?? {
                    composer: created,
                    pending: 0,
                };
                submission.pending += 1;
                composerSubmissions.set(groupId, submission);
                submitting(
                    created,
                    revision,
                    () => run(selection),
                    attachments,
                    () => {
                        client.memory.groupDraftWrite(groupId, created.getState().text);
                        attachmentsRemember(groupAttachments, groupId, created);
                        submission.pending -= 1;
                        if (submission.pending === 0) composerSubmissions.delete(groupId);
                    },
                );
            };
            // Rejects a file search answered after a newer token or after the
            // group was left.
            let mentionRequest = 0;
            const created: ComposerStore = composerStoreCreate(groupId, {
                capabilities: { shellMode: false, commands: [], mentions: true },
                text: client.memory.groupRead(groupId)?.draft ?? "",
                attachments: [
                    ...attachmentsRecall(groupAttachments, groupId),
                    ...fileCommentsAttachments(),
                ],
                output: (event) => {
                    switch (event.type) {
                        case "textUpdated":
                            client.memory.groupDraftWrite(groupId, event.text);
                            return;
                        case "attachmentRemoved":
                            fileCommentsDrop(event.attachmentId);
                            attachmentsRemember(groupAttachments, groupId, created);
                            return;
                        case "attachmentAdded":
                        case "quoteCommentUpdated":
                            attachmentsRemember(groupAttachments, groupId, created);
                            return;
                        case "textSubmitted":
                            groupSubmitting(
                                event.revision,
                                event.attachments,
                                async (selection) => {
                                    await groupSubmit(
                                        groupId,
                                        event.text,
                                        event.attachments,
                                        selection,
                                    );
                                    fileCommentsSpend(groupId, event.attachments);
                                },
                            );
                            return;
                        case "commandInvoked": {
                            // Only a submitted draft starts a conversation: a
                            // skill picked from the menu is written into the
                            // draft for its arguments rather than run.
                            if (event.revision === undefined) return;
                            // The words as typed, for an agent that does not
                            // offer this skill under its name.
                            const text = created.getState().text;
                            const skill = {
                                name: event.commandId,
                                ...(event.arguments === undefined
                                    ? {}
                                    : { arguments: event.arguments }),
                            };
                            groupSubmitting(event.revision, [], (selection) =>
                                groupSubmit(groupId, text, [], selection, skill).then(
                                    () => undefined,
                                ),
                            );
                            return;
                        }
                        case "mentionQueryUpdated": {
                            const request = ++mentionRequest;
                            if (event.query === undefined || event.trigger === undefined) {
                                mentionRelease(created);
                                return;
                            }
                            mentionAnswer({
                                target: created,
                                query: event.query,
                                trigger: event.trigger,
                                groupId,
                                current: () =>
                                    request === mentionRequest && groupComposer === created,
                            });
                            return;
                        }
                        default:
                            return;
                    }
                },
            });
            groupComposer = created;
            groupSkillsFollow(created);
            groupDraftEnsure(groupId);
            recompute();
        },
        conversationClose: () => {
            addressApply(undefined, undefined);
            mainViewLeave();
            releaseGroup();
            // Addressing the Happy Agent's list addresses no group.
            fileCommentsSwitch(addressedGroupId, undefined);
            addressedGroupId = undefined;
            taskVisitApply();
            displayedMainViewId = undefined;
            fileTreeExpansionLoad(undefined);
            fileSearchReset();
            fileReferenceReset();
            openConversation(undefined);
        },
        conversationListRetry: () => {
            void list.sessionsRefresh();
        },
        sessionLocationRead: (sessionId) => list.sessionLocationRead(sessionId),
        conversationRetry() {
            if (openId && conversation.type === "error") {
                acquireConversation(openId);
                return;
            }
            if (conversation.type === "ready" && conversation.value.session.type === "error")
                chatStore?.sessionRetry();
        },
        messageSendCurrent: (message) =>
            writeGuard(openGroupConversationRefusal(), () =>
                withChat((store) => store.messageSend(message, [])),
            ),
        messageSend: (sessionId, message) =>
            writeGuard(sessionConversationRefusal(sessionId), () =>
                withAddressedChat(sessionId, (store) => store.messageSend(message, [])),
            ),
        stickerSend(sessionId, sticker) {
            if (disposed) return;
            // It answers what the draft does, and the draft then answers nothing.
            const target = sessionId === openId ? composer : undefined;
            const reply = target
                ?.getState()
                .attachments.find(
                    (attachment): attachment is ComposerCarriedMessage =>
                        attachment.kind === "messageReply",
                );
            void writeGuard(sessionConversationRefusal(sessionId), () => {
                if (target && reply) attachmentRemoveFrom(target, reply.id);
                return withAddressedChat(sessionId, (store) => store.stickerSend(sticker, reply));
            }).catch(() => undefined);
        },
        conversationWatch: (sessionId) => happyAgentPanelChatOpen(() => client.chat(sessionId)),
        errorAssistanceRequest(entryId) {
            if (disposed || !openId || conversation.type !== "ready") return;
            const sourceSessionId = openId;
            const entry = conversation.value.entries.find(
                (candidate) => candidate.kind === "notice" && candidate.id === entryId,
            );
            const availability = conversation.value.errorAssistance.find(
                (candidate) => candidate.entryId === entryId,
            )?.assistance;
            if (
                !availability ||
                availability.status === "unavailable" ||
                availability.status === "pending" ||
                availability.status === "prepared" ||
                entry?.kind !== "notice" ||
                entry.variant !== "notice"
            )
                return;
            const chief = chiefOfStaffBot();
            if (
                !chief ||
                chief.conversation.id === sourceSessionId ||
                list.groupConversationRefusal(chief.workspaceId)
            )
                return;
            failureActionRecord(entryId, "assistance");
            let attempts = errorAssistanceAttempts.get(sourceSessionId);
            if (!attempts) {
                attempts = new Map();
                errorAssistanceAttempts.set(sourceSessionId, attempts);
            }
            const pending = attempts;
            const location = {
                sessionId: chief.conversation.id as HappyAgentSessionId,
                groupId: chief.workspaceId,
            };
            // Only the words travel. The draft keeps the Chief of Staff's own
            // model, effort, speed, and access mode: the failing session's are
            // often the very thing that is unavailable.
            const text = happyAgentErrorAssistanceText({
                sessionId: sourceSessionId,
                ...(entry.error === undefined ? {} : { error: entry.error }),
                ...(entry.source
                    ? { messageId: entry.source.messageId, runId: entry.source.runId }
                    : {}),
                text: entry.text,
            });
            const generation = acquisitionGeneration;
            pending.set(entryId, { status: "pending" });
            recompute();
            void draftAppendRun(location.sessionId, text, true).then(
                () => {
                    if (disposed) return;
                    pending.set(entryId, { status: "prepared" });
                    recompute();
                    // A late write must not take the reader away from a
                    // conversation they deliberately opened while it ran.
                    if (openId === sourceSessionId && acquisitionGeneration === generation)
                        output({
                            type: "conversationOpenRequested",
                            location,
                            draftAppended: text,
                        });
                },
                (error: unknown) => {
                    if (disposed) return;
                    pending.set(entryId, {
                        status: "failed",
                        reason: happyAgentUserError(error).message,
                    });
                    recompute();
                },
            );
        },
        chiefOfStaffOpen() {
            const chief = chiefOfStaffBot();
            if (disposed || !chief) return;
            output({
                type: "conversationOpenRequested",
                location: {
                    sessionId: chief.conversation.id as HappyAgentSessionId,
                    groupId: chief.workspaceId,
                },
            });
        },
        async chiefOfStaffDraftAppend(request) {
            const chief = chiefOfStaffBot();
            if (!chief) throw new UserError(t().desktop.workspace.noChiefOfStaff);
            const location = {
                sessionId: chief.conversation.id as HappyAgentSessionId,
                groupId: chief.workspaceId,
            };
            const text = happyAgentChiefOfStaffRequestText(request);
            try {
                await draftAppendRun(location.sessionId, text);
            } catch (error) {
                throw happyAgentUserError(error);
            }
            if (!disposed)
                output({ type: "conversationOpenRequested", location, draftAppended: text });
        },
        async voiceSessionAcquire(sessionId) {
            const acquired = await client.chat(sessionId);
            let released = false;
            const guarded = () => {
                if (released || disposed) throw new Error("This conversation is no longer open.");
                const refusal = sessionConversationRefusal(sessionId);
                if (refusal) throw new Error(refusal);
                const snapshot = acquired.store.get();
                if (snapshot.session.type !== "ready")
                    throw new Error("The conversation is not ready.");
                if (
                    snapshot.pendingUserInputs.length ||
                    snapshot.session.value.pendingUserInputs.length
                )
                    throw new Error(
                        "Answer the pending question yourself before adding voice text.",
                    );
                return snapshot;
            };
            return {
                get: acquired.store.get,
                draftRead: () =>
                    openId === sessionId
                        ? composer?.getState()
                        : voiceComposers.get(sessionId)?.getState(),
                subscribe: acquired.store.subscribe,
                async draftAppend(text, expectedDraft) {
                    guarded();
                    if (openId !== sessionId || !composer)
                        throw new Error("Open this conversation before adding voice text.");
                    const current = composer.getState();
                    if (current.text !== expectedDraft || current.submission.status === "pending")
                        throw new Error("The draft changed. Try again after reviewing it.");
                    if (current.text.length > 0 && !current.voiceDraft)
                        throw new Error(
                            "The composer contains a human draft. Voice left it unchanged.",
                        );
                    // The draft takes no voice text beside quotes: say so rather than drop it.
                    if (
                        current.attachments.some(
                            (attachment) =>
                                attachment.kind === "messageQuote" ||
                                composerCarriedMessageIs(attachment),
                        )
                    )
                        throw new Error("The draft holds quotes. Voice left it unchanged.");
                    current.composerInput({ type: "voiceTextAppended", text });
                },
                async messageSend(text) {
                    guarded();
                    await new Promise<void>((resolve, reject) => {
                        let refused = false;
                        void acquired.store
                            .messageSend(text, undefined, (error) => {
                                refused = true;
                                reject(error);
                            })
                            .then(() => {
                                if (!refused) resolve();
                            }, reject);
                    });
                },
                async modelChange(input) {
                    // Unlike text, a model change is no answer to a pending
                    // question, so only a conversation that is not ours or not
                    // there refuses it.
                    if (released || disposed)
                        throw new Error("This conversation is no longer open.");
                    const refusal = sessionConversationRefusal(sessionId);
                    if (refusal) throw new Error(refusal);
                    if (acquired.store.get().session.type !== "ready")
                        throw new Error("The conversation is not ready.");
                    await acquired.store.modelChange(input);
                },
                [Symbol.dispose]() {
                    if (released) return;
                    released = true;
                    acquired[Symbol.dispose]();
                },
            };
        },
        async voiceTaskCreate(input) {
            let created: HappyAgentTaskCreation;
            try {
                const loaded = await client.models.load();
                const latest = client.models.get();
                const models = latest.type === "ready" ? latest : loaded;
                // What the sidebar's New task would open on, with the named model
                // in place of the default and that model's own effort and speed.
                const selection = input.model
                    ? client.models.modelSelect(models.defaultSelection, input.model)
                    : models.defaultSelection;
                const creating = list.taskCreate({
                    ...(input.name === undefined ? {} : { name: input.name }),
                    selection,
                });
                await creating.ready;
                created = { taskId: creating.taskId, location: creating.location };
            } catch (error) {
                activityRecord({
                    kind: "taskCreated",
                    source: "voice",
                    result: happyAgentActionFailed(error),
                });
                throw error;
            }
            activityRecord({ kind: "taskCreated", source: "voice", result: HAPPY_AGENT_ACTION_OK });
            return created;
        },
        draftUpdate: (sessionId, message) =>
            writeGuard(sessionConversationRefusal(sessionId), () =>
                withAddressedChat(sessionId, (store) =>
                    store.draftSet(message, nextDraftUpdatedAt(), draftOrigin),
                ),
            ),
        draftAppend: (sessionId, message) => draftAppendRun(sessionId, message),
        async chatStart(input) {
            const groupId = slotGroupFind(input);
            if (!groupId) throw new Error(happyAgentGroupUnlistedRefusal());
            const refusal = groupConversationRefusalFind(groupId);
            if (refusal) throw new Error(refusal);
            const start = groupStartFind(groupId);
            if (!start) throw new Error("That project or workspace is not ready.");
            const create: HappyAgentSessionCreateInput = {
                ...start.create,
                ...(input.model ? { modelId: input.model } : {}),
                ...(input.effort ? { effort: input.effort } : {}),
            };
            const location = start.worktreeId
                ? list.worktreeSessionStart(start.worktreeId, create)
                : await list.sessionCreate(create);
            if (!location) throw new Error("The conversation could not be started.");
            output({ type: "conversationOpenRequested", location });
            if (input.prompt?.trim()) {
                await withAddressedChat(location.sessionId, (store) =>
                    store.messageSend(input.prompt!, []),
                );
            }
        },
        // Anything the caller names wins over what a new session starts on.
        conversationCreate: (groupId, input, source) => {
            const refusal = groupConversationRefusalFind(groupId);
            if (refusal) return Promise.reject(new Error(refusal));
            const models = client.models.get();
            const selection = models.type === "ready" ? models.defaultSelection : undefined;
            const create = selection ? { ...selectionCreateFields(selection), ...input } : input;
            const created = (location: HappyAgentSessionLocation | undefined): void => {
                if (!location) return;
                activityRecord({
                    kind: "conversationCreated",
                    source,
                    model: activityModel(create),
                });
                openRequest(location);
            };
            // A worktree goes through the route that waits for the host to name
            // its directory, whatever the caller passed as `cwd`. The caller
            // reads that from the row it drew, and a workspace the host has not
            // answered for yet has no directory on its row to read.
            const worktreeId = worktreeGroupIdOf(groupId);
            if (worktreeId !== undefined) {
                created(list.worktreeSessionStart(worktreeId, create));
                return Promise.resolve();
            }
            return list.sessionCreate(create).then(created);
        },
        conversationArchive: async (conversationId) => {
            await list.sessionArchive(conversationId);
            client.chatArchive(conversationId);
            if (retained.has(conversationId)) {
                retainedRelease(conversationId);
                retainedPublish();
            }
        },
        conversationRestore: async (conversationId) => {
            const result = await list.sessionRestore(conversationId);
            if (result.type === "failed") throw result.error;
            client.chatRestore(conversationId);
        },
        tabReorder(tabId, afterId) {
            if (disposed || addressedGroupId === undefined) return;
            const groupId = addressedGroupId;
            if (!tabOrder.includes(tabId)) return;
            if (afterId !== null && !tabOrder.includes(afterId)) return;
            const stored = client.memory.groupRead(groupId)?.order ?? {};
            // A tab can only be placed between two keys, so the strip as it
            // stands is written down first: the tabs that already have keys keep
            // them, and the ones that arrived since sort after the last of them
            // exactly where they are already showing.
            const keyed = tabOrder.filter((id) => stored[id] !== undefined);
            const unkeyed = tabOrder.filter((id) => stored[id] === undefined);
            const minted = orderKeySequence(
                unkeyed.length,
                keyed.length > 0 ? stored[keyed[keyed.length - 1]!]! : null,
            );
            const order: Record<string, string> = {};
            for (const id of keyed) order[id] = stored[id]!;
            unkeyed.forEach((id, index) => {
                order[id] = minted[index]!;
            });
            order[tabId] = orderKeyAfter(
                tabOrder.map((id) => ({ id, orderKey: order[id]! })),
                tabId,
                afterId,
            );
            client.memory.groupOrderWrite(groupId, order);
            memoryRevision += 1;
            recompute();
        },
        projectAdd() {
            if (disposed || projectAdd.pending) return;
            const host = deps.host;
            if (host?.projectSource === "repository") {
                if (projectClone?.submitting) return;
                projectCloneGeneration += 1;
                projectClone = { repository: "", submitting: false };
                recompute();
                return;
            }
            if (!host) {
                projectAdd = { pending: false, error: t().desktop.workspace.cannotChooseFolder };
                recompute();
                return;
            }
            // Pending from before the dialog opens, not from when the daemon is
            // asked: the picker is the slow part, and a control that stayed
            // pressable across it would open a second one over the first.
            projectAdd = { pending: true };
            recompute();
            void (async () => {
                try {
                    // The picker is the host's window, not the daemon: when it
                    // fails, its own words are an IPC transport's, so the
                    // reader is told what did not happen rather than shown them.
                    const path = await host.directoryPick().catch((error: unknown) => {
                        throw new UserError(
                            t().desktop.workspace.folderPickerFailed,
                            undefined,
                            error,
                        );
                    });
                    if (disposed) return;
                    // Choosing nothing is a finished act with nothing to say, so
                    // it says nothing. Any earlier refusal went away when this
                    // act started: it described a folder this reader has already
                    // moved on from.
                    if (path === undefined) {
                        projectAdd = PROJECT_ADD_IDLE;
                        recompute();
                        return;
                    }
                    const projectId = await client.projectAdd(path);
                    activityRecord({
                        kind: "projectAdded",
                        source: "open_folder",
                        result: HAPPY_AGENT_ACTION_OK,
                    });
                    if (disposed) return;
                    projectAdd = PROJECT_ADD_IDLE;
                    recompute();
                    // The row itself arrives through the catalog stream, which
                    // is what carries a project created by anything on this
                    // machine. Addressing it is this store's part: the reader
                    // asked for this project, so the window goes to it — empty,
                    // as a new worktree does, so nothing is started in it.
                    output({ type: "groupOpenRequested", groupId: projectId });
                } catch (error) {
                    activityRecord({
                        kind: "projectAdded",
                        source: "open_folder",
                        result: happyAgentActionFailed(error),
                    });
                    if (disposed) return;
                    projectAdd = { pending: false, error: happyAgentUserError(error).message };
                    recompute();
                }
            })();
        },
        projectCloneOpen() {
            if (disposed || projectClone?.submitting) return;
            projectCloneGeneration += 1;
            projectClone = { repository: "", submitting: false };
            recompute();
        },
        projectRepositoryUpdate(value) {
            if (!projectClone || projectClone.submitting) return;
            projectClone = { repository: value, submitting: false };
            recompute();
        },
        projectCloneCancel() {
            if (!projectClone || projectClone.submitting) return;
            projectClone = undefined;
            recompute();
        },
        projectCloneSubmit() {
            const editor = projectClone;
            if (!editor || editor.submitting) return;
            const source = githubRepositoryParse(editor.repository);
            if (!source) {
                projectClone = {
                    ...editor,
                    error: t().desktop.workspace.githubRepoFormat,
                };
                recompute();
                return;
            }
            projectClone = { ...editor, submitting: true };
            recompute();
            try {
                const projectId = list.projectCloneGithub(source.repository, source.name);
                pendingProjectClones.set(projectId, {
                    generation: projectCloneGeneration,
                    repository: editor.repository,
                });
                projectClone = undefined;
                recompute();
                // The mutation identity is the optimistic project's id, so the
                // route can address its cloning row before the peer answers.
                output({ type: "groupOpenRequested", groupId: projectId });
            } catch (error) {
                activityRecord({
                    kind: "projectAdded",
                    source: "clone_github",
                    result: happyAgentActionFailed(error),
                });
                if (disposed) return;
                projectClone = {
                    ...editor,
                    submitting: false,
                    error: happyAgentUserError(error).message,
                };
                recompute();
            }
        },
        projectReorder: (projectId, afterId) => list.projectReorder(projectId, afterId),
        botArchive: (botId) =>
            groupCloseRun(list.get().bots.find((bot) => bot.id === botId)?.workspaceId, () =>
                list.botArchive(botId),
            ),
        botReorder: (botId, afterId) => list.botReorder(botId, afterId),
        subtaskArchive: (sessionId) => list.subtaskArchive(sessionId),
        subtaskStop: (sessionId) => list.subtaskStop(sessionId),
        subtaskReorder: (sessionId, afterId) => list.subtaskReorder(sessionId, afterId),
        taskFailureDismiss: (taskId) => list.taskFailureDismiss(taskId),
        subtaskFailureDismiss: (sessionId) => list.subtaskFailureDismiss(sessionId),
        sessionReadAll: () => list.sessionReadAll(),
        botFailureDismiss: (botId) => list.botFailureDismiss(botId),
        actionFailureReport: (error) => list.actionFailureReport(error),
        actionFailureDismiss: () => list.actionFailureDismiss(),
        taskJoin: (taskId) => list.taskJoin(taskId),
        taskLeave: taskLeaveRun,
        taskReorder: (taskId, afterId) => list.taskReorder(taskId, afterId),
        taskArchive: (taskId) => {
            tasksArchivedHere.add(taskId);
            return groupCloseRun(
                list.get().tasks.find((task) => task.id === taskId)?.workspaceId,
                () => list.taskArchive(taskId),
            ).finally(() => {
                tasksArchivedHere.delete(taskId);
            });
        },
        taskBrowseOpen() {
            if (taskBrowseOpen) return;
            taskBrowseOpen = true;
            taskBrowseRelease = client.taskDirectoryHold?.();
            recompute();
        },
        taskBrowseClose() {
            if (!taskBrowseOpen) return;
            taskBrowseOpen = false;
            taskBrowseRelease?.();
            taskBrowseRelease = undefined;
            recompute();
        },
        projectArchive: (projectId) => list.projectArchive(projectId),
        async worktreeCreate(projectId) {
            // The new checkout is forked from the project's own folder, so a
            // project whose folder has gone cannot produce one.
            const refusal = groupWorkRefusalFind(projectId);
            if (refusal) throw new Error(refusal);
            // One synchronous act names the workspace, addresses it, and names
            // its first conversation, so the very first frame the reader sees
            // already has the tab and its composer in it. A workspace is
            // somewhere to work, not somewhere to look at, so it arrives the way
            // a new tab does — as a chat, with the checkout's own progress shown
            // in it — instead of as an empty place the reader has to open a chat
            // in themselves.
            const worktreeId = list.worktreeCreate(projectId);
            if (worktreeId === undefined) return;
            // The checkout is prepared after this returns; its outcome is the
            // host's answer to the creation, not the request leaving here.
            void list.workspaceCreationWait(worktreeId).then(
                () => activityRecord({ kind: "workspaceCreated", result: HAPPY_AGENT_ACTION_OK }),
                (error: unknown) =>
                    activityRecord({
                        kind: "workspaceCreated",
                        result: happyAgentActionFailed(error),
                    }),
            );
            output({ type: "groupOpenRequested", groupId: worktreeId });
            const location = worktreeFirstConversationStart(worktreeId);
            if (location === undefined) return;
            // The project may have first words for every new workspace. They are
            // read from the host now rather than carried on the row — the live
            // catalog does not describe them — and sent the way a person would
            // send them: the chat queues the message behind the checkout, so the
            // agent starts on it the moment the workspace is ready.
            const settings = await list.projectSettingsRead(projectId);
            const prompt = settings.initialPrompt;
            if (disposed || prompt === undefined || prompt.trim().length === 0) return;
            await withAddressedChat(location.sessionId, (store) => store.messageSend(prompt, []));
        },
        worktreeArchive: (projectId, worktreeId) =>
            groupCloseRun(worktreeId, () => list.worktreeArchive(projectId, worktreeId)),
        worktreeReorder: (projectId, worktreeId, afterId) =>
            list.worktreeReorder(projectId, worktreeId, afterId),

        filePanelOpen(groupId, path, kind, selection) {
            if (disposed) return;
            fileTabOpen(groupId, path, kind, false, "panel", selection);
            panel.fileViewOpen();
        },
        fileReferenceOpen(groupId, path, kind, selection) {
            if (disposed) return;
            fileReferenceFollow(++fileReferenceGeneration, groupId, path, kind, selection);
        },
        fileLinkOpen(link, kind) {
            if (disposed) return;
            const generation = ++fileReferenceGeneration;
            const current = (): boolean => !disposed && generation === fileReferenceGeneration;
            const fail = (error: unknown): void => {
                if (!current()) return;
                fileOpenFailure = {
                    path: link.path,
                    message: happyAgentFileLinkReadFailure(error).message,
                };
                recompute();
            };
            void client.fileLinkWorkspaceResolve(link.target).then((workspaceId) => {
                if (!current()) return;
                // A link into the checkout being read names one of its own
                // files, which is a reference like any other: editable, and
                // opened exactly the way a written `Store.ts:120` is.
                if (workspaceId === addressedGroupId) {
                    fileReferenceFollow(generation, workspaceId, link.path, kind, link.selection);
                    return;
                }
                const probe =
                    kind === "media"
                        ? client.workspaceFileBytesRead(workspaceId, link.path)
                        : client.workspaceFileRead(workspaceId, link.path);
                void probe.then(() => {
                    if (!current()) return;
                    fileOpenFailure = undefined;
                    fileLinkTabOpen(workspaceId, link.path, kind, link.target, link.selection);
                    panel.fileViewOpen();
                    recompute();
                }, fail);
            }, fail);
        },
        fileReveal(groupId, path) {
            if (disposed) return;
            void client.fileReveal(groupId, path).catch((error: unknown) => {
                if (disposed) return;
                fileOpenFailure = fileFailure(path, error);
                recompute();
            });
        },
        fileLinkReveal(link) {
            if (disposed) return;
            void client
                .fileLinkWorkspaceResolve(link.target)
                .then((workspaceId) => client.fileReveal(workspaceId, link.path))
                .catch((error: unknown) => {
                    if (disposed) return;
                    fileOpenFailure = {
                        path: link.path,
                        message: happyAgentUserError(error).message,
                    };
                    recompute();
                });
        },
        fileDownloadUrl(groupId, path) {
            return client
                .workspaceFileDownloadUrl(groupId, path, contextAgentOf(groupId, path))
                .catch((error: unknown) => {
                    if (!disposed) {
                        fileOpenFailure = fileFailure(path, error);
                        recompute();
                    }
                    throw error;
                });
        },
        fileLinkDownloadUrl(link) {
            return client
                .fileLinkWorkspaceResolve(link.target)
                .then((workspaceId) => client.workspaceFileDownloadUrl(workspaceId, link.path))
                .catch((error: unknown) => {
                    if (!disposed) {
                        fileOpenFailure = {
                            path: link.path,
                            message: happyAgentFileLinkReadFailure(error).message,
                        };
                        recompute();
                    }
                    throw error;
                });
        },
        fileOpenFailureDismiss() {
            if (disposed || fileOpenFailure === undefined) return;
            fileOpenFailure = undefined;
            recompute();
        },
        taskFileWatch(groupId, path, kind) {
            const tabId = taskFileTabHold(groupId, path, kind);
            let held = true;
            return {
                tabId,
                [Symbol.dispose]() {
                    if (!held) return;
                    held = false;
                    taskFileTabLetGo(tabId);
                },
            };
        },
        filePanelClose() {
            if (disposed) return;
            const file = fileTabs.find((tab) => tab.placement === "panel");
            if (file && !fileCloseAsk(file.id)) return;
            panelFileTabClose();
            panel.fileViewClose();
            recompute();
        },
        filePreview: (groupId, path, kind) => fileTabOpen(groupId, path, kind, true),
        fileOpen: (groupId, path, kind, selection) =>
            fileTabOpen(groupId, path, kind, false, "main", selection),
        filePreprocess: (groupId, path, kind) => filePreprocessEnqueue(groupId, path, kind),
        attachmentDownload: (attachment, name) => {
            const download =
                openId === undefined ? undefined : client.attachmentDownload?.(openId, attachment);
            return download?.then(
                (blob) => {
                    // The file arrived, so an earlier failure to fetch it no longer holds.
                    if (!disposed && fileOpenFailure?.path === name) {
                        fileOpenFailure = undefined;
                        recompute();
                    }
                    return blob;
                },
                (error: unknown) => {
                    if (!disposed) {
                        fileOpenFailure = {
                            path: name,
                            message: happyAgentUserError(error).message,
                        };
                        recompute();
                    }
                    throw error;
                },
            );
        },
        attachmentFileOpen: (source, kind) => {
            const resolved = groupPathResolve(source);
            if (!resolved) return false;
            fileTabOpen(resolved.groupId, resolved.path, kind, false);
            return true;
        },
        viewPlacementUpdate(viewId, placement) {
            if (disposed) return;
            // A live tool tab changes strips and nothing else: the shell keeps
            // running and the page keeps its address, because the tab is drawn
            // somewhere else rather than closed and reopened.
            const tool = panel.get().tabs.find((tab) => tab.id === viewId);
            if (tool) {
                // An artifact moves with the version on screen, through
                // `artifactPlacementUpdate`.
                if (tool.placement === placement || tool.kind === "artifact") return;
                panel.tabPlacementUpdate(tool.id, placement);
                if (placement === "main") {
                    activeMainViewId = tool.id;
                    displayedMainViewId = tool.id;
                    activeMainViewGroupId = addressedGroupId;
                    if (addressedGroupId !== undefined) groupTabRemember(addressedGroupId, tool.id);
                } else if (activeMainViewId === tool.id) {
                    // The main content uncovers whatever it was showing before
                    // this tab arrived: the conversation the address names.
                    activeMainViewId = undefined;
                    displayedMainViewId = undefined;
                    activeMainViewGroupId = undefined;
                    if (addressedGroupId !== undefined && openId !== undefined)
                        groupTabRemember(addressedGroupId, openId);
                }
                recompute();
                return;
            }
            // A file moves by changing the one field that says where it is
            // drawn. Its read, its parsed text, and anything typed into it and
            // not yet saved come along because it is the same tab throughout.
            const file =
                viewId === HAPPY_AGENT_PANEL_FILE_VIEW_ID
                    ? fileTabs.find((tab) => tab.placement === "panel")
                    : fileTabs.find((tab) => tab.id === viewId);
            // A linked preview is read beside this conversation and has no
            // place among this checkout's tabs.
            if (!file || file.placement === placement || file.placement === "task" || file.linked)
                return;
            compose(() => {
                if (placement === "panel") {
                    // The viewer is one slot, so whatever was in it steps aside.
                    panelFileTabClose(file.id);
                    if (activeMainViewId === file.id) {
                        activeMainViewId = undefined;
                        displayedMainViewId = undefined;
                    }
                    viewPlacing = true;
                    try {
                        panel.fileViewOpen();
                    } finally {
                        viewPlacing = false;
                    }
                } else {
                    panel.fileViewClose();
                    // A glance the reader settled on is a document they keep,
                    // not another replaceable preview.
                    activeMainViewId = file.id;
                    activeMainViewGroupId = undefined;
                }
                fileTabs = fileTabs.map((tab) =>
                    tab.id === file.id
                        ? { ...tab, placement, ...(placement === "main" ? { preview: false } : {}) }
                        : tab,
                );
                if (placement === "main") {
                    recentTabRemember({
                        type: "file",
                        groupId: file.groupId,
                        path: file.path,
                        fileKind: file.kind,
                    });
                    groupTabRemember(file.groupId, file.id);
                }
                recompute();
            });
        },
        artifactMainOpen(artifactId, version) {
            if (disposed) return;
            const id = panel.artifactTabMainAdd(artifactId, version);
            if (id === undefined) return;
            activeMainViewId = id;
            displayedMainViewId = id;
            activeMainViewGroupId = addressedGroupId;
            if (addressedGroupId !== undefined) groupTabRemember(addressedGroupId, id);
            recompute();
        },
        artifactPlacementUpdate(viewId, placement, version) {
            if (disposed) return;
            if (placement === "main") {
                if (viewId !== "artifact") return;
                const id = panel.artifactViewDetach(version);
                if (id === undefined) return;
                activeMainViewId = id;
                displayedMainViewId = id;
                activeMainViewGroupId = addressedGroupId;
                if (addressedGroupId !== undefined) groupTabRemember(addressedGroupId, id);
                recompute();
                return;
            }
            const tab = panel
                .get()
                .tabs.find((entry) => entry.id === viewId && entry.kind === "artifact");
            if (!tab) return;
            panel.artifactTabAttach(tab.id, version);
            if (activeMainViewId === tab.id) {
                // The main content uncovers the conversation the address names.
                activeMainViewId = undefined;
                displayedMainViewId = undefined;
                activeMainViewGroupId = undefined;
                if (addressedGroupId !== undefined && openId !== undefined)
                    groupTabRemember(addressedGroupId, openId);
            }
            recompute();
        },
        mainViewSelect(viewId) {
            if (disposed) return;
            if (viewId === undefined) {
                mainViewClear();
                recompute();
                return;
            }
            const file =
                viewId !== undefined ? fileTabs.find((tab) => tab.id === viewId) : undefined;
            const tool =
                file || viewId === undefined
                    ? undefined
                    : panel.get().tabs.find((tab) => tab.id === viewId && tab.placement === "main");
            activeMainViewId = file?.id ?? tool?.id;
            // Ready files commit in this selection action. An unread file keeps
            // the current body until its bytes arrive, so selection never
            // exposes an empty frame.
            if (file) fileReadyDisplay(file.id);
            else displayedMainViewId = tool?.id;
            activeMainViewGroupId = tool ? addressedGroupId : undefined;
            if (file) {
                recentTabRemember({
                    type: "file",
                    groupId: file.groupId,
                    path: file.path,
                    fileKind: file.kind,
                });
                groupTabRemember(file.groupId, file.id);
            } else if (addressedGroupId !== undefined) {
                // Selecting nothing puts the open conversation back on screen,
                // which is then the tab this group is being read on.
                const remembered = tool?.id ?? openId;
                if (remembered !== undefined) groupTabRemember(addressedGroupId, remembered);
            }
            recompute();
        },
        mainViewDisplay(presentationId) {
            if (disposed) return;
            const file = fileTabs.find(
                (tab) => tab.id === activeMainViewId && tab.presentationId === presentationId,
            );
            if (!file) return;
            if (displayedMainViewId === file.id && file.displayedPresentationId === presentationId)
                return;
            displayedMainViewId = file.id;
            fileTabs = fileTabs.map((tab) =>
                tab.id === file.id
                    ? {
                          ...tab,
                          displayedKind: file.kind,
                          displayedPath: file.path,
                          displayedPresentationId: presentationId,
                          displayedDocument:
                              file.document.type === "ready" ? file.document.value : undefined,
                      }
                    : tab,
            );
            recompute();
        },
        fileClose: (tabId) => fileTabClose(tabId),
        fileCloseAsk: (tabId) => fileCloseAsk(tabId),
        fileDiscardConfirmAccept() {
            const asked = fileDiscardAsked[0];
            if (disposed || asked === undefined) return;
            fileDiscardAsked = fileDiscardAsked.slice(1);
            if (asked.replaceHash === undefined) return fileDraftRevert(asked.tabId);
            // Only the version named by this confirmation can be replaced.
            fileTabs = fileTabs.map((file) =>
                file.id === asked.tabId && file.draft !== undefined
                    ? { ...file, draftHash: asked.replaceHash }
                    : file,
            );
            recompute();
        },
        fileDiscardConfirmClose() {
            if (fileDiscardAsked.length === 0) return;
            fileDiscardAsked = [];
            recompute();
        },
        reviewOpen: (groupId) => reviewTabOpen(groupId),
        reviewClose: (groupId) => reviewTabClose(groupId),
        reviewFileNext: (groupId) => reviewFileStep(groupId, 1),
        reviewFilePrevious: (groupId) => reviewFileStep(groupId, -1),
        reviewRetry: (groupId) => reviewRetry(groupId),
        reviewFileCollapsedToggle: (groupId, path) => reviewFileCollapsedToggle(groupId, path),
        reviewFilesCollapsedSet: (groupId, collapsed) =>
            reviewFilesCollapsedSet(groupId, collapsed),
        reviewFileViewedToggle: (groupId, path) => reviewFileViewedToggle(groupId, path),
        fileRetry(tabId) {
            const tab = fileTabs.find((candidate) => candidate.id === tabId);
            if (tab)
                fileLoad(tabId, fileChangeFind(tab.groupId, tab.path)?.revision ?? tab.revision);
        },
        fileViewModeUpdate(mode) {
            if (fileViewMode === mode) return;
            fileViewMode = mode;
            recompute();
        },
        fileViewWrapUpdate(wrap) {
            if (fileViewWrap === wrap) return;
            fileViewWrap = wrap;
            recompute();
        },
        fileScopeUpdate(groupId, scope) {
            // Even the root directory belongs to the checkout being viewed, so
            // it is read when first wanted rather than for every addressed group.
            if (scope === "all") workspaceFilesEnsure(groupId);
            if (fileScopeOf(groupId) === scope) return;
            filesChangedGroupId = scope === "changed" ? groupId : undefined;
            // The query survives the switch — the reader is still looking for
            // the same thing — but the two scopes answer it from different
            // places, so it is asked again against the one now showing.
            if (fileSearch.query !== "") fileSearchApply(fileSearch.query);
            recompute();
        },
        fileLayoutUpdate(groupId, layout) {
            if (fileScopeOf(groupId) === "all") return;
            if ((groupView(groupId).fileLayout ?? HAPPY_AGENT_FILE_LAYOUT_DEFAULT) === layout)
                return;
            viewPreferencesWrite(groupId, { fileLayout: layout });
            recompute();
        },
        fileSearchUpdate(query) {
            if (fileSearch.query === query) return;
            fileSearchApply(query);
            recompute();
        },
        commentDraftOpen(anchor) {
            fileComments = { ...fileComments, draft: { anchor, text: "" } };
            recompute();
        },
        commentDraftUpdate(text) {
            if (fileComments.draft === undefined) return;
            fileComments = { ...fileComments, draft: { ...fileComments.draft, text } };
            recompute();
        },
        commentDraftCancel() {
            if (fileComments.draft === undefined) return;
            fileComments = { comments: fileComments.comments };
            recompute();
        },
        commentDraftSubmit() {
            const draft = fileComments.draft;
            if (draft === undefined) return;
            const text = draft.text.trim();
            // Nothing was written, so there is nothing to keep. Closing the
            // composer is the whole of what was asked for.
            if (text === "") {
                fileComments = { comments: fileComments.comments };
                recompute();
                return;
            }
            const comment: HappyAgentFileComment = {
                id: `comment:${String(++commentSequence)}` as HappyAgentCommentId,
                anchor: draft.anchor,
                text,
                stale: false,
            };
            fileComments = { comments: [...fileComments.comments, comment] };
            // A written note is already part of what the reader is asking for,
            // so it joins the draft here rather than waiting behind a button
            // that only repeats what writing it down already said.
            fileCommentsProject();
            recompute();
        },
        commentRemove(commentId) {
            const remaining = fileComments.comments.filter(
                (candidate) => candidate.id !== commentId,
            );
            if (remaining.length === fileComments.comments.length) return;
            fileComments = { ...fileComments, comments: remaining };
            fileCommentsProject();
            recompute();
        },
        panelSizeUpdate(groupId, size) {
            const next = happyAgentTaskLayoutSizeClamp(size);
            if (happyAgentTaskLayoutSizeSame(groupView(groupId).panelSize, next)) return;
            viewPreferencesWrite(groupId, { panelSize: next });
            recompute();
        },
        fileTreeExpandedUpdate(path, expanded) {
            // Asking for what has already been decided is not a change, and
            // publishing a snapshot for it redraws the workspace over nothing.
            if (expanded ? fileTreeExpanded.has(path) : fileTreeCollapsed.has(path)) return;
            // Both sets are rewritten, because a decision replaces the opposite
            // one: a directory the reader reopens is no longer one they closed.
            const opened = new Set(fileTreeExpanded);
            const closed = new Set(fileTreeCollapsed);
            if (expanded) {
                opened.add(path);
                closed.delete(path);
            } else {
                opened.delete(path);
                closed.add(path);
            }
            fileTreeExpanded = opened;
            fileTreeCollapsed = closed;
            const groupId = addressedGroupId;
            // How this checkout's listing stands is part of how it is being
            // looked at, so it is kept beside the panel width and the layout
            // and comes back the way it was left.
            if (groupId !== undefined)
                viewPreferencesWrite(groupId, {
                    fileTreeOpened: [...opened],
                    fileTreeClosed: [...closed],
                });
            if (expanded && groupId !== undefined && fileTreeShown(groupId, path)) {
                workspaceFilesDirectoryEnsure(groupId, path);
                // Folders inside it that were left open show at once, so they
                // are read now too, not only when this one's listing changes.
                workspaceFilesOpenedEnsure(groupId);
            }
            recompute();
        },
        fileTreeDirectoryPrefetch(path) {
            const groupId = addressedGroupId;
            if (groupId === undefined || !fileTreeShown(groupId, path)) return;
            workspaceFilesDirectoryEnsure(groupId, path);
        },
        taskContextFolderOpen(folder) {
            const next = folder ?? HAPPY_AGENT_TASK_CONTEXT_PATH;
            if (!contextDirectory(next)) return;
            contextBrowseSet({ folder: next, selection: undefined });
        },
        taskContextSelect(path, front) {
            contextBrowseSet({
                selection:
                    path === undefined
                        ? undefined
                        : { path, ...(front === undefined ? {} : { front }) },
            });
        },
        taskContextReveal(path) {
            const groupId = addressedGroupId;
            if (groupId === undefined || !taskContextFile(path)) return;
            // Asked for from a file's tab, which may be before Context was ever open.
            workspaceFilesOwnerSet(groupId);
            if (workspaceContextAgent === undefined) return;
            const { places, reveals } = contextBrowseOf(workspaceContextAgent);
            const folder = taskContextParent(path);
            // A little under the top, so what stands above it shows too.
            places.set(folder, { rowId: path, index: 0, offset: -TASK_CONTEXT_REVEAL_INSET });
            contextBrowseSet({ folder, selection: { path }, reveals: reveals + 1 });
        },
        taskContextPlaceRead(context) {
            return contextBrowses
                .get(context.agentId)
                ?.places.get(context.folder ?? HAPPY_AGENT_TASK_CONTEXT_PATH);
        },
        taskContextPlaceUpdate(context, place) {
            const { places } = contextBrowseOf(context.agentId);
            const folder = context.folder ?? HAPPY_AGENT_TASK_CONTEXT_PATH;
            if (place === undefined) places.delete(folder);
            else places.set(folder, place);
        },
        fileTreeLoadMore(path) {
            const groupId = addressedGroupId;
            if (groupId === undefined || !fileTreeShown(groupId, path)) return;
            const directory = workspaceFiles?.directories.get(path);
            if (directory?.nextCursor === undefined || directory.loading) return;
            workspaceFilesDirectoryLoadSchedule(groupId, path, { cursor: directory.nextCursor });
        },
        fileDraftUpdate(tabId, draft) {
            // An edit that could never be saved is not an edit; the editor is
            // read-only while the checkout cannot take a write.
            const tab = fileTabs.find((candidate) => candidate.id === tabId);
            if (
                !tab ||
                tab.taskContext ||
                tab.linked ||
                !writeAllowed(groupWorkRefusalFind(tab.groupId))
            )
                return;
            fileTabs = fileTabs.map((candidate) =>
                candidate.id !== tabId || candidate.saving
                    ? candidate
                    : draft === fileDocumentText(candidate.document)
                      ? // Typed back to what the file says: there is nothing to save.
                        {
                            ...candidate,
                            draft: undefined,
                            draftHash: undefined,
                            saveError: undefined,
                            preview: false,
                        }
                      : {
                            ...candidate,
                            draft,
                            draftHash:
                                candidate.draft === undefined
                                    ? fileDocumentHash(candidate.document)
                                    : candidate.draftHash,
                            preview: false,
                        },
            );
            // Typing in the file moves its lines just as surely as the agent
            // rewriting it does, so notes left on it stop describing where they
            // were left. That the reader did it themselves changes nothing about
            // whether the recorded line numbers still hold.
            fileCommentsStale(tab.groupId, [tab.path]);
            recompute();
        },
        fileDraftRevert: (tabId) => fileDraftRevert(tabId),
        async fileDraftSave(tabId) {
            const tab = fileTabs.find((candidate) => candidate.id === tabId);
            if (!tab || tab.taskContext || tab.saving || tab.draft === undefined) return;
            const refusal = tab.linked
                ? happyAgentFileLinkReadOnlyRefusal()
                : groupWorkRefusalFind(tab.groupId);
            if (refusal) throw new Error(refusal);
            const draft = tab.draft;
            const currentHash = fileDocumentHash(tab.document);
            if (fileTabUnsaved(tab) && currentHash !== null && currentHash !== tab.draftHash) {
                if (!fileDiscardAsked.some((asked) => asked.tabId === tabId))
                    fileDiscardAsked = [
                        ...fileDiscardAsked,
                        { tabId, path: tab.path, replaceHash: currentHash },
                    ];
                recompute();
                return;
            }
            // The file says this already, as after a save whose answer was lost.
            if (!fileTabUnsaved(tab)) {
                fileTabs = fileTabs.map((candidate) =>
                    candidate.id === tabId
                        ? {
                              ...candidate,
                              draft: undefined,
                              draftHash: undefined,
                              saveError: undefined,
                          }
                        : candidate,
                );
                recompute();
                return;
            }
            fileTabs = fileTabs.map((candidate) =>
                candidate.id === tabId
                    ? { ...candidate, saving: true, saveError: undefined }
                    : candidate,
            );
            recompute();
            try {
                // The text the edit was begun from, not whatever was read since:
                // an agent's change made meanwhile is refused, never written over.
                const expectedHash = tab.draftHash ?? null;
                const written = await client.workspaceFileWrite(
                    tab.groupId,
                    tab.path,
                    draft,
                    expectedHash,
                );
                // An accepted write says what the file now contains and what its
                // identity now is, so the tab is told both at once rather than
                // dropping the draft and showing the bytes read before it until
                // a reload answers. That gap was visible: the editor was handed
                // the old text, replaced what was on screen, and the caret and
                // scroll the person was holding went with it.
                if (fileDraftsAside.get(tabId)?.draft === draft) fileDraftsAside.delete(tabId);
                fileTabs = fileTabs.map((candidate) =>
                    candidate.groupId === tab.groupId && candidate.path === tab.path
                        ? {
                              ...candidate,
                              document: fileDocumentSaved(candidate.document, draft, written.hash),
                              ...(candidate.id === tabId
                                  ? {
                                        // Reopened while it was saved, it may hold more.
                                        ...(candidate.draft === draft
                                            ? { draft: undefined, draftHash: undefined }
                                            : { draftHash: written.hash }),
                                        saving: false,
                                        saveError: undefined,
                                    }
                                  : {}),
                          }
                        : candidate,
                );
                recompute();
                // An accepted write is first-hand knowledge that the bytes on
                // disk changed, so it reconciles on its own rather than waiting
                // for the watcher to mention what we already did. A write to the
                // working tree moves no revision, so the cached document cannot
                // be told apart from the one read before it: reloading without
                // retiring it scores a hit on the pre-save text and the tab
                // silently reverts what was just saved. Every tab on the path
                // reconciles, not only the one saved from, because one file
                // opened twice is still one file.
                workspaceFilesChanged({ groupId: tab.groupId, paths: [tab.path] });
            } catch (error) {
                // The draft survives a failed write. It is the only copy of what
                // was typed, and throwing it away to report an error would cost
                // more than the error is worth. The reason is kept beside it,
                // because the tab is the only place the reader is looking and a
                // rejected promise alone shows them nothing.
                const failure = happyAgentUserError(error);
                fileTabs = fileTabs.map((candidate) =>
                    candidate.id === tabId
                        ? { ...candidate, saving: false, saveError: failure }
                        : candidate,
                );
                recompute();
                // A watcher can lag a conflicting save. Revalidate before another attempt.
                workspaceFilesChanged({ groupId: tab.groupId, paths: [tab.path] });
                throw failure;
            }
        },

        composerTextUpdate: (scopeId, text) => composerLive(scopeId)?.getState().textUpdate(text),
        composerFocusUpdate: (scopeId, focused) =>
            composerLive(scopeId)?.getState().focusUpdate(focused),
        composerTextSubmit: () => (groupComposer ?? composer)?.getState().textSubmit(),
        composerCommandInvoke: (commandId) =>
            (groupComposer ?? composer)?.getState().commandInvoke(commandId),
        composerAttachmentsAdd(files, origin) {
            const target = groupComposer ?? composer;
            if (target)
                attachmentsAddTo(
                    target,
                    files,
                    origin,
                    () => (groupComposer ?? composer) === target,
                );
        },
        composerAttachmentRemove(attachmentId) {
            const target = groupComposer ?? composer;
            if (target) attachmentRemoveFrom(target, attachmentId);
        },
        conversationMessageForwarding: (conversationId, messageId) =>
            chatStore?.get().sessionId === conversationId
                ? chatStore.messageForwarding(messageId)
                : undefined,
        conversationForwardStart(conversationId, forwarding) {
            if (disposed) return;
            conversationAttachmentsCarry(conversationId, [
                {
                    kind: "messageForward",
                    id: `attachment:${++attachmentSequence}`,
                    forwarding,
                },
            ]);
        },
        conversationMessageReplying: (conversationId, messageId) =>
            chatStore?.get().sessionId === conversationId
                ? chatStore.messageReplying(messageId)
                : undefined,
        conversationReplyStart(conversationId, replying) {
            if (disposed) return;
            conversationAttachmentsCarry(conversationId, [
                { kind: "messageReply", id: `attachment:${++attachmentSequence}`, replying },
            ]);
        },
        composerQuoteAdd: (quote) => (groupComposer ?? composer)?.getState().quoteAdd(quote),
        composerQuoteCommentUpdate: (quoteId, comment) =>
            (groupComposer ?? composer)?.getState().quoteCommentUpdate(quoteId, comment),

        sessionModelUpdate(input) {
            if (groupDraft) groupDraft.modelUpdate(input);
            else chatStore?.modelUpdate(input);
        },
        sessionEffortUpdate(effort) {
            if (groupDraft) groupDraft.effortUpdate(effort);
            else chatStore?.effortUpdate(effort);
        },
        sessionPermissionModeUpdate(permissionMode) {
            if (groupDraft) groupDraft.permissionModeUpdate(permissionMode);
            else chatStore?.permissionModeUpdate(permissionMode);
        },
        sessionServiceTierUpdate(serviceTier) {
            if (groupDraft) groupDraft.serviceTierUpdate(serviceTier);
            else chatStore?.serviceTierUpdate(serviceTier);
        },

        // Stopping is deliberately not guarded. Work already running in a
        // checkout that has gone away is still running, and the reader has to be
        // able to end it; refusing here would leave them watching something they
        // can neither write to nor stop.
        runAbort: () => withChat((store) => store.runAbort()),
        subagentsAbort: () => withChat((store) => store.subagentsAbort()),
        // Ticking an option is not yet an answer, so it is not a write into the
        // checkout and is not guarded like one: nothing leaves this machine until
        // the reader submits.
        requestSelectionUpdate: (requestId, answers) => {
            chatStore?.requestSelectionUpdate(requestId, answers);
        },
        backgroundProcessStop: (processId) =>
            withChat((store) => store.backgroundProcessStop(processId)),
        processCommandsRead(sessionId) {
            if (openId === sessionId) client.processCommandsRead?.(sessionId);
        },
        // These four speak to the session rather than to the directory: the host
        // takes them, orders them behind whatever else that session has pending,
        // and runs them when it can. So they are refused only where a chat is
        // refused, and a workspace whose checkout is still being prepared takes
        // them the same way it takes a message.
        answerInput: (input) =>
            writeGuard(openGroupConversationRefusal(), () =>
                withChat((store) => store.answerInput(input)),
            ),
        compact: () =>
            writeGuard(openGroupConversationRefusal(), () => withChat((store) => store.compact())),
        failureRetry: (entryId) =>
            writeGuard(openGroupConversationRefusal(), () => {
                failureActionRecord(entryId, "retry");
                return withChat((store) => store.failureRetry(entryId));
            }),
        failureSwitch: (entryId, target) =>
            writeGuard(openGroupConversationRefusal(), () => {
                failureActionRecord(entryId, "switch");
                return withChat((store) => store.failureSwitch(entryId, target));
            }),
        failureNewChat: (entryId) => failureActionRecord(entryId, "newChat"),
        deliveryAction: (id, action) => chatStore?.deliveryAction?.(id, action),
        historyLoadMore: () => chatStore?.historyLoadMore(),
        usageGet: () => withChat((store) => store.usageGet()),
        usagePanelOpen: () => panel.usageSelect(),
        usagePanelClose: () => panel.usageClose(),
        activityPanelOpen: (section) => {
            chatStore?.activityPanelShow();
            panel.activitySelect(section);
        },
        activityPanelToggle: () => chatStore?.activityPanelToggle(),
        activityPanelClose: () => {
            chatStore?.activityPanelClose();
        },
        reasoningToggle: () => chatStore?.reasoningToggle(),
        imageOpen: (messageId, attachmentId) => chatStore?.imageOpen(messageId, attachmentId),
        toolImageOpen: (entryId, index) => chatStore?.toolImageOpen(entryId, index),
        imageNext: () => chatStore?.imageNext(),
        imagePrevious: () => chatStore?.imagePrevious(),
        imageClose: () => chatStore?.imageClose(),
        openIn: (groupId, target) => {
            // The choice is the reader's, so the control wears it immediately;
            // the host records the same thing durably for the next launch.
            if (openInRecent?.id !== target.id) {
                openInRecent = target;
                recompute();
            }
            return client.openIn(groupId, target);
        },
        botCreateOpen() {
            createDraftOpen("bot");
        },
        taskCreateOpen() {
            createDraftOpen("task");
        },
        bugReportCreateOpen() {
            createDraftOpen("bugReport");
        },
        taskDraftOpen: (text) => taskDraftOpen(text),
        taskContentMake: (kind, options) => taskContentMake(kind, options),
        conversationDraftCopy(to) {
            const from = composer?.getState();
            if (disposed || from === undefined || openId === undefined || openId === to) return;
            // What is on its way belongs to the conversation it is on its way to.
            if (from.submission.status === "pending") return;
            void conversationDraftCarry(to, {
                text: from.text,
                // Notes on a checkout stay with it.
                attachments: from.attachments.filter(({ kind }) => kind !== "reviewComments"),
            }).catch(() => undefined);
        },
        homeCardStart,
        taskCreateNameUpdate(name) {
            if (createKindTask(createKind)) createDraftNameUpdate(name);
        },
        taskCreateMessageUpdate(text) {
            if (createKindTask(createKind)) botCreateComposer?.getState().textUpdate(text);
        },
        taskCreateMessageFocusUpdate(focused) {
            if (createKindTask(createKind)) botCreateComposer?.getState().focusUpdate(focused);
        },
        taskCreateAttachmentsAdd(files, origin) {
            const target = botCreateComposer;
            if (createKindTask(createKind) && target && !botCreateDraft?.submitting)
                attachmentsAddTo(
                    target,
                    files,
                    origin,
                    () =>
                        createKindTask(createKind) &&
                        botCreateComposer === target &&
                        !botCreateDraft?.submitting,
                );
        },
        taskCreateAttachmentRemove(attachmentId) {
            if (createKindTask(createKind) && botCreateComposer && !botCreateDraft?.submitting)
                attachmentRemoveFrom(botCreateComposer, attachmentId);
        },
        taskCreateModelUpdate(input) {
            if (createKindTask(createKind)) botCreateSessionDraft?.modelUpdate(input);
        },
        taskCreateEffortUpdate(effort) {
            if (createKindTask(createKind)) botCreateSessionDraft?.effortUpdate(effort);
        },
        taskCreatePermissionModeUpdate(mode) {
            if (createKindTask(createKind)) botCreateSessionDraft?.permissionModeUpdate(mode);
        },
        taskCreateServiceTierUpdate(tier) {
            if (createKindTask(createKind)) botCreateSessionDraft?.serviceTierUpdate(tier);
        },
        taskCreateMessageSend() {
            if (!createKindTask(createKind) || botCreateDraft?.submitting) return;
            botCreateComposer?.getState().textSubmit();
        },
        taskCreateCommandInvoke(commandId) {
            if (!createKindTask(createKind) || botCreateDraft?.submitting) return;
            botCreateComposer?.getState().commandInvoke(commandId);
        },
        taskRenameOpen(taskId) {
            if (projectArchive?.submitting) return;
            const task = list.get().tasks.find((candidate) => candidate.id === taskId);
            if (!task) return;
            rename = {
                kind: "task",
                taskId,
                currentName: task.name,
                draft: task.name,
                submitting: false,
            };
            projectSettingsClose();
            recompute();
        },
        taskRename: (taskId, name) => list.taskRename(taskId, name),
        taskPrivateUpdate: (taskId, isPrivate) => {
            if (disposed || !client.privateTasksSupported()) return;
            list.taskPrivateUpdate(taskId, isPrivate);
        },
        taskSelfDestructUpdate: (taskId, choice) => {
            if (disposed || !client.privateTasksSupported()) return;
            list.taskSelfDestructUpdate(taskId, choice);
        },
        taskDelete: (taskId) =>
            disposed || !client.privateTasksSupported()
                ? Promise.resolve(false)
                : groupCloseRun(
                      list.get().tasks.find((task) => task.id === taskId)?.workspaceId,
                      () => list.taskDelete(taskId),
                  ),
        taskLayoutUpdate: (taskId, layout) => list.taskLayoutUpdate(taskId, layout),
        subtaskLayoutUpdate: (sessionId, layout) => list.subtaskLayoutUpdate(sessionId, layout),
        taskFileOpen(chatId, groupId, path, kind, selection) {
            if (disposed || !happyAgentTaskLayoutFilePathValid(path)) return false;
            if (path.startsWith("/") && !taskContextFile(path)) return false;
            const owner = layoutOwnerFind(chatId);
            if (owner === undefined) return false;
            const owned = happyAgentLayoutOwnerEntry(owner);
            const own = owned.conversation.id as HappyAgentSessionId;
            // A subtask's folder is named by its agent's ID; see `checkoutChangeFind`.
            const agentId =
                owned.workspaceId === groupId || (own as string) === groupId
                    ? own
                    : (happyAgentBotSubtasks([owned]).find(
                          (subtask) => subtask.conversation.id === groupId,
                      )?.conversation.id as HappyAgentSessionId | undefined);
            if (agentId === undefined) return false;
            const layout = happyAgentTaskLayoutTabOpen(owned.layout ?? null, own, {
                kind: "file",
                agentId,
                path,
                // Changes asked for are shown, as the conversation's
                // edits where Git keeps none; otherwise the file shows
                // its changes where it has some.
                view:
                    kind === "diff" && !taskContextFile(path)
                        ? kind
                        : fileKindResolve(groupId, path, kind),
            });
            if (owner.kind === "task") list.taskLayoutUpdate(owner.task.id, layout);
            else list.subtaskLayoutUpdate(own, layout);
            if (selection !== undefined) taskFileRevealSet(groupId, path, selection);
            // The layout's side pane is what the reader asked to see there.
            if (panel.get().open) panel.panelToggle();
            return true;
        },
        botRename: (botId, name) => list.botRename(botId, name),
        botPictureChoose: (botId, file) => list.botPictureChoose(botId, file),
        botAvatarRemove: (botId) => list.botAvatarRemove(botId),
        projectRename: (projectId, name) => list.projectRename(projectId, name),
        worktreeRename: (projectId, worktreeId, name) =>
            list.worktreeRename(projectId, worktreeId, name),
        botCreateModelUpdate: (input) => botCreateSessionDraft?.modelUpdate(input),
        botCreateEffortUpdate: (effort) => botCreateSessionDraft?.effortUpdate(effort),
        botCreatePermissionModeUpdate: (mode) => botCreateSessionDraft?.permissionModeUpdate(mode),
        botCreateServiceTierUpdate: (tier) => botCreateSessionDraft?.serviceTierUpdate(tier),
        botCreateNameUpdate(name) {
            if (createKind === "bot") createDraftNameUpdate(name);
        },
        botCreateTaskUpdate: (text) => botCreateComposer?.getState().textUpdate(text),
        botCreateTaskFocusUpdate: (focused) => botCreateComposer?.getState().focusUpdate(focused),
        botCreateAttachmentsAdd(files, origin) {
            const target = botCreateComposer;
            if (target && !botCreateDraft?.submitting)
                attachmentsAddTo(
                    target,
                    files,
                    origin,
                    () => botCreateComposer === target && !botCreateDraft?.submitting,
                );
        },
        botCreateAttachmentRemove(attachmentId) {
            if (botCreateComposer && !botCreateDraft?.submitting)
                attachmentRemoveFrom(botCreateComposer, attachmentId);
        },
        botCreateTaskSend: () => {
            if (botCreateDraft?.submitting) return;
            botCreateComposer?.getState().textSubmit();
        },
        async botCreateSubmit() {
            if (createKind === "bot") await createDraftSubmit();
        },
        botRenameOpen(botId) {
            if (projectArchive?.submitting) return;
            const bot = list.get().bots.find((candidate) => candidate.id === botId);
            if (!bot) return;
            rename = {
                kind: "bot",
                botId,
                currentName: bot.name,
                draft: bot.name,
                submitting: false,
            };
            projectSettingsClose();
            recompute();
        },
        renameOpen(projectId, worktreeId) {
            // The settings dialog is where a submitting archive is being shown.
            // Opening another row's settings over it would hide a destructive
            // request the reader is waiting on, so the cog does nothing until
            // that request has an answer.
            if (projectArchive?.submitting) return;
            const projects = list.get().projects;
            if (projects.type !== "ready") return;
            const project = projects.value.find((candidate) => candidate.id === projectId);
            if (!project) return;
            const currentName = worktreeId
                ? project.worktrees.find((worktree) => worktree.id === worktreeId)?.name
                : project.name;
            if (currentName === undefined) return;
            // Seeded with the current name because renaming is usually editing
            // rather than replacing, and an empty field would throw away the
            // thing most renames start from.
            rename = {
                ...(worktreeId
                    ? { kind: "workspace" as const, projectId, worktreeId }
                    : { kind: "project" as const, projectId }),
                currentName,
                draft: currentName,
                submitting: false,
            };
            // Only a project runs sessions; a worktree inherits its project's
            // choice and has nothing of its own to set, so its dialog opens no
            // compute block and follows nothing on the host's behalf.
            if (worktreeId) projectSettingsClose();
            else projectSettingsOpen(projectId);
            recompute();
        },
        renameDraftUpdate(draft) {
            if (!rename || rename.submitting) return;
            rename = { ...rename, draft };
            recompute();
        },
        renameCancel() {
            if (!rename) return;
            // The confirmation is reached from inside this dialog, so it is put
            // down with it. Never while the host is being told: that request is
            // already gone and still has an answer to report.
            if (
                (rename.kind === "project" || rename.kind === "workspace") &&
                projectArchive?.projectId === rename.projectId &&
                !projectArchive.submitting
            )
                projectArchive = undefined;
            rename = undefined;
            // The compute block belongs to this dialog and goes with it, which
            // is also what stops following the project and retires every read
            // still on its way back.
            projectSettingsClose();
            recompute();
        },
        async renameSubmit() {
            const pending = rename;
            if (!pending || pending.submitting) return;
            const name = pending.draft.trim();
            // Explicitly saving a bot name, even its current placeholder, ends
            // auto-naming eligibility on the daemon.
            if (
                name.length === 0 ||
                (pending.kind !== "bot" && pending.kind !== "task" && name === pending.currentName)
            ) {
                rename = undefined;
                recompute();
                return;
            }
            const submitting = { ...pending, submitting: true };
            rename = submitting;
            recompute();
            try {
                await (pending.kind === "bot"
                    ? list.botRename(pending.botId, name)
                    : pending.kind === "task"
                      ? list.taskRename(pending.taskId, name)
                      : pending.kind === "workspace"
                        ? list.worktreeRename(pending.projectId, pending.worktreeId, name)
                        : list.projectRename(pending.projectId, name));
            } finally {
                // Closed either way: the list store reports a failed rename by
                // reconciling the old name back, which says more than a dialog
                // stuck open over a row that already shows the answer.
                if (rename === submitting) {
                    rename = undefined;
                    projectSettingsClose();
                }
                recompute();
            }
        },
        groupArchiveOpen(groupId) {
            if (groupArchive?.submitting) return;
            const projects = list.get().projects;
            if (projects.type !== "ready") return;
            for (const project of projects.value) {
                if (project.id === groupId) {
                    // The home project is the machine's permanent catch-all;
                    // taking it out only makes it return on the next session.
                    if (project.kind === "home") return;
                    groupArchive = {
                        kind: "project",
                        projectId: project.id,
                        name: project.name,
                        submitting: false,
                    };
                    recompute();
                    return;
                }
                const worktree = project.worktrees.find((candidate) => candidate.id === groupId);
                if (!worktree) continue;
                groupArchive = {
                    kind: "worktree",
                    projectId: project.id,
                    worktreeId: worktree.id,
                    name: worktree.name,
                    submitting: false,
                };
                recompute();
                return;
            }
        },
        groupArchiveCancel() {
            if (!groupArchive || groupArchive.submitting) return;
            groupArchive = undefined;
            recompute();
        },
        conversationArchiveConfirmOpen(target) {
            if (disposed) return;
            conversationArchiveConfirm = target;
            recompute();
        },
        conversationArchiveConfirmClose() {
            if (!conversationArchiveConfirm) return;
            conversationArchiveConfirm = undefined;
            recompute();
        },
        teamProjectAgentOpen(userId) {
            const { groupId } = address;
            const project =
                disposed || groupId === undefined ? undefined : teamProjectFind(groupId);
            if (project === undefined || groupId === undefined) return;
            const from = address.conversationId;
            const open = (sessionId: HappyAgentSessionId): void =>
                output({ type: "conversationOpenRequested", location: { groupId, sessionId } });
            const held = happyAgentTeamProjectOpens(project, userId);
            if (held !== undefined) {
                open(held);
                return;
            }
            void client
                .teamProjects()
                ?.agentEnsure(project.conversation.id, userId)
                .then(async (made) => {
                    if (made !== undefined) await teamProjectAgentListed(groupId, userId);
                    // Someone who went elsewhere meanwhile stays there.
                    if (
                        made !== undefined &&
                        !disposed &&
                        address.groupId === groupId &&
                        address.conversationId === from
                    )
                        open(made);
                });
        },
        teamProjectThreadTabClose(agentId) {
            const { groupId } = address;
            const project =
                disposed || groupId === undefined ? undefined : teamProjectFind(groupId);
            if (project === undefined || groupId === undefined) return;
            const memory = client.memory.groupRead(groupId);
            if (!memory?.threadTabs?.includes(agentId)) return;
            const left = teamProjectThreadTabsListed(project, memory.threadTabs).filter(
                (open) => open !== agentId,
            );
            client.memory.groupThreadTabsWrite(groupId, left);
            groupTabForget(groupId, agentId);
            recompute();
            if (address.conversationId !== agentId) return;
            teamProjectAppShown = undefined;
            const shown = new Set<string>([
                ...left.filter((tab) => typeof tab === "string"),
                ...happyAgentTeamProjectAgents(project).map((entry) => entry.conversation.id),
            ]);
            const before = memory.history.find((id) => id !== agentId && shown.has(id));
            if (before === undefined) output({ type: "groupOpenRequested", groupId });
            else
                output({
                    type: "conversationOpenRequested",
                    location: { groupId, sessionId: before as HappyAgentSessionId },
                });
        },
        teamProjectAppOpen(app) {
            const { groupId } = address;
            const project =
                disposed || groupId === undefined ? undefined : teamProjectFind(groupId);
            if (project === undefined || groupId === undefined) return;
            const open = client.memory.groupRead(groupId)?.threadTabs ?? THREAD_TABS_NONE;
            const id = projectOverviewAppTabId(app);
            const held = open.find(
                (tab) => typeof tab !== "string" && projectOverviewAppTabId(tab) === id,
            );
            if (held === undefined)
                client.memory.groupThreadTabsWrite(groupId, [
                    ...teamProjectThreadTabsListed(project, open),
                    app,
                ]);
            teamProjectAppShown = { app, groupId, conversationId: openId };
            recompute();
        },
        teamProjectAppHide() {
            if (disposed || teamProjectAppShown === undefined) return;
            teamProjectAppShown = undefined;
            recompute();
        },
        teamProjectAppClose(app) {
            const { groupId } = address;
            if (disposed || groupId === undefined || teamProjectFind(groupId) === undefined) return;
            const id = projectOverviewAppTabId(app);
            const others = (tab: HappyAgentTeamProjectTab): boolean =>
                typeof tab === "string" || projectOverviewAppTabId(tab) !== id;
            client.memory.groupThreadTabsWrite(
                groupId,
                (client.memory.groupRead(groupId)?.threadTabs ?? THREAD_TABS_NONE).filter(others),
            );
            if (teamProjectAppShown && !others(teamProjectAppShown.app))
                teamProjectAppShown = undefined;
            recompute();
        },
        teamProjectLeaveOpen(taskId) {
            if (disposed) return;
            const project = list.get().tasks.find((task) => task.id === taskId);
            if (
                project === undefined ||
                project.draft === true ||
                project.owner?.userId === client.teamProjects()?.viewerId()
            )
                return;
            teamProjectLeave = { taskId, name: project.name };
            recompute();
        },
        teamProjectLeaveCancel() {
            if (teamProjectLeave === undefined) return;
            teamProjectLeave = undefined;
            recompute();
        },
        teamProjectLeaveSubmit() {
            const leaving = teamProjectLeave;
            if (leaving === undefined) return;
            teamProjectLeave = undefined;
            recompute();
            void taskLeaveRun(leaving.taskId).catch(() => undefined);
        },
        async groupArchiveSubmit() {
            const pending = groupArchive;
            if (!pending || pending.submitting) return;
            const submission = ++groupArchiveSubmission;
            groupArchive = { ...pending, submitting: true, error: undefined };
            recompute();
            if (pending.kind === "worktree") {
                const result = await list.worktreeArchive(pending.projectId, pending.worktreeId);
                if (disposed || submission !== groupArchiveSubmission) return;
                groupArchive =
                    result.type === "archived"
                        ? undefined
                        : {
                              ...pending,
                              submitting: false,
                              error: result.error.message,
                          };
                recompute();
                return;
            }
            const result = await list.projectArchive(pending.projectId);
            if (disposed || submission !== groupArchiveSubmission) return;
            groupArchive =
                result.type === "archived"
                    ? undefined
                    : {
                          ...pending,
                          submitting: false,
                          error: result.error.message,
                      };
            recompute();
        },
        projectArchiveOpen(projectId) {
            // An archive already with the host owns this slot until it answers;
            // replacing it here would throw away the pending state of a request
            // that is still going to come back.
            if (projectArchive?.submitting) return;
            const projects = list.get().projects;
            if (projects.type !== "ready") return;
            const project = projects.value.find((candidate) => candidate.id === projectId);
            // Nothing to confirm about a project the list no longer holds: it was
            // archived from somewhere else while this surface was open, and the
            // outcome the reader asked for already holds.
            if (!project) return;
            projectArchive = { projectId, name: project.name, submitting: false };
            recompute();
        },
        projectArchiveCancel() {
            // Not while the host is being told: the request cannot be recalled,
            // and a confirmation that vanished mid-flight would leave the reader
            // guessing at what it did. It resolves on its own, either way.
            if (!projectArchive || projectArchive.submitting) return;
            projectArchive = undefined;
            recompute();
        },
        async projectArchiveSubmit() {
            const pending = projectArchive;
            if (!pending || pending.submitting) return;
            const submission = ++projectArchiveSubmission;
            projectArchive = { projectId: pending.projectId, name: pending.name, submitting: true };
            recompute();
            // The one answer this reads. It is the list store's verified result,
            // not the shape of the catalog afterwards and not a shared error
            // slot: a concurrent mutation can neither clear it nor stand in for
            // it, and an absent row on its own never counts as success.
            const result = await list.projectArchive(pending.projectId);
            // Superseded or gone: a later submission owns the confirmation now,
            // and a disposed workspace has no reader left to tell.
            if (disposed || submission !== projectArchiveSubmission) return;
            if (result.type === "archived") {
                // The host's own catalog no longer holds it — archived here, or
                // already archived when this asked. The settings dialog above
                // this confirmation is describing a project that no longer
                // exists, so it closes with it.
                projectArchive = undefined;
                if (
                    (rename?.kind === "project" || rename?.kind === "workspace") &&
                    rename.projectId === pending.projectId
                ) {
                    rename = undefined;
                    projectSettingsClose();
                }
                recompute();
                return;
            }
            // Refused, unreadable, or still listed. Nothing was navigated away
            // from and nothing was taken out of the list, so the reader is left
            // with the project, the reason, and the same button.
            projectArchive = {
                projectId: pending.projectId,
                name: pending.name,
                submitting: false,
                error: result.error.message,
            };
            recompute();
        },
        projectComputeModeUpdate(mode) {
            const pending = projectSettings;
            // Nothing to choose between until the host has answered, and nothing
            // to change while it is being told.
            if (!pending || pending.status !== "ready" || pending.submitting) return;
            if (pending.mode === mode) return;
            // The reason a previous attempt failed described the choice it was
            // made about; choosing again is not that attempt.
            projectSettings = { ...pending, mode, error: undefined };
            recompute();
        },
        projectComputeImageUpdate(image) {
            const pending = projectSettings;
            if (!pending || pending.status !== "ready" || pending.submitting) return;
            if (pending.image === image) return;
            projectSettings = { ...pending, image, error: undefined };
            recompute();
        },
        async projectComputeSubmit() {
            const pending = projectSettings;
            if (!pending || pending.status !== "ready" || pending.submitting) return;
            const chosen = computeOfDraft(pending);
            // Checked before anything goes out, because the reader is better told
            // what is wrong with what they typed than shown the host's answer
            // about it. Not trimmed into validity: an image with a space in the
            // middle of it is wrong rather than one space shorter.
            if (pending.mode === "docker") {
                const image = pending.image.trim();
                if (image.length === 0) {
                    projectSettings = { ...pending, error: t().desktop.workspace.dockerImageEmpty };
                    recompute();
                    return;
                }
                if (/\s/u.test(image)) {
                    projectSettings = {
                        ...pending,
                        error: t().desktop.workspace.dockerImageSpaces,
                    };
                    recompute();
                    return;
                }
            }
            // Already what the host holds. Saying so again would ask the host to
            // answer for nothing, and — because the host counts changes to this
            // setting — would be indistinguishable to it from a change if it did
            // not compare them itself.
            const key = computeKey(chosen);
            if (key === computeKey(pending.current)) {
                projectSettings = { ...pending, error: undefined };
                recompute();
                return;
            }
            // One identity for one choice. Sending the same choice again after a
            // failure — including one where the answer was simply lost — is the
            // same submission and reuses it, so the host recognizes the repeat;
            // choosing something else is a different submission and mints a new
            // one.
            if (projectComputeMutationChoice !== key || projectComputeMutationId === undefined) {
                projectComputeMutationChoice = key;
                projectComputeMutationId = computeMutationIdCreate();
            }
            const mutationId = projectComputeMutationId;
            const projectId = pending.projectId;
            const submission = ++projectComputeSubmission;
            projectSettings = { ...pending, submitting: true, error: undefined };
            recompute();
            // The host replaces the settings as one, so the first message it
            // already holds travels with the new choice rather than being dropped.
            const result = await list.projectSettingsUpdate(
                projectId,
                {
                    ...(chosen === undefined ? {} : { compute: chosen }),
                    ...(pending.initialPrompt === undefined
                        ? {}
                        : { initialPrompt: pending.initialPrompt }),
                },
                mutationId,
            );
            // Superseded, closed, or reopened on another project: a later
            // submission owns this block now, or nothing does. Either way this
            // answer has nowhere to go, and applying it would be applying one
            // project's result to whatever is on screen instead.
            if (disposed || submission !== projectComputeSubmission) return;
            const open = projectSettings;
            if (!open || open.projectId !== projectId) return;
            if (result.type === "failed") {
                // The setting is whatever the host says it is, which this
                // failure does not establish; the block keeps showing the last
                // answer it had, with the reason and the same commit.
                projectSettings = { ...open, submitting: false, error: result.error.message };
                recompute();
                return;
            }
            // Saved, as the host's own read-back of the project describes it —
            // not as it was asked for. The controls are set from that read-back
            // rather than left on the request, so a write that raced another
            // window shows the choice that actually won instead of claiming the
            // one this reader made.
            projectSettings = {
                projectId,
                status: "ready",
                generation: result.state.generation,
                ...(result.state.compute === undefined ? {} : { current: result.state.compute }),
                mode: result.state.compute === undefined ? "default" : result.state.compute.type,
                image:
                    result.state.compute?.type === "docker"
                        ? result.state.compute.image
                        : open.image,
                setupCommands: result.state.setupCommands,
                ...(result.state.initialPrompt === undefined
                    ? {}
                    : { initialPrompt: result.state.initialPrompt }),
                // A compute save says nothing about the message being written.
                initialPromptDraft: open.initialPromptDraft,
                submitting: false,
            };
            // The submission is done with; the next one starts its own identity
            // even if it makes the same choice again.
            projectComputeMutationId = undefined;
            projectComputeMutationChoice = undefined;
            recompute();
        },
        projectInitialPromptUpdate(value) {
            const pending = projectSettings;
            if (!pending || pending.status !== "ready" || pending.submitting) return;
            if (pending.initialPromptDraft === value) return;
            projectSettings = { ...pending, initialPromptDraft: value, error: undefined };
            recompute();
        },
        async projectInitialPromptSubmit() {
            const pending = projectSettings;
            if (!pending || pending.status !== "ready" || pending.submitting) return;
            // Blank is "nothing to say", and the text itself is kept as typed:
            // a prompt is prose for a model, and its own line breaks are part of it.
            const trimmed = pending.initialPromptDraft.trim();
            const chosen = trimmed.length === 0 ? undefined : pending.initialPromptDraft;
            const key = chosen ?? "";
            if (key.trim() === (pending.initialPrompt ?? "").trim()) {
                projectSettings = { ...pending, error: undefined };
                recompute();
                return;
            }
            if (projectPromptMutationChoice !== key || projectPromptMutationId === undefined) {
                projectPromptMutationChoice = key;
                projectPromptMutationId = computeMutationIdCreate();
            }
            const mutationId = projectPromptMutationId;
            const projectId = pending.projectId;
            const submission = ++projectPromptSubmission;
            projectSettings = { ...pending, submitting: true, error: undefined };
            recompute();
            // The compute choice the host holds travels with the new message,
            // since the host replaces the settings as one.
            const result = await list.projectSettingsUpdate(
                projectId,
                {
                    ...(pending.current === undefined ? {} : { compute: pending.current }),
                    ...(chosen === undefined ? {} : { initialPrompt: chosen }),
                },
                mutationId,
            );
            if (disposed || submission !== projectPromptSubmission) return;
            const open = projectSettings;
            if (!open || open.projectId !== projectId) return;
            if (result.type === "failed") {
                projectSettings = { ...open, submitting: false, error: result.error.message };
                recompute();
                return;
            }
            // Saved, as the host's read-back describes it. The compute controls are
            // left as the reader has them: a message save says nothing about a
            // compute choice still being made.
            projectSettings = {
                projectId,
                status: "ready",
                generation: result.state.generation,
                ...(result.state.compute === undefined ? {} : { current: result.state.compute }),
                mode: open.mode,
                image: open.image,
                setupCommands: result.state.setupCommands,
                ...(result.state.initialPrompt === undefined
                    ? {}
                    : { initialPrompt: result.state.initialPrompt }),
                initialPromptDraft: result.state.initialPrompt ?? "",
                submitting: false,
            };
            projectPromptMutationId = undefined;
            projectPromptMutationChoice = undefined;
            recompute();
        },
        turnTraceToggle: (turnId) => chatStore?.turnTraceToggle(turnId),
        toolDetailsRead(messageId, toolCallId) {
            if (openId) client.toolDetailsRead?.(openId, messageId, toolCallId);
        },
        messageExpandedSet: (messageId, expanded) =>
            chatStore?.messageExpandedSet(messageId, expanded),
        turnTracesSeen: (viewer, turnIds) => chatStore?.turnTracesSeen(viewer, turnIds),
        conversationEntriesSeen(viewer, entryIds) {
            if (conversation.type !== "ready") return;
            const shown = conversation.value;
            if (
                revealSighting?.conversationId === shown.conversationId &&
                (entryIds.has(revealSighting.entryKey) || Date.now() > revealSighting.until)
            )
                revealSighting = undefined;
            if (
                viewer.live() &&
                shown.conversationId === openId &&
                revealSighting?.conversationId !== shown.conversationId
            ) {
                const conversationId = shown.conversationId as HappyAgentSessionId;
                // Reaching the newer messages a reveal left unread reads them.
                if (
                    shown.entries.some(
                        (entry) => entry.kind === "historyGap" && entryIds.has(entry.id),
                    )
                )
                    chatStore?.historyGapFill();
                const newest = committedNewestOf(shown.entries, entryIds);
                const through = readThrough.get(conversationId);
                if (through !== undefined) {
                    through.live = viewer.live;
                    // Back on screen after the beat lapsed: it starts again.
                    if (through.beat === undefined && through.seenSentAt !== undefined)
                        conversationReadBeat(conversationId);
                }
                if (
                    newest !== undefined &&
                    through?.seen !== newest &&
                    revealPending?.conversationId !== conversationId
                ) {
                    if (through === undefined)
                        readThrough.set(conversationId, {
                            seen: newest,
                            sentAt: 0,
                            live: viewer.live,
                        });
                    else through.seen = newest;
                    conversationReadSchedule(conversationId);
                }
            }
            activityRecord({
                kind: "conversationEntriesSeen",
                conversationId: conversation.value.conversationId,
                viewer,
                entryIds,
            });
        },
        async messageReveal(conversationId, messageId, options) {
            const nonce = ++revealNonce;
            revealPending = { conversationId, nonce };
            if (revealMissing !== undefined) {
                revealMissing = undefined;
                recompute();
            }
            // What was on screen before is not what the reader is taken to.
            clearTimeout(readThrough.get(conversationId)?.timer);
            clearTimeout(readThrough.get(conversationId)?.beat);
            readThrough.delete(conversationId);
            const wanted = () =>
                !disposed && revealPending?.nonce === nonce && openId === conversationId;
            const settle = (outcome: "shown" | "missing" | "superseded") => {
                const current = wanted();
                if (revealPending?.nonce === nonce) revealPending = undefined;
                if (outcome === "missing" && current && !options?.quiet) {
                    revealMissing = conversationId;
                    recompute();
                }
                return outcome;
            };
            try {
                // The reader is usually taken there in the same act; wait for the open.
                if (openId !== conversationId)
                    await new Promise<void>((resolve) => {
                        const timer = setTimeout(finish, 15_000);
                        const listener = (): void => {
                            if (openId === conversationId || revealPending?.nonce !== nonce)
                                finish();
                        };
                        const unsubscribe = snapshotStore.subscribe(listener);
                        function finish(): void {
                            clearTimeout(timer);
                            unsubscribe();
                            resolve();
                        }
                    });
                if (!wanted()) return settle("superseded");
                const store = chatStore ?? (await chatArrival?.catch(() => undefined));
                if (store === undefined || !wanted()) return settle("superseded");
                // The transcript is connected once the chat has read its history.
                await chatAwait(store, (chat) => (chat.ready ? true : undefined), wanted);
                if (!wanted()) return settle("superseded");
                // A server that cannot read around a message shows only one held.
                const held = client.messageWindowSupported()
                    ? await store.historyMessageReveal(messageId)
                    : "held";
                if (!wanted()) return settle("superseded");
                if (held === "missing") return settle("missing");
                // Folded into its turn's steps, the message has no row until the turn opens.
                const foldedIn = await chatAwait(
                    store,
                    (chat) =>
                        messageEntryKeyOf(chat.entries, messageId) !== undefined
                            ? { turnId: undefined }
                            : ((turnId) => (turnId === undefined ? undefined : { turnId }))(
                                  store.messageFinishedTurn(messageId),
                              ),
                    wanted,
                );
                if (!wanted()) return settle("superseded");
                if (foldedIn === undefined) return settle("missing");
                if (
                    foldedIn.turnId !== undefined &&
                    !store.get().expandedTurnIds.has(foldedIn.turnId)
                )
                    store.turnTraceToggle(foldedIn.turnId);
                const rowKey = await chatAwait(
                    store,
                    (chat) => messageEntryKeyOf(chat.entries, messageId),
                    wanted,
                );
                if (rowKey === undefined || !wanted())
                    return settle(wanted() ? "missing" : "superseded");
                // The row's top a little below the viewport's: the list keeps
                // the point 48px above the row a whole viewport above its
                // lower edge, which it clamps to the viewport's height.
                const position: HappyAgentScrollPosition = {
                    type: "row",
                    rowKey,
                    offset: -48,
                    viewportInset: 100_000,
                };
                scrollPositions = new Map(scrollPositions).set(conversationId, position);
                store.historyFollowingSet(false);
                revealShown = { conversationId, nonce, entryKey: rowKey };
                revealSighting = { conversationId, entryKey: rowKey, until: Date.now() + 5_000 };
                clearTimeout(revealGlowTimer);
                revealGlowTimer = setTimeout(() => {
                    revealGlowTimer = undefined;
                    if (revealShown?.nonce !== nonce) return;
                    revealShown = { conversationId, nonce };
                    recompute();
                }, 2_400);
                settle("shown");
                recompute();
                return "shown";
            } catch {
                return settle("missing");
            }
        },
        messageReactionSet(conversationId, messageId, emoji, on) {
            if (disposed || openId !== conversationId) return;
            chatStore?.messageReactionSet(messageId, emoji, on);
        },
        messagePins(conversationId) {
            if (disposed) return undefined;
            return client.messagePins({ kind: "agent", agentId: conversationId });
        },
        receipts(conversationId) {
            if (disposed) return undefined;
            return client.receipts({ kind: "agent", agentId: conversationId });
        },
        typing(conversationId) {
            if (disposed) return undefined;
            return client.typing({ kind: "agent", agentId: conversationId });
        },
        reactionFailureDismiss(conversationId) {
            if (disposed || openId !== conversationId) return;
            chatStore?.reactionFailureDismiss();
        },
        stickerFailureDismiss(conversationId) {
            if (disposed || openId !== conversationId) return;
            chatStore?.stickerFailureDismiss();
        },
        messageUnavailableDismiss() {
            if (disposed || revealMissing === undefined) return;
            revealMissing = undefined;
            recompute();
        },
        agentNoAccessShow() {
            if (disposed || openId === undefined || agentNoAccessIn === openId) return;
            agentNoAccessIn = openId;
            recompute();
        },
        agentNoAccessDismiss() {
            if (disposed || agentNoAccessIn === undefined) return;
            agentNoAccessIn = undefined;
            recompute();
        },
        conversationScrollUpdate(conversationId, position) {
            // Deliberately no `recompute()`. The transcript is the one thing
            // that already knows this position — it just reported it — and
            // feeding it back through the snapshot would re-anchor a list the
            // reader is in the middle of scrolling. It is read once, on mount.
            // The transcript reports the same place again on every streamed
            // frame; keeping the stored one leaves the conversation snapshot
            // equal, so the next chat notification republishes nothing.
            if (!scrollPositionEqual(scrollPositions.get(conversationId), position)) {
                // Moved to the end, so the place left most recently is the
                // last one storage forgets.
                const next = new Map(scrollPositions);
                next.delete(conversationId);
                scrollPositions = next.set(conversationId, position);
                try {
                    deps.scrollMemory?.write(happyAgentScrollMemoryDocument(scrollPositions));
                } catch {
                    // A storage-denied window keeps the place for as long as
                    // it stays open.
                }
            }
            if (conversationId === openId) chatStore?.historyFollowingSet(position.type !== "row");
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            overviewsStop?.();
            contextPollStop();
            clearTimeout(revealGlowTimer);
            for (const through of readThrough.values()) {
                clearTimeout(through.timer);
                clearTimeout(through.beat);
            }
            readThrough.clear();
            stop();
            botCreateRelease(true);
            for (const parked of [...createDraftsParked.values(), ...createDraftsSent])
                createDraftHeldRelease(parked);
            createDraftsParked.clear();
            createDraftsSent.clear();
            const released = new Set<string>();
            for (const attachments of [
                ...groupAttachments.values(),
                ...conversationAttachments.values(),
            ])
                for (const attachment of attachments) {
                    if (released.has(attachment.id)) continue;
                    released.add(attachment.id);
                    attachmentRelease(attachment);
                }
            groupAttachments.clear();
            conversationAttachments.clear();
            compressions?.dispose();
            conversationDraftTexts.clear();
            voiceComposers.clear();
            // Disposing the panel stops every terminal it opened: this connection is
            // going away, and a shell nobody can reach again is an orphan.
            unsubscribePanel();
            unsubscribeRecentTabs();
            taskBrowseRelease?.();
            panel[Symbol.dispose]();
            // Every page closes with the connection: the window's guests are
            // told so through the live list before its listeners go.
            tabsOnScreen = new Set();
            retainedClear();
            browsersLivePublish();
            browsersLiveListeners.clear();
            unsubscribeSnapshot();
            listeners.clear();
        },
    };
}

/**
 * Whether a freshly projected conversation is indistinguishable from the current
 * one, so the existing object — and every React subtree bound to it — is kept.
 */
/* Stable empties, so an acquiring snapshot recomputed twice stays equal to
   itself and the surface is not notified for nothing. */
const NO_ENTRIES: readonly ConversationEntry[] = [];
const NO_ERROR_ASSISTANCE: readonly ConversationErrorAssistanceEntry[] = [];
const NO_QUEUED: readonly HappyAgentQueuedMessage[] = [];
const NO_SUBMISSIONS: HappyAgentChatSnapshot["requestSubmissions"] = [];
const NO_SELECTIONS: HappyAgentChatSnapshot["requestSelections"] = new Map();
const NO_TASKS: readonly HappyAgentTodo[] = [];
const NO_SUBAGENTS: readonly SubagentSummary[] = [];
const NO_PROCESSES: readonly HappyAgentBackgroundProcess[] = [];
const NO_PROCESS_IDS: ReadonlySet<number> = new Set();
const NO_TURNS: ReadonlySet<string> = new Set();
const NO_ARRIVALS: HappyAgentChatSnapshot["arrivals"] = new Map();

/**
 * The conversation as it reads between being addressed and its chat handle
 * arriving: a live composer, the header the list already knows, and a session
 * that states it is loading. It exists so addressing a conversation never
 * unmounts the input — the reader can type into the new conversation before its
 * transcript has been read.
 */
function conversationAcquiring(
    conversationId: HappyAgentSessionId,
    composer: ComposerSource,
    summary: ConversationSummary | undefined,
): HappyAgentConversationSnapshot {
    return {
        conversationId,
        ready: false,
        session: { type: "loading" },
        ...(summary?.title ? { title: summary.title } : {}),
        ...(summary?.subtitle ? { subtitle: summary.subtitle } : {}),
        entries: NO_ENTRIES,
        arrivals: NO_ARRIVALS,
        fileEdits: [],
        errorAssistance: NO_ERROR_ASSISTANCE,
        composer,
        running: false,
        subagentsRunning: false,
        workingPhase: "working",
        transcriptComplete: true,
        loadingMore: false,
        queuedMessages: NO_QUEUED,
        requestSubmissions: NO_SUBMISSIONS,
        requestSelections: NO_SELECTIONS,
        tasks: NO_TASKS,
        subagents: NO_SUBAGENTS,
        backgroundProcesses: NO_PROCESSES,
        detachedBackgroundProcessIds: NO_PROCESS_IDS,
        showReasoning: false,
        expandedTurnIds: NO_TURNS,
        expandedMessageIds: NO_TURNS,
        usageLoading: false,
        activityPanelOpen: false,
        modelLocked: false,
        failureSwitchSupported: false,
    };
}

/** A cached stand-in must already have the shape of a new visit, even if acquisition is slow. */
function conversationTracesFold(
    snapshot: HappyAgentConversationSnapshot,
): HappyAgentConversationSnapshot {
    const anchors = new Set(
        snapshot.entries.flatMap((entry) =>
            entry.traceFoldAnchorId === undefined ? [] : [entry.traceFoldAnchorId],
        ),
    );
    if (anchors.size === 0 || ![...snapshot.expandedTurnIds].some((id) => anchors.has(id)))
        return snapshot;
    const traces = new Map<string, AgentTurnTraceSummary>();
    // What each turn took moves with its control to the row that survives the fold.
    const ends = new Map<string, ConversationTurnEnd>();
    for (const entry of snapshot.entries) {
        const trace = entryTrace(entry);
        if (!trace) continue;
        traces.set(trace.turnId, trace);
        if (entry.turnEnd) ends.set(trace.turnId, entry.turnEnd);
    }
    const entries = snapshot.entries
        .filter(
            (entry) =>
                entry.traceFoldTargetId === undefined || !anchors.has(entry.traceFoldTargetId),
        )
        .map((entry): ConversationEntry => {
            const source =
                entry.traceFoldAnchorId === undefined
                    ? undefined
                    : traces.get(entry.traceFoldAnchorId);
            if (source) {
                const turnEnd = ends.get(source.turnId);
                return {
                    ...entryTraceWith(entry, {
                        ...source,
                        quiet: undefined,
                        foldsAway: undefined,
                    }),
                    ...(turnEnd === undefined ? {} : { opensGroup: true as const, turnEnd }),
                };
            }
            const trace = entryTrace(entry);
            if (trace && anchors.has(trace.turnId)) return entryTraceWith(entry, undefined);
            return entry;
        });
    return {
        ...snapshot,
        entries,
        expandedTurnIds: new Set([...snapshot.expandedTurnIds].filter((id) => !anchors.has(id))),
    };
}

function scrollPositionEqual(
    left: HappyAgentScrollPosition | undefined,
    right: HappyAgentScrollPosition,
): boolean {
    if (left?.type !== right.type) return false;
    if (left.type === "bottom" || right.type === "bottom") return true;
    return (
        left.rowKey === right.rowKey &&
        left.fallbackRowKey === right.fallbackRowKey &&
        left.offset === right.offset &&
        left.viewportInset === right.viewportInset &&
        left.leadingInset === right.leadingInset &&
        left.viewportHeight === right.viewportHeight
    );
}

function conversationEqual(
    left: HappyAgentConversationSnapshot,
    right: HappyAgentConversationSnapshot,
): boolean {
    const keys = Object.keys(left) as (keyof HappyAgentConversationSnapshot)[];
    if (keys.length !== Object.keys(right).length) return false;
    return keys.every((key) => left[key] === right[key]);
}

/**
 * The people already in a chat, as far as the window can tell: the owner of
 * the task it belongs to, and everyone whose message is in the loaded part of
 * its transcript.
 */
function conversationPeople(
    list: HappyAgentSessionListSnapshot,
    conversationId: HappyAgentSessionId,
    entries: readonly ConversationEntry[],
): ReadonlySet<string> {
    const people = new Set<string>();
    const owner = list.tasks.find((task) => task.conversation.id === conversationId)?.owner;
    if (owner?.userId !== undefined) people.add(owner.userId);
    for (const entry of entries) {
        const userId = entry.kind === "message" ? entry.message.sender?.userId : undefined;
        if (userId !== undefined) people.add(userId);
    }
    return people;
}
