import { expect, it, vi } from "vitest";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { happyAgentCloudProvidersApiCreate } from "./happyAgentCloudProviders.js";
import { happyAgentCloudProvidersStoreCreate } from "./happyAgentCloudProvidersStore.js";

const deepseek = "happy-inference/deepseek/deepseek-v4.1-flash-1214";
const kimi = "happy-inference/moonshotai/kimi-k3.1-pro";
const provider = {
    id: "happy-inference",
    name: "Happy Inference",
    pluginId: "inference",
    pluginName: "Happy Inference",
    models: [
        { id: deepseek, name: "DeepSeek V4.1 Flash 1214", contextWindow: 1048576 },
        { id: kimi, name: "Kimi K3.1 Pro", contextWindow: 1048576 },
    ],
    modelIds: [],
    canManage: true,
};

it("follows availability, saves only selected team model IDs, and removes the provider without changing credentials", async () => {
    let installed = false;
    let canManage = true;
    let selected: string[] = [];
    const writes: unknown[] = [];
    const api = happyAgentCloudProvidersApiCreate(async (method, path, body) => {
        if (path === "v0/permissions") return { granted: ["providers.manage"] };
        if (path === "v0/provider-clis") return {};
        if (method === "GET")
            return {
                providers: [],
                ...(installed
                    ? { pluginProviders: [{ ...provider, canManage, modelIds: selected }] }
                    : {}),
            };
        writes.push({ method, path, body });
        if (
            !body ||
            typeof body !== "object" ||
            !("modelIds" in body) ||
            !Array.isArray(body.modelIds)
        )
            throw new Error("Expected model IDs");
        selected = body.modelIds;
        return { provider: { ...provider, modelIds: selected } };
    });
    const { source: sync, writer } = happyAgentSyncCreate();
    using store = happyAgentCloudProvidersStoreCreate({ api, sync });
    store.subscribe(() => undefined);
    let seq = 0;
    const changed = () => {
        const cursor = String(++seq);
        writer.updateReceived({
            kind: "event",
            cursor,
            event: { cursor, occurredAt: seq, payload: {}, type: "config.updated" },
        });
    };
    await vi.waitFor(() => expect(store.get().loading).toBe(false));
    expect(store.get().pluginProviders).toEqual([]);
    installed = true;
    changed();
    await vi.waitFor(() =>
        expect(store.get().pluginProviders).toEqual([{ ...provider, image: null }]),
    );
    store.pluginProviderOpen(provider.id);
    store.pluginProviderSave();
    store.pluginModelUpdate("unknown", true);
    expect(store.get().pluginEditor?.modelIds).toEqual([]);
    store.pluginModelUpdate(deepseek, true);
    store.pluginProviderSave();
    store.pluginProviderSave();
    await vi.waitFor(() => expect(store.get().pluginEditor).toBeUndefined());
    store.pluginProviderOpen(provider.id);
    expect(store.get().pluginEditor?.modelIds).toEqual([deepseek]);
    store.pluginModelUpdate(kimi, true);
    store.pluginModelUpdate(deepseek, false);
    store.pluginProviderSave();
    await vi.waitFor(() => expect(store.get().pluginEditor).toBeUndefined());
    store.pluginProviderOpen(provider.id);
    store.pluginProviderRemove();
    await vi.waitFor(() => expect(store.get().pluginEditor).toBeUndefined());
    expect(writes).toEqual(
        [[deepseek], [kimi], []].map((modelIds) => ({
            method: "PUT",
            path: "v0/cloud/providers/plugins/happy-inference",
            body: { modelIds },
        })),
    );
    store.pluginProviderOpen(provider.id);
    canManage = false;
    changed();
    await vi.waitFor(() => expect(store.get().pluginEditor).toBeUndefined());
    store.pluginProviderOpen(provider.id);
    expect(store.get().pluginEditor).toBeUndefined();
    installed = false;
    changed();
    await vi.waitFor(() => expect(store.get().pluginProviders).toEqual([]));
});

it("keeps choices on a refused write and closes the editor on plugin removal", async () => {
    let installed = true;
    const api = happyAgentCloudProvidersApiCreate(async (method, path) => {
        if (path === "v0/permissions") return { granted: ["providers.manage"] };
        if (method === "PUT") throw new UserError("Access denied");
        return { providers: [], pluginProviders: installed ? [provider] : [] };
    });
    const { source: sync, writer } = happyAgentSyncCreate();
    using store = happyAgentCloudProvidersStoreCreate({ api, sync });
    store.subscribe(() => undefined);
    await vi.waitFor(() => expect(store.get().pluginProviders).toHaveLength(1));
    store.pluginProviderOpen(provider.id);
    store.pluginModelUpdate(kimi, true);
    store.pluginProviderSave();
    await vi.waitFor(() =>
        expect(store.get().pluginEditor).toMatchObject({
            saving: false,
            error: "Access denied",
            modelIds: [kimi],
        }),
    );
    expect(store.get().pluginProviders[0]?.modelIds).toEqual([]);
    installed = false;
    writer.updateReceived({
        kind: "event",
        cursor: "1",
        event: { cursor: "1", occurredAt: 1, payload: {}, type: "config.updated" },
    });
    await vi.waitFor(() => expect(store.get().pluginEditor).toBeUndefined());
});
