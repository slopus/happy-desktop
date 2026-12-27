import { createStore } from "zustand/vanilla";
import type { HappyAgentCloudProvidersSnapshot } from "./happyAgentCloudProvidersStore.js";
import { happyAgentCloudRouteMissing } from "./happyAgentCloudProviders.js";
import type {
    HappyAgentCloudUsage,
    HappyAgentCloudUsageAccount,
    HappyAgentCloudUsageApi,
    HappyAgentCloudUsageResetOutcome,
} from "./happyAgentCloudUsage.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";

/** What is known about one connection's accounts. */
export interface HappyAgentCloudUsageReading {
    /** The latest summary; absent until the first one lands. */
    readonly usage?: HappyAgentCloudUsage;
}

export interface HappyAgentCloudUsageReset {
    readonly connectionId: string;
    /** Fixed at open. A poll after a lost reply may already show the next credit. */
    readonly account: HappyAgentCloudUsageAccount;
    readonly creditId: string;
    readonly status:
        | { readonly phase: "confirm" | "sending" }
        | { readonly phase: "failed"; readonly error: string }
        | { readonly phase: "done"; readonly outcome: HappyAgentCloudUsageResetOutcome };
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
    /** The reset being used, while its dialog is open. */
    readonly reset?: HappyAgentCloudUsageReset;
}

/**
 * How much of each Happy Cloud provider's pooled accounts is used, for
 * Settings and the model picker. Read while watched: every minute, for each
 * team or personal provider with accounts. The server has no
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
    /** Asks before using one of an account's resets; nothing where the reader may not. */
    resetOpen(connectionId: string, accountId: string): void;
    /**
     * Uses the reset asked about, or tries again after a failure. Nothing while
     * one is already being sent.
     */
    resetConfirm(): void;
    /** Puts the question or its answer away; nothing while it is being sent. */
    resetClose(): void;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

export interface HappyAgentCloudUsageStoreDeps {
    readonly api: HappyAgentCloudUsageApi;
    /** Team connections and the reader’s own. */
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

/** Team usage is readable even when credentials are withheld. */
function watchedOf(snapshot: HappyAgentCloudProvidersSnapshot): readonly string[] {
    return snapshot.connections
        .filter((connection) =>
            connection.scope === "team"
                ? connection.credentialCount > 0
                : !!connection.credentials?.length,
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

    const usageSet = (
        connectionId: string,
        usage: HappyAgentCloudUsage,
        reset?: HappyAgentCloudUsageReset,
    ): void => {
        const { readings } = store.getState();
        if (!reset && deepEqual(readings.get(connectionId)?.usage, usage)) return;
        const updated = new Map(readings);
        updated.set(connectionId, { usage });
        store.setState({ readings: updated, ...(reset && { reset }) });
    };

    const readingDrop = (connectionId: string): void => {
        const readings = store.getState().readings;
        if (!readings.has(connectionId)) return;
        const updated = new Map(readings);
        updated.delete(connectionId);
        store.setState({ readings: updated });
    };

    const failed = (connectionId: string, error: unknown): void => {
        if (!refusedForGood(error)) return;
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
        void deps.api.usageRead(connectionId).then(
            (usage) => {
                if (current()) usageSet(connectionId, usage);
            },
            (error) => {
                if (current()) failed(connectionId, error);
            },
        );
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
                    if (!current()) return;
                    // A server without the refresh route still has its last readings to give.
                    if (happyAgentCloudRouteMissing(error)) {
                        read(connectionId);
                        return;
                    }
                    if (refusedForGood(error)) return failed(connectionId, error);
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

    const resetSend = async (reset: HappyAgentCloudUsageReset): Promise<void> => {
        const { connectionId, account, creditId } = reset;
        store.setState({ reset: { ...reset, status: { phase: "sending" } } });
        try {
            const { outcome, usage } = await deps.api.usageReset(connectionId, account, creditId);
            if (disposed) return;
            const done: HappyAgentCloudUsageReset = {
                ...reset,
                status: { phase: "done", outcome },
            };
            // Supersede every read or refresh started before the answer landed.
            if (landing(connectionId)()) usageSet(connectionId, usage, done);
            else store.setState({ reset: done });
        } catch (error) {
            if (!disposed)
                store.setState({
                    reset: {
                        ...reset,
                        status: { phase: "failed", error: happyAgentUserError(error).message },
                    },
                });
        }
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
        resetOpen(connectionId, accountId) {
            const { readings, reset } = store.getState();
            if (disposed || reset?.status.phase === "sending") return;
            const account = readings
                .get(connectionId)
                ?.usage?.accounts.find((entry) => entry.id === accountId);
            const creditId = account?.resets?.creditId;
            if (!account?.canReset || !creditId) return;
            store.setState({
                reset: { connectionId, account, creditId, status: { phase: "confirm" } },
            });
        },
        resetConfirm() {
            const { reset } = store.getState();
            if (disposed || (reset?.status.phase !== "confirm" && reset?.status.phase !== "failed"))
                return;
            void resetSend(reset);
        },
        resetClose() {
            const { reset } = store.getState();
            if (!reset || reset.status.phase === "sending") return;
            const { reset: _reset, ...rest } = store.getState();
            store.setState(rest, true);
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
    resetOpen: () => undefined,
    resetConfirm: () => undefined,
    resetClose: () => undefined,
    subscribe: () => () => undefined,
    [Symbol.dispose]: () => undefined,
};
