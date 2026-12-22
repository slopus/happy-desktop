import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { HAPPY_AGENT_STICKER_EVENTS, type HappyAgentStickersApi } from "./stickerRead.js";
import type {
    HappyAgentStickerPackId,
    HappyAgentStickerPackRead,
    HappyAgentStickersAvailability,
    HappyAgentStickersAvailablePersistence,
    HappyAgentStickersSnapshot,
    HappyAgentStickersStore,
} from "./stickerTypes.js";

const noop = () => undefined;
const NONE: readonly never[] = [];

/** Whether the server keeps stickers, as its health last said. */
export function stickersAvailability(sync: HappyAgentSync): HappyAgentStickersAvailability {
    const health = sync.health();
    if (health === undefined) return "unknown";
    return happyAgentHealthCapability(health, "stickers") ? "available" : "unsupported";
}

/**
 * The reader's stickers. Subscribing follows them: the whole picker is one
 * read, taken again on every reconcile and after each hint. Hints that come
 * while a read is on its way are answered by one more read after it.
 */
export function stickersStoreCreate(deps: {
    readonly api: HappyAgentStickersApi;
    readonly sync: HappyAgentSync;
    readonly availablePersistence?: HappyAgentStickersAvailablePersistence;
}): HappyAgentStickersStore & { refresh(): void; [Symbol.dispose](): void } {
    const { api, sync } = deps;
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let snapshot: HappyAgentStickersSnapshot = {
        availability: stickersAvailability(sync),
        available: deps.availablePersistence?.read() ?? false,
        packs: NONE,
        recent: NONE,
        serverRecent: NONE,
        loading: true,
        error: null,
        openPack: null,
    };
    let following: AbortController | undefined;
    let reading = false;
    let again = false;
    let packReading: AbortController | undefined;

    const publish = (next: Partial<HappyAgentStickersSnapshot>): void => {
        if (
            (Object.keys(next) as (keyof HappyAgentStickersSnapshot)[]).every(
                (key) => next[key] === snapshot[key],
            )
        )
            return;
        snapshot = { ...snapshot, ...next };
        for (const listener of listeners) listener();
    };

    /** The held value while it says the same, so an unchanged picker is never redrawn. */
    const kept = <T>(held: T, read: T): T =>
        JSON.stringify(held) === JSON.stringify(read) ? held : read;

    const listRead = async (signal: AbortSignal): Promise<void> => {
        if (reading) {
            again = true;
            return;
        }
        reading = true;
        try {
            do {
                again = false;
                const read = await happyAgentSyncRead(
                    signal,
                    () => api.list(signal),
                    (error) => publish({ error: happyAgentUserError(error) }),
                );
                if (signal.aborted) return;
                deps.availablePersistence?.write(read.available);
                publish({
                    available: read.available,
                    packs: kept(snapshot.packs, read.packs),
                    recent: kept(snapshot.recent, read.recent),
                    serverRecent: kept(snapshot.serverRecent, read.serverRecent),
                    loading: false,
                    error: null,
                });
            } while (again);
        } finally {
            reading = false;
            // Followed again while this read was being given up.
            const next = following?.signal;
            if (again && next && next !== signal && !next.aborted) void listRead(next).catch(noop);
        }
    };

    const reconcile = (signal: AbortSignal): void => {
        const availability = stickersAvailability(sync);
        publish({ availability });
        if (availability === "available") void listRead(signal).catch(noop);
        else
            publish({
                packs: NONE,
                recent: NONE,
                serverRecent: NONE,
                loading: availability === "unknown",
            });
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({
            signal,
            events: [...HAPPY_AGENT_STICKER_EVENTS],
        })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                reconcile(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) reconcile(signal);
                dropped = false;
            } else if (update.kind === "event" && snapshot.availability === "available")
                void listRead(signal).catch(noop);
        }
    };

    const packPublish = (id: HappyAgentStickerPackId, read: HappyAgentStickerPackRead): void => {
        if (snapshot.openPack?.id === id) publish({ openPack: { id, read } });
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void followLoop(following.signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                // Nobody shows them: they are read again when someone does.
                following?.abort();
                following = undefined;
            };
        },
        packOpen(id) {
            if (life.signal.aborted) return;
            packReading?.abort();
            const held = snapshot.packs.find((pack) => pack.id === id);
            if (held) {
                packReading = undefined;
                publish({ openPack: { id, read: { status: "ready", pack: held } } });
                return;
            }
            const reader = new AbortController();
            packReading = reader;
            publish({ openPack: { id, read: { status: "loading" } } });
            void api.pack(id, reader.signal).then(
                (pack) => {
                    if (reader.signal.aborted) return;
                    packPublish(id, pack ? { status: "ready", pack } : { status: "missing" });
                },
                (error: unknown) => {
                    if (reader.signal.aborted) return;
                    packPublish(id, { status: "failed", error: happyAgentUserError(error) });
                },
            );
        },
        refresh() {
            const signal = following?.signal;
            // Unfollowed, it is read when someone next shows it.
            if (signal && !signal.aborted && snapshot.availability === "available")
                void listRead(signal).catch(noop);
        },
        packClose() {
            packReading?.abort();
            packReading = undefined;
            publish({ openPack: null });
        },
        [Symbol.dispose]() {
            life.abort();
            packReading?.abort();
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
