import { afterEach, describe, expect, it, vi } from "vitest";
import type {
    HappyAgentSync,
    HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";
import {
    happyAgentSandboxActions,
    happyAgentSandboxesAvailableRead,
    happyAgentSandboxesStoreCreate,
    happyAgentSandboxesVisibility,
    happyAgentSandboxRead,
    happyAgentSandboxTierOf,
    happyAgentSandboxTierRead,
    type HappyAgentSandboxesStore,
} from "./happyAgentSandboxesStore.js";

const NOW = 1_765_800_000_000;
const MINUTE = 60_000;

const linuxM = {
    plugin: "sandboxes",
    pluginName: "Happy Sandboxes",
    id: "linux-m",
    name: "Linux M",
    description: "Builds and test suites",
    os: "linux",
    arch: "x86_64",
    vcpus: 8,
    memoryMb: 16_384,
    diskGb: 64,
    idle: "suspend",
    suspendKeepsMemory: false,
    maxRunMinutes: 1_440,
    pricePerMinuteMinor: 1,
    suspendedPricePerMinuteMinor: 0.01,
    currency: "USD",
};

const linuxSEphemeral = {
    ...linuxM,
    id: "linux-s-ephemeral",
    name: "Linux S ephemeral",
    vcpus: 4,
    memoryMb: 8_192,
    idle: "shutdown",
    maxRunMinutes: 60,
    pricePerMinuteMinor: 0.5,
    suspendedPricePerMinuteMinor: null,
};

const builder = {
    id: "sbx-builder",
    name: "builder",
    plugin: "sandboxes",
    pluginName: "Happy Sandboxes",
    tier: "linux-m",
    state: "running",
    stateAt: NOW - 12 * MINUTE,
    agentId: "agent-1",
    agentTitle: "Release the app",
    createdBy: "user-1",
    stoppedReason: null,
    billedMinutes: 34,
    suspendedMinutes: 0,
    chargedMinor: 34,
    idleMinutes: 60,
    maxRunMinutes: 1_440,
    runEndsAt: NOW + 1_428 * MINUTE,
    lastUsedAt: NOW - 12 * MINUTE,
    idleAt: NOW + 48 * MINUTE,
    canSuspend: true,
    createdAt: NOW - 40 * MINUTE,
};

const scratch = {
    ...builder,
    id: "sbx-scratch",
    name: "scratch",
    tier: "linux-s-ephemeral",
    state: "suspended",
    stateAt: NOW - 2 * 60 * MINUTE,
    createdAt: NOW - 3 * 60 * MINUTE,
    agentId: "agent-2",
    canSuspend: false,
    idleAt: NOW,
    stoppedReason: "max_duration",
    suspendedMinutes: 120,
};

const ended = {
    ...builder,
    id: "sbx-old",
    name: "old",
    state: "stopped",
    stateAt: NOW - 24 * 60 * MINUTE,
    createdAt: NOW - 25 * 60 * MINUTE,
    stoppedReason: "idle",
};

type Answer = unknown | Error;

/** A cluster that answers each route from a queue, recording exactly what was sent. */
function cluster(routes: Record<string, Answer[]>) {
    const sent: { readonly route: string; readonly body: unknown }[] = [];
    const request = async (method: string, path: string, body?: unknown): Promise<unknown> => {
        const route = `${method} ${path}`;
        sent.push({ route, body });
        const queue = routes[route];
        const answer = queue && queue.length > 1 ? queue.shift() : queue?.[0];
        if (answer === undefined)
            throw new HappyCloudRequestRefusal("Not found", "not_found", 404, undefined);
        if (answer instanceof Error) throw answer;
        return answer;
    };
    return { request, sent };
}

/** A connection whose events the test sends one by one. */
function connection() {
    const queue: HappyAgentSyncInput[] = [];
    let wake: (() => void) | undefined;
    const followed: string[][] = [];
    const sync: HappyAgentSync = {
        async *follow({ signal, events }) {
            followed.push([...events]);
            while (!signal.aborted) {
                const next = queue.shift();
                if (next) {
                    yield next;
                    continue;
                }
                await new Promise<void>((resume) => {
                    wake = resume;
                    signal.addEventListener("abort", () => resume(), { once: true });
                });
            }
        },
        health: () => undefined,
    };
    return {
        sync,
        followed,
        event(type: string, payload: unknown): void {
            queue.push({
                kind: "update",
                update: { kind: "event", event: { type, payload } } as never,
            });
            wake?.();
        },
    };
}

const opened: HappyAgentSandboxesStore[] = [];

const MANAGER = { granted: ["compute.use", "pools.manage"] };
const VIEWER = { granted: ["compute.use"] };

function open(
    routes: Record<string, Answer[]>,
    options: { readonly sync?: HappyAgentSync; readonly permissions?: unknown } = {},
) {
    const wire = cluster({ "GET v0/permissions": [options.permissions ?? MANAGER], ...routes });
    const store = happyAgentSandboxesStoreCreate({
        request: wire.request,
        now: () => NOW,
        ...(options.sync ? { sync: options.sync } : {}),
    });
    opened.push(store);
    const unsubscribe = store.subscribe(() => undefined);
    return { store, sent: wire.sent, unsubscribe };
}

const page = (sandboxes: readonly unknown[], idleMinutes = 60) => ({ sandboxes, idleMinutes });

const tiers = { tiers: [linuxM, linuxSEphemeral] };

afterEach(() => {
    vi.useRealTimers();
    for (const store of opened.splice(0)) store[Symbol.dispose]();
});

describe("reading sandboxes", () => {
    it("reads a sandbox as the API sends it", () => {
        expect(happyAgentSandboxRead(builder)).toEqual({
            id: "sbx-builder",
            name: "builder",
            tier: "linux-m",
            state: "running",
            stateAt: NOW - 12 * MINUTE,
            agentId: "agent-1",
            agentTitle: "Release the app",
            createdBy: "user-1",
            stoppedReason: null,
            billedMinutes: 34,
            suspendedMinutes: 0,
            chargedMinor: 34,
            idleMinutes: 60,
            lastUsedAt: NOW - 12 * MINUTE,
            idleAt: NOW + 48 * MINUTE,
            maxRunMinutes: 1_440,
            runEndsAt: NOW + 1_428 * MINUTE,
            canSuspend: true,
            createdAt: NOW - 40 * MINUTE,
        });
    });

    it("keeps a stop reason only once suspended or ended", () => {
        expect(happyAgentSandboxRead(ended)?.stoppedReason).toBe("idle");
        expect(happyAgentSandboxRead(scratch)?.stoppedReason).toBe("max_duration");
        expect(happyAgentSandboxRead({ ...builder, stoppedReason: "idle" })?.stoppedReason).toBe(
            null,
        );
        expect(happyAgentSandboxRead({ ...builder, agentTitle: null })?.agentTitle).toBeNull();
    });

    it("keeps an idle deadline only while running", () => {
        expect(happyAgentSandboxRead(scratch)?.idleAt).toBeNull();
    });

    it("keeps a run's end only while its run is open and has a maximum", () => {
        const read = happyAgentSandboxRead({ ...scratch, runEndsAt: NOW });
        expect(read?.runEndsAt).toBeNull();
        expect(read?.maxRunMinutes).toBe(1_440);
        expect(read?.suspendedMinutes).toBe(120);
        expect(happyAgentSandboxRead({ ...builder, state: "provisioning" })?.runEndsAt).toBe(
            NOW + 1_428 * MINUTE,
        );
        const unlimited = happyAgentSandboxRead({ ...builder, maxRunMinutes: null });
        expect(unlimited?.maxRunMinutes).toBeNull();
        expect(unlimited?.runEndsAt).toBeNull();
    });

    it("leaves out a sandbox without a known state or tier", () => {
        expect(happyAgentSandboxRead({ ...builder, state: "hibernating" })).toBeUndefined();
        expect(happyAgentSandboxRead({ ...builder, tier: "" })).toBeUndefined();
    });

    it("names a sandbox by its ID when it has no name, and keeps one without an agent", () => {
        const read = happyAgentSandboxRead({ ...scratch, name: "", agentId: null });
        expect(read?.name).toBe("sbx-scra");
        expect(read?.agentId).toBeNull();
    });

    it("reads a tier and its fractional prices", () => {
        expect(happyAgentSandboxTierRead(linuxM)).toEqual({
            id: "linux-m",
            name: "Linux M",
            description: "Builds and test suites",
            os: "linux",
            arch: "x86_64",
            vcpus: 8,
            memoryMb: 16_384,
            diskGb: 64,
            idle: "suspend",
            suspendKeepsMemory: false,
            maxRunMinutes: 1_440,
            pricePerMinuteMinor: 1,
            suspendedPricePerMinuteMinor: 0.01,
            currency: "usd",
        });
        expect(happyAgentSandboxTierRead(linuxSEphemeral)).toEqual({
            id: "linux-s-ephemeral",
            name: "Linux S ephemeral",
            description: "Builds and test suites",
            os: "linux",
            arch: "x86_64",
            vcpus: 4,
            memoryMb: 8_192,
            diskGb: 64,
            idle: "shutdown",
            suspendKeepsMemory: false,
            maxRunMinutes: 60,
            pricePerMinuteMinor: 0.5,
            suspendedPricePerMinuteMinor: null,
            currency: "usd",
        });
    });

    it("keeps memory across a suspend only for a tier that suspends", () => {
        expect(
            happyAgentSandboxTierRead({ ...linuxM, suspendKeepsMemory: true })?.suspendKeepsMemory,
        ).toBe(true);
        expect(
            happyAgentSandboxTierRead({ ...linuxSEphemeral, suspendKeepsMemory: true })
                ?.suspendKeepsMemory,
        ).toBe(false);
        expect(
            happyAgentSandboxTierRead({ ...linuxM, suspendedPricePerMinuteMinor: -1 })
                ?.suspendedPricePerMinuteMinor,
        ).toBeNull();
    });

    it("leaves out a tier without a price or a machine", () => {
        expect(
            happyAgentSandboxTierRead({ ...linuxM, pricePerMinuteMinor: undefined }),
        ).toBeUndefined();
        expect(happyAgentSandboxTierRead({ ...linuxM, pricePerMinuteMinor: -1 })).toBeUndefined();
        expect(happyAgentSandboxTierRead({ ...linuxM, currency: "" })).toBeUndefined();
        expect(happyAgentSandboxTierRead({ ...linuxM, vcpus: 0 })).toBeUndefined();
        expect(happyAgentSandboxTierRead({ ...linuxM, idle: "sleep" })).toBeUndefined();
    });

    it("finds a sandbox's tier by its ID", () => {
        const tiers = [linuxM, linuxSEphemeral].map((tier) => happyAgentSandboxTierRead(tier)!);
        expect(happyAgentSandboxTierOf(happyAgentSandboxRead(scratch)!, tiers)?.name).toBe(
            "Linux S ephemeral",
        );
        expect(
            happyAgentSandboxTierOf(happyAgentSandboxRead({ ...scratch, tier: "other" })!, tiers),
        ).toBeUndefined();
    });

    it("offers suspend only where the sandbox can suspend", () => {
        expect(happyAgentSandboxActions(happyAgentSandboxRead(builder)!, true)).toEqual([
            "suspend",
            "stop",
        ]);
        expect(
            happyAgentSandboxActions(
                happyAgentSandboxRead({ ...builder, canSuspend: false })!,
                true,
            ),
        ).toEqual(["stop"]);
        expect(happyAgentSandboxActions(happyAgentSandboxRead(scratch)!, true)).toEqual([
            "resume",
            "stop",
        ]);
        expect(
            happyAgentSandboxActions(
                happyAgentSandboxRead({ ...builder, state: "provisioning" })!,
                true,
            ),
        ).toEqual(["stop"]);
        expect(happyAgentSandboxActions(happyAgentSandboxRead(ended)!, true)).toEqual([]);
    });

    it("offers no resume where sandboxes are no longer offered", () => {
        expect(happyAgentSandboxActions(happyAgentSandboxRead(scratch)!, false)).toEqual(["stop"]);
        expect(happyAgentSandboxActions(happyAgentSandboxRead(builder)!, false)).toEqual([
            "suspend",
            "stop",
        ]);
    });
});

describe("whether sandboxes are offered", () => {
    const flagged = { config: { settings: {}, featureFlags: ["sandboxes"] } };
    const unflagged = { config: { settings: {}, featureFlags: ["other"] } };

    it("takes the config's feature flag over the page", () => {
        expect(happyAgentSandboxesAvailableRead(flagged, { available: false })).toBe(true);
        expect(happyAgentSandboxesAvailableRead(unflagged, { available: true })).toBe(true);
        expect(happyAgentSandboxesAvailableRead(unflagged, { available: false })).toBe(false);
    });

    it("reads a missing flag list as empty, and a missing `available` as offered", () => {
        expect(happyAgentSandboxesAvailableRead({ config: {} }, { available: false })).toBe(false);
        expect(happyAgentSandboxesAvailableRead(undefined, { available: false })).toBe(false);
        expect(happyAgentSandboxesAvailableRead({ config: {} }, { sandboxes: [] })).toBe(true);
        expect(happyAgentSandboxesAvailableRead(unflagged, { available: "no" })).toBe(true);
        expect(happyAgentSandboxesAvailableRead(undefined, undefined)).toBe(true);
    });

    const listed = [happyAgentSandboxRead(scratch)!];

    it("shows the whole group where sandboxes are offered, with or without any", () => {
        const base = { loading: false, available: true } as const;
        expect(happyAgentSandboxesVisibility({ ...base, sandboxes: [] })).toBe("offered");
        expect(happyAgentSandboxesVisibility({ ...base, sandboxes: listed })).toBe("offered");
    });

    it("shows only those left where sandboxes are no longer offered, else nothing", () => {
        const base = { loading: false, available: false } as const;
        expect(happyAgentSandboxesVisibility({ ...base, sandboxes: listed })).toBe("withdrawn");
        expect(happyAgentSandboxesVisibility({ ...base, sandboxes: [] })).toBe("hidden");
    });

    it("shows nothing before the first answer, and a failed read", () => {
        expect(
            happyAgentSandboxesVisibility({ loading: true, available: true, sandboxes: [] }),
        ).toBe("hidden");
        expect(
            happyAgentSandboxesVisibility({
                loading: false,
                available: false,
                sandboxes: [],
                error: new UserError("Not allowed"),
            }),
        ).toBe("offered");
    });
});

describe("the sandboxes store", () => {
    it("reads sandboxes, tiers and the idle limit, live ones first", async () => {
        const { store, sent } = open({
            "GET v0/sandboxes": [page([ended, scratch, builder], 90)],
            "GET v0/sandboxes/tiers": [tiers],
        });
        expect(store.get().loading).toBe(true);
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(sent.map((entry) => entry.route)).toEqual([
            "GET v0/sandboxes",
            "GET v0/sandboxes/tiers",
            "GET v0/permissions",
            "GET v0/config",
        ]);
        const snapshot = store.get();
        expect(snapshot.sandboxes.map((sandbox) => sandbox.id)).toEqual([
            "sbx-builder",
            "sbx-scratch",
            "sbx-old",
        ]);
        expect(snapshot.tiers.map((tier) => tier.id)).toEqual(["linux-m", "linux-s-ephemeral"]);
        expect(snapshot.idleMinutes).toBe(90);
        expect(snapshot.access).toEqual({ control: true, settings: true });
        expect(snapshot.now).toBe(NOW);
        expect(snapshot.error).toBeUndefined();
    });

    it("grants nothing the server didn't, and starts from an hour", async () => {
        const { store } = open(
            {
                "GET v0/sandboxes": [{ sandboxes: [builder] }],
                "GET v0/sandboxes/tiers": [tiers],
            },
            { permissions: VIEWER },
        );
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(store.get().access).toEqual({ control: false, settings: false });
        expect(store.get().idleMinutes).toBe(60);
        store.sandboxSuspend("sbx-builder");
        store.sandboxStopOpen("sbx-builder");
        store.idleMinutesUpdate(30);
        expect(store.get().pending.size).toBe(0);
        expect(store.get().stop).toBeUndefined();
        expect(store.get().idleMinutes).toBe(60);
    });

    it("says why the first read failed", async () => {
        const { store } = open({
            "GET v0/sandboxes": [
                new HappyCloudRequestRefusal("Not allowed", "forbidden", 403, undefined),
            ],
            "GET v0/sandboxes/tiers": [tiers],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(store.get().error?.message).toBe("Not allowed");
        expect(store.get().sandboxes).toEqual([]);
    });

    it("reads again on sandbox.updated and keeps unchanged rows", async () => {
        const live = connection();
        const changed = { ...builder, billedMinutes: 35, chargedMinor: 35 };
        const { store, sent } = open(
            {
                "GET v0/sandboxes": [page([builder, scratch]), page([changed, scratch])],
                "GET v0/sandboxes/tiers": [tiers],
            },
            { sync: live.sync },
        );
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(live.followed).toEqual([["sandbox.updated", "plugins.changed"]]);
        const before = store.get();
        live.event("sandbox.updated", { sandboxId: "sbx-builder" });
        await vi.waitFor(() => expect(store.get().sandboxes[0]?.billedMinutes).toBe(35));
        const after = store.get();
        expect(after.sandboxes[1]).toBe(before.sandboxes[1]);
        expect(after.tiers).toBe(before.tiers);
        expect(sent.filter((entry) => entry.route === "GET v0/sandboxes")).toHaveLength(2);
    });

    it("suspends a sandbox and shows it under way until the read after the answer", async () => {
        const suspended = { ...builder, state: "suspended", stateAt: NOW, idleAt: null };
        let answer: (() => void) | undefined;
        const wire = cluster({
            "GET v0/permissions": [MANAGER],
            "GET v0/sandboxes": [page([builder]), page([suspended])],
            "GET v0/sandboxes/tiers": [tiers],
        });
        const store = happyAgentSandboxesStoreCreate({
            request: async (method, path, body) => {
                if (path === "v0/sandboxes/sbx-builder/suspend") {
                    wire.sent.push({ route: `${method} ${path}`, body });
                    await new Promise<void>((resolve) => (answer = resolve));
                    return { sandbox: suspended };
                }
                return wire.request(method, path, body);
            },
            now: () => NOW,
        });
        opened.push(store);
        store.subscribe(() => undefined);
        await vi.waitFor(() => expect(store.get().loading).toBe(false));

        store.sandboxSuspend("sbx-builder");
        expect(store.get().pending.get("sbx-builder")).toBe("suspend");
        // A second press while it is under way sends nothing.
        store.sandboxSuspend("sbx-builder");
        await vi.waitFor(() => expect(answer).toBeDefined());
        const posts = wire.sent.filter((entry) => entry.route.startsWith("POST"));
        expect(posts).toHaveLength(1);
        expect(posts[0]?.body).toEqual({ mutationId: expect.any(String) });

        answer?.();
        await vi.waitFor(() => expect(store.get().sandboxes[0]?.state).toBe("suspended"));
        expect(store.get().pending.size).toBe(0);
    });

    it("does not offer suspend for a sandbox that can't suspend", async () => {
        const ephemeral = { ...builder, tier: "linux-s-ephemeral", canSuspend: false };
        const { store, sent } = open({
            "GET v0/sandboxes": [page([ephemeral])],
            "GET v0/sandboxes/tiers": [tiers],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.sandboxSuspend("sbx-builder");
        expect(store.get().pending.size).toBe(0);
        expect(sent.some((entry) => entry.route.startsWith("POST"))).toBe(false);
    });

    it("says why a resume was refused, and lets it be dismissed", async () => {
        const { store } = open({
            "GET v0/sandboxes": [page([scratch])],
            "GET v0/sandboxes/tiers": [tiers],
            "POST v0/sandboxes/sbx-scratch/resume": [
                new HappyCloudRequestRefusal(
                    "This server's Happy credits have run out.",
                    "payment_required",
                    402,
                    undefined,
                ),
            ],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.sandboxResume("sbx-scratch");
        await vi.waitFor(() => expect(store.get().actionFailure).toBeDefined());
        expect(store.get().actionFailure).toMatchObject({
            sandboxId: "sbx-scratch",
            name: "scratch",
            action: "resume",
        });
        expect(store.get().actionFailure?.error.message).toBe(
            "This server's Happy credits have run out.",
        );
        expect(store.get().pending.size).toBe(0);
        store.actionFailureDismiss();
        expect(store.get().actionFailure).toBeUndefined();
    });

    it("stops a sandbox after confirming, retrying with the same mutation", async () => {
        const stopped = { ...builder, state: "stopped", stateAt: NOW, idleAt: null };
        const { store, sent } = open({
            "GET v0/sandboxes": [page([builder]), page([stopped])],
            "GET v0/sandboxes/tiers": [tiers],
            "POST v0/sandboxes/sbx-builder/stop": [
                new HappyCloudRequestRefusal(
                    "Happy couldn't reach Namespace.",
                    "unavailable",
                    503,
                    undefined,
                ),
                { sandbox: stopped },
            ],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.sandboxStopOpen("sbx-builder");
        expect(store.get().stop).toMatchObject({ step: "confirming", name: "builder" });
        store.sandboxStop();
        expect(store.get().stop?.step).toBe("stopping");
        // Closing while the stop is out does nothing.
        store.sandboxStopClose();
        expect(store.get().stop?.step).toBe("stopping");
        await vi.waitFor(() => expect(store.get().stop?.step).toBe("failed"));

        store.sandboxStop();
        await vi.waitFor(() => expect(store.get().stop).toBeUndefined());
        await vi.waitFor(() => expect(store.get().sandboxes[0]?.state).toBe("stopped"));
        const stops = sent.filter((entry) => entry.route === "POST v0/sandboxes/sbx-builder/stop");
        expect(stops).toHaveLength(2);
        expect(stops[0]?.body).toEqual(stops[1]?.body);
    });

    it("drops the confirmation when the sandbox ended elsewhere", async () => {
        const live = connection();
        const stopped = { ...builder, state: "stopped", stateAt: NOW, idleAt: null };
        const { store } = open(
            {
                "GET v0/sandboxes": [page([builder]), page([stopped])],
                "GET v0/sandboxes/tiers": [tiers],
            },
            { sync: live.sync },
        );
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.sandboxStopOpen("sbx-builder");
        live.event("sandbox.updated", { sandboxId: "sbx-builder" });
        await vi.waitFor(() => expect(store.get().stop).toBeUndefined());
    });

    it("saves the idle limit, showing it at once and the server's after", async () => {
        const { store, sent } = open({
            "GET v0/sandboxes": [page([builder]), page([builder], 120)],
            "GET v0/sandboxes/tiers": [tiers],
            "PUT v0/sandboxes/settings": [{ idleMinutes: 120 }],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.idleMinutesUpdate(120);
        expect(store.get().idleMinutes).toBe(120);
        expect(store.get().idleSaving).toBe(true);
        await vi.waitFor(() => expect(store.get().idleSaving).toBe(false));
        expect(store.get().idleMinutes).toBe(120);
        expect(sent.find((entry) => entry.route === "PUT v0/sandboxes/settings")?.body).toEqual({
            idleMinutes: 120,
            mutationId: expect.any(String),
        });
    });

    it("refuses an idle limit outside 5 to 1,440 minutes without sending it", async () => {
        const { store, sent } = open({
            "GET v0/sandboxes": [page([builder])],
            "GET v0/sandboxes/tiers": [tiers],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.idleMinutesUpdate(4);
        store.idleMinutesUpdate(1_441);
        store.idleMinutesUpdate(7.5);
        expect(store.get().idleMinutes).toBe(60);
        expect(sent.some((entry) => entry.route.startsWith("PUT"))).toBe(false);
    });

    it("puts the idle limit back and says why when it is refused", async () => {
        const { store } = open({
            "GET v0/sandboxes": [page([builder])],
            "GET v0/sandboxes/tiers": [tiers],
            "PUT v0/sandboxes/settings": [
                new HappyCloudRequestRefusal(
                    "Only owners can change this.",
                    "forbidden",
                    403,
                    undefined,
                ),
            ],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        store.idleMinutesUpdate(15);
        await vi.waitFor(() => expect(store.get().idleSaveError).toBeDefined());
        await vi.waitFor(() => expect(store.get().idleMinutes).toBe(60));
        expect(store.get().idleSaving).toBe(false);
        expect(store.get().idleSaveError?.message).toBe("Only owners can change this.");
    });

    it("is offered by the config's flag even when the page says it isn't", async () => {
        const { store } = open({
            "GET v0/sandboxes": [{ ...page([scratch]), available: false }],
            "GET v0/sandboxes/tiers": [tiers],
            "GET v0/config": [{ config: { featureFlags: ["sandboxes"] } }],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(store.get().available).toBe(true);
    });

    it("offers sandboxes on a server that names neither", async () => {
        const { store } = open({
            "GET v0/sandboxes": [page([scratch])],
            "GET v0/sandboxes/tiers": [tiers],
            "GET v0/config": [{ config: { settings: {} } }],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(store.get().available).toBe(true);
        expect(happyAgentSandboxesVisibility(store.get())).toBe("offered");
    });

    it("where no longer offered, lists those left but neither resumes nor saves the idle limit", async () => {
        const { store, sent } = open({
            "GET v0/sandboxes": [{ ...page([builder, scratch]), available: false }],
            "GET v0/sandboxes/tiers": [{ tiers: [] }],
            "GET v0/config": [{ config: { featureFlags: [] } }],
            "POST v0/sandboxes/sbx-builder/suspend": [{}],
        });
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(store.get().available).toBe(false);
        expect(happyAgentSandboxesVisibility(store.get())).toBe("withdrawn");
        store.sandboxResume("sbx-scratch");
        store.idleMinutesUpdate(30);
        expect(store.get().pending.size).toBe(0);
        expect(store.get().idleMinutes).toBe(60);
        store.sandboxSuspend("sbx-builder");
        store.sandboxStopOpen("sbx-scratch");
        expect(store.get().pending.get("sbx-builder")).toBe("suspend");
        expect(store.get().stop?.sandboxId).toBe("sbx-scratch");
        expect(
            sent.filter((entry) => entry.route.startsWith("P")).map((entry) => entry.route),
        ).toEqual(["POST v0/sandboxes/sbx-builder/suspend"]);
    });

    it("moves its clock on while watched, and stops when nobody watches", async () => {
        vi.useFakeTimers();
        let clock = NOW;
        const wire = cluster({
            "GET v0/permissions": [MANAGER],
            "GET v0/sandboxes": [page([builder])],
            "GET v0/sandboxes/tiers": [tiers],
        });
        const store = happyAgentSandboxesStoreCreate({ request: wire.request, now: () => clock });
        opened.push(store);
        const unsubscribe = store.subscribe(() => undefined);
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        clock += 15_000;
        vi.advanceTimersByTime(15_000);
        expect(store.get().now).toBe(NOW + 15_000);
        unsubscribe();
        clock += 15_000;
        vi.advanceTimersByTime(15_000);
        expect(store.get().now).toBe(NOW + 15_000);
    });
});
