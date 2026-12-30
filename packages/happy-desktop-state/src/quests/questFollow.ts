import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { questHintRead, type QuestHint } from "./questNodeRead.js";

/** How long a `quests.changed` waits for the rest of its burst. */
const SETTLE_MS = 250;
/** The shortest time between two reads that hints ask for: agents change a quest many times a second. */
const SPACING_MS = 1_000;
const RETRY_FIRST_MS = 1_000;
const RETRY_LAST_MS = 30_000;

export interface QuestFollow {
    start(): void;
    stop(): void;
    /** Reads now, or once the read on its way is answered. */
    readNow(): void;
    /** Reads a moment later, with what else changes meanwhile. */
    readSoon(): void;
}

/**
 * Keeps one quest surface current while something shows it: a read at the
 * start and after every reconnect, and one a moment after each hint that
 * `concerns` it. One read is on its way at a time, and a failed one is tried
 * again, later each time, until one answers.
 */
export function questFollowCreate(deps: {
    readonly sync: HappyAgentSync;
    /** Everything may have changed: the first read, or the one after a gap. */
    readonly reset?: () => void;
    /** Whether a hint asks this surface to read again. */
    readonly concerns: (hint: QuestHint) => boolean;
    /** One read; resolves when its answer is applied. */
    readonly read: (signal: AbortSignal) => Promise<"done" | "retry">;
    /** Whether the server is reached at the moment. */
    readonly connected?: (connected: boolean) => void;
}): QuestFollow {
    let following: AbortController | undefined;
    let reading = false;
    let again = false;
    let settle: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = RETRY_FIRST_MS;
    let readAt = 0;

    const read = (signal: AbortSignal): void => {
        if (signal.aborted) return;
        if (reading) {
            again = true;
            return;
        }
        clearTimeout(settle);
        clearTimeout(retry);
        settle = undefined;
        retry = undefined;
        reading = true;
        again = false;
        readAt = Date.now();
        void deps
            .read(signal)
            .catch(() => "retry" as const)
            .then((outcome) => {
                if (signal.aborted) return;
                reading = false;
                if (outcome === "done") retryDelay = RETRY_FIRST_MS;
                if (again) {
                    soon(signal);
                    return;
                }
                if (outcome === "done") return;
                retry = setTimeout(() => read(signal), retryDelay);
                retryDelay = Math.min(retryDelay * 2, RETRY_LAST_MS);
            });
    };
    const soon = (signal: AbortSignal): void => {
        if (settle !== undefined) return;
        const spaced = readAt + SPACING_MS - Date.now();
        settle = setTimeout(
            () => {
                settle = undefined;
                read(signal);
            },
            Math.max(SETTLE_MS, spaced),
        );
    };
    const reset = (signal: AbortSignal): void => {
        deps.reset?.();
        read(signal);
    };

    const loop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of deps.sync.follow({ signal, events: ["quests.changed"] })) {
            if (signal.aborted) return;
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                deps.connected?.(true);
                reset(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") {
                dropped = true;
                if (update.kind === "disconnected") deps.connected?.(false);
            } else if (update.kind === "connected") {
                deps.connected?.(true);
                if (dropped) reset(signal);
                dropped = false;
            } else if (update.kind === "event") {
                if (deps.concerns(questHintRead(update.event))) soon(signal);
            }
        }
    };

    return {
        start() {
            if (following) return;
            const own = new AbortController();
            following = own;
            // The stream can end on its own, such as while the connection is replaced.
            const run = (): void => {
                void loop(own.signal)
                    .catch(() => undefined)
                    .finally(() => {
                        if (!own.signal.aborted) setTimeout(run, RETRY_FIRST_MS);
                    });
            };
            run();
        },
        stop() {
            following?.abort();
            following = undefined;
            clearTimeout(settle);
            clearTimeout(retry);
            settle = undefined;
            retry = undefined;
            reading = false;
            again = false;
            retryDelay = RETRY_FIRST_MS;
        },
        readNow() {
            if (following) read(following.signal);
        },
        readSoon() {
            if (following) soon(following.signal);
        },
    };
}

/** Counts a store's subscribers, following while there is one. */
export function questSubscribers(
    follow: Pick<QuestFollow, "start" | "stop">,
    /** Told before the first of them. */
    access?: { start(): void },
): {
    subscribe(listener: () => void): () => void;
    active(): boolean;
    notify(): void;
    dispose(): void;
} {
    const listeners = new Set<() => void>();
    let disposed = false;
    return {
        subscribe(listener) {
            // One listener may subscribe twice, and each leaves on its own.
            const own = () => listener();
            if (disposed) return () => undefined;
            listeners.add(own);
            if (listeners.size === 1) {
                access?.start();
                follow.start();
            }
            return () => {
                if (listeners.delete(own) && listeners.size === 0) follow.stop();
            };
        },
        active: () => listeners.size > 0,
        notify() {
            for (const listener of listeners) listener();
        },
        dispose() {
            disposed = true;
            listeners.clear();
            follow.stop();
        },
    };
}
