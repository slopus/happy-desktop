import { afterEach, expect, it, vi } from "vitest";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentOnboardingStoreCreate } from "./happyAgentOnboardingStore.js";

/*
 * A solo Happy Agent learns that onboarding is complete from the host that set
 * it up, and from nobody else. While the host owes it, the store writes it
 * until the Happy Agent says so itself; it is silent about failures, and it
 * never writes for a Happy Cloud server or a Happy Agent that answers for a
 * team.
 */

const steps = {
    profile: { done: false },
    project: { done: true },
    providers: { done: true, signedIn: ["claude"] },
};
const UNFINISHED = { completed: false, steps };

afterEach(() => vi.useRealTimers());

/** A solo Happy Agent that records what it is asked, and completes when told. */
function agentCreate(
    initial: object,
    options: { readonly cloud?: boolean; readonly failures?: number } = {},
) {
    let state = initial;
    let failures = options.failures ?? 0;
    const calls: string[] = [];
    const client = {
        endpoint: "http://happy-agent.test/",
        getOnboarding: async () => {
            calls.push("GET");
            return state;
        },
        completeOnboarding: async () => {
            calls.push("POST");
            if (failures > 0) {
                failures -= 1;
                throw new Error("503 unavailable");
            }
            state = { ...state, completed: true };
            return { completed: true };
        },
    } as never;
    const { source, writer } = happyAgentSyncCreate();
    const store = happyAgentOnboardingStoreCreate(client, source, {
        // As the local connection makes it: its own setup flow is never begun.
        setupActive: false,
        guidedMobileSetup: true,
        ...(options.cloud ? { cloudRequest: async () => state } : {}),
    });
    const unsubscribe = store.subscribe(() => undefined);
    return {
        store,
        calls,
        writer,
        unsubscribe,
        posts: () => calls.filter((call) => call === "POST").length,
        /** The connection is up and the Happy Agent has said where its onboarding stands. */
        connect(next: object = state) {
            state = next;
            writer.bootstrapReceived({ cursor: "0001", onboarding: state } as never);
        },
        replace(next: object) {
            state = next;
        },
    };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

it("writes nothing while the host has not finished its setup", async () => {
    const agent = agentCreate(UNFINISHED);
    agent.connect();
    await settle();
    expect(agent.store.get().state?.completed).toBe(false);
    expect(agent.posts()).toBe(0);
    agent.unsubscribe();
});

it("tells the Happy Agent once the host owes it, and stops when it says so", async () => {
    const agent = agentCreate(UNFINISHED);
    agent.connect();
    await vi.waitFor(() => expect(agent.store.get().state).toBeDefined());
    agent.store.onboardingCompleteOwed(true);
    await vi.waitFor(() => expect(agent.store.get().state?.completed).toBe(true));
    expect(agent.posts()).toBe(1);
    // Said again, and read again, it is not written again.
    agent.store.onboardingCompleteOwed(true);
    agent.store.onboardingRead();
    await settle();
    expect(agent.posts()).toBe(1);
    agent.unsubscribe();
});

it("waits for the Happy Agent's own answer before writing", async () => {
    const agent = agentCreate(UNFINISHED);
    agent.store.onboardingCompleteOwed(true);
    await settle();
    // Owed, but nothing is known of this Happy Agent yet.
    expect(agent.calls).toEqual([]);
    agent.connect();
    await vi.waitFor(() => expect(agent.store.get().state?.completed).toBe(true));
    expect(agent.posts()).toBe(1);
    agent.unsubscribe();
});

it("leaves a Happy Agent that already says complete alone", async () => {
    const agent = agentCreate({ completed: true, steps });
    agent.store.onboardingCompleteOwed(true);
    agent.connect();
    await settle();
    expect(agent.store.get().state?.completed).toBe(true);
    expect(agent.posts()).toBe(0);
    agent.unsubscribe();
});

it("asks again after a failure, quietly, until it is taken", async () => {
    vi.useFakeTimers();
    const agent = agentCreate(UNFINISHED, { failures: 2 });
    agent.connect();
    agent.store.onboardingCompleteOwed(true);
    await vi.advanceTimersByTimeAsync(100);
    expect(agent.posts()).toBe(1);
    // A failed write is nobody's screen: no error, nothing pending.
    expect(agent.store.get().error).toBeUndefined();
    expect(agent.store.get().pending).toBe(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(agent.posts()).toBe(2);
    // Each wait is longer than the last.
    await vi.advanceTimersByTimeAsync(2_000);
    expect(agent.posts()).toBe(2);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(agent.posts()).toBe(3);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(agent.store.get().state?.completed).toBe(true);
    expect(agent.posts()).toBe(3);
    agent.unsubscribe();
});

it("stops asking the moment the host no longer owes it", async () => {
    vi.useFakeTimers();
    const agent = agentCreate(UNFINISHED, { failures: 100 });
    agent.connect();
    agent.store.onboardingCompleteOwed(true);
    await vi.advanceTimersByTimeAsync(100);
    expect(agent.posts()).toBe(1);
    // The shell is looking at another Happy Agent now, or setup was reopened.
    agent.store.onboardingCompleteOwed(false);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(agent.posts()).toBe(1);
    agent.unsubscribe();
});

it("writes nothing while the connection is down, and writes when it is back", async () => {
    const agent = agentCreate(UNFINISHED);
    agent.connect();
    await vi.waitFor(() => expect(agent.store.get().state).toBeDefined());
    agent.writer.updateReceived({ kind: "disconnected" } as never);
    await vi.waitFor(() => expect(agent.store.get().available).toBe(false));
    agent.store.onboardingCompleteOwed(true);
    await settle();
    expect(agent.posts()).toBe(0);
    agent.writer.updateReceived({ kind: "connected" } as never);
    await vi.waitFor(() => expect(agent.store.get().state?.completed).toBe(true));
    expect(agent.posts()).toBe(1);
    agent.unsubscribe();
});

it("stops when the last surface leaves and picks up when one returns", async () => {
    vi.useFakeTimers();
    const agent = agentCreate(UNFINISHED, { failures: 1 });
    agent.connect();
    agent.store.onboardingCompleteOwed(true);
    await vi.advanceTimersByTimeAsync(100);
    expect(agent.posts()).toBe(1);
    agent.unsubscribe();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(agent.posts()).toBe(1);
    const again = agent.store.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(100);
    expect(agent.posts()).toBe(2);
    expect(agent.store.get().state?.completed).toBe(true);
    again();
});

it("never completes a Happy Cloud server from here", async () => {
    const agent = agentCreate(
        { completed: false, steps, server: { completed: false, steps: {} } },
        { cloud: true },
    );
    agent.store.onboardingCompleteOwed(true);
    agent.connect();
    await settle();
    expect(agent.posts()).toBe(0);
    agent.unsubscribe();
});

it.each([
    ["a member's own state", { member: { completed: false, steps: {} } }],
    ["a server-wide state", { server: { completed: false, steps: {} } }],
])("never completes a Happy Agent that answers for a team: %s", async (_name, team) => {
    const agent = agentCreate({ completed: false, steps, ...team });
    agent.store.onboardingCompleteOwed(true);
    agent.connect();
    await settle();
    expect(agent.store.get().state?.completed).toBe(false);
    expect(agent.posts()).toBe(0);
    agent.unsubscribe();
});
