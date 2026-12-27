import { HappyAgentApiError, type HappyAgentUpdate } from "happy-desktop-client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { fakeHappyAgentDaemonCreate } from "../testing/index.js";
import {
    happyAgentOnboardingStoreCreate,
    type HappyAgentOnboardingState,
} from "./happyAgentOnboardingStore.js";

function answer(
    state: "desktop" | "paired" | "complete" | "none",
    required = false,
    sessionBinding?: string,
) {
    return {
        completed: state === "complete",
        finished: state === "complete",
        desktopHandoff: { state, required, sessionBinding },
        steps: {
            profile: { done: true },
            project: { done: true },
            providers: { done: !required, signedIn: [] },
        },
        gates: [
            { id: "mobileApp", requirement: "optional", status: "open" },
            { id: "inference", requirement: "required", status: required ? "open" : "done" },
            { id: "teammates", requirement: "optional", status: "open" },
        ],
    };
}

const flush = () => vi.advanceTimersByTimeAsync(0);
const dispose: (() => void)[] = [];
beforeEach(() => {
    vi.useFakeTimers();
});
afterEach(() => {
    for (const close of dispose.splice(0)) close();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

function windowCreate(initialState?: HappyAgentOnboardingState, cloudRequest?: HappyCloudRequest) {
    const daemon = fakeHappyAgentDaemonCreate();
    const { writer, source } = happyAgentSyncCreate();
    const replaced = vi.fn();
    const saved = vi.fn();
    const completed = vi.fn();
    const opened = vi.fn();
    const store = happyAgentOnboardingStoreCreate(daemon.client, source, {
        initialState,
        onStateChange: saved,
        onSessionChanged: replaced,
        onCompleted: completed,
        onFinished: opened,
        cloudRequest:
            cloudRequest ??
            (async (_method, path, _body, _headers, signal) => {
                // Happy Cloud's completion goes over its own route, as the daemon's would.
                if (path === "v0/onboarding/complete")
                    return daemon.client.completeOnboarding({ signal });
                throw new Error("A desktop target must never skip a gate");
            }),
    });
    const stop = store.subscribe(() => undefined);
    const close = () => {
        store[Symbol.dispose]();
        writer.close();
    };
    dispose.push(close);
    store.onboardingShow(true);
    const bootstrap = async (state: ReturnType<typeof answer>) => {
        daemon.onboardingSet(state);
        writer.bootstrapReceived(await daemon.client.getDesktopBootstrap());
        await flush();
    };
    const event = (type = "onboarding.updated") =>
        writer.updateReceived({
            kind: "event",
            cursor: "cursor",
            event: { type },
        } as HappyAgentUpdate);
    const writes = () => daemon.callCount("completeOnboarding");
    const reads = () => daemon.callCount("getOnboarding");
    return {
        daemon,
        writer,
        store,
        bootstrap,
        event,
        stop,
        close,
        replaced,
        saved,
        completed,
        opened,
        writes,
        reads,
    };
}

it("rechecks a member's completion on promotion to owner, even after a late bootstrap", async () => {
    const { daemon, writer, store, bootstrap, event, writes } = windowCreate();
    const before = answer("desktop", true);
    daemon.onboardingSet(before);
    const stale = await daemon.client.getDesktopBootstrap();
    await bootstrap(answer("complete"));
    writer.bootstrapReceived(stale);
    await flush();
    expect(store.get().flow?.offered).toBe(false);
    daemon.onboardingSet(before);
    event("member.updated");
    await flush();
    expect(store.get().flow).toMatchObject({
        screen: "walking",
        sequence: ["inference"],
        blocked: true,
    });
    daemon.onboardingSet(answer("complete"));
    event("member.updated");
    await flush();
    expect(store.get().flow).toMatchObject({ screen: "away", sequence: [] });
    expect(writes()).toBe(0);
});

it("drops a cold-start pin and any unconfirmed obligation before acting on fresh state", async () => {
    const { store, bootstrap, writes } = windowCreate(answer("desktop", true));
    store.gateContinue("inference");
    await bootstrap(answer("paired"));
    expect(store.get().flow).toMatchObject({ screen: "away", sequence: [] });
    expect(writes()).toBe(0);
    const next = windowCreate(answer("complete"));
    await next.bootstrap(answer("desktop", true));
    expect(next.store.get().flow?.current?.id).toBe("inference");
    expect(next.writes()).toBe(0);
});

it("does not replay optional steps or write from a cached target on an ordinary finished login", async () => {
    const { bootstrap, store, writes } = windowCreate(answer("desktop", true));
    await bootstrap({ ...answer("none"), finished: true, completed: true });
    expect(store.get().flow?.screen).toBe("away");
    expect(writes()).toBe(0);
});

it("discovers a missed sign-in and keeps Continue pinned across unchanged reads", async () => {
    const { daemon, store, bootstrap, writes, reads } = windowCreate();
    await bootstrap(answer("desktop", true));
    daemon.failOnce("getOnboarding");
    daemon.onboardingSet(answer("desktop"));
    await vi.advanceTimersByTimeAsync(8_000);
    expect(store.get().flow).toMatchObject({
        screen: "walking",
        current: { id: "inference", status: "done", blocking: false },
    });
    await vi.advanceTimersByTimeAsync(7_999);
    expect(reads()).toBe(2);
    await vi.advanceTimersByTimeAsync(8_001);
    expect(reads()).toBe(4);
    expect(store.get().flow?.current?.status).toBe("done");
    expect(writes()).toBe(0);
    store.gateContinue("inference");
    store.gateContinue("inference");
    await flush();
    expect(writes()).toBe(1);
});

it("rechecks a pinned provider, then leaves when another device completes without an event", async () => {
    const { daemon, store, bootstrap, writes, reads } = windowCreate();
    await bootstrap(answer("desktop", true));
    daemon.onboardingSet(answer("desktop"));
    await vi.advanceTimersByTimeAsync(4_000);
    expect(store.get().flow?.current?.blocking).toBe(false);
    daemon.onboardingSet(answer("desktop", true));
    await vi.advanceTimersByTimeAsync(8_000);
    expect(store.get().flow?.current).toMatchObject({ status: "open", blocking: true });
    daemon.onboardingSet(answer("desktop"));
    await vi.advanceTimersByTimeAsync(4_000);
    expect(store.get().flow?.current?.blocking).toBe(false);
    store.onboardingShow(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(reads()).toBe(3);
    store.onboardingShow(true);
    daemon.failOnce("getOnboarding");
    daemon.onboardingSet(answer("complete"));
    await vi.advanceTimersByTimeAsync(16_000);
    expect(store.get().flow).toMatchObject({ screen: "away", sequence: [] });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(reads()).toBe(5);
    expect(writes()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
});

it("limits idle pairing reads to the selected server, then handles a new blocker", async () => {
    const first = windowCreate();
    const second = windowCreate();
    await first.bootstrap(answer("paired"));
    first.store.onboardingShow(false);
    await second.bootstrap(answer("paired"));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(first.reads()).toBe(0);
    expect(second.reads()).toBe(15);
    expect(second.writes()).toBe(0);
    first.daemon.onboardingSet(answer("paired", true));
    first.store.onboardingShow(true);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(first.store.get().flow?.current?.id).toBe("inference");
    first.daemon.onboardingSet(answer("paired"));
    first.event();
    await flush();
    first.store.gateContinue("inference");
    await flush();
    expect(first.writes()).toBe(1);
    expect(second.writes()).toBe(0);
});

it("reconciles a provider change over a gap, rapid reconnects and a burst of overlapping hints", async () => {
    const { daemon, writer, store, bootstrap, event, reads, writes } = windowCreate();
    await bootstrap(answer("desktop", true));
    const release = daemon.pause("getOnboarding");
    writer.updateReceived({ kind: "disconnected" });
    daemon.onboardingSet(answer("desktop"));
    writer.updateReceived({ kind: "connected", cursor: "1" });
    await flush();
    for (let n = 0; n < 90; n++) event();
    writer.updateReceived({ kind: "state_lost", cursor: "2" });
    writer.updateReceived({ kind: "disconnected" });
    writer.updateReceived({ kind: "connected", cursor: "3" });
    await flush();
    expect(reads()).toBe(1);
    release();
    await flush();
    expect(reads()).toBe(2);
    expect(store.get().flow?.current).toMatchObject({ id: "inference", status: "done" });
    expect(writes()).toBe(0);
});

it("discards a slow read overtaken by a bootstrap before it can authorize a write", async () => {
    const { daemon, store, bootstrap, event, writes } = windowCreate();
    await bootstrap(answer("paired"));
    let release!: (state: ReturnType<typeof answer>) => void;
    const slow = new Promise<ReturnType<typeof answer>>((resolve) => {
        release = resolve;
    });
    vi.spyOn(daemon.client, "getOnboarding").mockImplementationOnce(() => slow);
    event();
    await flush();
    await bootstrap(answer("complete"));
    release(answer("desktop"));
    await flush();
    expect(store.get().flow?.screen).toBe("away");
    expect(writes()).toBe(0);
});

it("keeps a failed write single-flight and rereads before retrying even when offline", async () => {
    const { daemon, bootstrap, writes, reads, event } = windowCreate();
    daemon.failOnce("completeOnboarding");
    daemon.failOnce("getOnboarding");
    await bootstrap(answer("desktop"));
    expect(writes()).toBe(1);
    expect(reads()).toBe(1);
    await vi.advanceTimersByTimeAsync(1_999);
    expect(writes()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(writes()).toBe(2);
    daemon.onboardingSet(answer("complete"));
    event();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(writes()).toBe(2);
    expect(vi.getTimerCount()).toBe(0);
});

it("accepts durable completion during a slow write even if its reply is lost", async () => {
    const { daemon, bootstrap, event, store, completed, writes } = windowCreate();
    const release = daemon.pause("completeOnboarding");
    daemon.failOnce("completeOnboarding");
    await bootstrap(answer("desktop"));
    daemon.onboardingSet(answer("complete"));
    event();
    await flush();
    expect(store.get().flow).toMatchObject({ screen: "away", sequence: [] });
    release();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(writes()).toBe(1);
    expect(completed).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
});

it("does not submit or retry with a refused session until the connection is restored", async () => {
    const { daemon, writer, store, bootstrap, reads, writes } = windowCreate();
    await bootstrap(answer("desktop", true));
    daemon.failOnce(
        "getOnboarding",
        new HappyAgentApiError(401, "Session expired", "unauthorized", null),
    );
    await vi.advanceTimersByTimeAsync(4_000);
    writer.updateReceived({ kind: "disconnected", signInRequired: true });
    daemon.onboardingSet(answer("desktop"));
    store.gateContinue("inference");
    await vi.advanceTimersByTimeAsync(120_000);
    expect(reads()).toBe(1);
    expect(writes()).toBe(0);
    writer.updateReceived({ kind: "connected", cursor: "new" });
    await flush();
    expect(store.get().flow?.current?.status).toBe("done");
});

it("does not save, land or retry an old user's late write after disposal and a fresh login", async () => {
    const first = windowCreate();
    const release = first.daemon.pause("completeOnboarding");
    await first.bootstrap(answer("desktop"));
    first.close();
    const second = windowCreate();
    await second.bootstrap(answer("paired"));
    release();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(first.saved).toHaveBeenCalledTimes(1);
    expect(first.completed).not.toHaveBeenCalled();
    expect(first.opened).not.toHaveBeenCalled();
    expect(first.reads()).toBe(0);
    expect(second.writes()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
});

const original = "a".repeat(43);
const replacement = "b".repeat(43);

it("never draws or submits the previous sign-in's cached steps on a cold start", async () => {
    const old = answer("desktop", true, original);
    const window = windowCreate(old);
    expect(window.store.get().state).toBeUndefined();
    expect(window.store.get().flow).toBeUndefined();
    await window.bootstrap(answer("complete", false, replacement));
    expect(window.replaced).toHaveBeenCalledOnce();
    expect(window.saved).not.toHaveBeenCalled();
    expect(window.writes()).toBe(0);
    const current = windowCreate();
    await current.bootstrap(answer("complete", false, replacement));
    expect(current.store.get().flow?.offered).toBe(false);
});

it("starts from kept steps whose Chief of Staff has started, on a server that binds no sign-in", async () => {
    // As a server that keeps no sign-ins of its own answers: nothing names the session, so the
    // kept steps are drawn while the store is still being made.
    const { desktopHandoff: _none, ...finished } = answer("complete");
    const kept: HappyAgentOnboardingState = {
        ...finished,
        steps: {
            ...finished.steps,
            chiefOfStaff: { done: true, name: "Otter", botId: null, started: true },
        },
    };
    const { store } = windowCreate(kept);
    expect(store.get().state).toEqual(kept);
    expect(store.get().chiefIntro).toBeUndefined();
});

it("preserves Continue through token refresh and sends the session precondition for completion", async () => {
    const request = vi.fn(async () => ({ completed: true }));
    const window = windowCreate(undefined, request);
    await window.bootstrap(answer("desktop", true, original));
    window.daemon.onboardingSet(answer("desktop", false, original));
    window.store.onboardingRead();
    await flush();
    window.store.gateContinue("inference");
    await flush();
    expect(request).toHaveBeenCalledExactlyOnceWith(
        "POST",
        "v0/onboarding/complete",
        { sessionBinding: original, chiefIntro: true },
        undefined,
        expect.any(AbortSignal),
    );
    expect(window.writes()).toBe(0);
    expect(window.replaced).not.toHaveBeenCalled();
});

it.each(["skip", "complete"])(
    "drops a refused %s when another login took the same server",
    async (write) => {
        const request = vi.fn(async () => {
            throw new HappyCloudRequestRefusal(
                "Sign-in changed",
                "onboarding_session_changed",
                409,
                {},
            );
        });
        const window = windowCreate(undefined, request);
        await window.bootstrap(answer(write === "skip" ? "none" : "desktop", false, original));
        if (write === "skip") window.store.gateContinue("mobileApp");
        await vi.advanceTimersByTimeAsync(600_000);
        expect(request).toHaveBeenCalledExactlyOnceWith(
            "POST",
            write === "skip" ? "v0/onboarding/gates/mobileApp/skip" : "v0/onboarding/complete",
            write === "skip"
                ? { sessionBinding: original }
                : { sessionBinding: original, chiefIntro: true },
            undefined,
            expect.any(AbortSignal),
        );
        expect(window.replaced).toHaveBeenCalledOnce();
        expect(window.completed).not.toHaveBeenCalled();
        expect(window.store.get().state).toBeUndefined();
        expect(vi.getTimerCount()).toBe(0);
    },
);

it("aborts a previous sign-in's in-flight completion even if a late reply names a conversation", async () => {
    let release!: () => void;
    const suspended = new Promise<void>((resolve) => {
        release = resolve;
    });
    const window = windowCreate(undefined, async () => {
        await suspended;
        return {
            completed: true,
            firstCompletion: true,
            landOn: "chief",
            landingAgentId: "old-conversation",
        };
    });
    await window.bootstrap(answer("desktop", false, original));
    window.daemon.onboardingSet(answer("paired", false, replacement));
    window.store.onboardingRead();
    await flush();
    release();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(window.replaced).toHaveBeenCalledOnce();
    expect(window.opened).not.toHaveBeenCalled();
    expect(window.completed).not.toHaveBeenCalled();
    expect(window.saved).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
});

it("recovers from a stuck GET and a completion timeout without accepting either late reply", async () => {
    const window = windowCreate();
    await window.bootstrap(answer("desktop", true));
    const releaseRead = window.daemon.pause("getOnboarding");
    window.store.onboardingRead();
    await vi.advanceTimersByTimeAsync(10_001);
    releaseRead();
    window.daemon.onboardingSet(answer("desktop"));
    window.event();
    await flush();
    expect(window.store.get().flow?.current?.status).toBe("done");
    const releaseWrite = window.daemon.pause("completeOnboarding");
    window.store.gateContinue("inference");
    await vi.advanceTimersByTimeAsync(10_001);
    expect(window.store.get().flow?.screen).toBe("away");
    window.daemon.onboardingSet(answer("complete"));
    releaseWrite();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(window.completed).not.toHaveBeenCalled();
    expect(window.writes()).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
});

it("prevents a read started before revocation from submitting under the next session", async () => {
    const window = windowCreate();
    await window.bootstrap(answer("paired"));
    const release = window.daemon.pause("getOnboarding");
    window.store.onboardingRead();
    await flush();
    window.writer.updateReceived({ kind: "disconnected", signInRequired: true });
    await flush();
    window.daemon.onboardingSet(answer("desktop"));
    release();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(window.writes()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
});

it("does not leak a failed completion's retry when changing server or signing out", async () => {
    const first = windowCreate();
    first.daemon.failOnce("completeOnboarding");
    await first.bootstrap(answer("desktop"));
    first.store.onboardingShow(false);
    const second = windowCreate();
    await second.bootstrap(answer("complete"));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(first.writes()).toBe(1);
    expect(second.writes()).toBe(0);
    first.close();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(vi.getTimerCount()).toBe(0);
    expect(second.writes()).toBe(0);
});

it("resubscribes during interrupted completion and accepts a fresh durable answer", async () => {
    const window = windowCreate();
    const release = window.daemon.pause("completeOnboarding");
    await window.bootstrap(answer("desktop"));
    window.stop();
    window.daemon.onboardingSet(answer("complete"));
    const unsubscribe = window.store.subscribe(() => undefined);
    release();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(window.writes()).toBe(1);
    expect(window.completed).not.toHaveBeenCalled();
    expect(window.store.get().flow?.screen).toBe("away");
    unsubscribe();
    expect(vi.getTimerCount()).toBe(0);
});
