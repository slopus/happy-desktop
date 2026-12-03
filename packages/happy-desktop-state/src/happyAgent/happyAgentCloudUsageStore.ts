import { createStore } from "zustand/vanilla";
import type { HappyAgentCloudProvidersSnapshot } from "./happyAgentCloudProvidersStore.js";
import { happyAgentCloudRouteMissing } from "./happyAgentCloudProviders.js";
import type { HappyAgentCloudUsage, HappyAgentCloudUsageApi } from "./happyAgentCloudUsage.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";
import { deepEqual } from "./happyAgentSupport.js";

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
}

/**
 * How much of each Happy Cloud provider's pooled accounts is used, for
 * Settings and the model picker. Read while watched: every minute, for each
 * provider the providers list shows with its credentials. The server has no
 * realtime channel for usage yet, so this polls only while subscribed.
 */
export interface HappyAgentCloudUsageStore {
    get(): HappyAgentCloudUsageSnapshot;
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
    const store = createStore<HappyAgentCloudUsageSnapshot>()(() => ({ readings: NO_READINGS }));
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
        store.setState({ readings: updated }, true);
    };

    const readingDrop = (connectionId: string): void => {
        const readings = store.getState().readings;
        if (!readings.has(connectionId)) return;
        const updated = new Map(readings);
        updated.delete(connectionId);
        store.setState({ readings: updated }, true);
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

    const stop = (): void => {
        unsubscribeProviders?.();
        unsubscribeProviders = undefined;
        if (timer !== undefined) clearInterval(timer);
        timer = undefined;
        refused.clear();
    };

    return {
        get: () => store.getState(),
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
const NOOP_SNAPSHOT: HappyAgentCloudUsageSnapshot = { readings: NO_READINGS };

export const happyAgentCloudUsageStoreNoop: HappyAgentCloudUsageStore = {
    get: () => NOOP_SNAPSHOT,
    subscribe: () => () => undefined,
    [Symbol.dispose]: () => undefined,
};
