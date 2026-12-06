import type { MobileConnector } from "@slopus/happy-agent-client";
import { expect, it } from "vitest";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import {
    HAPPY_AGENT_PHONE_CONFIRMS_ALONE_VERSION,
    happyAgentMobileConnectorStoreCreate,
} from "./happyAgentMobileConnectorStore.js";

/*
 * A Happy Agent from HAPPY_AGENT_PHONE_CONFIRMS_ALONE_VERSION on completes a
 * pairing on the phone's confirmation alone; an older one waits for this
 * computer too. Until the version is known, this computer keeps its own
 * Emoji match, which a newer Happy Agent accepts and ignores.
 */

const CONNECTOR: MobileConnector = {
    version: "0001",
    status: "open",
    pairing: {
        id: "pairing",
        status: "verifying",
        qr: null,
        expiresAt: 300_000,
        device: { name: "Pixel", platform: "android" },
        emoji: ["🐶", "🍎", "🚗", "🌙"],
        desktopConfirmed: false,
        mobileConfirmed: false,
        error: null,
    },
    devices: [],
    error: null,
} as unknown as MobileConnector;

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function phoneConfirmsAloneFor(daemon: string | undefined): Promise<boolean> {
    const sync = happyAgentSyncCreate();
    if (daemon !== undefined)
        sync.writer.healthReceived({ version: { daemon, protocol: 30 } } as never);
    const store = happyAgentMobileConnectorStoreCreate({
        sync: sync.source,
        client: {
            getMobileConnector: async () => ({ mobileConnector: CONNECTOR }),
        } as never,
    });
    const unsubscribe = store.subscribe(() => undefined);
    sync.writer.bootstrapReceived({ cursor: "0001" } as never);
    for (let attempt = 0; attempt < 200 && store.get().connector.kind !== "ready"; attempt += 1)
        await settle();
    expect(store.get().connector.kind).toBe("ready");
    const phoneConfirmsAlone = store.get().phoneConfirmsAlone;
    unsubscribe();
    store[Symbol.dispose]();
    return phoneConfirmsAlone;
}

it("lets the phone confirm alone from the first Happy Agent that completes on it", async () => {
    expect(HAPPY_AGENT_PHONE_CONFIRMS_ALONE_VERSION).toBe("2026.12.1-preview.2");
    expect(await phoneConfirmsAloneFor("2026.12.1-preview.2")).toBe(true);
    expect(await phoneConfirmsAloneFor("2026.12.1-preview.10")).toBe(true);
    expect(await phoneConfirmsAloneFor("2026.12.1")).toBe(true);
    expect(await phoneConfirmsAloneFor("2027.1.1-preview.1")).toBe(true);
});

it("keeps this computer's confirmation for an older Happy Agent", async () => {
    expect(await phoneConfirmsAloneFor("2026.12.1-preview.1")).toBe(false);
    expect(await phoneConfirmsAloneFor("2026.11.10")).toBe(false);
    expect(await phoneConfirmsAloneFor("0.4.84")).toBe(false);
});

it("keeps this computer's confirmation while the version is unknown or a source build's", async () => {
    expect(await phoneConfirmsAloneFor(undefined)).toBe(false);
    expect(await phoneConfirmsAloneFor("0.0.0")).toBe(false);
});
