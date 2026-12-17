import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { UserError } from "../types.js";

/**
 * Emoji reactions on messages, in agent conversations and channels alike
 * (docs/sidebar-folders-mentions-presence.md, 8).
 */

/** Who reacted: a person or an agent. */
export interface HappyReactor {
    readonly kind: "user" | "agent";
    readonly id: string;
}

/** One emoji on a message: how many reacted with it, and the first 20 who did. */
export interface HappyReaction {
    readonly emoji: string;
    readonly count: number;
    readonly reactors: readonly HappyReactor[];
}

/** A message's reactions as the server last said, with the reader's own and their revision. */
export interface HappyMessageReactions {
    readonly reactions: readonly HappyReaction[];
    readonly mine: readonly string[];
    readonly revision: number;
}

/** One emoji as shown: the server's, with the reader's change not yet answered laid over it. */
export interface HappyReactionShown {
    readonly emoji: string;
    readonly count: number;
    /** Whether the reader is among those who reacted with it. */
    readonly mine: boolean;
    readonly reactors: readonly HappyReactor[];
}

/** One change to a message's reactions, as an event announces it. */
export interface HappyReactionsChange {
    readonly messageId: string;
    readonly revision: number;
    readonly reactions: readonly HappyReaction[];
    readonly reactor: HappyReactor;
    readonly emoji: string;
    readonly added: boolean;
}

const recordOf = (value: unknown): Record<string, unknown> | undefined =>
    typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;

function reactorRead(value: unknown): HappyReactor | undefined {
    const reactor = recordOf(value);
    if ((reactor?.kind !== "user" && reactor?.kind !== "agent") || typeof reactor.id !== "string")
        return undefined;
    return { kind: reactor.kind, id: reactor.id };
}

function reactionsListRead(value: unknown): readonly HappyReaction[] | undefined {
    if (!Array.isArray(value)) return undefined;
    return value.flatMap((entry): HappyReaction[] => {
        const reaction = recordOf(entry);
        if (typeof reaction?.emoji !== "string" || typeof reaction.count !== "number") return [];
        const reactors = Array.isArray(reaction.reactors)
            ? reaction.reactors.flatMap((reactor) => {
                  const read = reactorRead(reactor);
                  return read === undefined ? [] : [read];
              })
            : [];
        return [{ emoji: reaction.emoji, count: reaction.count, reactors }];
    });
}

/**
 * The reactions a message or a reactions answer carries: `undefined` for a
 * message without them, which has none.
 */
export function happyMessageReactionsRead(value: unknown): HappyMessageReactions | undefined {
    const record = recordOf(value);
    const reactions = reactionsListRead(record?.reactions);
    if (reactions === undefined || typeof record?.reactionsRevision !== "number") return undefined;
    const mine = Array.isArray(record.myReactions)
        ? record.myReactions.filter((emoji): emoji is string => typeof emoji === "string")
        : [];
    return { reactions, mine, revision: record.reactionsRevision };
}

/** A `message.reactions.updated` or `messaging.reactions.updated` payload. */
export function happyReactionsChangeRead(value: unknown): HappyReactionsChange | undefined {
    const record = recordOf(value);
    const change = recordOf(record?.change);
    const reactions = reactionsListRead(record?.reactions);
    const reactor = reactorRead(change?.reactor);
    if (
        typeof record?.messageId !== "string" ||
        typeof record.revision !== "number" ||
        reactions === undefined ||
        reactor === undefined ||
        typeof change?.emoji !== "string" ||
        typeof change.added !== "boolean"
    )
        return undefined;
    return {
        messageId: record.messageId,
        revision: record.revision,
        reactions,
        reactor,
        emoji: change.emoji,
        added: change.added,
    };
}

export interface HappyMessageReactionsKeeper {
    /** What to show on one message; `undefined` for none. */
    shown(messageId: string): readonly HappyReactionShown[] | undefined;
    /** Takes a message's reactions as a read of it carried them; an older revision is let go. */
    adopt(messageId: string, held: HappyMessageReactions | undefined): void;
    /** Applies one change announced for a held message, or reads its reactions again after a gap. */
    changed(change: HappyReactionsChange): void;
    /** Turns the reader's own reaction with this emoji on or off. */
    toggle(messageId: string, emoji: string): void;
    dispose(): void;
}

interface Kept {
    confirmed: HappyMessageReactions | undefined;
    /** The reader's wish per emoji not yet answered, and which click made it. */
    readonly wanted: Map<string, { readonly on: boolean; readonly click: number }>;
    writing: boolean;
    rereading: boolean;
    shown: readonly HappyReactionShown[] | undefined;
}

const SHOWN_NONE: readonly HappyReactionShown[] = [];
const RETRIES = 3;

/**
 * Keeps the reactions of the messages one surface holds: the server's, by
 * revision, and the reader's own changes over them until answered. Writes go
 * one at a time per message, each under one mutation ID for all its attempts;
 * an answer settles only the click it was sent for, so a later click wins.
 */
export function happyMessageReactionsKeeperCreate(deps: {
    readonly request: HappyCloudRequest;
    /** The route of one message's reactions, before `/{emoji}`. */
    readonly path: (messageId: string) => string;
    readonly viewer: () => HappyReactor | undefined;
    readonly idCreate: () => string;
    /** The reactions shown on this message changed. */
    readonly onChange: (messageId: string) => void;
    /** A change the server refused, after the shown state went back. */
    readonly onRefusal?: (error: UserError) => void;
}): HappyMessageReactionsKeeper {
    const kept = new Map<string, Kept>();
    let clicks = 0;
    let disposed = false;

    const keptOf = (messageId: string): Kept => {
        let entry = kept.get(messageId);
        if (entry === undefined) {
            entry = {
                confirmed: undefined,
                wanted: new Map(),
                writing: false,
                rereading: false,
                shown: undefined,
            };
            kept.set(messageId, entry);
        }
        return entry;
    };

    const shownOf = (entry: Kept): readonly HappyReactionShown[] | undefined => {
        const confirmed = entry.confirmed;
        const mine = new Set(confirmed?.mine);
        const shown: HappyReactionShown[] = (confirmed?.reactions ?? []).map((reaction) => ({
            emoji: reaction.emoji,
            count: reaction.count,
            mine: mine.has(reaction.emoji),
            reactors: reaction.reactors,
        }));
        const viewer = deps.viewer();
        for (const [emoji, { on }] of entry.wanted) {
            if (mine.has(emoji) === on) continue;
            const index = shown.findIndex((reaction) => reaction.emoji === emoji);
            const at = shown[index];
            if (on) {
                const reactors = viewer === undefined ? [] : [viewer];
                if (at === undefined) shown.push({ emoji, count: 1, mine: true, reactors });
                else
                    shown[index] = {
                        ...at,
                        count: at.count + 1,
                        mine: true,
                        reactors: [...at.reactors, ...reactors],
                    };
            } else if (at !== undefined) {
                if (at.count <= 1) shown.splice(index, 1);
                else
                    shown[index] = {
                        ...at,
                        count: at.count - 1,
                        mine: false,
                        reactors: at.reactors.filter(
                            (reactor) =>
                                viewer === undefined ||
                                reactor.kind !== viewer.kind ||
                                reactor.id !== viewer.id,
                        ),
                    };
            }
        }
        return shown.length === 0 ? undefined : shown;
    };

    const shownEqual = (
        left: readonly HappyReactionShown[] | undefined,
        right: readonly HappyReactionShown[] | undefined,
    ): boolean =>
        left === right ||
        (left !== undefined &&
            right !== undefined &&
            left.length === right.length &&
            left.every((reaction, index) => {
                const other = right[index]!;
                return (
                    reaction.emoji === other.emoji &&
                    reaction.count === other.count &&
                    reaction.mine === other.mine &&
                    reaction.reactors.length === other.reactors.length &&
                    reaction.reactors.every(
                        (reactor, at) =>
                            reactor.kind === other.reactors[at]!.kind &&
                            reactor.id === other.reactors[at]!.id,
                    )
                );
            }));

    /** Works the shown state out again, and says so only when it changed. */
    const settle = (messageId: string, entry: Kept): void => {
        const next = shownOf(entry);
        if (shownEqual(next, entry.shown)) return;
        entry.shown = next;
        deps.onChange(messageId);
    };

    const confirm = (entry: Kept, held: HappyMessageReactions): void => {
        if (entry.confirmed !== undefined && held.revision < entry.confirmed.revision) return;
        entry.confirmed = held;
    };

    const reread = (messageId: string): void => {
        const entry = keptOf(messageId);
        if (entry.rereading || disposed) return;
        entry.rereading = true;
        void deps
            .request("GET", deps.path(messageId))
            .then((answer) => {
                const held = happyMessageReactionsRead(answer);
                if (held === undefined || disposed) return;
                confirm(entry, held);
                settle(messageId, entry);
            })
            .catch(() => undefined)
            .finally(() => {
                entry.rereading = false;
            });
    };

    /** Sends the wishes the server does not yet hold, one at a time. */
    const write = async (messageId: string, entry: Kept): Promise<void> => {
        if (entry.writing) return;
        entry.writing = true;
        try {
            for (;;) {
                if (disposed) return;
                const mine = new Set(entry.confirmed?.mine);
                const next = [...entry.wanted].find(([emoji, { on }]) => mine.has(emoji) !== on);
                // Every wish the server already holds is settled.
                for (const [emoji, { on }] of entry.wanted)
                    if (mine.has(emoji) === on) entry.wanted.delete(emoji);
                if (next === undefined) {
                    settle(messageId, entry);
                    return;
                }
                const [emoji, wish] = next;
                const mutationId = deps.idCreate();
                const route = `${deps.path(messageId)}/${encodeURIComponent(emoji)}?mutationId=${encodeURIComponent(mutationId)}`;
                let answer: unknown;
                let refusal: UserError | undefined;
                for (let attempt = 0; ; attempt += 1) {
                    try {
                        answer = await deps.request(wish.on ? "PUT" : "DELETE", route);
                        break;
                    } catch (error) {
                        if (error instanceof HappyCloudRequestRefusal || attempt + 1 >= RETRIES) {
                            refusal = happyAgentUserError(error);
                            break;
                        }
                        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
                    }
                }
                if (disposed) return;
                const held = happyMessageReactionsRead(answer);
                if (held !== undefined) confirm(entry, held);
                // Only the click this write was for is settled; a later one stands.
                if (entry.wanted.get(emoji)?.click === wish.click) entry.wanted.delete(emoji);
                settle(messageId, entry);
                if (refusal !== undefined) deps.onRefusal?.(refusal);
            }
        } finally {
            entry.writing = false;
        }
    };

    return {
        shown(messageId) {
            const shown = kept.get(messageId)?.shown;
            return shown === undefined || shown.length === 0 ? undefined : shown;
        },
        adopt(messageId, held) {
            if (held === undefined || disposed) return;
            const entry = keptOf(messageId);
            confirm(entry, held);
            settle(messageId, entry);
        },
        changed(change) {
            if (disposed) return;
            const entry = keptOf(change.messageId);
            const revision = entry.confirmed?.revision ?? 0;
            if (change.revision <= revision) return;
            // A change was missed, and the first 20 reactors cannot say whether the reader's own
            // reaction is among the rest.
            if (change.revision > revision + 1) {
                reread(change.messageId);
                return;
            }
            const viewer = deps.viewer();
            const own =
                viewer !== undefined &&
                change.reactor.kind === viewer.kind &&
                change.reactor.id === viewer.id;
            const mine = new Set(entry.confirmed?.mine);
            if (own) {
                if (change.added) mine.add(change.emoji);
                else mine.delete(change.emoji);
            }
            entry.confirmed = {
                reactions: change.reactions,
                mine: [...mine],
                revision: change.revision,
            };
            settle(change.messageId, entry);
        },
        toggle(messageId, emoji) {
            if (disposed) return;
            const entry = keptOf(messageId);
            const current = entry.shown?.find((reaction) => reaction.emoji === emoji);
            clicks += 1;
            entry.wanted.set(emoji, { on: current?.mine !== true, click: clicks });
            settle(messageId, entry);
            void write(messageId, entry);
        },
        dispose() {
            disposed = true;
            kept.clear();
        },
    };
}

export const HAPPY_REACTIONS_NONE = SHOWN_NONE;
