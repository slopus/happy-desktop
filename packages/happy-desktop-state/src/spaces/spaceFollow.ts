import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";

/** A subscription costs one local follower of the connection's shared event stream. */
export function spaceFollowCreate(
    sync: HappyAgentSync,
    read: (signal: AbortSignal) => Promise<void>,
    failed: (error: UserError) => void,
) {
    let stream: AbortController | undefined;
    let reading: AbortController | undefined;
    let again = false;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let count = 0;
    let disposed = false;

    const load = () => {
        if (!stream || debounce) return;
        if (reading) {
            again = true;
            return;
        }
        const own = new AbortController();
        reading = own;
        again = false;
        void read(own.signal)
            .catch((error: unknown) => {
                if (!own.signal.aborted) failed(happyAgentUserError(error));
            })
            .finally(() => {
                if (reading !== own) return;
                reading = undefined;
                if (again) load();
            });
    };
    const cancel = () => {
        if (debounce) clearTimeout(debounce);
        debounce = undefined;
        reading?.abort();
        reading = undefined;
        again = false;
    };
    const stop = () => {
        cancel();
        stream?.abort();
        stream = undefined;
    };
    const follow = async (signal: AbortSignal) => {
        let greeted = false;
        for await (const input of sync.follow({ signal, events: ["spaces.changed"] })) {
            if (signal.aborted) return;
            if (
                input.kind === "update" &&
                input.update.kind !== "event" &&
                input.update.kind !== "state_lost" &&
                input.update.kind !== "connected"
            )
                continue;
            if (input.kind === "error") continue;
            // The initial reconcile and connected pair both precede the first read.
            if (greeted && input.kind === "update" && input.update.kind === "connected" && reading)
                continue;
            greeted = true;
            load();
        }
    };
    return {
        subscribe(unsubscribe: () => void) {
            if (++count === 1 && !disposed) {
                stream = new AbortController();
                const signal = stream.signal;
                void follow(signal).catch((error: unknown) => {
                    if (!signal.aborted) failed(happyAgentUserError(error));
                });
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                if (--count === 0) stop();
            };
        },
        load,
        cancel,
        queryChanged(delayed: boolean) {
            cancel();
            if (!stream) return;
            if (!delayed) return load();
            debounce = setTimeout(() => {
                debounce = undefined;
                load();
            }, 150);
        },
        [Symbol.dispose]() {
            disposed = true;
            stop();
        },
    };
}
