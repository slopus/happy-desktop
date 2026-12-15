/**
 * Serves the built renderer (`dist/renderer`) with the browser development bridge in front of it,
 * so an ordinary browser runs the production renderer against one exact daemon
 * from the session-speed gym’s private daemon manifest.
 */
import "../../../scripts/test-scratch.mjs";
import { createReadStream } from "node:fs";
import { once } from "node:events";
import { readFile, stat, writeFile, rename } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize } from "node:path";

import { agentTestClientBuild } from "../../happy-desktop-gym/sources/electron/agentTestBuild.js";
import { perfDaemonRead } from "../../happy-desktop-gym/perf/perfDaemon.js";
import { browserLocalHappyAgentPlugin } from "../sources/main/browserDevServer";

type Middleware = (request: IncomingMessage, response: ServerResponse, next: () => void) => void;

const scratch = process.env.PERF_SCRATCH;
if (!scratch) throw new Error("PERF_SCRATCH is required");
const { HappyAgentDaemonClient }: typeof import("../sources/main/happyAgentDaemonClient") =
    await agentTestClientBuild(join(import.meta.dirname, ".."));
const host = "127.0.0.1";
const root = process.env.PERF_RENDERER_DIR ?? join(import.meta.dirname, "..", "dist", "renderer");
const desktopConfigPath = process.env.PERF_DESKTOP_CONFIG;
const middlewares: Middleware[] = [];
const server = createServer((request, response) => {
    let index = 0;
    const next = (): void => {
        const middleware = middlewares[index++];
        if (middleware === undefined) {
            void serveStatic(request, response);
            return;
        }
        middleware(request, response, next);
    };
    next();
});
server.listen(0, host);
await once(server, "listening");
const address = server.address();
if (!address || typeof address === "string") throw new Error("Expected a TCP web address");
const { port } = address;
const plugin = browserLocalHappyAgentPlugin({
    ...(desktopConfigPath === undefined ? {} : { desktopConfigPath }),
    async connect() {
        const { endpoint, token } = await perfDaemonRead(scratch);
        process.env.HAPPY_DESKTOP_GYM_AGENT_ENDPOINT = endpoint;
        const client = new HappyAgentDaemonClient({ socketPath: endpoint, token });
        const health = await client.health();
        if (!health.ready) throw new Error("The performance daemon is not ready");
        return { client, version: health.version.daemon, close() {} };
    },
});
(plugin.configureServer as (server: unknown) => void)({
    config: { server: { host, port } },
    httpServer: server,
    middlewares: { use: (middleware: Middleware) => middlewares.push(middleware) },
});

const types: Record<string, string> = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "text/javascript",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ttf": "font/ttf",
    ".wasm": "application/wasm",
    ".woff2": "font/woff2",
};

async function serveStatic(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = new URL(request.url ?? "/", `http://${host}`);
    let path = normalize(join(root, decodeURIComponent(url.pathname)));
    if (!path.startsWith(root)) {
        response.writeHead(403).end();
        return;
    }
    const info = await stat(path).catch(() => undefined);
    if (info === undefined || info.isDirectory()) path = join(root, "index.html");
    if (path.endsWith("index.html")) {
        const html = (await readFile(path, "utf8")).replace(
            "<head>",
            '<head><meta name="happy-browser-local" content="1">',
        );
        response.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" });
        response.end(html);
        return;
    }
    response.writeHead(200, {
        "cache-control": "max-age=31536000, immutable",
        "content-type": types[extname(path)] ?? "application/octet-stream",
    });
    createReadStream(path).pipe(response);
}

const url = `http://${host}:${String(port)}/`;
const ready = join(scratch, "web.url");
await writeFile(`${ready}.new`, url, { mode: 0o600 });
await rename(`${ready}.new`, ready);
console.log(`perf web at ${url}`);
for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
        server.close();
        server.closeAllConnections();
    });
