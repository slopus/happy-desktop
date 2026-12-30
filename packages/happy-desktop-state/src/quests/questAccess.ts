import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { questFollowCreate } from "./questFollow.js";
import type { QuestHint } from "./questNodeRead.js";

/** One store that keeps what the server answered about a quest. */
export interface QuestHolder {
    /** The quest it is about, once known; the tree of them all has none. */
    questId(): string | null;
    /** Something shows it, so it reads for itself. */
    followed(): boolean;
    /**
     * Drops all the server gave it and keeps the reader's own unsent words.
     * `gone` when the reader may not see the quest any more; otherwise what it
     * held is only not to be trusted, and is read again when next shown.
     */
    forget(gone: boolean): void;
    /** Drops one quest out of the many it lists. */
    questForget?(questId: string): void;
    /** What the reader wrote in it that the server does not have. */
    words?(): readonly string[];
    /** The documents it knows of, which keep what was written in them themselves. */
    documentIds?(): readonly string[];
}

/** What the reader wrote in one quest that the server does not have. */
export interface QuestWordsSnapshot {
    readonly words: readonly string[];
    readonly documentIds: readonly string[];
}

/**
 * What the reader may still see. Every store of a connection keeps what it
 * read, so a window opens at once; this makes them all let go of a quest in
 * the same moment, whichever of them hears first that it is not the reader's
 * any more.
 */
export interface QuestAccess {
    /** Follows the connection from the first store shown until the end. */
    start(): void;
    hold(holder: QuestHolder): () => void;
    /** Which quest a node is in, for a store that knows its node alone. */
    questOf(nodeId: string): string | null;
    nodeKnown(nodeId: string, questId: string): void;
    /** Now, for `adopts` once the answer to a read that starts now is here. */
    mark(): number;
    /** Whether an answer about a quest may be kept: not when access went while it was on its way. */
    adopts(questId: string, mark: number): boolean;
    isLost(questId: string): boolean;
    lost(questId: string): void;
    /** Something in the quest was not there; asks whether the quest itself still is. */
    check(questId: string): void;
    /** All that is unsent in the quest a node is in, wherever in it the reader wrote it. */
    wordsOf(nodeId: string): QuestWordsSnapshot;
    wordsListen(listener: () => void): () => void;
    /** A holder's words may have changed. */
    wordsChanged(): void;
    [Symbol.dispose](): void;
}

export function questAccessCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** The server's ID of a quest made here. */
    readonly idOf: (id: string) => string;
    /** Every hint, before any store reads for it. */
    readonly hinted: (hint: QuestHint) => void;
    /** A quest went, before its holders let go of it. */
    readonly questLost: (questId: string) => void;
    /** What was changed in a quest and undone when it went. */
    readonly wordsUnsent: (questId: string) => readonly string[];
}): QuestAccess {
    const life = new AbortController();
    const holders = new Set<QuestHolder>();
    const questByNode = new Map<string, string>();
    const lostAt = new Map<string, number>();
    const checking = new Set<string>();
    const wordsListeners = new Set<() => void>();
    let clock = 0;

    const wordsChanged = (): void => {
        for (const listener of wordsListeners) listener();
    };
    const lost = (questId: string): void => {
        lostAt.set(questId, (clock += 1));
        deps.questLost(questId);
        for (const holder of [...holders]) {
            if (holder.questId() === questId) holder.forget(true);
            else holder.questForget?.(questId);
        }
        wordsChanged();
    };
    const check = (questId: string): void => {
        if (life.signal.aborted || checking.has(questId) || lostAt.has(questId)) return;
        checking.add(questId);
        void deps
            .request(
                "GET",
                `v0/quest-nodes/${encodeURIComponent(deps.idOf(questId))}`,
                undefined,
                undefined,
                life.signal,
            )
            .then(
                () => undefined,
                (error: unknown) => {
                    if (
                        !life.signal.aborted &&
                        error instanceof HappyCloudRequestRefusal &&
                        error.status === 404
                    )
                        lost(questId);
                },
            )
            .finally(() => checking.delete(questId));
    };
    /**
     * Some quest may have gone, without the server naming it, or something was
     * missed. What nobody looks at is dropped, to be read when it is shown;
     * what is on screen is asked about now.
     */
    const doubt = (): void => {
        const shown = new Set<string>();
        for (const holder of [...holders]) {
            const questId = holder.questId();
            if (!holder.followed()) holder.forget(false);
            else if (questId !== null) shown.add(questId);
        }
        for (const questId of shown) check(questId);
    };
    const follow = questFollowCreate({
        sync: deps.sync,
        reset: doubt,
        concerns(hint) {
            deps.hinted(hint);
            if (hint.questId === null) doubt();
            return false;
        },
        read: () => Promise.resolve("done"),
    });

    return {
        start() {
            if (!life.signal.aborted) follow.start();
        },
        hold(holder) {
            holders.add(holder);
            return () => holders.delete(holder);
        },
        questOf: (nodeId) => questByNode.get(deps.idOf(nodeId)) ?? null,
        nodeKnown: (nodeId, questId) => void questByNode.set(nodeId, questId),
        mark: () => clock,
        adopts(questId, mark) {
            const at = lostAt.get(questId);
            if (at === undefined) return true;
            if (at > mark) return false;
            // Asked for since, and answered: it is the reader's to see again.
            lostAt.delete(questId);
            return true;
        },
        isLost: (questId) => lostAt.has(questId),
        lost,
        check,
        wordsOf(nodeId) {
            const questId = questByNode.get(deps.idOf(nodeId)) ?? deps.idOf(nodeId);
            const own = [...holders].filter((holder) => holder.questId() === questId);
            const words = [
                ...own.flatMap((holder) => holder.words?.() ?? []),
                ...deps.wordsUnsent(questId),
            ].filter((text) => text.trim() !== "");
            return {
                words: [...new Set(words)],
                documentIds: [...new Set(own.flatMap((holder) => holder.documentIds?.() ?? []))],
            };
        },
        wordsListen(listener) {
            wordsListeners.add(listener);
            return () => wordsListeners.delete(listener);
        },
        wordsChanged,
        [Symbol.dispose]() {
            life.abort();
            follow.stop();
            holders.clear();
            wordsListeners.clear();
        },
    };
}
