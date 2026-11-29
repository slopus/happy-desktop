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
    /** The series over the chart's frame; absent until the first one lands. */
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
 * How hard each Happy Cloud provider's pooled accounts are worked, and are
 * expected to be, for Settings and the model picker. Read while watched: the
 * summary every minute, for each provider the providers list shows with its
 * credentials, and the series whenever the worker has run again since the
 * last one or the frame has moved on. The server has no realtime channel for
 * usage yet, so this polls only while subscribed.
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
    /** False where only the summary is shown, such as the model picker: no series is read. */
    readonly series?: boolean;
    readonly now?: () => number;
    /** The span the series is read over at a moment; `happyAgentCloudUsageFrame` by default. */
    readonly frame?: (now: number) => { readonly from: number; readonly to: number };
}

/**
 * The 17 days the charts show around `now`, on this machine's calendar: the
 * last three of last week, this week from Monday midnight, and all of next.
 * It moves on at Monday midnight.
 */
export function happyAgentCloudUsageFrame(now: number): {
    readonly from: number;
    readonly to: number;
} {
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const from = new Date(monday);
    from.setDate(monday.getDate() - 3);
    const to = new Date(monday);
    to.setDate(monday.getDate() + 14);
    return { from: from.getTime(), to: to.getTime() };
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
    const now = deps.now ?? Date.now;
    const frameOf = deps.frame ?? happyAgentCloudUsageFrame;
    let watched: readonly string[] = [];
    /** Connections that refused for good; not asked again while watched. */
    const refused = new Set<string>();
    /** Only the newest answer of each kind for each connection may land. */
    const tickets = new Map<string, number>();
    /** The series asked for, by connection: the run and frame it was for, while out or once landed. */
    const asked = new Map<string, string>();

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

    const failed =
        (connectionId: string) =>
        (error: unknown): void => {
            if (disposed || !refusedForGood(error)) return;
            // A refusal for good hides the reading; anything else keeps the last one.
            refused.add(connectionId);
            readingDrop(connectionId);
        };

    const landing = (key: string, connectionId: string): (() => boolean) => {
        const ticket = (tickets.get(key) ?? 0) + 1;
        tickets.set(key, ticket);
        return () =>
            !disposed &&
            tickets.get(key) === ticket &&
            watched.includes(connectionId) &&
            !refused.has(connectionId);
    };

    /** The series, once per worker run and frame: asking again would only fetch the same rows. */
    const seriesRead = (connectionId: string, computedAt: number): void => {
        const { from, to } = frameOf(now());
        const want = `${String(computedAt)}:${String(from)}:${String(to)}`;
        if (asked.get(connectionId) === want) return;
        asked.set(connectionId, want);
        const current = landing(`series:${connectionId}`, connectionId);
        void deps.api.usageSeriesRead(connectionId, from, to).then(
            (history) => {
                if (current()) readingSet(connectionId, { history });
            },
            (error: unknown) => {
                // Asked again with the next summary, unless refused for good.
                if (asked.get(connectionId) === want) asked.delete(connectionId);
                failed(connectionId)(error);
            },
        );
    };

    const read = (connectionId: string): void => {
        if (disposed || refused.has(connectionId)) return;
        const current = landing(`usage:${connectionId}`, connectionId);
        void deps.api.usageRead(connectionId).then((usage) => {
            if (!current()) return;
            readingSet(connectionId, { usage });
            // Nothing worked out yet has no series either.
            if (deps.series !== false && usage.computedAt !== null)
                seriesRead(connectionId, usage.computedAt);
        }, failed(connectionId));
    };

    const watchedUpdate = (): void => {
        const next = watchedOf(deps.providers.get());
        const added = next.filter((id) => !watched.includes(id));
        const gone = watched.filter((id) => !next.includes(id));
        watched = next;
        for (const id of gone) {
            refused.delete(id);
            asked.delete(id);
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
        asked.clear();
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

/** Series compared by value; the accounts' are a Map, which `deepEqual` does not walk. */
function historyEqual(
    left: HappyAgentCloudUsageHistory | undefined,
    right: HappyAgentCloudUsageHistory,
): boolean {
    if (left === undefined) return false;
    const { accounts: leftAccounts, ...leftRest } = left;
    const { accounts: rightAccounts, ...rightRest } = right;
    if (!deepEqual(leftRest, rightRest) || leftAccounts.size !== rightAccounts.size) return false;
    for (const [id, series] of rightAccounts)
        if (!deepEqual(leftAccounts.get(id), series)) return false;
    return true;
}

/** A store for where there is no Happy Cloud: nothing is ever read. */
const NOOP_SNAPSHOT: HappyAgentCloudUsageSnapshot = { readings: NO_READINGS };

export const happyAgentCloudUsageStoreNoop: HappyAgentCloudUsageStore = {
    get: () => NOOP_SNAPSHOT,
    subscribe: () => () => undefined,
    [Symbol.dispose]: () => undefined,
};
