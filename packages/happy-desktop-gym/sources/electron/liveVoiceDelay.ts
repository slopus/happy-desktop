import { connect, createServer, type Server, type Socket } from "node:net";

/** Delay both directions of the desktop-to-host loopback stream. The host
 * still routes its connection to the remote daemon over real Tailcat. */
export async function socketDelayInsert(
    endpoint: string,
    options: { readonly roundTripMs: number; readonly jitterMs: number },
): Promise<{ endpoint: string; stop(): Promise<void>; readonly chunks: () => number }> {
    const direct = new URL(endpoint);
    if (
        direct.protocol !== "http:" ||
        direct.hostname !== "127.0.0.1" ||
        !direct.port ||
        direct.origin !== endpoint
    )
        throw new Error("The delay fixture requires a loopback Agent");
    let chunks = 0;
    const sockets = new Set<Socket>();
    const oneWay = () =>
        Math.max(0, options.roundTripMs / 2 + (Math.random() - 0.5) * options.jitterMs);
    /**
     * Forwards `from` to `to` through one queue: each chunk waits for its own
     * delay but never overtakes the chunk before it. Separate timers per chunk
     * would let chunks due at the same moment fire out of order.
     */
    const delayed = (from: Socket, to: Socket) => {
        const queue: { at: number; chunk: Buffer | null }[] = [];
        let timer: ReturnType<typeof setTimeout> | undefined;
        const pump = () => {
            timer = undefined;
            while (queue.length > 0 && queue[0]!.at <= Date.now()) {
                const { chunk } = queue.shift()!;
                if (to.destroyed) continue;
                if (chunk === null) to.end();
                else to.write(chunk);
            }
            if (queue.length > 0) timer = setTimeout(pump, queue[0]!.at - Date.now());
        };
        const enqueue = (chunk: Buffer | null) => {
            const previous = queue.at(-1)?.at ?? 0;
            queue.push({ at: Math.max(Date.now() + oneWay(), previous), chunk });
            if (timer === undefined) timer = setTimeout(pump, queue[0]!.at - Date.now());
        };
        from.on("close", () => {
            if (from.destroyed && !from.readableEnded) {
                clearTimeout(timer);
                queue.length = 0;
            }
        });
        from.on("data", (chunk: Buffer) => {
            chunks++;
            enqueue(chunk);
        });
        from.on("end", () => enqueue(null));
    };
    const server: Server = createServer({ allowHalfOpen: true }, (client) => {
        const upstream = connect({
            host: direct.hostname,
            port: Number(direct.port),
            allowHalfOpen: true,
        });
        for (const socket of [client, upstream]) {
            sockets.add(socket);
            socket.on("close", () => sockets.delete(socket));
            socket.on("error", () => {
                client.destroy();
                upstream.destroy();
            });
        }
        delayed(client, upstream);
        delayed(upstream, client);
    });
    await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => resolve());
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("The delay listener has no port");
    return {
        endpoint: `http://127.0.0.1:${address.port}`,
        chunks: () => chunks,
        async stop() {
            for (const socket of sockets) socket.destroy();
            await new Promise<void>((resolve) => server.close(() => resolve()));
        },
    };
}
