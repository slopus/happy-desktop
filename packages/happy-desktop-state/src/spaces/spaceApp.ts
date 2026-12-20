import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { UserError } from "../types.js";
import { spacePath, type SpaceVersion } from "./spaceRead.js";
import { t } from "happy-desktop-i18n";

export type SpaceResponse = (path: string, init: RequestInit) => Promise<Response>;

export interface SpaceAppFile {
    readonly bytes: Uint8Array;
    readonly mimeType: string;
}
export type SpaceFiles = ReadonlyMap<string, SpaceAppFile>;
export interface SpaceAppRequest {
    readonly path: string;
    readonly method: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly body?: Uint8Array;
    readonly signal: AbortSignal;
}

const SDK = ["style.css", "client.js", "components.js", "diagrams.js"];
const READ = new Set([
    ...SDK,
    "me",
    "users",
    "kv",
    "kv/entry",
    "kv/changes",
    "kv/events",
    "memory/access",
    "memory/classes",
    "memory/predicates",
    "memory/records",
    "memory/entity",
    "memory/events",
]);
const WRITE = new Set([
    "debug/log",
    "memory/entities",
    "memory/assert",
    "memory/link-field",
    "memory/retract",
    "memory/unlink",
    "memory/disable",
]);
const API = "/api/v1/";
const REQUEST_HEADERS = [
    "accept",
    "content-type",
    "if-match",
    "if-none-match",
    "last-event-id",
    "range",
];
const RESPONSE_HEADERS = [
    "accept-ranges",
    "cache-control",
    "content-length",
    "content-type",
    "content-range",
    "etag",
    "last-modified",
    "retry-after",
];

/** Validate the original path before URL parsing can normalize a dot segment away. */
function endpointAllowed(method: string, path: string): boolean {
    if (!path.startsWith(API) || /[#\p{Cc}]/u.test(path)) return false;
    const route = path.slice(API.length).split("?", 1)[0]!;
    switch (method) {
        case "GET":
            return READ.has(route) || /^users\/[a-zA-Z0-9_-]+\/photo$/u.test(route);
        case "PUT":
        case "DELETE":
            return route === "kv/entry";
        case "POST":
            return WRITE.has(route);
        default:
            return false;
    }
}

function allowedHeaders(input: Headers, names: readonly string[]): Headers {
    const headers = new Headers();
    for (const name of names) {
        const value = input.get(name);
        if (value !== null) headers.set(name, value);
    }
    return headers;
}

/** The only transport a Space receives. Its identity, environment and credentials stay here. */
export function spaceAppCreate(response: SpaceResponse, id: string, preview: boolean) {
    const base = spacePath(id);
    const app = `${base}${preview ? "/preview" : ""}`;
    return {
        async request(input: SpaceAppRequest): Promise<Response> {
            if (!endpointAllowed(input.method, input.path))
                return new Response(null, { status: 403 });
            if (input.body && input.body.byteLength > 1024 * 1024)
                return new Response(null, { status: 413 });
            const upstream = await response(`${app}${input.path}`, {
                method: input.method,
                signal: input.signal,
                headers: allowedHeaders(new Headers(input.headers), REQUEST_HEADERS),
                ...(input.body ? { body: input.body.slice() } : {}),
                redirect: "error",
                referrerPolicy: "no-referrer",
            });
            // A fresh Response keeps the URL and credentials private even for a streaming read.
            return new Response(upstream.body, {
                status: upstream.status,
                headers: allowedHeaders(upstream.headers, RESPONSE_HEADERS),
            });
        },
        async filesRead(version: SpaceVersion, signal: AbortSignal): Promise<SpaceFiles> {
            const files = new Map<string, SpaceAppFile>();
            const pending = [
                ...version.files.map((file) => ({
                    path: file.path,
                    size: file.size,
                    mimeType: file.mimeType,
                    endpoint: `${base}/versions/${version.number}/files/${file.path.split("/").map(encodeURIComponent).join("/")}`,
                })),
                ...SDK.map((name) => ({
                    path: `${API}${name}`,
                    size: undefined,
                    mimeType: name.endsWith(".css") ? "text/css" : "text/javascript",
                    endpoint: `${app}${API}${name}`,
                })),
            ];
            const load = async () => {
                while (pending.length) {
                    const file = pending.shift()!;
                    const answer = await response(file.endpoint, {
                        signal,
                        redirect: "error",
                        referrerPolicy: "no-referrer",
                    });
                    if (!answer.ok)
                        throw new HappyCloudRequestRefusal(
                            t().desktop.space.fileLoadFailed({ path: file.path }),
                            undefined,
                            answer.status,
                            undefined,
                        );
                    const bytes = new Uint8Array(await answer.arrayBuffer());
                    if (file.size !== undefined && file.size !== bytes.byteLength)
                        throw new UserError(t().desktop.space.fileIncomplete({ path: file.path }));
                    files.set(file.path, { bytes, mimeType: file.mimeType });
                }
            };
            // A bundle can hold hundreds of files. Bound simultaneous reads on this connection.
            await Promise.all(Array.from({ length: 6 }, load));
            return files;
        },
    };
}
