import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Every connection the store opened, with what it was handed and what it reports. */
const opened = vi.hoisted(
    () =>
        [] as {
            happyAgentId: string;
            client: import("happy-desktop-state").HappyAgentClient;
            deps: { changed(): void; unavailable?(error: unknown): void; sessionChanged?(): void };
            read: ReturnType<typeof vi.fn>;
            failure: string | undefined;
            session: unknown;
            disposed: boolean;
        }[],
);

// A connection the test drives: what failed, and the session, are set by hand.
vi.mock("./happyAgentConnection", () => ({
    happyAgentConnectionOpen(input: {
        happyAgentId: string;
        client: (typeof opened)[number]["client"];
        deps: (typeof opened)[number]["deps"];
    }) {
        const record: (typeof opened)[number] = {
            happyAgentId: input.happyAgentId,
            client: input.client,
            deps: input.deps,
            read: vi.fn(),
            failure: undefined,
            session: undefined,
            disposed: false,
        };
        opened.push(record);
        return {
            setup: {
                onboarding: {
                    onboardingRead: record.read,
                    onboardingShow: vi.fn(),
                    get: () => ({ state: { desktopHandoff: { sessionBinding: "a".repeat(43) } } }),
                },
            },
            configuration: { config: () => undefined, configSubscribe: () => () => undefined },
            sync: {
                follow: ({ signal }: { signal: AbortSignal }) => ({
                    async *[Symbol.asyncIterator]() {
                        await new Promise((resolve) => signal.addEventListener("abort", resolve));
                    },
                }),
                health: () => undefined,
            },
            get: () => record.session,
            failure: () => record.failure,
            starting: () => false,
            dispose: () => {
                record.disposed = true;
            },
        };
    },
}));
import { HappyAgentApiError } from "happy-desktop-state";
import type { HappyDesktopBridge } from "../shared/desktopContract";
import {
    happyAgentDirectoryStoreCreate,
    type HappyAgentDirectoryDeps,
} from "./happyAgentDirectoryStore";
import type { DesktopRuntimeStore } from "./runtimeStore";

/*
 * A Happy Cloud server that keeps its member on its waitlist, or bans them,
 * refuses every route but `GET /v0/server/access` with a JSON 403. Whichever
 * request meets it, and whenever, the window shows the server's own screen
 * rather than "Can't reach"; only a server that cannot be reached at all is
 * one it could not reach.
 */

const SERVER = "connection:cloud-happy3";

/** What `GET /v0/server/access` answers: an access, or a failure to reach it. */
let access: "active" | "waitlisted" | "banned" | "unreachable";
/** Every `/v0/server/access` asked. */
let accessAsked: number;

function refusal(code: "server_waitlisted" | "server_banned"): Response {
    return new Response(JSON.stringify({ code, error: "This server is on the wait list." }), {
        status: 403,
        headers: { "content-type": "application/json" },
    });
}

/** Anything not given answers with a no-op, as a quiet host would. */
function quiet<T>(known: Record<PropertyKey, unknown> = {}): T {
    return new Proxy(known, {
        get: (target, key) =>
            key in target ? target[key] : () => (key === "then" ? undefined : () => undefined),
    }) as T;
}

beforeEach(() => {
    opened.length = 0;
    access = "waitlisted";
    accessAsked = 0;
    const stored = new Map<string, string>([
        [
            "happy.happy-agent.connections.v1",
            JSON.stringify([{ id: SERVER, name: "@happy3", remoteId: "cloud-happy3" }]),
        ],
    ]);
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
        removeItem: (key: string) => stored.delete(key),
    });
    // The window the waitlist follows: its focus asks the server again.
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("document", { visibilityState: "visible" });
    vi.stubGlobal("fetch", (input: string | URL | Request) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.endsWith("/v0/server/access")) {
            accessAsked += 1;
            if (access === "unreachable") return Promise.reject(new TypeError("Failed to fetch"));
            return Promise.resolve(Response.json({ access }));
        }
        if (url.includes("/v0/bootstrap/desktop"))
            return Promise.resolve(
                refusal(access === "banned" ? "server_banned" : "server_waitlisted"),
            );
        // The daemon never lists its connections again.
        return new Promise(() => undefined);
    });
});

afterEach(() => vi.unstubAllGlobals());

function directory(extra: Partial<HappyAgentDirectoryDeps> = {}) {
    const runtime: DesktopRuntimeStore = {
        get: () => ({
            phase: "ready",
            activeTarget: {
                id: "local",
                kind: "local",
                label: "This Mac",
                detail: "",
                mode: "local",
                authentication: "happyAgent",
                happyAgentVersion: "0.4.87",
                happyAgentHttpUrl: "http://happy-agent",
            },
            activeTargetId: "local",
            connectionId: 1,
            mode: "local",
            targets: [],
            update: { status: "idle" },
        }),
        subscribe: () => () => undefined,
    };
    const store = happyAgentDirectoryStoreCreate(
        quiet<HappyDesktopBridge>({ happyCloud: undefined }),
        runtime,
        {
            ...extra,
            cloudHostFor: () => quiet(),
            conversationOpen: () => undefined,
            groupOpen: () => undefined,
            groupForget: () => undefined,
            subtasksForget: () => undefined,
            modelPreferencePersistence: () => quiet({ read: () => undefined }),
        } as unknown as HappyAgentDirectoryDeps,
    );
    const unsubscribe = store.subscribe(() => undefined);
    const server = () => store.get().happyAgents.find((entry) => entry.id === SERVER)!;
    const connections = () => opened.filter((record) => record.happyAgentId === SERVER);
    const connection = () => connections().at(-1)!;
    return { store, unsubscribe, server, connections, connection };
}

/** Lets the access read and what follows it settle. */
async function settled(): Promise<void> {
    for (let turn = 0; turn < 5; turn += 1) await new Promise((resolve) => setTimeout(resolve));
}

it("shows the waitlist when the desktop bootstrap is refused, and asks nothing more", async () => {
    const { server, connection, unsubscribe } = directory();
    // The connection's first read, over the client it was handed.
    await connection()
        .client.getDesktopBootstrap()
        .catch(() => undefined);
    expect(server().access).toEqual({ state: "waitlisted" });
    // The connection is put down rather than refused again and again.
    await settled();
    expect(connection().disposed).toBe(true);
    unsubscribe();
});

it("shows the ban when the desktop bootstrap is refused for one", async () => {
    access = "banned";
    const { server, connection, unsubscribe } = directory();
    await connection()
        .client.getDesktopBootstrap()
        .catch(() => undefined);
    expect(server().access).toEqual({ state: "banned" });
    unsubscribe();
});

it("asks the server before a failure it can't read says it is unreachable", async () => {
    const { server, connection, unsubscribe } = directory();
    // A stream that would not open says nothing of why.
    connection().failure = "The event stream closed.";
    connection().deps.changed();
    // While the server is asked, the window is still connecting, not failed.
    expect(server().status).toBe("connecting");
    await settled();
    expect(accessAsked).toBe(1);
    expect(server().access).toEqual({ state: "waitlisted" });
    expect(server().status).not.toBe("error");
    unsubscribe();
});

it("asks the server before a refused request it can't read says it is unreachable", async () => {
    access = "banned";
    const { server, connection, unsubscribe } = directory();
    connection().deps.unavailable?.(new Error("Request failed."));
    await settled();
    expect(server().access).toEqual({ state: "banned" });
    unsubscribe();
});

it("reads the refusal from an error that carries it, without asking", () => {
    const { server, connection, unsubscribe } = directory();
    connection().deps.unavailable?.(
        new Error("Happy couldn't read the model catalog.", {
            cause: new HappyAgentApiError(403, "On the wait list.", "server_waitlisted", null),
        }),
    );
    expect(server().access).toEqual({ state: "waitlisted" });
    expect(accessAsked).toBe(0);
    unsubscribe();
});

it("still says it can't reach a server it can't reach", async () => {
    access = "unreachable";
    const { server, connection, unsubscribe } = directory();
    connection().failure = "Failed to fetch";
    connection().deps.changed();
    await settled();
    expect(server().access).toBeUndefined();
    expect(server().status).toBe("error");
    expect(server().message).toBe("Failed to fetch");
    // Once asked, the same failure is shown at once.
    connection().deps.changed();
    expect(server().status).toBe("error");
    expect(accessAsked).toBe(1);
    unsubscribe();
});

it("still says it can't reach a server that lets its member in", async () => {
    access = "active";
    const { server, connection, unsubscribe } = directory();
    connection().failure = "Happy Agent answered 500.";
    connection().deps.changed();
    await settled();
    expect(server().access).toBeUndefined();
    expect(server().status).toBe("error");
    unsubscribe();
});

it("shows the waitlist when a server already open drops its member onto it", async () => {
    const { server, connection, unsubscribe } = directory();
    const listeners = new Set<() => void>();
    let state: { connection: string; daemon: string; attempt: number } = {
        attempt: 0,
        connection: "connected",
        daemon: "ready",
    };
    const list = {
        projects: { type: "ready", value: [] },
        bots: [],
        botsCreating: [],
        subtaskFailures: new Map(),
        botFailures: new Map(),
        tasks: [],
        taskFailures: new Map(),
    };
    connection().session = {
        workspace: {
            get: () => ({ list, projectAdd: { status: "idle" } }),
            subscribe: () => () => undefined,
        },
        taskRepositories: () => undefined,
        connection: {
            get: () => state,
            subscribe: (listener: () => void) => {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
        },
    };
    connection().deps.changed();
    expect(server().session).toBeDefined();

    // Its stream drops: the server is asked once, and it says why.
    state = { attempt: 1, connection: "disconnected", daemon: "unknown" };
    for (const listener of listeners) listener();
    for (const listener of listeners) listener();
    await settled();
    expect(accessAsked).toBe(1);
    expect(server().access).toEqual({ state: "waitlisted" });
    expect(server().session).toBeUndefined();
    expect(connection().disposed).toBe(true);
    unsubscribe();
});

it("connects afresh once the server lets its member in", async () => {
    const { store, server, connection, connections, unsubscribe } = directory();
    await connection()
        .client.getDesktopBootstrap()
        .catch(() => undefined);
    await settled();
    expect(connections()).toHaveLength(1);
    expect(connections()[0]?.disposed).toBe(true);
    expect(store.get().happyAgents.some((entry) => entry.id === SERVER)).toBe(true);

    access = "active";
    window.dispatchEvent(new Event("focus"));
    await settled();
    expect(server().access).toBeUndefined();
    expect(server().status).toBe("connecting");
    expect(connections()).toHaveLength(2);
    expect(connections()[1]?.disposed).toBe(false);
    unsubscribe();
});

it("checks signed-in broadcasts and forgets only the replaced sign-in, even at the same server", () => {
    const connectionDataErase = vi.fn();
    const listeners = new Set<() => void>();
    const { connection, unsubscribe } = directory({
        cloud: true,
        connectionDataErase,
        serverSessions: {
            get: () => ({
                loaded: true,
                sessions: new Map(
                    ["cloud-happy3", "cloud-elsewhere"].map((connectionId) => [
                        connectionId,
                        { connectionId, state: "signedIn" },
                    ]),
                ),
            }),
            subscribe(listener) {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
            [Symbol.dispose]() {},
        },
    });
    const first = connection();
    const other = opened.find((record) => record.happyAgentId === "connection:cloud-elsewhere")!;
    for (const listener of listeners) listener();
    expect(first.read).toHaveBeenCalledOnce();
    expect(other.read).toHaveBeenCalledOnce();
    expect(connectionDataErase).not.toHaveBeenCalled();
    first.deps.sessionChanged?.();
    const replacement = connection();
    expect(replacement).not.toBe(first);
    expect(first.disposed).toBe(true);
    expect(other.disposed).toBe(false);
    first.deps.sessionChanged?.();
    expect(replacement.disposed).toBe(false);
    expect(connectionDataErase).toHaveBeenCalledExactlyOnceWith(SERVER);
    unsubscribe();
    expect(listeners.size).toBe(0);
});

it("hands each connection a client that reads vault files where its server keeps them", () => {
    const pathOf = (client: (typeof opened)[number]["client"]) =>
        client
            .vaultFolderZipUrl("studio0000000000000000000")
            .replace(/^.*\/v0\/(?=vaults|surfaces)/u, "");
    const files = (id: string) => pathOf(opened.find((entry) => entry.happyAgentId === id)!.client);
    const desktop = directory();
    expect(files(SERVER)).toBe("vaults/studio0000000000000000000/zip");
    // The Happy Agent on this computer keeps its own.
    expect(files("local")).toBe("surfaces/vault/studio0000000000000000000/zip");
    desktop.unsubscribe();

    // In a browser tab, the one host is the Happy Cloud server itself.
    opened.length = 0;
    const browser = directory({ localHappyCloud: true });
    expect(files("local")).toBe("vaults/studio0000000000000000000/zip");
    browser.unsubscribe();
});
