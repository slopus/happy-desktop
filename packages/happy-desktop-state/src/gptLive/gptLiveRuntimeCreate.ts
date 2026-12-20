import { Value } from "@sinclair/typebox/value";
import {
    createLiveSessionRequestSchema,
    createLiveSessionResponseSchema,
    liveControlClientMessageSchema,
    liveControlServerMessageSchema,
    liveSessionResponseSchema,
    type HappyAgentClient,
    type LiveControlClientMessage,
    type LiveFailureReason,
    type LiveControlServerMessage,
    type LiveSessionResponse,
} from "happy-desktop-client";
import { UserError } from "../types.js";
import { gptLiveControllerCreate, GPT_LIVE_DESKTOP_CAPABILITIES } from "./gptLiveController.js";
import type { GptLiveDesktopSource } from "./gptLiveDesktopSource.js";
import type {
    GptLiveAvailability,
    GptLiveCall,
    GptLiveOutputLevels,
    GptLiveProblem,
    GptLiveRuntime,
    GptLiveRuntimeEvent,
} from "./gptLiveRuntime.js";
import { t } from "happy-desktop-i18n";

/**
 * Why Happy Agent ended a call, in the person's words, and whether it is the
 * account (nothing a new call fixes) or the connection (a new call may).
 */
function failures(): Record<LiveFailureReason, { message: string; problem: GptLiveProblem }> {
    return {
        signIn: {
            message: t().desktop.voice.needsSignIn,
            problem: "notSetUp",
        },
        apiKey: {
            message: t().desktop.voice.apiKeyRejected,
            problem: "notSetUp",
        },
        forbidden: {
            message: t().desktop.voice.forbidden,
            problem: "notSetUp",
        },
        unsupported: {
            message: t().desktop.voice.planUnsupported,
            problem: "notSetUp",
        },
        usageExhausted: {
            message: t().desktop.voice.usageExhausted,
            problem: "notSetUp",
        },
        setupTimeout: {
            message: t().desktop.voice.setupTimeout,
            problem: "connection",
        },
        readinessTimeout: {
            message: t().desktop.voice.readinessTimeout,
            problem: "connection",
        },
        connectionLost: {
            message: t().desktop.voice.connectionLost,
            problem: "connection",
        },
        controlLost: {
            message: t().desktop.voice.controlLost,
            problem: "connection",
        },
        restart: {
            message: t().desktop.voice.agentRestarted,
            problem: "connection",
        },
    };
}

/** Browser integration owns these resources; the product lifetime decides when to release them. */
export interface GptLiveMedia {
    readonly offer: string;
    readonly ready: Promise<void>;
    answerApply(sdp: string): Promise<void>;
    microphoneMutedUpdate(muted: boolean): void;
    outputLevelsRead(): GptLiveOutputLevels;
    silence(): void;
    close(): void;
}

export interface GptLiveControlSocket {
    send(text: string): void;
    close(): void;
}

/** Transport callbacks arrive after the socket factory returns. Only text frames are accepted. */
export interface GptLiveControlSocketHandlers {
    opened(): void;
    messageReceived(text: string): void;
    failed(message: string): void;
    closed(): void;
}

export interface GptLiveRuntimeCreateOptions {
    readonly windowId: string;
    readonly source: GptLiveDesktopSource;
    readonly client: () => HappyAgentClient | undefined;
    readonly permissionStart: (input: { readonly enabled: true }) => Promise<void>;
    readonly permissionRevoke: () => void | Promise<void>;
    readonly mediaOpen: (
        signal: AbortSignal,
        failed: (message: string) => void,
    ) => Promise<GptLiveMedia>;
    readonly socket: (url: string, handlers: GptLiveControlSocketHandlers) => GptLiveControlSocket;
}

const CONTROL_BYTES = 256 * 1024;
const CREATE_BYTES = 384 * 1024;
const CONNECT_MS = 60_000;
const CLOSE_MS = 15_000;
const CLEANUP_MS = 30_000;

/** Construction starts no transport, permission request, subscription, or timer. */
export function gptLiveRuntimeCreate(options: GptLiveRuntimeCreateOptions): GptLiveRuntime {
    /** This window's connection ID for the agent hosting the call. */
    const hostingConnectionId = () =>
        options.source.get().connections.find((item) => item.kind === "local")?.id;
    const unsupported = (reason: string, problem: GptLiveProblem) => ({
        availability: { supported: false, reason, problem, accounts: [] },
        capabilities: undefined,
    });
    /**
     * What a call could use, and the desktop capabilities to offer it:
     * `undefined` for a Happy Agent that lists none, which is then sent none.
     */
    async function availabilityCheck(signal: AbortSignal): Promise<{
        readonly availability: GptLiveAvailability;
        readonly capabilities: readonly string[] | undefined;
    }> {
        try {
            const client = options.client();
            if (!client) return unsupported(t().desktop.voice.connectAgent, "agentOffline");
            const health = await client.getHealth({ signal });
            if (!health.ready || health.draining || health.shuttingDown)
                return unsupported(t().desktop.voice.agentNotReady, "agentOffline");
            if (health.capabilities?.desktopLiveControl !== true)
                return unsupported(t().desktop.voice.noDesktopControl, "notSetUp");
            const offered = health.capabilities.desktopLiveCapabilities;
            // Agent IDs resolve against this window's own list for the hosting
            // agent, so they come only with AppState and that connection named.
            const hosting = hostingConnectionId() !== undefined;
            const capabilities = offered
                ? GPT_LIVE_DESKTOP_CAPABILITIES.filter(
                      (item) =>
                          offered.includes(item) &&
                          (item !== "agentTargets" || (hosting && offered.includes("appState"))),
                  )
                : undefined;
            const { config } = await client.getConfig({ signal });
            // The daemon lists exactly the accounts a call can use, with the
            // credential each holds. One that predates the list offered its
            // enabled Codex accounts as subscriptions.
            const listed =
                config.voice?.accounts ??
                Object.entries(config.providers)
                    .filter(([, provider]) => provider.enabled && provider.type === "codex")
                    .map(([providerId]) => ({
                        providerId,
                        credential: "codex_subscription" as const,
                    }));
            const accounts: GptLiveAvailability["accounts"][number][] = listed.map((account) => {
                const name = ("name" in account && account.name) || account.providerId;
                return account.credential === "openai_api_key"
                    ? {
                          id: account.providerId,
                          providerId: account.providerId,
                          kind: "api",
                          label: t().desktop.voice.apiKeyAccount({ name }),
                      }
                    : {
                          id: account.providerId,
                          providerId: account.providerId,
                          kind: "subscription",
                          label: t().desktop.voice.subscriptionAccount({ name }),
                      };
            });
            return {
                availability: {
                    supported: true,
                    accounts,
                    ...(accounts.length === 0
                        ? {
                              reason: t().desktop.voice.configureProvider,
                          }
                        : {}),
                },
                capabilities,
            };
        } catch (error) {
            throw userError(error, t().desktop.voice.availabilityFailed);
        }
    }

    return {
        availabilityRead: (signal) =>
            availabilityCheck(signal).then(({ availability }) => availability),
        async callOpen(input, receive, signal): Promise<GptLiveCall> {
            if (signal.aborted) throw cancelled();
            const lifetime = new AbortController();
            let phase: "opening" | "ready" | "closing" | "ended" = "opening";
            let permissionRequested = false;
            let permissionRevoked = false;
            let permissionRevocation: Promise<void> = Promise.resolve();
            let client: HappyAgentClient | undefined;
            let resourceId: string | undefined;
            let creationAttempted = false;
            let media: GptLiveMedia | undefined;
            let socket: GptLiveControlSocket | undefined;
            let controller: ReturnType<typeof gptLiveControllerCreate> | undefined;
            let socketOpened = false;
            let helloVerified = false;
            let mediaReady = false;
            let providerActive = false;
            let active = false;
            let revision = 0;
            let connectTimer: ReturnType<typeof setTimeout> | undefined;
            let closeTimer: ReturnType<typeof setTimeout> | undefined;
            let cleanupPromise: Promise<LiveSessionResponse | undefined> | undefined;
            let readyResolve!: () => void;
            let readyReject!: (error: UserError) => void;
            const ready = new Promise<void>((resolve, reject) => {
                readyResolve = resolve;
                readyReject = reject;
            });
            let stoppedReject!: (error: UserError) => void;
            const stopped = new Promise<never>((_resolve, reject) => {
                stoppedReject = reject;
            });
            let closedResolve!: () => void;
            let closedReject!: (error: UserError) => void;
            const closed = new Promise<void>((resolve, reject) => {
                closedResolve = resolve;
                closedReject = reject;
            });
            // Both can end before a pending browser permission resolves and before a waiter is attached.
            void ready.catch(() => undefined);
            void stopped.catch(() => undefined);
            void closed.catch(() => undefined);
            const wait = <T>(operation: Promise<T>): Promise<T> =>
                Promise.race([operation, stopped]);
            const permissionRevoke = (): Promise<void> => {
                if (!permissionRequested || permissionRevoked) return permissionRevocation;
                permissionRevoked = true;
                try {
                    let timer: ReturnType<typeof setTimeout>;
                    permissionRevocation = Promise.race([
                        Promise.resolve(options.permissionRevoke()),
                        new Promise<never>((_resolve, reject) => {
                            timer = setTimeout(
                                () => reject(new UserError(t().desktop.voice.micReleaseTimeout)),
                                CLOSE_MS,
                            );
                        }),
                    ]).finally(() => clearTimeout(timer));
                } catch {
                    permissionRevocation = Promise.reject(
                        new UserError(t().desktop.voice.micRevokeFailed),
                    );
                }
                void permissionRevocation.catch(() => undefined);
                return permissionRevocation;
            };
            const identityMatches = (response: LiveSessionResponse): boolean =>
                Value.Check(liveSessionResponseSchema, response) &&
                response.session.id === resourceId &&
                response.session.windowId === options.windowId;
            const remoteCleanup = (): Promise<LiveSessionResponse | undefined> => {
                if (!creationAttempted || !client || !resourceId) return Promise.resolve(undefined);
                if (cleanupPromise) return cleanupPromise;
                const selected = client;
                const id = resourceId;
                const deadline = Date.now() + CLEANUP_MS;
                cleanupPromise = (async () => {
                    // Original identity only: status/close can resolve an uncertain creation, never replay it.
                    while (true) {
                        try {
                            const current = await selected.getLiveSession(id, {
                                signal: AbortSignal.timeout(5_000),
                            });
                            if (!identityMatches(current)) return undefined;
                            const result = await selected.closeLiveSession(
                                id,
                                { mutationId: `close-${id}` },
                                { signal: AbortSignal.timeout(5_000) },
                            );
                            return identityMatches(result) ? result : undefined;
                        } catch {
                            if (Date.now() >= deadline) return undefined;
                            await new Promise<void>((resolve) => setTimeout(resolve, 500));
                        }
                    }
                })();
                return cleanupPromise;
            };
            const finish = (error: UserError, event?: GptLiveRuntimeEvent) => {
                if (phase === "ended") return;
                phase = "ended";
                active = false;
                signal.removeEventListener("abort", aborted);
                if (connectTimer !== undefined) clearTimeout(connectTimer);
                if (closeTimer !== undefined) clearTimeout(closeTimer);
                connectTimer = closeTimer = undefined;
                controller?.close();
                media?.silence();
                permissionRevoke();
                lifetime.abort();
                media?.close();
                socket?.close();
                readyReject(error);
                stoppedReject(error);
                void permissionRevoke().then(
                    () => {
                        if (event?.type === "callClosed") closedResolve();
                        else closedReject(error);
                    },
                    (failure: unknown) =>
                        closedReject(userError(failure, t().desktop.voice.micReleaseFailed)),
                );
                if (event) receive(event);
            };
            const fail = (message: string, problem: GptLiveProblem = "connection") => {
                if (phase === "ended") return;
                finish(new UserError(message, problem), {
                    type: "callFailed",
                    message,
                    problem,
                });
                void remoteCleanup();
            };
            const aborted = () => {
                finish(cancelled());
                void remoteCleanup();
            };
            const activate = () => {
                if (
                    active ||
                    phase === "ended" ||
                    phase === "closing" ||
                    !helloVerified ||
                    !mediaReady ||
                    !providerActive
                )
                    return;
                active = true;
                if (connectTimer !== undefined) clearTimeout(connectTimer);
                connectTimer = undefined;
                receive({ type: "callActive" });
            };
            const terminalReceive = (
                status: "closed" | "failed",
                error: string | null,
                reason?: LiveFailureReason | null,
            ) => {
                if (status !== "failed") finish(cancelled(), { type: "callClosed" });
                else if (reason) fail(failures()[reason].message, failures()[reason].problem);
                else fail(error ?? t().desktop.voice.callFailed);
            };
            /**
             * `person` is End; `agent` is Happy Agent announcing that it is
             * closing the call, as it does when it stops. An unconfirmed close
             * is then the agent going away, not a command that failed.
             */
            const close = (by: "person" | "agent" = "person"): Promise<void> => {
                if (phase === "ended" || phase === "closing") return closed;
                const unreachable =
                    by === "agent"
                        ? t().desktop.voice.agentEndedWhileStopping
                        : t().desktop.voice.closeUnreachable;
                phase = "closing";
                active = false;
                // The store aborts its opening signal immediately after close(). Keep the RTC/DC
                // and sideband on this separate lifetime until typed terminal state or the grace deadline.
                signal.removeEventListener("abort", aborted);
                if (connectTimer !== undefined) clearTimeout(connectTimer);
                connectTimer = undefined;
                controller?.close();
                media?.silence();
                permissionRevoke();
                closeTimer = setTimeout(() => fail(t().desktop.voice.closeUnconfirmed), CLOSE_MS);
                if (!client || !resourceId || !creationAttempted) {
                    finish(cancelled());
                    return closed;
                }
                const id = resourceId;
                try {
                    // Send the command before releasing either provider transport. RPC completion
                    // alone is not terminal state or a statement about final voice usage.
                    void client
                        .closeLiveSession(
                            id,
                            { mutationId: `close-${id}` },
                            { signal: AbortSignal.timeout(CLOSE_MS) },
                        )
                        .then(
                            (result) => {
                                if (phase === "ended") return;
                                if (!identityMatches(result)) {
                                    fail(t().desktop.voice.closeMismatch);
                                    return;
                                }
                                if (
                                    result.session.status === "closed" ||
                                    result.session.status === "failed"
                                )
                                    terminalReceive(
                                        result.session.status,
                                        result.session.error,
                                        result.session.failureReason,
                                    );
                            },
                            () => fail(unreachable),
                        );
                } catch {
                    fail(unreachable);
                }
                return closed;
            };
            const send = (frame: LiveControlClientMessage) => {
                if (phase === "ended" || phase === "closing") return;
                if (!socketOpened || !helloVerified || !socket)
                    throw new UserError(t().desktop.voice.controlNotReady);
                if (!Value.Check(liveControlClientMessageSchema, frame)) {
                    fail(t().desktop.voice.contextContract);
                    return;
                }
                const text = JSON.stringify(frame);
                if (bytes(text) > CONTROL_BYTES) {
                    fail(t().desktop.voice.contextTooLarge);
                    return;
                }
                try {
                    socket.send(text);
                } catch {
                    fail(t().desktop.voice.controlDisconnected);
                }
            };
            const messageReceive = (text: string) => {
                if (phase === "ended") return;
                let value: unknown;
                try {
                    if (bytes(text) > CONTROL_BYTES) throw new Error();
                    value = JSON.parse(text);
                    if (!Value.Check(liveControlServerMessageSchema, value)) throw new Error();
                } catch {
                    fail(t().desktop.voice.invalidControlMessage);
                    return;
                }
                const frame: LiveControlServerMessage = value;
                if (phase === "closing") {
                    if (
                        frame.type === "status" &&
                        (frame.status === "closed" || frame.status === "failed")
                    )
                        terminalReceive(frame.status, frame.error, frame.reason);
                    return;
                }
                if (!socketOpened) {
                    fail(t().desktop.voice.controlEarlyData);
                    return;
                }
                if (!helloVerified) {
                    if (
                        frame.type !== "hello" ||
                        frame.sessionId !== resourceId ||
                        frame.windowId !== options.windowId ||
                        frame.contextRevision !== revision
                    ) {
                        fail(t().desktop.voice.controlMismatch);
                        return;
                    }
                    helloVerified = true;
                    try {
                        // Only what the hello names was accepted; a Happy Agent
                        // that was offered nothing is asked for nothing.
                        controller?.start(frame.capabilities ?? []);
                    } catch {
                        fail(t().desktop.voice.contextStartFailed);
                        return;
                    }
                    readyResolve();
                    activate();
                    return;
                }
                switch (frame.type) {
                    case "hello":
                        fail(t().desktop.voice.handshakeRepeated);
                        break;
                    case "status":
                        if (frame.status === "active") {
                            providerActive = true;
                            activate();
                        } else if (frame.status === "starting") {
                            providerActive = false;
                            if (active) fail(t().desktop.voice.readinessLost);
                        } else if (frame.status === "closing") close("agent");
                        else terminalReceive(frame.status, frame.error, frame.reason);
                        break;
                    case "transcript":
                        if ("startMs" in frame && frame.endMs < frame.startMs) {
                            fail(t().desktop.voice.transcriptTiming);
                            return;
                        }
                        receive({
                            type: "transcriptReceived",
                            fragment: {
                                id: frame.transcriptId,
                                role: frame.role,
                                text: frame.text,
                                ...("startMs" in frame
                                    ? { startMs: frame.startMs, endMs: frame.endMs }
                                    : {}),
                            },
                        });
                        break;
                    case "actionRequested":
                        if (!active) {
                            fail(t().desktop.voice.actionTooEarly);
                            return;
                        }
                        try {
                            controller?.actionReceive(frame);
                        } catch {
                            fail(t().desktop.voice.actionUnhandled);
                        }
                        break;
                    case "voiceFocus":
                        if (active) controller?.focusReceive(frame);
                        break;
                }
            };
            signal.addEventListener("abort", aborted, { once: true });
            connectTimer = setTimeout(() => fail(t().desktop.voice.connectTimeout), CONNECT_MS);
            try {
                const { availability, capabilities } = await wait(
                    availabilityCheck(lifetime.signal),
                );
                const account = availability.accounts.find(
                    (candidate) =>
                        candidate.id === input.account.id &&
                        candidate.providerId === input.account.providerId &&
                        candidate.kind === input.account.kind,
                );
                if (!availability.supported || !account)
                    throw new UserError(
                        availability.reason ?? t().desktop.voice.accountUnavailable,
                        availability.problem ?? "notSetUp",
                    );
                client = options.client();
                if (!client)
                    throw new UserError(t().desktop.voice.agentDisconnected, "agentOffline");
                permissionRequested = true;
                await wait(
                    Promise.resolve()
                        .then(() =>
                            options.permissionStart({ enabled: true }).catch((error: unknown) => {
                                throw new UserError(
                                    t().desktop.voice.micDenied,
                                    "microphonePermission",
                                    error,
                                );
                            }),
                        )
                        .then(() => {
                            if (phase === "ended") {
                                // A permission request can resolve after cancellation revoked it.
                                permissionRevoked = false;
                                permissionRevoke();
                                throw cancelled();
                            }
                        }),
                );
                const openingMedia = options.mediaOpen(lifetime.signal, fail).then((value) => {
                    if (phase === "ended" || lifetime.signal.aborted) {
                        value.silence();
                        value.close();
                        permissionRevoke();
                        throw cancelled();
                    }
                    media = value;
                    value.microphoneMutedUpdate(input.microphoneMuted ?? false);
                    void value.ready.then(
                        () => {
                            mediaReady = true;
                            activate();
                        },
                        (error: unknown) => {
                            if (phase !== "ended" && phase !== "closing")
                                fail(userError(error, t().desktop.voice.mediaFailed).message);
                        },
                    );
                    return value;
                });
                await wait(openingMedia);
                if (!media || lifetime.signal.aborted) throw cancelled();
                resourceId = `c${crypto.randomUUID().replaceAll("-", "").slice(0, 23)}`;
                controller = gptLiveControllerCreate({
                    windowId: options.windowId,
                    source: options.source,
                    send,
                    receive,
                    capabilities: capabilities ?? [],
                });
                const initial = controller.contextRead();
                revision = initial.revision;
                const hostingId = hostingConnectionId();
                const request = {
                    id: resourceId,
                    windowId: options.windowId,
                    sdp: media.offer,
                    credential: {
                        type:
                            account.kind === "subscription"
                                ? ("codex_subscription" as const)
                                : ("openai_api_key" as const),
                        providerId: account.providerId,
                    },
                    contextRevision: revision,
                    context: initial.context,
                    // Offered only to a Happy Agent that listed them; voice
                    // starts out knowing the window when AppState is among them.
                    ...(hostingId !== undefined && capabilities?.includes("agentTargets")
                        ? { localConnectionId: hostingId }
                        : {}),
                    ...(capabilities
                        ? {
                              desktopCapabilities: capabilities.filter(
                                  (item) => item !== "agentTargets" || hostingId !== undefined,
                              ),
                              ...(capabilities.includes("appState")
                                  ? { appState: controller.appStateRead() }
                                  : {}),
                          }
                        : {}),
                };
                if (
                    !Value.Check(createLiveSessionRequestSchema, request) ||
                    bytes(JSON.stringify(request)) > CREATE_BYTES
                )
                    throw new UserError(t().desktop.voice.contextDoesNotFit);
                creationAttempted = true;
                const creating = client
                    .createLiveSession(request, { signal: lifetime.signal })
                    .then((result) => {
                        if (phase === "ended") {
                            cleanupPromise = undefined;
                            void remoteCleanup();
                            throw cancelled();
                        }
                        if (
                            !Value.Check(createLiveSessionResponseSchema, result) ||
                            result.session.id !== resourceId ||
                            result.session.windowId !== options.windowId ||
                            result.session.credential.type !== request.credential.type ||
                            result.session.credential.providerId !== account.providerId ||
                            result.session.contextRevision !== revision
                        )
                            throw new UserError(t().desktop.voice.responseMismatch);
                        return result;
                    });
                const created = await wait(creating);
                await wait(media.answerApply(created.transport.sdp));
                if (lifetime.signal.aborted) throw cancelled();
                const url = new URL(client.liveSessionControlUrl(resourceId, options.windowId));
                if (url.protocol === "http:") url.protocol = "ws:";
                else if (url.protocol === "https:") url.protocol = "wss:";
                else throw new UserError(t().desktop.voice.unsupportedAddress);
                socket = options.socket(url.toString(), {
                    opened: () => {
                        if (phase !== "ended") socketOpened = true;
                    },
                    messageReceived: messageReceive,
                    failed: (message) => fail(message),
                    closed: () => fail(t().desktop.voice.controlDisconnected),
                });
                await wait(ready);
                if (lifetime.signal.aborted) throw cancelled();
                if (phase === "opening") phase = "ready";
                return {
                    close: () => close("person"),
                    microphoneMutedUpdate(muted) {
                        if (phase === "ready" || phase === "opening")
                            media?.microphoneMutedUpdate(muted);
                    },
                    outputLevelsRead: () =>
                        phase === "ready" && media ? media.outputLevelsRead() : [0, 0, 0],
                };
            } catch (error) {
                const caught = userError(error, t().desktop.voice.startFailed);
                // Every failure without a typed problem is the connection's.
                const failure = caught.code
                    ? caught
                    : new UserError(caught.message, "connection", caught.cause);
                finish(failure);
                void remoteCleanup();
                throw failure;
            }
        },
    };
}

function bytes(text: string): number {
    return new TextEncoder().encode(text).byteLength;
}
function cancelled(): UserError {
    return new UserError(t().desktop.voice.ended, "cancelled");
}
function userError(error: unknown, fallback: string): UserError {
    return error instanceof UserError
        ? error
        : new UserError(error instanceof Error ? error.message : fallback, undefined, error);
}
