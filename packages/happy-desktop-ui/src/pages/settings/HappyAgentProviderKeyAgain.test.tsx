import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import "../../styles.css";
import { createRenderer } from "../../testing";
import {
    HappyAgentCustomProviderDialog,
    type HappyAgentCustomProviderValues,
} from "./HappyAgentCustomProviderDialog";
import type { HappyAgentTunnelEndpoints } from "./HappyAgentTunnelEndpointPicker";
import {
    HappyAgentProviderConnectionDialog,
    type HappyAgentProviderConnection,
    type HappyAgentProviderConnectionChange,
} from "./HappyAgentProviderConnectionFields";

/* A saved connection keeps its key while its address stays on one server, and
 * the dialog asks for the key when the address changes server. */

const STORED = "https://llm.example.com/v1";
const KEY = "sk-test";
const HINT = "This is a different server. Enter the key again to use it there.";
const OTHER_SERVERS = [
    ["another host", "https://other.example.com/v1"],
    ["another port", "https://llm.example.com:8443/v1"],
    ["another scheme", "http://llm.example.com/v1"],
] as const;
const noop = () => undefined;

const save = () => page.getByRole("button", { name: "Save" });

describe("a key's connection", () => {
    const token = () => page.getByLabelText("Token", { exact: true });
    const endpoint = () => page.getByLabelText("Endpoint", { exact: true });

    async function connectionOpen(connection: Partial<HappyAgentProviderConnection> = {}) {
        const onSave = vi.fn<(change: HappyAgentProviderConnectionChange) => void>();
        const view = createRenderer();
        view.render(
            () => (
                <HappyAgentProviderConnectionDialog
                    busy={false}
                    connection={{ url: STORED, auth: "bearer", headerNames: [], ...connection }}
                    onClose={noop}
                    onSave={onSave}
                    subject="Backup key"
                    vendor={{
                        name: "OpenAI",
                        official: "https://api.openai.com/v1",
                        signs: "bearer",
                    }}
                />
            ),
            { width: 760, height: 900 },
        );
        await view.ready();
        return onSave;
    }

    it("asks for no key on the same server with another path", async () => {
        const onSave = await connectionOpen();
        await endpoint().fill("https://llm.example.com/v2");
        await expect.element(save()).toBeEnabled();
        expect(token().query()).toBeNull();
        await save().click();
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            baseUrl: "https://llm.example.com/v2",
            auth: "bearer",
        });
    });

    it.each(OTHER_SERVERS)("asks for the key with %s", async (_name, address) => {
        const onSave = await connectionOpen();
        await endpoint().fill(address);
        await expect.element(token()).toBeVisible();
        await expect.element(page.getByText(HINT)).toBeVisible();
        await expect.element(save()).toBeDisabled();
        await token().fill(KEY);
        await save().click();
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            baseUrl: address,
            auth: "bearer",
            secret: KEY,
        });
    });

    it("asks for the key when the address goes back to the vendor's own", async () => {
        const onSave = await connectionOpen();
        await endpoint().fill("");
        await expect.element(token()).toBeVisible();
        await expect.element(save()).toBeDisabled();
        await token().fill(KEY);
        await save().click();
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            baseUrl: "",
            auth: "default",
            secret: KEY,
        });
    });

    it("asks for no key on another server when it is saved without one", async () => {
        const onSave = await connectionOpen({ auth: "none" });
        await endpoint().fill("https://other.example.com/v1");
        await expect.element(save()).toBeEnabled();
        expect(token().query()).toBeNull();
        await save().click();
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            baseUrl: "https://other.example.com/v1",
            auth: "none",
        });
    });

    it("asks for a key at the vendor's own address when it is saved without one", async () => {
        await connectionOpen({ auth: "none" });
        await endpoint().fill("");
        await expect.element(token()).toBeVisible();
        await expect.element(save()).toBeDisabled();
        expect(page.getByText(HINT).query()).toBeNull();
    });
});

describe("a custom provider", () => {
    const VALUES: HappyAgentCustomProviderValues = {
        providerId: "acme",
        name: "Acme",
        baseUrl: STORED,
        protocol: "openai_responses",
        promptCacheKey: false,
        models: [{ id: "m", name: "m", contextWindow: null, images: false, efforts: [] }],
    };
    const baseUrl = () => page.getByLabelText("Base URL", { exact: true });
    const apiKey = () => page.getByLabelText("API key", { exact: true });
    const modelsLoad = () => page.getByRole("button", { name: "Load models" });

    async function providerOpen(keySaved: boolean) {
        const onSave = vi.fn<(values: HappyAgentCustomProviderValues) => void>();
        const onModelsLoad = vi.fn<(baseUrl: string, apiKey: string) => void>();
        const view = createRenderer();
        view.render(
            () => (
                <HappyAgentCustomProviderDialog
                    keySaved={keySaved}
                    loading={false}
                    onClose={noop}
                    onModelsLoad={onModelsLoad}
                    onSave={onSave}
                    providerId="acme"
                    removing={false}
                    saving={false}
                    values={VALUES}
                />
            ),
            { width: 860, height: 900 },
        );
        await view.ready();
        return { onSave, onModelsLoad };
    }

    it("keeps its key on the same server with another path", async () => {
        const { onSave } = await providerOpen(true);
        await baseUrl().fill("https://llm.example.com/v2");
        await expect.element(modelsLoad()).toBeEnabled();
        expect(page.getByText(HINT).query()).toBeNull();
        await save().click();
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            ...VALUES,
            baseUrl: "https://llm.example.com/v2",
        });
    });

    // Its address is always https, so another scheme is refused as an address.
    it.each(OTHER_SERVERS.slice(0, 2))("asks for the key with %s", async (_name, address) => {
        const { onSave, onModelsLoad } = await providerOpen(true);
        await baseUrl().fill(address);
        await expect.element(page.getByText(HINT)).toBeVisible();
        await expect.element(modelsLoad()).toBeDisabled();
        await save().click();
        await expect.element(page.getByText("Not saved")).toBeVisible();
        expect(onSave).not.toHaveBeenCalled();
        expect(onModelsLoad).not.toHaveBeenCalled();
        await apiKey().fill(KEY);
        await save().click();
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            ...VALUES,
            baseUrl: address,
            apiKey: KEY,
        });
    });

    it("saves another server without a key when it is saved without one", async () => {
        const { onSave } = await providerOpen(false);
        await baseUrl().fill("https://other.example.com/v1");
        await expect.element(modelsLoad()).toBeDisabled();
        expect(page.getByText(HINT).query()).toBeNull();
        await save().click();
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            ...VALUES,
            baseUrl: "https://other.example.com/v1",
        });
    });
});

describe("a custom provider and a tunnel", () => {
    const ROUTE = { secretId: "s1", path: "/v1" };
    const VALUES: HappyAgentCustomProviderValues = {
        providerId: "acme",
        name: "Acme",
        baseUrl: STORED,
        protocol: "openai_chat",
        promptCacheKey: false,
        models: [{ id: "m", name: "m", contextWindow: 32768, images: false, efforts: [] }],
    };
    const TUNNELS: HappyAgentTunnelEndpoints = {
        loading: false,
        tunnels: [
            {
                id: "t1",
                name: "Home server",
                status: "online",
                allow: [],
                manage: true,
                use: true,
                routes: [
                    {
                        secretId: "s1",
                        name: "Ollama",
                        host: "ollama.tunnel",
                        upstream: "http://127.0.0.1:11434",
                        credential: true,
                        owner: "team",
                        commands: false,
                        models: true,
                        manage: true,
                        use: true,
                    },
                ],
            },
        ],
        tunnelsAddable: false,
        endpointsAddable: false,
        onModelsAllow: () => Promise.resolve(true),
        onEndpointAdd: noop,
        onEndpointAddClose: noop,
        onEndpointNameChange: noop,
        onEndpointAddressChange: noop,
        onEndpointKeyChange: noop,
        onEndpointCreate: () => Promise.resolve(undefined),
        onTunnelAdd: noop,
        onTunnelAddClose: noop,
        onTunnelNameChange: noop,
        onTunnelCreate: noop,
        onTunnelJoinedConfirm: noop,
    };
    const DELETED = "This provider's saved key will be deleted.";
    const NOT_COPIED = "The tunnel endpoint's key is not copied.";
    const KEPT = "Unchanged";
    const where = (name: string) => page.getByText(name, { exact: true });
    const baseUrl = () => page.getByLabelText("Base URL", { exact: true });
    const apiKey = () => page.getByLabelText("API key", { exact: true });

    async function providerOpen(values: HappyAgentCustomProviderValues, keySaved: boolean) {
        const onSave = vi.fn<(values: HappyAgentCustomProviderValues) => void>();
        const view = createRenderer();
        view.render(
            () => (
                <HappyAgentCustomProviderDialog
                    keySaved={keySaved}
                    loading={false}
                    onClose={noop}
                    onSave={onSave}
                    providerId="acme"
                    removing={false}
                    saving={false}
                    tunnelEndpoints={TUNNELS}
                    values={values}
                />
            ),
            { width: 860, height: 900 },
        );
        await view.ready();
        return onSave;
    }

    it("says its key goes and takes none when it moves to a tunnel", async () => {
        const onSave = await providerOpen(VALUES, true);
        await apiKey().fill(KEY);
        await where("Through a tunnel").click();
        await expect.element(page.getByText(DELETED)).toBeVisible();
        expect(apiKey().query()).toBeNull();
        expect(page.getByPlaceholder(KEPT).query()).toBeNull();
        await page.getByRole("radio", { name: "Ollama" }).click();
        await save().click();
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            ...VALUES,
            baseUrl: null,
            tunnelRoute: ROUTE,
        });
    });

    it("says nothing of a key it doesn't have when it moves to a tunnel", async () => {
        await providerOpen(VALUES, false);
        await where("Through a tunnel").click();
        await expect.element(page.getByRole("radio", { name: "Ollama" })).toBeVisible();
        expect(page.getByText(DELETED).query()).toBeNull();
    });

    it("keeps its key when the move to a tunnel is taken back unsaved", async () => {
        const onSave = await providerOpen(VALUES, true);
        await where("Through a tunnel").click();
        await where("Public address").click();
        await expect.element(page.getByPlaceholder(KEPT)).toBeVisible();
        await baseUrl().fill("https://other.example.com/v1");
        await expect.element(page.getByText(HINT)).toBeVisible();
        expect(page.getByPlaceholder(KEPT).query()).toBeNull();
        await save().click();
        await expect.element(page.getByText("Not saved")).toBeVisible();
        expect(onSave).not.toHaveBeenCalled();
    });

    // The server says a key is there for one through a tunnel: its endpoint's.
    it.each([true, false])(
        "starts with no key when it leaves a tunnel, key saved: %s",
        async (keySaved) => {
            const onSave = await providerOpen(
                { ...VALUES, baseUrl: null, tunnelRoute: ROUTE },
                keySaved,
            );
            expect(apiKey().query()).toBeNull();
            await where("Public address").click();
            await baseUrl().fill(STORED);
            await expect.element(apiKey()).toHaveValue("");
            await expect.element(page.getByText(NOT_COPIED)).toBeVisible();
            expect(page.getByPlaceholder(KEPT).query()).toBeNull();
            await save().click();
            expect(onSave).toHaveBeenLastCalledWith(VALUES);
            await apiKey().fill(KEY);
            await save().click();
            expect(onSave).toHaveBeenLastCalledWith({ ...VALUES, apiKey: KEY });
        },
    );
});
