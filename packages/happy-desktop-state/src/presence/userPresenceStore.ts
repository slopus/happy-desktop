import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual } from "../happyAgent/happyAgentSupport.js";
import {
    happyUserPresenceRead,
    happyUserStatusRead,
    type HappyUserPresence,
    type HappyUserStatus,
} from "./userPresence.js";

export interface HappyUserPresenceSnapshot {
    /** The server says who is online, whether or not this member has a presence. */
    readonly presenceOffered: boolean;
    /** `null` until it is read, for someone who has none, and where the server says nothing. */
    readonly presence: HappyUserPresence | null;
    /** `null` until it is read, and for someone who set none. */
    readonly status: HappyUserStatus | null;
}

export interface HappyUserPresenceStore {
    get(): HappyUserPresenceSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

const EVENTS = ["presence.updated", "profile.updated"] as const;
const noop = () => undefined;

/**
 * One member's presence and status, kept while something shows them.
 *
 * The constructor opens nothing. The first subscriber reads the member and
 * follows two events: `presence.updated` carries the presence itself and is
 * applied as it comes, and `profile.updated` says to read them again, as a
 * reconnect does. A presence heard while a read is under way is newer than
 * that read's answer, and stays.
 */
export function happyUserPresenceStoreCreate(deps: {
    readonly userId: string;
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** What the server says it can now: each is shown only while it does. */
    readonly offered: () => { readonly presence: boolean; readonly status: boolean };
}): HappyUserPresenceStore {
    const { userId, request, sync } = deps;
    const path = `v0/users?ids=${encodeURIComponent(userId)}`;
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let snapshot: HappyUserPresenceSnapshot = {
        presenceOffered: deps.offered().presence,
        presence: null,
        status: null,
    };
    let following: AbortController | undefined;
    let reading = false;
    let readAgain = false;
    /** Counts the presences heard, so a read knows whether one came after it was asked. */
    let heard = 0;

    const set = (next: Pick<HappyUserPresenceSnapshot, "presence" | "status">): void => {
        const offered = deps.offered();
        const shown: HappyUserPresenceSnapshot = {
            presenceOffered: offered.presence,
            presence: offered.presence ? next.presence : null,
            status: offered.status ? next.status : null,
        };
        if (deepEqual(snapshot, shown)) return;
        snapshot = shown;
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
                    let before = heard;
                    const answer = await happyAgentSyncRead(
                        signal,
                        () => {
                            before = heard;
                            return request("GET", path, undefined, undefined, signal);
                        },
                        noop,
                    );
                    if (signal.aborted) return;
                    const users = (answer as { readonly users?: unknown } | null)?.users;
                    const user = Array.isArray(users)
                        ? (users as readonly (Readonly<Record<string, unknown>> | null)[]).find(
                              (entry) => entry?.id === userId,
                          )
                        : undefined;
                    set({
                        presence:
                            heard === before
                                ? happyUserPresenceRead(user?.presence)
                                : snapshot.presence,
                        status: happyUserStatusRead(user?.status),
                    });
                } while (readAgain);
            } catch {
                // Only an ended follow gives up; the next one reads afresh.
            } finally {
                reading = false;
                // Shown again while the read of an ended follow was winding down.
                if (signal.aborted && following !== undefined && !life.signal.aborted)
                    read(following.signal);
            }
        })();
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (signal.aborted) return;
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                read(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "connected" || update.kind === "state_lost") read(signal);
            else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                const payload = event.payload as Readonly<Record<string, unknown>> | null;
                if (payload?.userId !== userId) continue;
                if (event.type === "profile.updated") read(signal);
                else if (event.type === "presence.updated") {
                    const presence = happyUserPresenceRead(payload);
                    if (presence === null) continue;
                    heard += 1;
                    set({ ...snapshot, presence });
                }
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
                const { signal } = following;
                void followLoop(signal).catch(noop);
                read(signal);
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
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
