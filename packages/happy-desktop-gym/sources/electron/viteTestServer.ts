import { once } from "node:events";
import { createServer as reserve } from "node:net";
import { createServer, type InlineConfig, type ViteDevServer } from "vite";

/** Vite treats port zero as its default port. Its local bridge checks the
 * configured origin before listen, so reserve a port through configuration and
 * retry the entire server if the port is taken during handoff. */
export async function viteTestServer(
    config: InlineConfig,
    host: "127.0.0.1" | "localhost",
): Promise<ViteDevServer> {
    for (let attempt = 0; ; attempt++) {
        const listener = reserve();
        listener.listen(0, host);
        await once(listener, "listening");
        let server: ViteDevServer;
        try {
            const address = listener.address();
            if (!address || typeof address === "string") throw new Error("Missing Vite port");
            server = await createServer({
                ...config,
                configFile: false,
                server: { ...config.server, host, port: address.port, strictPort: true },
            });
        } finally {
            await new Promise<void>((done) => listener.close(() => done()));
        }
        try {
            await server.listen();
            return server;
        } catch (error) {
            await server.close();
            if (attempt > 2 || !/EADDRINUSE|already in use/u.test(String(error))) throw error;
        }
    }
}
