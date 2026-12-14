import { expect, it, vi } from "vitest";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentOnboardingCovers,
    happyAgentOnboardingStoreCreate,
} from "./happyAgentOnboardingStore.js";
import type { HappyAgentOnboardingLanding } from "./happyAgentOnboardingGates.js";
import type { HappyAgentPhonePairingHost } from "./happyAgentPhonePairing.js";

/* A Happy Cloud server deployed before onboarding gates sends no `gates`. The
 * reader keeps the onboarding that server always had: no gate flow, and none
 * of the gate routes are called, even with Happy Cloud's own routes at hand. */

const steps = {
    profile: { done: true },
    project: { done: true },
    providers: { done: true, signedIn: [] },
};

function storeCreate(
    onboarding: object,
    onFinished?: (
        landing: HappyAgentOnboardingLanding,
        signal: AbortSignal,
    ) => void | Promise<void>,
    landOn: "chief" | "home" = "home",
    overrides: {
        complete?: () => object | Promise<object>;
        read?: () => object;
        joined?: boolean;
        phonePairing?: HappyAgentPhonePairingHost;
        resumedFromPhone?: boolean;
    } = {},
) {
    const calls: string[] = [];
    const client = {
        endpoint: "https://srv.example/",
        getOnboarding: async () => {
            calls.push("GET v0/onboarding");
            return overrides.read?.() ?? onboarding;
        },
        completeOnboarding: async () => {
            calls.push("POST v0/onboarding/complete");
            return (
                overrides.complete?.() ??
                (landOn === "chief"
                    ? {
                          completed: true,
                          firstCompletion: true,
                          landOn,
                          landingAgentId: "chief-agent",
                      }
                    : { completed: true, firstCompletion: true, landOn })
            );
        },
    } as never;
    const { source, writer } = happyAgentSyncCreate();
    const store = happyAgentOnboardingStoreCreate(client, source, {
        setupActive: true,
        ...(onFinished ? { onFinished } : {}),
        ...(overrides.phonePairing ? { phonePairing: overrides.phonePairing } : {}),
        ...(overrides.resumedFromPhone ? { resumedFromPhone: () => true } : {}),
        cloudRequest: async (method, path) => {
            calls.push(`${method} ${path}`);
            // A skip answers with the onboarding, that gate now skipped.
            const skipped = /^v0\/onboarding\/gates\/(.+)\/skip$/u.exec(path)?.[1];
            const { gates } = onboarding as { gates?: readonly { id: string }[] };
            return {
                ...onboarding,
                ...(gates
                    ? {
                          gates: gates.map((gate) =>
                              gate.id === skipped ? { ...gate, status: "skipped" } : gate,
                          ),
                      }
                    : {}),
            };
        },
    });
    const unsubscribe = store.subscribe(() => undefined);
    store.onboardingShow(true, overrides.joined);
    writer.onboardingReceived({
        onboarding: onboarding as never,
        profile: null as never,
        suggestedPhoto: null,
    });
    return { store, calls, unsubscribe, writer };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

it("leaves a reader the server sends home in no conversation", async () => {
    const open = vi.fn();
    const { store, calls, unsubscribe } = storeCreate(
        { finished: false, completed: false, gates: [mobileOpen], steps },
        open,
    );
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    store.gateContinue("mobileApp");
    await vi.waitFor(() => expect(happyAgentOnboardingCovers(store.get())).toBe(false));
    expect(calls).toContain("POST v0/onboarding/complete");
    expect(open).not.toHaveBeenCalled();
    unsubscribe();
});

it("refreshes stale gates after a refused completion without retrying", async () => {
    const onboarding = { finished: false, completed: false, gates: [mobileOpen], steps };
    const complete = vi.fn(() => {
        throw new Error("409 onboarding_incomplete");
    });
    const { store, calls, unsubscribe } = storeCreate(onboarding, vi.fn(), "home", {
        complete,
        read: () =>
            complete.mock.calls.length === 0
                ? onboarding
                : { ...onboarding, gates: [{ ...teammatesOpen, blocking: true }] },
    });
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    store.gateContinue("mobileApp");
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("teammates"));
    expect(calls.at(-1)).toBe("GET v0/onboarding");
    expect(complete).toHaveBeenCalledTimes(1);
    unsubscribe();
});

it("returns home if the handoff fails after a successful completion", async () => {
    const open = vi.fn((_landing: HappyAgentOnboardingLanding, _signal: AbortSignal) => {
        throw new Error("Cannot open chat");
    });
    const { store, calls, unsubscribe } = storeCreate(
        { finished: false, completed: false, gates: [mobileOpen], steps },
        open,
        "chief",
    );
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    store.gateContinue("mobileApp");
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(open.mock.calls[0]?.[0].agentId).toBe("chief-agent");
    expect(calls.filter((call) => call === "POST v0/onboarding/complete")).toHaveLength(1);
    expect(happyAgentOnboardingCovers(store.get())).toBe(false);
    unsubscribe();
});

it("keeps a server without gates on its old onboarding", async () => {
    const { store, calls, unsubscribe } = storeCreate({ completed: false, steps });
    await settle();
    const snapshot = store.get();
    expect(snapshot.flow).toBeUndefined();
    expect(snapshot.state?.completed).toBe(false);
    expect(calls.filter((call) => call !== "GET v0/onboarding")).toEqual([]);
    unsubscribe();
});

it("shows the gate flow once the server sends gates", async () => {
    const gate = {
        id: "profile",
        scope: "member",
        requirement: "required",
        status: "open",
        blocking: true,
        canComplete: true,
        data: {},
    };
    const { store, unsubscribe } = storeCreate({
        completed: false,
        blocking: ["profile"],
        gates: [gate],
        steps,
    });
    await settle();
    expect(store.get().flow?.current?.id).toBe("profile");
    unsubscribe();
});

/* On a v6 server `completed` is the legacy flag: it can be true while an
 * optional gate is still open for the reader. `finished` says whether anything
 * is left; a server that predates it is read from its gates, never `completed`. */

const mobileOpen = {
    id: "mobileApp",
    scope: "member",
    requirement: "optional",
    status: "open",
    blocking: false,
    canComplete: true,
    data: {},
};

const teammatesOpen = {
    id: "teammates",
    scope: "server",
    requirement: "optional",
    status: "open",
    blocking: false,
    canComplete: true,
    data: { invited: false, members: 1 },
};

it("shows an open optional gate while finished is false, though completed is true", async () => {
    const { store, calls, unsubscribe } = storeCreate({
        finished: false,
        completed: true,
        blocking: [],
        gates: [mobileOpen],
        steps,
    });
    await settle();
    expect(store.get().flow?.current?.id).toBe("mobileApp");
    expect(calls).not.toContain("POST v0/onboarding/complete");
    unsubscribe();
});

it("shows an open optional gate from a server without finished, though completed is true", async () => {
    const { store, unsubscribe } = storeCreate({
        completed: true,
        blocking: [],
        gates: [mobileOpen],
        steps,
    });
    await settle();
    expect(store.get().flow?.current?.id).toBe("mobileApp");
    unsubscribe();
});

it("shows nothing once the server says finished", async () => {
    const { store, unsubscribe } = storeCreate({
        finished: true,
        completed: true,
        blocking: [],
        gates: [mobileOpen],
        steps,
    });
    await settle();
    expect(store.get().flow).toBeDefined();
    expect(store.get().flow?.current).toBeUndefined();
    unsubscribe();
});

/* A reader lands in their own Chief of Staff's welcome, or home when the server says so. */

it("holds the cover until the reader's Chief of Staff conversation opens", async () => {
    let opened = () => {};
    const opening = new Promise<void>((resolve) => {
        opened = resolve;
    });
    const selected: HappyAgentOnboardingLanding[] = [];
    const { store, calls, unsubscribe } = storeCreate(
        { finished: false, completed: false, blocking: [], gates: [mobileOpen], steps },
        (landing) => {
            selected.push(landing);
            return opening;
        },
        "chief",
    );
    await settle();
    store.gateContinue("mobileApp");
    await settle();
    expect(calls).toContain("POST v0/onboarding/gates/mobileApp/skip");
    expect(calls).toContain("POST v0/onboarding/complete");
    expect(selected).toEqual([{ agentId: "chief-agent" }]);
    expect(store.get().flow?.screen).toBe("landing");
    expect(happyAgentOnboardingCovers(store.get())).toBe(true);
    opened();
    await settle();
    expect(happyAgentOnboardingCovers(store.get())).toBe(false);
    unsubscribe();
});

it("lands a reader the server sends home after walking a server gate in no conversation", async () => {
    const selected: HappyAgentOnboardingLanding[] = [];
    const { store, unsubscribe } = storeCreate(
        {
            finished: false,
            completed: false,
            blocking: [],
            gates: [mobileOpen, teammatesOpen],
            steps: {
                ...steps,
                chiefOfStaff: {
                    done: false,
                    name: "Chief",
                    botId: "bot",
                    agentId: "agent",
                    canTalk: true,
                },
            },
        },
        (landing) => {
            selected.push(landing);
        },
    );
    await settle();
    store.gateContinue("mobileApp");
    await settle();
    store.gateContinue("teammates");
    await settle();
    expect(selected).toEqual([]);
    expect(happyAgentOnboardingCovers(store.get())).toBe(false);
    unsubscribe();
});

it("uses landOn even when firstCompletion is false", async () => {
    const open = vi.fn();
    const { store, unsubscribe } = storeCreate(
        { finished: false, completed: false, blocking: [], gates: [mobileOpen], steps },
        open,
        "chief",
        {
            complete: () => ({
                completed: true,
                firstCompletion: false,
                landOn: "chief",
                landingAgentId: "chief-agent",
            }),
        },
    );
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    store.gateContinue("mobileApp");
    await vi.waitFor(() => expect(happyAgentOnboardingCovers(store.get())).toBe(false));
    expect(open).toHaveBeenCalledTimes(1);
    unsubscribe();
});

it("opens the landing once when joining with nothing left to walk", async () => {
    const open = vi.fn();
    const { store, calls, unsubscribe } = storeCreate(
        {
            finished: true,
            completed: true,
            blocking: [],
            gates: [{ ...teammatesOpen, status: "done" }],
            steps,
        },
        open,
        "chief",
        { joined: true },
    );
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(open.mock.calls[0]?.[0]).toEqual({ agentId: "chief-agent" });
    expect(calls.filter((call) => call === "POST v0/onboarding/complete")).toHaveLength(1);
    expect(happyAgentOnboardingCovers(store.get())).toBe(false);
    unsubscribe();
});

it("resumes at the first step still open, past a profile already saved", async () => {
    const profileDone = {
        id: "profile",
        scope: "member",
        requirement: "required",
        status: "done",
        blocking: false,
        canComplete: true,
        data: {},
    };
    const { store, unsubscribe } = storeCreate({
        finished: false,
        completed: true,
        blocking: [],
        gates: [profileDone, { ...mobileOpen, status: "skipped" }, teammatesOpen],
        steps,
    });
    await settle();
    expect(store.get().flow?.current?.id).toBe("teammates");
    unsubscribe();
});

it("opens the landing from a server without firstCompletion only for a reader who walked to the end", async () => {
    const complete = () => ({ completed: true, landOn: "chief", landingAgentId: "chief-agent" });
    const walked = vi.fn();
    const first = storeCreate(
        { finished: false, completed: false, blocking: [], gates: [mobileOpen], steps },
        walked,
        "chief",
        { complete },
    );
    await vi.waitFor(() => expect(first.store.get().flow?.current?.id).toBe("mobileApp"));
    first.store.gateContinue("mobileApp");
    await vi.waitFor(() => expect(walked).toHaveBeenCalledTimes(1));
    first.unsubscribe();

    const returning = vi.fn();
    const second = storeCreate(
        { finished: true, completed: true, blocking: [], gates: [], steps },
        returning,
        "chief",
        { complete },
    );
    await settle();
    expect(second.calls).not.toContain("POST v0/onboarding/complete");
    expect(returning).not.toHaveBeenCalled();
    second.unsubscribe();
});

it("draws the kept onboarding before the server answers", () => {
    const { source } = happyAgentSyncCreate();
    const store = happyAgentOnboardingStoreCreate({} as never, source, {
        initialState: {
            finished: false,
            completed: false,
            blocking: [],
            gates: [teammatesOpen],
            steps,
        } as never,
    });
    store.onboardingShow(true);
    expect(store.get().available).toBe(false);
    expect(store.get().flow?.current?.id).toBe("teammates");
    expect(happyAgentOnboardingCovers(store.get())).toBe(true);
});

it("makes the phone's code on the phone step and stops it once the step is passed", async () => {
    const phonePairing = {
        begin: vi.fn(async () => ({
            attemptId: "attempt-1",
            version: 1,
            state: {
                kind: "code",
                link: "https://link.happy.page/#1/phone?x",
                expiresAt: 1,
            } as const,
        })),
        wait: vi.fn(() => new Promise<never>(() => undefined)),
        approve: vi.fn(async () => ({ ok: true }) as const),
        cancel: vi.fn(async () => undefined),
    };
    const { store, unsubscribe } = storeCreate(
        { finished: false, completed: false, gates: [mobileOpen], steps },
        undefined,
        "home",
        { phonePairing },
    );
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    await vi.waitFor(() => expect(store.phonePairing?.get().kind).toBe("code"));
    expect(phonePairing.begin).toHaveBeenCalledTimes(1);
    store.gateContinue("mobileApp");
    await vi.waitFor(() => expect(phonePairing.cancel).toHaveBeenCalledWith("attempt-1"));
    expect(store.phonePairing?.get().kind).toBe("idle");
    unsubscribe();
    store[Symbol.dispose]();
});

it("goes on from the optional phone step once the phone redeemed, without a push registration", async () => {
    let follow: ((update: object) => void) | undefined;
    const phonePairing = {
        begin: vi.fn(async () => ({
            attemptId: "attempt-1",
            version: 1,
            state: { kind: "code", link: "https://example.invalid/inert", expiresAt: 1 } as const,
        })),
        wait: vi.fn(() => new Promise<never>((resolve) => (follow = resolve as never))),
        approve: vi.fn(async () => ({ ok: true }) as const),
        cancel: vi.fn(async () => undefined),
    };
    // The phone signed in but registered no push token: the gate stays open.
    const { store, calls, unsubscribe } = storeCreate(
        { finished: false, completed: false, gates: [mobileOpen], steps },
        undefined,
        "home",
        { phonePairing },
    );
    await vi.waitFor(() => expect(store.phonePairing?.get().kind).toBe("code"));
    follow?.({ attemptId: "attempt-1", version: 2, state: { kind: "redeemed" } });
    await vi.waitFor(() => expect(calls).toContain("POST v0/onboarding/gates/mobileApp/skip"));
    await vi.waitFor(() => expect(happyAgentOnboardingCovers(store.get())).toBe(false));
    expect(phonePairing.approve).not.toHaveBeenCalled();
    unsubscribe();
    store[Symbol.dispose]();
});

it("does not ask again for the computer or AI a phone already covered, unless required", async () => {
    const computerOpen = { ...mobileOpen, id: "computer", data: {} };
    const inferenceOpen = { ...mobileOpen, id: "inference", data: {} };
    const { store, unsubscribe } = storeCreate(
        {
            finished: false,
            completed: false,
            gates: [computerOpen, inferenceOpen, mobileOpen],
            steps,
        },
        undefined,
        "home",
        { resumedFromPhone: true },
    );
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    unsubscribe();
    store[Symbol.dispose]();

    const required = storeCreate(
        {
            finished: false,
            completed: false,
            gates: [{ ...inferenceOpen, requirement: "required", blocking: true }, mobileOpen],
            steps,
        },
        undefined,
        "home",
        { resumedFromPhone: true },
    );
    await vi.waitFor(() => expect(required.store.get().flow?.current?.id).toBe("inference"));
    required.unsubscribe();
    required.store[Symbol.dispose]();
});
