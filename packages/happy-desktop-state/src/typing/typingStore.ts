import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";

/*
 * Who is typing in one conversation, an agent's or a channel's, and the
 * reader's own typing told to the others (docs/sidebar-folders-mentions-presence.md, 6;
 * API.md, "Typing").
 */

/** The conversation typed in. */
export type HappyTypingConversation =
    | { readonly kind: "agent"; readonly agentId: string }
    | { readonly kind: "channel"; readonly channelId: string };

export interface HappyTypingSnapshot {
    /** The people typing now, the reader included, who started first first. */
    readonly typists: readonly string[];
}

export interface HappyTypingStore {
    get(): HappyTypingSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Says whether the reader is writing here: `true` on each change to a
     * draft with words in it, `false` when it is sent or emptied. Told to the
     * server at most every 3 s while it stays `true`.
     */
    typingUpdate(typing: boolean): void;
    [Symbol.dispose](): void;
}

const TYPISTS_NONE: readonly string[] = [];
const EVENTS = ["conversation.typing"] as const;
/** How often a draft still being written is told again; the server keeps each for 6 s. */
const TYPING_REPEAT_MS = 3_000;
/** The longest anyone is shown typing from one event, whatever it says. */
const TYPING_LONGEST_MS = 60_000;
/** How long one telling may take before it is given up; a later one says it again. */
const TELL_DEADLINE_MS = 5_000;
const noop = () => undefined;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/**
 * One conversation's typing, kept while something shows it.
 *
 * The constructor opens nothing. The first subscriber follows
 * `conversation.typing` for it. Those events are live only, with no list or
 * snapshot to read instead, so each one is the state itself: someone typing
 * until its `expiresAt`, or not. The time left is counted on the server's own
 * clock, `expiresAt` less the event's `occurredAt`, from when it arrives, so a
 * stop that is lost clears itself whatever this computer's clock says. A
 * dropped stream drops everyone, since the stops it carried are gone.
 */
export function happyTypingStoreCreate(deps: {
    readonly conversation: HappyTypingConversation;
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappyTypingStore {
    const { conversation, request, sync } = deps;
    const path =
        conversation.kind === "agent"
            ? `v0/agents/${encodeURIComponent(conversation.agentId)}/typing`
            : `v0/messaging/channels/${encodeURIComponent(conversation.channelId)}/typing`;
    const listeners = new Set<() => void>();
    let snapshot: HappyTypingSnapshot = { typists: TYPISTS_NONE };
    /** When each typist stops being shown, on this computer's clock. */
    const until = new Map<string, number>();
    let expiry: ReturnType<typeof setTimeout> | undefined;
    let following: AbortController | undefined;
    /** When the reader's typing was last told, while it is on, on a monotonic clock. */
    let toldAt: number | undefined;
    /** The server refused this reader's typing here; not told again until shown afresh. */
    let refused = false;
    /** One telling at a time, so a stop never overtakes its start. */
    let telling = false;
    /** What to tell once the telling under way ends: only the latest counts. */
    let pending: boolean | undefined;
    const life = new AbortController();

    const publish = (): void => {
        const typists = [...until.keys()];
        if (
            typists.length === snapshot.typists.length &&
            typists.every((userId, index) => userId === snapshot.typists[index])
        )
            return;
        snapshot = { typists: typists.length === 0 ? TYPISTS_NONE : typists };
        for (const listener of listeners) listener();
    };

    /** Drops whoever has run out, and waits for the next to. */
    const expire = (): void => {
        if (expiry !== undefined) clearTimeout(expiry);
        expiry = undefined;
        const now = performance.now();
        let next = Infinity;
        for (const [userId, end] of until) {
            if (end <= now) until.delete(userId);
            else next = Math.min(next, end);
        }
        publish();
        if (next !== Infinity && following !== undefined) expiry = setTimeout(expire, next - now);
    };

    const clear = (): void => {
        until.clear();
        expire();
    };

    const heard = (occurredAt: unknown, payload: Record<string, unknown>): void => {
        const userId = payload.userId;
        if (typeof userId !== "string" || typeof payload.typing !== "boolean") return;
        if (!payload.typing) {
            until.delete(userId);
            expire();
            return;
        }
        if (typeof payload.expiresAt !== "number" || typeof occurredAt !== "number") return;
        const left = Math.min(payload.expiresAt - occurredAt, TYPING_LONGEST_MS);
        if (left <= 0) return;
        // A repeat keeps its place among the typists; only its end moves.
        until.set(userId, performance.now() + left);
        expire();
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            // An input already on its way when the follow ended is not heard.
            if (signal.aborted) return;
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") clear();
            else if (update.kind === "event") {
                const event = update.event as {
                    readonly type: string;
                    readonly occurredAt: unknown;
                    readonly payload: unknown;
                };
                const payload = recordOf(event.payload);
                if (event.type !== "conversation.typing" || payload === undefined) continue;
                const named =
                    conversation.kind === "agent"
                        ? payload.agentId === conversation.agentId
                        : payload.channelId === conversation.channelId;
                if (named) heard(event.occurredAt, payload);
            }
        }
    };

    /**
     * Tells the server, one request at a time, each given up after a few
     * seconds. Whatever is asked meanwhile replaces what was waiting, so a
     * slow request never leaves starts to replay after a stop: the last word
     * is the one said.
     */
    const tell = (typing: boolean): void => {
        pending = typing;
        if (telling) return;
        telling = true;
        void (async () => {
            try {
                while (pending !== undefined && !refused) {
                    const next = pending;
                    pending = undefined;
                    // Nothing more is started once the store is gone; its stop still goes.
                    if (next && life.signal.aborted) continue;
                    try {
                        await request(
                            "POST",
                            path,
                            { typing: next },
                            undefined,
                            AbortSignal.timeout(TELL_DEADLINE_MS),
                        );
                    } catch (error) {
                        // Not allowed to write here: nothing more is said while
                        // it is shown. Anything else is let go, since a repeat or
                        // the 6 s expiry covers it.
                        if (
                            error instanceof HappyCloudRequestRefusal &&
                            (error.status === 403 || error.status === 404 || error.status === 409)
                        )
                            refused = true;
                    }
                }
            } finally {
                telling = false;
                pending = undefined;
            }
        })();
    };

    const typingUpdate = (typing: boolean): void => {
        if (refused) return;
        const now = performance.now();
        if (typing) {
            if (life.signal.aborted) return;
            if (toldAt !== undefined && now - toldAt < TYPING_REPEAT_MS) return;
            toldAt = now;
            tell(true);
        } else if (toldAt !== undefined) {
            toldAt = undefined;
            tell(false);
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (following === undefined) {
                // Shown afresh: a refusal from before, such as a channel left
                // since rejoined, is tried again.
                refused = false;
                following = new AbortController();
                const signal = AbortSignal.any([following.signal, life.signal]);
                void followLoop(signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
                // Nothing here shows the conversation any more: whoever is
                // typing is forgotten, and the reader's own draft stops.
                clear();
                typingUpdate(false);
            };
        },
        typingUpdate,
        [Symbol.dispose]() {
            typingUpdate(false);
            life.abort();
            following = undefined;
            listeners.clear();
            clear();
        },
    };
}
