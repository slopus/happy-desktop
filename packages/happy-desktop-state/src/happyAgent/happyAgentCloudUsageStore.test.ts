import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HappyAgentCloudConnection } from "./happyAgentCloudProviders.js";
import type { HappyAgentCloudProvidersSnapshot } from "./happyAgentCloudProvidersStore.js";
import {
    happyAgentCloudUsageHistoryRead,
    happyAgentCloudUsageRead,
    type HappyAgentCloudUsageApi,
} from "./happyAgentCloudUsage.js";
import {
    happyAgentCloudUsageFrame,
    happyAgentCloudUsageStoreCreate,
} from "./happyAgentCloudUsageStore.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";

/* Settings reads each pooled provider's usage while it is on screen: the
 * summary every minute, and the series over the chart's frame once per worker
 * run, only for the providers whose credentials the reader can see. A
 * provider the server refuses for good is dropped and not asked again; an
 * answer equal to the one held keeps its identity. */

const COMPUTED_AT = 1764400123456;

const SUMMARY = {
    providerId: "codex",
    computedAt: COMPUTED_AT,
    stepMs: 600000,
    pool: {
        accounts: 3,
        routable: 2,
        coverage: 0.67,
        partial: false,
        utilization: 38.0,
        burn: 52.0,
        status: "normal",
        peak: 71.0,
        peakAt: 1764800000000,
        availability: "warn",
        blockedNow: false,
        saturatesAt: 1764600000000,
        blockedHours: 6.5,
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
            burn: 80.0,
            status: "warn",
            peak: 100.0,
            peakAt: 1764600000000,
            saturatesAt: 1764500000000,
            juice: 18,
            juiceBase: "Pro",
            juiceSource: "seed",
            costPerPercent: 0.4619,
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
            sampledAt: 1764399000000,
        },
        {
            id: "cred_new",
            label: "new@…",
            vendor: "codex",
            plan: "pro",
            active: true,
            metered: true,
            utilization: 4.0,
            burn: null,
            status: null,
            peak: null,
            peakAt: null,
            saturatesAt: null,
            windows: [],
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
            burn: null,
            status: null,
            peak: null,
            peakAt: null,
            saturatesAt: null,
            windows: [],
            sampledAt: null,
        },
    ],
};

const SERIES = {
    providerId: "codex",
    computedAt: COMPUTED_AT,
    stepMs: 600000,
    from: 1763712000000,
    to: 1765180800000,
    pool: {
        observed: [
            { at: 1764399000000, utilization: 31.0, burn: null },
            { at: 1764399600000, utilization: 38.0, burn: 52.0 },
        ],
        forecast: [
            { at: COMPUTED_AT, utilization: 38.0 },
            { at: 1764400200000, utilization: 38.2 },
        ],
    },
    accounts: [
        {
            id: "cred_abc",
            observed: [{ at: 1764399600000, utilization: 63.0, burn: 80.0 }],
            forecast: [],
            resets: [
                { at: 1764390000000, windowId: "weekly", predicted: false, gained: 92.0 },
                { at: 1764900000000, windowId: "weekly", predicted: true, gained: 63.0 },
            ],
        },
    ],
};

it("reads the contract's summary and series, keeping unknowns null and leaving out what it does not know", () => {
    const usage = happyAgentCloudUsageRead(SUMMARY);
    expect(usage.pool).toMatchObject({
        burn: 52,
        availability: "warn",
        saturatesAt: 1764600000000,
    });
    expect(usage.accounts.map((account) => account.id)).toEqual([
        "cred_abc",
        "cred_new",
        "cred_key",
    ]);
    expect(usage.accounts[0]!.windows.map((window) => window.id)).toEqual(["fiveHour", "weekly"]);
    expect(usage.accounts[0]).toMatchObject({
        juice: 18,
        juiceBase: "Pro",
        juiceSource: "seed",
        costPerPercent: 0.4619,
    });
    expect(usage.accounts[1]).toMatchObject({
        burn: null,
        status: null,
        utilization: 4,
        juice: null,
        juiceBase: null,
        juiceSource: null,
        costPerPercent: null,
    });
    expect(usage.accounts[2]).toMatchObject({ metered: false, utilization: null, plan: null });
    expect(
        happyAgentCloudUsageRead({
            providerId: "codex",
            computedAt: null,
            pool: null,
            accounts: [],
        }),
    ).toMatchObject({ computedAt: null, pool: null, accounts: [] });

    const series = happyAgentCloudUsageHistoryRead(SERIES);
    expect(series.pool.observed[0]).toEqual({ at: 1764399000000, utilization: 31, burn: null });
    expect(series.pool.forecast).toHaveLength(2);
    expect(series.accounts.get("cred_abc")?.resets.map((reset) => reset.predicted)).toEqual([
        false,
        true,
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

const FRAME = { from: 1763712000000, to: 1765180800000 };

it("polls each visible provider while watched, the series once per worker run, and stops when unwatched", async () => {
    let computedAt = COMPUTED_AT;
    const usageRead = vi.fn(async (id: string) =>
        happyAgentCloudUsageRead({ ...SUMMARY, providerId: id, computedAt }),
    );
    const usageSeriesRead = vi.fn(async (id: string) =>
        happyAgentCloudUsageHistoryRead({ ...SERIES, providerId: id }),
    );
    const api: HappyAgentCloudUsageApi = { usageRead, usageSeriesRead };
    const providers = providersFake([connection("codex"), connection("hidden", false)]);
    const store = happyAgentCloudUsageStoreCreate({
        api,
        providers,
        intervalMs: 1000,
        frame: () => FRAME,
    });

    const unsubscribe = store.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(usageRead.mock.calls).toEqual([["codex"]]);
    expect(usageSeriesRead.mock.calls).toEqual([["codex", FRAME.from, FRAME.to]]);
    const first = store.get().readings.get("codex")!;
    expect(first.usage?.pool?.burn).toBe(52);
    expect(first.history?.accounts.get("cred_abc")?.resets).toHaveLength(2);

    await vi.advanceTimersByTimeAsync(4000);
    expect(usageRead).toHaveBeenCalledTimes(5);
    // The worker has not run again: the series would be the same rows.
    expect(usageSeriesRead).toHaveBeenCalledTimes(1);
    // The same answers again change nothing the UI holds.
    expect(store.get().readings.get("codex")).toBe(first);

    computedAt += 600000;
    await vi.advanceTimersByTimeAsync(1000);
    expect(usageSeriesRead).toHaveBeenCalledTimes(2);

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

it("asks for no series before the worker's first run", async () => {
    const usageSeriesRead = vi.fn(async (id: string) =>
        happyAgentCloudUsageHistoryRead({ ...SERIES, providerId: id }),
    );
    const api: HappyAgentCloudUsageApi = {
        usageRead: async (id) =>
            happyAgentCloudUsageRead({
                providerId: id,
                computedAt: null,
                pool: null,
                accounts: [],
            }),
        usageSeriesRead,
    };
    const store = happyAgentCloudUsageStoreCreate({
        api,
        providers: providersFake([connection("codex")]),
        intervalMs: 1000,
    });
    store.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(2000);
    expect(store.get().readings.get("codex")?.usage?.pool).toBeNull();
    expect(usageSeriesRead).not.toHaveBeenCalled();
});

it("frames this week and the days either side on the local calendar", () => {
    const wednesday = new Date(2026, 10, 25, 14, 40).getTime();
    expect(happyAgentCloudUsageFrame(wednesday)).toEqual({
        from: new Date(2026, 10, 20).getTime(),
        to: new Date(2026, 11, 7).getTime(),
    });
    // Just after Monday midnight the frame has moved on a week.
    expect(happyAgentCloudUsageFrame(new Date(2026, 10, 30, 0, 20).getTime()).from).toBe(
        new Date(2026, 10, 27).getTime(),
    );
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
        usageSeriesRead: vi.fn(async (id: string) =>
            happyAgentCloudUsageHistoryRead({ ...SERIES, providerId: id }),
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
