import { createHash } from "node:crypto";
import { chmod, mkdir, mkdtemp, open, readFile, readdir, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { minisignVerify } from "./minisign";

/**
 * Where happy-supervisor releases are served, as the installers read them:
 * `releases/latest` names the version, and `releases/<version>/` holds each
 * platform's binary, `SHA256SUMS` over them and its minisign signature.
 */
export const SUPERVISOR_RELEASES_URL = "https://get.happy.engineering/releases/";
/** The release key (minisign key ID 349DDAD36F92423A), as `install.sh` embeds it. */
export const SUPERVISOR_RELEASE_KEY = "RWQ6QpJv09qdNGB9/hp7j8OjguWGLTtuvAO/d34LiFGJPzFtF2bkY1Lr";

const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}(?:-[0-9A-Za-z.-]{1,64})?$/u;
const SMALL_MAX_BYTES = 64 * 1024;
const BINARY_MAX_BYTES = 256 * 1024 * 1024;
const LOOKUP_TIMEOUT_MS = 30_000;
const DOWNLOAD_TIMEOUT_MS = 10 * 60_000;

/** Where the supervisor's binaries and state live, under the app's data folder. */
export interface SupervisorPaths {
    readonly root: string;
    /** `versions/<version>/<binary>`, one folder per verified release. */
    readonly versions: string;
    /** The version that starts next, one line. */
    readonly current: string;
    /** The personal supervisor's own state directory, its links' credentials included. */
    readonly state: string;
}

export function supervisorPaths(root: string): SupervisorPaths {
    return {
        root,
        versions: join(root, "versions"),
        current: join(root, "current"),
        state: join(root, "state"),
    };
}

/** The release's file for this machine, or `undefined` where none is published. */
export function supervisorTarget(
    platform: NodeJS.Platform,
    arch: NodeJS.Architecture,
): string | undefined {
    const cpu = arch === "x64" ? "x86_64" : arch === "arm64" ? "aarch64" : undefined;
    if (cpu === undefined) return undefined;
    if (platform === "linux") return `happy-supervisor-linux-${cpu}`;
    if (platform === "darwin") return `happy-supervisor-macos-${cpu}`;
    // Windows on ARM runs the x64 build under the system's own emulation.
    if (platform === "win32") return "happy-supervisor-windows-x86_64.exe";
    return undefined;
}

export function supervisorBinaryPath(
    paths: SupervisorPaths,
    version: string,
    platform: NodeJS.Platform,
): string {
    return join(
        paths.versions,
        version,
        platform === "win32" ? "happy-supervisor.exe" : "happy-supervisor",
    );
}

/** A release that could not be found, fetched or verified; its message is for a person. */
export class SupervisorReleaseError extends Error {
    constructor(
        message: string,
        readonly code: "unreachable" | "unavailable" | "integrity" | "filesystem",
        options?: ErrorOptions,
    ) {
        super(message, options);
        this.name = "SupervisorReleaseError";
    }
}

/** The version `install.sh` would install now. */
export async function supervisorReleaseLatest(fetch: typeof globalThis.fetch): Promise<string> {
    const text = (await smallRead(fetch, new URL("latest", SUPERVISOR_RELEASES_URL))).toString(
        "utf8",
    );
    const version = text.trim();
    if (!VERSION.test(version))
        throw new SupervisorReleaseError(
            "The latest runner release is not a version.",
            "unavailable",
        );
    return version;
}

/** The version that starts next, when one was installed and verified before. */
export async function supervisorReleaseCurrent(
    paths: SupervisorPaths,
    platform: NodeJS.Platform,
): Promise<string | undefined> {
    try {
        const version = (await readFile(paths.current, "utf8")).trim();
        if (!VERSION.test(version)) return undefined;
        const info = await stat(supervisorBinaryPath(paths, version, platform));
        return info.isFile() ? version : undefined;
    } catch {
        return undefined;
    }
}

/**
 * Puts `version` on this machine and makes it the one that starts next:
 * `SHA256SUMS` is checked against the release key first, then the binary
 * against `SHA256SUMS`, before anything is written where it would run. A
 * version already here is only selected.
 */
export async function supervisorReleaseInstall(input: {
    readonly fetch: typeof globalThis.fetch;
    readonly paths: SupervisorPaths;
    readonly version: string;
    readonly platform: NodeJS.Platform;
    readonly arch: NodeJS.Architecture;
    readonly onProgress?: (receivedBytes: number, totalBytes: number | null) => void;
}): Promise<string> {
    const { paths, version, platform } = input;
    if (!VERSION.test(version))
        throw new SupervisorReleaseError("That isn't a runner version.", "unavailable");
    const target = supervisorTarget(platform, input.arch);
    if (target === undefined)
        throw new SupervisorReleaseError(
            "Happy can't run computers on this system yet.",
            "unavailable",
        );
    const finalPath = supervisorBinaryPath(paths, version, platform);
    const installed = await stat(finalPath).then(
        (info) => info.isFile(),
        () => false,
    );
    if (!installed) {
        const base = new URL(`${version}/`, SUPERVISOR_RELEASES_URL);
        const sums = await smallRead(input.fetch, new URL("SHA256SUMS", base));
        const signature = (
            await smallRead(input.fetch, new URL("SHA256SUMS.minisig", base))
        ).toString("utf8");
        let signed: boolean;
        try {
            signed = minisignVerify(sums, signature, SUPERVISOR_RELEASE_KEY);
        } catch {
            signed = false;
        }
        if (!signed)
            throw new SupervisorReleaseError(
                "The runner release isn't signed by Happy.",
                "integrity",
            );
        const expected = sumOf(sums.toString("utf8"), target);
        if (expected === undefined)
            throw new SupervisorReleaseError(
                "The runner release has nothing for this system.",
                "unavailable",
            );
        await filesystem(() => mkdir(paths.versions, { recursive: true, mode: 0o700 }));
        const staging = await filesystem(() => mkdtemp(join(paths.versions, ".install-")));
        try {
            const staged = join(
                staging,
                platform === "win32" ? "happy-supervisor.exe" : "happy-supervisor",
            );
            await binaryDownload(
                input.fetch,
                new URL(target, base),
                staged,
                expected,
                input.onProgress,
            );
            await filesystem(() => chmod(staged, 0o755));
            await filesystem(() =>
                rm(join(paths.versions, version), { recursive: true, force: true }),
            );
            await filesystem(() => rename(staging, join(paths.versions, version)));
        } finally {
            await rm(staging, { recursive: true, force: true }).catch(() => undefined);
        }
    }
    const next = `${paths.current}.tmp`;
    await filesystem(async () => {
        const file = await open(next, "w", 0o600);
        try {
            await file.writeFile(`${version}\n`);
            await file.sync();
        } finally {
            await file.close();
        }
        await rename(next, paths.current);
    });
    return finalPath;
}

/** Deletes every installed version but the ones named. */
export async function supervisorReleasePrune(
    paths: SupervisorPaths,
    keep: ReadonlySet<string>,
): Promise<void> {
    let entries: string[];
    try {
        entries = await readdir(paths.versions);
    } catch {
        return;
    }
    for (const entry of entries)
        if (!keep.has(entry))
            await rm(join(paths.versions, entry), { recursive: true, force: true }).catch(
                () => undefined,
            );
}

/** The hash `SHA256SUMS` gives `file`, in either of sha256sum's two forms. */
function sumOf(sums: string, file: string): string | undefined {
    for (const line of sums.split(/\r?\n/u)) {
        const match = /^([0-9a-fA-F]{64}) [ *](.+)$/u.exec(line.trim());
        if (match?.[2] === file) return match[1]!.toLowerCase();
    }
    return undefined;
}

async function filesystem<T>(work: () => Promise<T>): Promise<T> {
    try {
        return await work();
    } catch (error) {
        throw new SupervisorReleaseError(
            "Happy couldn't write the runner release to this computer.",
            "filesystem",
            { cause: error },
        );
    }
}

async function responseOf(
    fetch: typeof globalThis.fetch,
    url: URL,
    timeoutMs: number,
): Promise<Response> {
    let response: Response;
    try {
        response = await fetch(url.href, {
            redirect: "error",
            signal: AbortSignal.timeout(timeoutMs),
        });
    } catch (error) {
        throw new SupervisorReleaseError(
            "Happy couldn't reach get.happy.engineering.",
            "unreachable",
            { cause: error },
        );
    }
    if (!response.ok || !response.body) {
        await response.body?.cancel().catch(() => undefined);
        throw new SupervisorReleaseError(
            response.status === 404
                ? "The runner release isn't there."
                : `get.happy.engineering answered ${String(response.status)}.`,
            response.status === 404 ? "unavailable" : "unreachable",
        );
    }
    return response;
}

async function smallRead(fetch: typeof globalThis.fetch, url: URL): Promise<Buffer> {
    const response = await responseOf(fetch, url, LOOKUP_TIMEOUT_MS);
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
        for await (const chunk of response.body as AsyncIterable<Uint8Array>) {
            size += chunk.byteLength;
            if (size > SMALL_MAX_BYTES)
                throw new SupervisorReleaseError(
                    "The runner release is not what it claims to be.",
                    "integrity",
                );
            chunks.push(chunk);
        }
    } catch (error) {
        if (error instanceof SupervisorReleaseError) throw error;
        throw new SupervisorReleaseError(
            "Happy couldn't reach get.happy.engineering.",
            "unreachable",
            {
                cause: error,
            },
        );
    }
    return Buffer.concat(chunks);
}

/** Streams the binary to `destination`, hashing as it goes; a mismatch leaves nothing usable. */
async function binaryDownload(
    fetch: typeof globalThis.fetch,
    url: URL,
    destination: string,
    expected: string,
    onProgress?: (receivedBytes: number, totalBytes: number | null) => void,
): Promise<void> {
    const response = await responseOf(fetch, url, DOWNLOAD_TIMEOUT_MS);
    const declared = Number(response.headers.get("content-length"));
    const total = Number.isFinite(declared) && declared > 0 ? declared : null;
    if (total !== null && total > BINARY_MAX_BYTES)
        throw new SupervisorReleaseError(
            "The runner release is not what it claims to be.",
            "integrity",
        );
    const hash = createHash("sha256");
    const file = await filesystem(() => open(destination, "wx", 0o600));
    let received = 0;
    try {
        for await (const chunk of response.body as AsyncIterable<Uint8Array>) {
            received += chunk.byteLength;
            if (received > BINARY_MAX_BYTES)
                throw new SupervisorReleaseError(
                    "The runner release is not what it claims to be.",
                    "integrity",
                );
            hash.update(chunk);
            await filesystem(() => file.write(chunk));
            onProgress?.(received, total);
        }
        await filesystem(() => file.sync());
    } catch (error) {
        if (error instanceof SupervisorReleaseError) throw error;
        throw new SupervisorReleaseError("The download of the runner stopped.", "unreachable", {
            cause: error,
        });
    } finally {
        await file.close();
    }
    if (hash.digest("hex") !== expected)
        throw new SupervisorReleaseError(
            "The runner release doesn't match its signed checksum.",
            "integrity",
        );
}
