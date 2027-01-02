import type { HappyCloudAttachmentFile } from "../happyAgent/happyAgentAttachmentPlacement.js";
import type {
    CloudIdentity,
    CloudJournal,
    CloudNetworkEvent,
    CloudDelivery,
} from "./cloudOutbox.js";
import type {
    HappyMessagingEmbed,
    HappyMessagingForwardedFrom,
    HappyMessagingForwarding,
    HappyMessagingQuoted,
    HappyMessagingReplying,
} from "../messaging/messagingTypes.js";
import type { HappyAgentCloudAccountNotice } from "../happyAgent/happyAgentCloudChatAccount.js";
import type {
    HappyAgentGenUiActionResult,
    HappyAgentGenUiConversationActions,
} from "../happyAgent/happyAgentGenUiActionResult.js";
import type { HappyAgentGenUiFormAnswerMessage } from "../happyAgent/happyAgentGenUiForm.js";
import type {
    Agent,
    AgentRetrying,
    Bot,
    CommandStatus,
    ConfigurationBlock,
    DaemonConfig,
    DaemonDrain,
    HappyAgentClient,
    HappyAgentEvent,
    MessageBlock,
    MessageError,
    MessageFailure,
    MessageMode,
    MutationId,
    Project,
    SlashCommand,
    Task,
    TaskAbout,
} from "happy-desktop-client";
import type {
    ConversationGenUiCard,
    ConversationGenUiWidget,
    ConversationSticker,
    ConversationGenUiDocument,
    ConversationGenUiForm,
    ConversationGenUiImage,
    ConversationMediaLayout,
} from "../conversation/conversationEntry.js";
import type { HappyAgentSticker } from "../stickers/stickerTypes.js";
import type { HappyAgentDebugLogInput } from "../happyAgent/happyAgentDebugLogStore.js";
import type { HappyAgentFormRef } from "../happyAgent/happyAgentFormRequest.js";
import type {
    HappyAgentAnsweredUserInput,
    HappyAgentAvatarImage,
    HappyAgentChiefOfStaff,
    HappyAgentEntityIcon,
    HappyAgentEntityIconSet,
    HappyAgentPermissionMode,
    HappyAgentSubtaskActivity,
} from "../happyAgent/happyAgentTypes.js";
import type { HappyAgentServiceTier } from "../happyAgentServiceTier.js";
import type {
    HappyAgentCompute,
    HappyAgentAgentScope,
    HappyAgentRepositoryBinding,
} from "../happyAgent/happyAgentTypes.js";
import type { HappyAgentSync } from "./happyAgentSync.js";
import type { HappyAgentArtifactHistoryReads } from "../artifacts/artifactHistoryRead.js";
import type { LinkPreviewReadsWriter } from "../linkPreviews/linkPreviewsStore.js";
import type { UserEnvironmentReport } from "./userEnvironment.js";
import type { UserProfile } from "./userProfiles.js";
import type { HappyAgentSpaceResult } from "../spaces/spaceResult.js";
import type { HappyAgentLink } from "../links/linkRead.js";
import type {
    HappyAgentCheckoutFailure,
    HappyAgentCheckoutResult,
} from "../happyAgent/happyAgentCheckoutsStore.js";

export type { MutationId };

export type ConnectionState = "connecting" | "live" | "reconnecting" | "closed";

export type ToolPresentation =
    | { readonly kind: "space"; readonly space: HappyAgentSpaceResult }
    | ({ readonly kind: "checkout" } & HappyAgentCheckoutResult)
    | {
          kind: "agent_spawn";
          model?: { modelId: string; providerId: string; name: string };
          agentId?: string;
      }
    | {
          kind: "compaction";
          trigger: "manual" | "automatic";
          tokensBefore?: number;
          tokensAfter?: number;
          failureReason?: string;
      }
    | {
          kind: "command";
          command: string;
          output?: string;
          terminalId?: number;
      }
    | {
          kind: "exploration";
          steps: readonly (
              | { kind: "list"; target: string }
              | { kind: "read"; name: string }
              | { kind: "search"; command: string; query?: string; path?: string }
          )[];
      }
    | {
          kind: "file_edit";
          files: readonly {
              path: string;
              kind: "add" | "delete" | "update";
              language?: string;
              added: number;
              deleted: number;
              omittedLines?: number;
              hunks: readonly {
                  oldStart: number;
                  newStart: number;
                  lines: readonly { kind: "context" | "add" | "delete"; text: string }[];
              }[];
          }[];
          omittedFiles?: number;
      }
    | {
          kind: "terminal_input";
          terminalId: number;
          command: string;
          input: string;
      }
    | {
          kind: "search";
          target: "web" | "x";
          query: string;
          sources?: readonly { url: string; title: string }[];
      }
    | {
          kind: "media";
          items: readonly {
              kind: "image" | "video" | "document" | "file";
              name: string;
              mimeType: string;
              size: number;
              width?: number;
              height?: number;
              /** Pixels per point; absent is 1×. */
              scale?: number;
              thumbhash?: string;
              /** The item's bytes on this connection's authenticated origin. */
              url: string;
              /** Its bytes' digest, where the server says it. */
              id?: string;
              /** Set when the agent sent the picture as a sticker. */
              sticker?: ConversationSticker;
          }[];
          layout?: ConversationMediaLayout;
          /** The agent only looked at them; they are no part of what it said. */
          read?: true;
      }
    | {
          kind: "artifact";
          artifactId: string;
          version: number;
          /** The daemon's artifact type, which grows with the product. */
          artifactType: string;
          title: string;
          /** Absent from older daemons, and any value this build does not know, is a version. */
          shows: "latest" | "version";
      }
    | {
          kind: "gen_ui";
          document: ConversationGenUiDocument;
          images?: readonly ConversationGenUiImage[];
          card?: ConversationGenUiCard;
          /** Set when the card is a form: its call and the state the server keeps on it. */
          form?: ConversationGenUiForm;
          /** Set when the call raised a GenUI Form: the transcript draws one line, the tray the form. */
          formRef?: HappyAgentFormRef;
          /** Set when the card is a presented widget: the snapshot stands for the live one. */
          widget?: ConversationGenUiWidget;
      }
    | { kind: "link"; link: HappyAgentLink; title: string; computerName?: string }
    | {
          kind: "page";
          url: string;
          title: string;
          display: "inline_compact" | "inline_expanded" | "side" | null;
      }
    | {
          /** What an answered question asked, and the values the person gave. */
          kind: "user_input";
          /** Shared Markdown background the question gave; absent when it gave none. */
          context?: string;
          questions: readonly {
              id: string;
              header: string;
              question: string;
              multiSelect: boolean;
              options: readonly { label: string; description: string }[];
          }[];
          answers: Readonly<Record<string, readonly string[]>>;
      };

interface BaseChatElement {
    id: string;
    groupId: string;
    runId: string;
    createdAt: number;
}

/** A Happy Cloud `file` block: the server fills in the type and size once it has the bytes. */
export interface UserMessageFile {
    readonly attachment: string;
    readonly name: string;
    readonly mimeType?: string;
    readonly size?: number;
    /** A file the server decoded as a picture, with what drawing it needs. */
    readonly image?: {
        readonly url: string;
        readonly width: number;
        readonly height: number;
        readonly thumbhash: string;
    };
    /** Set when the picture is a sticker, the message's only content. */
    readonly sticker?: ConversationSticker;
}

/** Inline bytes or a picture served by the message's authenticated connection. */
export type UserMessageImage =
    | { readonly data: string; readonly mediaType: string }
    | {
          readonly url: string;
          readonly mediaType: Extract<MessageBlock, { type: "image"; blob: string }>["mimeType"];
      };

export interface UserMessageElement extends BaseChatElement {
    kind: "user_message";
    messageId: string;
    /**
     * The message its sender forwarded with it. `text`, `attachments`
     * and `files` are then only what the sender added, often nothing.
     */
    forwarded?: {
        readonly from: HappyMessagingForwardedFrom;
        readonly text: string;
        readonly attachments: readonly UserMessageImage[];
        readonly files: readonly UserMessageFile[];
        /** What it shows besides: cards, artifacts, and Spaces. */
        readonly embeds: readonly HappyMessagingEmbed[];
    };
    /** The message it answers, whole, whether or not that is loaded here. */
    replied?: { readonly messageId: string; readonly quoted: HappyMessagingQuoted };
    /** Whether the daemon has acknowledged this exact message ID. */
    authority: "local" | "server";
    /** Rendering identity: null is the local viewer; userId retains the real account ID. */
    identity: string | null;
    userId?: string;
    profile?: UserProfile;
    delivery: "pending_steering" | "sent";
    text: string;
    attachments?: readonly UserMessageImage[];
    /** Files uploaded to Happy Cloud and named by this message, by attachment ID. */
    files?: readonly UserMessageFile[];
    source?: "notification";
    /** The Gen UI action this message tells the agent about, when the server delivered one. */
    genUiAction?: HappyAgentGenUiActionResult;
    /** The background form this message answers, when the server delivered one. */
    genUiForm?: HappyAgentGenUiFormAnswerMessage;
    /**
     * The agent that put this message in the user slot, when one did, and where
     * it stands relative to the agent whose transcript this is. Happy Agent
     * stamps the sender on every message it generates on an agent's behalf, so
     * the relation is settled here — once, against this session's own identity —
     * rather than left to every surface to work out.
     */
    senderAgent?: {
        readonly agentId: string;
        /** This agent driving itself, or any other agent, the one managing it included. */
        readonly relation: "self" | "other";
        /**
         * The message in far fewer words, by the agent that sent it: up to 4 lines,
         * shown with the sender line by line. Present when it gave one.
         */
        readonly textShort?: string;
    };
}

/**
 * A message another agent addressed to this one.
 *
 * Happy Agent delivers it in the agent role, because the words come from an
 * agent rather than from a person — but it is inbound work for this agent, not
 * this agent's own output, and rendering it as such attributed a collaborator's
 * report to the agent that received it. It is separated here, once, on the
 * sender Happy Agent stamps on the message.
 */
export interface InboundAgentMessageElement extends BaseChatElement {
    kind: "inbound_agent_message";
    messageId: string;
    /** The agent that sent it, as Happy Agent identified it. */
    agentId: string;
    /** The message in far fewer words by its sender, up to 4 lines, when it gave one. */
    textShort?: string;
    /** The message as it arrived, addressing envelope included. */
    text: string;
}

export interface SystemNoticeElement extends BaseChatElement {
    kind: "system_notice";
    text: string;
    structured?:
        | { readonly kind: "owner_request" }
        /** A member left the task, or joined or rejoined it; the text names them. */
        | { readonly kind: "member_left"; readonly userId: string }
        | { readonly kind: "member_joined"; readonly userId: string }
        /** The chat moved to another Happy Cloud account, or could not move to the one asked for. */
        | { readonly kind: "cloud_account"; readonly notice: HappyAgentCloudAccountNotice }
        | {
              kind: "compute_preparation";
              state:
                  | "unprovisioned"
                  | "provisioning"
                  | "ready"
                  | "unavailable"
                  | "failed"
                  | "stopped";
              phase: string;
              provider: string;
              computeInstanceId: string;
              message: string;
              percent?: number;
              elapsedMs?: number;
          };
}

/** Messages left unread between a window read around an older message and the newer history. */
export interface HistoryGapElement extends BaseChatElement {
    kind: "history_gap";
}

export interface InferenceElement extends BaseChatElement {
    kind: "inference";
    state: "waiting";
}

/**
 * Closes a run that is no turn: one stored outside any turn, or one the agent
 * skipped. It draws nothing, and no later run continues it.
 */
export interface RunStandaloneElement extends BaseChatElement {
    kind: "run_standalone";
}

export interface AgentTextElement extends BaseChatElement {
    kind: "agent_text";
    /** The durable message this text block belongs to. */
    messageId: string;
    text: string;
    complete: boolean;
    /** Static words seeded by onboarding, not output from the live model. */
    readonly greetingStarter?: true;
}

export interface AgentAttachmentsElement extends BaseChatElement {
    kind: "agent_attachments";
    messageId: string;
    attachments: readonly AgentAttachment[];
}

export type AgentAttachment =
    | {
          bytes: number;
          downloadUrl?: string;
          height: number;
          id: string;
          kind: "image";
          mediaType: string;
          name: string;
          source: string;
          thumbhash: string;
          width: number;
      }
    | {
          bytes: number;
          downloadUrl?: string;
          duration: number;
          height: number;
          id: string;
          kind: "video";
          mediaType?: string;
          name: string;
          preview: {
              downloadUrl?: string;
              height: number;
              mediaType: "image/png";
              path: string;
              thumbhash: string;
              width: number;
          };
          source: string;
          width: number;
      }
    | {
          bytes: number;
          downloadUrl?: string;
          duration: number;
          id: string;
          kind: "audio";
          mediaType?: string;
          name: string;
          source: string;
      }
    | {
          bytes: number;
          downloadUrl?: string;
          id: string;
          kind: "file";
          mediaType?: string;
          name: string;
          source: string;
      }
    | {
          description?: string;
          id: string;
          image?: string;
          kind: "url";
          siteName?: string;
          source: string;
          title: string;
      }
    | {
          applet: string;
          description: string;
          id: string;
          image: string;
          kind: "applet";
          name: string;
          path?: string;
          query?: Record<string, string>;
          thumbhash: string;
      };

export interface ThinkingElement extends BaseChatElement {
    kind: "thinking";
    text: string;
    complete: boolean;
}

/**
 * A plugin tool call as the server labels it: the plugin's name ("GitHub"),
 * the tool's title from its store page ("List workflow runs") when it has
 * one, and the call's own few words when the agent gave them.
 */
export interface HappyAgentToolPlugin {
    readonly name: string;
    readonly title?: string;
    readonly description?: string;
}

export type ToolCallStatus = "pending" | "running" | "succeeded" | "failed" | "interrupted";

export interface ToolCallElement extends BaseChatElement {
    kind: "tool_call";
    /** The durable message the call is part of; absent for one no message holds yet. */
    messageId?: string;
    toolCallId: string;
    /** Detached terminal identified by a compact tool label. */
    terminalId?: number;
    details?: {
        readonly messageId: string;
        readonly error?: string;
        readonly preview?: ToolCallElement;
    };
    name: string;
    arguments: unknown;
    argumentsComplete: boolean;
    status: ToolCallStatus;
    /** Live while running, or the saved result of the call that observed exit. */
    commandStatus?: CommandStatus;
    progress?: string;
    result?: string;
    /** The result as the tool returned it, before `result` turned it into text. */
    resultValue?: unknown;
    presentation?: ToolPresentation;
    /** Set on a plugin tool's call: whose tool it is and what the call does. */
    plugin?: HappyAgentToolPlugin;
    /** Repository checkouts that failed in this call, or that it reported to the model. */
    checkoutFailures?: readonly HappyAgentCheckoutFailure[];
    /**
     * The call crossed the automatic permission-review boundary and its
     * execution was granted temporary Full access. Absent on a call that was
     * never reviewed and on a reviewed call that stayed inside the sandbox.
     */
    elevated?: boolean;
    permissionReview?:
        | {
              action: string;
              status: "reviewing";
          }
        | {
              action: string;
              status: "completed";
              reason: string;
              decision: "allow" | "ask" | "deny";
              risk: "low" | "medium" | "high" | "critical";
              userAuthorization: "unknown" | "low" | "medium" | "high";
          };
}

export interface CompactionElement extends BaseChatElement {
    kind: "compaction";
    compactionId: string;
    status: "running" | "completed" | "cancelled" | "failed";
    estimatedTokensBefore: number;
    estimatedTokensAfter?: number;
}

export interface FailureElement extends BaseChatElement {
    kind: "failure";
    /** Durable service message identity; absent on a local-only failure. */
    messageId?: string;
    outcome: "retried" | "continued" | "failed";
    attempt?: number;
    reason: string;
    error?: MessageError;
    /** Protocol 30 typed reason; absent from an older daemon. */
    failure?: MessageFailure;
}

export interface ConfigurationElement extends BaseChatElement {
    kind: "configuration";
    configuration: ConfigurationBlock;
}

export type GroupEndReason = "completed" | "steering" | "compaction" | "abort" | "error";

export interface GroupEndElement extends BaseChatElement {
    kind: "group_end";
    turnKind?: "compaction";
    outcome: "success" | "error" | "stopped";
    reason: GroupEndReason;
    errorMessage?: string;
    startedAt: number;
    endedAt: number;
    elapsedMs: number;
    turnStartedAt: number;
    turnElapsedMs: number;
    /** Tokens consumed by this run across every provider/model segment, when reported. */
    usedTokens?: number;
    /** Conversation context measured when this run settled, when reported. */
    finalContextTokens?: number;
    /**
     * Whether any model ran in this run: its usage names at least one
     * provider/model segment. A note the Happy Agent wrote itself ran none.
     */
    modelTurn: boolean;
}

/**
 * A message the server sent that the protocol does not describe, in the place
 * it would have taken. It names the message and what was wrong, never its content.
 */
export interface InvalidMessageElement extends BaseChatElement {
    kind: "invalid_message";
    messageId: string;
    /** The first few schema failures, each a JSON pointer and what was expected there. */
    errors: readonly string[];
}

export type ChatElement =
    | UserMessageElement
    | InboundAgentMessageElement
    | SystemNoticeElement
    | InferenceElement
    | RunStandaloneElement
    | HistoryGapElement
    | AgentTextElement
    | AgentAttachmentsElement
    | ThinkingElement
    | ToolCallElement
    | CompactionElement
    | FailureElement
    | ConfigurationElement
    | InvalidMessageElement
    | GroupEndElement;

export interface UserInputRequest {
    requestId: string;
    /** The call that asked it; see `HappyAgentUserInputRequest.toolCallId`. */
    toolCallId: string;
    /** Shared Markdown background for the questions; absent when the agent gave none. */
    context?: string;
    questions: readonly {
        id: string;
        header: string;
        question: string;
        multiSelect: boolean;
        required?: boolean;
        options: readonly { label: string; description: string }[];
    }[];
}

export interface SessionUsage {
    currentProviderId: string;
    groups: readonly {
        modelId: string;
        providerId: string;
        usage: {
            input: number;
            output: number;
            cacheRead: number;
            cacheWrite: number;
            totalTokens: number;
            reasoning?: number;
            cost: { total: number };
        };
    }[];
    totalTokens: number;
    totalCost: number;
    context?: {
        modelId?: string;
        providerId: string;
        totalTokens: number;
        contextWindow: number | null;
        approximate: boolean;
    };
    quotas: readonly {
        providerId: string;
        quota: {
            windows: {
                fiveHour?: { status: "available"; usedPercent: number; resetsAt: number };
                weekly?: { status: "available"; usedPercent: number; resetsAt: number };
            };
        };
    }[];
}

/** One emoji on a message as a session shows it, people among its reactors named where known. */
export interface SessionReaction {
    readonly emoji: string;
    readonly count: number;
    /** Whether the reader is among those who reacted with it. */
    readonly mine: boolean;
    /** The first 20 who reacted. */
    readonly reactors: readonly {
        readonly kind: "user" | "agent";
        readonly id: string;
        readonly name?: string;
        /** The reader themselves. */
        readonly self?: true;
    }[];
}

export interface SessionState {
    readonly delivery?: CloudDelivery;
    /** The reactions on the messages held, by message ID; only messages that have some. */
    readonly reactions?: ReadonlyMap<string, readonly SessionReaction[]>;
    /** The last reaction of the reader's the server refused or could not be reached for; gone once they react again. */
    readonly reactionFailure?: { readonly key: number; readonly message: string };
    /** True until the first durable history snapshot arrives, even if selection is already known. */
    historyLoading?: boolean;
    /**
     * How many reads of this session's history have landed: its first, and each
     * one that caught it up after a gap. Messages a read brings are history to a
     * reader, unlike those the live stream delivers.
     */
    snapshotReads?: number;
    /** Whether this session's own mode or draft is available, rather than a catalog fallback. */
    selectionKnown?: boolean;
    activity: {
        kind:
            | "idle"
            | "queued"
            | "thinking"
            | "generating_message"
            | "generating_tool_call"
            | "executing_tool_call";
        label: string;
        since: number;
        wait?: { startedAt: number; dueAt: number };
        /** An automatic recovery the provider or a context reset is running. */
        retrying?: AgentRetrying;
    };
    activeGroup?: { groupId: string; runId: string; startedAt: number };
    activeTurn?: { runId: string; startedAt: number; kind?: "compaction" };
    status: "idle" | "running" | "completed" | "failed" | "suspended";
    archived: boolean;
    sessionId: string;
    ownerInstanceId: string;
    scope:
        | { kind: "project"; projectId: string }
        | { kind: "workspace"; projectId: string; workspaceId: string }
        | { kind: "bot"; botId: string; workspaceId: string }
        | { kind: "unsorted" };
    projectId?: string;
    workspaceId?: string;
    orderKey?: string;
    cwd: string;
    draft?: string;
    draftUpdatedAt?: number;
    modelId: string;
    providerId: string;
    title?: string;
    recap?: string;
    titleStatus: "error" | "generating" | "idle" | "ready";
    /** Where its tools run, on a Happy Cloud server; absent on a Happy Agent. */
    compute?: HappyAgentCompute;
    /** The repository its agent attached, on a Happy Cloud server. */
    repository?: HappyAgentRepositoryBinding;
    effort?: string;
    serviceTier?: HappyAgentServiceTier;
    permissionMode: string;
    modelLocked: boolean;
    modelCatalog: {
        defaultModelId: string;
        defaultProviderId: string;
        models: readonly unknown[];
        providers: readonly unknown[];
    };
    models: readonly unknown[];
    pendingUserInputs: readonly UserInputRequest[];
    /**
     * Questions the daemon reported answered while this connection followed the
     * session, oldest first. The agent API keeps no answered history, so one
     * answered before this connection saw it is not here.
     */
    answeredUserInputs: readonly HappyAgentAnsweredUserInput[];
    pendingSteeringMessages: readonly {
        message: { id: string; blocks: readonly MessageBlock[] };
    }[];
    /** Complete ordered command catalog for this focused agent. */
    slashCommands: readonly SlashCommand[];
    tasks: readonly {
        id: string;
        subject: string;
        description: string;
        status: "pending" | "in_progress" | "completed";
        activeForm?: string;
        owner?: string;
        blockedBy: readonly string[];
        blocks: readonly string[];
    }[];
    goal?: {
        objective: string;
        status: "active" | "blocked" | "complete" | "paused";
        createdAt: number;
        updatedAt: number;
    };
    subagents: readonly {
        id: string;
        parentSessionId: string;
        parentToolCallId?: string;
        description: string;
        taskName?: string;
        modelId: string;
        status:
            | "idle"
            | "queued"
            | "running"
            | "completed"
            | "aborted"
            | "suspended"
            | "error"
            | "archived";
        depth: number;
        createdAt: number;
        updatedAt: number;
        activeSince?: number;
        elapsedMs?: number;
        latestText?: string;
        totalTokens?: number;
    }[];
    /**
     * Whether an agent this session delegated to is still working anywhere
     * below it, whatever the session's own turn is doing. Stopping that work
     * is `stopSubagents`.
     */
    subagentsRunning: boolean;
    /** Running and exited processes, newest first; an exited one is kept as a record. */
    backgroundProcesses: readonly {
        sessionId: number;
        command: string;
        commandState?: "omitted" | "loading" | "failed";
        cwd: string;
        status: "running" | "exited";
        /** Absent while running, and after a kill that produced no code. */
        exitCode?: number;
        startedAt?: number;
        endedAt?: number;
    }[];
    usage?: SessionUsage;
    connection: ConnectionState;
    transcriptComplete: boolean;
    loadMoreToken?: string;
    loadingMore: boolean;
    loadMoreError?: string;
    lastEventId?: string;
}

export type ChatDelta =
    | { type: "elements_changed"; elements: readonly ChatElement[] }
    | { type: "session_changed"; session: SessionState }
    | { type: "connection_changed"; connection: ConnectionState }
    | MutationRejectedDelta;

export interface GitChangeSnapshot {
    comparison: "ready" | "stale" | "unavailable";
    changedFiles: number;
    insertions: number;
    deletions: number;
    files: readonly {
        path: string;
        previousPath?: string;
        status: string;
        staged: boolean;
        unstaged: boolean;
        binary: boolean;
        insertions?: number;
        deletions?: number;
    }[];
    generation: string;
    version: number;
    /** Source-owned working-tree identity, when it is stronger than generation/version. */
    revision?: string;
    /** Comparison revision already held by the live Git watcher. */
    baseRevision?: string;
}

export interface GroupSession {
    /**
     * How many agents this session started are running right now, as the host
     * counts them on the session itself. A session whose own turn has ended
     * while its delegated agents keep working is still doing work, and this is
     * what says so without reading another resource.
     */
    activeSubagents: number;
    /** Direct interactive child work; hidden subagents remain covered by the total count. */
    subtaskActivity?: HappyAgentSubtaskActivity;
    archived: boolean;
    /** When the host archived it, for recovery-history order. */
    archivedAt?: number;
    createdAt: number;
    cwd: string;
    effort?: string;
    id: string;
    /** The agent's last important activity, its latest person message or status update. */
    lastActivityAt?: number;
    lastMessageAt?: number;
    modelId: string;
    ownerInstanceId: string;
    orderKey?: string;
    /** The session that spawned this one, for a subagent. Absent for a top-level session. */
    parentSessionId?: string;
    /** Whether the agent's run is stopped on a question only the person can answer. */
    pendingQuestion: boolean;
    permissionMode: string;
    scope:
        | { kind: "project"; projectId: string }
        | { kind: "workspace"; projectId: string; workspaceId: string }
        | { kind: "bot"; botId: string; workspaceId: string };
    providerId: string;
    recap?: string;
    serviceTier?: HappyAgentServiceTier;
    status: SessionState["status"];
    title?: string;
    /** The line the agent last wrote about where its work stands; absent while it has none. */
    statusLine?: { text: string; updatedAt: number };
    /** The start of an unsent composer draft, on one line; absent while there is none. */
    draftPreview?: string;
    trackUnread: boolean;
    /**
     * What the reader has not looked at. `count` is how many messages, as the
     * daemon derives it and stops at 100; absent on a daemon too old to count.
     * `mentioned` when a teammate's message named the reader, with the
     * conversation of the oldest mention left unread in `mentionAgentId`.
     */
    unread?: {
        reason: "attention_needed" | "turn_finished";
        since: number;
        count?: number;
        mentioned?: true;
        mentionAgentId?: string;
    };
    wait?: { startedAt: number; dueAt: number };
    updatedAt: number;
}

export interface WorkspaceGroup {
    id: string;
    name: string;
    /** The agent that created this workspace, or null for a person's. */
    creatorAgentId: string | null;
    orderKey: string;
    path: string;
    presence: "present" | "missing";
    projectId: string;
    status: "initializing" | "ready" | "failed";
    error?: string;
    git?: GitChangeSnapshot;
    sessions: readonly GroupSession[];
    usage: { totalTokens: number };
    unread: { count: number; attentionCount: number; reason?: string; since?: number };
}

export interface ProjectGroup {
    id: string;
    kind: "regular" | "home";
    name: string;
    branch?: string;
    orderKey: string;
    path: string;
    presence: "present" | "missing";
    initializationError?: string;
    initializationStatus: "initializing" | "ready" | "failed";
    remoteSource?: { kind: "github"; repository: string } | { kind: "git"; url: string };
    avatar?: { height: number; url: string; width: number };
    git?: GitChangeSnapshot;
    usage: { totalTokens: number };
    unread: { count: number; attentionCount: number; reason?: string; since?: number };
    workspaces: readonly WorkspaceGroup[];
    sessions: readonly GroupSession[];
}

/**
 * A bot: a persistent assistant with one dedicated workspace and exactly one
 * agent that never ends.
 *
 * It is a sibling of `ProjectGroup` rather than a kind of one. A project is a
 * place work is started in — it holds many workspaces, gains and loses
 * conversations, and is configured. A bot holds none of that: the daemon
 * creates its workspace and its one agent together, and neither can be added
 * to or taken away. So the group states the one session outright instead of
 * carrying a list that could only ever have one entry.
 */
export interface BotGroup {
    id: string;
    /** The bot's dedicated workspace, which is what its conversation addresses. */
    workspaceId: string;
    name: string;
    /** The generated short title, when the daemon has one. */
    shortName?: string;
    /** Immutable local snake_case name, also the bot's folder name. */
    username: string;
    /** Daemon-provided built-in bot identity; null or absent for ordinary bots. */
    systemKey?: string | null;
    /** Happy Cloud's placement and editing facts; absent on a Happy Agent daemon. */
    kind?: "personal" | "shared";
    editable?: boolean;
    canRename?: boolean;
    /** Whether the caller may change its picture; absent while the host has not said. */
    canEdit?: boolean;
    instructions?: string;
    revision?: number;
    /** When the server's policies took the reader's conversation with it; absent while usable. */
    disabledAt?: number;
    orderKey: string;
    path: string;
    /** Present when the bot has a picture; the bytes are fetched separately. */
    avatar?: { url: string; thumbhash: string };
    /** The bot's one permanent conversation. */
    session: GroupSession;
    /** Active, user-interactive child tasks in the daemon's explicit tree order. */
    subtasks: readonly BotSubtaskGroup[];
    unread: { count: number; attentionCount: number; reason?: string; since?: number };
}

export interface BotSubtaskGroup {
    workspaceId: string;
    path: string;
    /** The repository checkout a Happy Cloud agent is scoped to; absent for one free to work in any. */
    scope?: HappyAgentAgentScope;
    /** Present on a project member's main agent, which is in the tree and no subtask. */
    member?: true;
    /** The person it acts for; absent where the server does not say or it acts for nobody. */
    actsForUserId?: string;
    session: GroupSession;
    subtasks: readonly BotSubtaskGroup[];
}

/**
 * Who a team task belongs to, as far as this connection can say.
 *
 * A task has no face of its own, so in a team its row wears its owner's: a team
 * member resolved through the user directory. The owner may carry no picture,
 * and a team task may name nobody at all, so every field is optional and a row
 * falls back to what is present. A standalone daemon has one person, every
 * task is theirs, and so there is no owner to show — see `TaskGroup.owner`.
 */
export interface TaskOwner {
    /** The team member, absent when nobody was identified. */
    userId?: string;
    /** The owner's display name, once it is known. */
    name?: string;
    /** The owner's photo; the bytes are fetched separately. */
    avatar?: { url: string; thumbhash: string };
}

/**
 * A task: a bot-like conversation for one piece of work, with an owner and a
 * place in each member's own list.
 *
 * Every task the host holds is stated here, joined or not, so a surface can
 * offer the ones the reader has not joined. `membership` is the caller's own
 * place in it and is what decides whether it is in their list and where.
 */
export interface TaskGroup {
    id: string;
    /** What it holds besides its conversation; absent for a plain task. */
    about?: TaskAbout;
    /** The task's dedicated workspace, which is what its conversation addresses. */
    workspaceId: string;
    name: string;
    /** The generated short title, when the daemon has one. */
    shortName?: string;
    path: string;
    createdAt: number;
    /** Archived, or still being archived: either way it takes nothing new. */
    archived: boolean;
    /**
     * Present while the host is still archiving it (`status: "archiving"`): it
     * is `archived` already, and cannot be brought back until that finishes.
     */
    archiving?: true;
    /**
     * Whether the caller may archive and unarchive it. False when the host has
     * not said: a task only known from `task.created` carries no answer until
     * it is read whole, unless it is the caller's own.
     */
    canArchive: boolean;
    /** Whether the caller may change its name and icon; absent while the host has not said. */
    canEdit?: boolean;
    /**
     * Present while the task is a draft: the caller's own, unseen by anyone
     * else and not started, until their first message to it publishes it.
     */
    draft?: true;
    /**
     * Present while only its owner, and the people they shared it with, can
     * read it. Final once the task is published; its agents keep it out of
     * shared memory.
     */
    private?: true;
    /** The people a private document is shared with, its owner not among them; absent with none. */
    sharedWith?: readonly string[];
    /** When a private task deletes itself for good, in ms since the epoch; absent without a timer. */
    selfDestructAt?: number;
    /** The caller's place in the task, present only while they have joined it. */
    membership?: { orderKey: string; joinedAt: number };
    /**
     * The team member the task belongs to, or `null` on a standalone daemon,
     * where every task is the viewer's own and no owner is shown.
     */
    owner: TaskOwner | null;
    /** Present when an agent made the task, not a person. */
    agentMade?: true;
    /**
     * When the owner left the task, taking it off their own list; `null` while
     * they are a member of it.
     */
    ownerLeftAt: number | null;
    /**
     * Present when the task has a picture of its own; the bytes are fetched
     * separately. `icon` says which built-in icon it is, when it is one.
     */
    avatar?: { url: string; thumbhash: string; icon?: HappyAgentEntityIcon };
    /** The task's one conversation. */
    session: GroupSession;
    /** Active, user-interactive child tasks in the daemon's explicit tree order. */
    subtasks: readonly BotSubtaskGroup[];
    unread: { count: number; attentionCount: number; reason?: string; since?: number };
}

export interface GroupsState {
    connection: ConnectionState;
    sessionsComplete: boolean;
    /**
     * The server's Chief of Staff and its name there, as bootstrap stated it and
     * `bot.updated` renamed it since; null while the server has none.
     */
    chiefOfStaff: HappyAgentChiefOfStaff | null;
    /**
     * Present while the daemon admits no new work: from its drain, through its
     * restart, until a replacement process admits work again. A send is then
     * refused, though the connection may still be live and streaming.
     */
    admitting?: false;
    /**
     * What the daemon said of its drain when it began: whether a replacement
     * follows, why, and onto which version. Present only beside `admitting`,
     * and only from a daemon that records it.
     */
    drain?: HappyAgentDrain;
}

/**
 * A daemon's drain as this connection learned it, with the process that
 * reported it when the managed feed named one. Two drains of different
 * processes can share a start time; the process tells them apart.
 */
export type HappyAgentDrain = DaemonDrain & { readonly daemonId?: string };

export type GroupDelta =
    | { type: "projects_changed"; projects: readonly ProjectGroup[] }
    | { type: "groups_state_changed"; state: GroupsState }
    | { type: "files_changed"; workspaceId: string; paths: readonly string[] | null }
    | { type: "project_added"; projectId: string }
    | { type: "workspace_added"; projectId: string; workspaceId: string }
    | { type: "bot_added"; botId: string; workspaceId: string }
    | { type: "session_added"; sessionId: string }
    | { type: "session_removed"; sessionId: string }
    | MutationRejectedDelta;

export type MutationAction =
    | "create_project"
    | "archive_project"
    | "archive_bot"
    | "set_bot_avatar"
    | "delete_bot_avatar"
    | "set_task_avatar"
    | "delete_task_avatar"
    | "update_bot"
    | "create_workspace"
    | "archive_workspace"
    | "create_session"
    | "send_message"
    | "invoke_slash_command"
    | "stop_background_process"
    | "stop_run"
    | "stop_subagents"
    | "switch_model"
    | "set_effort"
    | "set_service_tier"
    | "set_permission_mode"
    | "set_draft"
    | "answer_user_input"
    | "compact_session"
    | "retry_failed_turn"
    | "switch_and_continue"
    | "set_session_archived"
    | "mark_session_read"
    | "rename_group"
    | "reorder_group"
    | "reorder_bot"
    | "reorder_session"
    | "reorder_subtask"
    | "join_task"
    | "rename_task"
    | "leave_task"
    | "reorder_task"
    | "archive_task"
    | "unarchive_task"
    | "update_task_privacy"
    | "delete_task";

export interface MutationRejectedDelta {
    action: string;
    message: string;
    mutationId: string;
    type: "mutation_rejected";
}

export interface HappyAgentSessionSubscriptionOptions {
    sessionId: string;
    onChange: (elements: readonly ChatElement[], session: SessionState) => void;
    onDelta?: (delta: ChatDelta) => void;
    onError?: (error: unknown) => void;
    transcriptTurnLimit?: number;
}

export interface HappyAgentSessionConnection {
    elements: () => readonly ChatElement[];
    session: () => SessionState;
    loadMore: (token: string) => void;
    /**
     * Makes sure one message is held, reading the messages around it when it is not; `missing`
     * when this conversation does not hold it for the reader.
     */
    messageWindowRead: (messageId: string) => Promise<"held" | "missing">;
    /** Reads on into the hole a window read around an older message left. */
    gapFill: () => void;
    /** Puts the reader's own reaction with this emoji on one held message, or takes it off. */
    reactionSet: (messageId: string, emoji: string, on: boolean) => void;
    /**
     * Whether this reader follows the newest content. While every reader of a session does, a
     * session that keeps growing lets go of all but its latest page; one that has not said so is
     * taken to be reading back.
     */
    followingSet?: (following: boolean) => void;
    close: () => void;
}

export interface HappyAgentGroupsSubscriptionOptions {
    /**
     * The catalog as it now stands. Bots arrive beside the projects rather than
     * among them: they are a separate top-level list the daemon orders itself,
     * and a subscriber that renders both gets one coherent picture per call.
     */
    onChange: (
        projects: readonly ProjectGroup[],
        state: GroupsState,
        bots: readonly BotGroup[],
        tasks: readonly TaskGroup[],
        /**
         * How `projects` differs from the list the previous call to this
         * subscriber carried, when the connection knows: only the groups it
         * names were replaced, each in its own place. Absent on the first call
         * and whenever the catalog changed in a way only a full projection
         * settles. Bots and tasks always arrive whole.
         */
        changes?: GroupsChanges,
    ) => void;
    onDelta?: (delta: GroupDelta) => void;
    onError?: (error: unknown) => void;
}

/** The project groups one publish replaced, everything else being the very same. */
export interface GroupsChanges {
    readonly projects: ReadonlySet<string>;
}

export interface HappyAgentGroupsConnection {
    projects: () => readonly ProjectGroup[];
    bots: () => readonly BotGroup[];
    /** Every task the host holds, oldest first, each with the caller's membership. */
    tasks: () => readonly TaskGroup[];
    state: () => GroupsState;
    close: () => void;
}

export interface SendMessageInput {
    readonly uploads?: readonly HappyCloudAttachmentFile[];
    /**
     * A message to forward with it, whose comment `text` is, or empty.
     * Only a server that says `capabilities.agentForwards` takes a channel's,
     * and one that says `capabilities.agentMessageForwards` an agent conversation's.
     */
    readonly forwarding?: HappyMessagingForwarding;
    /** The message of the same conversation it answers; only for `capabilities.agentReplies`. */
    readonly replying?: HappyMessagingReplying;
    /** A sticker, sent by its id alone; `text` and `content` are then left out. */
    readonly sticker?: HappyAgentSticker;
    content?: readonly (
        | { type: "text"; text: string }
        | { type: "image"; mediaType: string; data: string }
        | SendMessageToolCallRequest
        | SendMessageFileBlock
    )[];
    text: string;
    /**
     * The composer keeps its draft until the host took the message, so one the
     * host refuses is let go of and said, rather than kept as a failed message.
     */
    readonly returned?: true;
}

/**
 * A file already uploaded to a Happy Cloud conversation, named by its
 * attachment ID. Only a Happy Cloud server takes it.
 */
export interface SendMessageFileBlock {
    type: "file";
    attachment: string;
    name: string;
}

/**
 * An explicit request for Happy Agent to execute one tool before inference,
 * carried inside the user message that asks for it. The daemon runs it,
 * records the call and its result, then lets the model continue.
 */
export interface SendMessageToolCallRequest {
    type: "tool_call_request";
    name: string;
    arguments: Readonly<Record<string, string>>;
}

export interface DraftUpdate {
    draft: string | null;
    updatedAt?: number;
    origin?: string;
}

export interface ModelSelection {
    modelId: string;
    providerId?: string;
}

/** One of a failure's fallback providers, naming exactly where to continue. */
export interface FailureTarget {
    providerId: string;
    modelId: string;
}

export interface CreateSessionInput {
    cwd: string;
    effort?: string;
    modelId?: string;
    permissionMode?: HappyAgentPermissionMode;
    projectId?: string;
    providerId?: string;
    serviceTier?: HappyAgentServiceTier;
    workspaceId?: string;
}

/** What a new task's conversation runs on, named the way a session's creation names it. */
export type CreateTaskMode = Pick<
    CreateSessionInput,
    "effort" | "modelId" | "permissionMode" | "providerId" | "serviceTier"
>;

export interface CreateWorkspaceInput {
    baseRef?: string;
    name: string;
    projectId: string;
}

/**
 * A bot asked for and not yet answered for. The three identities are the
 * daemon's own from the moment they are named here — the bot's, its dedicated
 * workspace's, and its one agent's — so the bot's row and its conversation can
 * be addressed at once. The bot itself, with the folder the daemon chose for
 * it, arrives through `bot`, which rejects with the daemon's reason when
 * nothing was made.
 */
export interface BotCreationRequest {
    readonly botId: string;
    readonly workspaceId: string;
    readonly agentId: string;
    readonly bot: Promise<Bot>;
}

/** What a Happy Cloud personal bot update changes; a field left out stays as it is. */
export interface BotUpdate {
    readonly name?: string;
    readonly instructions?: string;
}

/** The inline first turn saved together with a new Cloud task. */
export interface CloudFirstMessage {
    readonly uploads?: readonly HappyCloudAttachmentFile[];
    readonly text: string;
    readonly images: readonly { readonly mediaType: string; readonly data: string }[];
}

/**
 * A task being created: its three identities, named by this client before the
 * host is asked, and the host's answer. The host puts the caller's membership
 * at the top of their list; both are adopted before `task` settles.
 */
export interface TaskCreationRequest {
    /** The task and its first message have committed locally in one transaction. */
    readonly queued?: Promise<void>;
    readonly taskId: string;
    readonly workspaceId: string;
    readonly agentId: string;
    readonly task: Promise<Task>;
}

export interface ProjectAddOptions {
    projectId?: string;
    signal?: AbortSignal;
}

export interface CreateRemoteProjectInput {
    name: string;
    projectId?: string;
    source: { kind: "github"; repository: string } | { kind: "git"; url: string };
}

export type GroupTarget =
    | { kind: "bot"; botId: string }
    | { kind: "project"; projectId: string }
    | { kind: "workspace"; projectId: string; workspaceId: string };

export interface UserInputAnswers {
    answers: Readonly<Record<string, readonly string[]>>;
}

export interface ConnectHappyAgentOptions {
    endpoint: string | URL;
    token: string;
    /** Reuses the composition root's stateless client instead of opening a second authority. */
    client?: HappyAgentClient;
    fetch?: typeof globalThis.fetch;
    wait?: (milliseconds: number, signal: AbortSignal) => Promise<void>;
    now?: () => number;
    onMutationRejected?: (delta: MutationRejectedDelta) => void;
    onCompatibilityChange?: (compatibility: ServerCompatibility) => void;
    /** Receives bounded, display-ready diagnostics without exposing credentials. */
    onDebugEntry?: (entry: HappyAgentDebugLogInput) => void;
    /**
     * Live completion only. `stillCurrent` expires on the next run or reconciliation. A team
     * task's turn is the reader's only when the host marks their own membership unread, so it
     * is told then instead, and `stillCurrent` expires once they read it.
     */
    onTopLevelSessionFinished?: (sessionId: string, stillCurrent: () => boolean) => void;
    /**
     * Whether bootstrap and the event stream wait for the member's profile.
     * A team Happy Agent refuses both to a member who has none yet; the
     * machine's own solo Happy Agent authorizes them from the start and never
     * asks for one. Defaults to true.
     */
    memberProfileRequired?: boolean;
    /**
     * A Happy Cloud server. It has no code folders or workspaces: its conversations are bots and
     * tasks, each named by its own ID, and nothing here calls a project or workspace route.
     */
    happyCloud?: boolean;
    /** The one conversation the window addresses before this connection starts. */
    initialAgentId?: string;
    /** Only opened with both identities from the authenticated bootstrap. */
    cloudJournal?: (identity: CloudIdentity) => CloudJournal;
    cloudNetworkEvent?: (event: CloudNetworkEvent) => void;
    /**
     * How many sessions to read ahead, ranked by where their rows stand in the sidebar (see
     * `sidebarRowsUpdate`), once no session is loading, so opening one shows its transcript at
     * once; `Infinity` reads every one the sidebar lists. The live update feed keeps them current
     * from then on. Defaults to none.
     */
    preloadedSessions?: number;
    /**
     * This device's environment, read whenever the connection goes live and at each
     * `environmentCheck`, and reported when it differs from what the server last stored. Only a
     * server whose health reports `capabilities.userEnvironment` is sent a report, and every send
     * to it names the device. Unset, nothing is reported and no send names a device.
     */
    environment?: () => UserEnvironmentReport;
}

/**
 * The conversations a sidebar draws, in its order, each agent once at its first row, with the
 * range of them on screen. `firstVisible` above `lastVisible` means none is measured on screen
 * yet, and the rows are taken in order.
 */
export interface SidebarReadAheadRows {
    readonly agentIds: readonly string[];
    readonly firstVisible: number;
    readonly lastVisible: number;
}

/**
 * The read-ahead order of the sidebar's conversations: those on screen top to bottom, then the
 * rest by distance in rows from them, the row below first at equal distance.
 */
export function sidebarReadAheadOrder(rows: SidebarReadAheadRows): readonly string[] {
    const { agentIds } = rows;
    const measured = rows.firstVisible <= rows.lastVisible && rows.firstVisible >= 0;
    const first = measured ? rows.firstVisible : 0;
    const last = measured ? Math.min(rows.lastVisible, agentIds.length - 1) : -1;
    const order = agentIds.slice(first, last + 1);
    for (let distance = 1; order.length < agentIds.length; distance += 1) {
        const below = agentIds[last + distance];
        const above = agentIds[first - distance];
        if (below !== undefined) order.push(below);
        if (above !== undefined) order.push(above);
    }
    return order;
}

/** Someone on the team the reader can `@`-mention. */
export interface HappyAgentTeammate {
    readonly id: string;
    readonly name: string;
    /** What they do, when they said. */
    readonly role?: string;
    /** Their profile photo, when they have one. */
    readonly imageUrl?: string;
}

/** Everyone on the team who signs in, and which of them the reader is. */
export interface HappyAgentTeamRoster {
    /** The reader's own user id; absent in standalone mode. */
    readonly viewerId?: string;
    /** In name order, the reader included. */
    readonly members: readonly HappyAgentTeammate[];
}

/** The content a task is made with, and whether the task is private from the start. */
export interface CreateTaskContent {
    readonly kind: string;
    readonly format: number;
    readonly private: boolean;
}

/** A task that is not the reader's to read any more: deleted, or another's alone now. */
export interface TaskLost {
    readonly taskId: string;
    /** Its own agent, which names a quest too; absent for a task this connection never held. */
    readonly agentId?: string;
}

export interface TaskAccess {
    /** The agents of the tasks held that are artifacts. */
    artifacts(): readonly string[];
    /** The direct subtasks of a task's agent that are not archived; undefined while the task is not held. */
    subtasks(
        agentId: string,
    ): readonly { readonly agentId: string; readonly title: string }[] | undefined;
    /** The names now of those of these agents whose tasks are held. */
    titles(agentIds: ReadonlySet<string>): ReadonlyMap<string, string>;
    /** Holds every task the reader may read, and tells of each change of any. */
    tasksFollow(listener: () => void): () => void;
    /** The server says these are not the reader's any more: each task held is read again, or let go. */
    gone(agentIds: ReadonlySet<string>): void;
    /**
     * Told of each task the reader lost, at once, for whatever names it to go
     * in the same moment. Told `null` when some may have gone and
     * nobody says which: what names tasks the connection does not hold is then
     * the server's to say again.
     */
    subscribe(listener: (lost: TaskLost | null) => void): () => void;
}

export interface HappyAgentConnection {
    /** Shared authoritative transport input for this connection's feature stores. */
    readonly sync: HappyAgentSync;
    /** The artifacts this connection's transcript reads carried, for the stores that show them. */
    readonly historyArtifacts: HappyAgentArtifactHistoryReads;
    /** The link previews this connection's message reads carried, by link. */
    readonly historyLinkPreviews: LinkPreviewReadsWriter;
    /**
     * The other people on the team, in name order, as the latest bootstrap
     * listed them with the names their profile updates carried since. Held
     * here so `@` offers them without a request; empty outside team mode and
     * on a daemon too old to list them.
     */
    teammates: () => readonly HappyAgentTeammate[];
    /**
     * The same people with the reader among them, and which one the reader
     * is, for showing who a message names.
     */
    team: () => HappyAgentTeamRoster;
    compatibility: () => ServerCompatibility;
    /** Whether this is a Happy Cloud server, which has no code folders or workspaces. */
    readonly happyCloud: boolean;
    /**
     * The conversation of a Happy Cloud bot or task, by its ID, or one agent of their trees, by
     * the agent's ID: that agent (a bot's or task's root agent), and the computer its files are
     * on, or null while it has no compute. Undefined for any other ID.
     */
    conversationAt(
        groupId: string,
    ): { readonly agentId: string; readonly computerId: string | null } | undefined;
    /** On Happy Cloud, the bot or task whose conversation `agent` is in; else its workspace. */
    conversationIdOf(agent: Agent): string;
    /** On Happy Cloud, which tasks the reader may read, as far as it changes. */
    readonly taskAccess?: TaskAccess;
    /** While searching or browsing, include tasks outside a cloud sidebar snapshot. */
    taskDirectoryHold?(): () => void;
    /**
     * The daemon configuration this connection holds, from its bootstrap or the read that
     * followed the latest `config.updated`. Undefined before the first bootstrap and while a
     * changed configuration is still being read.
     */
    config: () => DaemonConfig | undefined;
    /** Join the current configuration request or start one. */
    configRead(): Promise<DaemonConfig>;
    /** An answer went against the configuration held: it is read again, and adopted. */
    configCheck?(): void;
    /** Confirmed changes from the bootstrap and subsequent refreshes. */
    configSubscribe(listener: (config: DaemonConfig) => void): () => void;
    /** Interrupts the managed update feed or startup wait so reconnection starts immediately. */
    retry: () => void;
    /** Ends the wait before the next attempt, as `retry` does, but leaves one under way alone. */
    resume: () => void;
    /**
     * Reads the device's environment again and reports it when it differs from what this server
     * last stored, as the window does whenever it comes back to the front or its languages change.
     * Does nothing while the connection is not live; going live checks by itself.
     */
    environmentCheck: () => void;
    connectSession: (options: HappyAgentSessionSubscriptionOptions) => HappyAgentSessionConnection;
    /**
     * Loads one session ahead of a likely open, so connecting to it then shows its transcript at
     * once. Only a hint: nothing is marked read and nobody is notified. A session loaded this
     * way stays cached, as one that was opened does.
     */
    prefetchSession: (sessionId: string) => void;
    /** Read the full arguments, result and presentation of one summarized call. */
    toolDetailsRead?(sessionId: string, messageId: string, toolCallId: string): void;
    /** Complete the exited commands when the reader unfolds Finished. */
    processCommandsRead?(sessionId: string): void;
    /**
     * The conversations the sidebar draws, top to bottom, and which of them are on screen. The
     * read-ahead loads the ones on screen first, then the nearest off it, and lets go of any
     * that falls out of the first `preloadedSessions`. Each report replaces the last.
     */
    sidebarRowsUpdate: (rows: SidebarReadAheadRows) => void;
    connectGroups: (options: HappyAgentGroupsSubscriptionOptions) => HappyAgentGroupsConnection;
    projects: {
        add(path: string, options?: ProjectAddOptions): Promise<Project>;
        archive(projectId: string): MutationId;
        clone(input: CreateRemoteProjectInput): MutationId;
    };
    createWorkspace(input: CreateWorkspaceInput): MutationId;
    /** Resolves the already-issued creation's authoritative response; never starts or retries another creation. */
    workspaceCreationWait(workspaceId: string): Promise<void>;
    archiveWorkspace(projectId: string, workspaceId: string): MutationId;
    /**
     * Names the agent and returns that name at once, so the session can be
     * addressed and drawn before the daemon has been asked for it.
     *
     * `checkoutReady` holds the request itself back without holding the name
     * back. The daemon will not take an agent into a workspace it is still
     * preparing, so a session created with one is announced locally now and
     * requested when that promise settles; rejecting it withdraws the session
     * the way any refused creation is withdrawn. Everything else addressed to
     * this agent — its draft, its first message — queues behind the creation
     * either way, so a caller supplying it need do nothing else.
     */
    createSession(input: CreateSessionInput, checkoutReady?: Promise<unknown>): MutationId;
    /**
     * Waits for an already-issued session or task creation, resolving with
     * the slash catalog the daemon gave the new agent.
     */
    sessionCreationWait(sessionId: string): Promise<readonly SlashCommand[]>;
    /** Waits for the host to acknowledge this mode mutation, including a refusal. */
    sessionModeSaveWait(mutationId: MutationId): Promise<void>;
    /** Waits for the host to take a task or group rename or a bot update, rejecting when it refuses. */
    renameWait(mutationId: MutationId): Promise<void>;
    /** Waits for the host to take a bot's or task's new or removed picture, rejecting when it refuses. */
    avatarWait(mutationId: MutationId): Promise<void>;
    /** Waits for the host to take a task's new privacy, rejecting when it refuses. */
    taskPrivacyWait?(mutationId: MutationId): Promise<void>;
    /** `messageId` is the newest message the reader has on screen; the read goes no further. */
    markSessionRead(sessionId: string, messageId?: string): MutationId;
    sendMessage(
        sessionId: string,
        message: string | SendMessageInput,
        prepared?: (id: MutationId) => void,
    ): MutationId;
    /** Same send/idempotency path, resolving only after authoritative acceptance. */
    sendMessageConfirmed(
        sessionId: string,
        message: string | SendMessageInput,
        prepared?: (id: MutationId) => void,
    ): Promise<void>;
    /**
     * Waits for the host to accept a send `sendMessage` just started, rejecting
     * when it refused it. Ask in the same call stack the send started in.
     */
    sendAcceptanceWait(mutationId: MutationId): Promise<void>;
    /** A composer may clear once its ordinary message is safe on this device. */
    sendQueuedWait?(mutationId: MutationId): Promise<void> | undefined;
    deliveryAction?(sessionId: string, id: string, action: "retry" | "discard"): void;
    /**
     * Shows a pending message the server is about to deliver under `id` in a
     * conversation being read; its message replaces it. Sends nothing; false
     * when nobody reads that conversation.
     */
    messageEchoAdd(
        sessionId: string,
        message: { readonly id: string; readonly text: string; readonly genUiAction: unknown },
    ): boolean;
    /** Takes back an echo the server has not replaced. */
    messageEchoRemove(sessionId: string, id: string): void;
    /** The Gen UI actions the loaded messages (echoes included) of each conversation being read tell. */
    readonly genUiActions: {
        get(): HappyAgentGenUiConversationActions;
        subscribe(listener: () => void): () => void;
    };
    /** Invokes one slash command under the session's current composer selection. */
    invokeSlashCommand(sessionId: string, name: string, argumentsValue?: string): MutationId;
    stopBackgroundProcess(sessionId: string, projectedProcessId: number): MutationId;
    stopRun(sessionId: string): MutationId;
    /**
     * Stops the work of every agent this session delegated to that is still
     * working, each with its own subtree, while leaving the session's own run,
     * background processes, and conversation alone. Nothing is archived.
     */
    stopSubagents(sessionId: string): MutationId;
    compactSession(sessionId: string): MutationId;
    /** Runs a failed turn again; the failed message comes back resolved as retried. */
    retryFailedTurn(sessionId: string, messageId: string): MutationId;
    /**
     * Moves the session to one of a failure's fallback targets and continues the
     * failed turn there; the failed message comes back resolved as switched.
     */
    switchAndContinue(sessionId: string, messageId: string, target: FailureTarget): MutationId;
    setDraft(sessionId: string, update: string | DraftUpdate): MutationId;
    /** Fresh authoritative read, one append, and confirmed idempotent draft save; never sends. */
    draftAppendConfirmed(sessionId: string, text: string, updatedAt: number): Promise<void>;
    switchModel(sessionId: string, selection: string | ModelSelection): MutationId;
    setEffort(sessionId: string, effort?: string): MutationId;
    setServiceTier(sessionId: string, serviceTier?: HappyAgentServiceTier): MutationId;
    setPermissionMode(sessionId: string, permissionMode: HappyAgentPermissionMode): MutationId;
    answerUserInput(sessionId: string, requestId: string, response: UserInputAnswers): MutationId;
    setSessionArchived(sessionId: string, archived: boolean): MutationId;
    renameGroup(target: GroupTarget, name: string): MutationId;
    /**
     * Creates a bot, its dedicated workspace, and its one agent.
     *
     * The three identities are named here, in the caller's own call stack, and
     * the daemon takes them as its own: a row can stand in the catalog and be
     * addressed before the host has answered, and a request repeated after a
     * dropped answer settles on the bot that was already made rather than a
     * second one. What only the host can decide — the folder name, the agent
     * itself — arrives through the promise, which rejects with the host's
     * reason when nothing was made.
     *
     * Without a name the daemon makes the bot as "New Bot" and names it from
     * the first user message it accepts, so a bot can be asked for and put to
     * work in one breath.
     */
    createBot(name?: string): BotCreationRequest;
    /** Puts a picture on a bot, guarded by its version like every other bot mutation. */
    setBotAvatar(botId: string, image: HappyAgentAvatarImage): MutationId;
    /** Puts a built-in icon on a bot, or re-tints its custom one, guarded as `setBotAvatar` is. */
    setBotAvatarIcon(botId: string, icon: HappyAgentEntityIconSet): MutationId;
    /** Takes a bot's picture away, guarded by its version as `setBotAvatar` is. */
    deleteBotAvatar(botId: string): MutationId;
    /**
     * Changes a Happy Cloud personal bot's name, instructions, or both, guarded
     * by its version. Wait on it with `renameWait`.
     */
    updateBot(botId: string, update: BotUpdate): MutationId;
    archiveBot(botId: string): MutationId;
    reorderBot(botId: string, afterId: string | null): MutationId;
    reorderProject(projectId: string, afterId: string | null): MutationId;
    reorderWorkspace(workspaceId: string, afterId: string | null): MutationId;
    reorderSession(sessionId: string, afterId: string | null): MutationId;
    /** Moves one bot subtask among its siblings, after `afterId` or first when null. */
    reorderSubtask(sessionId: string, afterId: string | null): MutationId;
    /** Joins a task, putting it at the top of the caller's own list. */
    joinTask(taskId: string): MutationId;
    /** Takes a task out of the caller's own list. It never archives the task. */
    leaveTask(taskId: string): MutationId;
    /** Moves one joined task after `afterId` in the caller's list, or first when null. */
    reorderTask(taskId: string, afterId: string | null): MutationId;
    /** Archives a task for everyone; only a caller the task reports `canArchive` for may. */
    archiveTask(taskId: string): MutationId;
    unarchiveTask(taskId: string): MutationId;
    /**
     * Creates a task owned by the caller and joined at the top of their list.
     * Without a name the host calls it "New Task" and names it from its first
     * message. The task id doubles as the retry key.
     *
     * Publishes the task, membership and agent synchronously. Writes wait for
     * creation and use `mode`; a refusal removes the placeholder before rejection.
     * A `draft` is made without being started and stays the caller's alone until
     * their first message to its agent publishes it. `content` makes it hold
     * empty content of a kind, whose first title or words publish it too.
     */
    createTask(
        name?: string,
        mode?: CreateTaskMode,
        draft?: boolean,
        first?: CloudFirstMessage,
        content?: CreateTaskContent,
    ): TaskCreationRequest;
    /**
     * Starts a chat from one of the server's home cards, as `createTask` does
     * one titled with the card's title: the row stands at once, and the server
     * makes the task and gives its agent the card's hidden context and prompt.
     * Happy Cloud only; elsewhere the returned task rejects.
     */
    startHomeCard(cardId: string, title: string, mode?: CreateTaskMode): TaskCreationRequest;
    /** Renames a task for everyone, guarded by its version; ends automatic naming. */
    renameTask(taskId: string, name: string): MutationId;
    /** Puts a picture on a task for everyone, guarded by its version. Wait on it with `avatarWait`. */
    setTaskAvatar(taskId: string, image: HappyAgentAvatarImage): MutationId;
    /** Puts one of the server's built-in icons on a task, guarded as `setTaskAvatar` is. */
    setTaskAvatarIcon(taskId: string, icon: HappyAgentEntityIconSet): MutationId;
    /** Takes a task's picture away, guarded by its version as `setTaskAvatar` is. */
    deleteTaskAvatar(taskId: string): MutationId;
    /**
     * Makes the caller's own task private, for good once it is published, or
     * takes an unpublished draft back out of private. A published task's
     * `false` is refused, and reported as a rejected mutation.
     */
    setTaskPrivate(taskId: string, isPrivate: boolean): MutationId;
    /**
     * Sets the caller's private task to delete itself `afterMs` from now, or
     * clears its timer with `null`. The host answers with when that is.
     */
    setTaskSelfDestruct(taskId: string, afterMs: number | null): MutationId;
    /**
     * Deletes the caller's own private task for good, stopping its work. The
     * task leaves this connection once the host has deleted it.
     */
    deleteTask(taskId: string): MutationId;
    close(): void;
}

export type ServerCompatibility =
    | {
          status: "checking";
          minimumSupportedProtocolVersion: number;
          /** The oldest Happy Agent product version this build works with. */
          minimumSupportedVersion: string;
      }
    | {
          status: "compatible" | "server_outdated";
          minimumSupportedProtocolVersion: number;
          /** The oldest Happy Agent product version this build works with. */
          minimumSupportedVersion: string;
          serverProtocolVersion: number;
          /** The daemon's own product version, as its health report states it. */
          serverVersion: string;
      };

export type SessionEvent = HappyAgentEvent;
export interface SessionStreamHello {
    connection: ConnectionState;
    session?: SessionState;
}

export type ProtocolSession = Partial<SessionState> & {
    id: string;
    archived: boolean;
    cwd: string;
    modelId: string;
    ownerInstanceId: string;
    permissionMode: string;
    providerId: string;
};

export interface ChatStoreSnapshot {
    agent: Agent;
    mode: MessageMode;
}
