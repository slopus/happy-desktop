import { afterEach, expect, it, vi } from "vitest";
import { serverSessionsStoreCreate, type ServerSession } from "./serverSessionsStore.js";

afterEach(() => vi.useRealTimers());

it("reads the sign-ins again after a first read that failed, instead of never knowing them", async () => {
    vi.useFakeTimers();
    const answers: (() => Promise<readonly ServerSession[]>)[] = [
        () => Promise.reject(new Error("The shell did not answer.")),
        () => Promise.resolve([{ connectionId: "cloud-acme", state: "signedIn" }]),
    ];
    const get = vi.fn(() => answers.shift()!());
    const store = serverSessionsStoreCreate({ get, subscribe: () => () => undefined });
    const stop = store.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(get).toHaveBeenCalledTimes(1);
    expect(store.get().loaded).toBe(false);
    // Tried again a moment later, unasked.
    await vi.advanceTimersByTimeAsync(500);
    expect(get).toHaveBeenCalledTimes(2);
    expect(store.get()).toEqual({
        loaded: true,
        sessions: new Map([["cloud-acme", { connectionId: "cloud-acme", state: "signedIn" }]]),
    });
    stop();
});

it("reads the sign-ins afresh when asked, for whoever must not decide on a copy that may be behind", async () => {
    let held: readonly ServerSession[] = [];
    const store = serverSessionsStoreCreate({
        get: async () => held,
        subscribe: () => () => undefined,
    });
    const stop = store.subscribe(() => undefined);
    await Promise.resolve();
    expect(store.get().sessions.size).toBe(0);
    // The shell holds a sign-in it has not said changed yet.
    held = [{ connectionId: "cloud-acme", state: "signedIn" }];
    await expect(store.refresh()).resolves.toBe(true);
    expect(store.get().sessions.get("cloud-acme")?.state).toBe("signedIn");
    stop();
    // Nobody listens: nothing is read.
    await expect(store.refresh()).resolves.toBe(false);
});
