import {
    beginOAuthSignIn,
    completeOAuthSignIn,
    HappyAgentOAuthError,
    oauthRefreshRefused,
    refreshOAuthCredential,
    type OAuthAuthenticationMethod,
    type OAuthCredential,
    type OAuthSignIn,
} from "./oauthSignIn";
import { serverOAuthRedirectUri } from "../shared/cloudAuthConfig";
import type { DesktopHappyCloudSignInProvider } from "../shared/desktopContract";
import {
    serverUrlNormalize,
    type ServerRemoteCredential,
    type ServerSessionSnapshot,
} from "../shared/serverRemoteAuthorization";
import { signInFailureRead, type SignInEndReason, type SignInRecord } from "./signInRecords";
import type { HappyAgentRemoteAuthorization } from "./happyAgentDaemonClient";
import type { HappyCloudStoredSession, HappyCloudVault } from "./happyCloudVault";

/** A sign-in the person has not finished in the browser within this long is abandoned. */
const ATTEMPT_LIFETIME_MS = 10 * 60_000;
/** An access token is refreshed once this share of its lifetime has passed. */
const REFRESH_AT_LIFETIME = 0.8;
/**
 * No scheduled refresh comes sooner than this after the last, however short
 * the server makes its tokens; one that expires first is refreshed on demand.
 */
const REFRESH_MIN_MS = 10_000;
/** How long a refresh may go unanswered. Every request to its server waits on it. */
const REFRESH_ANSWER_MS = 15_000;
/**
 * A refresh that failed any way but a refusal is tried again after this long,
 * doubling. The token is kept meanwhile: when only the answer was lost, Happy
 * Cloud takes a server's replaced token again until its successor is used.
 */
const REFRESH_RETRY_MIN_MS = 5_000;
const REFRESH_RETRY_MAX_MS = 5 * 60_000;
/** How long quitting waits for refreshes already sent, whose answers replace the kept tokens. */
const CLOSE_REFRESH_MS = 3_000;
/** While anything is signed in or signing in, the roster is read again this often. */
const ROSTER_WATCH_MS = 5_000;
const SERVER_MOVED = "This server's address changed. Sign in again.";
const SIGN_IN_ENDED = "Your sign-in to this server ended. Sign in again.";
/**
 * An ended attempt's outcome waits this long, and among this many, for the
 * window's finish call that may arrive after it.
 */
const SETTLED_LIFETIME_MS = 60_000;
const SETTLED_MAX = 16;

export interface ServerSessionsDeps {
    /**
     * Every `oauth` connection's address, normalized, as the host Happy
     * Agent's roster holds it now. Never the window's word.
     */
    roster(): Promise<ReadonlyMap<string, string>>;
    /** Reads discovery and talks to the authorization server: Electron's network stack. */
    fetch: typeof globalThis.fetch;
    /** Opens the authorization page in the system browser. */
    browserOpen(url: string): Promise<void>;
    /**
     * Reads the server's health through the host Happy Agent once signed in,
     * which is how its roster learns the server's instance.
     */
    healthRead(connectionId: string): Promise<void>;
    /**
     * Happy Cloud, which this app reaches itself rather than through the host
     * Happy Agent, so none of it is in the host's roster.
     */
    readonly direct?: {
        /**
         * The servers the person added, by connection ID, with their addresses.
         * Each is listed, and wants a sign-in until it has one.
         */
        servers(): ReadonlyMap<string, string>;
        /** Whether the list of them could not be read, so `servers` may miss some. */
        serversUnreadable?(): boolean;
        /** Lists again the servers these kept sign-ins are for, after an unreadable list. */
        serversRecover?(connectionIds: readonly string[]): void;
        /**
         * The account sign-in: its ID, its address, and its method, which is
         * known rather than discovered, with how the browser's answer becomes
         * the account's tokens. It is never listed, and its token is never
         * handed to the transport.
         */
        readonly account: {
            readonly connectionId: string;
            readonly serverUrl: string;
            readonly method: OAuthAuthenticationMethod;
            signInComplete(signIn: OAuthSignIn, callbackUrl: string): Promise<OAuthCredential>;
            /** A durable account is held separately, beyond the reach of all server transports. */
            signInStart?(): (
                credential: OAuthCredential,
                current: () => boolean,
            ) => Promise<string>;
        };
        /**
         * Where the servers' sign-ins are kept across restarts, encrypted by
         * the operating system. The account's pass is never kept.
         */
        readonly vault?: HappyCloudVault;
        /**
         * The one address a kept sign-in may refresh at. One kept for another
         * is forgotten at launch without being sent anywhere.
         */
        readonly refreshUrl: string;
        /** The native device header is for Happy Cloud refreshes alone. */
        readonly refreshFetch?: typeof globalThis.fetch;
    };
    /** Hears of every failed refresh and every ended sign-in, whatever ended it. */
    record?(record: SignInRecord): void;
    now?(): number;
}

/** What ended a sign-in, for its record. */
type SignInEnding = Pick<SignInRecord, "path" | "error" | "answer"> & {
    readonly reason: SignInEndReason;
};

/** A failure the window shows as it stands. */
export class ServerSessionError extends Error {
    constructor(
        message: string,
        readonly code: string,
    ) {
        super(message);
        this.name = "ServerSessionError";
    }
}

/**
 * Team-server sign-ins, held in this process's memory and never the renderer.
 * Quitting the app ends them; a reloaded window finds them still here. Only a
 * Happy Cloud server's refresh token outlives a restart, encrypted by the
 * operating system's secret store, and only where it has one.
 */
export interface ServerSessions extends HappyAgentRemoteAuthorization {
    /** Reads the server's discovery, opens its sign-in page, and names the attempt. */
    signInBegin(
        connectionId: string,
        /** Happy Cloud's account only: the way in its sign-in page opens on. */
        provider?: DesktopHappyCloudSignInProvider,
    ): Promise<{ readonly attemptId: string; readonly host: string }>;
    /** Settles once the attempt's callback arrived and its tokens were issued. */
    signInFinish(attemptId: string): Promise<string | void>;
    signInCancel(attemptId: string): void;
    /**
     * A `happy://oauth/callback` URL from the system. Finishes the attempt whose
     * `state` it carries; returns whether there was one.
     */
    callbackReceive(url: string): boolean;
    /** Happy Cloud's added servers changed: they are listed again. */
    directChanged(): void;
    /**
     * Holds tokens the accounts service issued without a browser: a Happy
     * Cloud server's, or the account's own pass. A server must already be
     * listed at the credential's address.
     */
    directSignIn(connectionId: string, credential: OAuthCredential): void;
    /**
     * Drops a Happy Cloud sign-in quietly and hands back its refresh token,
     * for the caller to revoke, or `null` when it had none. `reason` is what
     * the person did.
     */
    directSignOut(
        connectionId: string,
        reason: "signed_out" | "server_removed" | "account_signed_out",
    ): string | null;
    /**
     * A Happy Cloud server's current refresh token, once any refresh under way
     * has settled, for the accounts service alone to check without rotating
     * it; nothing for any other sign-in. It never leaves this process
     * otherwise.
     */
    directRefreshToken(connectionId: string): Promise<string | undefined>;
    /**
     * Takes back the Happy Cloud sign-ins kept from an earlier run, each
     * refreshed before it is used, and keeps every later one. Call it once
     * the app is ready, when the operating system's secret store answers.
     */
    directRestore(): void;
    /** Whether Happy Cloud sign-ins outlive a restart on this computer. */
    directKept(): boolean;
    /**
     * The computer woke. Timers do not run while it sleeps, but tokens expire
     * by the server's clock: every sign-in whose refresh came due meanwhile is
     * refreshed now, and one waiting out an unreachable server is asked again
     * at once.
     */
    wake(): void;
    /** Every current access token and its bound address, by connection, for the isolated transport. */
    tokens(): Readonly<Record<string, ServerRemoteCredential>>;
    get(): readonly ServerSessionSnapshot[];
    subscribe(listener: () => void): () => void;
    /**
     * Ends every sign-in here at once. Settles when the refreshes already sent
     * have been answered and kept for the next launch, or after a short while.
     */
    close(): Promise<void>;
}

/**
 * One sign-in, bound when it is created to the server address it was made
 * for and the token audience that server's discovery named. Its token is
 * sent only while the roster still names that address for the connection.
 */
interface Session {
    readonly serverUrl: string;
    readonly resource: string | null;
    credential: OAuthCredential;
    /** When `credential` was issued, by this process's clock. */
    issuedAt: number;
    refreshing?: Promise<ServerRemoteCredential | undefined>;
    timer?: ReturnType<typeof setTimeout>;
    retryDelay: number;
}

interface Attempt {
    readonly id: string;
    readonly connectionId: string;
    /** The address the attempt began for; it finishes only while the roster still names it. */
    readonly serverUrl: string;
    readonly signIn: OAuthSignIn;
    readonly done: Promise<string | void>;
    /** Whether the browser's callback arrived; the attempt stays open through the exchange. */
    received: boolean;
    readonly callback: (url: string) => void;
    readonly fail: (error: Error) => void;
    readonly timer: ReturnType<typeof setTimeout>;
}

export function serverSessionsCreate(deps: ServerSessionsDeps): ServerSessions {
    const now = deps.now ?? Date.now;
    const sessions = new Map<string, Session>();
    /** Why a connection is signed out, when something ended its sign-in. */
    const endings = new Map<string, string>();
    const attempts = new Map<string, Attempt>();
    /** Ended attempts' outcomes, until the window's finish call takes them. */
    const settled = new Map<
        string,
        { done: Promise<string | void>; timer: ReturnType<typeof setTimeout> }
    >();
    const listeners = new Set<() => void>();
    let snapshot: readonly ServerSessionSnapshot[] = [];
    let tokens: Readonly<Record<string, ServerRemoteCredential>> = {};
    let closed = false;
    let closing: Promise<void> | undefined;
    /** Refreshes sent and not answered yet, by connection: each spends the token kept now. */
    const refreshesSent = new Map<string, Promise<OAuthCredential>>();
    const refreshSend = (
        connectionId: string,
        credential: OAuthCredential,
    ): Promise<OAuthCredential> => {
        const sent = refreshOAuthCredential(credential, { fetch: refreshFetch(connectionId) });
        refreshesSent.set(connectionId, sent);
        const settled = (): void => {
            if (refreshesSent.get(connectionId) === sent) refreshesSent.delete(connectionId);
        };
        sent.then(settled, settled);
        return sent;
    };
    let rosterTimer: ReturnType<typeof setTimeout> | undefined;
    const direct = deps.direct;
    const refreshFetch =
        (connectionId: string): typeof globalThis.fetch =>
        (input, init) => {
            const send = direct?.servers().has(connectionId)
                ? (direct.refreshFetch ?? deps.fetch)
                : deps.fetch;
            return send(input, { ...init, signal: AbortSignal.timeout(REFRESH_ANSWER_MS) });
        };
    /** Kept sign-ins being refreshed, by connection, until they are held or dropped. */
    const restoring = new Map<string, { timer?: ReturnType<typeof setTimeout> }>();
    /** Whether the kept sign-ins were read: until then nothing may overwrite them. */
    let restored = false;
    /** The kept sign-ins are there but could not be read: nothing may erase them. */
    let unreadable = false;

    /** Happy Cloud's own addresses: every added server, and the account. */
    const directServers = (): Map<string, string> => {
        const servers = new Map(direct?.servers());
        if (direct) servers.set(direct.account.connectionId, direct.account.serverUrl);
        return servers;
    };
    const directIs = (connectionId: string): boolean => directServers().has(connectionId);

    /**
     * The addresses sign-ins are bound to: the host's roster and Happy
     * Cloud's own. A Happy Cloud sign-in never waits on the host.
     */
    const rosterRead = async (connectionId?: string): Promise<ReadonlyMap<string, string>> => {
        const own = directServers();
        if (connectionId !== undefined && own.has(connectionId)) return own;
        return new Map([...(await deps.roster()), ...own]);
    };

    const publish = (): void => {
        const ids = new Set([
            ...sessions.keys(),
            ...endings.keys(),
            ...(direct?.servers().keys() ?? []),
        ]);
        if (direct) ids.delete(direct.account.connectionId);
        // A Happy Cloud server never signed in to in this run is signed out
        // with nothing to say about why.
        snapshot = [...ids].sort().map((connectionId) => {
            if (sessions.has(connectionId)) return { connectionId, state: "signedIn" as const };
            if (restoring.has(connectionId)) return { connectionId, state: "restoring" as const };
            const message = endings.get(connectionId);
            return message === undefined
                ? { connectionId, state: "signedOut" as const }
                : { connectionId, state: "signedOut" as const, message };
        });
        tokens = Object.fromEntries(
            [...sessions]
                .filter(([connectionId]) => connectionId !== direct?.account.connectionId)
                .map(([connectionId, session]) => [
                    connectionId,
                    { accessToken: session.credential.accessToken, serverUrl: session.serverUrl },
                ]),
        );
        rosterWatch();
        vaultWrite();
        for (const listener of listeners) listener();
    };

    /** Keeps every Happy Cloud server's refresh token, and only those. */
    const vaultWrite = (): void => {
        if (!direct?.vault || !restored || closed) return;
        const kept = vaultKept();
        // Left for the next launch to read, until there is a sign-in to keep instead.
        if (unreadable && kept.length === 0) return;
        unreadable &&= !direct.vault.available();
        direct.vault.write(kept);
    };
    const vaultKept = (): readonly HappyCloudStoredSession[] => {
        const servers = direct?.servers() ?? new Map<string, string>();
        const kept: HappyCloudStoredSession[] = [];
        for (const [connectionId, session] of [...sessions].sort(([a], [b]) =>
            a.localeCompare(b),
        )) {
            const { refreshToken, refreshUrl, clientId } = session.credential;
            if (servers.get(connectionId) !== session.serverUrl || !refreshToken || !refreshUrl)
                continue;
            kept.push({
                connectionId,
                serverUrl: session.serverUrl,
                refreshToken,
                refreshUrl,
                clientId,
                resource: session.resource,
            });
        }
        // One still being refreshed is kept as it was.
        for (const stored of restoreKept.values())
            if (restoring.has(stored.connectionId)) kept.push(stored);
        return kept;
    };
    /** The kept sign-ins still being refreshed, as they were read. */
    const restoreKept = new Map<string, HappyCloudStoredSession>();

    /**
     * Refreshes one kept sign-in. A refusal drops it; after any other failure
     * it is asked again later, and the sign-in stays kept meanwhile.
     */
    const restoreRun = (stored: HappyCloudStoredSession, delay: number): void => {
        const credential: OAuthCredential = {
            accessToken: "",
            expiresAt: 0,
            refreshToken: stored.refreshToken,
            refreshUrl: stored.refreshUrl,
            clientId: stored.clientId,
            resource: stored.resource,
            serverUrl: stored.serverUrl,
        };
        void refreshSend(stored.connectionId, credential).then(
            (fresh) => {
                if (closed || !restoring.has(stored.connectionId)) return;
                const current = directServers().get(stored.connectionId);
                if (
                    current !== stored.serverUrl ||
                    serverUrlNormalize(fresh.serverUrl) !== stored.serverUrl
                )
                    sessionEnd(stored.connectionId, undefined, unlisted(current));
                else sessionStore(stored.connectionId, stored.serverUrl, fresh);
            },
            (error: unknown) => {
                if (closed || !restoring.has(stored.connectionId)) return;
                if (refreshFailed(stored.connectionId, "restore", error)) return;
                const entry = restoring.get(stored.connectionId)!;
                entry.timer = setTimeout(() => {
                    // Only a waiting entry has a timer, so a wake never sends
                    // the refresh token twice at once.
                    delete entry.timer;
                    restoreRun(stored, Math.min(delay * 2, REFRESH_RETRY_MAX_MS));
                }, delay);
                entry.timer.unref?.();
            },
        );
    };

    /** Reads the kept sign-ins and starts refreshing each not signed in to since. */
    const restoreRead = (): void => {
        if (!direct?.vault) return;
        const kept = direct.vault.read();
        unreadable = kept === undefined;
        if (kept && direct.serversUnreadable?.())
            direct.serversRecover?.(kept.map((stored) => stored.connectionId));
        // Every server then shows signed out, though its sign-in is still in the file.
        if (!kept)
            for (const connectionId of direct.servers().keys())
                if (!sessions.has(connectionId))
                    deps.record?.({
                        connectionId,
                        path: "storage",
                        outcome: "kept",
                        error: "storage_unreadable",
                        sinceRefreshMs: null,
                    });
        const servers = directServers();
        for (const stored of kept ?? []) {
            if (
                stored.connectionId === direct.account.connectionId ||
                sessions.has(stored.connectionId)
            )
                continue;
            const current = servers.get(stored.connectionId);
            if (stored.refreshUrl !== direct.refreshUrl || current !== stored.serverUrl) {
                deps.record?.({
                    connectionId: stored.connectionId,
                    outcome: "ended",
                    sinceRefreshMs: null,
                    ...unlisted(current),
                });
                continue;
            }
            restoring.set(stored.connectionId, {});
            restoreKept.set(stored.connectionId, stored);
            restoreRun(stored, REFRESH_RETRY_MIN_MS);
        }
    };

    const restoreDrop = (connectionId: string): void => {
        const entry = restoring.get(connectionId);
        if (entry?.timer) clearTimeout(entry.timer);
        restoring.delete(connectionId);
        restoreKept.delete(connectionId);
    };

    const credentialOf = (session: Session): ServerRemoteCredential => ({
        accessToken: session.credential.accessToken,
        serverUrl: session.serverUrl,
    });

    /**
     * Holds every sign-in and attempt to the roster: a connection the roster
     * no longer lists loses its sign-in quietly, and one it now lists at
     * another address loses it with a word saying so.
     */
    const rosterReconcile = (roster: ReadonlyMap<string, string>): void => {
        if (closed) return;
        const servers = new Map([...roster, ...directServers()]);
        for (const attempt of attempts.values())
            if (servers.get(attempt.connectionId) !== attempt.serverUrl)
                attempt.fail(new ServerSessionError(SERVER_MOVED, "server_moved"));
        for (const [connectionId, session] of sessions) {
            const current = servers.get(connectionId);
            if (current === session.serverUrl) continue;
            sessionEnd(
                connectionId,
                current === undefined ? undefined : SERVER_MOVED,
                unlisted(current),
            );
        }
        for (const connectionId of [...endings.keys(), ...restoring.keys()])
            if (!servers.has(connectionId))
                sessionEnd(connectionId, undefined, unlisted(undefined));
    };
    /** How the list of servers ended a sign-in: `current` is the address it has now, if any. */
    const unlisted = (current: string | undefined): SignInEnding => ({
        path: "servers",
        reason: current === undefined ? "server_unlisted" : "address_changed",
    });

    /** Reads the roster again on a timer for as long as anything is bound to it. */
    const rosterWatch = (): void => {
        const watching = !closed && (sessions.size > 0 || attempts.size > 0 || endings.size > 0);
        if (!watching) {
            if (rosterTimer) clearTimeout(rosterTimer);
            rosterTimer = undefined;
            return;
        }
        if (rosterTimer) return;
        rosterTimer = setTimeout(() => {
            rosterTimer = undefined;
            void rosterRead()
                .then(rosterReconcile, () => undefined)
                .finally(rosterWatch);
        }, ROSTER_WATCH_MS);
        rosterTimer.unref?.();
    };

    /** Since a held sign-in or its last good refresh; a kept one does not say. */
    const sinceRefresh = (connectionId: string): number | null => {
        const session = sessions.get(connectionId);
        return session ? now() - session.issuedAt : null;
    };

    const sessionEnd = (
        connectionId: string,
        message: string | undefined,
        ending: SignInEnding,
    ): void => {
        const session = sessions.get(connectionId);
        if (session || restoring.has(connectionId))
            deps.record?.({
                connectionId,
                outcome: "ended",
                sinceRefreshMs: sinceRefresh(connectionId),
                ...ending,
            });
        if (session?.timer) clearTimeout(session.timer);
        sessions.delete(connectionId);
        restoreDrop(connectionId);
        if (message === undefined) endings.delete(connectionId);
        else endings.set(connectionId, message);
        publish();
    };

    /**
     * Ends the sign-in whose refresh failed only when the server refused its
     * token, or it never had one. Whether it ended.
     */
    const refreshFailed = (
        connectionId: string,
        path: "refresh" | "restore",
        error: unknown,
    ): boolean => {
        const failure = { path, ...signInFailureRead(error) };
        const reason = oauthRefreshRefused(error)
            ? "refused"
            : failure.error === "refresh_unavailable"
              ? "refresh_unavailable"
              : undefined;
        if (reason) sessionEnd(connectionId, SIGN_IN_ENDED, { ...failure, reason });
        else
            deps.record?.({
                connectionId,
                outcome: "kept",
                sinceRefreshMs: sinceRefresh(connectionId),
                ...failure,
            });
        return reason !== undefined;
    };

    const refreshSchedule = (connectionId: string, session: Session, delay?: number): void => {
        if (session.timer) clearTimeout(session.timer);
        delete session.timer;
        const expiresAt = session.credential.expiresAt;
        // The account's token is a short pass that is never refreshed: it
        // simply ends when it expires, and the next use signs in again.
        if (connectionId === direct?.account.connectionId) {
            if (expiresAt === null || closed) return;
            session.timer = setTimeout(
                () => {
                    if (sessions.get(connectionId) === session)
                        sessionEnd(connectionId, undefined, { path: "app", reason: "expired" });
                },
                Math.max(0, expiresAt - now()),
            );
            session.timer.unref?.();
            return;
        }
        const wait =
            delay ??
            (expiresAt === null
                ? undefined
                : session.issuedAt + (expiresAt - session.issuedAt) * REFRESH_AT_LIFETIME - now());
        if (wait === undefined || closed) return;
        session.timer = setTimeout(
            () => void refreshRun(connectionId, session.credential.accessToken),
            Math.max(REFRESH_MIN_MS, wait),
        );
        session.timer.unref?.();
    };

    const sessionStore = (
        connectionId: string,
        serverUrl: string,
        credential: OAuthCredential,
    ): Session => {
        const previous = sessions.get(connectionId);
        if (previous?.timer) clearTimeout(previous.timer);
        const session: Session = {
            serverUrl,
            resource: credential.resource ?? null,
            credential,
            issuedAt: now(),
            retryDelay: REFRESH_RETRY_MIN_MS,
        };
        sessions.set(connectionId, session);
        endings.delete(connectionId);
        restoreDrop(connectionId);
        refreshSchedule(connectionId, session);
        // Keeping this one writes the others over: they are read once more first.
        if (unreadable) restoreRead();
        publish();
        return session;
    };

    /**
     * One refresh per connection at a time; a caller whose token was already
     * replaced gets the replacement without another exchange.
     */
    const refreshRun = (
        connectionId: string,
        rejected: string | undefined,
    ): Promise<ServerRemoteCredential | undefined> => {
        const session = sessions.get(connectionId);
        if (!session) return Promise.resolve(undefined);
        // Nothing refreshes the account; a refused account token ends it.
        if (connectionId === direct?.account.connectionId) {
            if (rejected === undefined || session.credential.accessToken === rejected)
                sessionEnd(connectionId, undefined, { path: "request", reason: "server_refused" });
            return Promise.resolve(undefined);
        }
        if (session.refreshing) return session.refreshing;
        if (rejected !== undefined && session.credential.accessToken !== rejected)
            return Promise.resolve(credentialOf(session));
        const refreshing = (async () => {
            try {
                // A refresh is for the server the sign-in was made for, and
                // only while the roster still names it there.
                let servers: ReadonlyMap<string, string>;
                try {
                    servers = await rosterRead(connectionId);
                } catch {
                    throw new HappyAgentOAuthError(
                        "servers_unreadable",
                        "Happy Agent's connections couldn't be read.",
                    );
                }
                if (sessions.get(connectionId) !== session) return undefined;
                if (!directIs(connectionId)) rosterReconcile(servers);
                if (sessions.get(connectionId) !== session) return undefined;
                const credential = await refreshSend(connectionId, session.credential);
                if (sessions.get(connectionId) !== session) return undefined;
                // A token for another server is dropped unused, and the refresh asked again.
                if (serverUrlNormalize(credential.serverUrl) !== session.serverUrl)
                    throw new HappyAgentOAuthError(
                        "audience_mismatch",
                        "This sign-in is for a different server.",
                    );
                session.credential = credential;
                session.issuedAt = now();
                session.retryDelay = REFRESH_RETRY_MIN_MS;
                refreshSchedule(connectionId, session);
                publish();
                return credentialOf(session);
            } catch (error) {
                if (sessions.get(connectionId) !== session) return undefined;
                if (refreshFailed(connectionId, "refresh", error)) return undefined;
                refreshSchedule(connectionId, session, session.retryDelay);
                session.retryDelay = Math.min(session.retryDelay * 2, REFRESH_RETRY_MAX_MS);
                return undefined;
            } finally {
                delete session.refreshing;
            }
        })();
        session.refreshing = refreshing;
        return refreshing;
    };

    const discoveryRead = async (url: string): Promise<OAuthAuthenticationMethod> => {
        let response: Response;
        try {
            response = await deps.fetch(new URL("v0/authentication", url), {
                headers: { accept: "application/json" },
                // An edge's sign-in page is not the server's discovery.
                redirect: "error",
            });
        } catch {
            throw new ServerSessionError(
                "Happy couldn't reach this server. Check the address and your network.",
                "remote_unavailable",
            );
        }
        let body: unknown;
        try {
            body = await response.json();
        } catch {
            body = undefined;
        }
        const methods =
            response.ok && typeof body === "object" && body !== null && "methods" in body
                ? (body as { readonly methods: unknown }).methods
                : undefined;
        if (!Array.isArray(methods))
            throw new ServerSessionError(
                "This address doesn't answer like a Happy server.",
                "not_a_happy_server",
            );
        const method = methods.find(
            (candidate): candidate is OAuthAuthenticationMethod =>
                typeof candidate === "object" &&
                candidate !== null &&
                (candidate as { readonly type?: unknown }).type === "oauth",
        );
        if (!method)
            throw new ServerSessionError(
                "This server doesn't offer a way to sign in from Happy.",
                "sign_in_unavailable",
            );
        return method;
    };

    const settledTake = (id: string): Promise<string | void> | undefined => {
        const entry = settled.get(id);
        if (!entry) return undefined;
        clearTimeout(entry.timer);
        settled.delete(id);
        return entry.done;
    };

    const attemptEnd = (attempt: Attempt): void => {
        clearTimeout(attempt.timer);
        attempts.delete(attempt.id);
        // Its outcome stays for a finish call that has not arrived yet, as
        // when the browser came back before the window heard the attempt began.
        const timer = setTimeout(() => settledTake(attempt.id), SETTLED_LIFETIME_MS);
        timer.unref?.();
        settled.set(attempt.id, { done: attempt.done, timer });
        for (const id of settled.keys()) {
            if (settled.size <= SETTLED_MAX) break;
            settledTake(id);
        }
        rosterWatch();
    };

    // Happy Cloud's servers the person added before are listed from the start.
    if (direct) publish();

    return {
        credential(connectionId) {
            const session = sessions.get(connectionId);
            if (!session) return undefined;
            // An expired account pass is gone even before its timer says so.
            const expiresAt = session.credential.expiresAt;
            if (
                connectionId === direct?.account.connectionId &&
                expiresAt !== null &&
                expiresAt <= now()
            )
                return undefined;
            return credentialOf(session);
        },
        refresh: refreshRun,
        serverMoved(connectionId, serverUrl) {
            // Happy Cloud is never in the host's roster, so a miss there says
            // nothing about it; only its own list of servers ends its sign-ins.
            if (directIs(connectionId)) return;
            for (const attempt of attempts.values())
                if (attempt.connectionId === connectionId && attempt.serverUrl === serverUrl)
                    attempt.fail(new ServerSessionError(SERVER_MOVED, "server_moved"));
            if (sessions.get(connectionId)?.serverUrl === serverUrl)
                sessionEnd(connectionId, SERVER_MOVED, {
                    path: "servers",
                    reason: "address_changed",
                });
        },
        rosterSeen: rosterReconcile,
        signInRequire(connectionId, rejected, answer) {
            if (sessions.get(connectionId)?.credential.accessToken !== rejected) return;
            sessionEnd(connectionId, "This server asked you to sign in again.", {
                path: "request",
                reason: "server_refused",
                answer,
            });
        },
        async signInBegin(connectionId, provider) {
            if (closed) throw new ServerSessionError("Happy is closing.", "closed");
            const accountHold =
                connectionId === direct?.account.connectionId
                    ? direct.account.signInStart?.()
                    : undefined;
            const url = (await rosterRead(connectionId)).get(connectionId);
            if (url === undefined)
                throw new ServerSessionError(
                    "This server isn't one you sign in to from Happy.",
                    "not_found",
                );
            const method =
                direct?.account.connectionId === connectionId
                    ? direct.account.method
                    : await discoveryRead(url);
            let signIn: OAuthSignIn;
            try {
                // The token must name this address in its audience, so a server
                // that copied another deployment's sign-in never receives its token.
                signIn = await beginOAuthSignIn(method, {
                    redirectUri: serverOAuthRedirectUri,
                    serverUrl: url,
                });
            } catch (error) {
                throw new ServerSessionError(
                    error instanceof HappyAgentOAuthError
                        ? error.message
                        : "This server's sign-in isn't set up correctly.",
                    "sign_in_unavailable",
                );
            }
            // Starting again replaces the connection's earlier attempt.
            for (const other of attempts.values())
                if (other.connectionId === connectionId)
                    other.fail(new ServerSessionError("Signing in was cancelled.", "cancelled"));
            let callback!: (url: string) => void;
            let fail!: (error: Error) => void;
            const id = signIn.state;
            // Settles the moment the attempt is ended, even mid-exchange.
            const ended = new Promise<never>((_resolve, reject) => {
                fail = reject;
            });
            ended.catch(() => undefined);
            const exchanged = new Promise<string>((resolve) => {
                callback = resolve;
            }).then(async (callbackUrl) => {
                // The code is redeemed, and its tokens kept, only for the
                // address the attempt began for.
                const bound = async (): Promise<void> => {
                    const current = (await rosterRead(connectionId).catch(() => undefined))?.get(
                        connectionId,
                    );
                    if (current !== url)
                        throw new ServerSessionError(
                            "This server's address changed while you were signing in. Sign in again.",
                            "server_moved",
                        );
                };
                let credential: OAuthCredential;
                try {
                    await bound();
                    try {
                        credential =
                            direct?.account.connectionId === connectionId
                                ? await direct.account.signInComplete(signIn, callbackUrl)
                                : await completeOAuthSignIn(signIn, callbackUrl, {
                                      fetch: deps.fetch,
                                  });
                    } catch (error) {
                        throw new ServerSessionError(
                            error instanceof HappyAgentOAuthError
                                ? error.message
                                : "Signing in didn't finish. Try again.",
                            error instanceof HappyAgentOAuthError && error.code === "access_denied"
                                ? "sign_in_denied"
                                : error instanceof HappyAgentOAuthError &&
                                    error.code === "audience_mismatch"
                                  ? "audience_mismatch"
                                  : "sign_in_failed",
                        );
                    }
                    if (serverUrlNormalize(credential.serverUrl) !== url)
                        throw new ServerSessionError(
                            "This sign-in is for a different server.",
                            "audience_mismatch",
                        );
                    await bound();
                    if (accountHold) {
                        const accountId = await accountHold(
                            credential,
                            () => !closed && attempts.get(id) === attempt,
                        );
                        attemptEnd(attempt);
                        return accountId;
                    }
                } catch (error) {
                    if (attempts.get(id) === attempt) attemptEnd(attempt);
                    throw error;
                }
                // A cancel, a moved server or closing while the code was being
                // redeemed has ended the attempt: its tokens are dropped.
                if (closed || attempts.get(id) !== attempt)
                    throw new ServerSessionError("Signing in was cancelled.", "cancelled");
                attemptEnd(attempt);
                sessionStore(connectionId, url, credential);
                if (directIs(connectionId)) return;
                // The roster learns the server's instance from a health it relays.
                await deps.healthRead(connectionId).catch(() => undefined);
            });
            exchanged.catch(() => undefined);
            const done = Promise.race([exchanged, ended]);
            done.catch(() => undefined);
            const timer = setTimeout(
                () =>
                    attempt.fail(
                        new ServerSessionError(
                            "Signing in took too long. Try again.",
                            "sign_in_expired",
                        ),
                    ),
                ATTEMPT_LIFETIME_MS,
            );
            timer.unref?.();
            const attempt: Attempt = {
                id,
                connectionId,
                serverUrl: url,
                signIn,
                done,
                timer,
                received: false,
                callback(callbackUrl) {
                    // Kept open until its tokens are stored, so a cancel during
                    // the exchange still lands.
                    attempt.received = true;
                    clearTimeout(attempt.timer);
                    callback(callbackUrl);
                },
                fail(error) {
                    if (attempts.get(id) === attempt) attemptEnd(attempt);
                    fail(error);
                },
            };
            attempts.set(id, attempt);
            rosterWatch();
            // Happy Cloud's page goes straight to the way in chosen in the app.
            let opened = signIn.url;
            if (provider !== undefined && direct?.account.connectionId === connectionId) {
                const url = new URL(signIn.url);
                url.searchParams.set("provider", provider);
                opened = url.href;
            }
            try {
                await deps.browserOpen(opened);
            } catch {
                attempt.fail(
                    new ServerSessionError("Happy couldn't open your browser.", "browser"),
                );
                throw new ServerSessionError("Happy couldn't open your browser.", "browser");
            }
            return { attemptId: id, host: signIn.host };
        },
        async signInFinish(attemptId) {
            const done = attempts.get(attemptId)?.done ?? settledTake(attemptId);
            if (!done)
                throw new ServerSessionError(
                    "That sign-in is no longer open. Try again.",
                    "sign_in_expired",
                );
            try {
                return await done;
            } finally {
                settledTake(attemptId);
            }
        },
        signInCancel(attemptId) {
            attempts
                .get(attemptId)
                ?.fail(new ServerSessionError("Signing in was cancelled.", "cancelled"));
        },
        callbackReceive(url) {
            let state: string | null;
            try {
                state = new URL(url).searchParams.get("state");
            } catch {
                return false;
            }
            const attempt = state === null ? undefined : attempts.get(state);
            if (!attempt || attempt.received) return false;
            attempt.callback(url);
            return true;
        },
        tokens: () => tokens,
        directChanged() {
            if (!closed) publish();
        },
        directSignIn(connectionId, credential) {
            if (closed) throw new ServerSessionError("Happy is closing.", "closed");
            const url = directServers().get(connectionId);
            if (url === undefined || serverUrlNormalize(credential.serverUrl) !== url)
                throw new ServerSessionError(
                    "This sign-in is for a different server.",
                    "audience_mismatch",
                );
            sessionStore(connectionId, url, credential);
        },
        directSignOut(connectionId, reason) {
            const refreshToken =
                sessions.get(connectionId)?.credential.refreshToken ??
                restoreKept.get(connectionId)?.refreshToken ??
                null;
            sessionEnd(connectionId, undefined, { path: "app", reason });
            return refreshToken;
        },
        async directRefreshToken(connectionId) {
            if (!directIs(connectionId)) return undefined;
            for (;;) {
                const session = sessions.get(connectionId);
                if (!session) return undefined;
                if (!session.refreshing) return session.credential.refreshToken || undefined;
                await session.refreshing.catch(() => undefined);
            }
        },
        directRestore() {
            if (restored || closed || !direct?.vault) return;
            restored = true;
            restoreRead();
            publish();
        },
        directKept: () => direct?.vault?.available() === true,
        wake() {
            if (closed) return;
            for (const [connectionId, session] of sessions) {
                const expiresAt = session.credential.expiresAt;
                // The account's pass is never refreshed; its own timer ends it.
                if (connectionId === direct?.account.connectionId) {
                    if (expiresAt !== null && expiresAt <= now())
                        sessionEnd(connectionId, undefined, { path: "app", reason: "expired" });
                    continue;
                }
                session.retryDelay = REFRESH_RETRY_MIN_MS;
                if (
                    expiresAt !== null &&
                    session.issuedAt + (expiresAt - session.issuedAt) * REFRESH_AT_LIFETIME <= now()
                )
                    void refreshRun(connectionId, undefined);
            }
            for (const [connectionId, entry] of restoring) {
                const stored = restoreKept.get(connectionId);
                if (!entry.timer || !stored) continue;
                clearTimeout(entry.timer);
                delete entry.timer;
                restoreRun(stored, REFRESH_RETRY_MIN_MS);
            }
        },
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        close() {
            if (closing) return closing;
            let kept = restored ? vaultKept() : [];
            const saved = [...refreshesSent].map(([connectionId, sent]) =>
                sent.then(
                    ({ refreshToken, serverUrl }) => {
                        if (!refreshToken) return;
                        const next = kept.map((stored) =>
                            stored.connectionId === connectionId && stored.serverUrl === serverUrl
                                ? { ...stored, refreshToken }
                                : stored,
                        );
                        if (!next.some((stored, index) => stored !== kept[index])) return;
                        kept = next;
                        direct?.vault?.write(kept);
                    },
                    () => undefined,
                ),
            );
            closing = Promise.race([
                Promise.all(saved).then(() => undefined),
                new Promise<void>((resolve) => {
                    if (saved.length > 0) setTimeout(resolve, CLOSE_REFRESH_MS).unref?.();
                }),
            ]);
            closed = true;
            for (const connectionId of sessions.keys())
                if (
                    !kept.some((stored) => stored.connectionId === connectionId) ||
                    !direct?.vault?.available()
                )
                    deps.record?.({
                        connectionId,
                        path: "app",
                        outcome: "ended",
                        reason: "app_quit",
                        sinceRefreshMs: sinceRefresh(connectionId),
                    });
            if (rosterTimer) clearTimeout(rosterTimer);
            rosterTimer = undefined;
            for (const attempt of attempts.values())
                attempt.fail(new ServerSessionError("Happy is closing.", "closed"));
            for (const session of sessions.values()) if (session.timer) clearTimeout(session.timer);
            for (const connectionId of [...restoring.keys()]) restoreDrop(connectionId);
            for (const id of settled.keys()) settledTake(id);
            sessions.clear();
            endings.clear();
            listeners.clear();
            return closing;
        },
    };
}
