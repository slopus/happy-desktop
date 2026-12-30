import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

/*
 * The few Happy Agent API requests main makes itself, and the parts of their
 * answers it reads. The renderer owns the full Happy Agent client; the host
 * keeps only these, sent as that client sends them: the same paths, headers
 * and bodies, and a refusal read into the same error.
 */

/** A connection on the host Happy Agent's roster, as it appears in a proxy path. */
const connectionIdSchema = Type.String({ pattern: "^[a-z][a-z0-9_-]{0,63}$" });

/** Names the network an agent's connections leave from; opaque, compared only for equality. */
export const networkIdSchema = Type.String({ pattern: "^[a-z0-9][a-z0-9_-]{0,127}$" });

/** Which network an agent's connections leave from: the daemon's computer, a runner, or a container. */
export const agentNetworkKindSchema = Type.Union([
    Type.Literal("host"),
    Type.Literal("runner"),
    Type.Literal("container"),
]);
export type AgentNetworkKind = "host" | "runner" | "container";

/** The largest binary message on a workspace bridge's WebSocket. */
export const WORKSPACE_BRIDGE_MAX_BINARY_MESSAGE_BYTES = 1024 * 1024;

/** One runtime component whose admitted work has not finished draining. */
export interface DrainWaitingFor {
    readonly name: string;
    readonly count: number;
    readonly agents?: readonly {
        readonly id: string;
        readonly stage: "inference" | "tools" | "compaction" | "settlement";
    }[];
    readonly truncated?: true;
}

/** `GET /v0/health` */
export interface HealthResponse {
    readonly ready: boolean;
    readonly status: "starting" | "ready";
    readonly version: { readonly daemon: string; readonly protocol: number };
    readonly draining?: boolean;
    readonly drainWaitingFor?: readonly DrainWaitingFor[];
    readonly shuttingDown?: boolean;
}

/** `POST /v0/drain` */
export interface DrainResponse {
    readonly draining: true;
    readonly pid: number;
}

/** `POST /v0/shutdown` */
export interface ShutdownResponse {
    readonly pid: number;
    readonly shuttingDown: boolean;
}

/** `POST /v0/debug/inspector` */
export interface InspectorStartedResponse {
    readonly inspectorUrl: string;
}

/** `DELETE /v0/debug/inspector` */
export interface InspectorStoppedResponse {
    readonly stopped: boolean;
}

/** `GET /v0/connections`: only a server reached by URL has an address. */
export interface ConnectionListResponse {
    readonly connections: readonly (
        | { readonly id: string; readonly authentication: "bearer" }
        | { readonly id: string; readonly authentication: "oauth"; readonly url: string }
    )[];
}

/** One file of an artifact version's manifest. */
interface ArtifactFile {
    readonly path: string;
    readonly mimeType: string;
}

/** `GET /v0/artifacts/:artifactId/versions/:number` */
export interface ArtifactVersionResponse {
    readonly version: {
        readonly artifactId: string;
        readonly number: number;
        readonly entry: { readonly path: string };
        readonly files: readonly ArtifactFile[];
    };
}

/** `GET /v0/surfaces/vault/:surfaceId/files/:fileId/versions/:number` */
export interface VaultVersionDetailResponse {
    readonly version: {
        readonly surfaceId: string;
        readonly fileId: string;
        readonly number: number;
        readonly artifact: {
            readonly entry: string;
            readonly files: readonly ArtifactFile[];
        } | null;
    };
}

/** `GET /v0/workspaces/:workspaceId`: only a workspace on the daemon's own computer has a path here. */
export interface WorkspaceResponse {
    readonly workspace: {
        readonly compute:
            | { readonly type: "host"; readonly path: string }
            | { readonly type: "docker" | "runner" };
    };
}

/** `GET /v0/workspaces/:workspaceId/file`: base64 content and its sha256. */
export interface FileContentResponse {
    readonly content: string;
    readonly hash: string;
}

/** `PUT /v0/workspaces/:workspaceId/file`: `null` requires that the file not exist yet. */
export interface WriteFileRequest {
    readonly path: string;
    readonly content: string;
    readonly expectedHash: string | null;
}

/** `PUT /v0/workspaces/:workspaceId/file` */
export interface WriteFileResponse {
    readonly hash: string;
}

/** `GET /v0/onboarding` */
export interface OnboardingState {
    readonly steps: { readonly providers: { readonly done: boolean } };
}

/** `GET /v0/projects` */
export interface ProjectListResponse {
    readonly projects: readonly unknown[];
}

/** The JSON body of a failed request. */
export interface HappyAgentApiErrorBody {
    readonly error?: string;
    readonly code?: string;
    readonly [field: string]: unknown;
}

/** A refused Happy Agent request, carrying what the daemon said about it. */
export class HappyAgentApiError extends Error {
    constructor(
        /** The HTTP status the daemon answered with. */
        readonly status: number,
        message: string,
        /** The stable snake_case failure name, when the daemon named one. */
        readonly code: string | null,
        /** The whole error body, when it was a JSON object. */
        readonly body: HappyAgentApiErrorBody | null,
    ) {
        super(message);
        this.name = "HappyAgentApiError";
    }
}

export interface HappyAgentApiOptions {
    /** Where the API answers; a path prefix, such as a connection's proxy, is kept. */
    readonly endpoint: string;
    readonly token?: string;
    /** How the bytes travel. Defaults to the global `fetch`. */
    readonly fetch?: typeof globalThis.fetch;
}

/** One JSON request. */
export interface HappyAgentApiRequest {
    readonly method: string;
    readonly path: string;
    readonly query?: Readonly<Record<string, string | number | undefined>>;
    readonly json?: unknown;
    readonly signal?: AbortSignal | undefined;
}

/** JSON requests to one Happy Agent API endpoint. */
export class HappyAgentApi {
    readonly endpoint: string;
    readonly #token: string | undefined;
    readonly #fetch: typeof globalThis.fetch;

    constructor(options: HappyAgentApiOptions) {
        this.endpoint = options.endpoint;
        this.#token = options.token;
        this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
    }

    /** The same API for a remote on the roster, through the host Happy Agent's proxy. */
    connection(id: string): HappyAgentApi {
        if (!Value.Check(connectionIdSchema, id))
            throw new Error("The remote connection ID is invalid.");
        return new HappyAgentApi({
            endpoint: happyAgentEndpointUrl(this.endpoint, `v0/connections/${id}/api/`),
            ...(this.#token === undefined ? {} : { token: this.#token }),
            fetch: this.#fetch,
        });
    }

    /** The URL of `path` beneath this endpoint. */
    url(path: string, query?: HappyAgentApiRequest["query"]): string {
        return happyAgentEndpointUrl(this.endpoint, path, query);
    }

    async json<T>(request: HappyAgentApiRequest): Promise<T> {
        const headers: Record<string, string> = {
            accept: "application/json",
            // Keep historical tool calls intact when reading older compatible daemons.
            "happy-protocol": "35",
        };
        if (this.#token !== undefined) headers.authorization = `Bearer ${this.#token}`;
        let body: string | null = null;
        if (request.json !== undefined) {
            headers["content-type"] = "application/json; charset=utf-8";
            body = JSON.stringify(request.json);
        }
        const response = await this.#fetch(this.url(request.path, request.query), {
            method: request.method,
            headers,
            body,
            // A redirect comes from something in front of the daemon; following
            // it could carry the token elsewhere.
            redirect: "manual",
            signal: request.signal ?? null,
        });
        if (!response.ok) throw await happyAgentApiErrorRead(response);
        return (await response.json()) as T;
    }
}

/**
 * Resolves `path` beneath the endpoint's own path rather than replacing it,
 * keeping the endpoint's query alongside the request's.
 */
export function happyAgentEndpointUrl(
    endpoint: string,
    path: string,
    query?: HappyAgentApiRequest["query"],
): string {
    const base = new URL(endpoint);
    const inherited = new URLSearchParams(base.search);
    base.search = "";
    base.hash = "";
    if (!base.pathname.endsWith("/")) base.pathname += "/";
    const url = new URL(path.replace(/^\/+/u, ""), base);
    if (query !== undefined)
        for (const [name, value] of Object.entries(query))
            if (value !== undefined) url.searchParams.set(name, String(value));
    for (const [name, value] of inherited) url.searchParams.append(name, value);
    return url.toString();
}

/** A failed response as an error; a body that is not the daemon's JSON still reads. */
async function happyAgentApiErrorRead(response: Response): Promise<HappyAgentApiError> {
    const opaqueRedirect = response.type === "opaqueredirect";
    let body: HappyAgentApiErrorBody | null = null;
    if (!opaqueRedirect)
        try {
            const parsed: unknown = await response.json();
            if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed))
                body = parsed as HappyAgentApiErrorBody;
        } catch {
            body = null;
        }
    const redirected =
        opaqueRedirect ||
        (response.status >= 300 && response.status < 400 && response.status !== 304);
    const message =
        typeof body?.error === "string" && body.error.length > 0
            ? body.error
            : redirected
              ? "The server redirected the request. Sign in again."
              : `The Happy agent answered ${String(response.status)}.`;
    return new HappyAgentApiError(
        response.status,
        message,
        typeof body?.code === "string" ? body.code : null,
        body,
    );
}

/** Each segment of a file path percent-encoded, the slashes kept. */
function filePathEncode(path: string): string {
    return path.split("/").map(encodeURIComponent).join("/");
}

export function artifactVersionPath(artifactId: string, version: number): string {
    return `v0/artifacts/${encodeURIComponent(artifactId)}/versions/${String(version)}`;
}

export function artifactFilePath(artifactId: string, version: number, path: string): string {
    return `${artifactVersionPath(artifactId, version)}/files/${filePathEncode(path)}`;
}

/** The artifact the task of `agentId` holds: a route apart from the catalog's, which may have the same ID. */
export function taskArtifactPath(agentId: string): string {
    return `v0/task-artifacts/${encodeURIComponent(agentId)}`;
}

export function taskArtifactVersionPath(agentId: string, version: number): string {
    return `${taskArtifactPath(agentId)}/versions/${String(version)}`;
}

export function taskArtifactFilePath(agentId: string, version: number, path: string): string {
    return `${taskArtifactVersionPath(agentId, version)}/files/${filePathEncode(path)}`;
}

export function vaultVersionPath(surfaceId: string, fileId: string, version: number): string {
    return `v0/surfaces/vault/${encodeURIComponent(surfaceId)}/files/${encodeURIComponent(fileId)}/versions/${String(version)}`;
}

export function vaultArtifactFilePath(
    surfaceId: string,
    fileId: string,
    version: number,
    path: string,
): string {
    return `${vaultVersionPath(surfaceId, fileId, version)}/artifact/${filePathEncode(path)}`;
}
