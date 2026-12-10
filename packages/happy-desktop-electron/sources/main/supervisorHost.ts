import { mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import type {
    DesktopServerSignInResult,
    DesktopSupervisorLink,
    DesktopSupervisorProcess,
    DesktopSupervisorSnapshot,
} from "../shared/desktopContract";
import { happyCloudServerNameOf } from "../shared/happyCloud";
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
 * hidden as the signed-in user for as long as the app runs. Each Happy Cloud
 * server this computer is set up for gets its own process, with its own
 * state folder (`state/<connection ID>`) and its one link, so one server's
 * runner never holds another's credential. The binary, its checks and its
 * updates are shared.
 *
 * Nothing runs for a server until the person sets this computer up for it;
 * after that its process starts with the app, until the person signs out of
 * that server or removes it. Join tokens are minted here with the person's
 * sign-in and go only to that server's supervisor's stdin; the window sees
 * states and computer IDs, never a token.
 */
export interface SupervisorHost {
    get(): DesktopSupervisorSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Starts the process of every listed server set up before, drops the
     * state of any server no longer listed, and looks for a newer release.
     */
    resume(): void;
    /**
     * Makes this computer one of the person's own on a signed-in server:
     * installs the supervisor and starts this server's process if needed,
     * mints a join token and joins. A revoked or broken link is replaced. `discoverInference` is
     * the person's consent, minted into the token, to the server looking for
     * AI sign-ins here; the server holds it from then on.
     */
    linkAdd(
        connectionId: string,
        discoverInference: boolean,
    ): Promise<DesktopServerSignInResult<void>>;
    /**
     * Before signing out of a server: has it forget this computer with the
     * sign-in still held, then stops that server's process and deletes its
     * state, credential included.
     */
    linkForget(connectionId: string): Promise<void>;
    /** Stops every process: each one's stdin closes, so it ends its session and exits. */
    close(): Promise<void>;
}

/** The supervisor's own word for one link, as `docs/personal.md` writes it. */
interface WireLink {
    readonly link: string;
    readonly nodeId: string;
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

/** One server's supervisor process, and its one link. */
interface Worker {
    readonly connectionId: string;
    readonly stateDir: string;
    process: DesktopSupervisorProcess;
    running: Running | undefined;
    starting: Promise<Running> | undefined;
    restarts: number;
    restartTimer: ReturnType<typeof setTimeout> | undefined;
    /** The link, as the process last said; `undefined` before it said, or once removed. */
    link: WireLink | undefined;
    /** This app is joining the server right now. */
    joining: boolean;
    /** The server signed out or was removed: nothing starts this process again. */
    removed: boolean;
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
        (link.state !== "connecting" &&
            link.state !== "connected" &&
            link.state !== "revoked" &&
            link.state !== "error")
    )
        return undefined;
    return {
        link: link.link,
        nodeId: link.nodeId,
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
    /** Each set-up server's process, by connection ID. */
    const workers = new Map<string, Worker>();
    let snapshot: DesktopSupervisorSnapshot = { links: [] };
    /** The shared download of the release, while one runs, and who waits on it. */
    let installing: Promise<string> | undefined;
    let installProgress: DesktopSupervisorProcess = {
        kind: "installing",
        receivedBytes: 0,
        totalBytes: null,
    };
    const installWaiting = new Set<Worker>();
    let closed = false;
    let updateTimer: ReturnType<typeof setInterval> | undefined;
    let updating: Promise<void> | undefined;
    let nextId = 1;

    const publish = (): void => {
        const links: DesktopSupervisorLink[] = [];
        for (const worker of workers.values()) {
            const { link } = worker;
            const message = worker.joining
                ? undefined
                : link?.state === "error"
                  ? link.message
                  : link?.lastError;
            links.push({
                connectionId: worker.connectionId,
                process: worker.process,
                state: worker.joining ? "joining" : (link?.state ?? "starting"),
                computerId: worker.joining ? null : (link?.nodeId ?? null),
                ...(message ? { message } : {}),
            });
        }
        snapshot = { links };
        for (const listener of listeners) listener();
    };
    const processSet = (worker: Worker, next: DesktopSupervisorProcess): void => {
        worker.process = next;
        publish();
    };

    const unsupported = (): string | undefined => {
        if (supervisorTarget(deps.platform, deps.arch) === undefined)
            return "Happy can't run computers on this system yet.";
        if (deps.uid === 0) return "Happy runs as root here, so it can't set this computer up.";
        return undefined;
    };

    /** A server's own state folder; only a Happy Cloud connection ID names one. */
    const stateDirOf = (connectionId: string): string | undefined =>
        happyCloudServerNameOf(connectionId) === undefined
            ? undefined
            : join(paths.state, connectionId);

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

    const receive = (worker: Worker, target: Running, line: string, ready: () => void): void => {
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
        if (worker.running !== target) return;
        switch (message.event) {
            case "ready": {
                const links = (Array.isArray(message.links) ? message.links : []).flatMap(
                    (entry) => {
                        const link = wireLinkOf(entry);
                        return link ? [link] : [];
                    },
                );
                worker.link = links.find((link) => link.link === worker.connectionId) ?? links[0];
                ready();
                return;
            }
            case "link": {
                const link = wireLinkOf(message.link);
                if (!link) return;
                worker.link = link;
                publish();
                return;
            }
            case "linkRemoved":
                if (message.link === worker.link?.link) {
                    worker.link = undefined;
                    publish();
                }
                return;
        }
    };

    const spawnVersion = (worker: Worker, version: string): Running => {
        const env: NodeJS.ProcessEnv = {};
        for (const [name, value] of Object.entries(deps.env))
            if (!name.startsWith("HAPPY_")) env[name] = value;
        const child = spawnHidden(
            supervisorBinaryPath(paths, version, deps.platform),
            ["personal", "--state-dir", worker.stateDir],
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
                receive(worker, target, line, readyResolve),
            );
        const ended = (reason: string): void => {
            if (target.exited) return;
            target.exited = true;
            const error = new Error(reason);
            readyReject(error);
            for (const waiter of target.pending.values()) waiter.reject(error);
            target.pending.clear();
            if (worker.running !== target) return;
            worker.running = undefined;
            if (closed || worker.removed) return;
            // Its link is kept as last said: the restart reads it again.
            restartSchedule(worker, target, reason);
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

    /** A process that ended on its own starts again, after a wait that grows with each failure. */
    const restartSchedule = (worker: Worker, previous: Running, reason: string): void => {
        if (Date.now() - previous.startedAt > RESTART_HEALTHY_MS) worker.restarts = 0;
        const wait = RESTART_DELAYS_MS[worker.restarts];
        processSet(worker, { kind: "failed", message: reason });
        if (wait === undefined) return;
        worker.restarts += 1;
        worker.restartTimer = setTimeout(() => {
            worker.restartTimer = undefined;
            if (!closed && !worker.removed && !worker.running)
                void ensure(worker).catch(() => undefined);
        }, wait);
    };

    /** The installed version, downloading and checking the latest release first if none is. */
    const versionReady = async (worker: Worker): Promise<string> => {
        const current = await supervisorReleaseCurrent(paths, deps.platform);
        if (current !== undefined) return current;
        installWaiting.add(worker);
        processSet(worker, installProgress);
        installing ??= (async () => {
            try {
                const version = await supervisorReleaseLatest(deps.fetch);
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
                        installProgress = { kind: "installing", receivedBytes, totalBytes };
                        for (const waiting of installWaiting) waiting.process = installProgress;
                        publish();
                    },
                });
                return version;
            } finally {
                installing = undefined;
                installProgress = { kind: "installing", receivedBytes: 0, totalBytes: null };
            }
        })();
        try {
            return await installing;
        } finally {
            installWaiting.delete(worker);
        }
    };

    /** A server's running process, after installing and starting it as needed. */
    const ensure = (worker: Worker): Promise<Running> => {
        const live = worker.running;
        if (live && !live.exited) return live.ready.then(() => live);
        worker.starting ??= (async () => {
            const refusal = unsupported();
            if (refusal) {
                processSet(worker, { kind: "unsupported", message: refusal });
                throw new SupervisorReleaseError(refusal, "unavailable");
            }
            try {
                const version = await versionReady(worker);
                if (closed || worker.removed) throw new Error("Happy is closing.");
                processSet(worker, { kind: "starting" });
                await mkdir(worker.stateDir, { recursive: true, mode: 0o700 });
                if (closed || worker.removed) throw new Error("Happy is closing.");
                const target = spawnVersion(worker, version);
                worker.running = target;
                await target.ready;
                processSet(worker, { kind: "running", version });
                updateWatch();
                return target;
            } catch (error) {
                if (worker.process.kind !== "unsupported")
                    processSet(worker, {
                        kind: "failed",
                        message:
                            error instanceof Error
                                ? error.message
                                : "Happy couldn't start its computer.",
                    });
                throw error;
            } finally {
                worker.starting = undefined;
            }
        })();
        return worker.starting;
    };

    /**
     * Fetches a newer release in the background and makes it the one that
     * starts next. Running processes are not interrupted, since that would
     * stop every agent's command on this computer: the new version runs from
     * the next start of the app or of each process.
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
                const kept = new Set([latest]);
                for (const worker of workers.values())
                    if (worker.running) kept.add(worker.running.version);
                await supervisorReleasePrune(paths, kept);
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

    const workerCreate = (connectionId: string, stateDir: string): Worker => {
        const worker: Worker = {
            connectionId,
            stateDir,
            process: { kind: "stopped" },
            running: undefined,
            starting: undefined,
            restarts: 0,
            restartTimer: undefined,
            link: undefined,
            joining: false,
            removed: false,
        };
        workers.set(connectionId, worker);
        return worker;
    };

    /** Ends one process: its stdin closes, then it is told, then made, to stop. */
    const workerStop = async (worker: Worker): Promise<void> => {
        clearTimeout(worker.restartTimer);
        worker.restartTimer = undefined;
        const target = worker.running;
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
    };

    /** Stops a server's process for good and deletes its state, credential included. */
    const workerDrop = async (worker: Worker): Promise<void> => {
        worker.removed = true;
        if (workers.get(worker.connectionId) === worker) workers.delete(worker.connectionId);
        publish();
        await workerStop(worker);
        await rm(worker.stateDir, { recursive: true, force: true }).catch(() => undefined);
    };

    /** Removes the link, and drops it here as soon as the process answers, before its event. */
    const linkRemove = async (worker: Worker, target: Running): Promise<void> => {
        const link = worker.link;
        if (!link) return;
        await request(target, "link.remove", { link: link.link });
        if (worker.link === link) {
            worker.link = undefined;
            publish();
        }
    };

    const tokenMint = async (
        connectionId: string,
        discoverInference: boolean,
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
                        discoverInference,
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

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        resume() {
            void (async () => {
                const version = await supervisorReleaseCurrent(paths, deps.platform);
                if (version === undefined || closed || unsupported()) return;
                const entries = await readdir(paths.state, { withFileTypes: true }).catch(() => []);
                const servers = deps.servers();
                for (const entry of entries) {
                    if (closed) return;
                    const stateDir = stateDirOf(entry.name);
                    // A server taken off this app's list while it was closed loses its state too.
                    if (!entry.isDirectory() || !stateDir || !servers.has(entry.name)) {
                        await rm(join(paths.state, entry.name), {
                            recursive: true,
                            force: true,
                        }).catch(() => undefined);
                        continue;
                    }
                    if (workers.has(entry.name)) continue;
                    const worker = workerCreate(entry.name, stateDir);
                    publish();
                    // A process that holds no link has nothing to run for.
                    void ensure(worker).then(
                        () => {
                            if (!worker.link && !worker.joining) void workerDrop(worker);
                        },
                        () => undefined,
                    );
                }
            })();
        },
        async linkAdd(connectionId, discoverInference) {
            const stateDir = stateDirOf(connectionId);
            if (!stateDir)
                return { ok: false, code: "not_found", message: "Happy doesn't know this server." };
            const worker = workers.get(connectionId) ?? workerCreate(connectionId, stateDir);
            if (worker.joining)
                return { ok: false, code: "busy", message: "Happy is already setting this up." };
            worker.joining = true;
            publish();
            try {
                const target = await ensure(worker);
                // A link that still holds its credential keeps it: the server
                // lets a person hold only a few unused personal join tokens.
                const held = worker.link;
                if (held && (held.state === "connected" || held.state === "connecting"))
                    return { ok: true, value: undefined };
                await linkRemove(worker, target);
                const { token, joinUrl } = await tokenMint(connectionId, discoverInference);
                const answer = await request(
                    target,
                    "link.add",
                    { link: connectionId, joinUrl, joinToken: token },
                    LINK_ADD_TIMEOUT_MS,
                );
                worker.link = wireLinkOf(answer.link) ?? worker.link;
                return { ok: true, value: undefined };
            } catch (error) {
                return failure(error);
            } finally {
                worker.joining = false;
                // A process left without a link has nothing to run for.
                if (!worker.link && !worker.removed) void workerDrop(worker);
                else publish();
            }
        },
        async linkForget(connectionId) {
            const stateDir = stateDirOf(connectionId);
            if (!stateDir) return;
            const worker = workers.get(connectionId);
            if (worker?.link) await computerForget(connectionId, worker.link.nodeId);
            if (worker) await workerDrop(worker);
            else await rm(stateDir, { recursive: true, force: true }).catch(() => undefined);
        },
        async close() {
            closed = true;
            clearInterval(updateTimer);
            // A release still downloading has nothing to stop.
            await Promise.all([...workers.values()].map(workerStop));
        },
    };
}
