import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import "../../styles.css";
import { createRenderer } from "../../testing";
import {
    HappyAgentCustomProviderDialog,
    type HappyAgentCustomProviderValues,
} from "./HappyAgentCustomProviderDialog";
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
