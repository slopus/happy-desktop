/**
 * Why this device cannot get through to a server, so Happy can say what is
 * actually wrong instead of calling the server down.
 *
 * A connection to Happy Cloud, or to a server added by its address, that fails
 * or drops is almost always this side's network: no connection at all, a Wi‑Fi
 * that wants a sign-in before it lets anything through, or a network that lets
 * the internet through but not Happy. The store asks the injected probe, at the
 * network's edge, which of those it is, and carries the answer as a closed kind
 * that every surface turns into the same words.
 *
 * Following the state principles, the constructor opens nothing. The device's
 * online state is followed only from the first failure on, and only a failure
 * or a change of that state runs the probe again.
 */

/**
 * What the probe found, as a closed kind.
 *
 * - `offline`: the device has no network at all.
 * - `noInternet`: the device is on a network, but nothing on the internet
 *   answers. Most often a Wi‑Fi that wants a sign-in first.
 * - `blocked`: the internet answers but the server does not: a firewall, VPN,
 *   proxy or filter on this network is in the way.
 * - `unknown`: nothing conclusive; the connection itself is having trouble.
 */
export type HappyNetworkDiagnosis = "offline" | "noInternet" | "blocked" | "unknown";

export interface HappyNetworkSnapshot {
    /** The latest finished diagnosis; absent until a connection has failed. */
    readonly diagnosis?: HappyNetworkDiagnosis;
}

/**
 * The network's edge, owned by the host: how the device reports its
 * connection and whether a request gets through at all. Addresses of the
 * reference sites live with it, never in this package.
 */
export interface HappyNetworkProbe {
    /** Whether the device reports any network connection. */
    online(): boolean;
    /** Follows the device's own online and offline announcements. */
    onlineSubscribe(listener: () => void): () => void;
    /** Settles `true` once a well-known internet site answers at all. */
    internetReach(): Promise<boolean>;
    /** Settles `true` once `origin` answers at all, whatever it answers. */
    originReach(origin: string): Promise<boolean>;
}

/** What the store tells its creator. */
export type HappyNetworkOutput =
    /** The device came back online: connections waiting out a backoff should try now. */
    { readonly type: "networkRestored" };

export interface HappyNetworkStore {
    get(): HappyNetworkSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * A connection that leaves this device failed or dropped: work out why.
     * `origin` is the server it was trying to reach, when it has a public one.
     * Calls while a diagnosis runs, or soon after one, reuse it.
     */
    failureDiagnose(origin?: string): void;
    [Symbol.dispose](): void;
}

export interface HappyNetworkStoreOptions {
    readonly probe: HappyNetworkProbe;
    readonly now?: () => number;
}

/** How long a finished diagnosis answers for further failures before the probe runs again. */
const DIAGNOSIS_REUSE_MS = 5_000;

export function happyNetworkStoreCreate(
    options: HappyNetworkStoreOptions,
    listener: (output: HappyNetworkOutput) => void = () => undefined,
): HappyNetworkStore {
    const { probe } = options;
    const now = options.now ?? Date.now;
    const listeners = new Set<() => void>();
    let snapshot: HappyNetworkSnapshot = {};
    let running: Promise<void> | undefined;
    let finishedAt = Number.NEGATIVE_INFINITY;
    let lastOrigin: string | undefined;
    let onlineUnsubscribe: (() => void) | undefined;
    let online = true;
    let disposed = false;

    const set = (diagnosis: HappyNetworkDiagnosis): void => {
        if (disposed || snapshot.diagnosis === diagnosis) return;
        snapshot = { diagnosis };
        for (const notify of listeners) notify();
    };

    const diagnose = async (origin: string | undefined): Promise<HappyNetworkDiagnosis> => {
        if (!probe.online()) return "offline";
        const [server, internet] = await Promise.all([
            origin === undefined ? false : probe.originReach(origin).catch(() => false),
            probe.internetReach().catch(() => false),
        ]);
        // The server's own address answers, so this network lets it through:
        // what failed is the connection, not the network.
        if (server) return "unknown";
        if (internet) return origin === undefined ? "unknown" : "blocked";
        return probe.online() ? "noInternet" : "offline";
    };

    const run = (origin: string | undefined): void => {
        if (running || disposed) return;
        running = diagnose(origin).then(
            (diagnosis) => {
                running = undefined;
                finishedAt = now();
                set(diagnosis);
            },
            () => {
                running = undefined;
                finishedAt = now();
                set("unknown");
            },
        );
    };

    /** The device announced a change: say offline at once, and ask again once it is back. */
    const onlineChanged = (): void => {
        const next = probe.online();
        const restored = next && !online;
        online = next;
        if (!next) {
            set("offline");
            return;
        }
        finishedAt = Number.NEGATIVE_INFINITY;
        run(lastOrigin);
        if (restored) listener({ type: "networkRestored" });
    };

    return {
        get: () => snapshot,
        subscribe(notify) {
            listeners.add(notify);
            return () => listeners.delete(notify);
        },
        failureDiagnose(origin) {
            if (disposed) return;
            if (origin !== undefined) lastOrigin = origin;
            if (!onlineUnsubscribe) {
                online = probe.online();
                onlineUnsubscribe = probe.onlineSubscribe(onlineChanged);
            }
            if (now() - finishedAt < DIAGNOSIS_REUSE_MS) return;
            run(origin);
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            onlineUnsubscribe?.();
            onlineUnsubscribe = undefined;
            listeners.clear();
        },
    };
}

/** A store that never diagnoses, for hosts and Blueprint pages without a network probe. */
export const happyNetworkStoreNoop: HappyNetworkStore = {
    get: () => HAPPY_NETWORK_UNDIAGNOSED,
    subscribe: () => () => undefined,
    failureDiagnose: () => undefined,
    [Symbol.dispose]: () => undefined,
};

const HAPPY_NETWORK_UNDIAGNOSED: HappyNetworkSnapshot = {};

/** What a surface says about a connection that failed on this device's network. */
export interface HappyNetworkExplanation {
    /** A short heading, for an empty state or a card. */
    readonly title: string;
    /** One or two sentences that say what is wrong and what happens next. */
    readonly message: string;
    /**
     * Offered while a sign-in Wi‑Fi may be holding the connection: opening any
     * plain web page lets the network show its sign-in page.
     */
    readonly portalSignIn?: true;
}

/**
 * Whether anything tries again on its own: a connection that reconnects by
 * itself (`retrying`), or a one-off request the person tries again (`once`).
 */
export type HappyNetworkExplainMode = "retrying" | "once";

/**
 * The words for one diagnosis. `target` names what could not be reached, such
 * as "Happy Cloud" or a server's name. None of them call the server down: a
 * failure Happy cannot pin on the network still points at the connection.
 */
export function happyNetworkExplain(
    diagnosis: HappyNetworkDiagnosis | undefined,
    target: string,
    mode: HappyNetworkExplainMode = "retrying",
): HappyNetworkExplanation {
    const retrying = mode === "retrying";
    switch (diagnosis) {
        case "offline":
            return {
                title: "You're offline",
                message: retrying
                    ? "You're offline. Happy will reconnect when your connection is back."
                    : "You're offline. Connect to the internet and try again.",
            };
        case "noInternet":
            return {
                title: "No internet connection",
                message: retrying
                    ? "Your network isn't connected to the internet. If your Wi‑Fi needs a sign-in, sign in and Happy will reconnect."
                    : "Your network isn't connected to the internet. If your Wi‑Fi needs a sign-in, sign in and try again.",
                portalSignIn: true,
            };
        case "blocked":
            return {
                title: "Your network is blocking Happy",
                message: `Your network is blocking ${target}. Try another network or turn off your VPN or proxy.`,
            };
        case "unknown":
        case undefined:
            return {
                title: `Can't connect to ${target}`,
                message: retrying
                    ? `Happy couldn't connect to ${target}. Check your internet connection. Happy keeps trying.`
                    : `Happy couldn't connect to ${target}. Check your internet connection and try again.`,
            };
    }
}

/**
 * What a one-off request to Happy Cloud says when it did not get through and
 * nothing has diagnosed why: the connection, never Happy Cloud.
 */
export const HAPPY_CLOUD_NETWORK_FAILED = happyNetworkExplain(
    undefined,
    "Happy Cloud",
    "once",
).message;
