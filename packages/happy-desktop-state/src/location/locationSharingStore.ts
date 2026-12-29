import type { HappyAgentClient } from "happy-desktop-client";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";

export interface HappyLocationSharingSnapshot {
    /** True until the first answer, so nothing is claimed early. */
    readonly loading: boolean;
    /** Teammates see the reader's location on their profile. */
    readonly profileLocation: boolean;
    readonly saving: boolean;
    /** Why the last change was refused or failed. */
    readonly error?: string;
}

/** Whether teammates see the reader's location on their profile, as one server keeps it. */
export interface HappyLocationSharingStore {
    get(): HappyLocationSharingSnapshot;
    subscribe(listener: () => void): () => void;
    profileLocationUpdate(shown: boolean): void;
    [Symbol.dispose](): void;
}

const noop = () => undefined;

/**
 * The constructor opens nothing. The first subscriber reads the reader's environment and reads it
 * again on `user_environment.current.updated` and a reconnect, so a change made on another device shows.
 */
export function happyLocationSharingStoreCreate(deps: {
    readonly client: Pick<HappyAgentClient, "getEnvironment" | "updateEnvironmentSharing">;
    readonly sync: HappyAgentSync;
}): HappyLocationSharingStore {
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let snapshot: HappyLocationSharingSnapshot = {
        loading: true,
        profileLocation: false,
        saving: false,
    };
    let following: AbortController | undefined;
    let reading = false;
    let readAgain = false;
    /** Counts the changes made here, so an older read never undoes one. */
    let changes = 0;
    /** A change that got no answer: the same one made again is the same mutation. */
    let attempt: { readonly profileLocation: boolean; readonly mutationId: string } | undefined;

    const publish = (next: HappyLocationSharingSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const read = (signal: AbortSignal): void => {
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        void (async () => {
            try {
                do {
                    readAgain = false;
                    let before = changes;
                    const answer = await happyAgentSyncRead(
                        signal,
                        () => {
                            before = changes;
                            return deps.client.getEnvironment({ signal });
                        },
                        noop,
                    );
                    if (signal.aborted) return;
                    if (changes !== before || snapshot.saving) {
                        // The change's own answer reads again once it is settled.
                        continue;
                    }
                    const profileLocation = answer.profileLocation === true;
                    if (snapshot.loading || snapshot.profileLocation !== profileLocation)
                        publish({ ...snapshot, loading: false, profileLocation });
                } while (readAgain);
            } catch {
                // Only an ended follow gives up; the next one reads afresh.
            } finally {
                reading = false;
                if (signal.aborted && following !== undefined) read(following.signal);
            }
        })();
    };

    const follow = async (signal: AbortSignal): Promise<void> => {
        for await (const input of deps.sync.follow({
            signal,
            events: ["user_environment.current.updated"],
        })) {
            if (signal.aborted) return;
            if (
                input.kind === "bootstrap" ||
                input.kind === "reconcile" ||
                (input.kind === "update" &&
                    (input.update.kind === "connected" ||
                        input.update.kind === "state_lost" ||
                        input.update.kind === "event"))
            )
                read(signal);
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (following === undefined) {
                following = new AbortController();
                const { signal } = following;
                void follow(signal).catch(noop);
                read(signal);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
            };
        },
        profileLocationUpdate(shown) {
            if (life.signal.aborted || snapshot.loading || snapshot.saving) return;
            if (snapshot.profileLocation === shown) return;
            if (attempt?.profileLocation !== shown)
                attempt = { profileLocation: shown, mutationId: globalThis.crypto.randomUUID() };
            changes += 1;
            publish({ loading: false, profileLocation: shown, saving: true });
            const settled = (next: HappyLocationSharingSnapshot): void => {
                if (life.signal.aborted) return;
                changes += 1;
                publish(next);
                if (following !== undefined) read(following.signal);
            };
            void deps.client.updateEnvironmentSharing(attempt, { signal: life.signal }).then(
                (answer) => {
                    attempt = undefined;
                    settled({
                        loading: false,
                        profileLocation: answer.profileLocation === true,
                        saving: false,
                    });
                },
                (failure: unknown) =>
                    settled({
                        loading: false,
                        profileLocation: !shown,
                        saving: false,
                        error: happyAgentUserError(failure).message,
                    }),
            );
        },
        [Symbol.dispose]() {
            life.abort();
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
