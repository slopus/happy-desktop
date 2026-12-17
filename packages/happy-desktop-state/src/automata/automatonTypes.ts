import type {
    HappyAgentActivityOutcome,
    HappyAgentActivityState,
    HappyAgentActivityStatus,
} from "../activities/activityTypes.js";
import type { HappyAgentThinkingLevel } from "../happyAgent/happyAgentTypes.js";
import type { HappyAgentServiceTier } from "../happyAgentServiceTier.js";
import type { UserError } from "../types.js";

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
 * An automaton: an agent with a bot's identity. Its chat is its root agent's
 * own conversation, shown with only people's messages and its replies.
 */
export interface HappyAgentAutomaton {
    readonly id: HappyAgentAutomatonId;
    readonly name: string;
    readonly username: string;
    /** Its picture, served from its own avatar route; `null` while it has none. */
    readonly avatar: { readonly url: string; readonly thumbhash: string } | null;
    /** Its root agent, whose conversation is its chat. */
    readonly agentId: string;
    /** The ids of the subtasks its root agent delegated to, archived ones included. */
    readonly subtaskIds: readonly string[];
    readonly createdByUserId: string | null;
    readonly status: HappyAgentAutomatonStatus;
    readonly model: HappyAgentAutomatonModel;
    /**
     * New on every write. Compared for equality only, never parsed or ordered;
     * sent back as `If-Match` on a rename or an archive.
     */
    readonly version: string;
    readonly createdAt: number;
    readonly updatedAt: number;
    /** `null` while it is in use. */
    readonly archivedAt: number | null;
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
}

/**
 * One server's automata, followed live while anything subscribes. Only the
 * Chief of Staff makes them; a new one arrives as `automaton.created`.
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
    /**
     * The automaton as held, or as read from the server when it is not held
     * yet; `null` when it is gone or not the reader's.
     */
    automatonFind(
        automatonId: HappyAgentAutomatonId,
        signal?: AbortSignal,
    ): Promise<HappyAgentAutomaton | null>;
}

/**
 * One Happy Cloud server's automata. Each store is materialized on first
 * access and opens nothing until something subscribes to it.
 */
export interface HappyAgentAutomata {
    list(): HappyAgentAutomataStore;
    [Symbol.dispose](): void;
}
