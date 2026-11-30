import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type {
    HappyAgentOnboardingComputerJoinProgress,
    HappyAgentOnboardingComputerJoinResult,
} from "happy-desktop-state";
import { spawnHidden } from "./childProcess";

/**
 * The one installer this shell runs, compiled in. It is never the command
 * the server sends: only a join token comes from the window, and the server
 * it joins is the one the shell itself holds a sign-in for.
 */
export const COMPUTE_JOIN_INSTALLER = "https://get.happy.engineering/install.sh";
const INSTALLER_MAX_BYTES = 256 * 1024;
const DOWNLOAD_TIMEOUT_MS = 30_000;
const KILL_AFTER_MS = 5_000;
const LAST_LINE_MAX = 200;
/** The end of each output stream kept, for its last line. */
const OUTPUT_KEPT = 64 * 1024;
/** A join token is an EdDSA JWT: three base64url parts, its signature 64 bytes. */
const TOKEN = /^[\w-]{16,256}\.[\w-]{16,2048}\.[\w-]{86}$/u;
const RELINK_EXIT = 4;
const RELINK_MARKER = "HAPPY_RELINK_REQUIRED";
const LEGACY_LINKED =
    "happy-supervisor install: this computer has already joined; run this without HAPPY_JOIN_TOKEN to upgrade it, or with --uninstall first to join again";
const TOKEN_TIMEOUT_MS = 15_000;

interface JoinScope {
    readonly windowId: number;
    readonly connectionId: string;
}

interface JoinRequest extends JoinScope {
    readonly serverUrl: string;
    readonly accessToken: string;
    readonly token: string;
    /** Checks the exact signed-in credential and window again after awaiting consent or the network. */
    readonly isCurrent: () => boolean;
}

export interface ComputeJoinDeps {
    readonly fetch: typeof globalThis.fetch;
    /** The shell's own environment, which the installer inherits less every `HAPPY_` variable. */
    readonly env: NodeJS.ProcessEnv;
    /** Where the installer is written, in a private folder of its own removed afterwards. */
    readonly tmp: string;
    /** This process's user; root is refused, since a private computer never runs as root. */
    readonly uid: number | undefined;
}

export interface ComputeJoin {
    /**
     * Runs the installer for the signed-in server at `serverUrl`, reporting
     * each state. Throws for a request it refuses outright.
     */
    start(
        request: JoinRequest,
        report: (progress: HappyAgentOnboardingComputerJoinProgress) => void,
        confirm: (serverOrigin: string, signal: AbortSignal) => Promise<boolean>,
    ): Promise<HappyAgentOnboardingComputerJoinResult>;
    /** Stops the running installer and all it started: SIGTERM, then SIGKILL after five seconds. */
    cancel(windowId: number, connectionId?: string): void;
}

interface Run extends JoinScope {
    readonly abort: AbortController;
    child?: ReturnType<typeof spawnHidden>;
    cancelled: boolean;
    kill?: ReturnType<typeof setTimeout>;
}

type InstallerResult =
    | HappyAgentOnboardingComputerJoinResult
    | { readonly kind: "relink-required" };

/** Signals the installer's whole process group: the shell and whatever it started. */
function groupSignal(run: Run, signal: NodeJS.Signals): void {
    const pid = run.child?.pid;
    if (pid === undefined) return;
    try {
        process.kill(-pid, signal);
    } catch {
        // The group is gone already.
    }
}

export function computeJoinCreate(deps: ComputeJoinDeps): ComputeJoin {
    let current: Run | undefined;
    return {
        async start(request, report, confirm) {
            const server = new URL(request.serverUrl);
            if (server.protocol !== "https:")
                throw new Error("Happy asked to join a server that isn't https.");
            if (!TOKEN.test(request.token))
                throw new Error("Happy asked to join with an invalid token.");
            if (current) return { kind: "failed", reason: "busy" };
            if (deps.uid === 0) return { kind: "failed", reason: "root" };
            const run: Run = {
                windowId: request.windowId,
                connectionId: request.connectionId,
                abort: new AbortController(),
                cancelled: false,
            };
            current = run;
            let folder: string | undefined;
            try {
                report({ kind: "downloading" });
                let script: Uint8Array;
                try {
                    script = await installerDownload(deps.fetch, run.abort.signal);
                } catch {
                    return {
                        kind: "failed",
                        reason: run.cancelled ? "cancelled" : "download",
                    };
                }
                if (run.cancelled) return { kind: "failed", reason: "cancelled" };
                let file: string;
                try {
                    folder = await mkdtemp(join(deps.tmp, "happy-compute-join-"));
                    file = join(folder, "install.sh");
                    await writeFile(file, script, { mode: 0o600 });
                } catch {
                    return { kind: "failed", reason: "launch" };
                }
                if (run.cancelled || !request.isCurrent())
                    return { kind: "failed", reason: "cancelled" };
                report({ kind: "running" });
                const result = await installerRun(
                    run,
                    file,
                    folder,
                    installerEnv(deps.env, server, request.token, false),
                );
                if (result.kind !== "relink-required") return result;
                if (run.cancelled || !request.isCurrent())
                    return { kind: "failed", reason: "cancelled" };
                report({ kind: "confirming" });
                const agreed = await confirm(server.origin, run.abort.signal);
                if (!agreed || run.cancelled) return { kind: "failed", reason: "cancelled" };
                if (!request.isCurrent()) return { kind: "failed", reason: "relink-refused" };

                // Consent cannot be replayed or redirected by the renderer. Mint under the
                // same sign-in shown in the prompt; never reuse the original join token.
                report({ kind: "relinking" });
                const fresh = await relinkTokenMint(deps.fetch, server, request, run.abort.signal);
                if (run.cancelled) return { kind: "failed", reason: "cancelled" };
                if (!fresh || fresh.expiresAt <= Date.now() || !request.isCurrent())
                    return { kind: "failed", reason: "relink-refused" };

                report({ kind: "running" });
                const retried = await installerRun(
                    run,
                    file,
                    folder,
                    installerEnv(deps.env, server, fresh.token, true),
                );
                if (retried.kind === "relink-required")
                    return { kind: "failed", reason: "relink-refused" };
                return retried.kind === "exited" && retried.code === 0
                    ? { ...retried, expiresAt: fresh.expiresAt }
                    : retried;
            } finally {
                current = undefined;
                if (folder) await rm(folder, { recursive: true, force: true });
            }
        },
        cancel(windowId, connectionId) {
            const run = current;
            if (
                !run ||
                run.cancelled ||
                run.windowId !== windowId ||
                (connectionId !== undefined && run.connectionId !== connectionId)
            )
                return;
            run.cancelled = true;
            run.abort.abort();
            if (!run.child) return;
            groupSignal(run, "SIGTERM");
            run.kill = setTimeout(() => groupSignal(run, "SIGKILL"), KILL_AFTER_MS);
        },
    };
}

async function relinkTokenMint(
    fetch: typeof globalThis.fetch,
    server: URL,
    request: JoinRequest,
    signal: AbortSignal,
): Promise<{ token: string; expiresAt: number } | undefined> {
    try {
        const response = await fetch(new URL("/v0/computers/join-tokens", server.origin), {
            method: "POST",
            headers: {
                accept: "application/json",
                authorization: `Bearer ${request.accessToken}`,
                "content-type": "application/json",
            },
            body: JSON.stringify({ access: "private" }),
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.any([signal, AbortSignal.timeout(TOKEN_TIMEOUT_MS)]),
        });
        if (!response.ok) return undefined;
        const answer: unknown = await response.json();
        if (
            typeof answer !== "object" ||
            answer === null ||
            !("token" in answer && "expiresAt" in answer)
        )
            return undefined;
        const { token, expiresAt } = answer;
        return typeof token === "string" &&
            TOKEN.test(token) &&
            token !== request.token &&
            typeof expiresAt === "number" &&
            Number.isFinite(expiresAt)
            ? { token, expiresAt }
            : undefined;
    } catch {
        return undefined;
    }
}

/** The installer's bytes, from the one compiled-in address: https, no redirect, capped. */
async function installerDownload(
    fetch: typeof globalThis.fetch,
    signal: AbortSignal,
): Promise<Uint8Array> {
    const response = await fetch(COMPUTE_JOIN_INSTALLER, {
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS)]),
    });
    if (!response.ok || !response.body) throw new Error(`HTTP ${String(response.status)}`);
    if (Number(response.headers.get("content-length")) > INSTALLER_MAX_BYTES)
        throw new Error("The installer is too large.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body as AsyncIterable<Uint8Array>) {
        size += chunk.byteLength;
        if (size > INSTALLER_MAX_BYTES) throw new Error("The installer is too large.");
        chunks.push(chunk);
    }
    if (size === 0) throw new Error("The installer is empty.");
    return Buffer.concat(chunks);
}

/**
 * The environment the installer runs in: the shell's own, less anything that
 * could point the installer elsewhere, plus the server's join address and
 * the token, which stays out of the process list.
 */
function installerEnv(
    inherited: NodeJS.ProcessEnv,
    server: URL,
    token: string,
    relink: boolean,
): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = {};
    for (const [name, value] of Object.entries(inherited))
        if (!name.startsWith("HAPPY_")) env[name] = value;
    env.HAPPY_JOIN_URL = `${server.origin}/v0/supervisors/join`;
    env.HAPPY_JOIN_TOKEN = token;
    if (relink) env.HAPPY_CONFIRM_RELINK = "1";
    return env;
}

function installerRun(
    run: Run,
    file: string,
    folder: string,
    env: NodeJS.ProcessEnv,
): Promise<InstallerResult> {
    return new Promise((resolve) => {
        const output = { stdout: "", stderr: "" };
        let code: number | null = null;
        let exitFallback: ReturnType<typeof setTimeout> | undefined;
        const finish = (): void => {
            clearTimeout(exitFallback);
            clearTimeout(run.kill);
            run.child = undefined;
            if (run.cancelled) return resolve({ kind: "failed", reason: "cancelled" });
            const lines = output.stderr.split(/\r?\n/u);
            if (code === RELINK_EXIT && lines.includes(RELINK_MARKER))
                return resolve({ kind: "relink-required" });
            if (code === 1 && lines.includes(LEGACY_LINKED))
                return resolve({ kind: "failed", reason: "installer-outdated" });
            resolve(
                code === 0
                    ? { kind: "exited", code, lastLine: null }
                    : {
                          kind: "exited",
                          // No code: something else's signal ended it.
                          code: code ?? -1,
                          lastLine: lastLine(output.stderr) ?? lastLine(output.stdout),
                      },
            );
        };
        const child = spawnHidden("/bin/sh", [file], {
            cwd: folder,
            env,
            detached: true,
            stdio: ["ignore", "pipe", "pipe"],
        });
        run.child = child;
        for (const stream of ["stdout", "stderr"] as const)
            child[stream]?.on("data", (chunk: Buffer) => {
                output[stream] = (output[stream] + chunk.toString("utf8")).slice(-OUTPUT_KEPT);
            });
        child.once("error", () => {
            clearTimeout(run.kill);
            run.child = undefined;
            resolve({ kind: "failed", reason: "launch" });
        });
        // Its output ends when the last process holding it does, which a
        // daemon the installer started might never: the exit settles it soon after.
        child.once("exit", (exitCode) => {
            code = exitCode;
            exitFallback = setTimeout(finish, 1_000);
        });
        child.once("close", finish);
    });
}

/** The output's last line with words on it, without terminal colours, cut short. */
function lastLine(output: string): string | null {
    const lines = output
        // oxlint-disable-next-line no-control-regex -- terminal escapes are what is removed
        .replace(/\u001b\[[0-9;?]*[A-Za-z]|[\u0000-\u0008\u000b-\u001f\u007f]/gu, "")
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "");
    const last = lines.at(-1);
    if (last === undefined) return null;
    return last.length > LAST_LINE_MAX ? `${last.slice(0, LAST_LINE_MAX - 1)}…` : last;
}
