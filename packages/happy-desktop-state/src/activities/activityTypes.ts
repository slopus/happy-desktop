import type {
    ConversationGenUiDocument,
    ConversationGenUiImage,
} from "../conversation/conversationEntry.js";
import type { UserError } from "../types.js";

declare const happyAgentActivityIdBrand: unique symbol;

/**
 * An activity's id, as the server minted it: a CUID2, 24 lowercase letters
 * and digits starting with a letter, like agent and artifact ids.
 */
export type HappyAgentActivityId = string & { readonly [happyAgentActivityIdBrand]: true };

/**
 * Where an activity stands. `completed` is final: a completed activity is
 * never written again.
 */
export type HappyAgentActivityState = "ongoing" | "paused" | "blocked" | "completed";

/** How a completed activity ended. */
export type HappyAgentActivityOutcome = "success" | "failure" | "canceled";

/**
 * How the agent asked its status pill to read. Presentation only: the state
 * and outcome still decide the pill's tone, the order, the counts, and the
 * history, so a failure the agent labelled "Shipped" is still a failure.
 */
export interface HappyAgentActivityStatus {
    /** The pill's words in place of the default, at most 24 characters. */
    readonly label?: string;
    /** The pill's glyph in place of the default, a name from the Gen UI icon set. */
    readonly icon?: string;
}

/**
 * An activity without its card, as `activity.*` events carry it: enough to
 * tell whether the copy held is current, never enough to draw it.
 */
export interface HappyAgentLiveActivityHead {
    readonly id: HappyAgentActivityId;
    /** The agent that owns it: any agent, a subtask or a helper included. */
    readonly agentId: string;
    /** The root of the owner's tree: the bot or task conversation. */
    readonly rootAgentId: string;
    readonly title: string;
    /** One sentence about where it stands. Never drawn on the card. */
    readonly summary: string;
    readonly state: HappyAgentActivityState;
    /** `null` while open; how it ended once `completed`. */
    readonly outcome: HappyAgentActivityOutcome | null;
    readonly status: HappyAgentActivityStatus | null;
    /**
     * New on every write (a UUIDv7 on the wire): a copy with another version
     * is out of date. Compared for equality only, never parsed or ordered.
     */
    readonly version: string;
    readonly createdAt: number;
    readonly updatedAt: number;
    /** `null` while open. */
    readonly completedAt: number | null;
}

/** An activity with the live Gen UI card its agent draws its progress on. */
export interface HappyAgentLiveActivity extends HappyAgentLiveActivityHead {
    /** The compiled Gen UI render document, the same shape a direct card carries. */
    readonly render: ConversationGenUiDocument;
    /** The pictures `render` names by `media/<n>`, at their bytes' addresses. */
    readonly images: readonly ConversationGenUiImage[];
}

/**
 * Whether this server keeps activities: not known until it has said what it
 * can do, and `unsupported` for one whose health does not say
 * `capabilities.activities`.
 */
export type HappyAgentActivitiesAvailability = "unknown" | "available" | "unsupported";

/** The open activities across every agent the reader can see. */
export interface HappyAgentActivitiesLiveSnapshot {
    readonly availability: HappyAgentActivitiesAvailability;
    /**
     * Every open activity, newest `updatedAt` first as first read. An entry
     * keeps its object while its version is unchanged.
     */
    readonly items: ReadonlyMap<HappyAgentActivityId, HappyAgentLiveActivity>;
    /** The first read has not answered yet. */
    readonly loading: boolean;
    /** The last read that failed, until the next one succeeds. */
    readonly error: UserError | null;
}

/**
 * The open activities the reader can see, followed live while anything has
 * subscribed: the main view (the reader's own) and the team view (followed
 * tasks of others), together, as the Activity page's Feed lists both.
 */
export interface HappyAgentActivitiesLiveStore {
    get(): HappyAgentActivitiesLiveSnapshot;
    subscribe(listener: () => void): () => void;
}

/** One agent's activities, as its conversation's side panel shows them. */
export interface HappyAgentActivitiesAgentSnapshot {
    readonly availability: HappyAgentActivitiesAvailability;
    /** The agent's own open activities, newest `updatedAt` first. */
    readonly own: readonly HappyAgentLiveActivity[];
    /** Its subagents' open activities, newest `updatedAt` first. */
    readonly subagents: readonly HappyAgentLiveActivity[];
    /** The agent's completed activities, newest `completedAt` first. */
    readonly history: readonly HappyAgentLiveActivity[];
    /** The first read has not answered yet. */
    readonly loading: boolean;
    /** Older completed activities exist beyond the last one held. */
    readonly historyHasMore: boolean;
    readonly historyLoadingMore: boolean;
    readonly error: UserError | null;
}

export interface HappyAgentActivitiesAgentStore {
    get(): HappyAgentActivitiesAgentSnapshot;
    subscribe(listener: () => void): () => void;
    /** Reads the next page of older completed activities. */
    historyNextLoad(): void;
}

/** One activity read by id: held, gone or not the reader's to see, or not read yet. */
export type HappyAgentActivityReference =
    | { readonly type: "ready"; readonly value: HappyAgentLiveActivity }
    | { readonly type: "missing" };

/**
 * Activities read by id for what names them, such as the Feed's entries
 * about completed ones. Each is read once asked for and kept current while
 * anything subscribes.
 */
export interface HappyAgentActivityReferencesStore {
    get(): ReadonlyMap<HappyAgentActivityId, HappyAgentActivityReference>;
    subscribe(listener: () => void): () => void;
    /** Reads every activity not held yet. */
    request(ids: readonly HappyAgentActivityId[]): void;
}

/**
 * One server's activities. Each store is materialized on first access and
 * opens nothing until something subscribes to it.
 */
export interface HappyAgentActivities {
    /**
     * Whether the server keeps activities, as its health last said; read
     * without following anything, for a host deciding whether to offer them.
     */
    availability(): HappyAgentActivitiesAvailability;
    /** The open activities across the agents the reader can see. */
    live(): HappyAgentActivitiesLiveStore;
    /** One agent's open activities, its subagents', and its history; kept per agent. */
    agent(agentId: string): HappyAgentActivitiesAgentStore;
    /** Activities read by id for what names them. */
    references(): HappyAgentActivityReferencesStore;
    [Symbol.dispose](): void;
}
