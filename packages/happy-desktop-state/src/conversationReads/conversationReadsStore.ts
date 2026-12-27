import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type {
    HappyAgentConversationRead,
    HappyAgentConversationReadsSnapshot,
    HappyAgentConversationReadsStore,
} from "./conversationReadTypes.js";

/*
 * The reader's reads of agent conversations (docs/sidebar-folders-mentions-presence.md, 3.3).
 *
 * A read carries no version, so the store counts what it hears: a
 * `conversation.read.updated` heard after a listing started is newer than
 * what that listing says of the same conversation, and keeps its place when
 * the listing lands. The listing is read whole again on every bootstrap,
 * reconcile and reconnection after a drop.
 */

const EVENTS = ["conversation.read.updated"] as const;
const READS_NONE: ReadonlyMap<string, HappyAgentConversationRead> = new Map();
const noop = () => undefined;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const stringOrNull = (value: unknown): string | null | undefined =>
    value === null ? null : typeof value === "string" ? value : undefined;
const numberOrNull = (value: unknown): number | null | undefined =>
    value === null ? null : typeof value === "number" ? value : undefined;

/** One read as the contract states it; anything else is left out rather than guessed at. */
export function happyAgentConversationReadOf(
    value: unknown,
): HappyAgentConversationRead | undefined {
    const read = recordOf(value);
    if (read === undefined || typeof read.agentId !== "string") return undefined;
    const taskId = stringOrNull(read.taskId);
    const readMessageId = stringOrNull(read.readMessageId);
    const readAt = numberOrNull(read.readAt);
    const seenAt = numberOrNull(read.seenAt);
    const firstMentionId = stringOrNull(read.firstMentionId);
    if (
        taskId === undefined ||
        readMessageId === undefined ||
        readAt === undefined ||
        seenAt === undefined ||
        firstMentionId === undefined ||
        typeof read.mentions !== "number"
    )
        return undefined;
    return {
        agentId: read.agentId,
        taskId,
        readMessageId,
        readAt,
        seenAt,
        mentions: read.mentions,
        firstMentionId,
    };
}

function readSame(left: HappyAgentConversationRead, right: HappyAgentConversationRead): boolean {
    return (
        left.taskId === right.taskId &&
        left.readMessageId === right.readMessageId &&
        left.readAt === right.readAt &&
        left.seenAt === right.seenAt &&
        left.mentions === right.mentions &&
        left.firstMentionId === right.firstMentionId
    );
}

/** `GET /v0/conversation-reads`, every page; `null` on a server without it. */
async function readsList(
    request: HappyCloudRequest,
    signal: AbortSignal,
): Promise<HappyAgentConversationRead[] | null> {
    const reads: HappyAgentConversationRead[] = [];
    let after: string | undefined;
    for (;;) {
        let page: Record<string, unknown> | undefined;
        try {
            page = recordOf(
                await request(
                    "GET",
                    after === undefined
                        ? "v0/conversation-reads"
                        : `v0/conversation-reads?after=${encodeURIComponent(after)}`,
                    undefined,
                    undefined,
                    signal,
                ),
            );
        } catch (error) {
            if (error instanceof HappyCloudRequestRefusal && error.status === 404) return null;
            throw error;
        }
        const listed = Array.isArray(page?.reads) ? page.reads : [];
        for (const value of listed) {
            const read = happyAgentConversationReadOf(value);
            if (read !== undefined) reads.push(read);
        }
        const last = recordOf(listed.at(-1))?.agentId;
        if (page?.complete !== false || typeof last !== "string" || last === after) return reads;
        after = last;
    }
}

export function conversationReadsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappyAgentConversationReadsStore & { [Symbol.dispose](): void } {
    const { request, sync } = deps;
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentConversationReadsSnapshot = {
        availability: "unknown",
        reads: READS_NONE,
    };
    let following: AbortController | undefined;
    let disposed = false;
    /** Counts what was heard; an event's count is kept per conversation. */
    let tick = 0;
    const heardAt = new Map<string, number>();
    /** The listing being read, for the follow whose signal it runs under. */
    let listing: { signal: AbortSignal; again: boolean; done: Promise<void> } | undefined;

    const publish = (next: Partial<HappyAgentConversationReadsSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (merged.availability === snapshot.availability && merged.reads === snapshot.reads)
            return;
        snapshot = merged;
        for (const listener of [...listeners]) listener();
    };

    const adopt = (read: HappyAgentConversationRead): void => {
        const held = snapshot.reads.get(read.agentId);
        if (held !== undefined && readSame(held, read)) return;
        const reads = new Map(snapshot.reads);
        reads.set(read.agentId, read);
        publish({ reads });
    };

    const listRead = (signal: AbortSignal): Promise<void> => {
        // One begun by a follow since stopped answers nobody; this follow reads its own.
        if (listing?.signal === signal) {
            listing.again = true;
            return listing.done;
        }
        if (!happyAgentHealthCapability(sync.health(), "conversationMentions")) {
            publish({ availability: sync.health() === undefined ? "unknown" : "unsupported" });
            return Promise.resolve();
        }
        const entry = { signal, again: false, done: Promise.resolve() };
        entry.done = (async () => {
            const started = tick;
            try {
                const listed = await happyAgentSyncRead(
                    signal,
                    () => readsList(request, signal),
                    noop,
                );
                if (signal.aborted) return;
                if (listed === null) {
                    publish({ availability: "unsupported" });
                    return;
                }
                const reads = new Map<string, HappyAgentConversationRead>();
                for (const read of listed) reads.set(read.agentId, read);
                // What was heard after the listing started is newer than what it says.
                for (const [agentId, at] of heardAt) {
                    if (at <= started) continue;
                    const heard = snapshot.reads.get(agentId);
                    if (heard === undefined) reads.delete(agentId);
                    else reads.set(agentId, heard);
                }
                // Unchanged reads keep their identity, so rows that show them do not change.
                for (const [agentId, read] of reads) {
                    const held = snapshot.reads.get(agentId);
                    if (held !== undefined && readSame(held, read)) reads.set(agentId, held);
                }
                publish({ availability: "available", reads });
            } finally {
                if (listing === entry) listing = undefined;
            }
            if (entry.again && !signal.aborted) await listRead(signal);
        })().catch(noop);
        listing = entry;
        return entry.done;
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: EVENTS })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                void listRead(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) void listRead(signal);
                dropped = false;
            } else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                if (event.type !== "conversation.read.updated") continue;
                if (snapshot.availability === "unsupported") continue;
                const read = happyAgentConversationReadOf(recordOf(event.payload)?.read);
                if (read === undefined) {
                    void listRead(signal);
                    continue;
                }
                tick += 1;
                heardAt.set(read.agentId, tick);
                adopt(read);
                if (snapshot.availability !== "available") void listRead(signal);
            }
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void followLoop(following.signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
