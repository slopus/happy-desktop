import { Agent, type AgentConnectOpts } from "agent-base";
import { HttpProxyAgent } from "http-proxy-agent";
import { HttpsProxyAgent } from "https-proxy-agent";
import { SocksProxyAgent } from "socks-proxy-agent";
import { globalAgent as httpAgent, type ClientRequest } from "node:http";
import { globalAgent as httpsAgent } from "node:https";
import type { RendererNetworkFailure } from "../shared/happyAgentRendererUtilityContract";

export interface HappyCloudNetwork {
    resolveProxy(url: string): Promise<string | undefined>;
    report(reason: RendererNetworkFailure): void;
}

/**
 * Ask Chromium for each request's route, including system bypass and PAC rules.
 * Keep the streaming sockets in Node: six long-lived HTTP/1 streams would
 * otherwise starve unrelated requests to the same server in Chromium.
 */
export class HappyCloudAgent extends Agent {
    constructor(
        private readonly network: Pick<HappyCloudNetwork, "resolveProxy">,
        private readonly target: URL,
        private readonly signal: AbortSignal,
    ) {
        super();
    }

    override async connect(request: ClientRequest, options: AgentConnectOpts) {
        const routes = await this.network.resolveProxy(this.target.href);
        if (!routes) throw new CloudRouteError("Cloud proxy lookup failed");
        // Only fall through before a socket has been handed to the request.
        // Never replay a mutation, or add DIRECT to the list Chromium returned.
        for (const entry of routes.split(";")) {
            this.signal.throwIfAborted();
            if (request.destroyed) throw new Error("Cloud request canceled.");
            const route = entry.trim();
            if (route === "DIRECT") return options.secureEndpoint ? httpsAgent : httpAgent;
            const [kind, address] = route.split(/\s+/u);
            if (!address) continue;
            // A proxy can accept TCP and never answer CONNECT. Bound only the
            // handshake, leaving long-running event streams free to stay idle.
            const handshake = new AbortController();
            const abort = () => handshake.abort();
            const timer = setTimeout(abort, 10_000);
            this.signal.addEventListener("abort", abort, { once: true });
            const socketOptions = { signal: handshake.signal };
            try {
                if (kind === "PROXY" || kind === "HTTPS") {
                    const url = `${kind === "HTTPS" ? "https" : "http"}://${address}`;
                    const proxy: Agent = options.secureEndpoint
                        ? new HttpsProxyAgent(url, socketOptions)
                        : new HttpProxyAgent(url, socketOptions);
                    return await proxy.connect(request, options);
                }
                if (kind === "SOCKS" || kind === "SOCKS4" || kind === "SOCKS5") {
                    // Chromium resolves SOCKS5 destinations at the proxy.
                    const scheme = kind === "SOCKS5" ? "socks5h" : "socks4";
                    const proxy = new SocksProxyAgent(`${scheme}://${address}`, { socketOptions });
                    return await proxy.connect(request, options);
                }
            } catch {
                // A PAC may supply a second proxy if the first is down.
            } finally {
                this.signal.removeEventListener("abort", abort);
                clearTimeout(timer);
            }
        }
        throw new CloudRouteError("Cloud proxy connection failed");
    }
}

class CloudRouteError extends Error {
    constructor(readonly reason: RendererNetworkFailure) {
        super(reason);
    }
}

export function cloudNetworkFailure(error: NodeJS.ErrnoException): RendererNetworkFailure {
    if (error instanceof CloudRouteError) return error.reason;
    const code = error.code ?? "";
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "Cloud DNS lookup failed";
    if (code === "ETIMEDOUT") return "Cloud connection timed out";
    if (code.includes("CERT") || code.startsWith("UNABLE_TO_VERIFY"))
        return "Cloud TLS verification failed";
    return "Cloud connection failed";
}
