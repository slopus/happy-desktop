// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.hoisted(() => {
    const globals = globalThis as Record<string, unknown>;
    globals.__HAPPY_RENDERER_VERSION__ = "0.0.0-test";
    globals.__HAPPY_POSTHOG_API_KEY__ = null;
    globals.__HAPPY_POSTHOG_HOST__ = null;
    globals.__HAPPY_LOCAL_WEB_BUILD_ID__ = null;
    globals.__HAPPY_LOCAL_WEB_VERSION__ = null;
});

import { fakeHappyAgentDaemonCreate } from "happy-desktop-state/testing";
import { mobilePairingObserveCreate } from "./desktopAnalytics";
import type {
    DesktopRuntimeSnapshot,
    HappyDesktopBridge,
    LocalOnboardingSnapshot,
} from "../shared/desktopContract";
import { happyAgentConnectionOpen, type HappyAgentConnectionHandle } from "./happyAgentConnection";
import { localOnboardingStoreCreate, localOnboardingView } from "./localOnboardingStore";

/*
 * First-run setup's phone step, end to end over a real local connection: the
 * person scans the code, the emoji are confirmed, and setup goes on to the
 * first conversation with nothing to press in between. When the shell then
 * says setup has no step left, this computer's Happy Agent is told its
 * onboarding is complete, which is what a paired phone reads.
 */

// The app package brings the whole renderer UI with it; this connection only
// hands its terminal driver on, and no terminal is opened here.
vi.mock("happy-desktop-app", () => ({ terminalDriverCreate: () => undefined }));

const handles: HappyAgentConnectionHandle[] = [];
const unsubscribes: (() => void)[] = [];

beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        get length() {
            return values.size;
        },
        clear: () => values.clear(),
        getItem: (key: string) => values.get(key) ?? null,
        key: (index: number) => [...values.keys()][index] ?? null,
        removeItem: (key: string) => void values.delete(key),
        setItem: (key: string, value: string) => void values.set(key, String(value)),
    } satisfies Storage);
});

afterEach(() => {
    for (const unsubscribe of unsubscribes.splice(0)) unsubscribe();
    for (const handle of handles.splice(0)) handle.dispose();
    vi.unstubAllGlobals();
});

type Daemon = ReturnType<typeof fakeHappyAgentDaemonCreate>;

/** A machine that has never had Happy, at the last step of its setup. */
function daemonCreate(): Daemon {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.onboardingSet({
        completed: false,
        steps: {
            profile: { done: false },
            project: { done: false },
            providers: { done: true, signedIn: ["claude"] },
        },
    });
    return daemon;
}

/** Every pairing event reported, in order, as the app's analytics would hear them. */
const reports: string[] = [];

function connectionOpen(daemon: Daemon, local: boolean): HappyAgentConnectionHandle {
    reports.length = 0;
    const handle = happyAgentConnectionOpen({
        client: daemon.client,
        cloudHost: {
            cloudAuthCallbackSubscribe: () => () => undefined,
            cloudAuthCallbackTake: async () => undefined,
            cloudAuthConfigurationGet: () => new Promise(() => undefined),
            cloudAuthOpen: async () => undefined,
        },
        deps: {
            changed: () => undefined,
            conversationOpen: () => undefined,
            groupForget: () => undefined,
            subtasksForget: () => undefined,
            groupOpen: () => undefined,
            // As the app wires it, so the stores setup reads are the observed ones.
            mobilePairingObserve: mobilePairingObserveCreate(
                { get: () => ({ method: "direct" }), subscribe: () => () => undefined },
                (event, properties) => {
                    const method = (properties as { method?: string }).method;
                    reports.push(method ? `${event}:${method}` : event);
                },
            ),
        },
        guidedMobileSetup: local,
        happyAgentHttpUrl: "http://happy-agent.test",
        happyAgentId: local ? "local" : "remote",
        host: { applicationMenuOpen: () => undefined, directoryPick: async () => undefined },
        memberProfileRequired: !local,
        modelPreferencePersistence: { read: () => undefined, write: () => undefined },
        terminalColorScheme: () => "light",
    });
    handles.push(handle);
    return handle;
}

/** The first-run window over the shell this test speaks for and a real local connection. */
async function setupOpen(
    daemon: Daemon,
    shell: Partial<LocalOnboardingSnapshot> = {},
    over: { readonly handle?: HappyAgentConnectionHandle } = {},
) {
    const handle = over.handle ?? connectionOpen(daemon, true);
    let onboarding: LocalOnboardingSnapshot = {
        busy: false,
        freshness: "fresh",
        stage: "project",
        ...shell,
    } as LocalOnboardingSnapshot;
    let onboardingPush: (next: LocalOnboardingSnapshot) => void = () => undefined;
    const runtime = {
        activeTarget: { happyAgentHttpUrl: "http://happy-agent.test", mode: "local" },
        activeTargetId: "local",
        connectionId: 1,
        mode: "local",
        phase: "ready",
        targets: [],
        update: { status: "idle" },
    } as unknown as DesktopRuntimeSnapshot;
    /** How many times the shell wrote down that first-run setup is finished. */
    let finished = 0;
    /** How many times the first conversation was opened. */
    let opened = 0;
    const bridge = {
        daemonGet: () => new Promise(() => undefined),
        daemonSubscribe: () => () => undefined,
        onboardingChiefOfStaffComplete: async () => {
            finished += 1;
            onboarding = { ...onboarding, stage: "complete" };
            onboardingPush(onboarding);
        },
        onboardingGet: async () => onboarding,
        onboardingSubscribe: (listener: (next: LocalOnboardingSnapshot) => void) => {
            onboardingPush = listener;
            return () => undefined;
        },
        runtimeGet: async () => runtime,
        subscribe: () => () => undefined,
    } as unknown as HappyDesktopBridge;
    // The workspace's bot catalog is not this flow's subject: it is ready.
    const workspace = {
        get: () => ({
            list: { bots: [{ systemKey: "chief_of_staff" }], projects: { type: "ready" } },
        }),
        subscribe: () => () => undefined,
    };
    const store = localOnboardingStoreCreate(bridge, {
        agentSetupActive: true,
        chiefOfStaff: { get: () => workspace as never, subscribe: () => () => undefined },
        chiefOfStaffPrepare: async () => () => {
            opened += 1;
        },
        localConnected: { get: () => true, subscribe: () => () => undefined },
        happyAgentOnboarding: {
            get: () => handle.setup?.onboarding,
            subscribe: () => () => undefined,
        },
        happyMobile: {
            get: () => handle.setup?.onboarding.mobile,
            subscribe: () => () => undefined,
        },
    });
    /** Every screen setup showed, in order. */
    const views: string[] = [];
    let pageLeave: (() => void) | undefined;
    unsubscribes.push(() => pageLeave?.());
    const viewRead = () => {
        const view = localOnboardingView(store.get());
        const name =
            view?.kind === "happy-mobile-desktop"
                ? `phone:${view.step.kind}`
                : (view?.kind ?? "workspace");
        if (views.at(-1) !== name) views.push(name);
        // The code's page is on screen exactly while the link step is, and it
        // is what shows the connector: it comes and goes with the step.
        if (name === "phone:link" && !pageLeave)
            pageLeave = store.happyMobileDirect().subscribe(() => undefined);
        else if (name !== "phone:link" && pageLeave) {
            pageLeave();
            pageLeave = undefined;
        }
    };
    unsubscribes.push(store.subscribe(viewRead));
    // Keeps the connection's own onboarding heard, as the window's cover does.
    unsubscribes.push(handle.setup!.onboarding.subscribe(() => undefined));
    return {
        handle,
        store,
        views,
        finished: () => finished,
        opened: () => opened,
        pairing: () => daemon.mobileConnectorGet().pairing,
        shellSays(next: Partial<LocalOnboardingSnapshot>) {
            onboarding = { ...onboarding, ...next } as LocalOnboardingSnapshot;
            onboardingPush(onboarding);
        },
        /** The code is on screen and the Happy Agent is waiting for a phone. */
        async codeShown() {
            await vi.waitFor(() => {
                expect(views.at(-1)).toBe("phone:link");
                expect(daemon.mobileConnectorGet().pairing?.status).toBe("waiting");
            });
        },
        /** Setup has gone on to the first conversation by itself. */
        async wentOn() {
            await vi.waitFor(() => {
                expect(opened).toBe(1);
                expect(views.at(-1)).toBe("workspace");
            });
        },
        /** Long enough for anything that was going to happen to have happened. */
        settle: () => new Promise((resolve) => setTimeout(resolve, 60)),
    };
}

it("goes on by itself once the phone confirms, and tells the Happy Agent setup is complete", async () => {
    const daemon = daemonCreate();
    const setup = await setupOpen(daemon);
    await setup.codeShown();
    expect(daemon.callCount("startMobilePairing")).toBe(1);

    daemon.mobilePhoneScan();
    await setup.settle();
    // The emoji are up and nothing has moved.
    expect(setup.views.at(-1)).toBe("phone:link");
    expect(setup.finished()).toBe(0);
    expect(daemon.callCount("completeOnboarding")).toBe(0);

    daemon.mobilePhoneConfirm();
    await setup.wentOn();
    // Straight from the code to finishing: no linked page, nothing pressed.
    expect(setup.views).toEqual(["happy-mobile-checking", "phone:link", "finishing", "workspace"]);
    expect(setup.finished()).toBe(1);

    await vi.waitFor(() => expect(daemon.onboardingGet().completed).toBe(true));
    await setup.settle();
    expect(daemon.callCount("completeOnboarding")).toBe(1);
    // The pairing this step asked for was not cancelled on the way out.
    expect(daemon.callCount("cancelMobilePairing")).toBe(0);
    expect(daemon.mobileConnectorGet().devices).toHaveLength(1);
    // And it is counted once, as the direct pairing it was.
    expect(reports.filter((report) => !report.startsWith("mobile_pairing_options_shown"))).toEqual([
        "mobile_pairing_completed:direct",
    ]);
});

it.each([
    ["the phone first", ["phone", "desktop"]],
    ["this computer first", ["desktop", "phone"]],
] as const)(
    "waits for both confirmations on a Happy Agent that needs both: %s",
    async (_name, order) => {
        const daemon = daemonCreate();
        daemon.mobilePairingRuleSet("both");
        const setup = await setupOpen(daemon);
        await setup.codeShown();
        daemon.mobilePhoneScan();
        await vi.waitFor(() =>
            expect(setup.store.happyMobileDirect().get().connector).toMatchObject({
                connector: { pairing: { status: "verifying" } },
            }),
        );

        const confirm = {
            desktop: () => setup.store.happyMobileDirect().pairingConfirm(),
            phone: () => daemon.mobilePhoneConfirm(),
        };
        confirm[order[0]]();
        await setup.settle();
        // One confirmation is not a link.
        expect(setup.pairing()?.status).toBe("verifying");
        expect(setup.views.at(-1)).toBe("phone:link");
        expect(setup.finished()).toBe(0);
        expect(daemon.callCount("completeOnboarding")).toBe(0);

        confirm[order[1]]();
        await setup.wentOn();
        expect(setup.views).toEqual([
            "happy-mobile-checking",
            "phone:link",
            "finishing",
            "workspace",
        ]);
        expect(setup.finished()).toBe(1);
        await vi.waitFor(() => expect(daemon.onboardingGet().completed).toBe(true));
        expect(daemon.callCount("confirmMobilePairing")).toBe(1);
    },
);

it.each(["rejected", "expired", "cancelled", "failed"] as const)(
    "stays on the phone step when the pairing ends %s",
    async (status) => {
        const daemon = daemonCreate();
        const setup = await setupOpen(daemon);
        await setup.codeShown();
        daemon.mobilePhoneScan();
        daemon.mobilePairingEnd(status);
        await setup.settle();

        expect(setup.views).toEqual(["happy-mobile-checking", "phone:link"]);
        expect(reports.some((report) => report.startsWith("mobile_pairing_completed"))).toBe(false);
        expect(setup.finished()).toBe(0);
        expect(setup.opened()).toBe(0);
        expect(daemon.callCount("completeOnboarding")).toBe(0);
        expect(daemon.onboardingGet().completed).toBe(false);
    },
);

it("goes on when the completion was missed and is read after the outage", async () => {
    const daemon = daemonCreate();
    const setup = await setupOpen(daemon);
    await setup.codeShown();
    daemon.mobilePhoneScan();
    await vi.waitFor(() =>
        expect(setup.store.happyMobileDirect().get().connector).toMatchObject({
            connector: { pairing: { status: "verifying" } },
        }),
    );

    // The phone confirms while the connection is down: no event arrives.
    daemon.mobilePhoneConfirm({ announce: false });
    await setup.settle();
    expect(setup.views.at(-1)).toBe("phone:link");
    daemon.streamDropAll();

    await setup.wentOn();
    expect(setup.finished()).toBe(1);
    await vi.waitFor(() => expect(daemon.onboardingGet().completed).toBe(true));
});

it("keeps Skip: setup goes on without a phone, and is complete all the same", async () => {
    const daemon = daemonCreate();
    const setup = await setupOpen(daemon);
    await setup.codeShown();

    setup.store.happyMobileSkip();
    await setup.wentOn();
    expect(setup.finished()).toBe(1);
    expect(daemon.mobileConnectorGet().devices).toHaveLength(0);
    await vi.waitFor(() => expect(daemon.onboardingGet().completed).toBe(true));
    await setup.settle();
    expect(daemon.callCount("completeOnboarding")).toBe(1);
});

it("keeps Continue for a computer already linked, and makes no code for it", async () => {
    const daemon = daemonCreate();
    daemon.happyIntegrationSet({
        authorization: null,
        configured: true,
        error: null,
        status: "connected",
        updatedAt: 3,
        version: "0003",
    });
    const setup = await setupOpen(daemon);
    await vi.waitFor(() => expect(setup.views.at(-1)).toBe("phone:connected"));
    await setup.settle();
    // Nothing was linked just now, so nothing moves by itself.
    expect(setup.views.at(-1)).toBe("phone:connected");
    expect(setup.finished()).toBe(0);
    expect(daemon.callCount("completeOnboarding")).toBe(0);
    expect(daemon.mobileConnectorGet().pairing?.status).not.toBe("waiting");

    setup.store.happyMobileConnect();
    await setup.wentOn();
    expect(setup.finished()).toBe(1);
    await vi.waitFor(() => expect(daemon.onboardingGet().completed).toBe(true));
});

it("asks again after the Happy Agent failed to take the completion", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
        const daemon = daemonCreate();
        daemon.failOnce("completeOnboarding");
        const setup = await setupOpen(daemon);
        await setup.codeShown();
        setup.store.happyMobileSkip();
        await setup.wentOn();

        await vi.waitFor(() => expect(daemon.callCount("completeOnboarding")).toBe(1));
        expect(daemon.onboardingGet().completed).toBe(false);
        // Setup did not wait on it, and shows nothing for it.
        expect(setup.views.at(-1)).toBe("workspace");
        expect(setup.handle.setup!.onboarding.get().error).toBeUndefined();

        await vi.advanceTimersByTimeAsync(2_100);
        await vi.waitFor(() => expect(daemon.onboardingGet().completed).toBe(true));
        expect(daemon.callCount("completeOnboarding")).toBe(2);
        await vi.advanceTimersByTimeAsync(10 * 60_000);
        expect(daemon.callCount("completeOnboarding")).toBe(2);
    } finally {
        vi.useRealTimers();
    }
});

it("tells a machine set up before this existed, the next time it opens", async () => {
    const daemon = daemonCreate();
    // Projects of its own, and a phone paired from Settings: setup shows nothing.
    const setup = await setupOpen(daemon, { freshness: "used", stage: "complete" });
    await vi.waitFor(() => expect(daemon.onboardingGet().completed).toBe(true));
    await setup.settle();
    expect(daemon.callCount("completeOnboarding")).toBe(1);
    expect(setup.finished()).toBe(0);
    expect(setup.opened()).toBe(0);
    expect(daemon.callCount("startMobilePairing")).toBe(0);
});

it("writes nothing to a Happy Agent that already says it is complete", async () => {
    const daemon = daemonCreate();
    daemon.onboardingSet({ ...daemon.onboardingGet(), completed: true } as never);
    const setup = await setupOpen(daemon, { freshness: "used", stage: "complete" });
    await vi.waitFor(() => expect(setup.handle.setup?.onboarding.get().state).toBeDefined());
    await setup.settle();
    expect(daemon.callCount("completeOnboarding")).toBe(0);
});

it.each([
    ["while a step is still on screen", { freshness: "fresh", stage: "assistantsFound" }],
    ["while the Happy Agent is being read", { freshness: "checking", stage: "examining" }],
    ["when the Happy Agent could not be read", { freshness: "error", stage: "complete" }],
] as const)("writes nothing %s", async (_name, shell) => {
    const daemon = daemonCreate();
    const setup = await setupOpen(daemon, shell);
    await vi.waitFor(() => expect(setup.handle.setup?.onboarding.get().state).toBeDefined());
    await setup.settle();
    expect(daemon.callCount("completeOnboarding")).toBe(0);
    expect(daemon.onboardingGet().completed).toBe(false);
});

it("writes nothing to another computer's Happy Agent this window is connected to", async () => {
    const daemon = daemonCreate();
    // A member with a profile, on a Happy Agent that is not this computer's.
    daemon.onboardingSet({
        completed: false,
        steps: {
            profile: { done: true },
            project: { done: false },
            providers: { done: true, signedIn: ["claude"] },
        },
    });
    const remote = connectionOpen(daemon, false);
    await vi.waitFor(() => expect(remote.setup?.onboarding.get().state).toBeDefined());
    unsubscribes.push(remote.setup!.onboarding.subscribe(() => undefined));
    // This computer's own setup is complete, and it has no local connection to tell.
    const bridge = {
        daemonGet: () => new Promise(() => undefined),
        daemonSubscribe: () => () => undefined,
        onboardingGet: async () => ({ busy: false, freshness: "used", stage: "complete" }),
        onboardingSubscribe: () => () => undefined,
        runtimeGet: async () =>
            ({
                activeTarget: { happyAgentHttpUrl: "http://happy-agent.test", mode: "local" },
                activeTargetId: "local",
                connectionId: 1,
                mode: "local",
                phase: "ready",
                targets: [],
                update: { status: "idle" },
            }) as unknown as DesktopRuntimeSnapshot,
        subscribe: () => () => undefined,
    } as unknown as HappyDesktopBridge;
    const store = localOnboardingStoreCreate(bridge, {
        chiefOfStaff: { get: () => undefined, subscribe: () => () => undefined },
        chiefOfStaffPrepare: () => new Promise(() => undefined),
        localConnected: { get: () => false, subscribe: () => () => undefined },
        // As the renderer wires it: only the entry for this computer's own Happy Agent.
        happyAgentOnboarding: { get: () => undefined, subscribe: () => () => undefined },
        happyMobile: { get: () => undefined, subscribe: () => () => undefined },
    });
    unsubscribes.push(store.subscribe(() => undefined));
    await vi.waitFor(() => expect(store.get().onboarding?.stage).toBe("complete"));
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(daemon.callCount("completeOnboarding")).toBe(0);
});
