/** The shell's word on one team server's sign-in. Never a token. */
export interface ServerSession {
    readonly connectionId: string;
    /**
     * - `signedIn`: the shell holds an access token for the server.
     * - `signedOut`: it holds none, and `message` says why.
     * - `restoring`: a sign-in kept from an earlier run is being refreshed.
     */
    readonly state: "signedIn" | "signedOut" | "restoring";
    readonly message?: string;
}

/** Where the shell's team-server sign-ins are read from. */
export interface ServerSessionsHost {
    get(): Promise<readonly ServerSession[]>;
    subscribe(listener: () => void): () => void;
}

export interface ServerSessionsSnapshot {
    /** Until the first read answers, nothing is known: no server is signed out yet. */
    readonly loaded: boolean;
    /**
     * Every sign-in the shell reports, by connection ID. A server the shell
     * does not list has no sign-in in this app run.
     */
    readonly sessions: ReadonlyMap<string, ServerSession>;
}

export interface ServerSessionsStore {
    get(): ServerSessionsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Reads the shell's word afresh, for whoever must not decide on a copy
     * that may be behind it. Settles `true` once a read begun now or later
     * is the snapshot, `false` when it failed or nobody listens.
     */
    refresh(): Promise<boolean>;
    [Symbol.dispose](): void;
}

const UNLOADED: ServerSessionsSnapshot = { loaded: false, sessions: new Map() };

/** How soon a read that failed is tried again while anyone listens, doubling up to the last. */
const RETRY_FIRST_MS = 500;
const RETRY_LAST_MS = 15_000;

/**
 * The team-server sign-ins the shell holds, followed while anyone listens.
 * The constructor opens nothing. The first subscriber reads them and follows
 * the shell's change notice; each notice reads them all again, and a read
 * that an earlier one overtakes is dropped. A read that fails is tried again,
 * a little later each time, until one answers: a first read that failed
 * never leaves the sign-ins unknown for good.
 */
export function serverSessionsStoreCreate(host: ServerSessionsHost): ServerSessionsStore {
    const listeners = new Set<() => void>();
    let snapshot = UNLOADED;
    let unsubscribe: (() => void) | undefined;
    let generation = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryMs = RETRY_FIRST_MS;
    // Whoever asked for a fresh read, by the first read that answers them.
    const refreshes = new Set<{ readonly from: number; readonly done: (read: boolean) => void }>();

    const refreshesSettle = (upTo: number, read: boolean): void => {
        for (const refresh of refreshes)
            if (refresh.from <= upTo) {
                refreshes.delete(refresh);
                refresh.done(read);
            }
    };

    const stop = (): void => {
        unsubscribe?.();
        unsubscribe = undefined;
        generation += 1;
        if (retryTimer !== undefined) clearTimeout(retryTimer);
        retryTimer = undefined;
        retryMs = RETRY_FIRST_MS;
        refreshesSettle(Number.POSITIVE_INFINITY, false);
    };

    const read = (): void => {
        const asked = ++generation;
        if (retryTimer !== undefined) clearTimeout(retryTimer);
        retryTimer = undefined;
        void host.get().then(
            (sessions) => {
                if (asked !== generation || unsubscribe === undefined) return;
                retryMs = RETRY_FIRST_MS;
                snapshot = {
                    loaded: true,
                    sessions: new Map(sessions.map((session) => [session.connectionId, session])),
                };
                refreshesSettle(asked, true);
                for (const listener of listeners) listener();
            },
            () => {
                if (asked !== generation || unsubscribe === undefined) return;
                refreshesSettle(asked, false);
                retryTimer = setTimeout(read, retryMs);
                retryMs = Math.min(retryMs * 2, RETRY_LAST_MS);
            },
        );
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                unsubscribe = host.subscribe(read);
                read();
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        refresh() {
            if (unsubscribe === undefined) return Promise.resolve(false);
            const from = generation + 1;
            const fresh = new Promise<boolean>((done) => refreshes.add({ from, done }));
            read();
            return fresh;
        },
        [Symbol.dispose]() {
            stop();
            listeners.clear();
        },
    };
}
