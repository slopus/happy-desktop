import { mkdir } from "node:fs/promises";
import { createInterface } from "node:readline";
import type {
    DesktopServerSignInResult,
    DesktopSupervisorLink,
    DesktopSupervisorProcess,
    DesktopSupervisorSnapshot,
} from "../shared/desktopContract";
import { spawnHidden } from "./childProcess";
import type { ServerSessions } from "./serverSessions";
import {
    supervisorBinaryPath,
    supervisorPaths,
    supervisorReleaseCurrent,
    supervisorReleaseInstall,
    supervisorReleaseLatest,
    supervisorReleasePrune,
    SupervisorReleaseError,
    supervisorTarget,
} from "./supervisorRelease";

/** How long the supervisor may take to load its links and say it is ready. */
const READY_TIMEOUT_MS = 30_000;
/** A join is one HTTPS exchange; everything else is local. */
const LINK_ADD_TIMEOUT_MS = 60_000;
const REQUEST_TIMEOUT_MS = 15_000;
/** How long a supervisor told to stop may take before it is made to. */
const STOP_GRACE_MS = 5_000;
const KILL_AFTER_MS = 3_000;
/** The waits before each restart of a supervisor that ended on its own. */
const RESTART_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 30_000];
/** A supervisor that ran this long without ending starts its restarts from the first delay. */
const RESTART_HEALTHY_MS = 5 * 60_000;
const UPDATE_INTERVAL_MS = 6 * 60 * 60_000;
const TOKEN_TIMEOUT_MS = 15_000;
/** The end of the supervisor's log kept, for the line that says why it stopped. */
const LOG_KEPT = 16 * 1024;
/** A join token is an EdDSA JWT: three base64url parts, its signature 64 bytes. */
const TOKEN = /^[\w-]{16,256}\.[\w-]{16,2048}\.[\w-]{86}$/u;

export interface SupervisorHostDeps {
    /** `<app data>/supervisor`: its binaries and its state, credentials included. */
    readonly root: string;
    readonly fetch: typeof globalThis.fetch;
    /** The app's environment, which the supervisor inherits less every `HAPPY_` variable. */
    readonly env: NodeJS.ProcessEnv;
    readonly platform: NodeJS.Platform;
    readonly arch: NodeJS.Architecture;
    /** This process's user; root is refused, since a personal computer never runs as root. */
    readonly uid: number | undefined;
    /** The person's sign-ins, which mint each link's join token and forget its computer. */
    readonly sessions: Pick<ServerSessions, "credential" | "refresh">;
    /** The Happy Cloud servers this app lists, by connection ID, at their addresses. */
    readonly servers: () => ReadonlyMap<string, string>;
}

/**
 * Happy's own computer: the happy-supervisor binary in personal mode, run
 * hidden as the signed-in user for as long as the app runs. One process
 * holds one link per Happy Cloud server, each its own private computer of
 * the person there. The app keys each link by its connection ID.
 *
 * Nothing runs until the person sets this computer up once; after that it
 * starts with the app, its links kept in its own state folder. Join tokens
 * are minted here with the person's sign-in and go only to the supervisor's
 * stdin; the window sees states and computer IDs, never a token.
 */
export interface SupervisorHost {
    get(): DesktopSupervisorSnapshot;
    subscribe(listener: () => void): () => void;
    /** Starts the supervisor installed before, if any, and looks for a newer release. */
    resume(): void;
    /**
     * Makes this computer one of the person's own on a signed-in server:
     * installs and starts the supervisor if needed, mints a join token and
     * joins. A revoked or broken link is replaced. `credentialDiscovery` is
     * the person's consent to the server looking for AI sign-ins here.
     */
    linkAdd(
        connectionId: string,
        credentialDiscovery: boolean,
    ): Promise<DesktopServerSignInResult<void>>;
    /** Changes the consent, on the server and on the link. */
    linkUpdate(
        connectionId: string,
        credentialDiscovery: boolean,
    ): Promise<DesktopServerSignInResult<void>>;
    /**
     * Before signing out of a server: has it forget this computer with the
     * sign-in still held, then removes the link and its credentials here.
     */
    linkForget(connectionId: string): Promise<void>;
    /** Stops the supervisor: its stdin closes, so it ends every link's session and exits. */
    close(): Promise<void>;
}

/** The supervisor's own word for one link, as `docs/personal.md` writes it. */
interface WireLink {
    readonly link: string;
    readonly nodeId: string;
    readonly credentialDiscovery: boolean;
    readonly state: "connecting" | "connected" | "revoked" | "error";
    readonly lastError?: string;
    readonly message?: string;
}

class SupervisorRefusal extends Error {
    constructor(
        message: string,
        readonly kind: string,
    ) {
        super(message);
    }
}

interface Running {
    readonly child: ReturnType<typeof spawnHidden>;
    readonly pending: Map<
        number,
        { resolve(value: Record<string, unknown>): void; reject(error: Error): void }
    >;
    readonly ready: Promise<void>;
    readonly startedAt: number;
    readonly version: string;
    log: string;
    exited: boolean;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function wireLinkOf(value: unknown): WireLink | undefined {
    const link = recordOf(value);
    if (
        !link ||
        typeof link.link !== "string" ||
        typeof link.nodeId !== "string" ||
        typeof link.credentialDiscovery !== "boolean" ||
        (link.state !== "connecting" &&
            link.state !== "connected" &&
            link.state !== "revoked" &&
            link.state !== "error")
    )
        return undefined;
    return {
        link: link.link,
        nodeId: link.nodeId,
        credentialDiscovery: link.credentialDiscovery,
        state: link.state,
        ...(typeof link.lastError === "string" ? { lastError: link.lastError } : {}),
        ...(typeof link.message === "string" ? { message: link.message } : {}),
    };
}

/** The log's last line with words on it, cut short, for a failure the person reads. */
function lastLine(log: string): string | undefined {
    const line = log
        .split(/\r?\n/u)
        .map((entry) => entry.trim())
        .filter((entry) => entry !== "")
        .at(-1);
    return line === undefined ? undefined : line.length > 200 ? `${line.slice(0, 199)}…` : line;
}

export function supervisorHostCreate(deps: SupervisorHostDeps): SupervisorHost {
    const paths = supervisorPaths(deps.root);
    const listeners = new Set<() => void>();
    let processState: DesktopSupervisorProcess = { kind: "stopped" };
    /** The supervisor's links, by link ID, as it last said. */
    let wire = new Map<string, WireLink>();
    /** Links this app is adding right now, and what the person consented to. */
    const joining = new Map<string, boolean>();
    let snapshot: DesktopSupervisorSnapshot = { process: processState, links: [] };
    let running: Running | undefined;
    let starting: Promise<Running> | undefined;
    let closed = false;
    let restarts = 0;
    let restartTimer: ReturnType<typeof setTimeout> | undefined;
    let updateTimer: ReturnType<typeof setInterval> | undefined;
    let updating: Promise<void> | undefined;
    let nextId = 1;

    const publish = (): void => {
        const links: DesktopSupervisorLink[] = [];
        for (const [connectionId, credentialDiscovery] of joining)
            links.push({ connectionId, state: "joining", computerId: null, credentialDiscovery });
        for (const link of wire.values()) {
            if (joining.has(link.link)) continue;
            const message = link.state === "error" ? link.message : link.lastError;
            links.push({
                connectionId: link.link,
                state: link.state,
                computerId: link.nodeId,
                credentialDiscovery: link.credentialDiscovery,
                ...(message ? { message } : {}),
            });
        }
        snapshot = { process: processState, links };
        for (const listener of listeners) listener();
    };
    const processSet = (next: DesktopSupervisorProcess): void => {
        processState = next;
        publish();
    };

    const unsupported = (): string | undefined => {
        if (supervisorTarget(deps.platform, deps.arch) === undefined)
            return "Happy can't run computers on this system yet.";
        if (deps.uid === 0) return "Happy runs as root here, so it can't set this computer up.";
        return undefined;
    };

    const request = (
        target: Running,
        op: string,
        params: Record<string, unknown>,
        timeoutMs = REQUEST_TIMEOUT_MS,
    ): Promise<Record<string, unknown>> => {
        if (target.exited) return Promise.reject(new Error("Happy's computer stopped."));
        const id = nextId++;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                target.pending.delete(id);
                reject(new Error("Happy's computer didn't answer in time."));
            }, timeoutMs);
            target.pending.set(id, {
                resolve: (value) => {
                    clearTimeout(timer);
                    resolve(value);
                },
                reject: (error) => {
                    clearTimeout(timer);
                    reject(error);
                },
            });
            target.child.stdin?.write(`${JSON.stringify({ id, op, ...params })}\n`);
        });
    };

    const receive = (target: Running, line: string, ready: () => void): void => {
        let message: Record<string, unknown> | undefined;
        try {
            message = recordOf(JSON.parse(line));
        } catch {
            return;
        }
        if (!message) return;
        if (typeof message.id === "number") {
            const waiter = target.pending.get(message.id);
            if (!waiter) return;
            target.pending.delete(message.id);
            const error = recordOf(message.error);
            if (error)
                waiter.reject(
                    new SupervisorRefusal(
                        typeof error.message === "string" ? error.message : "Refused.",
                        typeof error.kind === "string" ? error.kind : "unknown",
                    ),
                );
            else waiter.resolve(recordOf(message.ok) ?? {});
            return;
        }
        switch (message.event) {
            case "ready": {
                const links = Array.isArray(message.links) ? message.links : [];
                wire = new Map(
                    links.flatMap((entry) => {
                        const link = wireLinkOf(entry);
                        return link ? [[link.link, link] as const] : [];
                    }),
                );
                ready();
                return;
            }
            case "link": {
                const link = wireLinkOf(message.link);
                if (!link) return;
                wire.set(link.link, link);
                publish();
                return;
            }
            case "linkRemoved":
                if (typeof message.link === "string" && wire.delete(message.link)) publish();
                return;
        }
    };

    const spawnVersion = (version: string): Running => {
        const env: NodeJS.ProcessEnv = {};
        for (const [name, value] of Object.entries(deps.env))
            if (!name.startsWith("HAPPY_")) env[name] = value;
        const child = spawnHidden(
            supervisorBinaryPath(paths, version, deps.platform),
            ["personal", "--state-dir", paths.state],
            { env, stdio: ["pipe", "pipe", "pipe"] },
        );
        let readyResolve!: () => void;
        let readyReject!: (error: Error) => void;
        const ready = new Promise<void>((resolve, reject) => {
            readyResolve = resolve;
            readyReject = reject;
        });
        const target: Running = {
            child,
            pending: new Map(),
            ready,
            startedAt: Date.now(),
            version,
            log: "",
            exited: false,
        };
        const readyTimer = setTimeout(
            () => readyReject(new Error("Happy's computer didn't start in time.")),
            READY_TIMEOUT_MS,
        );
        void ready.then(
            () => clearTimeout(readyTimer),
            () => clearTimeout(readyTimer),
        );
        // A write to a supervisor that just ended fails here, not in the app.
        child.stdin?.on("error", () => undefined);
        child.stderr?.on("data", (chunk: Buffer) => {
            target.log = (target.log + chunk.toString("utf8")).slice(-LOG_KEPT);
        });
        if (child.stdout)
            createInterface({ input: child.stdout, crlfDelay: Infinity }).on("line", (line) =>
                receive(target, line, readyResolve),
            );
        const ended = (reason: string): void => {
            if (target.exited) return;
            target.exited = true;
            const error = new Error(reason);
            readyReject(error);
            for (const waiter of target.pending.values()) waiter.reject(error);
            target.pending.clear();
            if (running !== target) return;
            running = undefined;
            if (closed) return;
            // Its links are kept as last said: the restart reads them again.
            restartSchedule(target, reason);
        };
        child.once("error", () => ended("Happy couldn't start its computer."));
        let started = false;
        void ready.then(
            () => {
                started = true;
            },
            () => undefined,
        );
        // One that never started says why in its log's last line; a crash later
        // leaves whatever it was logging there, which says nothing.
        child.once("exit", (code) =>
            ended(
                (started ? undefined : lastLine(target.log)) ??
                    `Happy's computer stopped${code === null ? "" : ` (exit ${String(code)})`}.`,
            ),
        );
        return target;
    };

    /** A supervisor that ended on its own starts again, after a wait that grows with each failure. */
    const restartSchedule = (previous: Running, reason: string): void => {
        if (Date.now() - previous.startedAt > RESTART_HEALTHY_MS) restarts = 0;
        const wait = RESTART_DELAYS_MS[restarts];
        processSet({ kind: "failed", message: reason });
        if (wait === undefined) return;
        restarts += 1;
        restartTimer = setTimeout(() => {
            restartTimer = undefined;
            if (!closed && !running) void ensure().catch(() => undefined);
        }, wait);
    };

    /** The running supervisor, after installing and starting it as needed. */
    const ensure = (): Promise<Running> => {
        if (running && !running.exited) return running.ready.then(() => running!);
        starting ??= (async () => {
            const refusal = unsupported();
            if (refusal) {
                processSet({ kind: "unsupported", message: refusal });
                throw new SupervisorReleaseError(refusal, "unavailable");
            }
            try {
                let version = await supervisorReleaseCurrent(paths, deps.platform);
                if (version === undefined) {
                    processSet({ kind: "installing", receivedBytes: 0, totalBytes: null });
                    version = await supervisorReleaseLatest(deps.fetch);
                    let reported = 0;
                    await supervisorReleaseInstall({
                        fetch: deps.fetch,
                        paths,
                        version,
                        platform: deps.platform,
                        arch: deps.arch,
                        onProgress(receivedBytes, totalBytes) {
                            // A redraw per tenth of a megabyte is plenty.
                            if (receivedBytes - reported < 100_000 && receivedBytes !== totalBytes)
                                return;
                            reported = receivedBytes;
                            processSet({ kind: "installing", receivedBytes, totalBytes });
                        },
                    });
                }
                if (closed) throw new Error("Happy is closing.");
                processSet({ kind: "starting" });
                await mkdir(paths.state, { recursive: true, mode: 0o700 });
                const target = spawnVersion(version);
                running = target;
                await target.ready;
                processSet({ kind: "running", version });
                updateWatch();
                return target;
            } catch (error) {
                if (processState.kind !== "unsupported")
                    processSet({
                        kind: "failed",
                        message:
                            error instanceof Error
                                ? error.message
                                : "Happy couldn't start its computer.",
                    });
                throw error;
            } finally {
                starting = undefined;
            }
        })();
        return starting;
    };

    /**
     * Fetches a newer release in the background and makes it the one that
     * starts next. The running supervisor is not interrupted, since that
     * would stop every agent's command on this computer: the new version
     * runs from the next start of the app or of the supervisor.
     */
    const updateCheck = (): Promise<void> => {
        updating ??= (async () => {
            try {
                const latest = await supervisorReleaseLatest(deps.fetch);
                const current = await supervisorReleaseCurrent(paths, deps.platform);
                if (latest !== current)
                    await supervisorReleaseInstall({
                        fetch: deps.fetch,
                        paths,
                        version: latest,
                        platform: deps.platform,
                        arch: deps.arch,
                    });
                await supervisorReleasePrune(
                    paths,
                    new Set([latest, ...(running ? [running.version] : [])]),
                );
            } catch {
                // The next check tries again; the installed version keeps running.
            } finally {
                updating = undefined;
            }
        })();
        return updating;
    };
    const updateWatch = (): void => {
        if (updateTimer || closed) return;
        void updateCheck();
        updateTimer = setInterval(() => void updateCheck(), UPDATE_INTERVAL_MS);
        updateTimer.unref?.();
    };

    /** Removes a link, and drops it here as soon as the supervisor answers, before its event. */
    const linkRemove = async (target: Running, link: string): Promise<void> => {
        await request(target, "link.remove", { link });
        if (wire.delete(link)) publish();
    };

    const tokenMint = async (
        connectionId: string,
        credentialDiscovery: boolean,
    ): Promise<{ readonly token: string; readonly joinUrl: string }> => {
        let credential = deps.sessions.credential(connectionId);
        for (let attempt = 0; attempt < 2; attempt += 1) {
            if (!credential) break;
            const origin = new URL(credential.serverUrl).origin;
            let response: Response;
            try {
                response = await deps.fetch(new URL("/v0/computers/join-tokens", origin).href, {
                    method: "POST",
                    headers: {
                        accept: "application/json",
                        authorization: `Bearer ${credential.accessToken}`,
                        "content-type": "application/json",
                    },
                    body: JSON.stringify({
                        access: "private",
                        personal: true,
                        discoverInference: credentialDiscovery,
                    }),
                    credentials: "omit",
                    redirect: "error",
                    signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
                });
            } catch {
                throw new SupervisorRefusal(
                    "This server isn't reachable right now.",
                    "unreachable",
                );
            }
            if (response.status === 401 && attempt === 0) {
                credential = await deps.sessions.refresh(connectionId, credential.accessToken);
                continue;
            }
            const answer = recordOf(await response.json().catch(() => undefined));
            if (!response.ok) {
                const error = recordOf(answer?.error);
                throw new SupervisorRefusal(
                    typeof error?.message === "string"
                        ? error.message
                        : typeof answer?.error === "string"
                          ? answer.error
                          : "This server didn't let this computer join.",
                    "refused",
                );
            }
            const token = answer?.token;
            if (typeof token !== "string" || !TOKEN.test(token))
                throw new SupervisorRefusal("This server didn't send a way to join.", "refused");
            // The join address is always the signed-in server's own.
            return { token, joinUrl: new URL("/v0/supervisors/join", origin).href };
        }
        throw new SupervisorRefusal("Sign in to this server first.", "sign_in_required");
    };

    const failure = (error: unknown): DesktopServerSignInResult<never> => ({
        ok: false,
        code: error instanceof SupervisorRefusal ? error.kind : "failed",
        message: error instanceof Error ? error.message : "Happy couldn't set this computer up.",
    });

    /** Asks the server to forget a computer, with the person's sign-in; any failure is left alone. */
    const computerForget = async (connectionId: string, computerId: string): Promise<void> => {
        const credential = deps.sessions.credential(connectionId);
        if (!credential) return;
        const origin = new URL(credential.serverUrl).origin;
        await deps
            .fetch(new URL(`/v0/computers/${encodeURIComponent(computerId)}`, origin).href, {
                method: "DELETE",
                headers: { authorization: `Bearer ${credential.accessToken}` },
                credentials: "omit",
                redirect: "error",
                signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
            })
            .then(
                (response) => response.body?.cancel(),
                () => undefined,
            );
    };

    const consentSend = async (
        connectionId: string,
        computerId: string,
        credentialDiscovery: boolean,
    ): Promise<void> => {
        const credential = deps.sessions.credential(connectionId);
        if (!credential)
            throw new SupervisorRefusal("Sign in to this server first.", "sign_in_required");
        const origin = new URL(credential.serverUrl).origin;
        let response: Response;
        try {
            response = await deps.fetch(
                new URL(
                    `/v0/computers/${encodeURIComponent(computerId)}/inference-discovery`,
                    origin,
                ).href,
                {
                    method: credentialDiscovery ? "POST" : "DELETE",
                    headers: {
                        accept: "application/json",
                        authorization: `Bearer ${credential.accessToken}`,
                        "content-type": "application/json",
                    },
                    ...(credentialDiscovery ? { body: "{}" } : {}),
                    credentials: "omit",
                    redirect: "error",
                    signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
                },
            );
        } catch {
            throw new SupervisorRefusal("This server isn't reachable right now.", "unreachable");
        }
        await response.body?.cancel().catch(() => undefined);
        // A run already going is the consent already given.
        if (!response.ok && response.status !== 409)
            throw new SupervisorRefusal("This server didn't take the change.", "refused");
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        resume() {
            void supervisorReleaseCurrent(paths, deps.platform).then(async (version) => {
                if (version === undefined || closed || unsupported()) return;
                const target = await ensure().catch(() => undefined);
                if (!target) return;
                // A server taken off this app's list while it was closed loses its link too.
                const servers = deps.servers();
                for (const link of [...wire.values()])
                    if (!servers.has(link.link))
                        await linkRemove(target, link.link).catch(() => undefined);
            });
        },
        async linkAdd(connectionId, credentialDiscovery) {
            if (joining.has(connectionId))
                return { ok: false, code: "busy", message: "Happy is already setting this up." };
            joining.set(connectionId, credentialDiscovery);
            publish();
            try {
                const target = await ensure();
                // A link that still holds its credential keeps it: the server
                // lets a person hold only a few unused personal join tokens.
                const held = wire.get(connectionId);
                if (held && (held.state === "connected" || held.state === "connecting")) {
                    await request(target, "link.update", {
                        link: connectionId,
                        credentialDiscovery,
                    });
                    await consentSend(connectionId, held.nodeId, credentialDiscovery);
                    return { ok: true, value: undefined };
                }
                if (held) await linkRemove(target, connectionId);
                const { token, joinUrl } = await tokenMint(connectionId, credentialDiscovery);
                const answer = await request(
                    target,
                    "link.add",
                    { link: connectionId, joinUrl, joinToken: token, credentialDiscovery },
                    LINK_ADD_TIMEOUT_MS,
                );
                const link = wireLinkOf(answer.link);
                if (link) wire.set(link.link, link);
                return { ok: true, value: undefined };
            } catch (error) {
                return failure(error);
            } finally {
                joining.delete(connectionId);
                publish();
            }
        },
        async linkUpdate(connectionId, credentialDiscovery) {
            const link = wire.get(connectionId);
            if (!link || !running)
                return { ok: false, code: "not_found", message: "Set this computer up first." };
            try {
                // The node stops answering first when consent ends, and answers
                // before the server is told to look when it starts.
                await request(running, "link.update", { link: connectionId, credentialDiscovery });
                await consentSend(connectionId, link.nodeId, credentialDiscovery);
                return { ok: true, value: undefined };
            } catch (error) {
                return failure(error);
            }
        },
        async linkForget(connectionId) {
            const link = wire.get(connectionId);
            if (!link) return;
            await computerForget(connectionId, link.nodeId);
            if (running) await linkRemove(running, connectionId).catch(() => undefined);
        },
        async close() {
            closed = true;
            clearTimeout(restartTimer);
            clearInterval(updateTimer);
            // A release still downloading has nothing to stop.
            const target = running;
            if (!target || target.exited) return;
            const exited = new Promise<void>((resolve) => {
                if (target.exited) resolve();
                target.child.once("exit", () => resolve());
            });
            target.child.stdin?.end();
            const stop = setTimeout(() => {
                target.child.kill("SIGTERM");
                setTimeout(() => target.child.kill("SIGKILL"), KILL_AFTER_MS).unref?.();
            }, STOP_GRACE_MS);
            await exited;
            clearTimeout(stop);
        },
    };
}
