import type {
    ConversationAgentIdentity,
    ConversationEntry,
    ConversationReaction,
} from "../conversation/conversationEntry.js";
import type { SessionReaction } from "../happyAgentConnection/types.js";

/** Who reacted, by the names a transcript knows them by. */
export interface HappyAgentReactionNames {
    readonly sessionId: string;
    /** The conversation's own agent, when it is named for itself; otherwise it is Happy. */
    readonly agent?: ConversationAgentIdentity;
    readonly agentIdentities?: ReadonlyMap<string, ConversationAgentIdentity>;
}

/**
 * One message's reactions as its row shows them: the reader first as "You",
 * then everyone else named, in the order they reacted.
 */
export function happyAgentConversationReactionsOf(
    reactions: readonly SessionReaction[],
    names: HappyAgentReactionNames,
): readonly ConversationReaction[] {
    return reactions.map((reaction) => {
        const named = reaction.reactors.flatMap((reactor) => {
            // The reader is "You", first, whenever they reacted.
            if (reactor.kind === "user")
                return reactor.self === true || reactor.name === undefined ? [] : [reactor.name];
            const identity =
                reactor.id === names.sessionId
                    ? (names.agent ?? { name: "Happy" })
                    : names.agentIdentities?.get(reactor.id);
            return identity === undefined ? [] : [identity.name];
        });
        return {
            key: reaction.emoji,
            emoji: reaction.emoji,
            count: reaction.count,
            reacted: reaction.mine,
            reactorNames: reaction.mine ? ["You", ...named] : named,
        };
    });
}

/**
 * Puts each message's reactions on the last of its rows: a message the agent
 * wrote in several blocks shows them once, below its end.
 */
export function happyAgentConversationReactionsApply(
    entries: readonly ConversationEntry[],
    reactions: ReadonlyMap<string, readonly SessionReaction[]> | undefined,
    names: HappyAgentReactionNames,
): readonly ConversationEntry[] {
    if (reactions === undefined || reactions.size === 0) return entries;
    let next: ConversationEntry[] | undefined;
    const placed = new Set<string>();
    for (let index = entries.length - 1; index >= 0; index -= 1) {
        const entry = entries[index]!;
        if (entry.kind !== "message") continue;
        const messageId = entry.messageId ?? entry.message.id;
        if (placed.has(messageId)) continue;
        placed.add(messageId);
        const held = reactions.get(messageId);
        if (held === undefined) continue;
        next ??= [...entries];
        next[index] = {
            ...entry,
            message: {
                ...entry.message,
                reactions: happyAgentConversationReactionsOf(held, names),
            },
        };
    }
    return next ?? entries;
}
