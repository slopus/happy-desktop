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
    /**
     * Takes a held message's reactions as a read of it carried them
     * (`undefined`: it has none), with any change announced while it was not
     * held yet. An older revision is let go. Answers whether what is shown
     * changed; the caller publishes it with the rest of its read.
     */
    adopt(messageId: string, held: HappyMessageReactions | undefined): boolean;
    /**
     * Applies one change announced for a message, or reads its reactions
     * again after a gap. One not `held` yet is kept, the newest per message,
     * for when a read brings it.
     */
    changed(change: HappyReactionsChange, held: boolean): void;
    /** Puts the reader's own reaction with this emoji on the message, or takes it off. */
    set(messageId: string, emoji: string, on: boolean): void;
    /** Lets go of every message `keep` refuses; one with a write still going ends it first. */
    retain(keep: (messageId: string) => boolean): void;
    dispose(): void;
}

interface Kept {
    confirmed: HappyMessageReactions | undefined;
    /** The reader's wish per emoji not yet answered, and which click made it. */
    readonly wanted: Map<string, { readonly on: boolean; readonly click: number }>;
    writing: boolean;
    rereading: boolean;
    /** The newest revision announced; a read goes on until it holds it. */
    announced: number;
    /** No longer held: released once its writes end. */
    released: boolean;
    shown: readonly HappyReactionShown[] | undefined;
}

const SHOWN_NONE: readonly HappyReactionShown[] = [];
const RETRIES = 3;
/** Changes announced for messages not held yet, kept for when a read brings them. */
const UNHELD_LIMIT = 256;
const NONE: HappyMessageReactions = { reactions: [], mine: [], revision: 0 };

const pause = (milliseconds: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * Keeps the reactions of the messages one surface holds: the server's, by
 * revision, and the reader's own changes over them until answered. Writes go
 * one at a time per message, each under one mutation ID for all its attempts;
 * an answer settles only the click it was sent for, so a later click wins. A
 * write whose outcome is unknown is followed by a read before anything else
 * is judged against the server's state.
 */
export function happyMessageReactionsKeeperCreate(deps: {
    readonly request: HappyCloudRequest;
    /** The route of one message's reactions, before `/{emoji}`. */
    readonly path: (messageId: string) => string;
    readonly viewer: () => HappyReactor | undefined;
    readonly idCreate: () => string;
    /** The reactions shown on this message changed outside a read the caller publishes. */
    readonly onChange: (messageId: string) => void;
    /** A change the server refused or could not be reached for, after the shown state went back. */
    readonly onRefusal?: (messageId: string, error: UserError) => void;
    /** The message is no longer kept. */
    readonly onRelease?: (messageId: string) => void;
}): HappyMessageReactionsKeeper {
    const kept = new Map<string, Kept>();
    const unheld = new Map<string, HappyReactionsChange>();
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
                announced: 0,
                released: false,
                shown: undefined,
            };
            kept.set(messageId, entry);
        }
        return entry;
    };

    /** Drops a released message once nothing of the reader's is still on its way. */
    const releaseSettled = (messageId: string, entry: Kept): void => {
        if (!entry.released || entry.writing || entry.wanted.size > 0) return;
        if (kept.get(messageId) !== entry) return;
        kept.delete(messageId);
        deps.onRelease?.(messageId);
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

    /** Works the shown state out again; answers whether it changed, said unless `quiet`. */
    const settle = (messageId: string, entry: Kept, quiet = false): boolean => {
        const next = shownOf(entry);
        if (shownEqual(next, entry.shown)) return false;
        entry.shown = next;
        if (!quiet) deps.onChange(messageId);
        return true;
    };

    const confirm = (entry: Kept, held: HappyMessageReactions): void => {
        if (entry.confirmed !== undefined && held.revision < entry.confirmed.revision) return;
        entry.confirmed = held;
    };

    /** One read of a message's reactions; `undefined` when it went unanswered, `null` when refused. */
    const readOnce = async (
        messageId: string,
    ): Promise<HappyMessageReactions | undefined | null> => {
        try {
            return happyMessageReactionsRead(await deps.request("GET", deps.path(messageId)));
        } catch (error) {
            return error instanceof HappyCloudRequestRefusal ? null : undefined;
        }
    };

    /** Reads a message's reactions until they hold the newest revision announced. */
    const reread = (messageId: string, entry: Kept, revision: number): void => {
        entry.announced = Math.max(entry.announced, revision);
        if (entry.rereading || disposed) return;
        entry.rereading = true;
        void (async () => {
            let misses = 0;
            try {
                // Goes on while the message is held, until the server refuses the read.
                while (
                    !disposed &&
                    kept.get(messageId) === entry &&
                    !entry.released &&
                    (entry.confirmed?.revision ?? 0) < entry.announced
                ) {
                    const before = entry.confirmed?.revision ?? 0;
                    const held = await readOnce(messageId);
                    if (disposed || held === null) return;
                    if (held !== undefined) {
                        confirm(entry, held);
                        settle(messageId, entry);
                    }
                    // Unanswered, or answered from before the change announced: again, a little later.
                    if ((entry.confirmed?.revision ?? 0) <= before) {
                        misses += 1;
                        await pause(Math.min(30_000, 500 * 2 ** misses));
                    } else misses = 0;
                }
            } finally {
                entry.rereading = false;
            }
        })();
    };

    const apply = (messageId: string, entry: Kept, change: HappyReactionsChange): void => {
        const revision = entry.confirmed?.revision ?? 0;
        if (change.revision <= revision) return;
        // A change was missed, and the first 20 reactors cannot say whether the reader's own
        // reaction is among the rest.
        if (change.revision > revision + 1) {
            reread(messageId, entry, change.revision);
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
    };

    /** Sends the wishes the server does not yet hold, one at a time. */
    const write = async (messageId: string, entry: Kept): Promise<void> => {
        if (entry.writing) return;
        entry.writing = true;
        try {
            for (;;) {
                if (disposed) return;
                // Every wish the server already holds is settled.
                const mine = new Set(entry.confirmed?.mine);
                for (const [emoji, { on }] of entry.wanted)
                    if (mine.has(emoji) === on) entry.wanted.delete(emoji);
                const next = entry.wanted.entries().next();
                if (next.done === true) {
                    settle(messageId, entry);
                    return;
                }
                const [emoji, wish] = next.value;
                const mutationId = deps.idCreate();
                const route = `${deps.path(messageId)}/${encodeURIComponent(emoji)}?mutationId=${encodeURIComponent(mutationId)}`;
                let held: HappyMessageReactions | undefined;
                let failure: unknown;
                for (let attempt = 0; ; attempt += 1) {
                    try {
                        held = happyMessageReactionsRead(
                            await deps.request(wish.on ? "PUT" : "DELETE", route),
                        );
                        failure = undefined;
                        break;
                    } catch (error) {
                        failure = error;
                        if (error instanceof HappyCloudRequestRefusal || attempt + 1 >= RETRIES)
                            break;
                        await pause(500 * 2 ** attempt);
                        if (disposed) return;
                    }
                }
                if (disposed) return;
                const refused = failure instanceof HappyCloudRequestRefusal;
                // Lost answers leave the outcome unknown: the server is asked before
                // anything else is judged against what it holds.
                const uncertain = held === undefined && !refused;
                if (uncertain) held = (await readOnce(messageId)) ?? undefined;
                if (disposed) return;
                if (held !== undefined) confirm(entry, held);
                if (entry.wanted.get(emoji)?.click === wish.click) entry.wanted.delete(emoji);
                if (held === undefined && uncertain) {
                    // Neither the write nor a read of it answered: the reader's other wishes
                    // here are let go rather than judged against a state that may be stale.
                    entry.wanted.clear();
                    settle(messageId, entry);
                    deps.onRefusal?.(messageId, happyAgentUserError(failure));
                    return;
                }
                settle(messageId, entry);
                // A write the server answered, or one a read shows went through, is done.
                const missed =
                    uncertain &&
                    !entry.wanted.has(emoji) &&
                    new Set(entry.confirmed?.mine).has(emoji) !== wish.on;
                if (refused || missed)
                    deps.onRefusal?.(
                        messageId,
                        happyAgentUserError(
                            failure ?? new Error("The reaction couldn't be changed."),
                        ),
                    );
            }
        } finally {
            entry.writing = false;
            releaseSettled(messageId, entry);
        }
    };

    return {
        shown(messageId) {
            const shown = kept.get(messageId)?.shown;
            return shown === undefined || shown.length === 0 ? undefined : shown;
        },
        adopt(messageId, held) {
            if (disposed) return false;
            const stashed = unheld.get(messageId);
            if (held === undefined && stashed === undefined && !kept.has(messageId)) return false;
            const entry = keptOf(messageId);
            entry.released = false;
            confirm(entry, held ?? NONE);
            if (stashed !== undefined) {
                unheld.delete(messageId);
                apply(messageId, entry, stashed);
            }
            return settle(messageId, entry, true);
        },
        changed(change, held) {
            if (disposed) return;
            const entry = kept.get(change.messageId);
            if (!held || entry?.released === true) {
                const stashed = unheld.get(change.messageId);
                if (stashed !== undefined && stashed.revision >= change.revision) return;
                unheld.delete(change.messageId);
                unheld.set(change.messageId, change);
                if (unheld.size > UNHELD_LIMIT) unheld.delete(unheld.keys().next().value!);
                return;
            }
            const target = entry ?? keptOf(change.messageId);
            if (target.confirmed === undefined) target.confirmed = NONE;
            apply(change.messageId, target, change);
            settle(change.messageId, target);
        },
        set(messageId, emoji, on) {
            if (disposed) return;
            const entry = keptOf(messageId);
            entry.released = false;
            clicks += 1;
            entry.wanted.set(emoji, { on, click: clicks });
            settle(messageId, entry);
            void write(messageId, entry);
        },
        retain(keep) {
            if (disposed) return;
            for (const [messageId, entry] of kept) {
                if (keep(messageId)) continue;
                entry.released = true;
                releaseSettled(messageId, entry);
            }
        },
        dispose() {
            disposed = true;
            kept.clear();
            unheld.clear();
        },
    };
}

export const HAPPY_REACTIONS_NONE = SHOWN_NONE;
