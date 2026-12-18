import { randomBytes } from "node:crypto";
import {
    Agent,
    createServer,
    request as httpRequest,
    type IncomingHttpHeaders,
    type IncomingMessage,
    type ServerResponse,
} from "node:http";
import type { AddressInfo, Socket } from "node:net";
import type { Duplex } from "node:stream";

export interface HappyAgentBrowserProxyHandle {
    readonly password: string;
    readonly port: number;
    readonly username: string;
    /**
     * The most recent failure of a tunnel to `url`'s host and port in this
     * profile since `since`, in the daemon's or the agent's own words. Chromium
     * reports every refused tunnel as the same bare engine error.
     */
    tunnelFailure(url: string, since: number): string | undefined;
    /** Ends the kept connections no request is using, giving their tunnels back. */
    idleClose(): void;
    connectionsClose(): void;
    close(): void;
}

/**
 * Where the proxy carries pages: into a network through its forwarding proxy
 * (`openHttpProxy`, with a nested `CONNECT` per destination), or straight to
 * a few fixed destinations (`openDestination`), refusing every other.
 */
export type HappyAgentBrowserProxyOptions =
    | HappyAgentBrowserProxyNetworkOptions
    | HappyAgentBrowserProxyDestinationOptions;

/**
 * A web preview's way in: each connection is a raw stream to the one
 * destination the preview shows, and nothing else is reachable.
 */
export interface HappyAgentBrowserProxyDestinationOptions {
    /** The `host:port`s a page may name; anything else is refused. */
    readonly destinations: ReadonlySet<string>;
    /** Opens one raw byte stream to an admitted destination. */
    readonly openDestination: (authority: string, signal: AbortSignal) => Promise<Duplex>;
    readonly openHttpProxy?: undefined;
    readonly pooled?: undefined;
    readonly nestedRefused?: undefined;
}

export interface HappyAgentBrowserProxyNetworkOptions {
    readonly destinations?: undefined;
    readonly openDestination?: undefined;
    readonly openHttpProxy: (signal: AbortSignal) => Promise<Duplex>;
    /**
     * Keep plain `http://` connections open between requests: each one is a
     * tunnel holding a nested `CONNECT` to its destination, with keep-alive
     * HTTP inside, up to `POOL_SOCKETS` per destination. For a network whose
     * tunnels are counted and limited, so a page of many requests opens a few
     * tunnels instead of one each. Otherwise every request opens its own.
     */
    readonly pooled?: boolean;
    /**
     * Hears why the agent's network refused a nested `CONNECT`: its status and
     * the start of the body it gave. Without it the body is not waited for.
     */
    readonly nestedRefused?: (statusCode: number, body: Buffer) => void;
}

/** As much of a refused nested `CONNECT`'s body as is worth reading. */
const NESTED_REFUSAL_BODY_MAX = 4096;
/** How long a refused nested `CONNECT`'s body may take to arrive. */
const NESTED_REFUSAL_BODY_MS = 2_000;

/** Kept-alive connections to one destination, as a browser keeps to one host. */
const POOL_SOCKETS = 6;
/**
 * How long a kept connection may sit unused. Below the 60 seconds after which
 * a Happy Cloud server ends an idle tunnel, so one is never reused after the
 * server has let it go.
 */
const POOL_IDLE_MS = 50_000;

/**
 * Gives Chromium an ordinary authenticated loopback HTTP proxy and carries every
 * accepted request through one workspace-scoped Happy Agent proxy tunnel.
 */
export function happyAgentBrowserProxyCreate(
    options: HappyAgentBrowserProxyOptions,
): Promise<HappyAgentBrowserProxyHandle> {
    const username = randomBytes(24).toString("base64url");
    const password = randomBytes(32).toString("base64url");
    const authorization = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
    const sockets = new Set<Duplex>();
    const operations = new Set<AbortController>();
    const failures = new Map<string, { readonly at: number; readonly message: string }>();
    const failureRecord: TunnelFailureRecord = (authority, startedAt, message) => {
        failures.delete(authority);
        failures.set(authority, { at: startedAt, message });
        // The newest few are what a failed page can ask about.
        for (const key of failures.keys()) {
            if (failures.size <= 64) break;
            failures.delete(key);
        }
    };
    let closed = false;
    let generation = 0;
    const pools = new Map<string, Pool>();
    const connectionsClose = () => {
        generation += 1;
        for (const pool of pools.values()) pool.destroy();
        pools.clear();
        for (const operation of operations) operation.abort();
        for (const socket of sockets) socket.destroy();
        sockets.clear();
    };
    /** Opens one stream with `open`, abandoned when the proxy closes or resets meanwhile. */
    const streamOpen = async (
        open: (signal: AbortSignal) => Promise<Duplex>,
        signal: AbortSignal,
    ): Promise<Duplex> => {
        const openingGeneration = generation;
        if (closed) throw new Error("The Happy Agent browser proxy is closed.");
        const controller = new AbortController();
        operations.add(controller);
        try {
            const openingSignal = AbortSignal.any([
                signal,
                controller.signal,
                AbortSignal.timeout(10_000),
            ]);
            openingSignal.throwIfAborted();
            const tunnel = await open(openingSignal);
            if (closed || openingGeneration !== generation || openingSignal.aborted) {
                tunnel.destroy();
                throw new Error(
                    "The Happy Agent connection changed while opening the browser tunnel.",
                );
            }
            return tunnel;
        } finally {
            operations.delete(controller);
        }
    };
    const openHttpProxy = (signal: AbortSignal): Promise<Duplex> => {
        if (!options.openHttpProxy) throw new Error("This browser proxy opens no network.");
        return streamOpen(options.openHttpProxy, signal);
    };
    const destinationOpen = (authority: string): Promise<Duplex> => {
        const open = options.openDestination;
        if (!open) throw new Error("This browser proxy opens no destination.");
        return streamOpen((signal) => open(authority, signal), AbortSignal.timeout(10_000)).then(
            (stream) => {
                sockets.add(stream);
                stream.once("close", () => sockets.delete(stream));
                stream.on("error", () => stream.destroy());
                return stream;
            },
        );
    };
    // A page may upload or stream for as long as it likes; only a request whose
    // headers never finish arriving is cut off. Node derives the headers limit
    // from the request limit, so it is named here or it would vanish with it.
    const server = createServer(
        { requestTimeout: 0, headersTimeout: 60_000 },
        (request, response) => {
            if (!proxyAuthorized(request, authorization)) {
                proxyAuthenticationRequired(response);
                return;
            }
            if (options.destinations) {
                // Only the preview's own address; anything else never leaves here.
                const authority = requestAuthority(request.url);
                if (authority === undefined || !options.destinations.has(authority)) {
                    response.writeHead(403).end();
                    return;
                }
                proxyPooledRequest(poolGet, request, response);
            } else if (options.pooled) proxyPooledRequest(poolGet, request, response);
            else void proxyRequest(openHttpProxy, request, response, sockets);
        },
    );
    const poolGet = (authority: string): Pool => {
        const existing = pools.get(authority);
        if (existing) return existing;
        const pool = new Pool(() =>
            options.destinations
                ? destinationOpen(authority)
                : nestedOpen(openHttpProxy, authority, sockets, options.nestedRefused),
        );
        pools.set(authority, pool);
        return pool;
    };
    server.on("connect", (request, client, head) => {
        // An upgraded socket has left the HTTP server's own error handling, so it
        // must carry a handler from the first moment: Chromium abandoning a tunnel
        // fails the very next write with EPIPE/ECONNRESET, and an unhandled 'error'
        // here is an uncaught exception in the main process.
        client.on("error", () => client.destroy());
        if (!proxyAuthorized(request, authorization)) {
            client.end(
                'HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="Happy"\r\nConnection: close\r\n\r\n',
            );
            return;
        }
        if (options.destinations) {
            const authority = request.url ?? "";
            if (!options.destinations.has(authority.toLowerCase())) {
                client.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
                return;
            }
            void proxyDestinationConnect(
                () => destinationOpen(authority.toLowerCase()),
                authority,
                client,
                head,
                failureRecord,
            );
            return;
        }
        void proxyConnect(
            openHttpProxy,
            request,
            client,
            head,
            sockets,
            failureRecord,
            options.nestedRefused,
        );
    });
    server.on("connection", (socket) => {
        sockets.add(socket);
        socket.once("close", () => sockets.delete(socket));
    });
    server.on("clientError", (_error, socket) => socket.destroy());

    return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
            server.removeListener("error", reject);
            const address = server.address() as AddressInfo;
            resolve({
                password,
                port: address.port,
                username,
                tunnelFailure(url, since) {
                    const authority = tunnelAuthority(url);
                    const failure = authority === undefined ? undefined : failures.get(authority);
                    return failure && failure.at >= since ? failure.message : undefined;
                },
                idleClose() {
                    for (const pool of pools.values()) pool.idleClose();
                },
                connectionsClose,
                close() {
                    closed = true;
                    connectionsClose();
                    server.close();
                },
            });
        });
    });
}

async function proxyRequest(
    openHttpProxy: (signal: AbortSignal) => Promise<Duplex>,
    request: IncomingMessage,
    response: ServerResponse,
    sockets: Set<Duplex>,
): Promise<void> {
    const controller = new AbortController();
    let tunnel: Duplex | undefined;
    response.once("close", () => {
        controller.abort();
        tunnel?.destroy();
    });
    request.once("aborted", () => controller.abort());
    try {
        tunnel = await openHttpProxy(controller.signal);
        sockets.add(tunnel);
        tunnel.on("error", () => tunnel?.destroy());
        tunnel.once("close", () => sockets.delete(tunnel!));
        const upstream = httpRequest(
            {
                agent: singleSocketAgent(tunnel),
                headers: forwardedHeaders(request.headers),
                method: request.method,
                path: request.url,
            },
            (upstreamResponse) => {
                response.writeHead(
                    upstreamResponse.statusCode ?? 502,
                    forwardedHeaders(upstreamResponse.headers),
                );
                upstreamResponse.on("error", () => tunnel?.destroy());
                // A body cut short leaves Chromium waiting for the rest of it;
                // failing the response is what tells it the page broke off.
                upstreamResponse.once("close", () => {
                    if (!upstreamResponse.complete) response.destroy();
                });
                upstreamResponse.pipe(response);
                upstreamResponse.once("end", () => tunnel?.destroy());
            },
        );
        upstream.once("error", (error) => {
            if (!response.headersSent) response.writeHead(502);
            response.end(error.message);
            tunnel?.destroy();
        });
        response.on("error", () => tunnel?.destroy());
        request.on("error", () => upstream.destroy());
        request.once("aborted", () => upstream.destroy());
        request.pipe(upstream);
    } catch (error) {
        tunnel?.destroy();
        if (!response.headersSent) response.writeHead(502);
        response.end(error instanceof Error ? error.message : "Happy Agent proxy unavailable.");
    }
}

async function proxyConnect(
    openHttpProxy: (signal: AbortSignal) => Promise<Duplex>,
    request: IncomingMessage,
    client: Duplex,
    head: Buffer,
    sockets: Set<Duplex>,
    failureRecord: TunnelFailureRecord,
    nestedRefused: HappyAgentBrowserProxyOptions["nestedRefused"],
): Promise<void> {
    const controller = new AbortController();
    const authority = request.url ?? "";
    const startedAt = Date.now();
    const refuse = (status: number, message: string) => {
        failureRecord(authority, startedAt, message);
        client.end(`HTTP/1.1 ${String(status)} Bad Gateway\r\nConnection: close\r\n\r\n`);
    };
    let tunnel: Duplex | undefined;
    client.once("close", () => {
        controller.abort();
        tunnel?.destroy();
    });
    try {
        tunnel = await openHttpProxy(controller.signal);
        sockets.add(tunnel);
        tunnel.on("error", () => tunnel?.destroy());
        tunnel.once("close", () => sockets.delete(tunnel!));
        const nested = httpRequest({
            agent: singleSocketAgent(tunnel),
            headers: { host: request.url ?? "" },
            method: "CONNECT",
            path: request.url,
        });
        nested.once("connect", (proxyResponse, upstream, proxyHead) => {
            if (proxyResponse.statusCode !== 200) {
                const status = proxyResponse.statusCode ?? 502;
                const refused = () =>
                    refuse(
                        status,
                        `The agent's network could not open ${authority} (${String(proxyResponse.statusCode)}${proxyResponse.statusMessage ? ` ${proxyResponse.statusMessage}` : ""}).`,
                    );
                if (!nestedRefused) {
                    upstream.destroy();
                    refused();
                    return;
                }
                // Heard before the page is failed, so its tab hears why as it fails.
                void nestedRefusalBodyRead(proxyResponse, upstream, proxyHead).then((body) => {
                    nestedRefused(status, body);
                    refused();
                });
                return;
            }
            // Either side may finish sending while the other still has bytes to
            // deliver. Left at its default, the tunnel would end its own writes on
            // the origin's FIN and drop the rest of the browser's data.
            upstream.allowHalfOpen = true;
            sockets.add(upstream);
            upstream.once("close", () => sockets.delete(upstream));
            client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
            if (proxyHead.length > 0) client.write(proxyHead);
            if (head.length > 0) upstream.write(head);
            relay(client, upstream);
        });
        nested.once("response", (proxyResponse) => {
            proxyResponse.resume();
            refuse(
                502,
                `The agent's network answered ${authority} without opening it (${String(proxyResponse.statusCode)}).`,
            );
            tunnel?.destroy();
        });
        nested.once("error", (error) => {
            refuse(
                502,
                `The agent's network closed before opening ${authority} (${error.message}).`,
            );
            tunnel?.destroy();
        });
        nested.end();
    } catch (error) {
        tunnel?.destroy();
        refuse(
            502,
            error instanceof Error ? error.message : "The Happy Agent browser tunnel failed.",
        );
    }
}

/** Carries one `CONNECT` straight to its destination, as a raw stream. */
async function proxyDestinationConnect(
    open: () => Promise<Duplex>,
    authority: string,
    client: Duplex,
    head: Buffer,
    failureRecord: TunnelFailureRecord,
): Promise<void> {
    const startedAt = Date.now();
    let upstream: Duplex | undefined;
    let gone = false;
    client.once("close", () => {
        gone = true;
        upstream?.destroy();
    });
    try {
        upstream = await open();
        if (gone) {
            upstream.destroy();
            return;
        }
        upstream.allowHalfOpen = true;
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        if (head.length > 0) upstream.write(head);
        relay(client, upstream);
    } catch (error) {
        upstream?.destroy();
        failureRecord(
            authority,
            startedAt,
            error instanceof Error ? error.message : "The preview could not be reached.",
        );
        client.end("HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n");
    }
}

/** `host:port` of an absolute `http://` request target, lowercased. */
function requestAuthority(url: string | undefined): string | undefined {
    try {
        const target = new URL(url ?? "");
        if (target.protocol !== "http:") return undefined;
        return `${target.hostname}:${target.port || "80"}`;
    } catch {
        return undefined;
    }
}

/**
 * Kept connections to one destination, as a browser keeps to one host, and
 * the requests waiting for one. Connections are opened for the requests
 * waiting, never for one request: whichever is free first, newly opened or
 * given back by a finished request, takes the oldest waiting request. Node's
 * agent would tie a request to the connection opened for it, so it would wait
 * out a slow or held-up opening while another connection sat free.
 */
class Pool {
    readonly agent = new Agent({
        keepAlive: true,
        maxSockets: POOL_SOCKETS,
        maxFreeSockets: POOL_SOCKETS,
        timeout: POOL_IDLE_MS,
        scheduling: "lifo",
    });
    /** Opened connections not yet given to the agent. */
    readonly #ready: Duplex[] = [];
    readonly #waiting: PoolTurn[] = [];
    #opening = 0;
    #closed = false;

    constructor(private readonly open: () => Promise<Duplex>) {
        // A turn is only given when a connection is free or ready, so the agent
        // asks for one only when one is ready to take. Should none be, Node
        // takes one opened later through the callback.
        (
            this.agent as unknown as {
                createConnection: (
                    options: unknown,
                    created: (error: Error | null, socket?: Duplex) => void,
                ) => Duplex | undefined;
            }
        ).createConnection = (_options, created) => {
            const ready = this.#ready.shift();
            if (ready) return ready;
            void this.open().then(
                (socket) => created(null, socket),
                (error: unknown) =>
                    created(error instanceof Error ? error : new Error(String(error))),
            );
            return undefined;
        };
        // After the agent's own listener, which has made the connection free.
        this.agent.on("free", () => this.#pump());
    }

    /**
     * Runs `send`, which must start its request on `agent` at once, as soon as
     * a connection is free for it; `failed` when one could not be opened for
     * it. Returns the way to stop waiting.
     */
    turn(send: () => void, failed: (error: Error) => void): () => void {
        const turn = { send, failed };
        this.#waiting.push(turn);
        this.#pump();
        return () => {
            const index = this.#waiting.indexOf(turn);
            if (index >= 0) this.#waiting.splice(index, 1);
        };
    }

    /** Ends the kept connections no request is using, giving their tunnels back. */
    idleClose(): void {
        for (const socket of this.#ready.splice(0)) socket.destroy();
        for (const free of Object.values(this.agent.freeSockets))
            for (const socket of free ?? []) socket.destroy();
    }

    destroy(): void {
        this.#closed = true;
        for (const socket of this.#ready.splice(0)) socket.destroy();
        this.agent.destroy();
        const error = new Error("The Happy Agent browser proxy was reset.");
        for (const turn of this.#waiting.splice(0)) turn.failed(error);
    }

    #pump(): void {
        while (this.#waiting.length > 0 && this.#available() > 0) this.#waiting.shift()!.send();
        const kept = socketsCount(this.agent.sockets) + socketsCount(this.agent.freeSockets);
        while (
            !this.#closed &&
            this.#waiting.length > this.#opening &&
            kept + this.#ready.length + this.#opening < POOL_SOCKETS
        )
            this.#connectionOpen();
    }

    #available(): number {
        return socketsCount(this.agent.freeSockets) + this.#ready.length;
    }

    #connectionOpen(): void {
        this.#opening += 1;
        void this.open().then(
            (socket) => {
                this.#opening -= 1;
                if (this.#closed) {
                    socket.destroy();
                    return;
                }
                this.#ready.push(socket);
                socket.once("close", () => {
                    const index = this.#ready.indexOf(socket);
                    if (index >= 0) this.#ready.splice(index, 1);
                });
                // Every request that wanted it may have gone meanwhile.
                setTimeout(() => {
                    if (this.#ready.includes(socket)) socket.destroy();
                }, POOL_IDLE_MS).unref();
                this.#pump();
            },
            (error: unknown) => {
                this.#opening -= 1;
                this.#waiting
                    .shift()
                    ?.failed(error instanceof Error ? error : new Error(String(error)));
                this.#pump();
            },
        );
    }
}

interface PoolTurn {
    readonly send: () => void;
    readonly failed: (error: Error) => void;
}

function socketsCount(sockets: NodeJS.ReadOnlyDict<Socket[]>): number {
    let count = 0;
    for (const list of Object.values(sockets))
        for (const socket of list ?? []) if (!socket.destroyed) count += 1;
    return count;
}

/**
 * Carries one plain `http://` request over a kept-alive connection to its
 * destination. A request that fails on a connection kept from before, with no
 * answer yet, is sent once more on a new one when it can be: the connection
 * may have been ended while it sat unused.
 */
function proxyPooledRequest(
    poolGet: (authority: string) => Pool,
    request: IncomingMessage,
    response: ServerResponse,
): void {
    let target: URL;
    try {
        target = new URL(request.url ?? "");
    } catch {
        response.writeHead(400).end();
        return;
    }
    if (target.protocol !== "http:") {
        response.writeHead(400).end();
        return;
    }
    const port = target.port || "80";
    const authority = `${target.hostname}:${port}`;
    const bodiless =
        request.headers["content-length"] === undefined &&
        request.headers["transfer-encoding"] === undefined;
    const replayable = bodiless && ["GET", "HEAD", "OPTIONS"].includes(request.method ?? "GET");
    const pool = poolGet(authority);
    const failed = (error: Error) => {
        if (!response.headersSent) response.writeHead(502);
        response.end(error.message);
    };
    const send = (again: boolean): void => {
        // The page gave up while it waited; the connection stays free.
        if (response.destroyed || response.writableFinished) return;
        let answered = false;
        const upstream = httpRequest(
            {
                agent: pool.agent,
                host: target.hostname.replace(/^\[(.*)\]$/u, "$1"),
                port: Number(port),
                headers: forwardedHeaders(request.headers),
                method: request.method,
                path: `${target.pathname}${target.search}`,
            },
            (upstreamResponse) => {
                answered = true;
                response.writeHead(
                    upstreamResponse.statusCode ?? 502,
                    forwardedHeaders(upstreamResponse.headers),
                );
                upstreamResponse.once("close", () => {
                    if (!upstreamResponse.complete) response.destroy();
                });
                upstreamResponse.pipe(response);
            },
        );
        upstream.once("error", (error) => {
            if (!answered && !again && replayable && upstream.reusedSocket) {
                queue(true);
                return;
            }
            failed(error);
        });
        response.once("close", () => {
            if (!response.writableFinished) upstream.destroy();
        });
        if (bodiless) {
            request.resume();
            upstream.end();
        } else {
            request.on("error", () => upstream.destroy());
            request.pipe(upstream);
        }
    };
    const queue = (again: boolean): void => {
        response.once(
            "close",
            pool.turn(() => send(again), failed),
        );
    };
    queue(false);
}

/**
 * Opens a tunnel holding a nested `CONNECT` to `authority`, resolving with the
 * stream into the destination.
 */
async function nestedOpen(
    openHttpProxy: (signal: AbortSignal) => Promise<Duplex>,
    authority: string,
    sockets: Set<Duplex>,
    nestedRefused: HappyAgentBrowserProxyOptions["nestedRefused"],
): Promise<Duplex> {
    const tunnel = await openHttpProxy(AbortSignal.timeout(10_000));
    sockets.add(tunnel);
    tunnel.once("close", () => sockets.delete(tunnel));
    tunnel.on("error", () => tunnel.destroy());
    return await new Promise<Duplex>((resolve, reject) => {
        const failed = (message: string) => {
            tunnel.destroy();
            reject(new Error(message));
        };
        const nested = httpRequest({
            agent: singleSocketAgent(tunnel),
            headers: { host: authority },
            method: "CONNECT",
            path: authority,
        });
        nested.once("connect", (answer, upstream, head) => {
            if (answer.statusCode !== 200) {
                const refused = () =>
                    failed(
                        `The agent's network could not open ${authority} (${String(answer.statusCode)}).`,
                    );
                if (!nestedRefused) {
                    refused();
                    return;
                }
                void nestedRefusalBodyRead(answer, upstream, head).then((body) => {
                    nestedRefused(answer.statusCode ?? 502, body);
                    refused();
                });
                return;
            }
            if (head.length > 0) upstream.unshift(head);
            resolve(upstream);
        });
        nested.once("response", (answer) => {
            answer.resume();
            failed(
                `The agent's network answered ${authority} without opening it (${String(answer.statusCode)}).`,
            );
        });
        nested.once("error", (error) =>
            failed(`The agent's network closed before opening ${authority} (${error.message}).`),
        );
        nested.end();
    });
}

/**
 * Reads the start of a refused nested `CONNECT`'s body, which may have come
 * with its headers or may still be on the way, then ends the tunnel it came
 * over. Whatever has arrived when it stops coming is what there is.
 */
function nestedRefusalBodyRead(
    answer: IncomingMessage,
    upstream: Duplex,
    head: Buffer,
): Promise<Buffer> {
    const declared = Number(answer.headers["content-length"]);
    const wanted = Math.min(
        Number.isSafeInteger(declared) && declared >= 0 ? declared : NESTED_REFUSAL_BODY_MAX,
        NESTED_REFUSAL_BODY_MAX,
    );
    return new Promise((resolve) => {
        const chunks: Buffer[] = [head];
        let length = head.length;
        let finished = false;
        const done = () => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            upstream.removeListener("data", received);
            upstream.destroy();
            resolve(Buffer.concat(chunks, length).subarray(0, wanted));
        };
        const received = (chunk: Buffer) => {
            chunks.push(chunk);
            length += chunk.length;
            if (length >= wanted) done();
        };
        const timer = setTimeout(done, NESTED_REFUSAL_BODY_MS);
        if (length >= wanted) {
            done();
            return;
        }
        upstream.on("data", received);
        upstream.once("end", done);
        upstream.once("close", done);
        upstream.resume();
    });
}

/** Notes why one tunnel to `authority` failed, stamped with when it was asked for. */
type TunnelFailureRecord = (authority: string, startedAt: number, message: string) => void;

/** `host:port` as Chromium names a tunnel target, from a page address. */
function tunnelAuthority(url: string): string | undefined {
    try {
        const parsed = new URL(url);
        const port =
            parsed.port ||
            (parsed.protocol === "https:" || parsed.protocol === "wss:" ? "443" : "80");
        return `${parsed.hostname}:${port}`;
    } catch {
        return undefined;
    }
}

/**
 * Carries bytes both ways between a browser socket and its tunneled upstream and
 * treats a failure on either side as an ordinary end of tunnel. Only one end of a
 * CONNECT tunnel needs to disappear for the relayed write to the other to fail,
 * which is normal browsing, not a proxy fault worth crashing over.
 *
 * A side that ends cleanly may still have bytes queued for the other — often the
 * tail of a response — so the other is ended, and destroyed only once those are
 * written. A side that fails or is torn down takes the other with it at once.
 */
export function relay(first: Duplex, second: Duplex): void {
    first.on("error", () => second.destroy());
    second.on("error", () => first.destroy());
    relayClose(first, second);
    relayClose(second, first);
    first.pipe(second);
    second.pipe(first);
}

/** How long a cleanly ended tunnel waits for its other side to take the rest. */
const RELAY_DRAIN_MS = 30_000;

function relayClose(from: Duplex, to: Duplex): void {
    from.once("close", () => {
        if (to.destroyed) return;
        if (from.errored || !from.readableEnded || to.writableFinished) {
            to.destroy();
            return;
        }
        // A peer that stops reading must not hold the socket forever.
        const timer = setTimeout(() => to.destroy(), RELAY_DRAIN_MS);
        timer.unref();
        to.once("finish", () => {
            clearTimeout(timer);
            to.destroy();
        });
        to.once("close", () => clearTimeout(timer));
        to.end();
    });
}

function proxyAuthorized(request: IncomingMessage, authorization: string): boolean {
    return request.headers["proxy-authorization"] === authorization;
}

function proxyAuthenticationRequired(response: ServerResponse): void {
    response.writeHead(407, {
        connection: "close",
        "proxy-authenticate": 'Basic realm="Happy"',
    });
    response.end();
}

function forwardedHeaders(headers: IncomingHttpHeaders): Record<string, string | string[]> {
    const forwarded: Record<string, string | string[]> = {};
    for (const [name, value] of Object.entries(headers)) {
        if (
            value === undefined ||
            name.toLowerCase() === "proxy-authorization" ||
            name.toLowerCase() === "proxy-connection" ||
            name.toLowerCase() === "proxy-authenticate"
        )
            continue;
        forwarded[name] = typeof value === "number" ? String(value) : value;
    }
    return forwarded;
}

function singleSocketAgent(socket: Duplex): Agent {
    const agent = new Agent({ keepAlive: false });
    agent.createConnection = () => socket as Socket;
    return agent;
}
