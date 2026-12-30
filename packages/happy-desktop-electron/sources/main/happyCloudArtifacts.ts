import type { IncomingHttpHeaders } from "node:http";
import { Readable } from "node:stream";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { ArtifactSiteError, type ArtifactSiteClient } from "./artifactSite";
import {
    artifactFilePath,
    artifactVersionPath,
    HappyAgentApi,
    taskArtifactFilePath,
    taskArtifactPath,
    taskArtifactVersionPath,
    vaultArtifactFilePath,
    vaultVersionPath,
} from "./happyAgentApi";
import type {
    HappyAgentDaemonRawResponse,
    HappyAgentRemoteAuthorization,
} from "./happyAgentDaemonClient";

/**
 * What a Happy Cloud connection's artifact sites read through: the server
 * itself, reached directly with the person's access token as the window
 * reaches it, since the host Happy Agent does not know Happy Cloud. The token
 * goes only to the address it was issued for and never leaves main; a site's
 * page is answered bytes, as from any other site.
 */
export function happyCloudArtifactClient(
    connectionId: string,
    remote: Pick<HappyAgentRemoteAuthorization, "credential" | "refresh">,
    fetch: typeof globalThis.fetch = globalThis.fetch.bind(globalThis),
): ArtifactSiteClient {
    const credentialRequire = () => {
        const credential = remote.credential(connectionId);
        if (!credential) throw new ArtifactSiteError(403, "Sign in to this server to use it.");
        return credential;
    };
    /**
     * Sends one request with the current token, and once more after a
     * refresh when the server refused it: a `401` was never processed, so
     * sending it again is safe.
     */
    const send = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        const request = new Request(input, init);
        const body = request.body ? await request.arrayBuffer() : undefined;
        const credential = credentialRequire();
        if (new URL(request.url).origin !== new URL(credential.serverUrl).origin)
            throw new ArtifactSiteError(502, "This request is for another server.");
        const attempt = (token: string): Promise<Response> => {
            const headers = new Headers(request.headers);
            headers.set("authorization", `Bearer ${token}`);
            // The bytes are passed on as they arrive, length and range included.
            headers.set("accept-encoding", "identity");
            return fetch(request.url, {
                method: request.method,
                headers,
                signal: request.signal,
                // A redirect would carry the token to an address it was not issued for.
                redirect: "error",
                ...(body === undefined ? {} : { body }),
            });
        };
        const response = await attempt(credential.accessToken);
        if (response.status !== 401) return response;
        // Others wait on the same refresh, so giving up on this request leaves it running.
        const fresh = await Promise.race([
            remote.refresh(connectionId, credential.accessToken),
            aborted(request.signal),
        ]);
        if (
            fresh === undefined ||
            fresh.serverUrl !== credential.serverUrl ||
            fresh.accessToken === credential.accessToken
        )
            return response;
        await response.body?.cancel();
        return attempt(fresh.accessToken);
    };
    const server = (): HappyAgentApi =>
        new HappyAgentApi({ endpoint: credentialRequire().serverUrl, fetch: send });
    const open = async (
        url: string,
        options: {
            readonly method: string;
            readonly headers: Readonly<Record<string, string>>;
            readonly body?: Buffer;
            readonly signal?: AbortSignal;
        },
    ): Promise<HappyAgentDaemonRawResponse> => {
        const response = await send(url, {
            method: options.method,
            headers: options.headers,
            ...(options.body === undefined ? {} : { body: new Uint8Array(options.body) }),
            ...(options.signal ? { signal: options.signal } : {}),
        });
        const headers: IncomingHttpHeaders = {};
        response.headers.forEach((value, name) => {
            headers[name] = value;
        });
        return {
            statusCode: response.status,
            headers,
            body: response.body
                ? Readable.fromWeb(response.body as NodeReadableStream<Uint8Array>)
                : Readable.from([]),
        };
    };
    const fileOpen = (url: string, range?: string, signal?: AbortSignal) =>
        open(url, {
            method: "GET",
            headers: { accept: "*/*", ...(range === undefined ? {} : { range }) },
            ...(signal ? { signal } : {}),
        });
    /** Forwards a page's request to the API under `route`, the only part of the server it may reach. */
    const apiOpen = async (
        route: string,
        rest: string,
        search: string,
        options: Parameters<typeof open>[1],
    ): Promise<HappyAgentDaemonRawResponse> => {
        const endpoint = new URL(credentialRequire().serverUrl);
        const prefix = `${endpoint.pathname.replace(/\/$/u, "")}/${route}/api/`;
        const url = new URL(`${prefix}${rest}${search}`, endpoint);
        // Dot segments resolved here would carry the token to a route
        // outside the artifact's API.
        if (!url.pathname.startsWith(prefix)) throw new Error("The artifact API path is invalid.");
        return await open(url.href, options);
    };
    return {
        getArtifactVersion: async (artifactId, version, signal) =>
            server().json({
                method: "GET",
                path: artifactVersionPath(artifactId, version),
                signal,
            }),
        openArtifactFile: async (artifactId, version, filePath, range, signal) =>
            fileOpen(server().url(artifactFilePath(artifactId, version, filePath)), range, signal),
        getVaultVersion: async (surfaceId, fileId, version, signal) =>
            server().json({
                method: "GET",
                path: vaultVersionPath(surfaceId, fileId, version),
                signal,
            }),
        openVaultArtifactFile: async (surfaceId, fileId, version, filePath, range, signal) =>
            fileOpen(
                server().url(vaultArtifactFilePath(surfaceId, fileId, version, filePath)),
                range,
                signal,
            ),
        openArtifactApi: (artifactId, rest, search, options) =>
            apiOpen(`v0/artifacts/${encodeURIComponent(artifactId)}`, rest, search, options),
        getTaskArtifact: async (agentId, signal) =>
            server().json({ method: "GET", path: taskArtifactPath(agentId), signal }),
        getTaskArtifactVersion: async (agentId, version, signal) =>
            server().json({
                method: "GET",
                path: taskArtifactVersionPath(agentId, version),
                signal,
            }),
        openTaskArtifactFile: async (agentId, version, filePath, range, signal) =>
            fileOpen(server().url(taskArtifactFilePath(agentId, version, filePath)), range, signal),
        openTaskArtifactApi: (agentId, rest, search, options) =>
            apiOpen(taskArtifactPath(agentId), rest, search, options),
    };
}

/** Fails once `signal` aborts. */
function aborted(signal: AbortSignal): Promise<never> {
    return new Promise((_, reject) => {
        const fail = () => reject(signal.reason as Error);
        if (signal.aborted) fail();
        else signal.addEventListener("abort", fail, { once: true });
    });
}
