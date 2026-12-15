import { once } from "node:events";
import type { RequestOptions, Server } from "node:http";
import type { TcpNetConnectOpts } from "node:net";
import { vi } from "vitest";

/** The production client takes a local socket path. At the fixture boundary
 * only, give its HTTP, CONNECT and WebSocket dials a real TCP destination. */
function address(endpoint: string) {
    const url = new URL(endpoint);
    if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port)
        throw new Error(`Expected a loopback test agent, got ${endpoint}`);
    return { host: url.hostname, port: Number(url.port) };
}

vi.mock("node:http", async (original) => {
    const http = await original<typeof import("node:http")>();
    return {
        ...http,
        request: new Proxy(http.request, {
            apply(target, context, args: [RequestOptions | URL | string, ...unknown[]]) {
                const options = args[0];
                if (typeof options === "object" && "socketPath" in options && options.socketPath) {
                    const { socketPath, ...rest } = options;
                    args[0] = { ...rest, ...address(socketPath) };
                }
                return Reflect.apply(target, context, args);
            },
        }),
    };
});

vi.mock("node:net", async (original) => {
    const net = await original<typeof import("node:net")>();
    return {
        ...net,
        connect(target: string | TcpNetConnectOpts, callback?: () => void) {
            return net.connect(typeof target === "string" ? address(target) : target, callback);
        },
    };
});

/** The owner closes the server alongside any upgraded connections. */
export async function loopbackAgentListen(server: Server): Promise<string> {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const local = server.address();
    if (!local || typeof local === "string") throw new Error("Missing loopback test address");
    return `http://127.0.0.1:${local.port}`;
}
