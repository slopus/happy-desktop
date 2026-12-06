import { afterEach, expect, it, vi } from "vitest";
import { connectHappyAgent } from "../happyAgentConnection/connectHappyAgent.js";
import type { HappyAgentConnection } from "../happyAgentConnection/types.js";
import {
    fakeHappyAgentDaemonCreate,
    type FakeHappyAgentDaemon,
} from "../testing/fakeHappyAgentDaemon.js";
import {
    HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT,
    happyAgentRufloSettingsStoreCreate,
    type HappyAgentRufloSettingsStore,
} from "./happyAgentRufloSettings.js";

const connections: HappyAgentConnection[] = [];
const stores: HappyAgentRufloSettingsStore[] = [];
const stops: (() => void)[] = [];

afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    for (const store of stores.splice(0)) store[Symbol.dispose]();
    for (const connection of connections.splice(0)) connection.close();
});

/** One device's Ruflo preference, followed while it is subscribed, as Settings does. */
function deviceOpen(daemon: FakeHappyAgentDaemon) {
    const connection = connectHappyAgent({
        endpoint: "http://happy-agent.test/",
        token: "token",
        client: daemon.client,
        wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
    });
    connections.push(connection);
    const store = happyAgentRufloSettingsStoreCreate({
        client: daemon.client,
        sync: connection.sync,
    });
    stores.push(store);
    stops.push(store.subscribe(() => undefined));
    return store;
}

function ready(store: HappyAgentRufloSettingsStore) {
    const snapshot = store.get();
    if (snapshot.status !== "ready" || !snapshot.online) throw new Error("not ready");
    return snapshot;
}

it("is off by default, with its limits, while the person has never set it", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const store = deviceOpen(daemon);
    await vi.waitFor(() => ready(store));
    expect(ready(store).settings).toEqual(HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT);
    expect(HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT).toEqual({
        enabled: false,
        maxAgents: 4,
        usageLimit: "standard-stop",
        projects: [],
        onDisable: "keep-resume",
    });
    expect(daemon.userSettingsGet().some((setting) => setting.key === "happy-desktop.ruflo")).toBe(
        false,
    );
});

it("keeps the general switch as the person's own setting, followed by every device", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const first = deviceOpen(daemon);
    await vi.waitFor(() => ready(first));
    first.rufloEnabledUpdate(true);
    await vi.waitFor(() =>
        expect(daemon.userSettingsGet()).toContainEqual(
            expect.objectContaining({
                key: "happy-desktop.ruflo",
                value: {
                    enabled: true,
                    maxAgents: 4,
                    usageLimit: "standard-stop",
                    projects: [],
                    onDisable: "keep-resume",
                },
            }),
        ),
    );

    const second = deviceOpen(daemon);
    await vi.waitFor(() => expect(ready(second).settings.enabled).toBe(true));

    // Off with every limit at its default is the default, so it is stored as a clear.
    second.rufloEnabledUpdate(false);
    await vi.waitFor(() =>
        expect(daemon.userSettingsGet()).toContainEqual(
            expect.objectContaining({ key: "happy-desktop.ruflo", value: null }),
        ),
    );
    await vi.waitFor(() => expect(ready(first).settings.enabled).toBe(false));
});

it("reads each stored field on its own, keeping the default for one it cannot read", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    await daemon.client.saveUserSetting("happy-desktop.ruflo", {
        value: { enabled: true, maxAgents: 2, usageLimit: "unlimited", projects: ["p1", 7] },
    });
    const store = deviceOpen(daemon);
    await vi.waitFor(() => expect(ready(store).settings.enabled).toBe(true));
    expect(ready(store).settings).toEqual({
        enabled: true,
        maxAgents: 2,
        usageLimit: "standard-stop",
        projects: ["p1"],
        onDisable: "keep-resume",
    });

    await daemon.client.saveUserSetting("happy-desktop.ruflo", { value: "on" });
    await vi.waitFor(() =>
        expect(ready(store).settings).toEqual(HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT),
    );
});
