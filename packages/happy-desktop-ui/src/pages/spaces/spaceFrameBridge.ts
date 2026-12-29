export interface SpaceRequest {
    readonly path: string;
    readonly method: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly body?: Uint8Array;
    readonly signal: AbortSignal;
}

/** A link to a computer the reader clicked in the page, as the page wrote it: unread. */
export interface SpaceLink {
    readonly url: unknown;
    readonly computerId: unknown;
}

const requestHeaders = [
    "accept",
    "content-type",
    "if-match",
    "if-none-match",
    "last-event-id",
    "range",
];
const responseHeaders = [
    "accept-ranges",
    "cache-control",
    "content-length",
    "content-range",
    "content-type",
    "etag",
    "last-modified",
    "retry-after",
];

function record(value: unknown): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        Object.getPrototypeOf(value) === Object.prototype
    );
}

/** The caller further restricts these routes to the API of the Space it opened. */
function requestRead(value: unknown, signal: AbortSignal): SpaceRequest | undefined {
    if (!record(value)) return undefined;
    const { path, method, headers, body } = value;
    if (
        typeof path !== "string" ||
        path.length > 16384 ||
        !path.startsWith("/api/v1/") ||
        /[^\x21-\x7e]|[#\\]/u.test(path) ||
        typeof method !== "string" ||
        !["GET", "POST", "PUT", "DELETE"].includes(method) ||
        !record(headers)
    )
        return undefined;
    // Check the raw segments before URL normalization could erase a traversal.
    for (const segment of path.split("?", 1)[0].slice(1).split("/")) {
        if (!/^[a-zA-Z0-9._~-]+$/u.test(segment) || segment === "." || segment === "..")
            return undefined;
    }
    if (
        body !== undefined &&
        (method === "GET" ||
            !(body instanceof Uint8Array) ||
            !(body.buffer instanceof ArrayBuffer) ||
            body.buffer.byteLength > 1024 * 1024)
    )
        return undefined;
    const allowed: Record<string, string> = {};
    for (const name of requestHeaders) {
        const header = headers[name];
        if (header === undefined) continue;
        if (typeof header !== "string" || header.length > 8192 || /[^\t\x20-\x7e]/u.test(header))
            return undefined;
        allowed[name] = header;
    }
    return { path, method, headers: allowed, body, signal };
}

/**
 * A separate reply port per fetch keeps cancellation and backpressure local to
 * one body. Nothing read from a guest is spread into the transport. Neither a
 * thrown transport error nor the backing store of a byte view may cross back.
 */
export function spaceFrameBridge(
    port: MessagePort,
    request: (input: SpaceRequest) => Promise<Response>,
    linkClicked?: (link: SpaceLink) => void,
) {
    const pending = new Set<AbortController>();
    const dispose = () => {
        port.onmessage = null;
        port.close();
        for (const call of pending) call.abort();
    };

    async function serve(reply: MessagePort, data: unknown) {
        const call = new AbortController();
        const input = requestRead(data, call.signal);
        if (!input || pending.size >= 64) {
            reply.postMessage("error");
            reply.close();
            return;
        }
        pending.add(call);
        let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
        let reading = false;
        let ended = false;
        const finish = () => {
            reply.onmessage = null;
            reply.close();
            pending.delete(call);
        };
        const end = () => {
            ended = true;
            if (reading || call.signal.aborted) return;
            reply.postMessage("end");
            finish();
        };
        const fail = () => {
            reply.postMessage("error");
            call.abort();
        };
        call.signal.addEventListener(
            "abort",
            () => {
                finish();
                void reader?.cancel().catch(() => undefined);
            },
            { once: true },
        );
        reply.onmessage = async (event: MessageEvent<unknown>) => {
            if (event.data === "cancel") return call.abort();
            if (event.data !== "pull" || !reader || reading) return fail();
            reading = true;
            try {
                const chunk = await reader.read();
                if (call.signal.aborted) return;
                if (!chunk.done) {
                    const bytes = new Uint8Array(chunk.value);
                    reply.postMessage(bytes, [bytes.buffer]);
                }
                reading = false;
                if (ended || chunk.done) end();
            } catch {
                fail();
            }
        };
        try {
            const response = await request(input);
            if (call.signal.aborted) {
                await response.body?.cancel();
                return;
            }
            if (response.status === 0) return fail();
            const headers: Record<string, string> = {};
            for (const name of responseHeaders) {
                const value = response.headers.get(name);
                if (value !== null) headers[name] = value;
            }
            reader = response.body?.getReader();
            reply.postMessage({ status: response.status, headers, body: !!reader });
            // A caller may only inspect the status. Free a closed reader even
            // when the guest won't pull again after the last buffered chunk.
            if (reader) void reader.closed.then(end, fail);
            else finish();
        } catch {
            fail();
        }
    }

    port.onmessage = ({ data, ports }: MessageEvent<unknown>) => {
        if (data === "dispose") dispose();
        else if (ports.length === 1) void serve(ports[0], data);
        else if (record(data) && record(data.link))
            linkClicked?.({ url: data.link.url, computerId: data.link.computerId });
    };
    return dispose;
}
