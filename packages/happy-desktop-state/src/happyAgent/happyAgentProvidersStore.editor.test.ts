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

const KEY = "sk-typed-by-the-person";
/** The provider as the server answers it once it goes through the tunnel. */
const SAVED = {
    providerId: "private_1",
    type: "openai_compatible",
    protocol: "openai_chat",
    name: "Home",
    baseUrl: null,
    tunnelRoute: {
        secretId: "s1",
        path: "/v1",
        status: "ready",
        name: "Ollama",
        upstream: { scheme: "http", host: "127.0.0.1", port: 11434 },
        tunnel: { id: "t1", name: "Home", status: "online" },
    },
    promptCacheKey: false,
    models: [],
    credentials: "available",
};
const INPUT = {
    name: "Home",
    tunnelRoute: { secretId: "s1", path: "/v1" },
    protocol: "openai_chat",
    promptCacheKey: false,
    models: [],
} as const;

async function storesCreate(options: { readonly refuse?: boolean } = {}) {
    const answers = { refuse: options.refuse === true };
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
            fetch: async (_url, init) => {
                if (init?.method !== "PUT")
                    return Response.json({ granted: ["providers.own", "providers.manage"] });
                return answers.refuse
                    ? Response.json({ error: { message: "Refused." } }, { status: 400 })
                    : Response.json(SAVED);
            },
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
    /** Everything either store holds, to look for a key in. */
    const held = (): string => JSON.stringify([providers.get(), tunnels.get()]);
    return { answers, held, posted, providers, tunnels };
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

it("a key typed is kept through a refused save, and gone after a tunnel save", async () => {
    const { answers, held, providers, tunnels } = await storesCreate({ refuse: true });
    providers.customProviderCreateOpen("private", {
        baseUrl: "https://llm.example.com/v1",
        apiKey: KEY,
    });
    providers.customProviderSave("", INPUT);
    await vi.waitFor(() =>
        expect(providers.get().customProviderEditor?.error?.message).toBe("Refused."),
    );
    expect(providers.get().customProviderEditor?.prefill?.apiKey).toBe(KEY);

    tunnels.modelRouteAddOpen("t1", "me");
    tunnels.modelRouteAddKeyUpdate(KEY);
    tunnels.modelRouteAddNameUpdate("Ollama");
    tunnels.modelRouteAddAddressUpdate("http://127.0.0.1:11434");
    expect(await tunnels.modelRouteCreate("me")).toEqual({ secretId: "s1", path: "" });
    answers.refuse = false;
    providers.customProviderSave("", INPUT);
    await vi.waitFor(() => expect(providers.get().customProviderEditor?.definition).toBeDefined());
    expect(held()).not.toContain(KEY);
});

it("no key typed outlives the dialog", async () => {
    const { held, providers, tunnels } = await storesCreate();
    const dialogLeave = providers.customProviderEditorSubscribe(() => undefined);
    providers.customProviderCreateOpen("private", {
        baseUrl: "https://llm.example.com/v1",
        apiKey: KEY,
    });
    tunnels.modelRouteAddOpen("t1", "me");
    tunnels.modelRouteAddKeyUpdate(KEY);
    expect(held()).toContain(KEY);
    dialogLeave();
    expect(held()).not.toContain(KEY);
});
