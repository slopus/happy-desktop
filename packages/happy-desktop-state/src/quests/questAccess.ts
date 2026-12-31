import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { questReadUntil } from "./questEdits.js";
import { questFollowCreate } from "./questFollow.js";
import type { QuestHint } from "./questNodeRead.js";

/** One store that keeps what the server answered about a quest. */
export interface QuestHolder {
    /** The quest it is about, once known; the tree of them all has none. */
    questId(): string | null;
    /** Something shows it, so it reads for itself. */
    followed(): boolean;
    /**
     * It lets go of what it names of tasks the reader may not read any more by
     * itself (`taskArtifactAccess.ts`), so it keeps the rest when access to one changes.
     */
    readonly judges?: boolean;
    /** The node it is about, for a store of one node. */
    nodeId?(): string | null;
    /**
     * Drops all the server gave it. `gone` when it is not the reader's any
     * more, and then what they were writing in it goes too; otherwise what it
     * held is only not to be trusted, and is read again when next shown.
     */
    forget(gone: boolean): void;
    /** The reader does not own its quest: what only an owner may do there is let go of. */
    ownerLost?(): void;
    /** Drops one quest out of the many it lists. */
    questForget?(questId: string): void;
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
    /** One mission or task went, while its quest may still be there. */
    nodeLost(nodeId: string): void;
    /** The server said that the reader does not own the quest. */
    ownerLost(questId: string): void;
    /** Something in the quest was not there; asks whether the quest itself still is. */
    check(questId: string): void;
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
}): QuestAccess {
    const life = new AbortController();
    const holders = new Set<QuestHolder>();
    const questByNode = new Map<string, string>();
    const lostAt = new Map<string, number>();
    const checking = new Set<string>();
    let clock = 0;

    const lost = (questId: string): void => {
        lostAt.set(questId, (clock += 1));
        deps.questLost(questId);
        for (const holder of [...holders]) {
            if (holder.questId() === questId) holder.forget(true);
            else holder.questForget?.(questId);
        }
    };
    const check = (questId: string): void => {
        if (life.signal.aborted || checking.has(questId) || lostAt.has(questId)) return;
        checking.add(questId);
        // Asked again while there is no answer: until then a drag may show it still.
        void questReadUntil(life.signal, () =>
            deps.request(
                "GET",
                `v0/quest-nodes/${encodeURIComponent(deps.idOf(questId))}`,
                undefined,
                undefined,
                life.signal,
            ),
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
            // Who it names may be hidden now. What is on screen reads again by itself.
            else if (hint.parts?.has("access"))
                for (const holder of [...holders])
                    if (!holder.judges && !holder.followed() && holder.questId() === hint.questId)
                        holder.forget(false);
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
        nodeLost(nodeId) {
            for (const holder of [...holders])
                if (holder.nodeId?.() === nodeId) holder.forget(true);
        },
        ownerLost(questId) {
            for (const holder of [...holders])
                if (holder.questId() === questId) holder.ownerLost?.();
        },
        check,
        [Symbol.dispose]() {
            life.abort();
            follow.stop();
            holders.clear();
        },
    };
}
