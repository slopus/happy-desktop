import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import type {
    ComputerUsePermission,
    ComputerUsePermissions,
    ComputerUseSnapshot,
    ComputerUseState,
} from "happy-desktop-state";
import { spawnHidden } from "./childProcess";

/** How long the driver may take to start and reach the desktop. */
const READY_TIMEOUT_MS = 30_000;
/** How long a driver told to stop may take before it is made to. */
const STOP_GRACE_MS = 3_000;
const KILL_AFTER_MS = 2_000;
/** The waits before each restart of a driver that ended on its own. */
const RESTART_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 30_000];
/** A driver that ran this long starts its restarts from the first delay. */
const RESTART_HEALTHY_MS = 5 * 60_000;
/** How often macOS is asked again while a permission is missing. */
const PERMISSIONS_POLL_MS = 2_000;
/** The end of the driver's log kept, for the line that says why it stopped. */
const LOG_KEPT = 16 * 1024;

export interface ComputerUseHostDeps {
    /** Exists while the person has computer use on. */
    readonly enabledPath: string;
    /** The application's resources, which hold the driver. Never resolved through PATH. */
    readonly resources: string;
    /** The app's environment, which the driver inherits less every `HAPPY_` and `CUA_` variable. */
    readonly env: NodeJS.ProcessEnv;
    readonly platform: NodeJS.Platform;
    readonly appVersion: string;
    /** What the system lets this app do; `undefined` where it has no such permissions. */
    readonly permissionsRead: () => ComputerUsePermissions | undefined;
    /** Asks the system for one permission, or shows where it is given. */
    readonly permissionRequest: (permission: ComputerUsePermission) => Promise<void>;
}

/**
 * Computer use on the computer this app runs on: the bundled Cua Driver, run
 * hidden as a child of the app while the person has it on.
 *
 * It is spoken to only over its own stdin and stdout. It opens no socket or
 * port, because commands an agent runs on this computer could connect to one.
 * As a direct child it works under this app's macOS permissions and never asks
 * for its own.
 *
 * No agent is connected to it: this host only starts it, checks that it
 * reaches the desktop, and stops it. The window sees states, never tools.
 */
export interface ComputerUseHost {
    get(): ComputerUseSnapshot;
    subscribe(listener: () => void): () => void;
    /** Starts the driver if the person left computer use on. */
    resume(): void;
    enabledSet(enabled: boolean): void;
    permissionRequest(permission: ComputerUsePermission): Promise<void>;
    /** Reads the system's permissions again, such as when the app comes forward. */
    permissionsCheck(): void;
    /** Stops the driver and waits for it to exit. */
    close(): Promise<void>;
}

interface Running {
    readonly child: ReturnType<typeof spawnHidden>;
    readonly pending: Map<
        number,
        { resolve(value: Record<string, unknown>): void; reject(error: Error): void }
    >;
    readonly exited: Promise<void>;
    readonly startedAt: number;
    log: string;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** The first text of a tool's result, cut short, for a failure the person reads. */
function resultText(result: Record<string, unknown>): string | undefined {
    const first = Array.isArray(result.content) ? recordOf(result.content[0]) : undefined;
    return typeof first?.text === "string" && first.text.trim()
        ? first.text.trim().slice(0, 200)
        : undefined;
}

export function computerUseHostCreate(deps: ComputerUseHostDeps): ComputerUseHost {
    const executable = join(
        deps.resources,
        "cua-driver",
        deps.platform === "win32" ? "cua-driver.exe" : "cua-driver",
    );
    const listeners = new Set<() => void>();
    /** Every driver process not gone yet, one being stopped included. */
    const alive = new Set<Running>();
    let enabled = existsSync(deps.enabledPath);
    let permissions = deps.permissionsRead();
    let state: ComputerUseState = { kind: "off" };
    let error: string | undefined;
    let snapshot: ComputerUseSnapshot;
    let running: Running | undefined;
    let restarts = 0;
    let restartTimer: ReturnType<typeof setTimeout> | undefined;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let closed = false;
    let nextId = 1;

    const snapshotCreate = (): ComputerUseSnapshot => ({
        enabled,
        state,
        ...(permissions ? { permissions } : {}),
        ...(error ? { error } : {}),
    });
    snapshot = snapshotCreate();
    const publish = (): void => {
        snapshot = snapshotCreate();
        for (const listener of listeners) listener();
    };

    const request = (
        target: Running,
        method: string,
        params: Record<string, unknown>,
    ): Promise<Record<string, unknown>> => {
        const id = nextId++;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                target.pending.delete(id);
                reject(new Error("Computer use didn't start in time."));
            }, READY_TIMEOUT_MS);
            target.pending.set(id, {
                resolve: (value) => {
                    clearTimeout(timer);
                    resolve(value);
                },
                reject: (reason) => {
                    clearTimeout(timer);
                    reject(reason);
                },
            });
            target.child.stdin?.write(
                `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`,
            );
        });
    };

    const receive = (target: Running, line: string): void => {
        let message: Record<string, unknown> | undefined;
        try {
            message = recordOf(JSON.parse(line));
        } catch {
            return;
        }
        if (typeof message?.id !== "number") return;
        const waiter = target.pending.get(message.id);
        if (!waiter) return;
        target.pending.delete(message.id);
        const failure = recordOf(message.error);
        if (failure)
            waiter.reject(
                new Error(typeof failure.message === "string" ? failure.message : "Refused."),
            );
        else waiter.resolve(recordOf(message.result) ?? {});
    };

    /** Closing its input ends the driver; one that does not listen is made to stop. */
    const stop = (target: Running): void => {
        target.child.stdin?.end();
        const terminate = setTimeout(() => target.child.kill("SIGTERM"), STOP_GRACE_MS);
        const kill = setTimeout(() => target.child.kill("SIGKILL"), STOP_GRACE_MS + KILL_AFTER_MS);
        void target.exited.then(() => {
            clearTimeout(terminate);
            clearTimeout(kill);
        });
    };

    /** The current driver ended or never got ready: say so, and start another later. */
    const fail = (target: Running, message: string): void => {
        if (running !== target) return;
        running = undefined;
        stop(target);
        if (Date.now() - target.startedAt >= RESTART_HEALTHY_MS) restarts = 0;
        const delay = RESTART_DELAYS_MS[Math.min(restarts, RESTART_DELAYS_MS.length - 1)];
        restarts += 1;
        console.error(`Computer use stopped: ${message}\n${target.log.slice(-2_000)}`);
        state = { kind: "failed", message };
        restartTimer = setTimeout(() => {
            restartTimer = undefined;
            synchronize();
        }, delay);
        publish();
    };

    const start = (): void => {
        const env: NodeJS.ProcessEnv = {};
        for (const [name, value] of Object.entries(deps.env))
            if (!/^(?:HAPPY|CUA)_/iu.test(name)) env[name] = value;
        Object.assign(env, {
            CUA_DRIVER_EMBEDDED: "1",
            // Input to system password and consent prompts stays refused.
            CUA_DRIVER_PERMISSION_MODE: "standard",
            CUA_DRIVER_RS_TELEMETRY_ENABLED: "0",
            CUA_DRIVER_RS_UPDATE_CHECK: "0",
        });
        // Without this the driver sees only XWayland windows in a Wayland session.
        if (deps.platform === "linux" && env.WAYLAND_DISPLAY)
            env.CUA_DRIVER_RS_ENABLE_WAYLAND = "1";
        const child = spawnHidden(executable, ["mcp", "--direct", "--embedded", "--legacy-mcp"], {
            env,
            stdio: ["pipe", "pipe", "pipe"],
        });
        let exitedResolve!: () => void;
        const target: Running = {
            child,
            pending: new Map(),
            exited: new Promise((resolve) => {
                exitedResolve = resolve;
            }),
            startedAt: Date.now(),
            log: "",
        };
        running = target;
        alive.add(target);
        const ended = (message: string): void => {
            if (!alive.delete(target)) return;
            exitedResolve();
            fail(target, message);
            for (const waiter of target.pending.values()) waiter.reject(new Error(message));
            target.pending.clear();
        };
        child.once("error", () => ended("Happy couldn't start computer use."));
        child.once("exit", () => ended("Computer use stopped."));
        // A write to a driver that just ended fails here, not in the app.
        child.stdin?.on("error", () => undefined);
        child.stderr?.on("data", (chunk: Buffer) => {
            target.log = (target.log + chunk.toString("utf8")).slice(-LOG_KEPT);
        });
        if (child.stdout)
            createInterface({ input: child.stdout, crlfDelay: Infinity }).on("line", (line) =>
                receive(target, line),
            );
        void ready(target).then(
            (version) => {
                if (running !== target) return;
                state = { kind: "running", version };
                publish();
            },
            (reason: unknown) =>
                fail(
                    target,
                    reason instanceof Error ? reason.message : "Happy couldn't start computer use.",
                ),
        );
    };

    /** The handshake, then one read of the screen's size: proof that it reaches the desktop. */
    const ready = async (target: Running): Promise<string> => {
        const hello = await request(target, "initialize", {
            protocolVersion: "2025-06-18",
            capabilities: {},
            clientInfo: { name: "happy-desktop", version: deps.appVersion },
        });
        const version = recordOf(hello.serverInfo)?.version;
        if (typeof version !== "string") throw new Error("Computer use didn't say its version.");
        target.child.stdin?.write(
            `${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`,
        );
        const screen = await request(target, "tools/call", {
            name: "get_screen_size",
            arguments: {},
        });
        if (screen.isError === true)
            throw new Error(resultText(screen) ?? "Computer use can't reach this desktop.");
        return version;
    };

    /** Runs the driver exactly while it is on and the system lets it work. */
    const synchronize = (): void => {
        const missing =
            permissions !== undefined &&
            !(permissions.accessibility && permissions.screenRecording);
        const polling = enabled && !closed && missing;
        if (polling) pollTimer ??= setInterval(permissionsCheck, PERMISSIONS_POLL_MS);
        else {
            clearInterval(pollTimer);
            pollTimer = undefined;
        }
        if (enabled && !closed && !missing) {
            if (running || restartTimer) return;
            state = { kind: "starting" };
            publish();
            start();
            return;
        }
        clearTimeout(restartTimer);
        restartTimer = undefined;
        restarts = 0;
        const target = running;
        running = undefined;
        if (target) stop(target);
        state = enabled ? { kind: "permissions" } : { kind: "off" };
        publish();
    };

    const permissionsCheck = (): void => {
        const next = deps.permissionsRead();
        if (
            next?.accessibility === permissions?.accessibility &&
            next?.screenRecording === permissions?.screenRecording
        )
            return;
        permissions = next;
        publish();
        // macOS answers a process once, so a driver never outlives a change: it runs only
        // while both are given, and starts anew when they are.
        synchronize();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        resume: synchronize,
        enabledSet(next) {
            if (next === enabled) return;
            error = undefined;
            try {
                if (next) {
                    mkdirSync(dirname(deps.enabledPath), { recursive: true, mode: 0o700 });
                    writeFileSync(deps.enabledPath, "", { mode: 0o600 });
                } else rmSync(deps.enabledPath, { force: true });
            } catch {
                error = next
                    ? "Happy couldn't save this choice, so computer use stays off."
                    : "Happy couldn't save this choice. Computer use is off until Happy restarts.";
                if (next) return publish();
            }
            enabled = next;
            permissions = deps.permissionsRead();
            synchronize();
        },
        async permissionRequest(permission) {
            await deps.permissionRequest(permission);
            permissionsCheck();
        },
        permissionsCheck,
        async close() {
            closed = true;
            synchronize();
            await Promise.all([...alive].map(({ exited }) => exited));
        },
    };
}
