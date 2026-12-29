import { HappyAgentApiError, type HappyAgentClient } from "happy-desktop-client";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserEnvironmentReport } from "../happyAgentConnection/userEnvironment.js";

/** Where the device's own location service says it approximately is. */
export interface HappyDevicePosition {
    readonly latitude: number;
    readonly longitude: number;
    /** The service's own radius. */
    readonly accuracyMeters: number;
    /** When it was there (epoch ms). */
    readonly observedAt: number;
}

export type HappyDeviceLocationReading =
    | { readonly kind: "position"; readonly position: HappyDevicePosition }
    /** The permission is not given, or no longer. */
    | { readonly kind: "denied" }
    /** Allowed, but the device could not tell. */
    | { readonly kind: "unavailable" };

/** What this device keeps of one person's choice on one server. Never a location. */
export interface HappyDeviceLocationRecord {
    readonly sharing: boolean;
    /** The server may hold a location from this device: to be deleted once sharing is off. */
    readonly held: boolean;
    /** The system's permission was missing when sharing last went off. */
    readonly denied: boolean;
    /** When the server last took a reading (epoch ms). */
    readonly reportedAt?: number;
}

export interface HappyDeviceLocationPersistence {
    read(key: string): HappyDeviceLocationRecord | undefined;
    write(key: string, record: HappyDeviceLocationRecord): void;
    /** Turns sharing off in every record that has it on, as `denied`. */
    permissionLost(): void;
    /** Hears every change, from any connection or window of this device. */
    subscribe(listener: () => void): () => void;
}

/** The host's location service. It is touched only while sharing is on or being turned on. */
export interface HappyDeviceLocationHost {
    /** Names the server in what the device keeps. */
    readonly serverId: string;
    readonly persistence: HappyDeviceLocationPersistence;
    /** Whether the system lets Happy read the location. Only `ask` may show its question. */
    access(ask: boolean): Promise<boolean>;
    /** One new approximate reading; never called without access. */
    read(): Promise<HappyDeviceLocationReading>;
    /** What `PUT /v0/environment` says of this device, which the server wants first. */
    readonly environment: () => UserEnvironmentReport;
    readonly foreground: {
        active(): boolean;
        /** Hears the window come to the front. */
        subscribe(listener: () => void): () => void;
    };
}

export interface HappyDeviceLocationSnapshot {
    readonly sharing: boolean;
    /** Turning it on: waiting on the system's question or the first reading. */
    readonly starting: boolean;
    /**
     * `denied`: off, because the system does not let Happy read the location.
     * `unavailable`: the device could not tell where it is.
     */
    readonly problem?: "denied" | "unavailable";
}

/** Whether this device's own approximate location is shared with one server. */
export interface HappyDeviceLocationStore {
    get(): HappyDeviceLocationSnapshot;
    subscribe(listener: () => void): () => void;
    sharingUpdate(sharing: boolean): void;
    [Symbol.dispose](): void;
}

/** Coming to the front takes a new reading only when the last is older than this. */
const READING_FRESH_MS = 15 * 60_000;
const RETRY_MS = 30_000;
const REQUEST_LIMIT_MS = 30_000;
const NONE: HappyDeviceLocationRecord = { sharing: false, held: false, denied: false };

function answered(error: unknown, status: number): boolean {
    return error instanceof HappyAgentApiError && error.status === status;
}

/**
 * One connection's sharing of this device's location: the person's choice, kept on the device per
 * server and account and off until they turn it on, and the server's record kept as it says.
 *
 * Nothing follows the device. One reading is taken when sharing is turned on, and one when the
 * window comes to the front if the last is over 15 minutes old. The system is asked for its
 * permission only by `sharingUpdate(true)`. Found missing, it turns sharing off on every server,
 * and only the person turns it on again.
 *
 * `held` is kept from the moment sharing is turned on until the server answers the deletion that
 * follows turning it off, so a deletion no server heard is made when it is next connected. One
 * request is in flight at a time. Nothing is sent to a server whose health does not say
 * `userLocation`.
 */
export function happyDeviceLocationStoreCreate(deps: {
    readonly client: Pick<
        HappyAgentClient,
        "reportEnvironment" | "reportEnvironmentLocation" | "deleteEnvironmentLocation"
    >;
    readonly sync: HappyAgentSync;
    readonly host: HappyDeviceLocationHost;
    /** Who is signed in; nothing is read or sent until it is known. */
    readonly viewerId: () => string | undefined;
}): HappyDeviceLocationStore {
    const { client, host } = deps;
    const { persistence } = host;
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let starting = false;
    let unavailable = false;
    /** Rises whenever sharing goes on or off, so an older reading never lands. */
    let turn = 0;
    let taking = false;
    /** When a reading was last tried here, whether or not it came. */
    let triedAt: number | undefined;
    /** A reading the server has not taken yet, and whose it is. */
    let pending:
        | {
              readonly key: string;
              readonly position: HappyDevicePosition;
              readonly mutationId: string;
          }
        | undefined;
    let sending = false;
    /** Something changed while a send was finishing. */
    let sendAgain = false;
    let report: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const keyOf = (): string | undefined => {
        const viewerId = deps.viewerId();
        return viewerId === undefined ? undefined : `${host.serverId}|${viewerId}`;
    };
    const recordOf = (key: string | undefined): HappyDeviceLocationRecord =>
        (key === undefined ? undefined : persistence.read(key)) ?? NONE;
    const offered = (): boolean => happyAgentHealthCapability(deps.sync.health(), "userLocation");

    const project = (): HappyDeviceLocationSnapshot => {
        const { sharing, denied } = recordOf(keyOf());
        const problem = unavailable ? "unavailable" : denied && !sharing ? "denied" : undefined;
        return { sharing, starting, ...(problem === undefined || starting ? {} : { problem }) };
    };
    let snapshot = project();
    const publish = (): void => {
        const next = project();
        if (
            next.sharing === snapshot.sharing &&
            next.starting === snapshot.starting &&
            next.problem === snapshot.problem
        )
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    /** Drops what an earlier choice still had under way. */
    const turned = (): void => {
        turn += 1;
        taking = false;
        starting = false;
        unavailable = false;
        triedAt = undefined;
        pending = undefined;
        report?.abort();
    };

    const requestSignal = (...signals: AbortSignal[]): AbortSignal =>
        AbortSignal.any([life.signal, AbortSignal.timeout(REQUEST_LIMIT_MS), ...signals]);

    const reportSend = async (reading: NonNullable<typeof pending>): Promise<void> => {
        report = new AbortController();
        const send = () =>
            client.reportEnvironmentLocation(
                {
                    deviceId: host.environment().deviceId,
                    ...reading.position,
                    mutationId: reading.mutationId,
                },
                { signal: requestSignal(report!.signal) },
            );
        try {
            await send();
        } catch (error) {
            // A server that never heard of this device wants its environment first.
            if (!answered(error, 404)) throw error;
            await client.reportEnvironment(host.environment(), {
                signal: requestSignal(report.signal),
            });
            await send();
        }
    };

    /** Makes the server's record one step more like the choice; false once it is. */
    const step = async (): Promise<boolean> => {
        const key = keyOf();
        if (key === undefined) return false;
        const record = recordOf(key);
        if (!record.sharing) {
            if (!record.held) return false;
            await client.deleteEnvironmentLocation(host.environment().deviceId, {
                signal: requestSignal(),
            });
            const now = recordOf(key);
            // Turned on again meanwhile, the server may hold one again.
            if (!now.sharing) persistence.write(key, { ...now, held: false });
            return true;
        }
        const reading = pending;
        if (reading === undefined || reading.key !== key) return false;
        try {
            await reportSend(reading);
        } catch (error) {
            // The choice changed under it, and the next step follows the new one.
            if (pending !== reading) return true;
            // Refused for what it says, so saying it again is no use.
            if (!answered(error, 400)) throw error;
            pending = undefined;
            return true;
        }
        if (pending !== reading) return true;
        pending = undefined;
        persistence.write(key, { ...recordOf(key), reportedAt: reading.position.observedAt });
        return true;
    };

    const send = (): void => {
        if (life.signal.aborted || !offered()) return;
        if (sending) {
            sendAgain = true;
            return;
        }
        if (retry !== undefined) clearTimeout(retry);
        retry = undefined;
        sending = true;
        void (async () => {
            let failed = false;
            try {
                do sendAgain = false;
                while (!life.signal.aborted && ((await step()) || sendAgain));
            } catch {
                failed = true;
            }
            sending = false;
            if (failed && !life.signal.aborted)
                retry = setTimeout(() => {
                    retry = undefined;
                    // A deletion is owed whatever the window does; a reading waits for the person.
                    if (!snapshot.sharing || host.foreground.active()) send();
                }, RETRY_MS);
        })();
    };

    const take = async (key: string, ask: boolean): Promise<void> => {
        const mine = turn;
        const current = (): boolean => !life.signal.aborted && mine === turn && keyOf() === key;
        taking = true;
        const denied = (): void => {
            turned();
            persistence.permissionLost();
            if (ask) persistence.write(key, { ...recordOf(key), sharing: false, denied: true });
            publish();
            send();
        };
        try {
            const allowed = await host.access(ask);
            if (!current()) return;
            if (!allowed) {
                denied();
                return;
            }
            if (!ask) {
                const last = Math.max(recordOf(key).reportedAt ?? 0, triedAt ?? 0);
                if (Date.now() - last < READING_FRESH_MS || !host.foreground.active()) return;
            }
            triedAt = Date.now();
            const reading = await host.read();
            if (!current()) return;
            if (reading.kind === "denied") {
                denied();
                return;
            }
            unavailable = reading.kind === "unavailable";
            if (reading.kind === "position")
                pending = {
                    key,
                    position: reading.position,
                    mutationId: globalThis.crypto.randomUUID(),
                };
            if (ask) {
                // Still `starting` while it is written, so hearing it ends nothing.
                persistence.write(key, { sharing: true, held: true, denied: false });
                starting = false;
            }
            publish();
            send();
        } catch {
            // A host that cannot answer says nothing about the permission.
            if (!current()) return;
            starting = false;
            unavailable = true;
            publish();
        } finally {
            if (mine === turn) taking = false;
        }
    };

    /** The window is in front, or the server has just been reached while it is. */
    const foregrounded = (): void => {
        const key = keyOf();
        if (key === undefined || taking || !offered() || !host.foreground.active()) return;
        if (!recordOf(key).sharing) return;
        void take(key, false);
        send();
    };

    const persistenceUnsubscribe = persistence.subscribe(() => {
        if (!starting && recordOf(keyOf()).sharing !== snapshot.sharing) turned();
        publish();
        send();
    });
    const foregroundUnsubscribe = host.foreground.subscribe(foregrounded);
    void (async () => {
        for await (const input of deps.sync.follow({ signal: life.signal, events: [] }))
            if (
                input.kind === "bootstrap" ||
                input.kind === "reconcile" ||
                (input.kind === "update" && input.update.kind === "connected")
            ) {
                publish();
                send();
                foregrounded();
            }
    })().catch(() => undefined);

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return () => undefined;
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
        sharingUpdate(sharing) {
            const key = keyOf();
            if (life.signal.aborted || key === undefined) return;
            if (sharing && (starting || snapshot.sharing)) return;
            turned();
            if (sharing) {
                starting = true;
                publish();
                void take(key, true);
                return;
            }
            persistence.write(key, { ...recordOf(key), sharing: false, denied: false });
            publish();
            send();
        },
        [Symbol.dispose]() {
            life.abort();
            turn += 1;
            persistenceUnsubscribe();
            foregroundUnsubscribe();
            if (retry !== undefined) clearTimeout(retry);
            listeners.clear();
        },
    };
}
