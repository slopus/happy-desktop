import { expect, it, vi } from "vitest";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentOnboardingCovers,
    happyAgentOnboardingStoreCreate,
} from "./happyAgentOnboardingStore.js";
import type { HappyAgentOnboardingLanding } from "./happyAgentOnboardingGates.js";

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
    landOn: "chief" | "joy" = "joy",
    overrides: {
        complete?: () => object | Promise<object>;
        read?: () => object;
        owner?: boolean;
        legacy?: (bot: "chief" | "joy") => void;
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
                overrides.complete?.() ?? {
                    completed: true,
                    landOn,
                    landingAgentId: `${landOn}-agent`,
                }
            );
        },
    } as never;
    const { source, writer } = happyAgentSyncCreate();
    const store = happyAgentOnboardingStoreCreate(client, source, {
        setupActive: true,
        ...(onFinished ? { onFinished } : {}),
        ...(overrides.legacy ? { onLegacyFinished: overrides.legacy } : {}),
        cloudRequest: async (method, path) => {
            calls.push(`${method} ${path}`);
            if (path === "v0/permissions") return { owner: overrides.owner };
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
    writer.onboardingReceived({
        onboarding: onboarding as never,
        profile: null as never,
        suggestedPhoto: null,
    });
    return { store, calls, unsubscribe, writer };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

it.each([
    { owner: true, canTalk: true, expected: "chief" },
    { owner: true, canTalk: false, expected: "joy" },
    { owner: false, canTalk: true, expected: "joy" },
] as const)(
    "leaves old gated servers via $expected (owner: $owner, canTalk: $canTalk)",
    async ({ owner, canTalk, expected }) => {
        const open = vi.fn();
        const legacy = vi.fn();
        const { store, unsubscribe } = storeCreate(
            {
                finished: false,
                completed: false,
                gates: [mobileOpen],
                steps: { ...steps, chiefOfStaff: { canTalk } },
            },
            open,
            "joy",
            {
                complete: () => ({ completed: true }),
                owner,
                legacy,
            },
        );
        await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
        store.gateContinue("mobileApp");
        await vi.waitFor(() => expect(happyAgentOnboardingCovers(store.get())).toBe(false));
        expect(open).not.toHaveBeenCalled();
        expect(legacy).toHaveBeenCalledExactlyOnceWith(expected);
        unsubscribe();
    },
);

it("refreshes stale gates before retrying a refused completion", async () => {
    const onboarding = { finished: false, completed: false, gates: [mobileOpen], steps };
    const complete = vi.fn(() => {
        throw new Error("409 onboarding_incomplete");
    });
    const { store, calls, unsubscribe } = storeCreate(onboarding, vi.fn(), "joy", {
        complete,
        read: () =>
            complete.mock.calls.length === 0
                ? onboarding
                : { ...onboarding, gates: [{ ...teammatesOpen, blocking: true }] },
    });
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    store.gateContinue("mobileApp");
    await vi.waitFor(() => expect(store.get().flow?.error).toContain("onboarding_incomplete"));
    store.onboardingExit();
    expect(happyAgentOnboardingCovers(store.get())).toBe(true);
    store.gateContinue("mobileApp");
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("teammates"));
    expect(calls.at(-1)).toBe("GET v0/onboarding");
    expect(complete).toHaveBeenCalledTimes(1);
    unsubscribe();
});

it("retries only the handoff after a successful completion and can leave without chat", async () => {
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
    await vi.waitFor(() => expect(store.get().flow?.canFinishWithoutChat).toBe(true));
    store.gateContinue("mobileApp");
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(store.get().flow?.canFinishWithoutChat).toBe(true));
    expect(open.mock.calls.map(([landing]) => landing.agentId)).toEqual([
        "chief-agent",
        "chief-agent",
    ]);
    expect(calls.filter((call) => call === "POST v0/onboarding/complete")).toHaveLength(1);
    store.onboardingExit();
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

/* Only whoever created the server lands in the Chief of Staff's greeting;
 * everyone who joined it, member or owner, lands in their own Joy. */

it("keeps the last gate visible until the server's Chief or Joy conversation opens", async () => {
    for (const landOn of ["chief", "joy"] as const) {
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
            landOn,
        );
        await settle();
        store.gateContinue("mobileApp");
        await settle();
        expect(calls).toContain("POST v0/onboarding/gates/mobileApp/skip");
        expect(calls).toContain("POST v0/onboarding/complete");
        expect(calls).not.toContain("GET v0/permissions");
        expect(selected).toEqual([{ bot: landOn, agentId: `${landOn}-agent` }]);
        expect(store.get().flow?.current?.id).toBe("mobileApp");
        expect(happyAgentOnboardingCovers(store.get())).toBe(true);
        opened();
        await settle();
        expect(happyAgentOnboardingCovers(store.get())).toBe(false);
        unsubscribe();
    }
});

it("lands an owner who joined and walked a server gate in their Joy too", async () => {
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
    expect(selected).toEqual([{ bot: "joy", agentId: "joy-agent" }]);
    unsubscribe();
});

it("leaves a reader at work when their last step is finished elsewhere while they are away", async () => {
    let finished = 0;
    const { store, calls, unsubscribe, writer } = storeCreate(
        {
            finished: false,
            completed: false,
            blocking: [],
            gates: [mobileOpen, teammatesOpen],
            steps,
        },
        () => {
            finished++;
        },
    );
    await settle();
    store.gateContinue("mobileApp");
    await settle();
    store.onboardingExit();
    writer.onboardingReceived({
        onboarding: {
            finished: true,
            completed: true,
            blocking: [],
            gates: [
                { ...mobileOpen, status: "skipped" },
                { ...teammatesOpen, status: "done" },
            ],
            steps,
        } as never,
        profile: null as never,
        suggestedPhoto: null,
    });
    await settle();
    expect(calls).toContain("POST v0/onboarding/complete");
    expect(finished).toBe(0);
    unsubscribe();
});

it("completes at once, without leaving the app, when the reader exits on a last step already done", async () => {
    let finished = 0;
    const { store, calls, unsubscribe, writer } = storeCreate(
        { finished: false, completed: false, blocking: [], gates: [teammatesOpen], steps },
        () => {
            finished++;
        },
    );
    await settle();
    writer.onboardingReceived({
        onboarding: {
            finished: true,
            completed: true,
            blocking: [],
            gates: [{ ...teammatesOpen, status: "done" }],
            steps,
        } as never,
        profile: null as never,
        suggestedPhoto: null,
    });
    await settle();
    expect(store.get().flow?.current?.id).toBe("teammates");
    expect(calls).not.toContain("POST v0/onboarding/complete");
    store.onboardingExit();
    await settle();
    expect(calls).toContain("POST v0/onboarding/complete");
    expect(finished).toBe(0);
    unsubscribe();
});
