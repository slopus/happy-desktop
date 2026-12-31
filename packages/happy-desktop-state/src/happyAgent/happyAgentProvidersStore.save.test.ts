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
    const writes: { id: string; ifMatch: string | null; body: Record<string, unknown> }[] = [];
    /** Stores it as anyone may, in this dialog or beside it. */
    const put = (id: string, body: Record<string, unknown>): Stored => {
        const next = { ...body, version: `v${++versions}` };
        stored.set(id, next);
        return next;
    };
    const server = { versioned: true };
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
                if (path === "permissions") return Response.json({ granted: ["providers.manage"] });
                if (path.endsWith("/models")) return Response.json({ ok: true, models: [] });
                if (path.endsWith("/verify")) return Response.json({ status: "passed" });
                const id = path.split("/").at(-1)!;
                if (init?.method !== "PUT") return answer(id);
                const ifMatch = new Headers(init.headers).get("if-match");
                const body = JSON.parse(String(init.body)) as Record<string, unknown>;
                writes.push({ id, ifMatch, body });
                const current = stored.get(id);
                if (ifMatch !== null && ifMatch !== `"${current?.version}"`)
                    return refuse("conflict");
                if (current?.tunnelRoute && !("tunnelRoute" in body))
                    return refuse("tunnel_route_required");
                put(id, body);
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
                providers.customProviderEditOpen("acme");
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
