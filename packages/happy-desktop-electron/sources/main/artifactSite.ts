import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import type { HappyAgentDaemonClient } from "./happyAgentDaemonClient";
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
 * How many versions keep a site at once. A reader looks at a handful of
 * artifacts, so this only keeps a window left open for a week from
 * remembering every version it ever showed.
 */
const ARTIFACT_SITE_LIMIT = 64;
/** A little less than the window waits for a site to open, so nothing goes on after it gave up. */
const ARTIFACT_SITE_OPEN_MS = 18_000;
/** A manifest larger than this is not a page anyone wrote by hand. */
const ARTIFACT_SITE_MAX_FILES = 10_000;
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
            openTaskArtifact: async (agentId, version, connectionId) => {
                const host = taskArtifactSiteHost(agentId, version, connectionId);
                if (host === undefined)
                    throw new ArtifactSiteError(400, "This artifact version cannot be served.");
                const reader = readerOf(client, connectionId);
                if (!reader?.getTaskArtifactVersion)
                    throw new ArtifactSiteError(501, "This task's artifact is unavailable here.");
                const { version: read } = await reader.getTaskArtifactVersion(
                    agentId,
                    version,
                    AbortSignal.timeout(ARTIFACT_SITE_OPEN_MS),
                );
                // The agent's ID is what a task's version has as `artifactId`.
                if (read.artifactId !== agentId || read.number !== version)
                    throw new ArtifactSiteError(502, "Happy Agent answered for another version.");
                const files = siteFiles(read.files, true, read.entry.path);
                remember(host, {
                    client,
                    ...(connectionId === undefined ? {} : { connectionId }),
                    source: { kind: "task-artifact", agentId },
                    version,
                    files,
                });
                return artifactSiteUrl(host, read.entry.path);
            },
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
                address !== undefined && sites.get(address.host)?.files.has(address.path) === true
            );
        },
        handle: async (request) => {
            const api = artifactSiteApi(request.url);
            const apiSite = api ? sites.get(api.host) : undefined;
            if (api && !apiSite) return refuse(404);
            // A vault app has no API, so its `/api/` paths name its own files.
            if (api && apiSite && apiSite.source.kind !== "vault") {
                if (api.rest === "v1/code.js") return codeAnswer(request);
                return forward(
                    apiOpenerOf(readerOf(apiSite.client, apiSite.connectionId), apiSite.source),
                    api.rest,
                    api.search,
                    request,
                );
            }
            // A version is something to read. There is nothing on a site to
            // submit to, and a page asking to is answered as such.
            if (request.method !== "GET") return refuse(405, { allow: "GET" });
            const address = artifactSiteAddress(request.url);
            const site = address ? sites.get(address.host) : undefined;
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
                return refuse(upstream.statusCode === 404 ? 404 : 502);
            }
            const headers = new Headers(siteHeaders);
            headers.set("content-type", mimeType);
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
        close: () => sites.clear(),
    };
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
