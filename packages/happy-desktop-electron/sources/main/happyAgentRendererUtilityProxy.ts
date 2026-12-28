import type { UtilityProcess } from "electron";
import { HappyAgentApiError } from "./happyAgentApi";
import type { HappyAgentRemoteAuthorization } from "./happyAgentDaemonClient";
import { ArtifactSiteError } from "./artifactSite";
import type { ServerRemoteCredential } from "../shared/serverRemoteAuthorization";
import type { HappyAgentRendererProxy, HappyAgentRendererTarget } from "./happyAgentRendererProxy";
import type {
    RendererCloudSite,
    RendererUtilityInput,
    RendererUtilityOutput,
    RendererLiveAttempt,
} from "../shared/happyAgentRendererUtilityContract";

type Child = Pick<UtilityProcess, "on" | "off" | "postMessage" | "kill">;

export interface RendererUtilityCredentials {
    readonly port: number;
    readonly username: string;
    readonly password: string;
}

/**
 * Team-server sign-ins main holds. The utility receives each current access
 * token and asks main to refresh; the refresh tokens never leave main.
 */
export interface RendererRemoteTokens extends HappyAgentRemoteAuthorization {
    tokens(): Readonly<Record<string, ServerRemoteCredential>>;
    subscribe(listener: () => void): () => void;
}

/** The utility owns the TCP listener. Main owns only routing and its private control port. */
export async function happyAgentRendererUtilityProxyCreate(options: {
    readonly fork: () => Child;
    readonly ready: (credentials: RendererUtilityCredentials) => Promise<void>;
    readonly offline: () => void;
    readonly debug?: (text: string) => void;
    readonly report?: (message: string) => void;
    readonly resolveProxy?: (url: string) => Promise<string>;
    readonly remote?: RendererRemoteTokens;
    /**
     * Opens a Happy Cloud connection's artifact or vault app as a site and
     * names its entry. Main holds the sites and the sign-in, so this works
     * whether or not a Happy Agent runs on this computer.
     */
    readonly cloudSiteOpen?: (connectionId: string, site: RendererCloudSite) => Promise<string>;
}): Promise<HappyAgentRendererProxy> {
    const remote = options.remote;
    let closed = false;
    let child: Child | undefined;
    let credentials: RendererUtilityCredentials | undefined;
    let current: HappyAgentRendererTarget | undefined;
    let currentId = 0;
    const backings = new Map<number, HappyAgentRendererTarget>();
    const liveWindows = new Set<string>();
    const liveAttempts = new Map<
        string,
        {
            readonly attempt: RendererLiveAttempt;
            readonly target: HappyAgentRendererTarget;
            disposed: boolean;
        }
    >();
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    let delay = 100;
    let pending = new Map<
        number,
        { resolve(): void; reject(error: Error): void; timer: ReturnType<typeof setTimeout> }
    >();
    let initialResolve: (() => void) | undefined;
    let initialReject: ((error: Error) => void) | undefined;
    let startupTimer: ReturnType<typeof setTimeout>;
    const initial = new Promise<void>((resolve, reject) => {
        initialResolve = () => {
            clearTimeout(startupTimer);
            resolve();
        };
        initialReject = (error) => {
            clearTimeout(startupTimer);
            reject(error);
        };
    });
    startupTimer = setTimeout(() => {
        initialReject?.(new Error("The isolated Happy Agent transport could not start."));
        closed = true;
        if (reconnect) clearTimeout(reconnect);
        child?.kill();
    }, 15_000);
    const sendBacking = (target: HappyAgentRendererTarget): Promise<void> => {
        if (!target.transport || !child)
            return Promise.reject(new Error("The isolated Happy Agent transport is unavailable."));
        const id = ++currentId;
        backings.set(id, target);
        const input: RendererUtilityInput = {
            type: "backing",
            id,
            bridgeUrl: target.url,
            terminalCapability: target.terminalCapability,
            transport: target.transport,
            ...(target.allowedOrigin ? { allowedOrigin: target.allowedOrigin } : {}),
        };
        return new Promise<void>((resolve, reject) => {
            const receiving = child;
            const timer = setTimeout(() => receiving?.kill(), 5_000);
            timer.unref();
            pending.set(id, { resolve, reject, timer });
            try {
                child!.postMessage(input);
            } catch (error) {
                clearTimeout(timer);
                pending.delete(id);
                reject(
                    error instanceof Error ? error : new Error("The isolated transport stopped."),
                );
            }
        });
    };
    const restart = () => {
        if (closed) return;
        reconnect = setTimeout(spawn, delay);
        reconnect.unref();
        delay = Math.min(delay * 2, 5_000);
    };
    const spawn = () => {
        if (closed) return;
        let running: Child;
        try {
            running = options.fork();
        } catch {
            options.report?.("Local transport launch failed, retrying");
            restart();
            return;
        }
        child = running;
        let started = false;
        // Count missed intervals, not wall time: waking from sleep can delay
        // both processes without the transport having stalled.
        let missed = 0;
        const watchdog = setInterval(() => {
            if (closed || child !== running || ++missed < 4) return;
            options.report?.("Local transport unresponsive, restarting");
            running.kill();
        }, 5_000);
        watchdog.unref();
        // The ready message only means the listener is up. Recovery isn't done
        // until the backing and the Chromium route have both been installed.
        const timeout = setTimeout(() => {
            options.report?.("Local transport startup timed out");
            running.kill();
        }, 10_000);
        const onMessage = (raw: unknown) => {
            const message = raw as RendererUtilityOutput;
            if (message.type === "heartbeat") {
                missed = 0;
            } else if (message.type === "cloud-route-resolve") {
                const answer = (routes?: string) => {
                    if (child !== running || closed) return;
                    running.postMessage({
                        type: "cloud-route",
                        requestId: message.requestId,
                        ...(routes ? { routes } : {}),
                    } satisfies RendererUtilityInput);
                };
                void Promise.resolve()
                    .then(() => options.resolveProxy?.(message.url))
                    .then(answer, () => answer());
            } else if (message.type === "network-failure") {
                options.report?.(message.reason);
            } else if (message.type === "attached") {
                const waiter = pending.get(message.id);
                if (waiter) clearTimeout(waiter.timer);
                waiter?.resolve();
                pending.delete(message.id);
            } else if (message.type === "unavailable") {
                if (message.id === currentId) current?.onConnectionError?.();
            } else if (message.type === "debug") {
                options.debug?.(message.text);
            } else if (message.type === "remote-refresh" && child === running) {
                const answer = (credential: ServerRemoteCredential | undefined) => {
                    if (child !== running) return;
                    running.postMessage({
                        type: "remote-refreshed",
                        requestId: message.requestId,
                        ...(credential === undefined ? {} : { credential }),
                    } satisfies RendererUtilityInput);
                };
                if (!remote) answer(undefined);
                else
                    void remote
                        .refresh(message.connectionId, message.rejected)
                        .then(answer, () => answer(undefined));
            } else if (message.type === "cloud-site-open" && child === running) {
                const { requestId } = message;
                const answer = (input: RendererUtilityInput) => {
                    if (child === running) running.postMessage(input);
                };
                void (async () => {
                    if (!options.cloudSiteOpen)
                        throw new ArtifactSiteError(501, "This desktop cannot run a vault app.");
                    return await options.cloudSiteOpen(message.connectionId, message.site);
                })().then(
                    (url) => answer({ type: "cloud-site-opened", requestId, url }),
                    (error: unknown) =>
                        answer({
                            type: "cloud-site-refused",
                            requestId,
                            status:
                                error instanceof ArtifactSiteError ||
                                error instanceof HappyAgentApiError
                                    ? error.status
                                    : 502,
                            error: error instanceof Error ? error.message : String(error),
                        }),
                );
            } else if (message.type === "remote-sign-in-required") {
                remote?.signInRequire(message.connectionId, message.rejected, message.answer);
            } else if (message.type === "remote-server-moved") {
                remote?.serverMoved(message.connectionId, message.serverUrl);
            } else if (message.type === "live-attempt-reserve" && child === running) {
                const key = `${message.attempt.connectionId ?? ""}/${message.attempt.id}`;
                const target = backings.get(message.backingId);
                if (target && !liveAttempts.has(key))
                    liveAttempts.set(key, {
                        attempt: message.attempt,
                        target,
                        disposed: !liveWindows.has(message.attempt.windowId),
                    });
                const record = liveAttempts.get(key);
                running.postMessage({
                    type: "live-attempt-reserved",
                    reservationId: message.reservationId,
                    allowed:
                        target !== undefined &&
                        record !== undefined &&
                        !record.disposed &&
                        record.attempt.windowId === message.attempt.windowId,
                } satisfies RendererUtilityInput);
            } else if (message.type === "ready" && !started) {
                started = true;
                void (async () => {
                    if (remote)
                        running.postMessage({
                            type: "remote-tokens",
                            tokens: remote.tokens(),
                        } satisfies RendererUtilityInput);
                    if (current) await sendBacking(current);
                    for (const windowId of liveWindows)
                        running.postMessage({
                            type: "live-window-start",
                            windowId,
                        } satisfies RendererUtilityInput);
                    for (const record of liveAttempts.values())
                        running.postMessage({
                            type: "live-attempt-restore",
                            attempt: record.attempt,
                            disposed: record.disposed,
                        } satisfies RendererUtilityInput);
                    if (closed || child !== running) return;
                    credentials = message;
                    await options.ready(message);
                    if (closed || child !== running) return;
                    clearTimeout(timeout);
                    delay = 100;
                    initialResolve?.();
                })().catch(() => running.kill());
            }
        };
        const onExit = () => {
            clearInterval(watchdog);
            clearTimeout(timeout);
            running.off("message", onMessage);
            running.off("exit", onExit);
            if (child !== running) return;
            child = undefined;
            credentials = undefined;
            options.offline();
            for (const record of liveAttempts.values())
                record.target.liveAttemptClose?.(record.attempt);
            for (const waiter of pending.values()) {
                clearTimeout(waiter.timer);
                waiter.reject(new Error("The isolated Happy Agent transport exited."));
            }
            pending = new Map();
            if (closed) return;
            options.report?.("Local transport exited, restarting");
            restart();
        };
        running.on("message", onMessage);
        running.on("exit", onExit);
    };
    let remoteTokensSent = remote?.tokens();
    const remoteUnsubscribe = remote?.subscribe(() => {
        const tokens = remote.tokens();
        if (tokens === remoteTokensSent) return;
        remoteTokensSent = tokens;
        child?.postMessage({ type: "remote-tokens", tokens } satisfies RendererUtilityInput);
    });
    spawn();
    await initial.catch((error: unknown) => {
        remoteUnsubscribe?.();
        throw error;
    });
    return {
        get port() {
            return credentials?.port ?? 0;
        },
        get username() {
            return credentials?.username ?? "";
        },
        get password() {
            return credentials?.password ?? "";
        },
        async targetSet(next) {
            const previous = current;
            current = next;
            try {
                await sendBacking(next);
            } catch (error) {
                if (current === next) current = previous;
                throw error;
            }
            return () => {
                if (current !== next) return;
                current = undefined;
                if (child)
                    child.postMessage({
                        type: "detach",
                        id: currentId,
                    } satisfies RendererUtilityInput);
            };
        },
        liveWindowStart(windowId) {
            liveWindows.add(windowId);
            child?.postMessage({
                type: "live-window-start",
                windowId,
            } satisfies RendererUtilityInput);
        },
        liveWindowClose(windowId) {
            liveWindows.delete(windowId);
            for (const record of liveAttempts.values()) {
                if (record.attempt.windowId !== windowId || record.disposed) continue;
                record.disposed = true;
                record.target.liveAttemptClose?.(record.attempt);
            }
            child?.postMessage({
                type: "live-window-close",
                windowId,
            } satisfies RendererUtilityInput);
        },
        close() {
            if (closed) return;
            closed = true;
            remoteUnsubscribe?.();
            if (reconnect) clearTimeout(reconnect);
            options.offline();
            for (const record of liveAttempts.values())
                record.target.liveAttemptClose?.(record.attempt);
            liveAttempts.clear();
            backings.clear();
            for (const waiter of pending.values()) {
                clearTimeout(waiter.timer);
                waiter.reject(new Error("The isolated Happy Agent transport closed."));
            }
            pending.clear();
            child?.kill();
            child = undefined;
            current = undefined;
        },
    };
}
