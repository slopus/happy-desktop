import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";

/*
 * Who has seen one conversation, an agent's or a channel's, and how far each
 * read (docs/sidebar-folders-mentions-presence.md, 5; API.md, "Seen by").
 */

/** The conversation seen. */
export type HappySeenConversation =
    | { readonly kind: "agent"; readonly agentId: string }
    | { readonly kind: "channel"; readonly channelId: string };

/** One person's place in the conversation. */
export interface HappySeenRead {
    readonly userId: string;
    /** The newest message they read, or `null` before the first. */
    readonly readMessageId: string | null;
    /** That message's time. */
    readonly readAt: number | null;
    /** When they were last here. */
    readonly seenAt: number | null;
}

export interface HappySeenSnapshot {
    readonly status: "loading" | "ready" | "missing";
    /** Everyone who has read it and still sees it, the reader included, last here first. */
    readonly reads: readonly HappySeenRead[];
}

export interface HappySeenStore {
    get(): HappySeenSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

const READS_NONE: readonly HappySeenRead[] = [];
const EVENTS = ["conversation.seen", "messaging.seen.updated"] as const;
const noop = () => undefined;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const numberOrNull = (value: unknown): number | null => (typeof value === "number" ? value : null);

function readsRead(value: unknown): readonly HappySeenRead[] | undefined {
    const reads = recordOf(value)?.reads;
    if (!Array.isArray(reads)) return undefined;
    return reads.flatMap((entry): HappySeenRead[] => {
        const read = recordOf(entry);
        if (typeof read?.userId !== "string") return [];
        const readAt = numberOrNull(read.readAt);
        return [
            {
                userId: read.userId,
                readMessageId: typeof read.readMessageId === "string" ? read.readMessageId : null,
                readAt,
                // A channel's last change of place is when its member was last here.
                seenAt: numberOrNull(read.seenAt) ?? readAt,
            },
        ];
    });
}

const readSame = (left: HappySeenRead, right: HappySeenRead): boolean =>
    left.userId === right.userId &&
    left.readMessageId === right.readMessageId &&
    left.readAt === right.readAt &&
    left.seenAt === right.seenAt;

/**
 * One conversation's "seen by", kept live while something shows it.
 *
 * The constructor opens nothing. The first subscriber reads who has seen it
 * and follows `conversation.seen` or `messaging.seen.updated` for it: each is
 * a hint to read again, as is a reconnect, so the list is always the server's.
 */
export function happySeenStoreCreate(deps: {
    readonly conversation: HappySeenConversation;
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappySeenStore {
    const { conversation, request, sync } = deps;
    const path =
        conversation.kind === "agent"
            ? `v0/agents/${encodeURIComponent(conversation.agentId)}/reads`
            : `v0/messaging/channels/${encodeURIComponent(conversation.channelId)}/reads`;
    const listeners = new Set<() => void>();
    let snapshot: HappySeenSnapshot = { status: "loading", reads: READS_NONE };
    let following: AbortController | undefined;
    let reading: AbortSignal | undefined;
    let refresh = false;
    const life = new AbortController();

    const publish = (next: HappySeenSnapshot): void => {
        // Unchanged reads keep their identity, so nothing that shows them redraws.
        const before = new Map(snapshot.reads.map((read) => [read.userId, read]));
        const reads = next.reads.map((read) => {
            const was = before.get(read.userId);
            return was !== undefined && readSame(was, read) ? was : read;
        });
        const same =
            next.status === snapshot.status &&
            reads.length === snapshot.reads.length &&
            reads.every((read, index) => read === snapshot.reads[index]);
        if (same) return;
        snapshot = { status: next.status, reads: reads.length === 0 ? READS_NONE : reads };
        for (const listener of listeners) listener();
    };

    /** Reads who has seen it, and again for every hint heard while a read was under way. */
    const reread = (signal: AbortSignal): void => {
        refresh = true;
        if (reading === signal) return;
        reading = signal;
        void (async () => {
            try {
                while (!signal.aborted && refresh) {
                    refresh = false;
                    const reads = await happyAgentSyncRead(
                        signal,
                        async () => {
                            try {
                                return readsRead(
                                    await request("GET", path, undefined, undefined, signal),
                                );
                            } catch (error) {
                                if (
                                    error instanceof HappyCloudRequestRefusal &&
                                    (error.status === 404 || error.status === 403)
                                )
                                    return null;
                                throw error;
                            }
                        },
                        noop,
                    );
                    if (signal.aborted) return;
                    if (reads === null) publish({ status: "missing", reads: READS_NONE });
                    else if (reads !== undefined) publish({ status: "ready", reads });
                }
            } finally {
                if (reading === signal) reading = undefined;
            }
        })().catch(noop);
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                reread(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) reread(signal);
                dropped = false;
            } else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                const payload = recordOf(event.payload);
                const named =
                    conversation.kind === "agent"
                        ? event.type === "conversation.seen" &&
                          payload?.agentId === conversation.agentId
                        : event.type === "messaging.seen.updated" &&
                          payload?.channelId === conversation.channelId;
                if (named) reread(signal);
            }
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (following === undefined) {
                following = new AbortController();
                // Following answers at once with a bootstrap or a reconcile,
                // which reads the first time.
                const signal = AbortSignal.any([following.signal, life.signal]);
                void followLoop(signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
            };
        },
        [Symbol.dispose]() {
            life.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
