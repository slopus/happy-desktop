import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HappyAgentCloudConnection } from "./happyAgentCloudProviders.js";
import type { HappyAgentCloudProvidersSnapshot } from "./happyAgentCloudProvidersStore.js";
import {
    happyAgentCloudUsageHistoryRead,
    happyAgentCloudUsageRead,
    type HappyAgentCloudUsageApi,
} from "./happyAgentCloudUsage.js";
import { happyAgentCloudUsageStoreCreate } from "./happyAgentCloudUsageStore.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";

/* Settings reads each pooled provider's usage while it is on screen: the
 * summary every minute, the day's history every fifth time, only for the
 * providers whose credentials the reader can see. A provider the server
 * refuses for good is dropped and not asked again; an answer equal to the
 * one held keeps its identity. */

const SUMMARY = {
    providerId: "codex",
    now: 1764400000000,
    horizonMs: 18000000,
    pool: {
        accounts: 6,
        capacity: 42.0,
        burnPerHour: 6.1,
        regen: 10.0,
        projected: 21.5,
        status: "warn",
        emptyAt: 1764405000000,
        nextResetAt: 1764403000000,
        nextResetRegen: 16.7,
    },
    accounts: [
        {
            id: "cred_abc",
            label: "kirill@…",
            vendor: "codex",
            plan: "pro",
            state: "ready",
            metered: true,
            remaining: 37.0,
            windows: [
                { id: "fiveHour", durationMs: 18000000, remaining: 80.0, resetsAt: 1764401000000 },
                { id: "weekly", durationMs: 604800000, remaining: 37.0, resetsAt: 1764900000000 },
                { id: "someFutureWindow", remaining: 12, resetsAt: null },
            ],
            resetsAt: 1764900000000,
            sampledAt: 1764399000000,
            status: "normal",
        },
        {
            id: "cred_key",
            label: "OpenAI API key",
            vendor: "openai",
            plan: null,
            state: "ready",
            metered: false,
            remaining: null,
            windows: [],
            resetsAt: null,
            sampledAt: null,
            status: "unknown",
        },
    ],
};

const HISTORY = {
    providerId: "codex",
    now: 1764400000000,
    since: 1764313600000,
    stepMs: 300000,
    pool: [
        {
            at: 1764313800000,
            capacity: 63.2,
            burnPerHour: 4.1,
            regen: 0.0,
            projected: 42.7,
            status: "normal",
        },
    ],
    accounts: [
        {
            id: "cred_abc",
            samples: [{ at: 1764313900000, remaining: 80.0, windows: [] }],
        },
    ],
    resets: [{ accountId: "cred_abc", windowId: "weekly", at: 1764390000000, gained: 92.0 }],
};

it("reads the contract's summary and history, leaving out what it does not know", () => {
    const usage = happyAgentCloudUsageRead(SUMMARY);
    expect(usage.pool).toMatchObject({ capacity: 42, projected: 21.5, status: "warn" });
    expect(usage.accounts.map((account) => account.id)).toEqual(["cred_abc", "cred_key"]);
    expect(usage.accounts[0]!.windows.map((window) => window.id)).toEqual(["fiveHour", "weekly"]);
    expect(usage.accounts[1]).toMatchObject({ metered: false, remaining: null, plan: null });
    expect(happyAgentCloudUsageRead({ ...SUMMARY, pool: null }).pool).toBeNull();

    const history = happyAgentCloudUsageHistoryRead(HISTORY);
    expect(history.pool).toHaveLength(1);
    expect(history.accounts.get("cred_abc")).toEqual([{ at: 1764313900000, remaining: 80 }]);
    expect(history.resets).toEqual([
        { accountId: "cred_abc", windowId: "weekly", at: 1764390000000, gained: 92 },
    ]);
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
        source: "tenant",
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

it("polls each visible provider while watched, history every fifth time, and stops when unwatched", async () => {
    const usageRead = vi.fn(async (id: string) =>
        happyAgentCloudUsageRead({ ...SUMMARY, providerId: id }),
    );
    const usageHistoryRead = vi.fn(async (id: string) =>
        happyAgentCloudUsageHistoryRead({ ...HISTORY, providerId: id }),
    );
    const api: HappyAgentCloudUsageApi = { usageRead, usageHistoryRead };
    const providers = providersFake([connection("codex"), connection("hidden", false)]);
    const store = happyAgentCloudUsageStoreCreate({ api, providers, intervalMs: 1000 });

    const unsubscribe = store.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(usageRead.mock.calls).toEqual([["codex"]]);
    expect(usageHistoryRead.mock.calls).toEqual([["codex", 24]]);
    const first = store.get().readings.get("codex")!;
    expect(first.usage?.pool?.capacity).toBe(42);
    expect(first.history?.resets).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(4000);
    expect(usageRead).toHaveBeenCalledTimes(5);
    expect(usageHistoryRead).toHaveBeenCalledTimes(1);
    // The same answers again change nothing the UI holds.
    expect(store.get().readings.get("codex")).toBe(first);

    await vi.advanceTimersByTimeAsync(1000);
    expect(usageHistoryRead).toHaveBeenCalledTimes(2);
    expect(store.get().readings.get("codex")).toBe(first);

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
        usageHistoryRead: vi.fn(async (id: string) =>
            happyAgentCloudUsageHistoryRead({ ...HISTORY, providerId: id }),
        ),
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
