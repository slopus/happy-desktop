import {
    HappyAgentApiError,
    type HappyAgentClient,
    type SaveUserSettingRequest,
} from "@slopus/happy-agent-client";
import { afterEach, expect, it, vi } from "vitest";
import { connectHappyAgent } from "../happyAgentConnection/connectHappyAgent.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentConnection } from "../happyAgentConnection/types.js";
import {
    fakeHappyAgentDaemonCreate,
    type FakeHappyAgentDaemon,
} from "../testing/fakeHappyAgentDaemon.js";
import {
    happyAgentArchivedAgentsConnection,
    happyAgentArchivedAgentsStoreOwnedCreate,
    type HappyAgentArchivedAgentsStore,
} from "./happyAgentArchivedAgentsStore.js";
import { happyAgentAttentionStoreOwnedCreate } from "./happyAgentAttentionStore.js";
import type { HappyAgentBotId, HappyAgentSessionId } from "./happyAgentTypes.js";
import type { HappyAgentUserSettingsPersistence } from "./happyAgentUserSettings.js";

const connections: HappyAgentConnection[] = [];
const stops: (() => void)[] = [];

afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    for (const connection of connections.splice(0)) connection.close();
});

const CONNECTION = "local";
const ALPHA = "kalphaconversation" as HappyAgentSessionId;
const BETA = "kbetaconversation" as HappyAgentSessionId;
const GAMMA = "kgammaconversation" as HappyAgentSessionId;
const keyOf = (agentId: HappyAgentSessionId): string => `happy-desktop.agent.${agentId}`;

/** A standalone daemon (its one person is `null`) with ALPHA running in a project. */
function daemonOpen(owner: string | null = null): FakeHappyAgentDaemon {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.profileSet({ userId: owner });
    daemon.agentSeed(daemon.projectSeed().id, { id: ALPHA });
    return daemon;
}

/** Counts this window's own setting writes, which go through `client`. */
function clientCounted(
    daemon: FakeHappyAgentDaemon,
    save: HappyAgentClient["saveUserSetting"] = daemon.client.saveUserSetting,
) {
    const requests: { key: string; request: SaveUserSettingRequest }[] = [];
    const client = {
        ...daemon.client,
        async saveUserSetting(...args: Parameters<HappyAgentClient["saveUserSetting"]>) {
            requests.push({ key: args[0], request: args[1] });
            return save(...args);
        },
    } as HappyAgentClient;
    return { client, requests };
}

/**
 * Holds this window's next read of the person's settings once armed: the
 * daemon answers it at once, and the answer arrives only on release, so a
 * change made in between is newer than what the read reports.
 */
function readHeld(daemon: FakeHappyAgentDaemon) {
    let armed = false;
    let answered = false;
    let heard!: () => void;
    const heldNow = new Promise<void>((resolve) => {
        heard = resolve;
    });
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
        release = resolve;
    });
    return {
        arm: () => {
            armed = true;
        },
        answered: () => answered,
        /** Resolves the moment the armed read is answered and held. */
        held: () => heldNow,
        release: () => release(),
        async getUserSettings(...args: Parameters<HappyAgentClient["getUserSettings"]>) {
            const answer = await daemon.client.getUserSettings(...args);
            if (!armed) return answer;
            armed = false;
            answered = true;
            heard();
            await released;
            return answer;
        },
    };
}

/** One window's put-away conversations, following the person's settings on `daemon`. */
function windowOpen(
    daemon: FakeHappyAgentDaemon,
    options: {
        readonly client?: HappyAgentClient;
        readonly listed?: (agentId: HappyAgentSessionId) => boolean;
        readonly persistence?: HappyAgentUserSettingsPersistence;
        readonly following?: boolean;
        readonly now?: () => number;
        /** What the connection itself reads through, its bootstrap above all. */
        readonly connectionClient?: HappyAgentClient;
    } = {},
) {
    const connection = connectHappyAgent({
        endpoint: "http://happy-agent.test/",
        token: "token",
        client: options.connectionClient ?? daemon.client,
        wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
    });
    connections.push(connection);
    const owned = happyAgentArchivedAgentsStoreOwnedCreate({
        agentListed: (connectionId, agentId) =>
            connectionId === CONNECTION && (options.listed?.(agentId) ?? true),
        ...(options.persistence ? { persistence: options.persistence } : {}),
        ...(options.now ? { now: options.now } : {}),
    });
    const follow = (seen: (sync: HappyAgentSync) => HappyAgentSync = (sync) => sync): void => {
        stops.push(
            owned.connectionFollow(CONNECTION, {
                client: options.client ?? daemon.client,
                sync: seen(connection.sync),
            }),
        );
    };
    if (options.following !== false) follow();
    return { store: owned.store, follow, forget: owned.connectionForget };
}

const away = (store: HappyAgentArchivedAgentsStore) =>
    happyAgentArchivedAgentsConnection(store.get(), CONNECTION);
const heldValue = (daemon: FakeHappyAgentDaemon, agentId: HappyAgentSessionId) =>
    daemon.userSettingsGet().find((setting) => setting.key === keyOf(agentId))?.value ?? null;

it("puts a conversation away and back as the person's own setting, never touching the agent", async () => {
    const daemon = daemonOpen();
    const { client, requests } = clientCounted(daemon);
    const { store } = windowOpen(daemon, { client });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    // Shown at once, before the daemon answers.
    expect(away(store).agents.has(ALPHA)).toBe(true);
    expect(await archiving).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    expect(heldValue(daemon, ALPHA)).toEqual({ archived: true });

    // Another window of the same person follows it.
    const other = windowOpen(daemon);
    await vi.waitFor(() => expect(away(other.store).agents).toEqual(new Set([ALPHA])));

    expect(await store.agentsArchivedUpdate(CONNECTION, [ALPHA], false)).toEqual(
        new Map([[ALPHA, { type: "saved" }]]),
    );
    expect(heldValue(daemon, ALPHA)).toBeNull();
    expect(away(store).agents.size).toBe(0);
    await vi.waitFor(() => expect(away(other.store).agents.size).toBe(0));

    // One request per change, each carrying the time the person made it.
    expect(requests.map(({ request }) => request.value)).toEqual([{ archived: true }, null]);
    expect(requests.every(({ request }) => typeof request.updatedAt === "number")).toBe(true);
    // The conversation itself is never archived, stopped, or changed.
    expect(daemon.callCount("archiveAgent")).toBe(0);
    expect(daemon.callCount("unarchiveAgent")).toBe(0);
    expect(daemon.agentGet(ALPHA).archivedAt).toBeNull();
});

it("takes a repeat whose time equals the stored one, which is why a lost answer is never repeated", async () => {
    // The daemon's own rule, on which everything below rests: an equal time
    // is not older, so a repeat lands after a newer change and reverses it.
    const daemon = daemonOpen();
    const archived = await daemon.client.saveUserSetting(keyOf(ALPHA), {
        value: { archived: true },
        updatedAt: 1_000,
    });
    await daemon.client.saveUserSetting(keyOf(ALPHA), {
        value: null,
        updatedAt: archived.setting.updatedAt ?? undefined,
    });
    await daemon.client.saveUserSetting(keyOf(ALPHA), {
        value: { archived: true },
        updatedAt: archived.setting.updatedAt ?? undefined,
    });
    expect(heldValue(daemon, ALPHA)).toEqual({ archived: true });
});

it("settles a change whose answer was lost by reading the daemon, never by sending it again", async () => {
    const daemon = daemonOpen();
    let lose = true;
    const { client, requests } = clientCounted(daemon, async (...args) => {
        const answer = await daemon.client.saveUserSetting(...args);
        if (!lose) return answer;
        lose = false;
        throw new TypeError("The network connection was lost.");
    });
    const { store } = windowOpen(daemon, { client });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const reads = daemon.callCount("getUserSettings");

    expect(await store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).toEqual(
        new Map([[ALPHA, { type: "saved" }]]),
    );
    expect(daemon.callCount("getUserSettings")).toBeGreaterThan(reads);
    expect(away(store).agents).toEqual(new Set([ALPHA]));

    // A reconnect reads the daemon again and still sends nothing more.
    const boots = daemon.callCount("getDesktopBootstrap");
    daemon.daemonReplace();
    await vi.waitFor(() => expect(daemon.callCount("getDesktopBootstrap")).toBeGreaterThan(boots));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(requests).toHaveLength(1);
});

it("reports a change that never reached the daemon as failed, and does not send it again", async () => {
    const daemon = daemonOpen();
    const { client, requests } = clientCounted(daemon);
    const { store } = windowOpen(daemon, { client });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    daemon.failOnce("saveUserSetting", new TypeError("fetch failed"));

    const outcome = (await store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).get(ALPHA);
    expect(outcome).toMatchObject({ type: "failed", error: { message: "fetch failed" } });
    expect(heldValue(daemon, ALPHA)).toBeNull();
    expect(away(store).agents.size).toBe(0);
    // Past the moment the ordinary queue would send it again.
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect(requests).toHaveLength(1);
});

it("sends a change made offline once the daemon still holds what it was made on", async () => {
    const daemon = daemonOpen();
    const { client, requests } = clientCounted(daemon);
    const offline = windowOpen(daemon, { client, following: false });

    const archiving = offline.store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    expect(away(offline.store).agents.has(ALPHA)).toBe(true);
    expect(requests).toHaveLength(0);

    offline.follow();
    expect(await archiving).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    expect(requests).toHaveLength(1);
    expect(heldValue(daemon, ALPHA)).toEqual({ archived: true });
});

it("drops a change made offline once another device changed the same conversation", async () => {
    const daemon = daemonOpen();
    const { client, requests } = clientCounted(daemon);
    const offline = windowOpen(daemon, { client, following: false });
    const archiving = offline.store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);

    // Meanwhile the phone puts it away and brings it back.
    await daemon.client.saveUserSetting(keyOf(ALPHA), { value: { archived: true } });
    await daemon.client.saveUserSetting(keyOf(ALPHA), { value: null });

    offline.follow();
    expect(await archiving).toEqual(new Map([[ALPHA, { type: "superseded" }]]));
    expect(requests).toHaveLength(0);
    expect(heldValue(daemon, ALPHA)).toBeNull();
    await vi.waitFor(() => expect(away(offline.store).agents.size).toBe(0));
});

it("drops a waiting change the moment another device's newer change arrives", async () => {
    const daemon = daemonOpen();
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
        release = resolve;
    });
    const { client, requests } = clientCounted(daemon, async (...args) => {
        // ALPHA's request stays out, so BETA's change waits behind it.
        if (args[0] === keyOf(ALPHA)) await held;
        return daemon.client.saveUserSetting(...args);
    });
    const { store } = windowOpen(daemon, { client });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const alpha = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    const beta = store.agentsArchivedUpdate(CONNECTION, [BETA], true);
    expect(away(store).agents).toEqual(new Set([ALPHA, BETA]));

    // The phone shows BETA again while this window's change to it waits.
    await daemon.client.saveUserSetting(keyOf(BETA), { value: null, mutationId: "phone" });
    expect(await beta).toEqual(new Map([[BETA, { type: "superseded" }]]));
    expect(away(store).agents).toEqual(new Set([ALPHA]));

    release();
    expect(await alpha).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    expect(requests.map(({ key }) => key)).toEqual([keyOf(ALPHA)]);
});

it("withdraws a waiting change whose conversation is no longer listed", async () => {
    const daemon = daemonOpen();
    const { client, requests } = clientCounted(daemon);
    let alphaListed = true;
    const offline = windowOpen(daemon, {
        client,
        following: false,
        listed: (agentId) => agentId !== ALPHA || alphaListed,
    });
    const archiving = offline.store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    // Closed elsewhere before this window was back.
    alphaListed = false;

    offline.follow();
    expect(await archiving).toEqual(
        new Map([[ALPHA, { type: "withdrawn", reason: "notAdmitted" }]]),
    );
    expect(requests).toHaveLength(0);
    expect(daemon.userSettingsGet()).toEqual([]);
});

it("never sends one person's change as another's", async () => {
    // This window last saw the connection as Alice's.
    const persistence: HappyAgentUserSettingsPersistence = {
        read: () => ({
            connections: {
                [CONNECTION]: {
                    device: [],
                    userSettings: "supported",
                    owner: "alice",
                    settings: [],
                },
            },
        }),
        write: () => undefined,
    };
    const daemon = daemonOpen("bob");
    const { client, requests } = clientCounted(daemon);
    const offline = windowOpen(daemon, { client, persistence, following: false });
    const archiving = offline.store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);

    // The connection now signs in as Bob.
    offline.follow();
    expect(await archiving).toEqual(
        new Map([[ALPHA, { type: "withdrawn", reason: "ownerChanged" }]]),
    );
    expect(requests).toHaveLength(0);
    expect(daemon.userSettingsGet()).toEqual([]);

    // Bob's own change goes as Bob's.
    expect(await offline.store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).toEqual(
        new Map([[ALPHA, { type: "saved" }]]),
    );
    expect(requests).toHaveLength(1);
});

it("keeps the choice on this device for a daemon without user settings", async () => {
    const write = vi.fn<HappyAgentUserSettingsPersistence["write"]>();
    const daemon = daemonOpen();
    daemon.userSettingsSupportedSet(false);
    const { client, requests } = clientCounted(daemon);
    const { store } = windowOpen(daemon, {
        client,
        persistence: { read: () => undefined, write },
    });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    expect(await store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).toEqual(
        new Map([[ALPHA, { type: "savedOnDevice" }]]),
    );
    expect(away(store).agents).toEqual(new Set([ALPHA]));
    expect(requests).toHaveLength(0);
    expect(write).toHaveBeenLastCalledWith({
        connections: {
            [CONNECTION]: expect.objectContaining({ device: [ALPHA], userSettings: "unsupported" }),
        },
    });
});

it("keeps a change on this device when the daemon turns out to have no user settings", async () => {
    const daemon = daemonOpen();
    const { store } = windowOpen(daemon);
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    // An older daemon behind the same connection answers the write with 404.
    daemon.userSettingsSupportedSet(false);

    expect(await store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).toEqual(
        new Map([[ALPHA, { type: "savedOnDevice" }]]),
    );
    expect(away(store).agents).toEqual(new Set([ALPHA]));
});

/**
 * A window whose first change to ALPHA applies but loses its answer; the read
 * that settles it is held until the test releases it.
 */
function windowLosingAnswer(
    daemon: FakeHappyAgentDaemon,
    lost: (
        answer: Awaited<ReturnType<HappyAgentClient["saveUserSetting"]>>,
    ) => Promise<unknown> | void = () => undefined,
) {
    const read = readHeld(daemon);
    let lose = true;
    const { client: counted, requests } = clientCounted(daemon, async (...args) => {
        const answer = await daemon.client.saveUserSetting(...args);
        if (!lose) return answer;
        lose = false;
        read.arm();
        await lost(answer);
        throw new TypeError("The request timed out.");
    });
    const client = { ...counted, getUserSettings: read.getUserSettings } as HappyAgentClient;
    return { read, requests, ...windowOpen(daemon, { client }) };
}

it("never brings back what another device restored while this window's answer was lost", async () => {
    const daemon = daemonOpen();
    // The phone shows the conversation again at the very same time, while
    // this window never hears back from its own request.
    const { read, requests, store } = windowLosingAnswer(daemon, (answer) =>
        daemon.client.saveUserSetting(keyOf(ALPHA), {
            value: null,
            updatedAt: answer.setting.updatedAt ?? undefined,
            mutationId: "phone",
        }),
    );
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    // Its own echo tells it the change applied; the phone's came after it.
    expect(await store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).toEqual(
        new Map([[ALPHA, { type: "saved" }]]),
    );
    read.release();
    await vi.waitFor(() => expect(away(store).agents.size).toBe(0));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(requests).toHaveLength(1);
    expect(heldValue(daemon, ALPHA)).toBeNull();
    expect(away(store).agents.size).toBe(0);
});

it("keeps another device's change that lands while a lost answer is being read back", async () => {
    const daemon = daemonOpen();
    const { read, requests, store } = windowLosingAnswer(daemon);
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(read.answered()).toBe(true));
    // The phone brings it back after the daemon answered the read, and the
    // window shows that at once, with the read still out.
    await daemon.client.saveUserSetting(keyOf(ALPHA), { value: null, mutationId: "phone" });
    await vi.waitFor(() => expect(away(store).agents.size).toBe(0));
    read.release();

    expect(await archiving).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    await new Promise((resolve) => setTimeout(resolve, 50));
    // The read's older answer does not put it away again.
    expect(away(store).agents.size).toBe(0);
    expect(heldValue(daemon, ALPHA)).toBeNull();
    expect(requests).toHaveLength(1);
});

it("keeps another device's change over an older read-back that holds a clear", async () => {
    const daemon = daemonOpen();
    await daemon.client.saveUserSetting(keyOf(ALPHA), { value: { archived: true } });
    const { read, requests, store } = windowLosingAnswer(daemon);
    await vi.waitFor(() => expect(away(store).agents).toEqual(new Set([ALPHA])));

    const restoring = store.agentsArchivedUpdate(CONNECTION, [ALPHA], false);
    await vi.waitFor(() => expect(read.answered()).toBe(true));
    // The read holds the clear; the phone puts it away again before it arrives.
    await daemon.client.saveUserSetting(keyOf(ALPHA), {
        value: { archived: true },
        mutationId: "phone",
    });
    await vi.waitFor(() => expect(away(store).agents).toEqual(new Set([ALPHA])));
    read.release();

    expect(await restoring).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(away(store).agents).toEqual(new Set([ALPHA]));
    expect(heldValue(daemon, ALPHA)).toEqual({ archived: true });
    expect(requests).toHaveLength(1);
});

it("sends nothing more once the read-back finds someone else signed in", async () => {
    const daemon = daemonOpen("alice");
    // Bob signs in on this connection as Alice's answer is lost.
    const { read, requests, store } = windowLosingAnswer(daemon, () =>
        daemon.profileSet({ userId: "bob" }),
    );
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(read.answered()).toBe(true));
    // Alice's change did apply, as its echo says.
    expect(await archiving).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    read.release();
    await new Promise((resolve) => setTimeout(resolve, 50));
    // A change made now waits for the window to learn who is signed in.
    const later = store.agentsArchivedUpdate(CONNECTION, [BETA], true);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(requests).toHaveLength(1);

    daemon.daemonReplace();
    expect(await later).toEqual(new Map([[BETA, { type: "withdrawn", reason: "ownerChanged" }]]));
    expect(requests).toHaveLength(1);
});

it("lets a change made after this one elsewhere win, even when it reaches the daemon first", async () => {
    const daemon = daemonOpen();
    const touched = Date.now() - 10_000;
    const { client, requests } = clientCounted(daemon, async (...args) => {
        // Five seconds after this window's touch the phone brought it back,
        // and its request reaches the daemon before this one.
        await daemon.client.saveUserSetting(args[0], {
            value: null,
            updatedAt: touched + 5_000,
            mutationId: "phone",
        });
        return daemon.client.saveUserSetting(...args);
    });
    const { store } = windowOpen(daemon, { client, now: () => touched });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    expect(await store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).toEqual(
        new Map([[ALPHA, { type: "superseded" }]]),
    );
    expect(heldValue(daemon, ALPHA)).toBeNull();
    expect(away(store).agents.size).toBe(0);
    expect(requests.map(({ request }) => request.updatedAt)).toEqual([touched]);
});

/**
 * A window whose next full read of the person's settings is served by the
 * daemon at once but held until released: a profile change makes the follower
 * read everything again, and that read is the one held.
 */
function windowWithOlderFullRead(
    daemon: FakeHappyAgentDaemon,
    save: (
        serve: () => Promise<void>,
        ...args: Parameters<HappyAgentClient["saveUserSetting"]>
    ) => ReturnType<HappyAgentClient["saveUserSetting"]>,
) {
    let holding = false;
    let readingBack = false;
    let served!: () => void;
    const fullReadServed = new Promise<void>((resolve) => {
        served = resolve;
    });
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
        release = resolve;
    });
    // Asks for a full read that the daemon answers before what follows.
    const serve = async (): Promise<void> => {
        holding = true;
        const { profile } = await daemon.client.getProfile();
        await daemon.client.deleteProfilePhoto({ ifMatch: profile.version });
        await fullReadServed;
    };
    const { client: counted, requests } = clientCounted(daemon, (...args) => save(serve, ...args));
    const client = {
        ...counted,
        async getUserSettings(...args: Parameters<HappyAgentClient["getUserSettings"]>) {
            const answer = await daemon.client.getUserSettings(...args);
            if (readingBack) {
                // The older full read lands first, then this read-back.
                readingBack = false;
                release();
                await new Promise((resolve) => setTimeout(resolve, 20));
                return answer;
            }
            if (!holding) return answer;
            holding = false;
            served();
            await released;
            return answer;
        },
    } as HappyAgentClient;
    return {
        release: () => release(),
        // The next read of the settings is a lost change's read-back.
        readBackAfterFullRead: () => {
            readingBack = true;
        },
        requests,
        ...windowOpen(daemon, { client }),
    };
}

it("lets a lost change's own read-back settle it, not a full read served before it applied", async () => {
    const daemon = daemonOpen("alice");
    let held!: { readBackAfterFullRead: () => void };
    const window = windowWithOlderFullRead(daemon, async (serve, ...args) => {
        await serve();
        await daemon.client.saveUserSetting(...args);
        // The answer is lost; the older full read lands while the change is read back.
        held.readBackAfterFullRead();
        throw new TypeError("The request timed out.");
    });
    held = window;
    const { requests, store } = window;
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    expect(await store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).toEqual(
        new Map([[ALPHA, { type: "saved" }]]),
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(heldValue(daemon, ALPHA)).toEqual({ archived: true });
    expect(away(store).agents).toEqual(new Set([ALPHA]));
    expect(requests).toHaveLength(1);
});

it("keeps a change made on an answered one through a full read served before it", async () => {
    const daemon = daemonOpen("alice");
    let first = true;
    const { release, requests, store } = windowWithOlderFullRead(daemon, async (serve, ...args) => {
        if (first) {
            first = false;
            await serve();
        }
        return daemon.client.saveUserSetting(...args);
    });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    // Put away, answered while the older full read is out.
    expect(await store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).toEqual(
        new Map([[ALPHA, { type: "saved" }]]),
    );
    // Brought back while that read is still out: it waits for the person to be confirmed.
    const restoring = store.agentsArchivedUpdate(CONNECTION, [ALPHA], false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(requests).toHaveLength(1);
    release();

    expect(await restoring).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    expect(heldValue(daemon, ALPHA)).toBeNull();
    expect(away(store).agents.size).toBe(0);
    expect(requests).toHaveLength(2);
});

it("keeps a change made on an answered one through a reconnect's bootstrap served before it", async () => {
    const daemon = daemonOpen("alice");
    let releaseSave!: () => void;
    const saveHeld = new Promise<void>((resolve) => {
        releaseSave = resolve;
    });
    let first = true;
    const { client, requests } = clientCounted(daemon, async (...args) => {
        if (first) {
            first = false;
            await saveHeld;
        }
        return daemon.client.saveUserSetting(...args);
    });
    // The reconnect's bootstrap is served at once and arrives only on release.
    let holding = false;
    let answered = false;
    let releaseBootstrap!: () => void;
    const bootstrapHeld = new Promise<void>((resolve) => {
        releaseBootstrap = resolve;
    });
    const connectionClient = {
        ...daemon.client,
        async getDesktopBootstrap(...args: Parameters<HappyAgentClient["getDesktopBootstrap"]>) {
            const answer = await daemon.client.getDesktopBootstrap(...args);
            if (!holding) return answer;
            holding = false;
            answered = true;
            await bootstrapHeld;
            return answer;
        },
    } as HappyAgentClient;
    const { store } = windowOpen(daemon, { client, connectionClient });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    // The connection drops and comes back while the change is out.
    holding = true;
    daemon.daemonReplace();
    await vi.waitFor(() => expect(answered).toBe(true));
    releaseSave();
    expect(await archiving).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    // Brought back before the bootstrap arrives. The connection stays online
    // here, so it goes at once, and the older bootstrap lands after it.
    const restoring = store.agentsArchivedUpdate(CONNECTION, [ALPHA], false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    releaseBootstrap();

    expect(await restoring).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    expect(heldValue(daemon, ALPHA)).toBeNull();
    expect(away(store).agents.size).toBe(0);
    expect(requests).toHaveLength(2);
});

/**
 * A window whose first request to save is held until `finish` says how it
 * ends: without reaching the daemon, applied with its answer lost, or applied
 * and answered late.
 */
function windowHoldingFirstSave(
    daemon: FakeHappyAgentDaemon,
    late: () => ReturnType<HappyAgentClient["saveUserSetting"]> | undefined = () => undefined,
) {
    let finish!: (end: "unapplied" | "answerLost" | "answeredLate") => void;
    const ended = new Promise<"unapplied" | "answerLost" | "answeredLate">((resolve) => {
        finish = resolve;
    });
    let first = true;
    const { client, requests } = clientCounted(daemon, async (...args) => {
        if (!first) return daemon.client.saveUserSetting(...args);
        first = false;
        const end = await ended;
        if (end === "unapplied") throw new TypeError("The request was aborted.");
        // A late answer of the test's own stands for a daemon this one is not.
        const answered = end === "answeredLate" ? late() : undefined;
        if (answered) return answered;
        const answer = await daemon.client.saveUserSetting(...args);
        if (end === "answerLost") throw new TypeError("The request timed out.");
        return answer;
    });
    return { finish, requests, ...windowOpen(daemon, { client }) };
}

/** A follower's view of the connection that never sees ALPHA's settings change. */
function echoless(sync: HappyAgentSync): HappyAgentSync {
    return {
        health: () => sync.health(),
        async *follow(options) {
            for await (const input of sync.follow(options))
                if (
                    !(
                        input.kind === "update" &&
                        input.update.kind === "event" &&
                        input.update.event.type === "user_settings.updated" &&
                        input.update.event.payload.setting.key === keyOf(ALPHA)
                    )
                )
                    yield input;
        },
    };
}

/** Follows the connection afresh and waits until the new follower has read the settings. */
async function followAfresh(
    daemon: FakeHappyAgentDaemon,
    follow: (seen?: (sync: HappyAgentSync) => HappyAgentSync) => void,
    seen?: (sync: HappyAgentSync) => HappyAgentSync,
): Promise<void> {
    const reads = daemon.callCount("getUserSettings");
    follow(seen);
    await vi.waitFor(() => expect(daemon.callCount("getUserSettings")).toBeGreaterThan(reads));
    await new Promise((resolve) => setTimeout(resolve, 20));
}

it("hands a change whose request outlived its follower to the one that took over", async () => {
    const daemon = daemonOpen("alice");
    const { finish, follow, requests, store } = windowHoldingFirstSave(daemon);
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));

    // A new follower takes the connection and reads everything while the
    // request is still out; that read cannot answer for it.
    await followAfresh(daemon, follow);
    expect(away(store).saving).toBe(true);
    // The request then ends without reaching the daemon.
    finish("unapplied");

    expect((await archiving).get(ALPHA)).toMatchObject({
        type: "failed",
        error: { message: "The request was aborted." },
    });
    expect(away(store)).toMatchObject({ saving: false, agents: new Set() });
    expect(requests).toHaveLength(1);
});

it("hands it over too when its request ends before the new follower is ready", async () => {
    const daemon = daemonOpen("alice");
    const read = readHeld(daemon);
    const { client, requests } = clientCounted(daemon, async () => {
        // The request ends, without reaching the daemon, while the new
        // follower's first read is still out.
        await read.held();
        throw new TypeError("The request was aborted.");
    });
    const { follow, store } = windowOpen(daemon, {
        client: { ...client, getUserSettings: read.getUserSettings } as HappyAgentClient,
    });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));

    read.arm();
    follow();
    await new Promise((resolve) => setTimeout(resolve, 20));
    read.release();

    expect((await archiving).get(ALPHA)).toMatchObject({ type: "failed" });
    expect(away(store)).toMatchObject({ saving: false, agents: new Set() });
    expect(requests).toHaveLength(1);
});

it("confirms a handed-over change that applied, with its echo missed, by reading its key back", async () => {
    const daemon = daemonOpen("alice");
    const { finish, follow, requests, store } = windowHoldingFirstSave(daemon);
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));

    await followAfresh(daemon, follow, echoless);
    // It applies, but its answer is lost and the new follower never sees its echo.
    finish("answerLost");

    expect(await archiving).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    expect(away(store)).toMatchObject({ saving: false, agents: new Set([ALPHA]) });
    expect(heldValue(daemon, ALPHA)).toEqual({ archived: true });
    expect(requests).toHaveLength(1);
});

it("takes a late answer to a request that outlived its follower", async () => {
    const daemon = daemonOpen("alice");
    const { finish, follow, requests, store } = windowHoldingFirstSave(daemon);
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));

    await followAfresh(daemon, follow, echoless);
    finish("answeredLate");

    expect(await archiving).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    expect(away(store)).toMatchObject({ saving: false, agents: new Set([ALPHA]) });
    expect(requests).toHaveLength(1);
});

it("withdraws a change whose request outlived its follower when the person changes, taking nothing of theirs", async () => {
    const daemon = daemonOpen("alice");
    // Alice's late answer names a version this daemon never stored.
    const { finish, follow, requests, store } = windowHoldingFirstSave(daemon, async () => ({
        setting: {
            key: keyOf(ALPHA),
            value: { archived: true },
            updatedAt: Date.now(),
            version: "ffffffff-ffff-7fff-bfff-ffffffffffff",
        },
    }));
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));

    // The connection is followed afresh as Bob.
    daemon.profileSet({ userId: "bob" });
    await followAfresh(daemon, follow);
    expect(await archiving).toEqual(
        new Map([[ALPHA, { type: "withdrawn", reason: "ownerChanged" }]]),
    );
    finish("answeredLate");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(away(store)).toMatchObject({ saving: false, agents: new Set() });
    expect(requests).toHaveLength(1);
});

it("withdraws a change whose request is out when the connection is forgotten", async () => {
    const daemon = daemonOpen("alice");
    const { finish, forget, requests, store } = windowHoldingFirstSave(daemon);
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));

    forget(CONNECTION);
    expect(await archiving).toEqual(
        new Map([[ALPHA, { type: "withdrawn", reason: "ownerChanged" }]]),
    );
    finish("answerLost");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(away(store)).toMatchObject({ saving: false, agents: new Set() });
    expect(requests).toHaveLength(1);
});

/** Lets `count` turns of the microtask queue pass. */
async function turns(count: number): Promise<void> {
    for (let turn = 0; turn < count; turn++) await Promise.resolve();
}

/**
 * A window whose first request to save ends, without reaching the daemon,
 * when `end` is called; `reads` wraps what the window's settings reads do.
 */
function windowEndingFirstSave(
    daemon: FakeHappyAgentDaemon,
    reads: (
        read: () => ReturnType<HappyAgentClient["getUserSettings"]>,
    ) => ReturnType<HappyAgentClient["getUserSettings"]> = (read) => read(),
) {
    let end!: () => void;
    const ended = new Promise<void>((resolve) => {
        end = resolve;
    });
    const { client: counted, requests } = clientCounted(daemon, async () => {
        await ended;
        throw new TypeError("The request was aborted.");
    });
    const client = {
        ...counted,
        getUserSettings: (...args: Parameters<HappyAgentClient["getUserSettings"]>) =>
            reads(() => daemon.client.getUserSettings(...args)),
    } as HappyAgentClient;
    return { end: () => end(), requests, ...windowOpen(daemon, { client }) };
}

it("reads back a change whose request ended while the follower that took over was letting go", async () => {
    // The request ends a varying number of turns after the new follower's
    // first read is answered, so one ending lands after that follower ran out
    // of work and before it let go of its run.
    const unsettled: { delay: number; saving: boolean }[] = [];
    for (let delay = 0; delay < 40; delay++) {
        const daemon = daemonOpen("alice");
        let afterRead = false;
        let ending: () => void = () => undefined;
        const window = windowEndingFirstSave(daemon, async (read) => {
            const answer = await read();
            if (afterRead) {
                afterRead = false;
                void turns(delay).then(ending);
            }
            return answer;
        });
        ending = window.end;
        const { follow, requests, store } = window;
        await vi.waitFor(() => expect(away(store).ready).toBe(true));
        const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
        await vi.waitFor(() => expect(requests).toHaveLength(1));
        const readsBefore = daemon.callCount("getUserSettings");
        afterRead = true;
        follow();

        const outcome = await Promise.race([
            archiving,
            new Promise<"stuck">((resolve) => setTimeout(() => resolve("stuck"), 500)),
        ]);
        if (outcome === "stuck") {
            unsettled.push({ delay, saving: away(store).saving });
            continue;
        }
        expect(outcome.get(ALPHA)).toMatchObject({ type: "failed" });
        expect(away(store).saving).toBe(false);
        expect(requests).toHaveLength(1);
        // The new follower's own read, and the read-back that settled it.
        expect(daemon.callCount("getUserSettings") - readsBefore).toBe(2);
    }
    expect(unsettled).toEqual([]);
});

it("waits out a read-back that cannot read the settings, without going round", async () => {
    const daemon = daemonOpen("alice");
    let failing = false;
    let reads = 0;
    const { end, follow, requests, store } = windowEndingFirstSave(daemon, (read) => {
        reads++;
        return failing ? Promise.reject(new TypeError("The settings could not be read.")) : read();
    });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    await followAfresh(daemon, follow);

    failing = true;
    const readsBefore = reads;
    end();
    await new Promise((resolve) => setTimeout(resolve, 300));
    // One read, then the back-off.
    expect(reads - readsBefore).toBe(1);
    expect(away(store).saving).toBe(true);
    failing = false;

    expect((await archiving).get(ALPHA)).toMatchObject({ type: "failed" });
    expect(away(store).saving).toBe(false);
    expect(requests).toHaveLength(1);
});

it("stops reading back, without going round, once it finds someone else signed in", async () => {
    const daemon = daemonOpen("alice");
    const { end, follow, requests, store } = windowEndingFirstSave(daemon);
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    await followAfresh(daemon, follow);

    // Bob is signed in before the window hears of it.
    daemon.profileSet({ userId: "bob" });
    const profiles = daemon.callCount("getProfile");
    end();
    await new Promise((resolve) => setTimeout(resolve, 300));
    // One read-back found Bob; nothing more is read or sent until the window learns.
    expect(daemon.callCount("getProfile") - profiles).toBe(1);
    expect(away(store).saving).toBe(true);

    daemon.daemonReplace();
    expect(await archiving).toEqual(
        new Map([[ALPHA, { type: "withdrawn", reason: "ownerChanged" }]]),
    );
    expect(away(store).saving).toBe(false);
    expect(requests).toHaveLength(1);
});

it("drops what a full read begun after it no longer holds", async () => {
    const daemon = daemonOpen("alice");
    let forget = false;
    const { client: counted } = clientCounted(daemon);
    // A daemon that, from some point on, holds nothing for ALPHA, as a new
    // installation behind the same connection would.
    const client = {
        ...counted,
        async getUserSettings(...args: Parameters<HappyAgentClient["getUserSettings"]>) {
            const answer = await daemon.client.getUserSettings(...args);
            return forget
                ? { ...answer, settings: answer.settings.filter(({ key }) => key !== keyOf(ALPHA)) }
                : answer;
        },
    } as HappyAgentClient;
    const { store } = windowOpen(daemon, { client });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    expect(await store.agentsArchivedUpdate(CONNECTION, [ALPHA], true)).toEqual(
        new Map([[ALPHA, { type: "saved" }]]),
    );

    forget = true;
    const { profile } = await daemon.client.getProfile();
    await daemon.client.deleteProfilePhoto({ ifMatch: profile.version });
    await vi.waitFor(() => expect(away(store).agents.size).toBe(0));
});

it("answers a batch conversation by conversation", async () => {
    const daemon = daemonOpen();
    daemon.agentSeed(daemon.projectSeed().id, { id: BETA });
    const { client, requests } = clientCounted(daemon);
    const { store } = windowOpen(daemon, {
        client,
        listed: (agentId) => agentId !== GAMMA,
    });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));
    daemon.failOnce(
        "saveUserSetting",
        new HappyAgentApiError(409, "You can keep at most 1,000 settings.", "settings_full", null),
    );

    const outcomes = await store.agentsArchivedUpdate(CONNECTION, [ALPHA, BETA, GAMMA], true);
    expect(outcomes.get(ALPHA)).toMatchObject({
        type: "failed",
        error: { message: "You can keep at most 1,000 settings." },
    });
    expect(outcomes.get(BETA)).toEqual({ type: "saved" });
    expect(outcomes.get(GAMMA)).toEqual({ type: "withdrawn", reason: "notAdmitted" });
    expect(requests.map(({ key }) => key)).toEqual([keyOf(ALPHA), keyOf(BETA)]);
    expect(away(store).agents).toEqual(new Set([BETA]));
});

it("sends a change made while an earlier one to the same conversation was out after it", async () => {
    const daemon = daemonOpen();
    const { client, requests } = clientCounted(daemon);
    const { store } = windowOpen(daemon, { client });
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    const release = daemon.pause("saveUserSetting");
    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    // Undone before the daemon answered.
    const restoring = store.agentsArchivedUpdate(CONNECTION, [ALPHA], false);
    expect(away(store).agents.size).toBe(0);
    release();

    expect(await archiving).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    expect(await restoring).toEqual(new Map([[ALPHA, { type: "saved" }]]));
    expect(requests.map(({ request }) => request.value)).toEqual([{ archived: true }, null]);
    expect(heldValue(daemon, ALPHA)).toBeNull();
});

it("reads a conversation as away only from exactly its own key and value", async () => {
    const daemon = daemonOpen();
    for (const [key, value] of [
        [keyOf(ALPHA), { archived: true }],
        [keyOf(BETA), { archived: "yes" }],
        [keyOf(GAMMA), { archived: true, pinned: true }],
        ["happy-desktop.agent.Not-An-Agent", { archived: true }],
        [`happy-desktop.bot.${BETA}`, { hidden: true }],
    ] as const)
        await daemon.client.saveUserSetting(key, { value });
    const { store } = windowOpen(daemon);
    await vi.waitFor(() => expect(away(store).agents).toEqual(new Set([ALPHA])));
});

it("leaves the other preferences on their queue, which sends a change again", async () => {
    // Hidden bots keep the ordinary queue: the same change, sent again after
    // a failure that may not have applied.
    const daemon = daemonOpen();
    const connection = connectHappyAgent({
        endpoint: "http://happy-agent.test/",
        token: "token",
        client: daemon.client,
        wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
    });
    connections.push(connection);
    const attention = happyAgentAttentionStoreOwnedCreate();
    stops.push(
        attention.connectionFollow(CONNECTION, { client: daemon.client, sync: connection.sync }),
    );
    await vi.waitFor(() => expect(daemon.callCount("getDesktopBootstrap")).toBeGreaterThan(0));
    daemon.failOnce("saveUserSetting", new TypeError("fetch failed"));

    attention.store.botHiddenUpdate(CONNECTION, "kbot" as HappyAgentBotId, true);
    await vi.waitFor(
        () =>
            expect(daemon.userSettingsGet()).toContainEqual(
                expect.objectContaining({ key: "happy-desktop.bot.kbot" }),
            ),
        { timeout: 3_000 },
    );
    const sent = daemon.calls.filter(({ method }) => method === "saveUserSetting");
    expect(sent).toHaveLength(2);
    expect((sent[1]!.args[1] as SaveUserSettingRequest).mutationId).toBe(
        (sent[0]!.args[1] as SaveUserSettingRequest).mutationId,
    );
});

it("says why a change did not apply beside what is put away, until the person's next change", async () => {
    const daemon = daemonOpen("alice");
    const { end, store } = windowEndingFirstSave(daemon);
    await vi.waitFor(() => expect(away(store).ready).toBe(true));

    const archiving = store.agentsArchivedUpdate(CONNECTION, [ALPHA], true);
    expect(away(store).saveError).toBeUndefined();
    end();
    const outcome = (await archiving).get(ALPHA);
    expect(outcome).toMatchObject({ type: "failed" });
    // Read back, it never applied: the choice is what the daemon holds, and why is said.
    expect(away(store)).toMatchObject({ saving: false, agents: new Set() });
    expect(away(store).saveError).toBe(outcome?.type === "failed" ? outcome.error : undefined);

    // The next change starts afresh.
    const next = store.agentsArchivedUpdate(CONNECTION, [BETA], true);
    expect(away(store).saveError).toBeUndefined();
    expect((await next).get(BETA)).toMatchObject({ type: "failed" });
});
