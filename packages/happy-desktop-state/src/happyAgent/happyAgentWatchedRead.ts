import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentReadRetryCreate } from "./happyAgentReadRetry.js";

/**
 * One answer of the server's, read while something watches it and again on
 * every event that changes it. It starts over when nothing watches any more,
 * as what it held may change unwatched.
 */
export interface HappyAgentWatchedRead<T> {
    get(): T;
    subscribe(listener: () => void): () => void;
    /** Replaces what is shown, as starting over after a failure does. */
    set(next: T): void;
    /** Reads again, once more when a read is already on its way. */
    read(): void;
    [Symbol.dispose](): void;
}

export function happyAgentWatchedReadCreate<T>(options: {
    readonly initial: T;
    readonly sync: HappyAgentSync | undefined;
    /** Each is a hint answered by one read. */
    readonly events: Parameters<HappyAgentSync["follow"]>[0]["events"];
    /** Answers `before` itself when nothing changed. */
    readonly read: (signal: AbortSignal, before: T) => Promise<T>;
    /** What a failed read leaves shown; `before` itself keeps it. */
    readonly failed: (error: unknown, before: T) => T;
}): HappyAgentWatchedRead<T> {
    const store = createStore<{ readonly value: T }>()(() => ({ value: options.initial }));
    const listeners = new Set<() => void>();
    let disposed = false;
    /** The read on its way; one nobody waits for any more is aborted and never answers. */
    let reading: AbortController | undefined;
    /** A hint arrived during a read, which may have been answered before it. */
    let readAgain = false;
    let follow: AbortController | undefined;

    const set = (value: T): void => {
        if (store.getState().value !== value) store.setState({ value }, true);
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        const active = new AbortController();
        reading = active;
        readAgain = false;
        void options
            .read(active.signal, store.getState().value)
            .then(
                (next) => {
                    if (active.signal.aborted) return;
                    retry.reset();
                    set(next);
                },
                (error: unknown) => {
                    if (active.signal.aborted) return;
                    retry.failed(error);
                    set(options.failed(error, store.getState().value));
                },
            )
            .finally(() => {
                if (reading !== active) return;
                reading = undefined;
                if (readAgain) load();
            });
    }

    const retry = happyAgentReadRetryCreate(load);

    const followStart = (): void => {
        if (!options.sync || follow) return;
        const sync = options.sync;
        const active = new AbortController();
        follow = active;
        void (async () => {
            for await (const input of sync.follow({
                signal: active.signal,
                events: options.events,
            })) {
                if (
                    input.kind === "bootstrap" ||
                    input.kind === "reconcile" ||
                    (input.kind === "update" && input.update.kind === "event")
                )
                    load();
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follow === active) follow = undefined;
            });
    };

    const stop = (): void => {
        retry.reset();
        follow?.abort();
        follow = undefined;
        reading?.abort();
        reading = undefined;
        readAgain = false;
        set(options.initial);
    };

    return {
        get: () => store.getState().value,
        subscribe(listener) {
            if (disposed) return () => undefined;
            const unsubscribe = store.subscribe(listener);
            listeners.add(listener);
            if (listeners.size === 1) {
                followStart();
                // Subscribing during React's commit never publishes synchronously.
                queueMicrotask(load);
            }
            return () => {
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        set,
        read: load,
        [Symbol.dispose]() {
            disposed = true;
            listeners.clear();
            stop();
        },
    };
}
