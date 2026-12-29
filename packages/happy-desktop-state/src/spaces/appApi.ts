export type AppApiResponse = (path: string, init: RequestInit) => Promise<Response>;

/** One request an app or a page made under `/api/v1/`, before it is checked here. */
export interface AppApiRequest {
    readonly path: string;
    readonly method: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly body?: Uint8Array;
    readonly signal: AbortSignal;
}

export const APP_API = "/api/v1/";
/** The SDK's own files. */
export const APP_API_SDK = ["style.css", "client.js", "components.js", "diagrams.js"];
const READ = [
    ...APP_API_SDK,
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
];
const WRITE = [
    "debug/log",
    "memory/entities",
    "memory/assert",
    "memory/link-field",
    "memory/retract",
    "memory/unlink",
    "memory/disable",
];
/** What an API answers: the endpoints read with `GET`, and those written with `POST`. */
export interface AppApiEndpoints {
    readonly read: ReadonlySet<string>;
    readonly write: ReadonlySet<string>;
}
export const spaceApiEndpoints: AppApiEndpoints = { read: new Set(READ), write: new Set(WRITE) };
export const widgetPageApiEndpoints: AppApiEndpoints = {
    read: new Set([...READ, "topics/events"]),
    write: new Set([...WRITE, "topics/publish"]),
};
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
function endpointAllowed(endpoints: AppApiEndpoints, method: string, path: string): boolean {
    if (!path.startsWith(APP_API) || /[#\p{Cc}]/u.test(path)) return false;
    const route = path.slice(APP_API.length).split("?", 1)[0]!;
    switch (method) {
        case "GET":
            return endpoints.read.has(route) || /^users\/[a-zA-Z0-9_-]+\/photo$/u.test(route);
        case "PUT":
        case "DELETE":
            return route === "kv/entry";
        case "POST":
            return endpoints.write.has(route);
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

/** The API of what stands at `base`. The caller's identity and credentials stay in `response`. */
export function appApiCreate(
    response: AppApiResponse,
    base: string,
    endpoints: AppApiEndpoints,
): (input: AppApiRequest) => Promise<Response> {
    return async (input) => {
        if (!endpointAllowed(endpoints, input.method, input.path))
            return new Response(null, { status: 403 });
        if (input.body && input.body.byteLength > 1024 * 1024)
            return new Response(null, { status: 413 });
        const upstream = await response(`${base}${input.path}`, {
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
    };
}
