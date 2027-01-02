import { expect, it, vi } from "vitest";
import {
    happyAgentProviderCredentialsApiCreate,
    type HappyAgentCustomProviderInput,
} from "./happyAgentProviderCredentials.js";
import { happyAgentProvidersStoreCreate } from "./happyAgentProvidersStore.js";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";

/* Saving a custom provider over a server that keeps versions: nothing is
 * replaced that the form has not read. */

const PUBLIC = {
    name: "Acme",
    baseUrl: "https://llm.example.com/v1",
    protocol: "openai_chat",
    promptCacheKey: false,
    models: [
        { id: "qwen-3", name: "Qwen 3", contextWindow: 8192, inputTypes: ["text"], efforts: [] },
    ],
} as const satisfies HappyAgentCustomProviderInput;

type Stored = Record<string, unknown> & { version: string };

/** A server with one team provider, `acme`, and what was asked of it. */
async function serverOpen(options: { readonly empty?: boolean } = {}) {
    let versions = 0;
    const stored = new Map<string, Stored>();
    const writes: {
        id: string;
        ifMatch: string | null;
        ifNoneMatch: string | null;
        body: Record<string, unknown>;
    }[] = [];
    /** Stores it as anyone may, in this dialog or beside it. */
    const put = (id: string, body: Record<string, unknown>): Stored => {
        const next = { ...body, version: `v${++versions}` };
        stored.set(id, next);
        return next;
    };
    /** `lose` stores the next save and drops its answer. */
    const server = { versioned: true, lose: false };
    const answer = (id: string): Response => {
        const provider = stored.get(id);
        if (!provider) return Response.json({}, { status: 404 });
        const { apiKey, version, ...rest } = provider;
        const route = rest.tunnelRoute as object | null | undefined;
        return Response.json({
            providerId: id,
            credentials: apiKey || route ? "available" : "missing",
            ...rest,
            ...(server.versioned ? { version } : {}),
            tunnelRoute: route
                ? {
                      ...route,
                      status: "ready",
                      name: "Ollama",
                      upstream: { scheme: "http", host: "127.0.0.1", port: 11434 },
                      tunnel: { id: "t1", name: "Home", status: "online" },
                  }
                : null,
        });
    };
    const refuse = (code: string): Response =>
        Response.json({ error: { code, message: "Load it again and retry." } }, { status: 409 });
    if (!options.empty) put("acme", { ...PUBLIC, apiKey: "sk-stored" });
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.configSet({
        ...daemon.configGet(),
        privateCustomProviders: true,
        providers: options.empty
            ? {}
            : {
                  acme: {
                      scope: "team",
                      protocol: "openai_chat",
                      enabled: true,
                      type: "openai_compatible",
                      models: [],
                  },
              },
    } as never);
    const providers = happyAgentProvidersStoreCreate({
        client: daemon.client,
        credentials: happyAgentProviderCredentialsApiCreate({
            endpoint: "http://127.0.0.1",
            token: "test",
            fetch: async (url, init) => {
                const path = String(url).slice("http://127.0.0.1/v0/".length);
                if (path === "permissions")
                    return Response.json({ granted: ["providers.manage", "providers.own"] });
                if (path.endsWith("/models")) return Response.json({ ok: true, models: [] });
                if (path.endsWith("/verify")) return Response.json({ status: "passed" });
                const id = path.split("/").at(-1)!;
                if (init?.method !== "PUT") return answer(id);
                const ifMatch = new Headers(init.headers).get("if-match");
                const body = JSON.parse(String(init.body)) as Record<string, unknown>;
                const ifNoneMatch = new Headers(init.headers).get("if-none-match");
                writes.push({ id, ifMatch, ifNoneMatch, body });
                const current = stored.get(id);
                if (ifMatch !== null && ifMatch !== `"${current?.version}"`)
                    return refuse("conflict");
                if (ifNoneMatch === "*" && current) return refuse("provider_exists");
                if (current?.tunnelRoute && !("tunnelRoute" in body))
                    return refuse("tunnel_route_required");
                put(id, body);
                if (server.lose) {
                    server.lose = false;
                    throw new TypeError("Failed to fetch");
                }
                return answer(id);
            },
        }),
    });
    providers.subscribe(() => undefined);
    await vi.waitFor(() => expect(providers.get().customScopes?.team).toBe(true));
    const editor = () => providers.get().customProviderEditor;
    return Object.assign(server, {
        editor,
        providers,
        put,
        stored,
        writes,
        edit: async () => {
            await vi.waitFor(() => {
                providers.customProviderEditOpen("acme", { movable: true });
                expect(editor()?.definition).toBeDefined();
            });
        },
        saved: () => vi.waitFor(() => expect(editor()?.saving).not.toBe(true)),
    });
}

it("a save from an old version stores nothing, and the next one replaces what was read", async () => {
    const server = await serverOpen();
    await server.edit();
    // Changed by someone else while the form was open.
    server.put("acme", { ...PUBLIC, name: "Theirs" });
    server.providers.customProviderSave("acme", { ...PUBLIC, name: "Mine" });
    await server.saved();
    expect(server.writes.map((write) => write.ifMatch)).toEqual(['"v1"']);
    expect(server.stored.get("acme")?.name).toBe("Theirs");
    expect(server.editor()?.definition?.name).toBe("Theirs");
    expect(server.editor()?.error?.code).toBe("conflict");
    expect(server.editor()?.error?.message).toContain("changed since you opened it");

    // Pressed again, now knowing what is there.
    server.providers.customProviderSave("acme", { ...PUBLIC, name: "Mine" });
    await vi.waitFor(() => expect(server.editor()).toBeUndefined());
    expect(server.writes.map((write) => write.ifMatch)).toEqual(['"v1"', '"v2"']);
    expect(server.stored.get("acme")?.name).toBe("Mine");
});

it("a provider moved to a tunnel meanwhile is read again, and said to be moved", async () => {
    for (const versioned of [true, false]) {
        const server = await serverOpen();
        // One that says no version is guarded by its route alone.
        server.versioned = versioned;
        await server.edit();
        server.put("acme", {
            ...PUBLIC,
            baseUrl: null,
            tunnelRoute: { secretId: "s1", path: "/v1" },
        });
        server.providers.customProviderSave("acme", { ...PUBLIC, name: "Mine" });
        await server.saved();
        expect(server.stored.get("acme")?.name).toBe("Acme");
        expect(server.editor()?.definition?.tunnelRoute?.secretId).toBe("s1");
        expect(server.editor()?.error?.code).toBe(versioned ? "conflict" : "tunnel_route_required");
        const message = server.editor()?.error?.message ?? "";
        expect(message).toContain("moved to the endpoint Ollama on the tunnel Home");
        expect(message).not.toContain("Load it again");

        // The next press is the person's own move back to a public address.
        server.providers.customProviderSave("acme", { ...PUBLIC, tunnelRoute: null });
        await vi.waitFor(() => expect(server.editor()).toBeUndefined());
        expect(server.stored.get("acme")?.tunnelRoute).toBeNull();
    }
});

const KEYED = { ...PUBLIC, apiKey: "sk-typed" };
const TAKEN = "The ID acme is already taken";

it("a new provider never replaces the one that has its ID, and keeps what was typed", async () => {
    const server = await serverOpen();
    server.providers.customProviderCreateOpen("team", { baseUrl: "https://a/v1", apiKey: "sk-a" });
    server.providers.customProviderSave("acme", { ...KEYED, name: "Mine" });
    await server.saved();
    expect(server.writes).toMatchObject([{ id: "acme", ifNoneMatch: "*", ifMatch: null }]);
    expect(server.stored.get("acme")).toMatchObject({ name: "Acme", apiKey: "sk-stored" });
    expect(server.editor()?.error?.message).toContain(TAKEN);
    // Still a new one, as typed, to give another ID.
    expect(server.editor()?.providerId).toBeUndefined();
    expect(server.editor()?.prefill?.apiKey).toBe("sk-a");

    server.providers.customProviderSave("acme-2", { ...KEYED, name: "Mine" });
    await vi.waitFor(() => expect(server.editor()).toBeUndefined());
    expect(server.stored.get("acme-2")?.name).toBe("Mine");
});

it("a new provider saved through a tunnel goes on as its edit, from its version", async () => {
    const server = await serverOpen({ empty: true });
    const { baseUrl: _none, ...rest } = PUBLIC;
    const input = { ...rest, tunnelRoute: { secretId: "s1", path: "/v1" } };
    server.providers.customProviderCreateOpen("team");
    server.providers.customProviderSave("acme", input);
    await vi.waitFor(() => expect(server.editor()?.definition).toBeDefined());
    server.providers.customProviderSave("acme", { ...input, name: "Renamed" });
    await vi.waitFor(() => expect(server.editor()?.definition?.name).toBe("Renamed"));
    expect(server.writes).toMatchObject([
        { ifNoneMatch: "*", ifMatch: null },
        { ifNoneMatch: null, ifMatch: '"v1"' },
    ]);
});

it("a create whose answer was lost goes on as saved once it is found", async () => {
    for (const scope of ["team", "private"] as const) {
        const server = await serverOpen({ empty: true });
        server.providers.customProviderCreateOpen(scope);
        server.lose = true;
        server.providers.customProviderSave("acme", KEYED);
        await server.saved();
        expect(server.editor()?.error?.code).toBe("offline");
        server.providers.customProviderSave("acme", KEYED);
        await vi.waitFor(() => expect(server.editor()).toBeUndefined());
        // Found, not stored again.
        expect(server.writes.map((write) => write.ifNoneMatch)).toEqual(["*", "*"]);
        expect([...server.stored.values()].map((each) => each.version)).toEqual(["v1"]);
    }
});

it("what was typed since a lost answer is saved over what that try stored", async () => {
    const server = await serverOpen({ empty: true });
    server.providers.customProviderCreateOpen("team");
    server.lose = true;
    server.providers.customProviderSave("acme", KEYED);
    await server.saved();
    server.providers.customProviderSave("acme", { ...KEYED, name: "Renamed", apiKey: "sk-2" });
    await vi.waitFor(() => expect(server.editor()).toBeUndefined());
    expect(server.writes.at(-1)).toMatchObject({ ifMatch: '"v1"', ifNoneMatch: null });
    expect(server.stored.get("acme")).toMatchObject({ name: "Renamed", apiKey: "sk-2" });
});

it("after a lost answer, another provider under that ID is left alone", async () => {
    for (const theirs of [
        { ...PUBLIC, name: "Theirs", apiKey: "sk-theirs" },
        // The same but for the key, which was never saved.
        { ...PUBLIC },
        // Set up in ways the form never sends.
        { ...KEYED, sessionHeader: "x-session" },
        { ...KEYED, headerNames: ["x-team"] },
    ]) {
        const server = await serverOpen({ empty: true });
        server.providers.customProviderCreateOpen("team");
        server.lose = true;
        server.providers.customProviderSave("acme", KEYED);
        await server.saved();
        server.put("acme", theirs);
        server.providers.customProviderSave("acme", KEYED);
        await server.saved();
        expect(server.editor()?.error?.message).toContain(TAKEN);
        expect(server.editor()?.providerId).toBeUndefined();
        expect(server.stored.get("acme")?.version).toBe("v2");
    }
});

it("a personal provider changed since its lost answer is left alone, and the next try is another", async () => {
    const server = await serverOpen({ empty: true });
    server.providers.customProviderCreateOpen("private");
    server.lose = true;
    server.providers.customProviderSave("", KEYED);
    await server.saved();
    const [first] = server.stored.keys();
    server.put(first!, { ...KEYED, name: "Changed" });
    server.providers.customProviderSave("", KEYED);
    await server.saved();
    expect(server.editor()?.error?.message).toContain("An earlier try did save this provider");
    server.providers.customProviderSave("", KEYED);
    await vi.waitFor(() => expect(server.editor()).toBeUndefined());
    expect(server.stored.get(first!)?.name).toBe("Changed");
    expect(server.stored.size).toBe(2);
});

it("a context window left out is found again only as the server's own", async () => {
    const sent = { ...KEYED, models: [{ ...PUBLIC.models[0], contextWindow: null }] };
    for (const [contextWindow, ours] of [
        [128_000, true],
        [32_768, false],
    ] as const) {
        const server = await serverOpen({ empty: true });
        server.providers.customProviderCreateOpen("team");
        server.lose = true;
        server.providers.customProviderSave("acme", sent);
        await server.saved();
        server.put("acme", { ...KEYED, models: [{ ...PUBLIC.models[0], contextWindow }] });
        server.providers.customProviderSave("acme", sent);
        await server.saved();
        if (ours) expect(server.editor()).toBeUndefined();
        else expect(server.editor()?.error?.message).toContain(TAKEN);
    }
});

it("a provider removed meanwhile is not made again by saving", async () => {
    const server = await serverOpen();
    await server.edit();
    server.stored.delete("acme");
    for (const _press of [1, 2]) {
        server.providers.customProviderSave("acme", { ...PUBLIC, name: "Mine" });
        await server.saved();
        expect(server.editor()?.error).toBeDefined();
    }
    expect(server.stored.size).toBe(0);
    expect(server.writes).toHaveLength(1);
});
