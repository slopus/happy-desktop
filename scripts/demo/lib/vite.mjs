import { readFile } from "node:fs/promises";
import { viteTestServer } from "../../../packages/happy-desktop-gym/sources/electron/viteTestServer.ts";
import { resolve } from "node:path";
import { loadConfigFromFile } from "vite";
import { agentTestClientBuild } from "../../../packages/happy-desktop-gym/sources/electron/agentTestBuild.ts";
import { browserLocalHappyAgentPlugin } from "../../../packages/happy-desktop-electron/sources/main/browserDevServer.ts";

// Use the recording mirror's renderer config, replacing only the local browser
// connector. No production build imports this launcher or its TCP client.
const mode = process.env.NODE_ENV === "production" ? "production" : "development";
const loaded = await loadConfigFromFile({ command: "serve", mode }, resolve("vite.config.ts"));
if (!loaded) throw new Error("The recording renderer has no Vite configuration");
const { HappyAgentDaemonClient } = await agentTestClientBuild(
    resolve(import.meta.dirname, "../../../packages/happy-desktop-electron"),
);
const bridge = browserLocalHappyAgentPlugin({
    async connect() {
        const endpoint =
            process.env.HAPPY_DEMO_AGENT_ENDPOINT ??
            (await readFile(process.env.HAPPY_DEMO_AGENT_ADDRESS, "utf8")).trim();
        const token = (await readFile(process.env.HAPPY_AGENT_SERVER_TOKEN_PATH, "utf8")).trim();
        if (!token) throw new Error("The recording Agent has no token");
        process.env.HAPPY_DESKTOP_GYM_AGENT_ENDPOINT = endpoint;
        const client = new HappyAgentDaemonClient({ socketPath: endpoint, token });
        const health = await client.health(AbortSignal.timeout(5000));
        if (!health.ready) throw new Error("The recording Agent is not ready");
        return { client, version: health.version.daemon, close() {} };
    },
});
const plugins = loaded.config.plugins.map((plugin) =>
    plugin?.name === bridge.name ? bridge : plugin,
);
if (!plugins.includes(bridge)) throw new Error("The recording renderer has no Agent bridge");
const server = await viteTestServer({ ...loaded.config, mode, plugins }, "127.0.0.1");
server.printUrls();
