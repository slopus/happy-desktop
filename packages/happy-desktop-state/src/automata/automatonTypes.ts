import type {
    HappyAgentActivityOutcome,
    HappyAgentActivityState,
    HappyAgentActivityStatus,
} from "../activities/activityTypes.js";
import type { UserError } from "../types.js";

declare const happyAgentAutomatonIdBrand: unique symbol;
declare const happyAgentAutomatonMessageIdBrand: unique symbol;

/** An automaton's id, as the server minted it or this client named it: a CUID2. */
export type HappyAgentAutomatonId = string & { readonly [happyAgentAutomatonIdBrand]: true };

/** One visible message's id in an automaton's chat: a CUID2. */
export type HappyAgentAutomatonMessageId = string & {
    readonly [happyAgentAutomatonMessageIdBrand]: true;
};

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
 * An automaton: an agent with a bot's identity whose transcript nobody reads.
 * People see only its status and the messages that were sent to it or sent
 * as its replies.
 */
export interface HappyAgentAutomaton {
    readonly id: HappyAgentAutomatonId;
    readonly name: string;
    readonly username: string;
    /** Its picture, served from its own avatar route; `null` while it has none. */
    readonly avatar: { readonly url: string; readonly thumbhash: string } | null;
    /** Its root agent. Its transcript is never read. */
    readonly agentId: string;
    /** The ids of the subtasks its root agent delegated to, archived ones included. */
    readonly subtaskIds: readonly string[];
    readonly createdByUserId: string | null;
    readonly status: HappyAgentAutomatonStatus;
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

/** Who wrote a visible message: a person, or the automaton as its reply. */
export type HappyAgentAutomatonMessageAuthor =
    | { readonly kind: "person"; readonly userId: string | null }
    | { readonly kind: "automaton"; readonly agentId: string | null };

/** One message in an automaton's chat, as the server keeps it. */
export interface HappyAgentAutomatonMessage {
    readonly id: HappyAgentAutomatonMessageId;
    readonly automatonId: HappyAgentAutomatonId;
    readonly author: HappyAgentAutomatonMessageAuthor;
    readonly text: string;
    readonly createdAt: number;
}

/** A message the reader sent that the server has not confirmed yet. */
export interface HappyAgentAutomatonOutgoingMessage {
    /** The id it is sent with on every attempt, which the server answers once. */
    readonly id: HappyAgentAutomatonMessageId;
    readonly text: string;
    readonly createdAt: number;
    /** `sending` until it is confirmed; `failed` once the server refused it. */
    readonly delivery: "sending" | "failed";
}

/**
 * Whether this server keeps automata: not known until the list has been read,
 * and `unsupported` for one that has no automata route.
 */
export type HappyAgentAutomataAvailability = "unknown" | "available" | "unsupported";

/** The dialog an automaton is named in. */
export type HappyAgentAutomatonCreateDialog =
    | { readonly phase: "closed" }
    | {
          readonly phase: "open";
          readonly name: string;
          /** True while the server is making it. */
          readonly busy: boolean;
          readonly error: UserError | null;
      };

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
    readonly createDialog: HappyAgentAutomatonCreateDialog;
}

/**
 * One server's automata, followed live while anything subscribes, with the
 * dialog a new one is named in.
 */
export interface HappyAgentAutomataStore {
    get(): HappyAgentAutomataSnapshot;
    subscribe(listener: () => void): () => void;
    createDialogOpen(): void;
    createDialogClose(): void;
    createNameUpdate(name: string): void;
    /**
     * Makes the automaton the dialog names, with one id for every attempt the
     * dialog makes. It answers the new automaton's id once the server has it
     * and the dialog has closed; a refusal stays in the dialog, and answers
     * `undefined`.
     */
    createSubmit(): Promise<HappyAgentAutomatonId | undefined>;
}

export interface HappyAgentAutomatonChatSnapshot {
    readonly automatonId: HappyAgentAutomatonId;
    /** The messages read so far, oldest first; each keeps its object. */
    readonly messages: readonly HappyAgentAutomatonMessage[];
    /** What the reader sent that the server has not confirmed yet, oldest first. */
    readonly sending: readonly HappyAgentAutomatonOutgoingMessage[];
    /** Whether older messages are there to read before the first one held. */
    readonly older: "more" | "loading" | "none";
    /** The first read has not answered yet. */
    readonly loading: boolean;
    readonly draft: string;
    /** Whether the chat panel beside the canvas is open. */
    readonly panelOpen: boolean;
    /** The last read or send that failed, until it is dismissed or the next succeeds. */
    readonly failure: UserError | null;
}

/** One automaton's chat: its visible messages, the reader's draft, and their sends. */
export interface HappyAgentAutomatonChatStore {
    get(): HappyAgentAutomatonChatSnapshot;
    subscribe(listener: () => void): () => void;
    draftUpdate(text: string): void;
    /** Sends the draft; it shows at once and is confirmed in place. */
    draftSubmit(): void;
    /** Sends a failed message again, with the same id. */
    messageRetry(messageId: HappyAgentAutomatonMessageId): void;
    olderLoad(): void;
    panelOpenUpdate(open: boolean): void;
    failureDismiss(): void;
}

/**
 * One Happy Cloud server's automata. Each store is materialized on first
 * access and opens nothing until something subscribes to it.
 */
export interface HappyAgentAutomata {
    list(): HappyAgentAutomataStore;
    /** One automaton's chat; kept per automaton. */
    chat(automatonId: HappyAgentAutomatonId): HappyAgentAutomatonChatStore;
    [Symbol.dispose](): void;
}
