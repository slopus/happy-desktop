import { expect, it, vi } from "vitest";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { happyAgentProviderCredentialsApiCreate } from "./happyAgentProviderCredentials.js";
import { happyAgentProvidersStoreCreate } from "./happyAgentProvidersStore.js";
import { happyAgentTunnelsStoreCreate } from "./happyAgentTunnelsStore.js";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";

/* The custom provider dialog and the endpoint and tunnel forms opened from it
 * live in two stores and end together, however the dialog goes away. */

const TUNNEL = {
    id: "t1",
    name: "Home",
    status: "online",
    createdBy: { userId: "me" },
    access: { manage: true, use: true },
    routes: [],
};

async function storesCreate() {
    const posted: { path: string; body: unknown }[] = [];
    const request: HappyCloudRequest = async (method, path, body) => {
        if (method === "POST") {
            posted.push({ path, body });
            return { secret: { id: "s1", version: "v1" } };
        }
        if (path === "v0/tunnels") return { access: "manage", tunnels: [TUNNEL] };
        return { granted: ["secrets.own", "secrets.manage"] };
    };
    const tunnels = happyAgentTunnelsStoreCreate({ request });
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.configSet({ ...daemon.configGet(), privateCustomProviders: true });
    const providers = happyAgentProvidersStoreCreate({
        client: daemon.client,
        credentials: happyAgentProviderCredentialsApiCreate({
            endpoint: "http://127.0.0.1",
            token: "test",
            fetch: async () => Response.json({ granted: ["providers.own", "providers.manage"] }),
        }),
        customProviderEditorClosed: () => tunnels.providerFormsClose(),
    });
    // Something besides the dialog reads both, as Settings and its analytics do.
    providers.subscribe(() => undefined);
    tunnels.subscribe(() => undefined);
    await vi.waitFor(() => {
        expect(providers.get().customScopes).toEqual({ team: true, private: true });
        expect(tunnels.get().tunnels).toHaveLength(1);
    });
    return { posted, providers, tunnels };
}

it("an endpoint form opened for the team never makes one from a personal dialog", async () => {
    const { posted, providers, tunnels } = await storesCreate();
    const dialogLeave = providers.customProviderEditorSubscribe(() => undefined);
    providers.customProviderCreateOpen("team");
    tunnels.modelRouteAddOpen("t1", "team");
    tunnels.modelRouteAddNameUpdate("Ollama");
    tunnels.modelRouteAddAddressUpdate("http://127.0.0.1:11434");
    // Left by a link: nobody pressed Cancel.
    dialogLeave();
    expect(providers.get().customProviderEditor).toBeUndefined();
    expect(tunnels.get().modelRouteAdd).toBeUndefined();

    // Even one that is still open is refused, and nothing is sent.
    tunnels.modelRouteAddOpen("t1", "team");
    tunnels.modelRouteAddNameUpdate("Ollama");
    tunnels.modelRouteAddAddressUpdate("http://127.0.0.1:11434");
    expect(await tunnels.modelRouteCreate("me")).toBeUndefined();
    expect(posted).toEqual([]);
    expect(tunnels.get().modelRouteAdd).toBeUndefined();
});

it("closing the dialog closes the tunnel being added from it", async () => {
    const { providers, tunnels } = await storesCreate();
    providers.customProviderCreateOpen("private");
    tunnels.tunnelAddOpen();
    providers.customProviderEditorClose();
    expect(tunnels.get().tunnelAdd).toBeUndefined();
});
