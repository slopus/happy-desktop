import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
    happyAgentProviderCredentialsApiCreate,
    happyAgentProvidersStoreCreate,
    happyAgentTunnelsStoreCreate,
    happyCloudRequestCreate,
} from "happy-desktop-state";
import { fakeHappyAgentDaemonCreate } from "happy-desktop-state/testing";
import { AppCustomProviderDialog } from "../../sources/views/AppHappyAgentSettingsView";
import { AppTunnelsSettings } from "../../sources/views/AppTunnelsSettings";

/* The custom provider dialog over the real stores and routes, for a provider
 * that goes through a tunnel. */

// jsdom has no canvas and no layout, and nothing here waits on a spinner.
vi.mock("../../../happy-desktop-ui/src/Spinner", () => ({ Spinner: () => null }));
Element.prototype.scrollIntoView ??= () => undefined;

function route(secretId: string, name: string, uses: readonly string[]) {
    return {
        secretId,
        name,
        host: `${secretId}.tunnel`,
        upstream: { scheme: "http", host: "127.0.0.1", port: 11434 },
        algorithm: "none",
        uses,
        owner: "me",
        version: "v1",
        access: { use: true, manage: true },
    };
}

type Body = Record<string, unknown>;

async function dialogOpen(scope: "private" | "team" = "private") {
    const server = {
        tunnels: [
            {
                id: "t1",
                name: "Home",
                status: "online",
                info: { hostname: "studio.lan", allow: [] },
                createdBy: { userId: "me", name: "Ada" },
                access: { manage: true, use: true },
                routes: [route("wiki", "Wiki", ["egress"]), route("llm", "Ollama", ["inference"])],
            },
        ],
        /** What a write waits for before it is answered. */
        gate: undefined as Promise<void> | undefined,
        writes: [] as { method: string; path: string; body: Body }[],
        /** The ID of a team provider someone else has. */
        taken: undefined as string | undefined,
    };
    const answer = (method: string, path: string, body: Body): unknown => {
        if (path === "permissions")
            return {
                granted: ["providers.own", "providers.manage", "secrets.own", "secrets.manage"],
            };
        if (path === "tunnels") return { access: "manage", tunnels: server.tunnels };
        if (path === "tunnels/join-tokens")
            return {
                id: "j1",
                commands: { unix: "join" },
                expiresAt: Date.now() + 3_600_000,
            };
        if (path.startsWith("tunnels/join-tokens/")) return { status: "waiting", tunnelId: null };
        if (path === "cluster/secrets") return { secret: { id: "made", version: "v1" } };
        if (path.startsWith("cluster/secrets/"))
            return { secret: { id: path.split("/").at(-1), version: "v2" } };
        if (path.endsWith("/models"))
            return { ok: true, models: [{ id: "qwen-3", contextWindow: 8192 }] };
        if (path.endsWith("/verify")) return { status: "passed", modelId: "qwen-3" };
        const tunnelRoute = body.tunnelRoute as object | undefined;
        return {
            providerId: path.split("/").at(-1),
            ...body,
            version: "v1",
            credentials: "available",
            tunnelRoute: tunnelRoute
                ? {
                      ...tunnelRoute,
                      status: "ready",
                      name: "Ollama",
                      upstream: { scheme: "http", host: "127.0.0.1", port: 11434 },
                      tunnel: { id: "t1", name: "Home", status: "online" },
                  }
                : null,
        };
    };
    const connection = {
        endpoint: "http://127.0.0.1",
        token: "test",
        fetch: (async (url: string, init: RequestInit) => {
            const path = url.slice("http://127.0.0.1/v0/".length);
            const body = (init.body ? JSON.parse(init.body as string) : {}) as Body;
            if (init.method !== "GET") server.writes.push({ method: init.method!, path, body });
            const secret = path.startsWith("cluster/secrets");
            if (secret && server.gate) await server.gate;
            if (init.method === "PUT" && path === `providers/${server.taken}`)
                return Response.json(
                    { error: { code: "provider_exists", message: "Taken." } },
                    { status: 409 },
                );
            return Response.json(answer(init.method!, path, body));
        }) as typeof fetch,
    };
    const tunnels = happyAgentTunnelsStoreCreate({
        request: happyCloudRequestCreate(connection),
        selfUserId: async () => "me",
    });
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.configSet({
        ...daemon.configGet(),
        privateCustomProviders: true,
        tunnelProviders: true,
    });
    const providers = happyAgentProvidersStoreCreate({
        client: daemon.client,
        credentials: happyAgentProviderCredentialsApiCreate(connection),
        customProviderEditorClosed: () => tunnels.providerFormsClose(),
    });
    function Dialog() {
        const snapshot = useSyncExternalStore(providers.subscribe, providers.get);
        return (
            <AppCustomProviderDialog
                endpointImages={false}
                snapshot={snapshot}
                store={providers}
                tunnels={tunnels}
            />
        );
    }
    const Host = (props: { readonly shown: boolean }) => {
        // Settings reads the providers whether or not the dialog is there.
        useSyncExternalStore(providers.subscribe, providers.get);
        return props.shown ? <Dialog /> : null;
    };
    const view = render(<Host shown />);
    const until = (check: () => void) => act(() => vi.waitFor(check));
    const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    const field = (name: string) =>
        view.getByLabelText(name, { selector: "input" }) as HTMLInputElement;
    const open = async (): Promise<void> => {
        act(() => providers.customProviderCreateOpen(scope));
        await until(() => expect(tunnels.get().tunnels).toHaveLength(1));
        fireEvent.click(view.getByText("Through a tunnel"));
    };
    await until(() => {
        expect(providers.get().tunnelProviders).toBe(true);
        expect(providers.get().customScopes?.[scope]).toBe(true);
    });
    await open();
    return {
        editor: () => providers.get().customProviderEditor,
        field,
        /** Writes to the endpoints' secrets are answered once this is called. */
        gate: () => {
            let release!: () => void;
            server.gate = new Promise((resolve) => (release = resolve));
            return async () => {
                release();
                await settle();
            };
        },
        leave: () => view.rerender(<Host shown={false} />),
        open,
        picked: (name: RegExp) => (view.getByRole("radio", { name }) as HTMLInputElement).checked,
        press: (name: string) => fireEvent.click(view.getByRole("button", { name })),
        pick: (name: RegExp) => fireEvent.click(view.getByRole("radio", { name })),
        providers,
        return: () => view.rerender(<Host shown />),
        server,
        text: () => view.baseElement.textContent ?? "",
        tunnels,
        type: (name: string, value: string) => fireEvent.input(field(name), { target: { value } }),
        until,
        view,
        where: (name: string) => fireEvent.click(view.getByText(name)),
    };
}

afterEach(cleanup);

it("allowing models picks the endpoint while nothing else was chosen", async () => {
    const dialog = await dialogOpen();
    const answered = dialog.gate();
    dialog.press("Allow models");
    // Typing is no choice of where it goes, and is kept.
    dialog.type("API path", "/api");
    await answered();
    expect(dialog.picked(/Wiki/)).toBe(true);
    expect(dialog.field("API path").value).toBe("/api");
});

it("an answer to Allow models that comes after another choice picks nothing", async () => {
    const dialog = await dialogOpen();
    const answered = dialog.gate();
    dialog.press("Allow models");
    dialog.pick(/Ollama/);
    await answered();
    expect(dialog.picked(/Ollama/)).toBe(true);
    // It did go through, and can be picked now.
    expect(dialog.tunnels.get().tunnels[0]?.routes[0]?.uses).toContain("inference");
    expect(dialog.picked(/Wiki/)).toBe(false);
});

it("an answer to Allow models that comes after closing picks nothing in the next dialog", async () => {
    const dialog = await dialogOpen();
    const answered = dialog.gate();
    dialog.press("Allow models");
    act(() => dialog.providers.customProviderEditorClose());
    await dialog.open();
    dialog.server.writes.length = 0;
    await answered();
    expect(dialog.picked(/Wiki/)).toBe(false);
    expect(dialog.picked(/Ollama/)).toBe(false);
    // Nor is it asked for its models.
    expect(dialog.server.writes).toEqual([]);
});

it("each tunnel says its machine and who added it, or only what the server says", async () => {
    const dialog = await dialogOpen();
    expect(dialog.text()).toContain("Machine studio.lan · Added by Ada");
    dialog.server.tunnels[0]!.createdBy = { userId: "gone", name: null } as never;
    act(() => dialog.providers.customProviderEditorClose());
    await dialog.open();
    await dialog.until(() => expect(dialog.text()).not.toContain("Added by"));
    expect(dialog.text()).toContain("Machine studio.lan");
});

it("a join command says to keep it secret, wherever it is shown", async () => {
    const secret = "Keep this command secret. Whoever runs it first adds the tunnel.";
    const dialog = await dialogOpen();
    dialog.press("Add tunnel");
    expect(dialog.text()).not.toContain(secret);
    dialog.press("Create join command");
    await dialog.until(() => expect(dialog.tunnels.get().tunnelAdd?.step).toBe("shown"));
    expect(dialog.text()).toContain(secret);
    act(() => dialog.providers.customProviderEditorClose());
    expect(dialog.text()).not.toContain(secret);
    dialog.view.unmount();

    // Settings › Tunnels has a dialog of its own for it.
    const { tunnels } = dialog;
    function Settings() {
        const snapshot = useSyncExternalStore(tunnels.subscribe, tunnels.get);
        return (
            <AppTunnelsSettings
                onSecretOpen={() => undefined}
                policies={{ policies: [] } as never}
                snapshot={snapshot}
                store={tunnels}
            />
        );
    }
    const settings = render(<Settings />);
    act(() => tunnels.tunnelAddOpen());
    act(() => tunnels.joinTokenCreate());
    await dialog.until(() => expect(tunnels.get().tunnelAdd?.step).toBe("shown"));
    expect(settings.baseElement.textContent).toContain(secret);
});

it("a taken ID keeps everything typed, and asks for another", async () => {
    const dialog = await dialogOpen("team");
    dialog.server.taken = "acme";
    dialog.where("Public address");
    dialog.type("Name", "Acme");
    dialog.type("Base URL", "https://llm.example.com/v1");
    dialog.type("API key", "sk-typed-by-the-person");
    dialog.type("Model name, sent exactly as typed", "qwen-3");
    dialog.press("Add provider");
    await dialog.until(() =>
        expect(dialog.text()).toContain("The ID acme is already taken, so nothing was saved."),
    );
    expect(dialog.field("Name").value).toBe("Acme");
    expect(dialog.field("API key").value).toBe("sk-typed-by-the-person");
    expect(dialog.field("Model name, sent exactly as typed").value).toBe("qwen-3");
    dialog.type("Provider ID", "acme-2");
    dialog.press("Add provider");
    await dialog.until(() => expect(dialog.editor()).toBeUndefined());
    expect(dialog.server.writes.filter((write) => write.method === "PUT").at(-1)).toMatchObject({
        path: "providers/acme-2",
        body: { name: "Acme", apiKey: "sk-typed-by-the-person" },
    });
});

it("a save through a tunnel empties the key typed for a public address", async () => {
    const dialog = await dialogOpen();
    dialog.type("Name", "Home");
    dialog.where("Public address");
    dialog.type("API key", "sk-typed-by-the-person");
    dialog.where("Through a tunnel");
    dialog.pick(/Ollama/);
    await dialog.until(() => expect(dialog.editor()?.modelList?.status).toBe("loaded"));
    fireEvent.click(dialog.view.getByRole("checkbox", { name: "qwen-3" }));
    dialog.press("Add provider");
    await dialog.until(() => expect(dialog.editor()?.test?.status).toBe("passed"));
    act(() => dialog.providers.customProviderTestClose());
    dialog.where("Public address");
    expect(dialog.field("API key").value).toBe("");
});

it("an endpoint made after leaving the dialog is not picked in the next one", async () => {
    const dialog = await dialogOpen();
    fireEvent.click(dialog.view.getByRole("button", { name: "Add endpoint" }));
    dialog.type("Name", "Late");
    dialog.type("Address", "http://127.0.0.1:8000");
    const answered = dialog.gate();
    dialog.press("Add endpoint");
    expect(dialog.tunnels.get().modelRouteAdd?.step).toBe("creating");
    // Left by a link, as nothing in the dialog closes it meanwhile.
    dialog.leave();
    expect(dialog.editor()).toBeUndefined();
    dialog.return();
    await dialog.open();
    dialog.server.tunnels[0]!.routes.push(route("made", "Late", ["inference"]));
    dialog.server.writes.length = 0;
    await answered();
    expect(dialog.tunnels.get().modelRouteAdd).toBeUndefined();
    for (const choice of dialog.view.getAllByRole("radio"))
        expect((choice as HTMLInputElement).checked).toBe(false);
    // Nor is it asked for its models.
    expect(dialog.server.writes).toEqual([]);
});
