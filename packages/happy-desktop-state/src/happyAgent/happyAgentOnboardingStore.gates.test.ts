import { expect, it, vi } from "vitest";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentOnboardingCovers,
    happyAgentOnboardingStoreCreate,
} from "./happyAgentOnboardingStore.js";
import type { HappyAgentOnboardingLanding } from "./happyAgentOnboardingGates.js";
import type { HappyAgentCloudProvidersStore } from "./happyAgentCloudProvidersStore.js";
import type { HappyAgentPluginsStore } from "./happyAgentPluginsStore.js";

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
        plugins?: HappyAgentPluginsStore;
        providers?: HappyAgentCloudProvidersStore;
        interviewRead?: () => object;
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
        ...(overrides.providers ? { cloudProviders: () => overrides.providers } : {}),
        ...(overrides.plugins ? { plugins: () => overrides.plugins } : {}),
        ...(onFinished ? { onFinished } : {}),
        cloudRequest: async (method, path) => {
            // Happy Cloud's completion goes over its own route, as the daemon's would.
            if (path === "v0/onboarding/complete")
                return (client as { completeOnboarding(): Promise<unknown> }).completeOnboarding();
            calls.push(`${method} ${path}`);
            if (path === "v0/onboarding/interview") return overrides.interviewRead?.();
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

it.each(["github", "inference", "chatgpt"] as const)(
    "offers %s only after the server confirms the profile and keeps every other gate",
    async (action) => {
        const profile = { ...mobileOpen, id: "profile", blocking: true, requirement: "required" };
        const github = {
            ...mobileOpen,
            id: "plugins",
            data: { plugins: [{ id: "github", active: false }] },
        };
        const inference = { ...mobileOpen, id: "inference" };
        const gates = [profile, teammatesOpen, github, inference, mobileOpen];
        const state = { completed: false, finished: false, steps, gates };
        let saved = false;
        let loading = true;
        const listeners = new Set<() => void>();
        const plugins = {
            get: () => ({
                loading,
                installations: [],
                plugins: [
                    {
                        id: "github",
                        kind: "integration",
                        authMethods: [{ id: "app", type: "oauth" }],
                    },
                ],
            }),
            subscribe(listener: () => void) {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
        } as unknown as HappyAgentPluginsStore;
        const addOpen = vi.fn();
        const signInStart = vi.fn();
        let permissionsKnown = false;
        const providers = {
            subscribe: plugins.subscribe,
            get: () => ({
                loading,
                permissionsKnown,
                teamAllowed: true,
                signIns: new Set(["codex"]),
                browserSignIns: new Set(["codex"]),
            }),
            addOpen,
            signInStart,
        } as unknown as HappyAgentCloudProvidersStore;
        const { store, calls, unsubscribe } = storeCreate(state, undefined, "home", {
            providers,
            plugins,
            read: () =>
                saved
                    ? {
                          ...state,
                          gates: [
                              { ...profile, status: "done", blocking: false },
                              ...gates.slice(1),
                          ],
                      }
                    : state,
        });
        store.setupActionSelect(action);
        await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("profile"));
        store.gateContinue("profile");
        await settle();
        expect(store.get().flow?.current?.id).toBe("profile");
        expect(store.get().pluginDialog).toBeUndefined();
        saved = true;
        store.gateContinue("profile");
        await vi.waitFor(() =>
            expect(store.get().flow?.current?.id).toBe(
                action === "github" ? "plugins" : "inference",
            ),
        );
        expect(
            store
                .get()
                .flow?.gates.map((gate) => gate.id)
                .sort(),
        ).toEqual(gates.map((gate) => gate.id).sort());
        expect(store.get().pluginDialog).toBeUndefined();
        loading = false;
        for (const listener of listeners) listener();
        expect(addOpen).not.toHaveBeenCalled();
        permissionsKnown = true;
        for (const listener of listeners) listener();
        expect(listeners.size).toBe(0);
        if (action === "chatgpt") {
            expect(addOpen).toHaveBeenCalledExactlyOnceWith({
                flow: { kind: "chatgpt" },
                to: "team",
            });
            store.onboardingRead();
            await settle();
            expect(signInStart).toHaveBeenCalledTimes(1);
        } else expect(addOpen).not.toHaveBeenCalled();
        if (action === "github") {
            expect(store.get().pluginDialog).toMatchObject({ kind: "github", waiting: false });
            store.pluginDialogClose();
            store.onboardingRead();
            await settle();
        }
        expect(store.get().pluginDialog).toBeUndefined();
        expect(calls.every((call) => call === "GET v0/onboarding")).toBe(true);
        unsubscribe();
    },
);

it.each(["device", "forbidden", "unsupported", "another dialog"])(
    "respects ChatGPT setup availability: %s",
    async (mode) => {
        const addOpen = vi.fn();
        const signInStart = vi.fn();
        const providers = {
            subscribe: () => () => undefined,
            get: () => ({
                loading: false,
                permissionsKnown: true,
                privateAllowed: mode !== "forbidden",
                signIns: new Set(mode === "unsupported" ? [] : ["codex"]),
                browserSignIns: new Set(),
                add: mode === "another dialog" ? {} : undefined,
            }),
            addOpen,
            signInStart,
        } as unknown as HappyAgentCloudProvidersStore;
        const state = {
            completed: false,
            finished: false,
            steps,
            gates: [mobileOpen, { ...mobileOpen, id: "inference" }],
        };
        const { store, unsubscribe } = storeCreate(state, undefined, "home", { providers });
        store.setupActionSelect("chatgpt");
        await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("inference"));
        if (mode === "device")
            expect(addOpen).toHaveBeenCalledExactlyOnceWith({
                flow: { kind: "chatgpt" },
                to: "private",
            });
        else expect(addOpen).not.toHaveBeenCalled();
        expect(signInStart).not.toHaveBeenCalled();
        unsubscribe();
    },
);

it("honors a late shortcut with a saved profile and still returns to the other gates", async () => {
    const inference = { ...mobileOpen, id: "inference", requirement: "required", blocking: true };
    const state = {
        completed: false,
        finished: false,
        steps,
        gates: [mobileOpen, inference, teammatesOpen],
    };
    const { store, calls, unsubscribe, writer } = storeCreate(state);
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    store.setupActionSelect("inference");
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("inference"));
    store.gateContinue("inference");
    await settle();
    expect(store.get().flow?.current?.id).toBe("inference");
    writer.onboardingReceived({
        onboarding: {
            ...state,
            gates: [mobileOpen, { ...inference, status: "done", blocking: false }, teammatesOpen],
        } as never,
        profile: null as never,
        suggestedPhoto: null,
    });
    await vi.waitFor(() => expect(store.get().flow?.current?.status).toBe("done"));
    expect(store.get().flow?.gates.map((gate) => gate.id)).toEqual([
        "inference",
        "mobileApp",
        "teammates",
    ]);
    store.gateContinue("inference");
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    expect(calls.every((call) => call === "GET v0/onboarding")).toBe(true);
    unsubscribe();
});

it("keeps normal order when the suggested AI step was already completed", async () => {
    const { store, unsubscribe } = storeCreate({
        finished: false,
        completed: false,
        gates: [mobileOpen, { ...mobileOpen, id: "inference", status: "done" }],
        steps,
    });
    store.setupActionSelect("inference");
    await vi.waitFor(() => expect(store.get().flow?.current?.id).toBe("mobileApp"));
    unsubscribe();
});

it("loads a completed creator interview only on opening it and removes it when access changes", async () => {
    const state = { completed: true, finished: true, steps, gates: [] };
    const item = {
        role: "agent",
        text: "Hello",
        id: "q1",
        option_id: null,
        created_at: "2026-12-01T16:00:00Z",
    };
    const { store, writer, calls, unsubscribe } = storeCreate(state, undefined, "home", {
        interviewRead: () => ({ items: [item, item] }),
    });
    const receive = (onboarding: object) =>
        writer.onboardingReceived({
            onboarding: onboarding as never,
            profile: null as never,
            suggestedPhoto: null,
        });
    await settle();
    expect(store.get().interview).toBeUndefined();
    receive({ ...state, interview: { completed: true } });
    await vi.waitFor(() => expect(store.get().interview).toBeDefined());
    const interview = store.get().interview!;
    expect(calls).not.toContain("GET v0/onboarding/interview");
    const close = interview.subscribe(() => undefined);
    await vi.waitFor(() =>
        expect(interview.get().items).toEqual([
            {
                role: item.role,
                text: item.text,
                id: item.id,
                optionId: null,
                createdAt: item.created_at,
            },
        ]),
    );
    close();
    const closeAgain = interview.subscribe(() => undefined);
    expect(calls.filter((path) => path === "GET v0/onboarding/interview")).toHaveLength(1);
    receive(state);
    await vi.waitFor(() => expect(store.get().interview).toBeUndefined());
    expect(interview.get().items).toBeUndefined();
    closeAgain();
    unsubscribe();
});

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
