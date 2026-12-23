/** Names the window a request came from, so an agent's `current` client is that one. */
export const CLIENT_ID_HEADER = "x-happy-client-id";

/**
 * The one transport of one connection. Every request to its API goes through
 * it, whichever client or route makes it, so each says which window it came
 * from. The ID is read as the request goes out: a message queued by a window
 * that is gone is sent, and named, by the one that sends it.
 *
 * `clientId` answers nothing until the server is known to take one: an older
 * server may refuse a header it does not know in a browser's cross-origin
 * check. A request anywhere but beneath `endpoint` goes out untouched, and one
 * that names the window never follows a redirect, which could lead elsewhere.
 */
export function desktopApiFetchCreate(input: {
    readonly endpoint: string;
    readonly clientId: () => string | undefined;
    /** What carries the requests; the page's own `fetch`, as it stands at each call, by default. */
    readonly transport?: typeof globalThis.fetch;
}): typeof globalThis.fetch {
    const beneath = `${input.endpoint.replace(/\/$/u, "")}/`;
    const send: typeof globalThis.fetch = (target, init) =>
        input.transport ? input.transport(target, init) : fetch(target, init);
    return (target, init) => {
        const url = target instanceof Request ? target.url : target.toString();
        const clientId = url.startsWith(beneath) ? input.clientId() : undefined;
        if (clientId === undefined) return send(target, init);
        const headers = new Headers(
            init?.headers ?? (target instanceof Request ? target.headers : undefined),
        );
        headers.set(CLIENT_ID_HEADER, clientId);
        return send(target, {
            ...init,
            headers,
            redirect: init?.redirect === "manual" ? "manual" : "error",
        });
    };
}
