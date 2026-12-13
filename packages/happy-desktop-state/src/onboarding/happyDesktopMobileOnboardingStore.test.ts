import type { HappyIntegration, MobileConnector } from "@slopus/happy-agent-client";
import { expect, it, vi } from "vitest";
import { happyAgentMobileConnectorStoreCreate } from "../happyAgent/happyAgentMobileConnectorStore.js";
import {
    happyAgentSyncCreate,
    type HappyAgentSync,
    type HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import { happyMobileOnboardingStoreCreate } from "./happyMobileOnboardingStore.js";

const disabled: HappyIntegration = {
    authorization: null,
    configured: false,
    error: null,
    status: "disabled",
    updatedAt: 1,
    version: "0001",
};
const unlinked: HappyIntegration = {
    authorization: null,
    configured: false,
    error: null,
    status: "disconnected",
    updatedAt: 2,
    version: "0002",
};

/** A connection whose stream yields one bootstrap, then waits. */
function syncWith(integration: HappyIntegration): HappyAgentSync {
    return {
        async *follow({ signal }) {
            yield {
                kind: "bootstrap",
                bootstrap: { happyIntegration: integration } as never,
            } satisfies HappyAgentSyncInput;
            await new Promise((resolve) => signal.addEventListener("abort", resolve));
        },
        health: () => undefined,
    };
}

function guided(integration: HappyIntegration) {
    return happyMobileOnboardingStoreCreate({
        guided: true,
        sync: syncWith(integration),
        client: { getHappyIntegration: vi.fn() } as never,
    });
}

it("keeps offering the guided phone step when the Happy Agent turned its relay off", async () => {
    const store = guided(disabled);
    const leave = store.subscribe(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
    leave();
    store[Symbol.dispose]();
});

it("keeps offering the guided phone step while the relay is on", async () => {
    const store = guided(unlinked);
    const leave = store.subscribe(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
    leave();
    store[Symbol.dispose]();
});

/*
 * First-run setup goes straight on once a phone is linked on its own code.
 * The Happy Agent alone decides when a pairing is complete: a current one on
 * the phone's confirmation, an older one on both. This step only reads that
 * answer, for the pairing it saw under way, and takes nothing else as done.
 */

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

type Pairing = NonNullable<MobileConnector["pairing"]>;

/** A Happy Agent's mobile connector, with the rule its version completes a pairing by. */
function agentCreate(rule: "phone-alone" | "both", held?: Pairing) {
    let version = 0;
    let codes = 0;
    let pairing: Pairing | null = held ?? null;
    const calls: string[] = [];
    const { source, writer } = happyAgentSyncCreate();
    const snapshot = (): MobileConnector =>
        ({
            version: String((version += 1)).padStart(4, "0"),
            status: "open",
            pairing,
            devices: [],
            error: null,
        }) as unknown as MobileConnector;
    const announce = () =>
        writer.updateReceived({
            kind: "event",
            event: { type: "mobile_connector.updated", payload: { mobileConnector: snapshot() } },
        } as never);
    const settleRule = () => {
        if (pairing?.status !== "verifying") return;
        const done =
            rule === "phone-alone"
                ? pairing.mobileConfirmed
                : pairing.mobileConfirmed && pairing.desktopConfirmed;
        if (done) pairing = { ...pairing, status: "completed" };
    };
    const client = {
        getMobileConnector: async () => {
            calls.push("read");
            return { mobileConnector: snapshot() };
        },
        startMobilePairing: async () => {
            calls.push("start");
            codes += 1;
            pairing = {
                id: `pairing-${String(codes)}`,
                status: "waiting",
                qr: "happy://direct?fixture",
                expiresAt: 300_000,
                device: null,
                emoji: null,
                desktopConfirmed: false,
                mobileConfirmed: false,
                error: null,
            } as unknown as Pairing;
            return { mobileConnector: snapshot() };
        },
        confirmMobilePairing: async () => {
            calls.push("confirm");
            if (pairing) pairing = { ...pairing, desktopConfirmed: true };
            settleRule();
            return { mobileConnector: snapshot() };
        },
        cancelMobilePairing: async () => {
            calls.push("cancel");
            if (pairing && (pairing.status === "waiting" || pairing.status === "verifying"))
                pairing = { ...pairing, status: "cancelled" };
            return { mobileConnector: snapshot() };
        },
    };
    return {
        calls,
        client,
        source,
        writer,
        /** A phone scanned the code: the emoji are on both screens. */
        phoneScans() {
            if (!pairing) throw new Error("No code to scan.");
            pairing = {
                ...pairing,
                status: "verifying",
                device: { name: "Pixel", platform: "android" },
                emoji: ["🐶", "🍎", "🚗", "🌙"],
            } as unknown as Pairing;
            announce();
        },
        /** The phone says the emoji match. `quiet`: its event is lost to an outage. */
        phoneConfirms(quiet = false) {
            if (pairing) pairing = { ...pairing, mobileConfirmed: true };
            settleRule();
            if (!quiet) announce();
        },
        ends(status: "rejected" | "expired" | "cancelled" | "failed") {
            if (pairing) pairing = { ...pairing, status };
            announce();
        },
        /** What the Happy Agent holds now, changed while nobody was listening. */
        holds(next: Pairing) {
            pairing = next;
        },
        pairingId: () => pairing?.id,
    };
}

/** The guided phone step over the real connector store, as first-run setup holds it. */
async function stepOpen(
    agent: ReturnType<typeof agentCreate>,
    options: { readonly firstRun: boolean; readonly integration?: HappyIntegration },
) {
    const connector = happyAgentMobileConnectorStoreCreate({
        sync: agent.source,
        client: agent.client as never,
    });
    const store = happyMobileOnboardingStoreCreate({
        guided: true,
        ...(options.firstRun ? { directPairedContinues: true } : {}),
        sync: agent.source,
        client: { getHappyIntegration: vi.fn() } as never,
        mobileConnector: connector,
    });
    const statuses: string[] = [];
    const leaveStep = store.subscribe(() => {
        const status = store.get().status;
        if (statuses.at(-1) !== status) statuses.push(status);
    });
    // The page that draws the code is the connector's surface.
    const leavePage = connector.subscribe(() => undefined);
    agent.writer.bootstrapReceived({
        cursor: "0001",
        ...(options.integration ? { happyIntegration: options.integration } : {}),
    } as never);
    const until = async (done: () => boolean) => {
        for (let attempt = 0; attempt < 200 && !done(); attempt += 1) await settle();
        expect(done()).toBe(true);
    };
    const pairing = () => {
        const read = connector.get().connector;
        return read.kind === "ready" ? read.connector.pairing : null;
    };
    return {
        connector,
        store,
        statuses,
        pairing,
        until,
        /** The code is on screen, made for this step. */
        code: () => until(() => pairing()?.status === "waiting" && pairing()?.qr !== null),
        close() {
            leavePage();
            leaveStep();
            store[Symbol.dispose]();
            connector[Symbol.dispose]();
        },
    };
}

it("goes straight on when the phone's confirmation alone completes the pairing", async () => {
    const agent = agentCreate("phone-alone");
    const step = await stepOpen(agent, { firstRun: true });
    await step.code();
    agent.phoneScans();
    await step.until(() => step.pairing()?.status === "verifying");
    // Emoji on both screens is not a link: the step holds.
    expect(step.store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
    agent.phoneConfirms();
    await step.until(() => step.store.get().status === "configured");
    // Nobody pressed Continue, and this computer confirmed nothing the agent did not ask for.
    expect(agent.calls).not.toContain("confirm");
    expect(step.statuses).toEqual(["configured"]);
    step.close();
});

it("waits for both confirmations on an older Happy Agent, this computer's first", async () => {
    const agent = agentCreate("both");
    const step = await stepOpen(agent, { firstRun: true });
    await step.code();
    agent.phoneScans();
    await step.until(() => step.pairing()?.status === "verifying");
    step.connector.pairingConfirm();
    await step.until(() => step.pairing()?.desktopConfirmed === true);
    // This computer's answer alone moves nothing.
    expect(step.pairing()?.status).toBe("verifying");
    expect(step.store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
    agent.phoneConfirms();
    await step.until(() => step.store.get().status === "configured");
    expect(step.statuses).toEqual(["configured"]);
    step.close();
});

it("waits for both confirmations on an older Happy Agent, the phone's first", async () => {
    const agent = agentCreate("both");
    const step = await stepOpen(agent, { firstRun: true });
    await step.code();
    agent.phoneScans();
    agent.phoneConfirms();
    await step.until(() => step.pairing()?.mobileConfirmed === true);
    // The phone's answer alone moves nothing on this Happy Agent.
    expect(step.pairing()?.status).toBe("verifying");
    expect(step.store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
    // The completion comes back as the answer to this computer's own confirmation.
    step.connector.pairingConfirm();
    await step.until(() => step.store.get().status === "configured");
    expect(agent.calls.filter((call) => call === "confirm")).toHaveLength(1);
    expect(step.statuses).toEqual(["configured"]);
    step.close();
});

it.each(["rejected", "expired", "cancelled", "failed"] as const)(
    "stays on the phone step when the pairing ends %s",
    async (ending) => {
        const agent = agentCreate("phone-alone");
        const step = await stepOpen(agent, { firstRun: true });
        await step.code();
        agent.phoneScans();
        await step.until(() => step.pairing()?.status === "verifying");
        agent.ends(ending);
        await step.until(() => step.pairing()?.status === ending);
        await settle();
        expect(step.store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
        expect(step.statuses).toEqual([]);
        step.close();
    },
);

it("goes on for the next code after one that was rejected", async () => {
    const agent = agentCreate("phone-alone");
    const step = await stepOpen(agent, { firstRun: true });
    await step.code();
    agent.phoneScans();
    await step.until(() => step.pairing()?.status === "verifying");
    agent.ends("rejected");
    await step.until(() => step.pairing()?.status === "rejected");
    step.connector.pairingStart();
    await step.until(() => step.pairing()?.id === "pairing-2");
    agent.phoneScans();
    agent.phoneConfirms();
    await step.until(() => step.store.get().status === "configured");
    step.close();
});

it("does not take a pairing the Happy Agent finished before this step for its own", async () => {
    const agent = agentCreate("phone-alone", {
        id: "earlier",
        status: "completed",
        qr: null,
        expiresAt: 1,
        device: { name: "Old phone", platform: "ios" },
        emoji: null,
        desktopConfirmed: false,
        mobileConfirmed: true,
        error: null,
    } as unknown as Pairing);
    const step = await stepOpen(agent, { firstRun: true });
    // It shows a code of its own instead, and still waits for that one.
    await step.code();
    expect(agent.pairingId()).toBe("pairing-1");
    expect(step.store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
    expect(step.statuses).toEqual([]);
    step.close();
});

it("goes on when the first read after an outage finds its pairing completed", async () => {
    const agent = agentCreate("phone-alone");
    const step = await stepOpen(agent, { firstRun: true });
    await step.code();
    agent.phoneScans();
    await step.until(() => step.pairing()?.status === "verifying");
    // The connection drops, and the phone's confirmation is never heard as an event.
    agent.writer.updateReceived({ kind: "disconnected" } as never);
    agent.phoneConfirms(true);
    await settle();
    expect(step.store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
    agent.writer.updateReceived({ kind: "connected" } as never);
    await step.until(() => step.store.get().status === "configured");
    expect(step.pairing()?.id).toBe("pairing-1");
    // The outage republished the same step; the link moved it on once.
    expect(step.statuses).toEqual(["desktop", "configured"]);
    step.close();
});

it("stays on the phone step when an outage ends with another pairing completed", async () => {
    const agent = agentCreate("phone-alone");
    const step = await stepOpen(agent, { firstRun: true });
    await step.code();
    agent.phoneScans();
    await step.until(() => step.pairing()?.status === "verifying");
    agent.writer.updateReceived({ kind: "disconnected" } as never);
    // Meanwhile another window's code took this one's place and was completed.
    agent.holds({
        id: "another-window",
        status: "completed",
        qr: null,
        expiresAt: 1,
        device: { name: "Other phone", platform: "ios" },
        emoji: null,
        desktopConfirmed: false,
        mobileConfirmed: true,
        error: null,
    } as unknown as Pairing);
    agent.writer.updateReceived({ kind: "connected" } as never);
    await step.until(() => step.pairing()?.id === "another-window");
    await settle();
    expect(step.store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
    expect(step.statuses).not.toContain("configured");
    step.close();
});

it("moves on once when the completion is heard twice", async () => {
    const agent = agentCreate("both");
    const step = await stepOpen(agent, { firstRun: true });
    await step.code();
    agent.phoneScans();
    agent.phoneConfirms();
    await step.until(() => step.pairing()?.mobileConfirmed === true);
    // The answer to the confirmation and the event for it both say completed.
    step.connector.pairingConfirm();
    agent.ends("completed" as never);
    await step.until(() => step.store.get().status === "configured");
    await settle();
    step.store.happyMobileConnect();
    expect(step.statuses).toEqual(["configured"]);
    // The step closed its code without cancelling a pairing that was made.
    expect(agent.calls).not.toContain("cancel");
    step.close();
});

it("stays skipped when a pairing completes after Skip", async () => {
    const agent = agentCreate("phone-alone");
    const step = await stepOpen(agent, { firstRun: true });
    await step.code();
    agent.phoneScans();
    await step.until(() => step.pairing()?.status === "verifying");
    step.store.happyMobileSkip();
    // Skipping closed the code, which asks for the pairing to be cancelled.
    await step.until(() => agent.calls.includes("cancel"));
    agent.phoneConfirms();
    await settle();
    expect(step.store.get()).toEqual({ status: "skipped" });
    expect(step.statuses).toEqual(["skipped"]);
    step.close();
});

it("keeps Settings on its linked state until Done is pressed", async () => {
    const agent = agentCreate("phone-alone");
    const step = await stepOpen(agent, { firstRun: false });
    await step.code();
    agent.phoneScans();
    agent.phoneConfirms();
    await step.until(() => step.pairing()?.status === "completed");
    await settle();
    expect(step.store.get()).toEqual({ status: "desktop", step: { kind: "link" } });
    step.store.happyMobileConnect();
    expect(step.store.get()).toEqual({ status: "configured" });
    step.close();
});

it("keeps Continue for a computer that was linked before the step opened", async () => {
    const agent = agentCreate("phone-alone");
    const step = await stepOpen(agent, {
        firstRun: true,
        integration: {
            authorization: null,
            configured: true,
            error: null,
            status: "connected",
            updatedAt: 3,
            version: "0003",
        },
    });
    await step.until(() => {
        const snapshot = step.store.get();
        return snapshot.status === "desktop" && snapshot.step.kind === "connected";
    });
    await settle();
    // Nothing was linked just now, so nothing moves on by itself, and no code is made.
    expect(step.statuses).toEqual(["desktop"]);
    expect(agent.calls).not.toContain("start");
    step.store.happyMobileConnect();
    expect(step.store.get()).toEqual({ status: "configured" });
    step.close();
});
