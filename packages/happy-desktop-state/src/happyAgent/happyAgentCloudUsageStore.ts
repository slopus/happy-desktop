import { createStore } from "zustand/vanilla";
import type { HappyAgentCloudProvidersSnapshot } from "./happyAgentCloudProvidersStore.js";
import { happyAgentCloudRouteMissing } from "./happyAgentCloudProviders.js";
import type { HappyAgentCloudUsage, HappyAgentCloudUsageApi } from "./happyAgentCloudUsage.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";

/** What is known about one connection's accounts. */
export interface HappyAgentCloudUsageReading {
    /** The latest summary; absent until the first one lands. */
    readonly usage?: HappyAgentCloudUsage;
}

export interface HappyAgentCloudUsageSnapshot {
    /**
     * By connection ID, for the connections whose accounts the reader may see.
     * A connection the server keeps no usage for, or will not show this
     * reader, is absent rather than an error: its accounts are listed without it.
     */
    readonly readings: ReadonlyMap<string, HappyAgentCloudUsageReading>;
    /** True while the server is reading accounts from their vendors again. */
    readonly refreshing: boolean;
}

/**
 * How much of each Happy Cloud provider's pooled accounts is used, for
 * Settings and the model picker. Read while watched: every minute, for each
 * provider the providers list shows with its credentials. The server has no
 * realtime channel for usage yet, so this polls only while subscribed.
 *
 * Polling only reads what the server last heard from each vendor, which moves
 * when an account runs. Refreshing has the server ask each vendor again.
 */
export interface HappyAgentCloudUsageStore {
    get(): HappyAgentCloudUsageSnapshot;
    /**
     * Someone asked to re-check every account now, however recently each was
     * read. Settles once every connection has answered; the readings land in
     * the snapshot.
     */
    usageRefresh(): Promise<void>;
    /**
     * Someone opened a surface that lists the accounts: refreshes them unless
     * they were refreshed within the last hour.
     */
    usageRefreshStale(): void;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

export interface HappyAgentCloudUsageStoreDeps {
    readonly api: HappyAgentCloudUsageApi;
    /** The providers list, whose connections with visible credentials are the ones read. */
    readonly providers: {
        get(): HappyAgentCloudProvidersSnapshot;
        subscribe(listener: () => void): () => void;
    };
    /** How often the summary is read again. */
    readonly intervalMs?: number;
}

const USAGE_INTERVAL_MS = 60_000;
/** Opening a surface refreshes the accounts from their vendors at most this often. */
const REFRESH_STALE_MS = 60 * 60_000;
const NO_READINGS: ReadonlyMap<string, HappyAgentCloudUsageReading> = new Map();

/** The connections worth reading: those with credentials to show. */
function watchedOf(snapshot: HappyAgentCloudProvidersSnapshot): readonly string[] {
    return snapshot.connections
        .filter(
            (connection) =>
                connection.credentials !== undefined && connection.credentials.length > 0,
        )
        .map((connection) => connection.id);
}

/** A refusal that will not change by asking again: no such route, or not for this reader. */
function refusedForGood(error: unknown): boolean {
    return (
        happyAgentCloudRouteMissing(error) ||
        (error instanceof HappyCloudRequestRefusal &&
            (error.status === 403 || error.status === 404))
    );
}

export function happyAgentCloudUsageStoreCreate(
    deps: HappyAgentCloudUsageStoreDeps,
): HappyAgentCloudUsageStore {
    const store = createStore<HappyAgentCloudUsageSnapshot>()(() => ({
        readings: NO_READINGS,
        refreshing: false,
    }));
    const listeners = new Set<() => void>();
    const intervalMs = deps.intervalMs ?? USAGE_INTERVAL_MS;
    let disposed = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let unsubscribeProviders: (() => void) | undefined;
    let watched: readonly string[] = [];
    /** Connections that refused for good; not asked again while watched. */
    const refused = new Set<string>();
    /** Only the newest answer for each connection may land. */
    const tickets = new Map<string, number>();

    const usageSet = (connectionId: string, usage: HappyAgentCloudUsage): void => {
        const readings = store.getState().readings;
        // An answer equal to the one held keeps its identity, so nothing downstream redraws.
        if (deepEqual(readings.get(connectionId)?.usage, usage)) return;
        const updated = new Map(readings);
        updated.set(connectionId, { usage });
        store.setState({ readings: updated });
    };

    const readingDrop = (connectionId: string): void => {
        const readings = store.getState().readings;
        if (!readings.has(connectionId)) return;
        const updated = new Map(readings);
        updated.delete(connectionId);
        store.setState({ readings: updated });
    };

    const failed =
        (connectionId: string) =>
        (error: unknown): void => {
            if (disposed || !refusedForGood(error)) return;
            // A refusal for good hides the reading; anything else keeps the last one.
            refused.add(connectionId);
            readingDrop(connectionId);
        };

    const landing = (connectionId: string): (() => boolean) => {
        const ticket = (tickets.get(connectionId) ?? 0) + 1;
        tickets.set(connectionId, ticket);
        return () =>
            !disposed &&
            tickets.get(connectionId) === ticket &&
            watched.includes(connectionId) &&
            !refused.has(connectionId);
    };

    const read = (connectionId: string): void => {
        if (disposed || refused.has(connectionId)) return;
        const current = landing(connectionId);
        void deps.api.usageRead(connectionId).then((usage) => {
            if (current()) usageSet(connectionId, usage);
        }, failed(connectionId));
    };

    const watchedUpdate = (): void => {
        const next = watchedOf(deps.providers.get());
        const added = next.filter((id) => !watched.includes(id));
        const gone = watched.filter((id) => !next.includes(id));
        watched = next;
        for (const id of gone) {
            refused.delete(id);
            readingDrop(id);
        }
        // A connection that just appeared is read at once.
        for (const id of added) read(id);
        if (added.length > 0) staleRefresh();
    };

    const start = (): void => {
        if (disposed || unsubscribeProviders) return;
        unsubscribeProviders = deps.providers.subscribe(watchedUpdate);
        watched = [];
        watchedUpdate();
        timer = setInterval(() => {
            for (const id of watched) read(id);
        }, intervalMs);
    };

    /** When accounts were last refreshed from their vendors, in milliseconds. */
    let refreshedAt: number | undefined;
    /** The refresh under way, which a second request joins. */
    let refreshing: Promise<void> | undefined;

    /**
     * Has the server read again every account of each connection with
     * credentials to show; an answer lands only on a connection still watched.
     */
    const refreshAll = (): Promise<void> => {
        if (disposed) return Promise.resolve();
        if (refreshing) return refreshing;
        const connections = watched.filter((id) => !refused.has(id));
        // Before the providers list arrives there is nothing to refresh, and no cooldown begins.
        if (connections.length === 0) return Promise.resolve();
        store.setState({ refreshing: true });
        refreshing = Promise.all(
            connections.map(async (connectionId) => {
                const current = landing(connectionId);
                try {
                    const usage = await deps.api.usageRefresh(connectionId);
                    if (current()) usageSet(connectionId, usage);
                } catch (error) {
                    // A server without the refresh route still has its last readings to give.
                    if (happyAgentCloudRouteMissing(error)) {
                        read(connectionId);
                        return;
                    }
                    failed(connectionId)(error);
                    throw error;
                }
            }),
        ).then(() => undefined);
        const previously = refreshedAt;
        refreshedAt = Date.now();
        const settled = (): void => {
            refreshing = undefined;
            if (!disposed) store.setState({ refreshing: false });
        };
        refreshing.then(settled, () => {
            // Nothing was refreshed as asked, so the next surface opened asks again.
            refreshedAt = previously;
            settled();
        });
        return refreshing;
    };

    /** A surface opened before the providers list named any connection to refresh. */
    let staleWanted = false;

    const staleRefresh = (): void => {
        if (!staleWanted || disposed) return;
        if (refreshedAt !== undefined && Date.now() - refreshedAt < REFRESH_STALE_MS) {
            staleWanted = false;
            return;
        }
        if (watched.length === 0) return;
        staleWanted = false;
        void refreshAll().catch(() => undefined);
    };

    const stop = (): void => {
        staleWanted = false;
        unsubscribeProviders?.();
        unsubscribeProviders = undefined;
        if (timer !== undefined) clearInterval(timer);
        timer = undefined;
        refused.clear();
    };

    return {
        get: () => store.getState(),
        async usageRefresh() {
            try {
                await refreshAll();
            } catch (error) {
                throw happyAgentUserError(error);
            }
        },
        usageRefreshStale() {
            staleWanted = true;
            staleRefresh();
        },
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) start();
            return () => {
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            stop();
            listeners.clear();
        },
    };
}

/** A store for where there is no Happy Cloud: nothing is ever read. */
const NOOP_SNAPSHOT: HappyAgentCloudUsageSnapshot = { readings: NO_READINGS, refreshing: false };

export const happyAgentCloudUsageStoreNoop: HappyAgentCloudUsageStore = {
    get: () => NOOP_SNAPSHOT,
    usageRefresh: () => Promise.resolve(),
    usageRefreshStale: () => undefined,
    subscribe: () => () => undefined,
    [Symbol.dispose]: () => undefined,
};
