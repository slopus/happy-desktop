import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import type { HappyAgentDaemonClient } from "./happyAgentDaemonClient";
import { HappyAgentApiError } from "./happyAgentApi";
import { happyCloudServerNameOf } from "../shared/happyCloud";

/** The scheme every artifact site is served under, and only inside its own partition. */
export const artifactSiteScheme = "happy-artifact";

/** The minimal Happy Agent surface an artifact site reads through. */
export type ArtifactSiteClient = Pick<
    HappyAgentDaemonClient,
    "getArtifactVersion" | "openArtifactFile" | "openArtifactApi"
> &
    Partial<
        Pick<
            HappyAgentDaemonClient,
            | "getTaskArtifact"
            | "getTaskArtifactVersion"
            | "openTaskArtifactFile"
            | "openTaskArtifactApi"
            | "getVaultVersion"
            | "openVaultArtifactFile"
        >
    > & {
        readonly connection?: (id: string) => ArtifactSiteClient;
    };

/** A request a site cannot be opened for, with the status the renderer is told. */
export class ArtifactSiteError extends Error {
    constructor(
        readonly status: number,
        message: string,
    ) {
        super(message);
        this.name = "ArtifactSiteError";
    }
}

export interface ArtifactSiteHandle {
    /**
     * Opens sites backed by one Happy Agent connection. The returned function
     * reads the version's manifest and names the address its entry is served
     * at; every file the page asks for afterwards is read through `client`.
     * Without one, only a Happy Cloud connection's sites open, as on a
     * computer where no Happy Agent runs.
     */
    register(client?: ArtifactSiteClient): {
        readonly open: (
            artifactId: string,
            version: number,
            connectionId?: string,
        ) => Promise<string>;
        /** The same for one numbered version of the artifact the task of `agentId` holds. */
        readonly openTaskArtifact: (
            agentId: string,
            version: number,
            connectionId?: string,
        ) => Promise<string>;
        /** The same for one numbered version of a vault's `.artifact` file, run as an app. */
        readonly openVaultApp: (
            surfaceId: string,
            fileId: string,
            version: number,
            connectionId?: string,
        ) => Promise<string>;
    };
    /** Whether an address is the entry or a file of a site opened by `open`. */
    owns(url: string): boolean;
    /** Says a guest that showed the site at `host` is gone, which can be because its task was lost. */
    left(host: string): void;
    /** The `protocol.handle` handler for the artifact partition's session. */
    handle(request: Request): Promise<Response>;
    close(): void;
}

/**
 * Where a site's files come from: a daemon artifact, the artifact a task
 * holds, by the task's agent, or a vault's `.artifact` file run as an app. A
 * task's artifact and a catalog artifact may have the same ID, so nothing is
 * read for one through the other's routes. A vault app has no data store, so it
 * has no API and its `api/` files are files like any other.
 */
type ArtifactSiteSource =
    | { readonly kind: "artifact"; readonly artifactId: string }
    | { readonly kind: "task-artifact"; readonly agentId: string }
    | { readonly kind: "vault"; readonly surfaceId: string; readonly fileId: string };

/** One numbered version published as an origin of its own. */
interface ArtifactSite {
    readonly client: ArtifactSiteClient | undefined;
    readonly connectionId?: string;
    readonly source: ArtifactSiteSource;
    readonly version: number;
    /** Exactly the manifest's paths, each with the media type the daemon decided for it. */
    readonly files: ReadonlyMap<string, string>;
}

/**
 * A task whose pages were opened since the app started. It outlives the pages'
 * sites, since what a page stored stays until the app quits.
 */
interface TaskPages {
    readonly client: ArtifactSiteClient | undefined;
    readonly connectionId?: string;
    readonly agentId: string;
    /** Every version by its host, and so every origin that may hold something of it. */
    readonly hosts: Map<string, number>;
    /** Raised by each opening, so an older answer never drops a page opened after it. */
    openings: number;
    checking?: Promise<void>;
    checkedAt: number;
    /** It may have been lost since the check under way asked. */
    again: boolean;
    /** The server said the reader has it no more, and not all of it is cleared yet. */
    lost: boolean;
    dropping?: Promise<void>;
}

/**
 * How many versions keep a site at once. A reader looks at a handful of
 * artifacts, so this only keeps a window left open for a week from
 * remembering every version it ever showed.
 */
const ARTIFACT_SITE_LIMIT = 64;
/** A little less than the window waits for a site to open, so nothing goes on after it gave up. */
const ARTIFACT_SITE_OPEN_MS = 18_000;
/** A manifest larger than this is not a page anyone wrote by hand. */
const ARTIFACT_SITE_MAX_FILES = 10_000;
/** How often, at most, one task's page can have its server asked whether the task is still there. */
const TASK_CHECK_GAP_MS = 2_000;
/** How often tasks whose pages were opened are asked for again, for a loss no page was open to meet. */
const TASK_CHECK_EVERY_MS = 5 * 60_000;
const ARTIFACT_ID = /^[a-z0-9]{1,48}$/u;
const SURFACE_ID = /^[a-z][a-z0-9]{23}$/u;
const BYTE_RANGE = /^bytes=\d*-\d*$/u;

/**
 * The host a numbered version is served as: `<artifact>-v<number>`, so two
 * versions, and two artifacts, never share storage or a same-origin read.
 *
 * A version reached through a remote connection carries a label derived from
 * that connection as well, so a remote Happy Agent cannot mint an artifact id
 * that lands on the origin of one this machine published. There is no `latest`
 * host: a site is one immutable version, and what it names never changes.
 */
export function artifactSiteHost(
    artifactId: string,
    version: number,
    connectionId?: string,
): string | undefined {
    if (!ARTIFACT_ID.test(artifactId) || !Number.isSafeInteger(version) || version < 1)
        return undefined;
    const site = `${artifactId}-v${String(version)}`;
    if (site.length > 63) return undefined;
    return siteHostConnected(site, connectionId);
}

/**
 * The host a numbered version of a vault's `.artifact` file runs as an app at:
 * `vault-<digest>-v<number>`, the digest naming the vault and the file
 * together. An artifact id never holds a `-`, so no artifact lands here, and
 * each file and version is an origin of its own, apart from every other site.
 */
export function vaultAppHost(
    surfaceId: string,
    fileId: string,
    version: number,
    connectionId?: string,
): string | undefined {
    if (
        !SURFACE_ID.test(surfaceId) ||
        !ARTIFACT_ID.test(fileId) ||
        !Number.isSafeInteger(version) ||
        version < 1
    )
        return undefined;
    const file = createHash("sha256").update(`${surfaceId}/${fileId}`).digest("hex").slice(0, 32);
    return siteHostConnected(`vault-${file}-v${String(version)}`, connectionId);
}

/**
 * The host a numbered version of the artifact a task holds is served as:
 * `task-<digest>-v<number>`, the digest naming the task's agent. Agents' and
 * artifacts' IDs share one alphabet and an artifact's can be chosen, but it
 * never holds a `-`, so no artifact, nor any vault app, lands here.
 */
export function taskArtifactSiteHost(
    agentId: string,
    version: number,
    connectionId?: string,
): string | undefined {
    if (!ARTIFACT_ID.test(agentId) || !Number.isSafeInteger(version) || version < 1)
        return undefined;
    const agent = createHash("sha256").update(agentId).digest("hex").slice(0, 32);
    return siteHostConnected(`task-${agent}-v${String(version)}`, connectionId);
}

/** A site's host, with a label of the remote connection it was reached through. */
function siteHostConnected(site: string, connectionId: string | undefined): string {
    if (connectionId === undefined) return site;
    const connection = createHash("sha256").update(connectionId).digest("hex").slice(0, 16);
    return `${site}.c${connection}`;
}

/**
 * The manifest path a site URL's path names, or nothing when it cannot name one.
 *
 * Each segment is decoded once and must then be a segment a manifest could
 * hold: never empty, `.`, or `..`, and never holding a slash, a backslash, or a
 * control character. An encoded slash is how a single segment would smuggle a
 * second level past a check that splits on `/`, so it is refused rather than
 * decoded into one.
 */
export function artifactSitePath(pathname: string): string | undefined {
    if (!pathname.startsWith("/") || pathname.length > 4096) return undefined;
    const segments: string[] = [];
    for (const segment of pathname.slice(1).split("/")) {
        let value: string;
        try {
            value = decodeURIComponent(segment);
        } catch {
            return undefined;
        }
        if (
            value === "" ||
            value === "." ||
            value === ".." ||
            value.includes("/") ||
            value.includes("\\") ||
            controlCharacterHeld(value)
        )
            return undefined;
        segments.push(value);
    }
    return segments.join("/");
}

function controlCharacterHeld(value: string): boolean {
    for (const character of value) {
        const code = character.codePointAt(0) ?? 0;
        if (code < 0x20 || code === 0x7f) return true;
    }
    return false;
}

/** The site and manifest path an address names, or nothing when it is not a site address. */
export function artifactSiteAddress(
    candidate: string,
): { readonly host: string; readonly path: string } | undefined {
    let address: URL;
    try {
        address = new URL(candidate);
    } catch {
        return undefined;
    }
    if (
        address.protocol !== `${artifactSiteScheme}:` ||
        address.username !== "" ||
        address.password !== "" ||
        address.port !== "" ||
        address.hostname === ""
    )
        return undefined;
    const path = artifactSitePath(address.pathname);
    return path === undefined ? undefined : { host: address.hostname, path };
}

/**
 * The already-encoded part after `/api/` when a site URL's path names its
 * artifact's API, `undefined` when it names a file, and `null` when it names
 * the API with a path no API route could have.
 *
 * `/api/` belongs to Happy Agent rather than to the manifest. What follows is
 * forwarded as written and never interpreted, so it is held to segments that
 * cannot climb out of the API or hide a second level, as file paths are.
 */
export function artifactSiteApiPath(pathname: string): string | null | undefined {
    if (pathname !== "/api" && !pathname.startsWith("/api/")) return undefined;
    const rest = pathname.slice("/api/".length);
    return artifactSitePath(`/${rest}`) === undefined ? null : rest;
}

/** The address a manifest path is served at on one site. */
function artifactSiteUrl(host: string, path: string): string {
    return `${artifactSiteScheme}://${host}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * Serves numbered artifact versions to an isolated guest as sites of their own.
 *
 * An HTML artifact is a small site: its page names its stylesheet, its script,
 * and the pictures beside it by relative paths. Serving each version at the
 * root of its own origin is what lets those references resolve the way they
 * will anywhere else the artifact is published, while keeping one artifact's
 * storage, and one version's, out of reach of every other.
 *
 * Only a version's manifest is ever served, path for path. Main reads every
 * file from Happy Agent with the daemon credential, or from a Happy Cloud
 * server with the person's access token, and neither leaves this process: the
 * guest is answered bytes and never a cookie, a token, or an address it could
 * take somewhere else.
 */
export function artifactSitesCreate(
    options: {
        readonly codeModuleRead?: () => Promise<Uint8Array>;
        /**
         * Reads a Happy Cloud connection's sites from its server directly.
         * The host Happy Agent does not know that connection, so without this
         * one is not served at all.
         */
        readonly happyCloud?: (connectionId: string) => ArtifactSiteClient;
        /**
         * Closes every page at these hosts and clears all they stored: their
         * task is not the reader's to see any more. Fails if anything is left.
         */
        readonly taskLost?: (hosts: readonly string[]) => Promise<void>;
    } = {},
): ArtifactSiteHandle {
    /** Who a site's files are read through: Happy Agent, one of its connections, or Happy Cloud. */
    const readerOf = (
        client: ArtifactSiteClient | undefined,
        connectionId: string | undefined,
    ): ArtifactSiteClient | undefined => {
        if (connectionId === undefined) return client;
        if (happyCloudServerNameOf(connectionId) !== undefined)
            return options.happyCloud?.(connectionId);
        return client?.connection?.(connectionId);
    };
    // Only installed, trusted bytes are exposed here, never a guest-selected path.
    // The same module serves local and remote artifact sites without reaching
    // their daemon or exposing its credential to a page.
    let codeModule:
        | Promise<{ readonly body: Uint8Array<ArrayBuffer>; readonly etag: string }>
        | undefined;
    const codeAnswer = async (request: Request): Promise<Response> => {
        if (request.method !== "GET" && request.method !== "HEAD")
            return refuse(405, { allow: "GET, HEAD" });
        if (!options.codeModuleRead) return refuse(503);
        try {
            const module = await (codeModule ??= options.codeModuleRead().then((bytes) => ({
                body: new Uint8Array(bytes),
                etag: `"${createHash("sha256").update(bytes).digest("hex")}"`,
            })));
            const headers = new Headers(siteHeaders);
            headers.set("content-type", "text/javascript; charset=utf-8");
            headers.set("etag", module.etag);
            if (request.headers.get("if-none-match") === module.etag)
                return new Response(null, { status: 304, headers });
            headers.set("content-length", String(module.body.byteLength));
            return new Response(request.method === "HEAD" ? null : module.body, { headers });
        } catch {
            // An incomplete development build can be built and tried again;
            // the component uses its plain rendering while this is unavailable.
            codeModule = undefined;
            return refuse(503);
        }
    };
    const sites = new Map<string, ArtifactSite>();
    const remember = (host: string, site: ArtifactSite): void => {
        // Re-inserted so insertion order is use order and the oldest site
        // nobody is looking at is the one that goes.
        sites.delete(host);
        sites.set(host, site);
        for (const stale of sites.keys()) {
            if (sites.size <= ARTIFACT_SITE_LIMIT) break;
            sites.delete(stale);
        }
    };
    const tasks = new Map<string, TaskPages>();
    /**
     * Which version of which task a dropped address was, and nothing of what it
     * held. The window can show that address again once the task is given back,
     * so loading it asks the server anew, as opening it did.
     */
    const tasksLost = new Map<
        string,
        Pick<TaskPages, "client" | "connectionId" | "agentId"> & { readonly version: number }
    >();
    let tasksTimer: ReturnType<typeof setInterval> | undefined;
    const taskKey = (agentId: string, connectionId: string | undefined): string =>
        `${connectionId ?? ""}/${agentId}`;
    /** Forgets a lost task's sites, then has its pages closed and what they stored cleared. */
    const taskDrop = (key: string, task: TaskPages): Promise<void> =>
        (task.dropping ??= (async () => {
            for (const [host, version] of task.hosts) {
                sites.delete(host);
                tasksLost.set(host, {
                    client: task.client,
                    ...(task.connectionId === undefined ? {} : { connectionId: task.connectionId }),
                    agentId: task.agentId,
                    version,
                });
            }
            await options.taskLost?.([...task.hosts.keys()]);
            if (tasks.get(key) === task) tasks.delete(key);
        })().finally(() => (task.dropping = undefined)));
    /**
     * Asks the server for the task's artifact itself, and drops all of it here
     * once that is not found. A missing file, key or version says nothing about
     * the task, and neither does a server that is away or refuses otherwise.
     */
    const taskCheck = (key: string): Promise<void> => {
        const task = tasks.get(key);
        if (!task) return Promise.resolve();
        task.again = true;
        return (task.checking ??= (async () => {
            while (task.again && tasks.get(key) === task) {
                const wait = task.checkedAt + TASK_CHECK_GAP_MS - Date.now();
                if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait).unref());
                task.again = false;
                const openings = task.openings;
                try {
                    await readerOf(task.client, task.connectionId)?.getTaskArtifact?.(
                        task.agentId,
                        AbortSignal.timeout(ARTIFACT_SITE_OPEN_MS),
                    );
                } catch (error) {
                    if (!taskNotFound(error)) continue;
                    if (task.openings !== openings) {
                        task.again = true;
                        continue;
                    }
                    task.lost = true;
                    // What could not be cleared is tried again before it can open.
                    await taskDrop(key, task).catch(() => undefined);
                } finally {
                    task.checkedAt = Date.now();
                }
            }
        })().finally(() => (task.checking = undefined)));
    };
    const taskRemember = (
        key: string,
        host: string,
        version: number,
        pages: Pick<TaskPages, "client" | "connectionId" | "agentId">,
    ): void => {
        let task = tasks.get(key);
        if (!task) {
            task = {
                ...pages,
                hosts: new Map(),
                openings: 0,
                checkedAt: 0,
                again: false,
                lost: false,
            };
            tasks.set(key, task);
        }
        task.hosts.set(host, version);
        tasksLost.delete(host);
        task.openings += 1;
        if (tasksTimer) return;
        tasksTimer = setInterval(() => {
            for (const held of tasks.keys()) void taskCheck(held);
        }, TASK_CHECK_EVERY_MS);
        tasksTimer.unref();
    };
    const taskOpen = async (
        client: ArtifactSiteClient | undefined,
        agentId: string,
        version: number,
        connectionId?: string,
    ): Promise<string> => {
        const host = taskArtifactSiteHost(agentId, version, connectionId);
        if (host === undefined)
            throw new ArtifactSiteError(400, "This artifact version cannot be served.");
        const reader = readerOf(client, connectionId);
        if (!reader?.getTaskArtifactVersion)
            throw new ArtifactSiteError(501, "This task's artifact is unavailable here.");
        const key = taskKey(agentId, connectionId);
        let answer: Awaited<ReturnType<typeof reader.getTaskArtifactVersion>>;
        try {
            answer = await reader.getTaskArtifactVersion(
                agentId,
                version,
                AbortSignal.timeout(ARTIFACT_SITE_OPEN_MS),
            );
        } catch (error) {
            if (taskNotFound(error)) void taskCheck(key);
            throw error;
        }
        const { version: read } = answer;
        // The agent's ID is what a task's version has as `artifactId`.
        if (read.artifactId !== agentId || read.number !== version)
            throw new ArtifactSiteError(502, "Happy Agent answered for another version.");
        const files = siteFiles(read.files, true, read.entry.path);
        // Given back after it was lost, it opens with nothing left from before.
        const held = tasks.get(key);
        if (held?.lost) await taskDrop(key, held);
        taskRemember(key, host, version, {
            client,
            ...(connectionId === undefined ? {} : { connectionId }),
            agentId,
        });
        remember(host, {
            client,
            ...(connectionId === undefined ? {} : { connectionId }),
            source: { kind: "task-artifact", agentId },
            version,
            files,
        });
        return artifactSiteUrl(host, read.entry.path);
    };
    /** The site at `host`, opened again first if its task was lost and has been given back. */
    const siteAt = async (host: string): Promise<ArtifactSite | undefined> => {
        const lost = sites.has(host) ? undefined : tasksLost.get(host);
        if (lost)
            await taskOpen(lost.client, lost.agentId, lost.version, lost.connectionId).catch(
                () => undefined,
            );
        return sites.get(host);
    };
    return {
        register: (client) => ({
            open: async (artifactId, version, connectionId) => {
                const host = artifactSiteHost(artifactId, version, connectionId);
                if (host === undefined)
                    throw new ArtifactSiteError(400, "This artifact version cannot be served.");
                const reader = readerOf(client, connectionId);
                if (!reader)
                    throw new ArtifactSiteError(501, "Remote artifacts are unavailable here.");
                const { version: read } = await reader.getArtifactVersion(
                    artifactId,
                    version,
                    AbortSignal.timeout(ARTIFACT_SITE_OPEN_MS),
                );
                if (read.artifactId !== artifactId || read.number !== version)
                    throw new ArtifactSiteError(502, "Happy Agent answered for another version.");
                if (read.files.length > ARTIFACT_SITE_MAX_FILES)
                    throw new ArtifactSiteError(
                        413,
                        "This artifact holds too many files to serve.",
                    );
                // `/api/` is the artifact's API on every site, so a file
                // published there is shadowed rather than served.
                const files = siteFiles(read.files, true, read.entry.path);
                remember(host, {
                    client,
                    ...(connectionId === undefined ? {} : { connectionId }),
                    source: { kind: "artifact", artifactId },
                    version,
                    files,
                });
                return artifactSiteUrl(host, read.entry.path);
            },
            openTaskArtifact: (agentId, version, connectionId) =>
                taskOpen(client, agentId, version, connectionId),
            openVaultApp: async (surfaceId, fileId, version, connectionId) => {
                const host = vaultAppHost(surfaceId, fileId, version, connectionId);
                if (host === undefined)
                    throw new ArtifactSiteError(400, "This vault version cannot be served.");
                const reader = readerOf(client, connectionId);
                if (!reader?.getVaultVersion)
                    throw new ArtifactSiteError(501, "This vault is unavailable here.");
                const { version: read } = await reader.getVaultVersion(
                    surfaceId,
                    fileId,
                    version,
                    AbortSignal.timeout(ARTIFACT_SITE_OPEN_MS),
                );
                if (
                    read.surfaceId !== surfaceId ||
                    read.fileId !== fileId ||
                    read.number !== version
                )
                    throw new ArtifactSiteError(502, "Happy Agent answered for another version.");
                if (read.artifact === null)
                    throw new ArtifactSiteError(400, "This vault file is not an artifact.");
                const files = siteFiles(read.artifact.files, false, read.artifact.entry);
                remember(host, {
                    client,
                    ...(connectionId === undefined ? {} : { connectionId }),
                    source: { kind: "vault", surfaceId, fileId },
                    version,
                    files,
                });
                return artifactSiteUrl(host, read.artifact.entry);
            },
        }),
        owns: (url) => {
            const address = artifactSiteAddress(url);
            return (
                address !== undefined &&
                (sites.get(address.host)?.files.has(address.path) ?? tasksLost.has(address.host))
            );
        },
        left: (host) => {
            for (const [key, task] of tasks) if (task.hosts.has(host)) void taskCheck(key);
        },
        handle: async (request) => {
            const api = artifactSiteApi(request.url);
            const apiSite = api ? await siteAt(api.host) : undefined;
            if (api && !apiSite) return refuse(404);
            // A vault app has no API, so its `/api/` paths name its own files.
            if (api && apiSite && apiSite.source.kind !== "vault") {
                if (api.rest === "v1/code.js") return codeAnswer(request);
                const answer = await forward(
                    apiOpenerOf(readerOf(apiSite.client, apiSite.connectionId), apiSite.source),
                    api.rest,
                    api.search,
                    request,
                );
                if (apiSite.source.kind !== "task-artifact") return answer;
                if (answer.status === 404)
                    void taskCheck(taskKey(apiSite.source.agentId, apiSite.connectionId));
                // No answer sends a task's page elsewhere, whatever it is read through.
                if (answer.status < 300 || answer.status > 399 || answer.status === 304)
                    return answer;
                void answer.body?.cancel().catch(() => undefined);
                return refuse(502);
            }
            // A version is something to read. There is nothing on a site to
            // submit to, and a page asking to is answered as such.
            if (request.method !== "GET") return refuse(405, { allow: "GET" });
            const address = artifactSiteAddress(request.url);
            const site = address ? await siteAt(address.host) : undefined;
            const mimeType = address && site ? site.files.get(address.path) : undefined;
            if (!address || !site || mimeType === undefined) return refuse(404);
            const reader = readerOf(site.client, site.connectionId);
            if (!reader) return refuse(502);
            const range = request.headers.get("range") ?? undefined;
            const asked = range !== undefined && BYTE_RANGE.test(range) ? range : undefined;
            const source = site.source;
            let upstream: Awaited<ReturnType<ArtifactSiteClient["openArtifactFile"]>>;
            try {
                if (source.kind === "artifact")
                    upstream = await reader.openArtifactFile(
                        source.artifactId,
                        site.version,
                        address.path,
                        asked,
                    );
                else if (source.kind === "task-artifact") {
                    if (!reader.openTaskArtifactFile) return refuse(502);
                    upstream = await reader.openTaskArtifactFile(
                        source.agentId,
                        site.version,
                        address.path,
                        asked,
                    );
                } else if (reader.openVaultArtifactFile)
                    upstream = await reader.openVaultArtifactFile(
                        source.surfaceId,
                        source.fileId,
                        site.version,
                        address.path,
                        asked,
                    );
                else return refuse(502);
            } catch {
                return refuse(502);
            }
            if (
                upstream.statusCode !== 200 &&
                upstream.statusCode !== 206 &&
                upstream.statusCode !== 416
            ) {
                bodyDiscard(upstream.body);
                if (upstream.statusCode === 404 && source.kind === "task-artifact")
                    void taskCheck(taskKey(source.agentId, site.connectionId));
                return refuse(upstream.statusCode === 404 ? 404 : 502);
            }
            const headers = new Headers(siteHeaders);
            headers.set("content-type", mimeType);
            // Who may read a task can change, so its server lets nobody keep its files.
            if (source.kind === "task-artifact") headers.set("cache-control", "private, no-store");
            for (const name of ["accept-ranges", "content-length", "content-range", "etag"]) {
                const value = upstream.headers[name];
                if (typeof value === "string") headers.set(name, value);
            }
            if (upstream.statusCode === 416) bodyDiscard(upstream.body);
            return new Response(
                upstream.statusCode === 416
                    ? null
                    : (Readable.toWeb(upstream.body) as ReadableStream<Uint8Array>),
                { status: upstream.statusCode, headers },
            );
        },
        close: () => {
            sites.clear();
            tasks.clear();
            tasksLost.clear();
            clearInterval(tasksTimer);
        },
    };
}

/** Whether a server answered, in its own words, that what it was asked for is not there. */
function taskNotFound(error: unknown): boolean {
    return (
        error instanceof HappyAgentApiError && error.status === 404 && error.code === "not_found"
    );
}

/**
 * Exactly a manifest's paths, each with the media type the daemon decided for
 * it, after making sure its entry is one of them.
 */
function siteFiles(
    manifest: readonly { readonly path: string; readonly mimeType: string }[],
    apiShadowed: boolean,
    entryPath: string,
): Map<string, string> {
    if (manifest.length > ARTIFACT_SITE_MAX_FILES)
        throw new ArtifactSiteError(413, "This artifact holds too many files to serve.");
    const files = new Map<string, string>();
    for (const file of manifest) {
        if (apiShadowed && (file.path === "api" || file.path.startsWith("api/"))) continue;
        // The daemon already refuses these paths; a manifest that still holds
        // one is not served at all rather than in part.
        if (
            artifactSitePath(`/${file.path.split("/").map(encodeURIComponent).join("/")}`) !==
            file.path
        )
            throw new ArtifactSiteError(502, "This artifact names a file it cannot hold.");
        files.set(file.path, file.mimeType);
    }
    if (!files.has(entryPath))
        throw new ArtifactSiteError(502, "This artifact's entry is not one of its files.");
    return files;
}

/** Where a site URL names its artifact's API. */
function artifactSiteApi(
    candidate: string,
): { readonly host: string; readonly rest: string | null; readonly search: string } | undefined {
    let address: URL;
    try {
        address = new URL(candidate);
    } catch {
        return undefined;
    }
    if (
        address.protocol !== `${artifactSiteScheme}:` ||
        address.username !== "" ||
        address.password !== "" ||
        address.port !== "" ||
        address.hostname === ""
    )
        return undefined;
    const rest = artifactSiteApiPath(address.pathname);
    return rest === undefined
        ? undefined
        : { host: address.hostname, rest, search: address.search };
}

/**
 * The largest request body a page may send its API. A value is small
 * structured data; the API itself decides what it accepts below this.
 */
const ARTIFACT_API_MAX_BODY_BYTES = 1024 * 1024;
/** The only headers a page's API request carries: never a cookie, a credential, or where it came from. */
const apiRequestHeaders = [
    "accept",
    "cache-control",
    "content-type",
    "if-match",
    "if-none-match",
    "last-event-id",
];
/** The only headers of the API's answer a page is shown. */
const apiResponseHeaders = [
    "cache-control",
    "content-length",
    "content-type",
    "etag",
    "last-modified",
    "location",
    "retry-after",
];

/** Sends one request to the API of the one artifact a site serves. */
type ArtifactSiteApiOpener = (
    rest: string,
    search: string,
    options: Parameters<ArtifactSiteClient["openArtifactApi"]>[3],
) => ReturnType<ArtifactSiteClient["openArtifactApi"]>;

/** What reaches a site's API: a task's artifact by its task's routes, never the catalog's. */
function apiOpenerOf(
    reader: ArtifactSiteClient | undefined,
    source: Exclude<ArtifactSiteSource, { readonly kind: "vault" }>,
): ArtifactSiteApiOpener | undefined {
    if (source.kind === "artifact")
        return reader && ((...request) => reader.openArtifactApi(source.artifactId, ...request));
    const open = reader?.openTaskArtifactApi?.bind(reader);
    return open && ((...request) => open(source.agentId, ...request));
}

/**
 * Forwards one request to the API of the artifact a site serves, through the
 * connection it was opened on, and streams the answer back as it arrives: a
 * realtime channel is one long response. The desktop knows the API's prefix
 * and nothing else, so its answers, errors included, reach the page untouched.
 */
async function forward(
    open: ArtifactSiteApiOpener | undefined,
    rest: string | null,
    search: string,
    request: Request,
): Promise<Response> {
    if (rest === null) return refuse(404);
    if (!open) return refuse(502);
    const headers: Record<string, string> = {};
    for (const name of apiRequestHeaders) {
        const value = request.headers.get(name);
        if (value !== null) headers[name] = value;
    }
    let body: Buffer | undefined;
    if (request.body) {
        body = await bodyRead(request.body);
        if (!body) return refuse(413);
    }
    let upstream: Awaited<ReturnType<ArtifactSiteClient["openArtifactApi"]>>;
    try {
        upstream = await open(rest, search, {
            method: request.method,
            headers,
            ...(body === undefined ? {} : { body }),
            signal: request.signal,
        });
    } catch {
        return refuse(502);
    }
    const answered = new Headers(siteHeaders);
    for (const name of apiResponseHeaders) {
        const value = upstream.headers[name];
        if (typeof value === "string") answered.set(name, value);
    }
    const status = upstream.statusCode;
    if (request.method === "HEAD" || status === 204 || status === 205 || status === 304) {
        bodyDiscard(upstream.body);
        return new Response(null, { status, headers: answered });
    }
    return new Response(Readable.toWeb(upstream.body) as ReadableStream<Uint8Array>, {
        status,
        headers: answered,
    });
}

/** Lets go of an answer nobody will read. Its failing later must reach no one. */
function bodyDiscard(body: Readable): void {
    body.on("error", () => undefined);
    body.destroy();
}

/** A request body, or nothing once it outgrows what an API request may carry. */
async function bodyRead(stream: ReadableStream<Uint8Array>): Promise<Buffer | undefined> {
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = stream.getReader();
    for (;;) {
        const { done, value } = await reader.read();
        if (done) return Buffer.concat(chunks);
        size += value.byteLength;
        if (size > ARTIFACT_API_MAX_BODY_BYTES) {
            void reader.cancel();
            return undefined;
        }
        chunks.push(value);
    }
}

/**
 * What every answer from a site says about itself. The media type is the one
 * the manifest records, so a page cannot talk Chromium into reading a file as
 * another kind; no other origin may embed a site's files, artifact or not; and
 * a page that names nothing else sends no referrer that would tell a server
 * which artifact it is looking at.
 */
const siteHeaders: Readonly<Record<string, string>> = {
    "cache-control": "no-cache",
    "cross-origin-resource-policy": "same-origin",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
};

function refuse(status: number, extra: Readonly<Record<string, string>> = {}): Response {
    return new Response(null, { status, headers: { ...siteHeaders, ...extra } });
}
