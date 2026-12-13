// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";

// The package index starts code-highlighting workers, which Node cannot run;
// the onboarding screen and its view types are all this needs from it.
vi.mock("happy-desktop-ui", () => import("../../../happy-desktop-ui/src/LocalOnboardingScreen"));
vi.mock("./happyAgentDirectoryStore", () => ({ LOCAL_HAPPY_AGENT_ID: "local" }));
vi.mock("happy-desktop-state", () => ({
    HappyAgentClient: class {},
    happyAgentMobileConnectorStoreNoop: {},
}));

import { localOnboardingStoreCreate } from "./localOnboardingStore";
import type {
    DesktopRuntimeSnapshot,
    HappyDesktopBridge,
    LocalOnboardingSnapshot,
} from "../shared/desktopContract";

/*
 * This computer's Happy Agent is told its onboarding is complete exactly while
 * the shell says setup has no step left for the Happy Agent it is connected
 * to. The shell reads that Happy Agent to decide it, drops the answer when its
 * connection changes, and says so before it announces the new connection.
 */

const unsubscribes: (() => void)[] = [];
afterEach(() => {
    for (const unsubscribe of unsubscribes.splice(0)) unsubscribe();
});

const stage = (
    name: LocalOnboardingSnapshot["stage"],
    freshness: LocalOnboardingSnapshot["freshness"],
) => ({ busy: false, freshness, stage: name }) as LocalOnboardingSnapshot;

const runtimeOf = (
    connectionId: number,
    over: Partial<{ phase: string; mode: string }> = {},
): DesktopRuntimeSnapshot =>
    ({
        activeTarget: { happyAgentHttpUrl: "http://happy-agent.test", mode: "local" },
        activeTargetId: "local",
        connectionId,
        mode: "local",
        phase: "ready",
        targets: [],
        update: { status: "idle" },
        ...over,
    }) as unknown as DesktopRuntimeSnapshot;

/** The window's setup store over a shell this test speaks for. */
async function windowOpen(
    initial: LocalOnboardingSnapshot,
    runtime: DesktopRuntimeSnapshot = runtimeOf(1),
) {
    let onboardingPush: (next: LocalOnboardingSnapshot) => void = () => undefined;
    let runtimePush: (next: DesktopRuntimeSnapshot) => void = () => undefined;
    /** Every change of what the local Happy Agent is owed, in order. */
    const owed: boolean[] = [];
    let agent: { onboardingCompleteOwed(next: boolean): void } | undefined = {
        onboardingCompleteOwed(next) {
            if (owed.at(-1) !== next) owed.push(next);
        },
    };
    let agentChanged: () => void = () => undefined;
    const bridge = {
        daemonGet: () => new Promise(() => undefined),
        daemonSubscribe: () => () => undefined,
        onboardingGet: async () => initial,
        onboardingSubscribe: (listener: (next: LocalOnboardingSnapshot) => void) => {
            onboardingPush = listener;
            return () => undefined;
        },
        runtimeGet: async () => runtime,
        subscribe: (listener: (next: DesktopRuntimeSnapshot) => void) => {
            runtimePush = listener;
            return () => undefined;
        },
    } as unknown as HappyDesktopBridge;
    const store = localOnboardingStoreCreate(bridge, {
        chiefOfStaff: { get: () => undefined, subscribe: () => () => undefined },
        chiefOfStaffPrepare: () => new Promise(() => undefined),
        localConnected: { get: () => true, subscribe: () => () => undefined },
        happyAgentOnboarding: {
            get: () => agent,
            subscribe: (listener) => {
                agentChanged = listener;
                return () => undefined;
            },
        },
        happyMobile: { get: () => undefined, subscribe: () => () => undefined },
    });
    const leave = store.subscribe(() => undefined);
    unsubscribes.push(leave);
    await vi.waitFor(() => {
        expect(store.get().onboarding).toBeDefined();
        expect(store.get().runtime).toBeDefined();
    });
    return {
        owed,
        leave,
        shellSays: (next: LocalOnboardingSnapshot) => onboardingPush(next),
        runtimeBecomes: (next: DesktopRuntimeSnapshot) => runtimePush(next),
        /** The local connection is made, or made again. */
        agentBecomes(next: typeof agent) {
            agent = next;
            agentChanged();
        },
    };
}

it.each(["fresh", "used"] as const)(
    "owes completion when setup has no step left on a %s Happy Agent",
    async (freshness) => {
        // A machine set up before this was written opens like this too.
        const window = await windowOpen(stage("complete", freshness));
        expect(window.owed).toEqual([true]);
    },
);

it.each([
    "checking",
    "nodeMissing",
    "daemonDownload",
    "daemonStarting",
    "connecting",
    "connectFailed",
    "examining",
    "providersMissing",
    "assistantsFound",
    "sandbox",
    "project",
    "inactive",
] as const)("owes nothing while setup is at %s", async (name) => {
    const window = await windowOpen(stage(name, "fresh"));
    expect(window.owed.includes(true)).toBe(false);
});

it.each(["checking", "error"] as const)(
    "owes nothing while the Happy Agent's own answer is %s",
    async (freshness) => {
        // Let through with no working provider, or its catalog unreadable.
        const window = await windowOpen(stage("complete", freshness));
        expect(window.owed.includes(true)).toBe(false);
    },
);

it("owes nothing for a runtime that is not this computer's Happy Agent, ready", async () => {
    const remote = await windowOpen(stage("complete", "used"), runtimeOf(1, { mode: "remote" }));
    expect(remote.owed.includes(true)).toBe(false);
    const starting = await windowOpen(
        stage("complete", "used"),
        runtimeOf(1, { phase: "starting" }),
    );
    expect(starting.owed.includes(true)).toBe(false);
});

it("owes it the moment the last step is finished, and not before", async () => {
    const window = await windowOpen(stage("project", "fresh"));
    expect(window.owed.includes(true)).toBe(false);
    window.shellSays(stage("complete", "fresh"));
    expect(window.owed.at(-1)).toBe(true);
    expect(window.owed.filter(Boolean)).toHaveLength(1);
});

it("stops owing it when the shell connects to another Happy Agent", async () => {
    const window = await windowOpen(stage("complete", "used"));
    expect(window.owed).toEqual([true]);
    // The shell drops its answer first, then announces the connection.
    window.shellSays(stage("examining", "checking"));
    window.runtimeBecomes(runtimeOf(2));
    expect(window.owed).toEqual([true, false]);
    // The replacement is new and this computer's setup is not done for it.
    window.shellSays(stage("project", "fresh"));
    expect(window.owed).toEqual([true, false]);
    // Until that setup is finished too.
    window.shellSays(stage("complete", "fresh"));
    expect(window.owed).toEqual([true, false, true]);
});

it("stops owing it when a finished step is opened again, and owes it again after", async () => {
    const window = await windowOpen(stage("complete", "used"));
    window.shellSays(stage("assistantsFound", "used"));
    window.shellSays(stage("complete", "used"));
    expect(window.owed).toEqual([true, false, true]);
});

it("tells the local connection made after setup was already seen complete", async () => {
    const window = await windowOpen(stage("complete", "used"));
    const later: boolean[] = [];
    window.agentBecomes({ onboardingCompleteOwed: (next) => later.push(next) });
    // The one that went away is released, and the new one is owed.
    expect(window.owed).toEqual([true, false]);
    expect(later).toEqual([true]);
});

it("owes nothing once the window is gone", async () => {
    const window = await windowOpen(stage("complete", "used"));
    window.leave();
    expect(window.owed).toEqual([true, false]);
});
