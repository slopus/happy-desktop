/** Whether this server keeps per-member reads and mentions of agent conversations. */
export type HappyAgentConversationReadsAvailability = "unknown" | "unsupported" | "available";

/**
 * The reader's own place in one agent conversation
 * (docs/sidebar-folders-mentions-presence.md, 3.3): the newest message they
 * read, and the mentions of them after it.
 */
export interface HappyAgentConversationRead {
    readonly agentId: string;
    /** The task the conversation belongs to, if any. */
    readonly taskId: string | null;
    readonly readMessageId: string | null;
    /** That message's `createdAt`. */
    readonly readAt: number | null;
    /** When the reader last read it. */
    readonly seenAt: number | null;
    /** Unread mentions of the reader, counted up to 99. */
    readonly mentions: number;
    /** The oldest unread mention's message, to open the conversation at. */
    readonly firstMentionId: string | null;
}

export interface HappyAgentConversationReadsSnapshot {
    readonly availability: HappyAgentConversationReadsAvailability;
    /** By agent ID; a conversation the reader never read and was never mentioned in is absent. */
    readonly reads: ReadonlyMap<string, HappyAgentConversationRead>;
}

/** The reader's reads and mentions across agent conversations, live. */
export interface HappyAgentConversationReadsStore {
    get(): HappyAgentConversationReadsSnapshot;
    subscribe(listener: () => void): () => void;
}
