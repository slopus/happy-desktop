import { happyAgentRendererUtilityServerCreate } from "./happyAgentRendererUtilityServer";
import {
    rendererUtilityOriginArgument,
    type RendererUtilityInput,
} from "../shared/happyAgentRendererUtilityContract";

const port = process.parentPort;
if (!port) throw new Error("Happy Agent transport requires an Electron utility parent.");
const parent = port;
function fatal(error: unknown): void {
    // Let the last stack trace drain before exit, even during startup.
    const text = error instanceof Error ? (error.stack ?? error.message) : "Transport failed";
    setTimeout(() => process.exit(1), 500).unref();
    process.stderr.write(`${text}\n`, () => process.exit(1));
}
const debug = process.argv.includes("--happy-agent-transport-debug");
const origin = process.argv
    .find((argument) => argument.startsWith(rendererUtilityOriginArgument))
    ?.slice(rendererUtilityOriginArgument.length);
void happyAgentRendererUtilityServerCreate(
    (message) => parent.postMessage(message),
    debug,
    origin,
).then((server) => {
    // Independent of server traffic. Slow or idle streams are healthy.
    setInterval(() => parent.postMessage({ type: "heartbeat" }), 5_000).unref();
    parent.on("message", (event) => {
        // This is a private Electron process channel, not renderer IPC.
        void server.receive(event.data as RendererUtilityInput).catch(fatal);
    });
    console.info("Happy Agent HTTP transport ready");
    parent.postMessage({
        type: "ready",
        port: server.port,
        username: server.username,
        password: server.password,
    });
}, fatal);
