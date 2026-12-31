import { act, fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
    appearanceStoreCreate,
    happyAgentCloudProvidersApiCreate,
    happyAgentCloudProvidersStoreCreate,
    happyAgentProviderCredentialsApiCreate,
    happyAgentProvidersStoreCreate,
    happyAgentSettingsStoreCreate,
    happyCloudRequestCreate,
} from "happy-desktop-state";
import { fakeHappyAgentDaemonCreate } from "happy-desktop-state/testing";
import { AppHappyAgentSettingsView } from "../../sources/views/AppHappyAgentSettingsView";
import type { AppHappyAgentDirectorySnapshot } from "../../sources/AppHappyAgentView";

/* Settings › Inference over the real stores and routes, down to what is sent:
 * `supportsImages` is offered and sent only where the server says
 * `endpointImages`, for an endpoint of the team's own that speaks OpenAI's API. */

// jsdom has no canvas, and nothing here waits on a spinner.
vi.mock("../../../happy-desktop-ui/src/Spinner", () => ({ Spinner: () => null }));

const ENDPOINT = "https://llm.example.com/v1";
const MODEL = {
    id: "qwen-3",
    name: "Qwen 3",
    contextWindow: 128000,
    efforts: null,
    inputTypes: ["text"],
};

function key(id: string, vendor: string, more: object = {}) {
    return { id, vendor, kind: "api_key", label: id, enabled: true, state: "ready", ...more };
}

function settingsOpen(capabilities: object, protocol = "openai_responses") {
    const writes: { method: string; path: string; body: Record<string, unknown> }[] = [];
    const providerReads = vi.fn();
    const answer = (method: string, path: string, body: Record<string, unknown>): unknown => {
        if (path === "v0/cloud/providers") providerReads();
        if (path === "v0/cloud/providers")
            return {
                providers: [
                    {
                        id: "openai",
                        name: "OpenAI",
                        scope: "team",
                        vendors: ["openai"],
                        models: [],
                        enabled: true,
                        credentialCount: 3,
                        credentials: [
                            key("k-own", "openai", { baseUrl: ENDPOINT, supportsImages: false }),
                            key("k-vendor", "openai", {
                                state: "cooling",
                                reason: "usage_limit",
                                spend30d: { usd: 12, partial: true },
                            }),
                            key("k-claude", "anthropic", {
                                baseUrl: ENDPOINT,
                                lastErrorAt: 1234567890,
                            }),
                        ],
                    },
                ],
                capabilities: { credentialEndpoints: true, ...capabilities },
            };
        if (path === "v0/permissions") return { granted: ["providers.manage"] };
        if (path === "v0/provider-clis") return { providerClis: [] };
        if (path === "v0/providers/models") return { ok: true, models: [] };
        if (path.endsWith("/verify")) return { status: "passed" };
        return {
            providerId: "acme",
            name: "Acme",
            baseUrl: ENDPOINT,
            protocol,
            promptCacheKey: false,
            supportsImages: true,
            models: [MODEL],
            ...(method === "PUT" ? body : {}),
        };
    };
    const connection = {
        endpoint: "http://127.0.0.1",
        token: "test",
        fetch: (async (url: string, init: RequestInit) => {
            const path = url.slice("http://127.0.0.1/".length);
            const body = init.body ? JSON.parse(init.body as string) : {};
            if (init.method !== "GET") writes.push({ method: init.method!, path, body });
            return new Response(JSON.stringify(answer(init.method!, path, body)));
        }) as typeof fetch,
    };
    const cloud = happyAgentCloudProvidersStoreCreate({
        api: happyAgentCloudProvidersApiCreate(happyCloudRequestCreate(connection)),
    });
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.configSet({
        ...daemon.configGet(),
        providers: {
            acme: { scope: "team", protocol, enabled: true, type: "openai_compatible", models: [] },
        },
    });
    const providers = happyAgentProvidersStoreCreate({
        client: daemon.client,
        credentials: happyAgentProviderCredentialsApiCreate(connection),
    });
    const connected = { connection: "connected", daemon: "ready", attempt: 0 };
    const loading = { type: "loading" };
    const directory = {
        happyAgents: [
            {
                id: "cloud",
                name: "Acme",
                status: "connected",
                happyCloud: true,
                session: {
                    connection: { get: () => connected, subscribe: () => () => {} },
                    models: { get: () => loading, subscribe: () => () => {} },
                    workspace: {},
                    providers,
                    cloudProviders: () => cloud,
                },
            },
        ],
    } as unknown as AppHappyAgentDirectorySnapshot;
    const appearance = appearanceStoreCreate();
    const view = render(
        <AppHappyAgentSettingsView
            appearance={appearance}
            happyAgents={{
                get: () => directory,
                subscribe: () => () => {},
                happyAgentActivate: () => {},
            }}
            onCategorySelect={() => {}}
            onClose={() => {}}
            onSearchOpen={() => undefined}
            section="providers"
            settings={happyAgentSettingsStoreCreate()}
        />,
    );
    const control = () =>
        view.queryByRole("checkbox", { name: "Supports images" }) as HTMLInputElement | null;
    return {
        view,
        cloud,
        providers,
        writes,
        providerReads,
        control,
        ready: () =>
            act(() =>
                vi.waitFor(() => {
                    expect(cloud.get().loading).toBe(false);
                    expect(cloud.get().teamAllowed).toBe(true);
                }),
            ),
        type: (name: string, value: string) =>
            fireEvent.input(view.getByRole("textbox", { name }), { target: { value } }),
        press: (name: string) => fireEvent.click(view.getByRole("button", { name })),
        put: () =>
            act(() =>
                vi.waitFor(() => {
                    const put = writes.find((write) => write.method === "PUT");
                    expect(put).toBeDefined();
                    return put!;
                }),
            ),
        close: () => {
            view.unmount();
            cloud[Symbol.dispose]();
            providers[Symbol.dispose]();
            appearance[Symbol.dispose]();
        },
    };
}

type Opened = ReturnType<typeof settingsOpen>;

function customAdd(opened: Opened) {
    act(() => opened.providers.customProviderCreateOpen("team"));
    opened.type("Name", "Acme");
    opened.type("Base URL", ENDPOINT);
    opened.type("Model name, sent exactly as typed", "qwen-3");
}

async function customEdit(opened: Opened) {
    act(() => opened.providers.customProviderEditOpen("acme"));
    await act(() =>
        vi.waitFor(() =>
            expect(opened.providers.get().customProviderEditor?.definition).toBeDefined(),
        ),
    );
}

function connectionOpen(opened: Opened, credentialId: string) {
    act(() => {
        opened.cloud.detailOpen("openai");
        opened.cloud.credentialConnectionOpen(credentialId);
    });
}

it("adds a provider of the team's own with images off, or on once ticked", async () => {
    for (const ticked of [false, true]) {
        const opened = settingsOpen({ endpointImages: true });
        await opened.ready();
        customAdd(opened);
        expect(opened.control()?.checked).toBe(false);
        expect(
            opened.view.getByText(
                "GPT image requests go to this endpoint. Turn it on only if it supports OpenAI’s image API.",
            ).id,
        ).toBe(opened.control()?.getAttribute("aria-describedby"));
        if (ticked) fireEvent.click(opened.control()!);
        opened.press("Add provider");
        const put = await opened.put();
        expect(put.path).toBe("v0/providers/acme");
        expect(put.body.supportsImages).toBe(ticked);
        // Asking for models and running the check carry nothing about images.
        for (const write of opened.writes.filter((each) => each !== put))
            expect(write.body).not.toHaveProperty("supportsImages");
        opened.close();
    }
});

it("edits a provider of the team's own from what it stores", async () => {
    const opened = settingsOpen({ endpointImages: true });
    await opened.ready();
    await customEdit(opened);
    expect(opened.control()?.checked).toBe(true);
    fireEvent.click(opened.control()!);
    opened.press("Save");
    expect((await opened.put()).body.supportsImages).toBe(false);
    opened.close();
});

it("hides it for Anthropic Messages and sends nothing about it", async () => {
    const opened = settingsOpen({ endpointImages: true }, "anthropic_messages");
    await opened.ready();
    await customEdit(opened);
    expect(opened.control()).toBeNull();
    opened.press("Save");
    expect((await opened.put()).body).not.toHaveProperty("supportsImages");
    opened.close();
});

it("changes only it on an OpenAI key with an endpoint, and hides it for the others", async () => {
    const opened = settingsOpen({ endpointImages: true });
    await opened.ready();
    connectionOpen(opened, "k-claude");
    expect(opened.view.getByRole("textbox", { name: "Endpoint" })).toBeTruthy();
    expect(opened.control()).toBeNull();
    act(() => opened.cloud.detailClose());
    connectionOpen(opened, "k-vendor");
    expect(opened.control()).toBeNull();
    opened.type("Endpoint", ENDPOINT);
    expect(opened.control()?.checked).toBe(false);
    act(() => opened.cloud.detailClose());
    connectionOpen(opened, "k-own");
    expect(opened.control()?.checked).toBe(false);
    fireEvent.click(opened.control()!);
    opened.press("Save");
    await act(() => vi.waitFor(() => expect(opened.writes).toHaveLength(1)));
    expect(opened.writes).toEqual([
        {
            method: "PATCH",
            path: "v0/cloud/providers/openai/credentials/k-own",
            body: { supportsImages: true },
        },
    ]);
    opened.close();
});

it("shows and sends nothing about it to a server that doesn't say it takes it", async () => {
    const opened = settingsOpen({});
    await opened.ready();
    connectionOpen(opened, "k-own");
    expect(opened.view.getByRole("textbox", { name: "Endpoint" })).toBeTruthy();
    expect(opened.control()).toBeNull();
    act(() => opened.cloud.detailClose());
    customAdd(opened);
    expect(opened.control()).toBeNull();
    opened.press("Add provider");
    expect((await opened.put()).body).not.toHaveProperty("supportsImages");
    opened.close();
});

it("shows provider key health on Settings rows and counts it in the team summary", async () => {
    const opened = settingsOpen({});
    try {
        await opened.ready();
        expect(opened.view.getByText("Out of quota")).toBeDefined();
        expect(
            opened.view.getByText("Partial · $12.00 through Happy · last 30 days", {
                selector: `[data-happy-desktop-ui="happy-agent-cloud-account-spend"]`,
            }),
        ).toBeDefined();
        expect(opened.view.getByText(/^Recent error · /)).toBeDefined();
        expect(
            opened.view.getByText(/Ready \(1\) · Out of quota \(1\) · Recent error \(1\)/),
        ).toBeDefined();
        expect(opened.writes).toEqual([]);
    } finally {
        opened.close();
    }
});

it("refreshes key activity by the minute only while Inference is visible", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    const opened = settingsOpen({});
    try {
        await opened.ready();
        opened.providerReads.mockClear();
        await act(async () => {
            await vi.advanceTimersByTimeAsync(60_000);
        });
        expect(opened.providerReads).toHaveBeenCalledTimes(1);
        visibility.mockReturnValue("hidden");
        document.dispatchEvent(new Event("visibilitychange"));
        await act(async () => {
            await vi.advanceTimersByTimeAsync(120_000);
        });
        expect(opened.providerReads).toHaveBeenCalledTimes(1);
        visibility.mockReturnValue("visible");
        await act(async () => {
            document.dispatchEvent(new Event("visibilitychange"));
        });
        expect(opened.providerReads).toHaveBeenCalledTimes(2);
    } finally {
        opened.close();
        visibility.mockRestore();
        vi.useRealTimers();
    }
});
