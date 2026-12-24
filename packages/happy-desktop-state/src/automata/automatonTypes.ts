import type {
    HappyAgentActivityOutcome,
    HappyAgentActivityState,
    HappyAgentActivityStatus,
} from "../activities/activityTypes.js";
import type { HappyAgentProviderTokenCounts } from "../happyAgent/happyAgentProviderUsageStore.js";
import type {
    HappyAgentEntityIcon,
    HappyAgentThinkingLevel,
} from "../happyAgent/happyAgentTypes.js";
import type { HappyAgentServiceTier } from "../happyAgentServiceTier.js";
import type { UserError } from "../types.js";
import type { HappyAgentCanvasStore } from "./canvasTypes.js";

declare const happyAgentAutomatonIdBrand: unique symbol;

/** An automaton's id, as the server minted it or this client named it: a CUID2. */
export type HappyAgentAutomatonId = string & { readonly [happyAgentAutomatonIdBrand]: true };

/**
 * Where an automaton stands, as its agents last wrote it. It has the states,
 * outcomes, and pill words an activity has: `completed` comes with an outcome
 * and anything else with none.
 */
export interface HappyAgentAutomatonStatus {
    readonly state: HappyAgentActivityState;
    /** `null` unless `completed`. */
    readonly outcome: HappyAgentActivityOutcome | null;
    readonly title: string;
    /** One sentence about where it stands. */
    readonly summary: string;
    /** The agent's own words and glyph for the pill; presentation only. */
    readonly status: HappyAgentActivityStatus | null;
    readonly updatedAt: number;
    /** The agent that wrote it last; `null` for the status it was created with. */
    readonly agentId: string | null;
}

/**
 * The model an automaton runs on: one of its settings, which wins over any
 * model a message to its agent names, and applies from its agent's next run.
 */
export interface HappyAgentAutomatonModel {
    readonly providerId: string;
    readonly modelId: string;
    readonly effort: HappyAgentThinkingLevel;
    /** `null` for the account's default tier. */
    readonly serviceTier: HappyAgentServiceTier | null;
}

/**
 * Who on the server may see an automaton: everyone, or only the people
 * named. Only the Chief of Staff changes it (`set_automaton_audience`).
 */
export type HappyAgentAutomatonAudience =
    | { readonly kind: "everyone" }
    | { readonly kind: "users"; readonly userIds: readonly string[] };

/**
 * An automaton: an agent with a bot's identity. Its chat is its root agent's
 * own conversation, shown with only people's messages and its replies.
 */
export interface HappyAgentAutomaton {
    readonly id: HappyAgentAutomatonId;
    readonly name: string;
    readonly username: string;
    /**
     * Its picture, served from its own avatar route, and which icon it is when
     * it is one (`capabilities.entityAvatarsEverywhere`); `null` while it has none.
     */
    readonly avatar: {
        readonly url: string;
        readonly thumbhash: string;
        readonly icon?: HappyAgentEntityIcon;
    } | null;
    /** Whether the reader may change its picture (`capabilities.entityCanEdit`); absent from older servers. */
    readonly canEdit?: boolean;
    /** Whether the reader may change its name; absent from older servers. */
    readonly canRename?: boolean;
    /** Its root agent, whose conversation is its chat. */
    readonly agentId: string;
    /** The ids of the subtasks its root agent delegated to, archived ones included. */
    readonly subtaskIds: readonly string[];
    readonly createdByUserId: string | null;
    /** The person it belongs to; `null` for one nobody owns. */
    readonly owner: string | null;
    /** Who may see it; `users` keeps it from everyone else on the server. */
    readonly audience: HappyAgentAutomatonAudience;
    readonly status: HappyAgentAutomatonStatus;
    readonly model: HappyAgentAutomatonModel;
    /**
     * Its standing instructions, which it runs with every turn and can
     * rewrite itself; `null` while it has none.
     */
    readonly instructions: string | null;
    /**
     * Since when a person's message waits for its reply: set when one
     * arrives, cleared by its next `automaton_reply`, an empty one included;
     * `null` while nothing waits.
     */
    readonly replyPending: { readonly since: number } | null;
    /**
     * New on every write. Compared for equality only, never parsed or ordered;
     * sent back as `If-Match` on a rename or an archive.
     */
    readonly version: string;
    readonly createdAt: number;
    readonly updatedAt: number;
    /** `null` while it is in use. */
    readonly archivedAt: number | null;
    /** Whether the reader may share it with other people (`POST /v0/shares`); false when the server does not say. */
    readonly canShare: boolean;
}

/** The most UTF-8 bytes an automaton's instructions may take. */
export const HAPPY_AGENT_AUTOMATON_INSTRUCTIONS_MAX_BYTES = 32 * 1024;

/**
 * An automaton's settings while the reader has them open: its name and its
 * instructions. A draft is `null` until the reader edits it, and the field
 * shows the automaton's own value meanwhile, so a rewrite it makes itself
 * reaches an open, untouched editor.
 */
export interface HappyAgentAutomatonSettingsSnapshot {
    readonly automatonId: HappyAgentAutomatonId;
    readonly nameDraft: string | null;
    readonly instructionsDraft: string | null;
    /** True while the server is being told; the editor stays up and inert. */
    readonly submitting: boolean;
    /** Why the last save was refused, in the server's words. */
    readonly error: UserError | null;
}

/**
 * Whether this server keeps automata: not known until the list has been read,
 * and `unsupported` for one that has no automata route.
 */
export type HappyAgentAutomataAvailability = "unknown" | "available" | "unsupported";

export interface HappyAgentAutomataSnapshot {
    readonly availability: HappyAgentAutomataAvailability;
    /**
     * Every automaton, archived ones included, oldest first as the server
     * lists them. An entry keeps its object while its version is unchanged.
     */
    readonly automata: readonly HappyAgentAutomaton[];
    /** The first read has not answered yet. */
    readonly loading: boolean;
    /** The last read that failed, until the next one succeeds. */
    readonly error: UserError | null;
    /** The automata whose chat panel the reader folded away; every other one is open. */
    readonly chatsClosed: ReadonlySet<HappyAgentAutomatonId>;
    /**
     * A model change on its way, by automaton: shown in place of the
     * automaton's own until the server answers.
     */
    readonly modelsPending: ReadonlyMap<HappyAgentAutomatonId, HappyAgentAutomatonModel>;
    /** The last model change the server refused, by automaton, until the next one. */
    readonly modelErrors: ReadonlyMap<HappyAgentAutomatonId, UserError>;
    /** The settings the reader has open, if any. */
    readonly settings: HappyAgentAutomatonSettingsSnapshot | null;
    /**
     * A reply this window awaits since it sent a message, by automaton, until
     * the server's automaton changes and says itself whether one waits.
     */
    readonly repliesAwaited: ReadonlyMap<
        HappyAgentAutomatonId,
        { readonly since: number; readonly version: string }
    >;
    /**
     * The automata this window held that the server has since hidden from the
     * reader, such as one whose audience no longer names them, until it shows
     * them again. Their screen says the reader no longer has access.
     */
    readonly hidden: ReadonlySet<HappyAgentAutomatonId>;
    /** The automata whose stop the server has not answered yet. */
    readonly stopping: ReadonlySet<HappyAgentAutomatonId>;
    /** The last stop the server refused, by automaton, until the next one. */
    readonly stopErrors: ReadonlyMap<HappyAgentAutomatonId, UserError>;
}

/** Since when an automaton's reply is awaited: the server's word, else this window's own send. */
export function happyAgentAutomatonReplyPending(
    snapshot: HappyAgentAutomataSnapshot,
    automaton: HappyAgentAutomaton,
): { readonly since: number } | null {
    if (automaton.replyPending) return automaton.replyPending;
    const awaited = snapshot.repliesAwaited.get(automaton.id);
    return awaited?.version === automaton.version ? { since: awaited.since } : null;
}

/**
 * One server's automata, followed live while anything subscribes. Only the
 * Chief of Staff makes them; a new one arrives as `automaton.created`, one
 * the reader may now see as `automaton.shown`, and one they may no longer
 * see leaves as `automaton.hidden` or on any automaton route's `404`.
 */
export interface HappyAgentAutomataStore {
    get(): HappyAgentAutomataSnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens or folds away one automaton's chat panel, for this window. */
    chatOpenUpdate(automatonId: HappyAgentAutomatonId, open: boolean): void;
    /**
     * Changes the model an automaton runs on. Shown at once in
     * `modelsPending`; a refusal lands in `modelErrors` with the server's words.
     */
    modelUpdate(automatonId: HappyAgentAutomatonId, model: HappyAgentAutomatonModel): void;
    /** Opens an automaton's settings, its name and instructions, in the editor. */
    settingsOpen(automatonId: HappyAgentAutomatonId): void;
    settingsNameUpdate(name: string): void;
    settingsInstructionsUpdate(instructions: string): void;
    settingsCancel(): void;
    /**
     * Saves what the reader changed and closes the editor; a refusal keeps it
     * open with the server's words in `settings.error`.
     */
    settingsSubmit(): void;
    /** Renames an automaton, as the icon picker's name field does; refusals show as the list's error. */
    automatonRename(automatonId: HappyAgentAutomatonId, name: string): void;
    /**
     * Stops everything the automaton's tree is running: its root agent and
     * every subtask and helper under it. Shown at once in `stopping`; a
     * refusal lands in `stopErrors` with the server's words.
     */
    runStop(automatonId: HappyAgentAutomatonId): void;
    /** Shows a reply awaited from the moment the reader sends a message, until the server says. */
    replyAwait(automatonId: HappyAgentAutomatonId): void;
    /**
     * The automaton as held, or as read from the server when it is not held
     * yet; `null` when it is gone or not the reader's.
     */
    automatonFind(
        automatonId: HappyAgentAutomatonId,
        signal?: AbortSignal,
    ): Promise<HappyAgentAutomaton | null>;
}

/** The spans an automaton's token usage is told over: the last hour, day and week, and ever. */
export type HappyAgentAutomatonUsageSpan = "hour" | "day" | "week" | "total";

/** What one model spent within a span, across the automaton's whole tree. */
export interface HappyAgentAutomatonModelUsage {
    readonly providerId: string;
    readonly modelId: string;
    readonly counts: HappyAgentProviderTokenCounts;
    /** Its input, output, cache read and cache write tokens together. */
    readonly totalTokens: number;
}

/** What an automaton's tree spent within one span. */
export interface HappyAgentAutomatonSpanUsage {
    /** Every model's tokens together. */
    readonly totalTokens: number;
    /** Each model that spent any, most tokens first. */
    readonly models: readonly HappyAgentAutomatonModelUsage[];
}

/**
 * The tokens an automaton's root agent and every subtask and helper under it
 * spent, over each span.
 */
export type HappyAgentAutomatonUsage = Readonly<
    Record<HappyAgentAutomatonUsageSpan, HappyAgentAutomatonSpanUsage>
>;

export interface HappyAgentAutomatonUsageSnapshot {
    /** `null` until first read, and where the server does not count it. */
    readonly usage: HappyAgentAutomatonUsage | null;
    /** Whether any agent in its tree has a run going; `null` until first read. */
    readonly running: boolean | null;
    /** The last read that failed, until the next one succeeds. */
    readonly error: UserError | null;
}

/**
 * One automaton's token usage. There is no realtime usage event, and the
 * hour, day and week move on their own, so it is read when first followed and
 * again every few seconds while followed and the window is visible.
 */
export interface HappyAgentAutomatonUsageStore {
    get(): HappyAgentAutomatonUsageSnapshot;
    subscribe(listener: () => void): () => void;
}

/**
 * One Happy Cloud server's automata. Each store is materialized on first
 * access and opens nothing until something subscribes to it.
 */
export interface HappyAgentAutomata {
    list(): HappyAgentAutomataStore;
    /** One automaton's canvas: its widgets and arrows, followed live. */
    canvas(automatonId: HappyAgentAutomatonId): HappyAgentCanvasStore;
    /** One automaton's token usage across its whole tree, followed while subscribed. */
    usage(automatonId: HappyAgentAutomatonId): HappyAgentAutomatonUsageStore;
    [Symbol.dispose](): void;
}
