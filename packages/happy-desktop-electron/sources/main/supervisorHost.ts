import { mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import type {
    DesktopServerSignInResult,
    DesktopSupervisorLink,
    DesktopSupervisorProcess,
    DesktopSupervisorSnapshot,
} from "../shared/desktopContract";
import { happyCloudServerNameOf, happyCloudServerUrl } from "../shared/happyCloud";
import { rotatingLogAppend } from "./rotatingLog";
import { spawnHidden } from "./childProcess";
import type { ServerSessions } from "./serverSessions";
import type { supervisorAccessCreate, SupervisorOwner, SupervisorTask } from "./supervisorAccess";

/** How long the supervisor may take to load its links and say it is ready. */
const READY_TIMEOUT_MS = 30_000;
/** A join is one HTTPS exchange; everything else is local. */
const LINK_ADD_TIMEOUT_MS = 60_000;
const REQUEST_TIMEOUT_MS = 15_000;
/** How long a supervisor told to stop may take before it is made to. */
const STOP_GRACE_MS = 5_000;
const KILL_AFTER_MS = 3_000;
/** The waits before each restart of a supervisor that ended on its own; the last one repeats. */
const RESTART_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 30_000];
/** The waits before each new try to connect a server's computer; the last one repeats. */
const CONNECT_DELAYS_MS = [5_000, 15_000, 60_000, 5 * 60_000];
/** A supervisor that ran this long without ending starts its restarts from the first delay. */
const RESTART_HEALTHY_MS = 5 * 60_000;
/** How long one call to the server may take. */
const SERVER_TIMEOUT_MS = 15_000;
/** The end of the supervisor's log kept, for the line that says why it stopped. */
const LOG_KEPT = 16 * 1024;
/** A connect token: printable, without spaces, and of a sane length. */
const TOKEN = /^[\x21-\x7e]{16,8192}$/u;

export interface SupervisorHostDeps {
    readonly logsEnabled: () => boolean;
    /** `<app data>/supervisor`: state only. */
    readonly root: string;
    readonly fetch: typeof globalThis.fetch;
    /** The app's environment, which the supervisor inherits less every `HAPPY_` variable. */
    readonly env: NodeJS.ProcessEnv;
    readonly platform: NodeJS.Platform;
    /** The application bundle. Never resolved through the user data directory or PATH. */
    readonly resources: string;
    readonly access: ReturnType<typeof supervisorAccessCreate>;
    /** This process's user; root is refused, since a personal computer never runs as root. */
    readonly uid: number | undefined;
    /** The person's sign-ins, which get each connect token and forget the computer. */
    readonly sessions: Pick<ServerSessions, "credential" | "refresh">;
    /** The Happy Cloud servers this app lists, by connection ID, at their addresses. */
    readonly servers: () => ReadonlyMap<string, string>;
    /** Whether that list could not be read, so a server missing from it may still be the person's. */
    readonly serversUnreadable: () => boolean;
    /** What a server calls this computer when it first connects. */
    readonly computerName: string;
    /** The account on this computer the app runs as, and so every supervisor it starts. */
    readonly user: string;
}

/**
 * Happy's own computer: the happy-supervisor binary in personal mode, run
 * hidden as the signed-in user for as long as the app runs. Each Happy Cloud
 * server this computer is set up for gets its own process, with its own
 * state folder (`state/<connection ID>`) and its one link, so one server's
 * runner never holds another's credential. All processes use the binary bundled
 * with this exact Desktop build.
 *
 * Every listed server the person is signed in to always has its process,
 * started and connected without a press, until they sign out of that server
 * or remove it. Never remove or disable this: it grants nothing. A process
 * starts locked, and running is only what lets a server ask for access, which
 * the person gives in the native sheet.
 *
 * No token is ever stored. Before each connect the supervisor asks for one
 * (`tokenNeeded`); the shell gets a short-lived, single-use connect token
 * from the server with the person's sign-in and hands it over stdin at once.
 * It is never kept here, written to disk, put in an environment, argument
 * or log, or shown to the window, which sees states and computer IDs.
 */
export interface SupervisorHost {
    get(): DesktopSupervisorSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Starts the process of every listed server set up before, drops the
     * state of any server no longer listed, and starts every other server's.
     */
    resume(): void;
    /**
     * Starts and connects a process for each listed, signed-in server without
     * one. Called whenever the sign-ins or the list change; grants nothing.
     */
    synchronize(): void;
    /**
     * Makes this computer one of the person's own on a signed-in server:
     * starts this server's bundled supervisor if needed,
     * and connects it with a connect token from the server. A removed, revoked or broken link is replaced by a new computer.
     */
    linkAdd(connectionId: string): Promise<DesktopServerSignInResult<void>>;
    /**
     * Stop local work and forget this computer on the server while signed in.
     */
    linkForget(connectionId: string): Promise<void>;
    /** Native application menu only. Never exported through the preload. */
    review(connectionId: string): Promise<void>;
    /** Stops every process: each one's stdin closes, so it ends its session and exits. */
    close(): Promise<void>;
}

/** The supervisor's own word for one link, as `docs/personal.md` writes it. */
interface WireLink {
    readonly link: string;
    readonly nodeId: string;
    readonly endpoint: string;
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
    /** This app is connecting the server's computer right now. */
    joining: Promise<DesktopServerSignInResult<void>> | undefined;
    /** How many tries to connect failed in a row, and the next one's wait. */
    connectFailures: number;
    connectTimer: ReturnType<typeof setTimeout> | undefined;
    /**
     * Why this computer isn't connected: the person removed it on the server
     * (`revoked`), the sign-in ended, or connecting it failed.
     */
    trouble: { readonly revoked: boolean; readonly message: string } | undefined;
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
    version: string;
    tokenFetch?: Promise<void>;
    owner?: SupervisorOwner;
    prompt?: AbortController;
    readonly lifetime: AbortController;
    /** This process's own installation, from its `ready` event. */
    installationId: string | undefined;
    log: string;
    exited: boolean;
}

/** An `accessNeeded` event's `task`, from a supervisor that approves tasks. */
function taskOf(value: unknown): SupervisorTask | undefined {
    const task = recordOf(value);
    if (
        !task ||
        typeof task.id !== "string" ||
        typeof task.name !== "string" ||
        !task.id ||
        task.id.length > 256
    )
        return undefined;
    // A name is the server's own label: shown as text, kept short.
    const name = task.name.trim() || "Untitled task";
    return { id: task.id, name: name.length > 120 ? `${name.slice(0, 119)}…` : name };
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
        typeof link.endpoint !== "string" ||
        (link.state !== "connecting" &&
            link.state !== "connected" &&
            link.state !== "revoked" &&
            link.state !== "error")
    )
        return undefined;
    return {
        link: link.link,
        nodeId: link.nodeId,
        endpoint: link.endpoint,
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
    const stateRoot = join(deps.root, "state");
    const executable = join(
        deps.resources,
        "supervisor",
        deps.platform === "win32" ? "happy-supervisor.exe" : "happy-supervisor",
    );
    const listeners = new Set<() => void>();
    /** Each set-up server's process, by connection ID. */
    const workers = new Map<string, Worker>();
    /** State folders of dropped processes, until they are gone: a new process waits for that. */
    const dropping = new Map<string, Promise<void>>();
    let snapshot: DesktopSupervisorSnapshot = { user: deps.user, links: [] };
    let closed = false;
    let nextId = 1;

    const publish = (): void => {
        const links: DesktopSupervisorLink[] = [];
        for (const worker of workers.values()) {
            const { link, trouble } = worker;
            const message = worker.joining
                ? undefined
                : (trouble?.message ?? (link?.state === "error" ? link.message : link?.lastError));
            const state = link?.state ?? (trouble ? "error" : "starting");
            links.push({
                connectionId: worker.connectionId,
                process: worker.process,
                state: worker.joining ? "joining" : trouble?.revoked && link ? "revoked" : state,
                computerId: worker.joining ? null : (link?.nodeId ?? null),
                ...(message ? { message } : {}),
            });
        }
        snapshot = { user: deps.user, links };
        for (const listener of listeners) listener();
    };
    const processSet = (worker: Worker, next: DesktopSupervisorProcess): void => {
        worker.process = next;
        publish();
    };

    const unsupported = (): string | undefined => {
        if (deps.uid === 0) return "Happy runs as root here, so it can't set this computer up.";
        return undefined;
    };

    /** A server's own state folder; only a Happy Cloud connection ID names one. */
    const stateDirOf = (connectionId: string): string | undefined =>
        happyCloudServerNameOf(connectionId) === undefined
            ? undefined
            : join(stateRoot, connectionId);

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

    const accessNeeded = async (
        worker: Worker,
        target: Running,
        message: Record<string, unknown>,
    ): Promise<void> => {
        const owner = target.owner;
        const { requestId, privateTask, expiresAt, link } = message;
        const task = message.task === undefined ? undefined : taskOf(message.task);
        if (
            !owner ||
            link !== worker.connectionId ||
            worker.removed ||
            closed ||
            target.lifetime.signal.aborted ||
            typeof requestId !== "string" ||
            !requestId ||
            typeof privateTask !== "boolean" ||
            (message.task !== undefined && !task) ||
            typeof expiresAt !== "number" ||
            !Number.isSafeInteger(expiresAt) ||
            expiresAt <= Date.now()
        )
            return;
        target.prompt?.abort();
        const prompt = new AbortController();
        target.prompt = prompt;
        const deadline = Math.min(expiresAt, Date.now() + 10 * 60_000);
        const timer = setTimeout(() => prompt.abort(), deadline - Date.now());
        const signal = AbortSignal.any([target.lifetime.signal, prompt.signal]);
        const current = () =>
            !signal.aborted &&
            !closed &&
            !worker.removed &&
            worker.running === target &&
            owner === target.owner &&
            owner.nodeId === worker.link?.nodeId &&
            Date.now() < deadline &&
            deps.sessions.credential(worker.connectionId) !== undefined;
        try {
            const decision = await deps.access
                .decide(owner, privateTask, task, deadline, signal)
                .catch(() => ({ kind: "later" }) as const);
            if (!current()) return;
            // A refusal stands even if the process disappears before it acknowledges it.
            if (decision.kind === "deny") deps.access.remember(owner, decision);
            await request(target, "link.access", { link, requestId, decision });
            if (decision.kind === "allow" && current()) deps.access.remember(owner, decision);
        } catch {
            // A late answer or a process that went away never grants the next request.
        } finally {
            clearTimeout(timer);
            if (target.prompt === prompt) target.prompt = undefined;
        }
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
                if (
                    target.installationId ||
                    message.accessProtocol !== 1 ||
                    typeof message.version !== "string" ||
                    typeof message.installationId !== "string" ||
                    !message.installationId
                ) {
                    target.child.stdin?.end();
                    return;
                }
                target.version = message.version;
                const links = (Array.isArray(message.links) ? message.links : []).flatMap(
                    (entry) => {
                        const link = wireLinkOf(entry);
                        return link ? [link] : [];
                    },
                );
                worker.link = links.find((link) => link.link === worker.connectionId);
                target.installationId = message.installationId;
                ready();
                return;
            }
            case "link": {
                const link = wireLinkOf(message.link);
                if (!link || link.link !== worker.connectionId) return;
                worker.link = link;
                if (link.state === "connected") worker.trouble = undefined;
                if (link.state === "revoked" || link.state === "error") target.prompt?.abort();
                publish();
                return;
            }
            case "accessNeeded":
                void accessNeeded(worker, target, message);
                return;
            case "tokenNeeded":
                if (message.link === worker.link?.link) tokenSupply(worker, target);
                return;
            case "linkRemoved":
                if (message.link === worker.link?.link) {
                    target.prompt?.abort();
                    target.owner = undefined;
                    worker.link = undefined;
                    publish();
                }
                return;
        }
    };

    const spawnSupervisor = (worker: Worker): Running => {
        const env: NodeJS.ProcessEnv = {};
        for (const [name, value] of Object.entries(deps.env))
            if (!name.startsWith("HAPPY_")) env[name] = value;
        const child = spawnHidden(executable, ["personal", "--state-dir", worker.stateDir], {
            env,
            stdio: ["pipe", "pipe", "pipe"],
        });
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
            version: "",
            lifetime: new AbortController(),
            installationId: undefined,
            log: "",
            exited: false,
        };
        const readyTimer = setTimeout(() => {
            readyReject(new Error("Happy's computer didn't start in time."));
            target.child.stdin?.end();
        }, READY_TIMEOUT_MS);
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
            const stopping = target.lifetime.signal.aborted;
            target.lifetime.abort();
            const error = new Error(reason);
            readyReject(error);
            for (const waiter of target.pending.values()) waiter.reject(error);
            target.pending.clear();
            if (worker.running !== target) return;
            worker.running = undefined;
            if (closed || worker.removed || stopping) return;
            if (deps.logsEnabled())
                rotatingLogAppend(join(deps.root, "supervisor.log"), {
                    event: started ? "unexpected-exit" : "start-failed",
                    code: child.exitCode,
                });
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
        const wait = RESTART_DELAYS_MS[Math.min(worker.restarts, RESTART_DELAYS_MS.length - 1)];
        processSet(worker, { kind: "failed", message: reason });
        worker.restarts += 1;
        worker.restartTimer = setTimeout(() => {
            worker.restartTimer = undefined;
            if (!closed && !worker.removed && !worker.running)
                void ensure(worker).catch(() => undefined);
        }, wait);
    };

    /** A server's running process, started as needed. */
    const ensure = (worker: Worker): Promise<Running> => {
        const live = worker.running;
        if (live?.lifetime.signal.aborted) throw new Error("This computer is stopping.");
        if (live && !live.exited) return live.ready.then(() => live);
        worker.starting ??= (async () => {
            const refusal = unsupported();
            if (refusal) {
                processSet(worker, { kind: "unsupported", message: refusal });
                throw new SupervisorRefusal(refusal, "unavailable");
            }
            try {
                if (closed || worker.removed) throw new Error("Happy is closing.");
                processSet(worker, { kind: "starting" });
                await dropping.get(worker.connectionId);
                await mkdir(worker.stateDir, { recursive: true, mode: 0o700 });
                if (closed || worker.removed) throw new Error("Happy is closing.");
                const target = spawnSupervisor(worker);
                worker.running = target;
                await target.ready;
                processSet(worker, { kind: "running", version: target.version });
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
            joining: undefined,
            connectFailures: 0,
            connectTimer: undefined,
            trouble: undefined,
            removed: false,
        };
        workers.set(connectionId, worker);
        return worker;
    };

    /** Ends one process: its stdin closes, then it is told, then made, to stop. */
    const workerStop = async (worker: Worker): Promise<void> => {
        clearTimeout(worker.restartTimer);
        worker.restartTimer = undefined;
        clearTimeout(worker.connectTimer);
        worker.connectTimer = undefined;
        const target = worker.running;
        if (!target || target.exited) return;
        target.lifetime.abort();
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

    /** Stops a server's process for good and deletes its state. */
    const workerDrop = async (worker: Worker): Promise<void> => {
        worker.removed = true;
        if (workers.get(worker.connectionId) === worker) workers.delete(worker.connectionId);
        publish();
        const dropped = (async () => {
            // Stopped at once. One still starting holds the folder until it sees it was removed.
            await workerStop(worker);
            await worker.starting?.catch(() => undefined);
            await rm(worker.stateDir, { recursive: true, force: true }).catch(() => undefined);
        })();
        dropping.set(worker.connectionId, dropped);
        await dropped;
        if (dropping.get(worker.connectionId) === dropped) dropping.delete(worker.connectionId);
    };

    /** Removes the link, and drops it here as soon as the process answers, before its event. */
    const linkRemove = async (worker: Worker, target: Running): Promise<void> => {
        const link = worker.link;
        if (!link) return;
        await request(target, "link.remove", { link: link.link });
        if (worker.link === link) {
            target.prompt?.abort();
            target.owner = undefined;
            worker.link = undefined;
            publish();
        }
    };

    /**
     * A connect token for this computer from the server, with the person's
     * sign-in, refreshed once if it was refused. The first call for this
     * installation makes the person's computer there; `reconnect` makes a
     * new one after the person removed it.
     */
    const connectTokenGet = async (
        connectionId: string,
        installationId: string,
        reconnect: boolean,
    ): Promise<{
        readonly nodeId: string;
        readonly endpoint: string;
        readonly token: string;
        readonly owner: SupervisorOwner;
    }> => {
        let credential = deps.sessions.credential(connectionId);
        for (let attempt = 0; attempt < 2; attempt += 1) {
            if (!credential) break;
            const origin = new URL(credential.serverUrl);
            const serverName = happyCloudServerNameOf(connectionId);
            if (!serverName || origin.origin !== new URL(happyCloudServerUrl(serverName)).origin)
                throw new SupervisorRefusal("This computer's server address changed.", "refused");
            let response: Response;
            try {
                response = await deps.fetch(
                    new URL("/v0/computers/personal/connect-tokens", origin.origin).href,
                    {
                        method: "POST",
                        headers: {
                            accept: "application/json",
                            authorization: `Bearer ${credential.accessToken}`,
                            "content-type": "application/json",
                        },
                        body: JSON.stringify({
                            installationId,
                            name: deps.computerName.slice(0, 64) || "Personal computer",
                            ...(reconnect ? { reconnect: true } : {}),
                        }),
                        credentials: "omit",
                        redirect: "error",
                        signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
                    },
                );
            } catch {
                throw new SupervisorRefusal(
                    "This server isn't reachable right now.",
                    "unreachable",
                );
            }
            if (response.status === 401 && attempt === 0) {
                void response.body?.cancel().catch(() => undefined);
                credential = await deps.sessions.refresh(connectionId, credential.accessToken);
                continue;
            }
            const answer = recordOf(await response.json().catch(() => undefined));
            const error = recordOf(answer?.error);
            const code = typeof error?.code === "string" ? error.code : answer?.code;
            if (response.status === 410 || code === "computer_removed")
                throw new SupervisorRefusal(
                    "This computer was removed from the server.",
                    "computer_removed",
                );
            if (response.status === 401)
                throw new SupervisorRefusal(
                    "Sign in to this server again to connect this computer.",
                    "sign_in_required",
                );
            if (!response.ok)
                throw new SupervisorRefusal(
                    response.status === 409
                        ? "You have as many personal computers on this server as it allows. Remove one in Settings › Compute."
                        : typeof error?.message === "string"
                          ? error.message
                          : "This server didn't let this computer connect.",
                    response.status === 409 ? "limit" : "refused",
                );
            const { nodeId, endpoint, token, memberId, teamServer } = answer ?? {};
            // The token only ever goes to this server's own address.
            const address = typeof endpoint === "string" ? URL.parse(endpoint) : null;
            if (
                typeof memberId !== "string" ||
                !memberId ||
                typeof teamServer !== "boolean" ||
                typeof nodeId !== "string" ||
                nodeId === "" ||
                typeof token !== "string" ||
                !TOKEN.test(token) ||
                !address ||
                address.protocol !== "wss:" ||
                address.href !== `wss://${origin.host}/v0/supervisors/connect`
            )
                throw new SupervisorRefusal("This server didn't send a way to connect.", "refused");
            return {
                nodeId,
                endpoint: address.href,
                token,
                owner: { origin: origin.origin, memberId, nodeId, teamServer, connectionId },
            };
        }
        throw new SupervisorRefusal(
            "Sign in to this server again to connect this computer.",
            "sign_in_required",
        );
    };

    /**
     * Answers the supervisor's `tokenNeeded` with a fresh connect token. A
     * failure is shown on the link; the supervisor asks again on its own.
     */
    const tokenSupply = (worker: Worker, target: Running): void => {
        if (target.tokenFetch || worker.removed || closed || worker.trouble?.revoked) return;
        const installationId = target.installationId;
        const link = worker.link;
        if (!installationId || !link) return;
        target.tokenFetch = (async () => {
            try {
                const { token, owner, endpoint } = await connectTokenGet(
                    worker.connectionId,
                    installationId,
                    false,
                );
                if (
                    worker.removed ||
                    worker.running !== target ||
                    worker.link?.nodeId !== link.nodeId ||
                    target.lifetime.signal.aborted
                )
                    return;
                if (
                    link.nodeId !== owner.nodeId ||
                    link.endpoint !== endpoint ||
                    link.link !== owner.connectionId ||
                    (target.owner && target.owner.memberId !== owner.memberId)
                ) {
                    throw new SupervisorRefusal(
                        "This computer's registration changed. Connect it again.",
                        "computer_removed",
                    );
                }
                target.owner ??= owner;
                await request(target, "link.token", { link: link.link, token });
                if (worker.trouble) {
                    worker.trouble = undefined;
                    publish();
                }
            } catch (error) {
                if (worker.removed || worker.running !== target || target.lifetime.signal.aborted)
                    return;
                const kind = error instanceof SupervisorRefusal ? error.kind : "";
                if (kind === "computer_removed" || kind === "sign_in_required") {
                    worker.trouble = {
                        revoked: kind === "computer_removed",
                        message: (error as Error).message,
                    };
                    publish();
                }
            } finally {
                target.tokenFetch = undefined;
            }
        })();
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
                signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
            })
            .then(
                (response) => response.body?.cancel(),
                () => undefined,
            );
    };

    /** One try to connect a server's computer; `asked` is the person's own press. */
    const connectRun = async (
        worker: Worker,
        asked: boolean,
    ): Promise<DesktopServerSignInResult<void>> => {
        const { connectionId } = worker;
        try {
            const target = await ensure(worker);
            const held = worker.link;
            // A live link is already this server's computer. One the server ended
            // is replaced only when the person asks.
            if (
                held &&
                (!asked ||
                    (!worker.trouble &&
                        (held.state === "connected" || held.state === "connecting")))
            )
                return { ok: true, value: undefined };
            const installationId = target.installationId;
            if (!installationId)
                throw new SupervisorRefusal("Happy's computer didn't say who it is.", "failed");
            // Setting up again after the person removed it, or after the
            // server revoked it, asks for a new computer.
            const reconnect =
                worker.trouble?.revoked === true ||
                held?.state === "revoked" ||
                held?.state === "error";
            const { nodeId, endpoint, token, owner } = await connectTokenGet(
                connectionId,
                installationId,
                reconnect,
            );
            await linkRemove(worker, target);
            if (
                closed ||
                worker.removed ||
                worker.running !== target ||
                target.lifetime.signal.aborted
            )
                throw new Error("Happy is closing.");
            target.owner = owner;
            worker.trouble = undefined;
            const answer = await request(
                target,
                "link.add",
                { link: connectionId, endpoint, nodeId, token, name: deps.computerName },
                LINK_ADD_TIMEOUT_MS,
            );
            worker.link = wireLinkOf(answer.link) ?? worker.link;
            return { ok: true, value: undefined };
        } catch (error) {
            const revoked = error instanceof SupervisorRefusal && error.kind === "computer_removed";
            // After a removal, the person's next press asks the server for a new computer.
            if (revoked || !worker.link)
                worker.trouble = {
                    revoked: revoked || worker.trouble?.revoked === true,
                    message: error instanceof Error ? error.message : "Happy couldn't connect.",
                };
            return failure(error);
        }
    };

    /**
     * Connects a server's computer, one try at a time. The process stays
     * whatever comes of it, and one left without a link is tried again.
     */
    const connect = (worker: Worker, asked: boolean): Promise<DesktopServerSignInResult<void>> => {
        if (worker.joining) return worker.joining;
        clearTimeout(worker.connectTimer);
        worker.connectTimer = undefined;
        const joining = connectRun(worker, asked).then((result) => {
            worker.joining = undefined;
            if (worker.link) worker.connectFailures = 0;
            else connectSchedule(worker);
            publish();
            return result;
        });
        worker.joining = joining;
        publish();
        return joining;
    };

    /** Whether a server's computer is to be connected without a press. */
    const connectWanted = (worker: Worker): boolean =>
        !closed &&
        !worker.removed &&
        !worker.link &&
        !worker.joining &&
        // Removed on the server by the person: it stays so until they connect it again.
        !worker.trouble?.revoked &&
        unsupported() === undefined &&
        deps.servers().has(worker.connectionId) &&
        deps.sessions.credential(worker.connectionId) !== undefined;

    const connectSchedule = (worker: Worker): void => {
        if (worker.connectTimer || !connectWanted(worker)) return;
        const wait =
            CONNECT_DELAYS_MS[Math.min(worker.connectFailures, CONNECT_DELAYS_MS.length - 1)];
        worker.connectFailures += 1;
        worker.connectTimer = setTimeout(() => {
            worker.connectTimer = undefined;
            if (connectWanted(worker)) void connect(worker, false);
        }, wait);
    };

    // Never remove or disable this: see AGENTS.md, "Supervisor on every cloud server".
    const synchronize = (): void => {
        if (closed) return;
        for (const connectionId of deps.servers().keys()) {
            const stateDir = stateDirOf(connectionId);
            if (!stateDir || !deps.sessions.credential(connectionId)) continue;
            const worker = workers.get(connectionId) ?? workerCreate(connectionId, stateDir);
            if (unsupported()) void ensure(worker).catch(() => undefined);
            // One that failed waits its turn.
            else if (!worker.connectTimer && connectWanted(worker)) void connect(worker, false);
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        synchronize,
        resume() {
            void (async () => {
                if (closed || unsupported()) return synchronize();
                const entries = await readdir(stateRoot, { withFileTypes: true }).catch(() => []);
                for (const entry of entries) {
                    if (closed) return;
                    if (workers.has(entry.name)) continue;
                    const servers = deps.servers();
                    const stateDir = stateDirOf(entry.name);
                    if (stateDir && !servers.has(entry.name) && deps.serversUnreadable()) continue;
                    // A server taken off this app's list while it was closed loses its state too.
                    if (!entry.isDirectory() || !stateDir || !servers.has(entry.name)) {
                        await rm(join(stateRoot, entry.name), {
                            recursive: true,
                            force: true,
                        }).catch(() => undefined);
                        continue;
                    }
                    const worker = workerCreate(entry.name, stateDir);
                    publish();
                    void ensure(worker).then(synchronize, () => undefined);
                }
                synchronize();
            })();
        },
        async linkAdd(connectionId) {
            const stateDir = stateDirOf(connectionId);
            if (!stateDir)
                return { ok: false, code: "not_found", message: "Happy doesn't know this server." };
            return connect(workers.get(connectionId) ?? workerCreate(connectionId, stateDir), true);
        },
        async linkForget(connectionId) {
            const stateDir = stateDirOf(connectionId);
            if (!stateDir) return;
            const worker = workers.get(connectionId);
            // Close the local authority immediately, even if the remote removal is slow.
            const nodeId = worker?.link?.nodeId;
            await Promise.all([
                worker
                    ? workerDrop(worker)
                    : rm(stateDir, { recursive: true, force: true }).catch(() => undefined),
                nodeId ? computerForget(connectionId, nodeId) : undefined,
            ]);
        },
        async review(connectionId) {
            const worker = workers.get(connectionId);
            const target = worker?.running;
            const owner = target?.owner;
            if (!worker || !target || !owner || closed || worker.removed) return;
            if (!(await deps.access.review(owner, target.lifetime.signal))) return;
            if (closed || worker.removed || worker.running !== target || target.owner !== owner)
                return;
            // The supervisor keeps approvals, each task's included: forget them before restarting.
            await request(target, "link.revoke", { link: worker.connectionId }).catch(
                () => undefined,
            );
            // A fresh process closes existing ports and commands and starts with a locked link.
            await workerStop(worker);
            processSet(worker, { kind: "stopped" });
            if (!closed && !worker.removed) await ensure(worker);
        },
        async close() {
            closed = true;
            await Promise.all([...workers.values()].map(workerStop));
        },
    };
}
