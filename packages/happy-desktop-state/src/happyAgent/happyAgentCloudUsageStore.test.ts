import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HappyAgentCloudConnection } from "./happyAgentCloudProviders.js";
import type { HappyAgentCloudProvidersSnapshot } from "./happyAgentCloudProvidersStore.js";
import { happyAgentCloudUsageRead, type HappyAgentCloudUsageApi } from "./happyAgentCloudUsage.js";
import { happyAgentCloudUsageStoreCreate } from "./happyAgentCloudUsageStore.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";

/* Settings and the model picker read each pooled provider's usage while it is
 * on screen, every minute, only for the providers whose credentials the reader
 * can see. A provider the server refuses for good is dropped and not asked
 * again; an answer equal to the one held keeps its identity. */

const SAMPLED_AT = 1764400123456;

const SUMMARY = {
    providerId: "codex",
    sampledAt: SAMPLED_AT,
    pool: {
        accounts: 2,
        utilization: 33.5,
        windows: [
            { id: "fiveHour", durationMs: 18000000, utilization: 12.0 },
            { id: "weekly", durationMs: 604800000, utilization: 33.5 },
            { id: "someFutureWindow", durationMs: 1, utilization: 12 },
        ],
    },
    accounts: [
        {
            id: "cred_abc",
            label: "kirill@…",
            vendor: "codex",
            plan: "pro",
            active: true,
            metered: true,
            utilization: 63.0,
            windows: [
                {
                    id: "fiveHour",
                    durationMs: 18000000,
                    utilization: 20.0,
                    resetsAt: 1764401000000,
                },
                { id: "weekly", durationMs: 604800000, utilization: 63.0, resetsAt: 1764900000000 },
                { id: "someFutureWindow", durationMs: 1, utilization: 12, resetsAt: null },
            ],
            sampledAt: SAMPLED_AT,
        },
        {
            id: "cred_new",
            label: "new@…",
            vendor: "codex",
            plan: "pro",
            active: true,
            metered: true,
            utilization: 4.0,
            windows: [{ id: "weekly", durationMs: null, utilization: 4.0, resetsAt: null }],
            sampledAt: 1764399000000,
        },
        {
            id: "cred_key",
            label: "OpenAI API key",
            vendor: "openai",
            plan: null,
            active: true,
            metered: false,
            utilization: null,
            windows: [],
            sampledAt: null,
        },
    ],
};

it("reads the contract's summary, keeping unknowns null and leaving out windows it does not know", () => {
    const usage = happyAgentCloudUsageRead(SUMMARY);
    expect(usage.sampledAt).toBe(SAMPLED_AT);
    expect(usage.pool).toEqual({
        accounts: 2,
        utilization: 33.5,
        windows: [
            { id: "fiveHour", durationMs: 18000000, utilization: 12 },
            { id: "weekly", durationMs: 604800000, utilization: 33.5 },
        ],
    });
    expect(usage.accounts.map((account) => account.id)).toEqual([
        "cred_abc",
        "cred_new",
        "cred_key",
    ]);
    expect(usage.accounts[0]!.windows.map((window) => window.id)).toEqual(["fiveHour", "weekly"]);
    expect(usage.accounts[1]!.windows[0]).toMatchObject({ durationMs: null, resetsAt: null });
    expect(usage.accounts[2]).toMatchObject({ metered: false, utilization: null, plan: null });
    expect(
        happyAgentCloudUsageRead({
            providerId: "codex",
            sampledAt: null,
            pool: null,
            accounts: [],
        }),
    ).toEqual({ providerId: "codex", sampledAt: null, pool: null, accounts: [] });
});

const credential = {
    vendor: "codex",
    kind: "oauth",
    label: "kirill@…",
    enabled: true,
    state: "ready",
    reason: null,
    coolingUntil: null,
} as const;

function connection(id: string, visible = true): HappyAgentCloudConnection {
    return {
        id,
        name: id,
        scope: "team",
        vendors: ["codex"],
        models: [],
        enabled: true,
        credentialCount: 1,
        ...(visible ? { credentials: [{ ...credential, id: `${id}-cred` }] } : {}),
    };
}

/** A providers list held in place, changed by hand. */
function providersFake(connections: readonly HappyAgentCloudConnection[]) {
    let snapshot = { connections } as unknown as HappyAgentCloudProvidersSnapshot;
    const listeners = new Set<() => void>();
    return {
        get: () => snapshot,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        set(next: readonly HappyAgentCloudConnection[]) {
            snapshot = { connections: next } as unknown as HappyAgentCloudProvidersSnapshot;
            for (const listener of listeners) listener();
        },
        listeners,
    };
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

it("polls each visible provider while watched, and stops when unwatched", async () => {
    let utilization = 33.5;
    const usageRead = vi.fn(async (id: string) =>
        happyAgentCloudUsageRead({
            ...SUMMARY,
            providerId: id,
            pool: { ...SUMMARY.pool, utilization },
        }),
    );
    const api: HappyAgentCloudUsageApi = {
        usageRead,
        usageRefresh: usageRead,
        usageReset: vi.fn(),
    };
    const providers = providersFake([connection("codex"), connection("hidden", false)]);
    const store = happyAgentCloudUsageStoreCreate({ api, providers, intervalMs: 1000 });

    const unsubscribe = store.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(usageRead.mock.calls).toEqual([["codex"]]);
    const first = store.get().readings.get("codex")!;
    expect(first.usage?.pool?.utilization).toBe(33.5);

    await vi.advanceTimersByTimeAsync(4000);
    expect(usageRead).toHaveBeenCalledTimes(5);
    // The same answers again change nothing the UI holds.
    expect(store.get().readings.get("codex")).toBe(first);

    utilization = 40;
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.get().readings.get("codex")?.usage?.pool?.utilization).toBe(40);

    // A provider that appears is read at once.
    providers.set([connection("codex"), connection("claude-code")]);
    await vi.advanceTimersByTimeAsync(0);
    expect(usageRead).toHaveBeenLastCalledWith("claude-code");
    expect(store.get().readings.has("claude-code")).toBe(true);

    unsubscribe();
    expect(providers.listeners.size).toBe(0);
    const calls = usageRead.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(usageRead).toHaveBeenCalledTimes(calls);
});

it("drops a provider refused for good, and keeps the last reading through a passing failure", async () => {
    let failure: Error | undefined;
    const api: HappyAgentCloudUsageApi = {
        usageRead: vi.fn(async (id: string) => {
            if (id === "private")
                throw new HappyCloudRequestRefusal("Not yours.", "forbidden", 403, undefined);
            if (failure) throw failure;
            return happyAgentCloudUsageRead({ ...SUMMARY, providerId: id });
        }),
        usageRefresh: async (id: string) =>
            happyAgentCloudUsageRead({ ...SUMMARY, providerId: id }),
        usageReset: vi.fn(),
    };
    const providers = providersFake([connection("codex"), connection("private")]);
    const store = happyAgentCloudUsageStoreCreate({ api, providers, intervalMs: 1000 });
    store.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().readings.has("private")).toBe(false);
    const held = store.get().readings.get("codex");
    expect(held?.usage).toBeDefined();

    failure = new Error("offline");
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.get().readings.get("codex")).toBe(held);
    // The refused one is not asked again.
    expect(vi.mocked(api.usageRead).mock.calls.filter(([id]) => id === "private")).toHaveLength(1);
});
