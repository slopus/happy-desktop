import { createStore } from "zustand/vanilla";
import type { HappyAgentCloudProvidersSnapshot } from "./happyAgentCloudProvidersStore.js";
import { happyAgentCloudRouteMissing } from "./happyAgentCloudProviders.js";
import type {
    HappyAgentCloudUsage,
    HappyAgentCloudUsageApi,
    HappyAgentCloudUsageHistory,
} from "./happyAgentCloudUsage.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";
import { deepEqual } from "./happyAgentSupport.js";

/** What is known about one connection's accounts. */
export interface HappyAgentCloudUsageReading {
    /** The latest summary; absent until the first one lands. */
    readonly usage?: HappyAgentCloudUsage;
    /** The last day of readings; absent until the first one lands. */
    readonly history?: HappyAgentCloudUsageHistory;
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
 * How much each Happy Cloud provider's pooled accounts have left, and how
 * fast they are spending it, for Settings › Inference. Read while watched:
 * the summary every minute and the day's history every five, for each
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
/** History is gathered in five-minute steps, so it is read every fifth summary. */
const HISTORY_EVERY = 5;
const HISTORY_HOURS = 24;
const NO_READINGS: ReadonlyMap<string, HappyAgentCloudUsageReading> = new Map();

/** The connections worth reading: those the team or reader added, with credentials to show. */
function watchedOf(snapshot: HappyAgentCloudProvidersSnapshot): readonly string[] {
    return snapshot.connections
        .filter(
            (connection) =>
                connection.source === "tenant" &&
                connection.credentials !== undefined &&
                connection.credentials.length > 0,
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
    let tick = 0;
    let watched: readonly string[] = [];
    /** Connections that refused for good; not asked again while watched. */
    const refused = new Set<string>();
    /** Only the newest answer of each kind for each connection may land. */
    const tickets = new Map<string, number>();

    const readingSet = (connectionId: string, change: HappyAgentCloudUsageReading): void => {
        const readings = store.getState().readings;
        const before = readings.get(connectionId) ?? {};
        const next: HappyAgentCloudUsageReading = {
            ...before,
            // An answer equal to the one held keeps its identity, so nothing downstream redraws.
            ...(change.usage === undefined || deepEqual(before.usage, change.usage)
                ? {}
                : { usage: change.usage }),
            ...(change.history === undefined || historyEqual(before.history, change.history)
                ? {}
                : { history: change.history }),
        };
        if (
            next.usage === before.usage &&
            next.history === before.history &&
            readings.has(connectionId)
        )
            return;
        const updated = new Map(readings);
        updated.set(connectionId, next);
        store.setState({ readings: updated }, true);
    };

    const readingDrop = (connectionId: string): void => {
        const readings = store.getState().readings;
        if (!readings.has(connectionId)) return;
        const updated = new Map(readings);
        updated.delete(connectionId);
        store.setState({ readings: updated }, true);
    };

    const read = (connectionId: string, history: boolean): void => {
        if (disposed || refused.has(connectionId)) return;
        const usageKey = `usage:${connectionId}`;
        const usageTicket = (tickets.get(usageKey) ?? 0) + 1;
        tickets.set(usageKey, usageTicket);
        const failed = (error: unknown): void => {
            if (disposed || !refusedForGood(error)) return;
            // A refusal for good hides the reading; anything else keeps the last one.
            refused.add(connectionId);
            readingDrop(connectionId);
        };
        void deps.api.usageRead(connectionId).then((usage) => {
            if (
                disposed ||
                tickets.get(usageKey) !== usageTicket ||
                !watched.includes(connectionId) ||
                refused.has(connectionId)
            )
                return;
            readingSet(connectionId, { usage });
        }, failed);
        if (!history) return;
        const historyKey = `history:${connectionId}`;
        const historyTicket = (tickets.get(historyKey) ?? 0) + 1;
        tickets.set(historyKey, historyTicket);
        void deps.api.usageHistoryRead(connectionId, HISTORY_HOURS).then((answer) => {
            if (
                disposed ||
                tickets.get(historyKey) !== historyTicket ||
                !watched.includes(connectionId) ||
                refused.has(connectionId)
            )
                return;
            readingSet(connectionId, { history: answer });
        }, failed);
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
        // A connection that just appeared is read at once, history and all.
        for (const id of added) read(id, true);
    };

    const start = (): void => {
        if (disposed || unsubscribeProviders) return;
        unsubscribeProviders = deps.providers.subscribe(watchedUpdate);
        tick = 0;
        watched = [];
        watchedUpdate();
        timer = setInterval(() => {
            tick += 1;
            for (const id of watched) read(id, tick % HISTORY_EVERY === 0);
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

/** Histories compared by value; the account samples are a Map, which `deepEqual` does not walk. */
function historyEqual(
    left: HappyAgentCloudUsageHistory | undefined,
    right: HappyAgentCloudUsageHistory,
): boolean {
    if (left === undefined) return false;
    const { accounts: leftAccounts, ...leftRest } = left;
    const { accounts: rightAccounts, ...rightRest } = right;
    if (!deepEqual(leftRest, rightRest) || leftAccounts.size !== rightAccounts.size) return false;
    for (const [id, samples] of rightAccounts)
        if (!deepEqual(leftAccounts.get(id), samples)) return false;
    return true;
}

/** A store for where there is no Happy Cloud: nothing is ever read. */
const NOOP_SNAPSHOT: HappyAgentCloudUsageSnapshot = { readings: NO_READINGS };

export const happyAgentCloudUsageStoreNoop: HappyAgentCloudUsageStore = {
    get: () => NOOP_SNAPSHOT,
    subscribe: () => () => undefined,
    [Symbol.dispose]: () => undefined,
};
