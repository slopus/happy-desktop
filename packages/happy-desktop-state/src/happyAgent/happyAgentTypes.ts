/**
 * Closed, serialization-safe product projections for the Happy Agent chat surface. Every
 * type here is what application code and the UI actually render. Happy Agent
 * resources are projected explicitly at the state boundary, so application code
 * never receives wire shapes, tokens, URLs, or sockets.
 */

import type { ConversationSummary } from "../conversation/conversationSummary.js";
import type { HappyAgentServiceTier } from "../happyAgentServiceTier.js";
import type { HappyAgentProviderGroup } from "./happyAgentProviderGroup.js";
import type { HappyAgentTaskLayout } from "./happyAgentTaskLayout.js";

export type { HappyAgentServiceTier } from "../happyAgentServiceTier.js";

declare const happyAgentSessionIdBrand: unique symbol;
declare const happyAgentProjectIdBrand: unique symbol;
declare const happyAgentWorktreeIdBrand: unique symbol;
declare const happyAgentTerminalIdBrand: unique symbol;
declare const happyAgentBotIdBrand: unique symbol;
declare const happyAgentTaskIdBrand: unique symbol;
declare const happyAgentBrowserNetworkIdBrand: unique symbol;

/** Branded session identifier (CUID2 on the wire) so ids are not interchangeable with plain strings. */
export type HappyAgentSessionId = string & { readonly [happyAgentSessionIdBrand]: true };

/**
 * Branded, opaque identifier Happy Agent mints for the compute network an
 * agent's traffic leaves from. Agents sharing a network share one identifier.
 */
export type HappyAgentBrowserNetworkId = string & {
    readonly [happyAgentBrowserNetworkIdBrand]: true;
};

/**
 * Where a browser page is browsed from: the reader's own device, in their own
 * profile, or the computer the tab's agent runs on, on that agent's network.
 */
export type HappyAgentBrowserPlace = "local" | "computer";

/** Branded identifier of a project the daemon owns durably (CUID2 on the wire). */
export type HappyAgentProjectId = string & { readonly [happyAgentProjectIdBrand]: true };

/** Branded identifier of one of a project's git worktrees (CUID2 on the wire). */
export type HappyAgentWorktreeId = string & { readonly [happyAgentWorktreeIdBrand]: true };

/**
 * What the workspace lists sessions under: a project, or one of its worktrees.
 * Both ids come from the same daemon id space, so one value addresses either
 * kind of group and the URL needs a single segment for it.
 */
export type HappyAgentGroupId = HappyAgentProjectId | HappyAgentWorktreeId;

/** Branded identifier of one interactive terminal the daemon runs for a session. */
export type HappyAgentTerminalId = string & { readonly [happyAgentTerminalIdBrand]: true };

/** Branded identifier of a bot the daemon owns durably (CUID2 on the wire). */
export type HappyAgentBotId = string & { readonly [happyAgentBotIdBrand]: true };

/** Branded identifier of a task the daemon owns durably (CUID2 on the wire). */
export type HappyAgentTaskId = string & { readonly [happyAgentTaskIdBrand]: true };

/** Where Happy Cloud places a bot; see `HappyAgentBot.kind`. */
export type HappyAgentBotKind = "personal" | "shared";

/**
 * A bot: one persistent assistant, one dedicated workspace, one conversation
 * that always exists and can never be joined by a second.
 *
 * It sits beside the projects in the catalog rather than inside them. The
 * conversation is carried outright instead of as a list, because "exactly one,
 * forever" is the whole of what a bot is, and a list of one invites code that
 * asks how many there are.
 *
 * The workspace is what the conversation is addressed through, so `workspaceId`
 * is the group id a route names — a bot is opened the way any workspace is.
 */
export interface HappyAgentBot {
    readonly id: HappyAgentBotId;
    /** The bot's dedicated workspace, and the group its conversation is opened as. */
    readonly workspaceId: HappyAgentWorktreeId;
    /**
     * The bot's one conversation, which the daemon created with the bot, as the
     * same row every other conversation is listed as. It is the whole summary
     * rather than an id: the bot's row reports what that conversation is doing
     * and the open bot renders it as its one tab, and neither may work the state
     * out again from a narrower field.
     */
    readonly conversation: ConversationSummary;
    readonly subtasks: readonly HappyAgentBotSubtask[];
    readonly name: string;
    /** A generated short name; absent until there is one. */
    readonly shortName?: string;
    /** Immutable local snake_case name, also the folder the bot works in. */
    readonly username: string;
    /** Daemon-provided built-in bot identity; null or absent for ordinary bots. */
    readonly systemKey?: string | null;
    /**
     * Where Happy Cloud places the bot, listed under Bots: `personal`, each
     * member talking to it in a conversation of their own, the Chief of Staff
     * included; or `shared`, one conversation its audience shares. Absent on
     * a Happy Agent daemon.
     */
    readonly kind?: HappyAgentBotKind;
    /** Whether the reader may change the bot's name, picture, and instructions. Happy Cloud only. */
    readonly editable?: boolean;
    /**
     * Whether the reader may rename the bot and change or remove its picture.
     * Happy Cloud only; a server from before it says so through `editable`.
     */
    readonly canRename?: boolean;
    /**
     * Whether the reader may change or remove the bot's picture, the Chief of
     * Staff's included (`capabilities.entityCanEdit`); absent from older servers.
     */
    readonly canEdit?: boolean;
    /** The bot's own instructions, which Happy Cloud sends when the reader may edit them. */
    readonly instructions?: string;
    /** The number of the definition Happy Cloud runs a personal bot with. */
    readonly revision?: number;
    /**
     * When the server's agent policies took the reader's conversation with
     * this bot from them (epoch milliseconds). The conversation stays to read
     * and takes nothing new until a policy gives the bot back. Happy Cloud only.
     */
    readonly disabledAt?: number;
    /** Fractional index the host sorts the bot catalog by. */
    readonly orderKey: string;
    readonly path: string;
    readonly displayPath: string;
    /**
     * The bot's picture. Unlike a project avatar it has no intrinsic size: the
     * daemon serves the bytes and a thumbhash to stand in until they arrive,
     * and the row draws it at whatever size the row is.
     *
     * The thumbhash is absent while the picture is one this client painted and
     * is still sending up. Its bytes are already here as the URL, so nothing
     * needs to stand in for them; the host's own record replaces it. `icon`
     * says which icon it is, when it is one, drawn on a tile of its colour.
     */
    readonly avatar?: {
        readonly url: string;
        readonly thumbhash?: string;
        readonly icon?: HappyAgentEntityIcon;
    };
}

/**
 * A server's Chief of Staff: its bot, and the name it goes by on that server,
 * which onboarding chose and Settings may change. Every place that speaks of
 * the Chief of Staff calls it by this name.
 */
export interface HappyAgentChiefOfStaff {
    readonly botId: HappyAgentBotId;
    readonly name: string;
}

/**
 * A bot this window has asked the host for and the host has not yet listed.
 *
 * It is not a `HappyAgentBot` with a phase: there is no conversation to
 * report on and no folder to name until the host answers, and a row that
 * claimed either would be claiming something the host has not said. What is
 * here is exactly what was decided before asking — the identities the host
 * will honour, the name, and the face — which is all a row waiting under the
 * Bots heading has to show. The row leaves the moment the host's own listing
 * carries the bot, and its `workspaceId` is that listing's row id, so the row
 * the reader watched being made is the row the bot arrives as.
 */
export interface HappyAgentBotCreating {
    readonly id: HappyAgentBotId;
    readonly workspaceId: HappyAgentWorktreeId;
    /** The chosen name, or what the host will call an unnamed bot until its first message. */
    readonly name: string;
}

/**
 * Who a team task belongs to. A task without a picture of its own wears, in a
 * team, this person's face. Every field is optional: a team task may name
 * nobody, and a named owner may have no picture or not have been read yet.
 */
export interface HappyAgentTaskOwner {
    /** The team member; absent when nobody was identified. */
    readonly userId?: string;
    readonly name?: string;
    /** The owner's photo, drawn at whatever size the row is. */
    readonly avatar?: { readonly url: string; readonly thumbhash: string };
}

/**
 * What a Happy Cloud task holds besides its conversation: a document, a todo
 * list, or something of a kind this app may not know, when it is a plain task.
 */
export interface HappyAgentTaskAbout {
    readonly kind: string;
    /** The ID of the task's own agent. */
    readonly id: string;
    /** The version of that kind's content format; one this app does not know is a plain task too. */
    readonly format?: number;
}

/**
 * A task: one piece of work with one permanent conversation, like a bot, but
 * with an owner and a place in each member's own list.
 *
 * The workspace is what the conversation is addressed through, so `workspaceId`
 * is the group id a route names — a task is opened the way a bot is. Unlike a
 * bot's, that workspace cannot be browsed yet: the host answers its file,
 * terminal, and git routes with 404, so a task is never offered those panels.
 */
export interface HappyAgentTask {
    readonly id: HappyAgentTaskId;
    /** What it holds besides its conversation; absent for a plain task. */
    readonly about?: HappyAgentTaskAbout;
    readonly workspaceId: HappyAgentWorktreeId;
    readonly name: string;
    /** A generated short name; absent until there is one. */
    readonly shortName?: string;
    readonly conversation: ConversationSummary;
    readonly subtasks: readonly HappyAgentBotSubtask[];
    /**
     * The team member it belongs to, or `null` on a standalone Happy Agent,
     * where every task is the reader's own and no owner is shown.
     */
    readonly owner: HappyAgentTaskOwner | null;
    /** Present when an agent made the task, not a person. */
    readonly agentMade?: true;
    /**
     * When the owner left the task, taking it off their own list; `null` while
     * they are in it. The task keeps wearing their face, drawn muted, until
     * they rejoin.
     */
    readonly ownerLeftAt: number | null;
    /**
     * The task's own picture, which a person or an agent put on it. It is the
     * task's face in place of its owner's wherever the task is drawn. `icon`
     * says which built-in icon it is, when it is one.
     */
    readonly avatar?: {
        readonly url: string;
        readonly thumbhash: string;
        readonly icon?: HappyAgentEntityIcon;
    };
    readonly path: string;
    readonly displayPath: string;
    readonly createdAt: number;
    /** Archived, or still being archived: either way it takes nothing new. */
    readonly archived: boolean;
    /**
     * Present while the host is still archiving it: its agent cleans up after
     * itself, and it cannot be brought back until that finishes.
     */
    readonly archiving?: true;
    /** Whether the reader may archive and unarchive it. */
    readonly canArchive: boolean;
    /** Whether the reader may change its name and icon (`capabilities.entityCanEdit`). */
    readonly canEdit?: boolean;
    /**
     * Present while the task is the reader's draft: made, not started, and
     * seen by nobody else until their first message to it publishes it.
     * Archiving a draft discards it.
     */
    readonly draft?: true;
    /**
     * Present while only its owner, and the people they shared it with, can
     * read it, as the reader asked here ahead of the host. Final once it is
     * published; it stays out of memory.
     */
    readonly private?: true;
    /** The people a private document is shared with, its owner not among them; absent with none. */
    readonly sharedWith?: readonly string[];
    /** When it deletes itself for good, in ms since the epoch; absent without a timer. */
    readonly selfDestructAt?: number;
    /**
     * The timer the reader last chose for it here, while the host still
     * agrees with it: which of the offered timers `selfDestructAt` came from.
     * Absent when they have not chosen one in this window.
     */
    readonly selfDestructChoice?: HappyAgentTaskSelfDestruct;
    /** The reader's place in it; absent until they join. */
    readonly membership?: { readonly orderKey: string };
    /**
     * What the reader's window on the task shows beyond its plain chat, kept
     * on this machine; `null` is the plain chat. Absent where tasks keep no
     * layout, which is every Happy Agent but Happy Cloud.
     */
    readonly layout?: HappyAgentTaskLayout | null;
}

/** The self-destruct timers a private task offers: none, an hour, a day, a week, or thirty days. */
export type HappyAgentTaskSelfDestruct = "off" | "1h" | "1d" | "7d" | "30d";

/** How long after it is set each timer deletes its task; `null` is none. */
export const HAPPY_AGENT_TASK_SELF_DESTRUCT_MS: Readonly<
    Record<HappyAgentTaskSelfDestruct, number | null>
> = {
    off: null,
    "1h": 60 * 60 * 1000,
    "1d": 24 * 60 * 60 * 1000,
    "7d": 7 * 24 * 60 * 60 * 1000,
    "30d": 30 * 24 * 60 * 60 * 1000,
};

/**
 * The one repository checkout a Happy Cloud agent was started scoped to, with
 * that repository's name and photo as the server last said. It is set when the
 * agent is made and never changes; the name and photo are the repository's own.
 */
export interface HappyAgentAgentScope {
    readonly repositoryId: string;
    /** Where the checkout is, relative to the agent's workspace root. */
    readonly folder: string;
    readonly name: string;
    /** Its photo, painted from the ThumbHash until it loads, or its icon; null without one. */
    readonly avatar: {
        readonly url: string;
        readonly thumbhash: string;
        readonly icon?: HappyAgentEntityIcon;
    } | null;
}

/** An active interactive task; its workspace may be shared with its parent. */
export interface HappyAgentBotSubtask {
    readonly workspaceId: HappyAgentWorktreeId;
    readonly path: string;
    /** The repository checkout it is scoped to on Happy Cloud; absent for one free to work in any. */
    readonly scope?: HappyAgentAgentScope;
    /**
     * Present on a project member's main agent: it stands in the project's tree beside the
     * threads, and is no subtask and never listed as one.
     */
    readonly member?: true;
    /** The person it acts for, whoever writes to it; absent where nobody is named. */
    readonly actsForUserId?: string;
    readonly conversation: ConversationSummary;
    readonly subtasks: readonly HappyAgentBotSubtask[];
    /**
     * What the reader's window on its own chat shows beyond itself, as a
     * task's `layout` is; `null` is the plain chat. Absent where subtasks keep
     * no layout, which is every Happy Agent but Happy Cloud.
     */
    readonly layout?: HappyAgentTaskLayout | null;
}

/**
 * The conversation whose window layout the open chat draws: a task's own
 * chat draws the task's, and a subtask's chat, opened on its own, the
 * subtask's. Its agent is the one whose chat always stays in that layout, and
 * its `layout` is never absent here.
 */
export type HappyAgentLayoutOwner =
    | { readonly kind: "task"; readonly task: HappyAgentTask }
    | { readonly kind: "subtask"; readonly subtask: HappyAgentBotSubtask };

/** The one application collection containing a visible primary chat. */
export type HappyAgentSessionScope =
    | { readonly kind: "project"; readonly projectId: HappyAgentProjectId }
    | {
          readonly kind: "workspace";
          readonly projectId: HappyAgentProjectId;
          readonly worktreeId: HappyAgentWorktreeId;
      };

/**
 * One interactive terminal the daemon has started, as its create/stop actions
 * report it. It is the terminal's identity and size only: the live screen never
 * comes through here, it arrives on the terminal's own byte channel, so this
 * shape stays small and cheap to re-read.
 */
export interface HappyAgentTerminal {
    readonly id: HappyAgentTerminalId;
    readonly cols: number;
    readonly rows: number;
    readonly status: "running" | "exited";
    readonly exitCode: number | null;
}

export type HappyAgentPermissionMode = "auto" | "full_access";

export type HappyAgentSessionStatus =
    | "idle"
    | "queued"
    | "running"
    | "completed"
    | "aborted"
    | "suspended"
    | "error"
    | "archived";

/** Reader-facing phase of the active turn's current work. */
export type HappyAgentWorkingPhase =
    | "waiting"
    | "working"
    | "thinking"
    | "generatingTools"
    | "callingTools"
    | "texting";

/** Reasoning/effort levels a model may expose, ordered from least to most reasoning. */
export type HappyAgentThinkingLevel =
    | "off"
    | "on"
    | "minimal"
    | "low"
    | "medium"
    | "high"
    | "xhigh"
    | "max"
    | "ultra"
    | "persistent";

/** Happy's default reasoning level when the selected model offers it. */
export const HAPPY_AGENT_DEFAULT_THINKING_LEVEL: HappyAgentThinkingLevel = "medium";

/**
 * Both ends of the scheduled wait a session's agent is sitting inside, in epoch
 * milliseconds. Both travel together because either alone measures nothing:
 * a surface counts the interval down against its own clock.
 */
export interface HappyAgentSessionWait {
    readonly startedAt: number;
    readonly dueAt: number;
}

/** The line an agent last wrote about where its work stands, and when, in epoch milliseconds. */
export interface HappyAgentStatusLine {
    readonly text: string;
    readonly updatedAt: number;
}

/** Activity of direct interactive children, already rolled up through their own trees. */
export interface HappyAgentSubtaskActivity {
    readonly activity: ConversationSummary["activity"];
    /** Direct running subtasks included in the host's total running-subagent count. */
    readonly running: number;
}

export type HappyAgentTaskStatus = "pending" | "in_progress" | "completed";

export type HappyAgentGoalStatus = "active" | "blocked" | "complete" | "paused";

// ---------------------------------------------------------------------------
// Model catalog
// ---------------------------------------------------------------------------

export interface HappyAgentModel {
    readonly id: string;
    readonly name: string;
    /** The complete, labeled speed menu offered by this model/account, including its default. */
    readonly serviceTierOptions: readonly HappyAgentServiceTierChoice[];
    readonly thinkingLevels: readonly HappyAgentThinkingLevel[];
    readonly defaultThinkingLevel: HappyAgentThinkingLevel;
    /** The hard window in tokens; absent for a custom model whose limit is unknown. */
    readonly contextWindow?: number;
    /**
     * The measured conversation size at which the daemon compacts automatically, below the
     * window. Absent when the daemon predates the field or the model has no curated threshold.
     */
    readonly autoCompactWindow?: number;
    /**
     * The exact model name Happy Cloud sends to a team's own endpoint, from
     * the configuration's `wire`. Absent on built-in models.
     */
    readonly wire?: string;
}

export interface HappyAgentModelProvider {
    readonly id: string;
    /** The configured friendly account name; separate from service type and routing ID. */
    readonly name?: string;
    /** The picker section the server puts it in; absent from a server that does not say. */
    readonly group?: HappyAgentProviderGroup;
    /**
     * The canonical kind of service behind this provider, as configured: `"codex"`,
     * `"claude"`, `"grok"`, `"bedrock"`, … Several providers may share one type,
     * each being a separate account with that service.
     */
    readonly type: string;
    readonly models: readonly HappyAgentModel[];
    /**
     * The IDs of this account's models kept out of the pickers. A hidden model
     * still works, and a conversation already on it keeps it; it is just not
     * offered as a choice. A model the daemon does not mark is offered.
     */
    readonly hiddenModels: readonly string[];
    /**
     * Whether the machine will use this provider at all, as its own
     * configuration states it. Stated rather than read back out of
     * `disabledReason`, which also covers a provider that is switched on and
     * simply offers nothing.
     */
    readonly enabled: boolean;
    /**
     * Kept out of the pickers. A hidden account still works — it serves pools,
     * and a conversation already on it keeps running there — it is just not
     * offered as a choice. An older daemon does not report it: false.
     */
    readonly hidden: boolean;
    /**
     * The accounts a pool routes through, by id, in its failover order; absent
     * for an account that is not a pool, and from a daemon too old to say.
     */
    readonly poolMembers?: readonly string[];
    readonly disabledReason?: "not_authenticated" | "not_enabled" | "no_models";
}

export interface HappyAgentModelCatalog {
    readonly defaultModelId: string;
    readonly defaultProviderId: string;
    /** The effort new conversations start with; absent when the catalog came without one. */
    readonly defaultEffort?: HappyAgentThinkingLevel;
    readonly models: readonly HappyAgentModel[];
    readonly providers: readonly HappyAgentModelProvider[];
    /**
     * The access modes this connection offers, when this machine narrows them;
     * every mode when absent. A Windows machine whose sandbox was skipped
     * offers Full access only.
     */
    readonly permissionModes?: readonly HappyAgentPermissionMode[];
}

/**
 * One image sent with a local user turn. A local session has no upload step, so
 * the bytes travel with the message; `data` is base64 without a data-URL prefix.
 */
export interface HappyAgentImageInput {
    readonly mediaType: string;
    readonly data: string;
}

/**
 * A file uploaded to a Happy Cloud conversation, named in a message by its
 * attachment ID. Happy Cloud's addition to the send contract; a Happy Agent
 * daemon has no such block.
 */
export interface HappyCloudFileBlock {
    readonly type: "file";
    readonly attachment: string;
    readonly name: string;
    /**
     * What the upload answered of a picture, so the message draws it before the
     * server holds the message. The server fills these in itself on send.
     */
    readonly kind?: "image";
    readonly width?: number;
    readonly height?: number;
    readonly thumbhash?: string;
}

/**
 * A picture being put on something the host keeps — a bot's face. The host
 * stores encoded bytes and answers with a thumbhash and a URL, so this is the
 * one shape a picture has on its way up: raster bytes in one of the three
 * encodings the host accepts, never an SVG or a data URL.
 */
export interface HappyAgentAvatarImage {
    readonly contentType: "image/png" | "image/jpeg" | "image/webp";
    readonly data: ArrayBuffer;
}

/**
 * What a task, a Happy Space, a channel or a bot wears when it is not a
 * picture: one of the server's tinted icons (`capabilities.entityIcons`),
 * built in or its own artwork (`custom`), in one colour (lower-case
 * `#rrggbb`) and that colour's tone for a dark theme where the server says it;
 * a full-colour icon (`capabilities.entityArt`); or an emoji
 * (`capabilities.entityEmoji`). The server renders and serves its picture;
 * this says what it is, so it is drawn on its tile and the picker can start there.
 */
export type HappyAgentEntityIcon =
    | {
          readonly kind: "icon";
          readonly source: "catalog";
          readonly name: string;
          readonly color: string;
          readonly darkColor?: string;
      }
    | {
          readonly kind: "icon";
          readonly source: "custom";
          readonly color: string;
          readonly darkColor?: string;
      }
    | { readonly kind: "art"; readonly name: string }
    | { readonly kind: "emoji"; readonly emoji: string };

/**
 * The tile an icon is drawn on: a tinted icon's colour, in its dark tone in a
 * dark theme where there is one, or the neutral chip full-colour icons sit
 * on; an emoji is drawn as text in the platform's emoji font on that chip,
 * its server picture never loaded.
 */
export type HappyAgentEntityTile =
    | { readonly color: string; readonly darkColor?: string }
    | "neutral"
    | { readonly emoji: string };

/**
 * An icon being put on something, as its `PUT …/avatar` body says it: a
 * built-in tinted icon by name in a colour, only a colour, which re-tints the
 * custom icon it wears, a full-colour icon by name, or an emoji. The colour is
 * always the light one; the server keeps its dark tone.
 */
export type HappyAgentEntityIconSet =
    | { readonly kind: "icon"; readonly name: string; readonly color: string }
    | { readonly kind: "icon"; readonly color: string }
    | { readonly kind: "art"; readonly name: string }
    | { readonly kind: "emoji"; readonly emoji: string };

// ---------------------------------------------------------------------------
// User-input requests (question prompts)
// ---------------------------------------------------------------------------

export interface HappyAgentUserInputOption {
    readonly label: string;
    readonly description: string;
}

export interface HappyAgentUserInputQuestion {
    readonly id: string;
    readonly header: string;
    readonly question: string;
    readonly multiSelect: boolean;
    readonly required: boolean;
    readonly options: readonly HappyAgentUserInputOption[];
}

export interface HappyAgentUserInputRequest {
    /** The question's own ID, which an answer names. */
    readonly requestId: string;
    /**
     * The `request_user_input` call that asked it, whose transcript row is the
     * question's row. A question from a daemon that predates it, or that no call
     * asked, has no row and carries its own ID here.
     */
    readonly toolCallId: string;
    /** Shared Markdown background the agent gave for the questions; absent when it gave none. */
    readonly context?: string;
    readonly questions: readonly HappyAgentUserInputQuestion[];
}

// ---------------------------------------------------------------------------
// Tasks, goals, subagents, background processes
// ---------------------------------------------------------------------------

export interface HappyAgentTodo {
    readonly id: string;
    readonly subject: string;
    readonly description: string;
    readonly status: HappyAgentTaskStatus;
    readonly activeForm?: string;
    readonly owner?: string;
    readonly blockedBy: readonly string[];
    readonly blocks: readonly string[];
}

export interface HappyAgentGoal {
    readonly objective: string;
    readonly status: HappyAgentGoalStatus;
    readonly createdAt: number;
    readonly updatedAt: number;
}

export interface SubagentSummary {
    readonly id: HappyAgentSessionId;
    readonly parentSessionId: HappyAgentSessionId;
    /** Tool invocation in the parent transcript which created this child session. */
    readonly parentToolCallId?: string;
    readonly description: string;
    readonly taskName?: string;
    readonly modelId: string;
    readonly status: HappyAgentSessionStatus;
    readonly depth: number;
    readonly createdAt: number;
    readonly updatedAt: number;
    readonly activeSince?: number;
    readonly elapsedMs?: number;
    readonly latestText?: string;
    readonly totalTokens?: number;
}

export interface HappyAgentQueuedMessage {
    readonly id: string;
    /** Flattened text of the queued user turn, shown as a preview in the composer. */
    readonly text: string;
}

export interface HappyAgentFileSearchResult {
    /** Basename shown as the primary label in the mention list. */
    readonly fileName: string;
    /** Workspace-relative path inserted into the composer as `@path`. */
    readonly path: string;
}

// ---------------------------------------------------------------------------
// Session usage (token/cost accounting, `/usage`)
// ---------------------------------------------------------------------------

/** Token + cost totals attributed to one model within a session. */
export interface HappyAgentUsageGroup {
    readonly modelId: string;
    readonly providerId: string;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly cacheReadTokens: number;
    readonly cacheWriteTokens: number;
    readonly totalTokens: number;
    /** Reasoning tokens when the provider reports an exact breakdown. */
    readonly reasoningTokens?: number;
    /** Total US-dollar cost for this group. */
    readonly cost: number;
}

/** Approximate context-window occupancy for the session's current model. */
export interface HappyAgentUsageContext {
    readonly modelId?: string;
    readonly providerId: string;
    readonly totalTokens: number;
    readonly contextWindow?: number | null;
    /** True when the count is estimated rather than provider-reported. */
    readonly approximate: boolean;
}

/**
 * How much room is left in the model's context window. Phrased as remaining
 * rather than consumed because the question being asked is "how much longer can
 * this conversation go", and a total answers that only after arithmetic.
 *
 * Only exists when the model declares a window; a model that does not is not
 * reported as full, or as empty, but not reported at all.
 */
/**
 * Where a Happy Cloud conversation's shell, file and git tools run: nothing,
 * or the one computer the agent joined. `label` is the computer's name;
 * `online` is absent until the server has said.
 */
export type HappyAgentCompute =
    | { readonly kind: "none" }
    | {
          readonly kind: "computer";
          readonly computerId: string;
          readonly label?: string;
          readonly online?: boolean;
      }
    | {
          readonly kind: "computer";
          readonly computerId: string;
          readonly label?: string;
          readonly online?: boolean;
      };

/**
 * The Happy Cloud repository a task's agent attached, and how its checkout
 * went. The agent attaches it itself; the person only sees it.
 */
export interface HappyAgentRepositoryBinding {
    readonly repositoryId: string;
    /** The repository's name when it was attached. */
    readonly name: string;
    readonly branch: string;
    readonly checkout: "pending" | "ready" | "failed";
    /** Why the checkout failed, in words for a person. */
    readonly error?: string;
}

export interface HappyAgentContextGauge {
    readonly usedTokens: number;
    readonly remainingTokens: number;
    readonly totalTokens: number;
    /** Remaining share of the window, 0–1. */
    readonly remainingFraction: number;
    /**
     * Tokens at which the daemon compacts the conversation on its own, when the model
     * publishes that point. The meter draws its notch and takes colour from this, not from a
     * fixed share of the window.
     */
    readonly compactTokens?: number;
    /** True when the underlying token count is estimated, not provider-reported. */
    readonly approximate: boolean;
    /** False until the provider reports the active conversation's token count. */
    readonly measured?: boolean;
}

/** One provider rate-limit window (five-hour or weekly) with reset timing. */
export interface HappyAgentUsageQuotaWindow {
    readonly kind: "fiveHour" | "weekly";
    readonly usedPercent: number;
    /** Epoch millis when the window resets. */
    readonly resetsAt: number;
}

/** Provider-level quota for a session, with any reported rate-limit windows. */
export interface HappyAgentUsageQuota {
    readonly providerId: string;
    readonly providerName?: string;
    readonly providerType?: string;
    readonly windows: readonly HappyAgentUsageQuotaWindow[];
}

/**
 * Aggregate usage snapshot for a session (`/usage`). Read on demand and polled
 * while its panel is visible: there is no realtime usage event, so this is the
 * secondary-surface polling case, never durable snapshot state.
 */
export interface HappyAgentSessionUsage {
    readonly currentProviderId: string;
    readonly groups: readonly HappyAgentUsageGroup[];
    readonly totalTokens: number;
    readonly totalCost: number;
    readonly context?: HappyAgentUsageContext;
    readonly quotas: readonly HappyAgentUsageQuota[];
}

export interface HappyAgentBackgroundProcess {
    readonly id: number;
    readonly command: string;
    readonly commandState?: "omitted" | "loading" | "failed";
    readonly cwd: string;
    /** An exited process stays listed as a record of what ran. */
    readonly status: "running" | "exited";
    /** Absent while running, and after a kill that produced no code. */
    readonly exitCode?: number;
    readonly startedAt?: number;
    readonly endedAt?: number;
}

// ---------------------------------------------------------------------------
// Projects and worktrees
// ---------------------------------------------------------------------------

/**
 * The picture that stands for a project in a list. The daemon derives it from the
 * repository or its hosting provider, so `url` is already a fetchable image the
 * renderer can put straight into an `<img>`; `width`/`height` are the intrinsic
 * pixel size so a row can reserve its box before the bytes arrive.
 */
export interface HappyAgentProjectAvatar {
    readonly url: string;
    readonly width: number;
    readonly height: number;
}

/** Repository Happy Agent manages for a project it cloned rather than adopted from disk. */
export type HappyAgentProjectRemoteSource =
    | { readonly kind: "github"; readonly repository: string }
    | { readonly kind: "git"; readonly url: string };

/**
 * One directory the daemon has adopted as a durable project. This — not the raw
 * working directory — is what the workspace lists: it carries a name the daemon
 * derived from the git remote (or the user renamed) and a picture, and it keeps
 * a stable id across restarts, so a project is addressable without hashing a path.
 */
export interface HappyAgentProject {
    readonly id: HappyAgentProjectId;
    readonly name: string;
    /**
     * Fractional index the host sorts projects by, ascending then by id. It is
     * opaque: compare it, never parse it, and only the host mints new values.
     */
    readonly orderKey: string;
    /** Canonical absolute path of the project root. */
    readonly path: string;
    /** Presentation path (home-relative when the daemon's host supplied one). */
    readonly displayPath: string;
    /** `home` is the catch-all project for sessions started outside any repository. */
    readonly kind: "regular" | "home";
    /** Whether the daemon has finished deriving the project's name and picture. */
    readonly status: "initializing" | "ready" | "failed";
    /** Whether the project directory still exists once initialization has completed. */
    readonly presence: "present" | "missing";
    /** The daemon's bounded reason when a managed project could not be prepared. */
    readonly error?: string;
    /** Repository source for a project whose checkout Happy Agent owns. */
    readonly remoteSource?: HappyAgentProjectRemoteSource;
    readonly avatar?: HappyAgentProjectAvatar;
    /** Current changed-file total for this checkout, omitted until Git state is available. */
    /** Explicit scan state; unavailable totals must not look like a clean checkout. */
    readonly changesStatus?: "loading" | "ready" | "stale" | "unavailable";
    readonly changedFiles?: number;
    /** Aggregate textual diff against HEAD, omitted until Git state is available. */
    readonly addedLines?: number;
    readonly deletedLines?: number;
    readonly changes?: readonly HappyAgentGitChangedFile[];
}

/**
 * Where the host runs a session started in a project, when the project itself
 * decides. `local` is the machine the host is on; `docker` is a container built
 * from `image` with the checkout mounted inside it.
 *
 * A project that states neither is represented by the absence of this value
 * rather than by a third member: "nothing stated" is not a place work runs, it
 * is the host's own configuration deciding, and giving it a name here would let
 * a surface claim the machine when the host may well have said a container.
 */
export type HappyAgentProjectCompute =
    | { readonly type: "local" }
    | { readonly type: "docker"; readonly image: string };

/**
 * What one project says about the workspaces cut from it, exactly as the host
 * holds it: where their sessions run, what a new checkout runs to set itself
 * up, and what its first agent is told.
 *
 * It is read on its own rather than carried on the project row because the live
 * catalog the workspace list is built from does not describe it at all: a row
 * that carried it would have it only on the reads that happen to come from the
 * host's own project read, and lose it again on the next live publish.
 */
export interface HappyAgentProjectSettingsState {
    readonly projectId: HappyAgentProjectId;
    /** Absent when the project states nothing and the host's configuration decides. */
    readonly compute?: HappyAgentProjectCompute;
    /**
     * How many times this project's choice has changed. The host builds a
     * container's name out of it, so a change is what retires the container the
     * previous choice built instead of reusing it.
     */
    readonly generation: number;
    /**
     * The shell commands a new workspace runs, in order, once its checkout
     * exists — as the host last read them from the project's own `happy.toml`.
     * The file is the source of truth; Happy shows the list and never writes it.
     */
    readonly setupCommands: readonly string[];
    /**
     * What Happy sends as the first message to the first agent in every new
     * workspace of this project. Absent when the project says nothing.
     */
    readonly initialPrompt?: string;
}

/**
 * The settings a project accepts new values for, written together: the host
 * replaces them as one, so whoever changes one field carries the other along.
 */
export interface HappyAgentProjectSettingsInput {
    readonly compute?: HappyAgentProjectCompute;
    readonly initialPrompt?: string;
}

/**
 * One git worktree the daemon created inside a project. Sessions started in it
 * belong to the project but list under the worktree, so parallel work on separate
 * branches reads as separate groups rather than as unrelated directories.
 */
export interface HappyAgentWorktree {
    readonly id: HappyAgentWorktreeId;
    readonly projectId: HappyAgentProjectId;
    readonly name: string;
    /** The agent that created this worktree, or null for one a person made. */
    readonly creatorAgentId: string | null;
    /** Fractional index the host sorts a project's worktrees by. */
    readonly orderKey: string;
    readonly path: string;
    readonly displayPath: string;
    readonly status: "initializing" | "ready" | "failed" | "archiving" | "archived";
    /**
     * Whether the checkout this worktree names is still on disk. The host
     * watches for it, so a directory removed outside Happy turns a listed
     * worktree `missing` without anything being asked of it.
     */
    readonly presence: "present" | "missing";
    /**
     * Why the host could not prepare or remove this checkout, when it says. The
     * reason is part of the worktree's durable record rather than of the request
     * that produced it, so it outlives the window that asked for the checkout.
     */
    readonly error?: string;
    /** Current changed-file total for this checkout, omitted until Git state is available. */
    /** Explicit scan state; unavailable totals must not look like a clean checkout. */
    readonly changesStatus?: "loading" | "ready" | "stale" | "unavailable";
    readonly changedFiles?: number;
    /** Aggregate textual diff against HEAD, omitted until Git state is available. */
    readonly addedLines?: number;
    readonly deletedLines?: number;
    readonly changes?: readonly HappyAgentGitChangedFile[];
}

/** One current working-tree change, reconciled from Git after each watcher hint. */
export interface HappyAgentGitChangedFile {
    readonly path: string;
    /** Original repository path when Git reports a rename or copy. */
    readonly previousPath?: string;
    /** Comparison revision retained by the live Git watcher. */
    readonly baseRevision?: string;
    readonly status: "added" | "deleted" | "modified" | "renamed" | "untracked";
    /** Lightweight disk identity used to reload an open file after a Git watcher hint. */
    readonly revision: string;
    /** Lines this file gained and lost against HEAD; absent when it is binary. */
    readonly addedLines?: number;
    readonly deletedLines?: number;
}

/** Current working-tree text loaded for an ordinary workspace-file tab. */
export interface HappyAgentWorkspaceFileDocument {
    readonly path: string;
    readonly content: string;
    /** SHA-256 identity returned by Happy Agent and required for a conflict-safe save. */
    readonly hash: string;
    /**
     * Set on a changed file's diff tab when the server cannot give the old side
     * to compare against: the file is shown as it is now, and this says why.
     */
    readonly diffUnavailable?: string;
}

/**
 * One workspace file's bytes, loaded to be shown rather than edited. `content`
 * is base64 so the transport stays JSON; the surface turns it into an object URL
 * of `contentType` and hands that to an `<img>`, `<video>`, or `<audio>`.
 */
export interface HappyAgentWorkspaceFileBytes {
    readonly path: string;
    /** Media type implied by the file's extension, or `application/octet-stream`. */
    readonly contentType: string;
    /**
     * Where the bytes are, rather than the bytes themselves. A picture element
     * wants a source it can fetch: handing it the file inline makes the whole
     * file resident in the document, decoded from base64 before anything is
     * shown, and denies a video the range requests it seeks with.
     */
    readonly url: string;
    readonly size: number;
    readonly hash: string;
}

/** HEAD and working-tree text loaded for one changed-file diff tab. */
export interface HappyAgentChangedFileDocument {
    readonly path: string;
    readonly oldPath: string;
    readonly oldContent: string;
    readonly newContent: string;
    /** Working-tree identity, absent only when the file is deleted. */
    readonly hash?: string;
    /**
     * Compact identity of the base content used by the diff. When the revision
     * response supplies only bytes, the state layer derives it locally.
     */
    readonly oldHash?: string;
}

/** Everything the workspace list needs to group sessions: the projects and their worktrees. */
export interface HappyAgentProjectCatalog {
    readonly projects: readonly HappyAgentProject[];
    readonly worktrees: readonly HappyAgentWorktree[];
    /** Every active bot, in the order the host keeps them. */
    readonly bots: readonly HappyAgentBot[];
    /** The server's Chief of Staff, or null while it has none. */
    readonly chiefOfStaff: HappyAgentChiefOfStaff | null;
    /**
     * Every task the host holds, oldest first, archived ones included. Each
     * carries the reader's membership when they have joined it; the reader's
     * own list is these, sorted by that membership.
     */
    readonly tasks: readonly HappyAgentTask[];
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export interface HappyAgentSessionSummary {
    readonly id: HappyAgentSessionId;
    /** Epoch milliseconds when the host archived it; absent while active. */
    readonly archivedAt?: number;
    /** The project containing this code chat. */
    readonly projectId: HappyAgentProjectId;
    /** Set when the chat belongs to one of the project's workspaces. */
    readonly worktreeId?: HappyAgentWorktreeId;
    /**
     * Fractional index the host sorts sessions by within their own group.
     *
     * Absent for a session the host has not placed in an order yet, which is an
     * ordinary state for one that has just been created. It says nothing about
     * whose chat this is; `parentSessionId` answers that.
     */
    readonly orderKey?: string;
    /**
     * The chat that started this one, for a subagent. Absent for a top-level
     * chat.
     *
     * This is the whole of what makes a chat someone else's: it syncs and can be
     * opened by id, but its runner owns its input and it never takes a row of
     * its own. The host states it from the moment the agent exists, so nothing
     * has to infer it from a missing order or a missing row.
     */
    readonly parentSessionId?: HappyAgentSessionId;
    /** Canonical absolute working directory. */
    readonly cwd: string;
    /** Original Happy Agent path retained for presentation when it differs from `cwd`. */
    readonly displayCwd: string;
    readonly providerId: string;
    readonly modelId: string;
    readonly permissionMode: HappyAgentPermissionMode;
    readonly effort?: HappyAgentThinkingLevel;
    readonly serviceTier?: HappyAgentServiceTier;
    readonly status: HappyAgentSessionStatus;
    /**
     * How many agents this session delegated to are running right now. Work it
     * handed to a child is still this session's work, so a row, tab, or group
     * counts it as live even after the session's own turn has ended.
     */
    readonly activeSubagentCount: number;
    /** Present when the catalog carries interactive child conversations. */
    readonly subtaskActivity?: HappyAgentSubtaskActivity;
    /** Present while the agent is inside a scheduled `wait`/`wait_until`. */
    readonly wait?: HappyAgentSessionWait;
    /** Whether the agent's run is stopped on a question only the person can answer. */
    readonly pendingQuestion: boolean;
    /** Why this chat is waiting for the person, as durably tracked by Happy Agent. */
    readonly unreadReason?: "attention_needed" | "turn_finished";
    /** When the host marked it unread, in epoch milliseconds; a later mark is a new one. */
    readonly unreadSince?: number;
    /** How many messages are unread, when the daemon counts them; capped at 100. */
    readonly unreadCount?: number;
    /** A teammate's message named the reader in what is unread. */
    readonly unreadMentioned?: true;
    /** The conversation, of this one's task, holding the oldest mention of the reader left unread. */
    readonly unreadMentionAgentId?: string;
    /** The line the agent last wrote about where its work stands, with `set_status`. */
    readonly statusLine?: HappyAgentStatusLine;
    /** The start of an unsent composer draft, on one line; absent while there is none. */
    readonly draftPreview?: string;
    readonly title?: string;
    readonly recap?: string;
    /** Chronological sort key: when the session was first created. */
    readonly createdAt: number;
    readonly updatedAt: number;
    readonly lastMessageAt?: number;
    /** The agent's last important activity, its latest person message or status update. */
    readonly lastActivityAt?: number;
}

export interface HappyAgentSession {
    readonly id: HappyAgentSessionId;
    readonly scope: HappyAgentSessionScope;
    /** Fractional index this session sorts by; absent for a subagent (see `HappyAgentSessionSummary`). */
    readonly orderKey?: string;
    readonly cwd: string;
    readonly displayCwd: string;
    readonly providerId: string;
    readonly modelId: string;
    readonly models: readonly HappyAgentModel[];
    readonly effort?: HappyAgentThinkingLevel;
    readonly serviceTier?: HappyAgentServiceTier;
    readonly permissionMode: HappyAgentPermissionMode;
    readonly modelLocked: boolean;
    readonly status: HappyAgentSessionStatus;
    readonly title?: string;
    readonly recap?: string;
    /**
     * Steering messages queued to submit after the current tool call. Non-internal
     * user turns the runner has accepted but not yet started; the composer previews
     * them so a person sees what will be sent next (and can flush early with esc).
     */
    readonly queuedMessages: readonly HappyAgentQueuedMessage[];
    readonly pendingUserInputs: readonly HappyAgentUserInputRequest[];
    readonly goal?: HappyAgentGoal;
    readonly tasks: readonly HappyAgentTodo[];
    readonly subagents: readonly SubagentSummary[];
    readonly backgroundProcesses: readonly HappyAgentBackgroundProcess[];
    readonly createdAt: number;
    readonly updatedAt: number;
}

/** One slash command the selected Happy Agent currently offers for this session. */
export interface HappyAgentSlashCommand {
    /** The command without its leading slash. */
    readonly name: string;
    readonly description: string;
    readonly hasArguments: boolean;
    /** Presentation category supplied by the owning agent module. */
    readonly kind?: string;
}

// ---------------------------------------------------------------------------
// Menus (pickers derived from catalog + current session selection)
// ---------------------------------------------------------------------------

export interface HappyAgentModelOption {
    readonly providerId: string;
    /** The configured friendly account name, when supplied by the catalog. */
    readonly providerName?: string;
    /** The picker section the server puts its provider in, when it says. */
    readonly group?: HappyAgentProviderGroup;
    readonly modelId: string;
    readonly name: string;
    readonly disabled: boolean;
    readonly current: boolean;
    /** The configured service type of the provider, shared by every account of that service. */
    readonly providerType: string;
    /** Every reasoning level this model supports, least to most; empty when it has none. */
    readonly efforts: readonly HappyAgentModelEffortOption[];
    readonly defaultEffort: HappyAgentThinkingLevel;
    /** The effort last chosen for this model on this provider, when one is remembered. */
    readonly rememberedEffort?: HappyAgentThinkingLevel;
    /** Whether this account offers the model at Ultrafast; absent when it cannot be picked. */
    readonly ultrafast?: true;
    /** The accounts this provider routes through when it is a pool, in failover order. */
    readonly poolMembers?: readonly HappyAgentPoolMember[];
}

/** One account a pool routes through, named as the catalog names it. Hidden ones included. */
export interface HappyAgentPoolMember {
    readonly providerId: string;
    /** The configured friendly account name, when supplied by the catalog. */
    readonly providerName?: string;
}

/** Looks up the effort last chosen for one model on one provider. */
export type HappyAgentModelEffortRemembered = (
    providerId: string,
    modelId: string,
) => HappyAgentThinkingLevel | undefined;

export interface HappyAgentModelEffortOption {
    readonly level: HappyAgentThinkingLevel;
    readonly label: string;
}

export interface HappyAgentEffortOption {
    readonly level: HappyAgentThinkingLevel;
    readonly label: string;
    readonly current: boolean;
    readonly isDefault: boolean;
}

export interface HappyAgentPermissionModeOption {
    readonly mode: HappyAgentPermissionMode;
    readonly label: string;
    readonly current: boolean;
}

export interface HappyAgentServiceTierChoice {
    readonly id: HappyAgentServiceTier | null;
    readonly label: string;
}

export interface HappyAgentServiceTierOption {
    readonly tier: HappyAgentServiceTier | null;
    readonly label: string;
    readonly current: boolean;
}

export interface HappyAgentMenusSnapshot {
    readonly modelOptions: readonly HappyAgentModelOption[];
    readonly effortOptions: readonly HappyAgentEffortOption[];
    readonly permissionModeOptions: readonly HappyAgentPermissionModeOption[];
    readonly serviceTierOptions: readonly HappyAgentServiceTierOption[];
    readonly currentProviderId: string;
    readonly currentModelId: string;
    /** Whether the selection's account is one the pickers offer, and if not, why. */
    readonly currentAccount: HappyAgentCurrentAccount;
    /**
     * The selected model, described as a picker row would describe it. Present
     * whenever the catalog still names the model, including on a hidden or
     * switched-off account, whose rows `modelOptions` does not list.
     */
    readonly currentOption?: HappyAgentModelOption;
    readonly currentEffort?: HappyAgentThinkingLevel;
    readonly currentPermissionMode: HappyAgentPermissionMode;
    readonly currentServiceTier?: HappyAgentServiceTier;
}

/**
 * How the account a selection names stands in the catalog.
 *
 * - `available`: offered in the pickers.
 * - `hidden`: still works and stays selected, but is not offered.
 * - `disabled`: configured but switched off; nothing is routed to it.
 * - `missing`: no longer configured on this machine at all.
 */
export type HappyAgentCurrentAccount = "available" | "hidden" | "disabled" | "missing";

/**
 * Where a conversation is being read, as its fixed point rather than a pixel
 * offset. A reader at the newest message is held by the bottom and stays there
 * as more arrives. A reader who scrolled up is held by one transcript row: the
 * point `offset` px into that row keeps its place in the viewport, whatever the
 * rows above it measure at the width it is reopened at.
 */
export type HappyAgentScrollPosition =
    | { readonly type: "bottom" }
    | {
          readonly type: "row";
          /** The transcript row's list key. */
          readonly rowKey: string;
          /** Summary row used if the saved execution row has folded away. */
          readonly fallbackRowKey?: string;
          readonly offset: number;
          /** Distance from the viewport's lower edge; absent in older saved positions. */
          readonly viewportInset?: number;
          /** Viewport height when this point was saved, before any hidden resize. */
          readonly viewportHeight?: number;
          /** Leading space held while opening a row in a short transcript. */
          readonly leadingInset?: number;
      };

/** One physical child of a checkout directory. Symlinks are file-like leaves. */
export interface HappyAgentWorkspaceFileTreeEntry {
    readonly kind: "directory" | "file";
    readonly name: string;
    readonly path: string;
    /** In bytes. Only a task's Context says it. */
    readonly size?: number;
    /** When it last changed, in epoch milliseconds. Only a task's Context says it. */
    readonly modified?: number;
}

/** One bounded page read from a checkout directory. */
export interface HappyAgentWorkspaceFileTreePage {
    readonly entries: readonly HappyAgentWorkspaceFileTreeEntry[];
    readonly nextCursor?: string;
}

/**
 * Why a checkout's files cannot be listed at all, as opposed to one read that
 * failed: a Happy Cloud conversation with no compute attached has no folder to
 * list yet, one whose compute is offline has no machine to read it from, a
 * server without the route never will, and a checkout the host says is not
 * there (still being created, failed, removed, or gone from disk) has no folder.
 */
export type HappyAgentWorkspaceFilesUnavailable =
    | "noCompute"
    | "computeOffline"
    | "unsupported"
    | "checkoutUnavailable";

/** What reading one checkout directory answered. */
export type HappyAgentWorkspaceFileTreeRead =
    | { readonly kind: "page"; readonly page: HappyAgentWorkspaceFileTreePage }
    | { readonly kind: "unavailable"; readonly reason: HappyAgentWorkspaceFilesUnavailable }
    /** A folder of a task's Context that is not there any more, or is a file now. */
    | { readonly kind: "gone" };

/**
 * The materialized part of one checkout directory. A directory enters this map
 * when the root opens or pointer, keyboard, or disclosure intent warms it;
 * untouched descendants remain names in their parent and cost no transport work.
 */
export interface HappyAgentWorkspaceFileTreeDirectory {
    readonly entries: readonly HappyAgentWorkspaceFileTreeEntry[];
    /** The last page failed; closing and reopening the directory retries it. */
    readonly error?: boolean;
    readonly loading: boolean;
    /** What is loading is a second look at a listing already shown, which stands meanwhile. */
    readonly refreshing?: boolean;
    readonly nextCursor?: string;
}

/** The lazily materialized all-files tree, keyed by directory path; `""` is the root. */
export interface HappyAgentWorkspaceFiles {
    readonly directories: ReadonlyMap<string, HappyAgentWorkspaceFileTreeDirectory>;
    /** Present when nothing can be listed; the directories are empty then. */
    readonly unavailable?: HappyAgentWorkspaceFilesUnavailable;
}

/** One application a project directory can be opened in. */
export interface HappyAgentOpenInTarget {
    readonly id: string;
    readonly label: string;
    /**
     * The application's own icon as an image URL supplied by the host — the
     * picture of the thing being launched, not a glyph from our vocabulary.
     * Absent when the host has no artwork for it.
     */
    readonly iconUrl?: string;
}

/**
 * The applications a host offers, with the one opened most recently. The recent
 * application belongs to the same answer because a control that wears the
 * last-used one has to know it before it can draw itself.
 *
 * It arrives whole rather than as an id into `targets`, and is not required to
 * appear there: the host remembers what the reader chose, while `targets` is a
 * fresh prediction that costs a process launch per application and is therefore
 * still empty for the first moments after a reload. Carrying the label and the
 * icon means the control is correct from the first frame instead of blank until
 * detection finishes.
 */
export interface HappyAgentOpenInTargets {
    readonly targets: readonly HappyAgentOpenInTarget[];
    readonly recent?: HappyAgentOpenInTarget;
}

/** Current model/effort/permission/tier selection used to derive menu options. */
export interface HappyAgentSelection {
    readonly providerId: string;
    readonly modelId: string;
    readonly effort?: HappyAgentThinkingLevel;
    readonly permissionMode: HappyAgentPermissionMode;
    readonly serviceTier?: HappyAgentServiceTier;
}

// ---------------------------------------------------------------------------
// Action inputs
// ---------------------------------------------------------------------------

export interface HappyAgentSessionCreateInput {
    readonly cwd: string;
    /** Files the session under one of the project's worktrees rather than its root. */
    readonly worktreeId?: HappyAgentWorktreeId;
    readonly providerId?: string;
    readonly modelId?: string;
    readonly effort?: HappyAgentThinkingLevel;
    readonly serviceTier?: HappyAgentServiceTier;
    readonly permissionMode?: HappyAgentPermissionMode;
}

export interface HappyAgentModelSelection {
    readonly providerId?: string;
    readonly modelId: string;
    readonly effort?: HappyAgentThinkingLevel;
}

/**
 * The route a failed turn continues on: an account and model the live catalog
 * offers, as the model picker lists them. The daemon keeps the failed
 * attempt's effort when the model supports it, so none is chosen here.
 */
export interface HappyAgentFailureSwitchTarget {
    readonly providerId: string;
    readonly modelId: string;
}

export interface HappyAgentUserInputAnswers {
    readonly requestId: string;
    readonly answers: Readonly<Record<string, readonly string[]>>;
}

/**
 * A question the daemon has authoritatively recorded as answered.
 *
 * Pending questions live on the session. Resolved questions leave that list,
 * so the inbox is the durable source that lets their original transcript row
 * remain visible after resolution.
 */
export interface HappyAgentAnsweredUserInput {
    readonly requestId: string;
    /** The call that asked it; see `HappyAgentUserInputRequest.toolCallId`. */
    readonly toolCallId: string;
    /** Shared Markdown background the agent gave for the questions; absent when it gave none. */
    readonly context?: string;
    readonly questions: readonly HappyAgentUserInputQuestion[];
    readonly answers: Readonly<Record<string, readonly string[]>>;
    readonly createdAt: number;
    readonly resolvedAt: number;
}

// ---------------------------------------------------------------------------
// Inbox
// ---------------------------------------------------------------------------

declare const happyAgentInboxItemIdBrand: unique symbol;

/**
 * Branded identity of one question an agent asked. It is the session and the
 * request together, because a request id is only unique inside its session.
 */
export type HappyAgentInboxItemId = string & { readonly [happyAgentInboxItemIdBrand]: true };

export type HappyAgentInboxItemStatus = "pending" | "answered";

/** One agent question waiting on the person, or the answer they already gave. */
export interface HappyAgentInboxItem {
    readonly id: HappyAgentInboxItemId;
    readonly sessionId: HappyAgentSessionId;
    readonly requestId: string;
    /** Absent only while the inbox has not yet resolved the asking session's catalog entry. */
    readonly scope?: HappyAgentSessionScope;
    /** The asking session's title, when it has earned one. */
    readonly sessionTitle?: string;
    /** Shared Markdown background the agent gave for the questions; absent when it gave none. */
    readonly context?: string;
    readonly questions: readonly HappyAgentUserInputQuestion[];
    readonly status: HappyAgentInboxItemStatus;
    /** Chosen option labels by question id; present once answered. */
    readonly answers?: Readonly<Record<string, readonly string[]>>;
    readonly createdAt: number;
    readonly resolvedAt?: number;
}
