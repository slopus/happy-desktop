import { expect, it, vi } from "vitest";
import { UserError } from "../types.js";
import {
    happyAgentCloudProvidersApiCreate,
    type HappyAgentCloudConnection,
    type HappyAgentCloudProvidersApi,
    type HappyAgentCloudSignIn,
} from "./happyAgentCloudProviders.js";
import {
    happyAgentCloudProviderAddFlows,
    happyAgentCloudProviderAddOptions,
    happyAgentCloudProvidersStoreCreate,
} from "./happyAgentCloudProvidersStore.js";

/* Adding is one page: the way, whose it is, where it is kept (a provider
 * already listed, or a new one), its name and the key or sign-in, all sent
 * together. The list shows whose providers the reader picks, the team's first. */

function connection(
    id: string,
    name: string,
    scope: "team" | "private",
): HappyAgentCloudConnection {
    return {
        id,
        name,
        scope,
        vendors: [],
        models: [],
        enabled: false,
        credentialCount: 0,
        credentials: [],
    };
}

const CONNECTIONS: readonly HappyAgentCloudConnection[] = [
    connection("openai", "OpenAI", "team"),
    connection("p-team", "Prod pool", "team"),
    connection("private", "My account", "private"),
    connection("p-mine", "Side projects", "private"),
];

const SUCCEEDED: HappyAgentCloudSignIn = {
    id: "op-1",
    status: "succeeded",
    authorization: null,
    error: null,
    credentialId: "c-signed",
};

function apiCreate(overrides: Partial<HappyAgentCloudProvidersApi> = {}) {
    const calls: string[] = [];
    const api: HappyAgentCloudProvidersApi = {
        pluginProviderSave: vi.fn(),
        providersRead: vi.fn(async () => ({ connections: CONNECTIONS })),
        credentialAdd: vi.fn(async (connectionId: string, input) => {
            calls.push(`add ${connectionId} ${input.vendor} ${input.label}`);
            return { duplicate: false, credentialId: "c-new" };
        }),
        credentialEnabledUpdate: async () => undefined,
        credentialOrderSave: async () => undefined,
        credentialMove: async () => undefined,
        credentialRemove: async () => undefined,
        connectionRename: async () => undefined,
        connectionRemove: vi.fn(() => Promise.resolve()),
        connectionCreate: vi.fn(async (name: string, scope) => {
            calls.push(`create ${scope} ${name}`);
            return { id: "p-new" };
        }),
        credentialLabelUpdate: async (connectionId, credentialId, label) => {
            calls.push(`label ${connectionId} ${credentialId} ${label}`);
        },
        credentialConnectionUpdate: async (connectionId, credentialId, change) => {
            calls.push(`connection ${connectionId} ${credentialId} ${JSON.stringify(change)}`);
        },
        bedrockRegionSave: async () => undefined,
        permissionsRead: async () => new Set(["providers.own", "providers.manage"]),
        signInsRead: async () => ({ clis: new Set(["codex" as const]), loopbacks: new Map() }),
        signInRead: async () => null,
        signInStart: async (cli, target) => {
            calls.push(`sign-in ${cli} ${JSON.stringify(target)}`);
            return SUCCEEDED;
        },
        signInCodeSubmit: async () => null,
        signInCallbackSubmit: async () => null,
        signInCancel: async () => undefined,
        ...overrides,
    };
    return { api, calls };
}

async function storeRead(api: HappyAgentCloudProvidersApi) {
    const store = happyAgentCloudProvidersStoreCreate({ api });
    store.subscribe(() => undefined);
    await vi.waitFor(() => {
        expect(store.get().loading).toBe(false);
        expect(store.get().teamAllowed).toBe(true);
        expect(store.get().signIns.has("codex")).toBe(true);
    });
    return store;
}

it("offers a flow's own default first, then the named providers of the same scope", () => {
    const key = { kind: "apiKey", vendor: "anthropic" } as const;
    expect(happyAgentCloudProviderAddOptions(CONNECTIONS, key, "team")).toEqual([
        { connectionId: "anthropic", name: "Anthropic" },
        { connectionId: "p-team", name: "Prod pool" },
    ]);
    expect(happyAgentCloudProviderAddOptions(CONNECTIONS, { kind: "chatgpt" }, "private")).toEqual([
        { connectionId: "private", name: "My account" },
        { connectionId: "p-mine", name: "Side projects" },
    ]);
    // Bedrock keys run only in the team's own Bedrock connection.
    expect(
        happyAgentCloudProviderAddOptions(
            CONNECTIONS,
            { kind: "apiKey", vendor: "bedrock" },
            "team",
        ),
    ).toEqual([{ connectionId: "bedrock", name: "Amazon Bedrock" }]);
});

it("takes the way, the name, where it goes and the key on one page", async () => {
    const { api, calls } = apiCreate();
    const store = await storeRead(api);
    store.addOpen({ to: "team" });
    // ChatGPT's sign-in comes first where the server offers it.
    expect(store.get().add).toMatchObject({
        flow: { kind: "chatgpt" },
        to: "team",
        label: "",
        destination: { kind: "existing", connectionId: "codex" },
        phase: "idle",
    });

    store.addFlowSelect({ kind: "apiKey", vendor: "openai" });
    expect(store.get().add?.destination).toEqual({ kind: "existing", connectionId: "openai" });
    store.addLabelUpdate("Prod key");
    // A provider of the reader's own is not where a team key goes.
    store.addDestinationSelect("p-mine");
    expect(store.get().add?.destination).toEqual({ kind: "existing", connectionId: "openai" });
    store.addDestinationSelect("p-team");
    // Nothing is sent without a key.
    store.apiKeySubmit("  ");
    expect(calls).toEqual([]);

    store.apiKeySubmit(" sk-live ");
    await vi.waitFor(() => expect(store.get().add?.phase).toBe("done"));
    expect(store.get().add?.done).toBe("API key added");
    expect(calls).toEqual(["add p-team openai Prod key"]);
    store[Symbol.dispose]();
});

it("creates a new provider once, even when its first key is refused", async () => {
    let refused = false;
    const { api, calls } = apiCreate({
        credentialAdd: async (connectionId, input) => {
            if (!refused) {
                refused = true;
                throw new UserError("Anthropic didn't accept this key.", "invalid");
            }
            calls.push(`add ${connectionId} ${input.vendor} ${input.label}`);
            return { duplicate: false, credentialId: "c-new" };
        },
    });
    const store = await storeRead(api);
    store.addOpen({ to: "private" });
    store.addFlowSelect({ kind: "apiKey", vendor: "anthropic" });
    store.addDestinationNewSelect();
    // A new provider needs a name first.
    store.apiKeySubmit("sk-ant-early");
    expect(store.get().add?.phase).toBe("idle");
    expect(calls).toEqual([]);
    store.addDestinationNameUpdate("Research");

    store.apiKeySubmit("sk-ant-bad");
    await vi.waitFor(() => expect(store.get().add?.error?.title).toBe("Couldn't add the key"));
    store.apiKeySubmit("sk-ant-good");
    await vi.waitFor(() => expect(store.get().add?.phase).toBe("done"));
    expect(calls).toEqual(["create private Research", "add p-new anthropic Anthropic API key"]);
    store[Symbol.dispose]();
});

it("says the provider wasn't created when the server refuses its name", async () => {
    const { api } = apiCreate({
        connectionCreate: async () => {
            throw new UserError("A provider by that name exists.", "conflict");
        },
    });
    const store = await storeRead(api);
    store.addOpen({ to: "team" });
    store.addFlowSelect({ kind: "apiKey", vendor: "openai" });
    store.addDestinationNewSelect();
    store.addDestinationNameUpdate("Prod pool");
    store.apiKeySubmit("sk-live");
    await vi.waitFor(() =>
        expect(store.get().add?.error).toEqual({
            title: "Couldn't create the provider",
            message: "A provider by that name exists.",
        }),
    );
    expect(api.credentialAdd).not.toHaveBeenCalled();
    store[Symbol.dispose]();
});

it("signs in to where the person picked and gives it the name they typed", async () => {
    const { api, calls } = apiCreate();
    const store = await storeRead(api);
    store.addOpen({ to: "team" });
    store.addLabelUpdate("Steve's Pro");
    store.addDestinationSelect("p-team");
    store.signInStart();
    await vi.waitFor(() => expect(store.get().add?.phase).toBe("done"));
    expect(store.get().add?.done).toBe("ChatGPT connected");
    expect(calls).toEqual([
        'sign-in codex {"providerId":"p-team"}',
        "label p-team c-signed Steve's Pro",
    ]);
    store[Symbol.dispose]();
});

it("keeps a sign-in to the reader's own account and the account's own name", async () => {
    const { api, calls } = apiCreate();
    const store = await storeRead(api);
    store.addOpen({ to: "private" });
    store.signInStart();
    await vi.waitFor(() => expect(store.get().add?.phase).toBe("done"));
    expect(calls).toEqual(['sign-in codex {"scope":"private"}']);
    store[Symbol.dispose]();
});

it("opens a link's way with its default place, and closes", async () => {
    const store = await storeRead(apiCreate().api);
    store.addOpen({ flow: { kind: "apiKey", vendor: "grok" }, to: "team" });
    expect(store.get().add).toMatchObject({
        flow: { kind: "apiKey", vendor: "grok" },
        destination: { kind: "existing", connectionId: "grok" },
        phase: "idle",
    });
    store.addClose();
    expect(store.get().add).toBeUndefined();
    store[Symbol.dispose]();
});

it("moves to the other scope's default when the scope changes", async () => {
    const store = await storeRead(apiCreate().api);
    store.addOpen({ to: "team", connectionId: "p-team" });
    store.addFlowSelect({ kind: "apiKey", vendor: "openai" });
    expect(store.get().add?.destination).toEqual({ kind: "existing", connectionId: "p-team" });
    store.addScopeUpdate("private");
    expect(store.get().add).toMatchObject({
        to: "private",
        destination: { kind: "existing", connectionId: "private" },
    });
    // Bedrock is kept for the team only, and picking it never moves a personal add there.
    store.addFlowSelect({ kind: "apiKey", vendor: "bedrock" });
    expect(store.get().add).toMatchObject({
        flow: { kind: "apiKey", vendor: "openai" },
        to: "private",
        destination: { kind: "existing", connectionId: "private" },
    });
    store.addScopeUpdate("team");
    store.addFlowSelect({ kind: "apiKey", vendor: "bedrock" });
    expect(store.get().add).toMatchObject({
        flow: { kind: "apiKey", vendor: "bedrock" },
        to: "team",
        destination: { kind: "existing", connectionId: "bedrock" },
    });
    store.addDestinationNewSelect();
    expect(store.get().add?.destination.kind).toBe("existing");
    store[Symbol.dispose]();
});

it("offers only the ways this server, role and scope can add", async () => {
    const store = await storeRead(apiCreate().api);
    // No Claude sign-in or setup token here; Bedrock only for the team's, for those who manage it.
    const personal = [
        { kind: "chatgpt" },
        { kind: "apiKey", vendor: "openai" },
        { kind: "apiKey", vendor: "anthropic" },
        { kind: "apiKey", vendor: "grok" },
    ];
    store.addOpen({ to: "private" });
    expect(happyAgentCloudProviderAddFlows(store.get())).toEqual(personal);
    store.addOpen({ to: "team" });
    expect(happyAgentCloudProviderAddFlows(store.get())).toEqual([
        ...personal,
        { kind: "apiKey", vendor: "bedrock" },
    ]);
    store[Symbol.dispose]();
});

it("sends a key to its own endpoint with its auth and headers", async () => {
    const { api } = apiCreate({
        providersRead: vi.fn(async () => ({
            connections: CONNECTIONS,
            capabilities: {
                claudeSetupToken: true,
                claudeSignIn: false,
                credentialEndpoints: true,
                endpointImages: false,
                credentialOrder: false,
                credentialMove: false,
                geminiApiKey: false,
                grokSignIn: false,
            },
        })),
    });
    const store = await storeRead(api);
    await vi.waitFor(() => expect(store.get().endpoints).toBe(true));
    store.addOpen({ flow: { kind: "apiKey", vendor: "anthropic" }, to: "team" });
    store.addEndpointUpdate(" https://llm-proxy.example.com/v1 ");
    store.addAuthUpdate("bearer");
    // Signing needs a key, and a named header needs its value.
    store.apiKeySubmit("");
    store.apiKeySubmit("sk-proxy", { headers: [{ name: "X-Org", value: "" }] });
    expect(api.credentialAdd).not.toHaveBeenCalled();
    store.apiKeySubmit(" sk-proxy ", { headers: [{ name: "X-Org", value: "acme" }] });
    await vi.waitFor(() => expect(store.get().add?.phase).toBe("done"));
    expect(api.credentialAdd).toHaveBeenCalledWith("anthropic", {
        vendor: "anthropic",
        kind: "api_key",
        secret: "sk-proxy",
        baseUrl: "https://llm-proxy.example.com/v1",
        auth: "bearer",
        headers: [{ name: "X-Org", value: "acme" }],
        label: "Anthropic API key",
    });
    store[Symbol.dispose]();
});

it("sends no key to an endpoint that takes none", async () => {
    const { api } = apiCreate({
        providersRead: vi.fn(async () => ({
            connections: CONNECTIONS,
            capabilities: {
                claudeSetupToken: true,
                claudeSignIn: false,
                credentialEndpoints: true,
                endpointImages: false,
                credentialOrder: false,
                credentialMove: false,
                geminiApiKey: false,
                grokSignIn: false,
            },
        })),
    });
    const store = await storeRead(api);
    await vi.waitFor(() => expect(store.get().endpoints).toBe(true));
    store.addOpen({ flow: { kind: "apiKey", vendor: "openai" }, to: "team" });
    // Without an endpoint of its own, a key always signs as its vendor's does.
    store.addAuthUpdate("none");
    store.apiKeySubmit("");
    expect(api.credentialAdd).not.toHaveBeenCalled();
    store.addEndpointUpdate("https://llm-proxy.example.com/v1");
    store.apiKeySubmit("");
    await vi.waitFor(() => expect(store.get().add?.phase).toBe("done"));
    expect(api.credentialAdd).toHaveBeenCalledWith("openai", {
        vendor: "openai",
        kind: "api_key",
        secret: "",
        baseUrl: "https://llm-proxy.example.com/v1",
        auth: "none",
        label: "OpenAI API key",
    });
    // A setup token always runs on Claude itself.
    store.addOpen({ flow: { kind: "claude", setupToken: true }, to: "team" });
    store.addEndpointUpdate("https://llm-proxy.example.com");
    store.addAuthUpdate("none");
    expect(store.get().add).toMatchObject({ endpoint: "", auth: "default" });
    store[Symbol.dispose]();
});

it("offers no endpoint where the server takes none", async () => {
    const { api } = apiCreate();
    const store = await storeRead(api);
    store.addOpen({ flow: { kind: "apiKey", vendor: "openai" }, to: "team" });
    store.addEndpointUpdate("https://llm-proxy.example.com");
    expect(store.get().add?.endpoint).toBe("");
    store.apiKeySubmit("");
    expect(api.credentialAdd).not.toHaveBeenCalled();
    store[Symbol.dispose]();
});

it("creates a named provider and reads a sign-in's stored credential", async () => {
    const request = vi.fn(
        async (_method: string, path: string): Promise<unknown> =>
            path === "v0/cloud/providers"
                ? { provider: { id: "p-new", name: "Research", scope: "team" } }
                : {
                      providerCli: {
                          operation: {
                              id: "op-1",
                              kind: "sign_in",
                              status: "succeeded",
                              credentialId: "c-signed",
                          },
                      },
                  },
    );
    const api = happyAgentCloudProvidersApiCreate(request);
    expect(await api.connectionCreate("Research", "team")).toEqual({ id: "p-new" });
    expect((await api.signInRead("codex"))?.credentialId).toBe("c-signed");
    expect(request.mock.calls[0]).toEqual([
        "POST",
        "v0/cloud/providers",
        { name: "Research", scope: "team" },
    ]);
});

it("says an OpenAI key's own endpoint makes images, and nothing for any other key", async () => {
    const capabilities = {
        claudeSetupToken: false,
        claudeSignIn: false,
        credentialEndpoints: true,
        endpointImages: true,
        credentialOrder: false,
        credentialMove: false,
        geminiApiKey: false,
        grokSignIn: false,
    };
    const { api } = apiCreate({
        providersRead: vi.fn(async () => ({ connections: CONNECTIONS, capabilities })),
    });
    const store = await storeRead(api);
    await vi.waitFor(() => expect(store.get().endpointImages).toBe(true));
    const add = async (vendor: "openai" | "anthropic", endpoint: string, images: boolean) => {
        store.addOpen({ flow: { kind: "apiKey", vendor: "openai" }, to: "team" });
        expect(store.get().add?.supportsImages).toBe(false);
        store.addSupportsImagesUpdate(images);
        if (vendor !== "openai") store.addFlowSelect({ kind: "apiKey", vendor });
        store.addEndpointUpdate(endpoint);
        store.apiKeySubmit("sk-proxy");
        await vi.waitFor(() => expect(store.get().add?.phase).toBe("done"));
        return vi.mocked(api.credentialAdd).mock.lastCall?.[1];
    };
    const endpoint = "https://llm-proxy.example.com/v1";
    expect(await add("openai", endpoint, true)).toEqual({
        vendor: "openai",
        kind: "api_key",
        secret: "sk-proxy",
        baseUrl: endpoint,
        supportsImages: true,
        label: "OpenAI API key",
    });
    expect(await add("openai", endpoint, false)).not.toHaveProperty("supportsImages");
    expect(await add("openai", "", true)).not.toHaveProperty("supportsImages");
    expect(await add("anthropic", endpoint, true)).not.toHaveProperty("supportsImages");
    store[Symbol.dispose]();
});

it("never says an endpoint makes images to a server that takes no such word", async () => {
    const request = vi.fn(async (_method: string, path: string): Promise<unknown> => {
        if (path === "v0/cloud/providers")
            return { providers: [], capabilities: { credentialEndpoints: true } };
        if (path === "v0/permissions") return { granted: ["providers.manage"] };
        if (path === "v0/provider-clis") return { providerClis: [{ id: "codex" }] };
        return { credentialId: "c-new", duplicate: false };
    });
    const store = await storeRead(happyAgentCloudProvidersApiCreate(request));
    await vi.waitFor(() => expect(store.get().endpoints).toBe(true));
    expect(store.get().endpointImages).toBe(false);
    store.addOpen({ flow: { kind: "apiKey", vendor: "openai" }, to: "team" });
    store.addEndpointUpdate("https://llm-proxy.example.com/v1");
    store.addSupportsImagesUpdate(true);
    expect(store.get().add?.supportsImages).toBe(false);
    store.apiKeySubmit("sk-proxy");
    await vi.waitFor(() => expect(store.get().add?.phase).toBe("done"));
    expect(request.mock.calls.filter(([method]) => method === "POST")).toEqual([
        [
            "POST",
            "v0/cloud/providers/openai/credentials",
            {
                vendor: "openai",
                kind: "api_key",
                secret: "sk-proxy",
                baseUrl: "https://llm-proxy.example.com/v1",
                label: "OpenAI API key",
            },
        ],
    ]);
    store[Symbol.dispose]();
});
