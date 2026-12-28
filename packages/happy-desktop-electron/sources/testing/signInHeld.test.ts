import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Every connection the window opened, whose failures the test reports as the real one does. */
const opened = vi.hoisted(
    () =>
        [] as {
            happyAgentId: string;
            client: import("happy-desktop-state").HappyAgentClient;
            deps: { changed(): void; unavailable?(error: unknown): void };
            failure: string | undefined;
            disposed: boolean;
        }[],
);

vi.mock("../renderer/happyAgentConnection", () => ({
    happyAgentConnectionOpen(
        input: Pick<(typeof opened)[number], "happyAgentId" | "client" | "deps">,
    ) {
        const record: (typeof opened)[number] = {
            happyAgentId: input.happyAgentId,
            client: input.client,
            deps: input.deps,
            failure: undefined,
            disposed: false,
        };
        opened.push(record);
        return {
            setup: { onboarding: { onboardingRead: () => undefined, get: () => ({}) } },
            configuration: { config: () => undefined, configSubscribe: () => () => undefined },
            sync: {
                follow: () => ({
                    [Symbol.asyncIterator]: () => ({ next: () => new Promise(() => undefined) }),
                }),
                health: () => undefined,
            },
            get: () => undefined,
            failure: () => record.failure,
            starting: () => false,
            dispose: () => {
                record.disposed = true;
            },
        };
    },
}));
import { serverSessionsStoreCreate } from "happy-desktop-state";
import { serverSessionsCreate } from "../main/serverSessions";
import {
    happyAgentDirectoryStoreCreate,
    type HappyAgentDirectoryDeps,
} from "../renderer/happyAgentDirectoryStore";
import type { DesktopRuntimeStore } from "../renderer/runtimeStore";
import type { HappyDesktopBridge } from "../shared/desktopContract";
import { happyCloudServerUrl } from "../shared/happyCloud";

/*
 * A Happy Cloud server whose access token ran out while its refresh keeps
 * failing refuses every request with a 401. The shell still holds the sign-in
 * and asks again, so the window waits with it: it offers a new sign-in, and
 * erases what it keeps of the server, only once the shell says it ended. The
 * shell's sign-ins and the window's directory, client and store are the real
 * ones; the network and the connection's own stores are stood in for.
 */

const TOKEN_URL = "https://login.example.com/token";
const BROKEN = "cloud-broken";
const FINE = "cloud-fine";
const idOf = (connectionId: string) => `connection:${connectionId}`;
const urlOf = (connectionId: string) => happyCloudServerUrl(connectionId.slice("cloud-".length));

let issued: number;
const tokenFor = (connectionId: string): string => {
    issued += 1;
    const claims = Buffer.from(JSON.stringify({ aud: urlOf(connectionId), n: issued }));
    return `e30.${claims.toString("base64url")}.s`;
};

/** Anything not given answers with a no-op, as a quiet host would. */
function quiet<T>(known: Record<PropertyKey, unknown> = {}): T {
    return new Proxy(known, {
        get: (target, key) =>
            key in target ? target[key] : () => (key === "then" ? undefined : () => undefined),
    }) as T;
}

beforeEach(() => {
    vi.useFakeTimers();
    opened.length = 0;
    issued = 0;
    // Listed since an earlier run, before the shell says anything of them.
    const stored = new Map<string, string>([
        [
            "happy.happy-agent.connections.v1",
            JSON.stringify([{ id: idOf(BROKEN), name: "@broken", remoteId: BROKEN }]),
        ],
    ]);
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
        removeItem: (key: string) => stored.delete(key),
    });
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("document", { visibilityState: "visible" });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

/** What a server answers a token it does not take. */
const REFUSALS = {
    "Happy's own 401": () =>
        Response.json({ error: "Sign in required", code: "unauthorized" }, { status: 401 }),
    "a bare 401": () => new Response("Unauthorized", { status: 401 }),
};

async function happyCreate(
    options: {
        readonly refused?: () => Response;
        /** `never`: it has not answered yet. `unsupported`: a shell with no such report. */
        readonly shellReports?: "never" | "unsupported";
    } = {},
) {
    let refresh: (() => Response) | undefined;
    /** The access tokens each server still takes. */
    const taken = new Set<string>();
    const issue = (connectionId: string) => {
        const accessToken = tokenFor(connectionId);
        taken.add(accessToken);
        setTimeout(() => taken.delete(accessToken), 900_000);
        return accessToken;
    };
    const servers = new Map([BROKEN, FINE].map((id) => [id, urlOf(id)]));
    const shell = serverSessionsCreate({
        roster: async () => new Map(),
        fetch: async (_input, init) => {
            const resource = new URLSearchParams(String(init?.body)).get("resource");
            if (resource === urlOf(BROKEN) && refresh) return refresh();
            const connectionId = resource === urlOf(BROKEN) ? BROKEN : FINE;
            return Response.json({
                access_token: issue(connectionId),
                refresh_token: `refresh-${String(issued)}`,
                token_type: "Bearer",
                expires_in: 900,
            });
        },
        browserOpen: async () => undefined,
        healthRead: async () => undefined,
        direct: {
            servers: () => servers,
            account: quiet({ connectionId: "account", serverUrl: "https://accounts.example.com/" }),
            refreshUrl: TOKEN_URL,
        },
    });
    for (const id of servers.keys())
        shell.directSignIn(id, {
            accessToken: issue(id),
            expiresAt: Date.now() + 900_000,
            refreshToken: `${id}-refresh`,
            refreshUrl: TOKEN_URL,
            clientId: "happy",
            resource: urlOf(id),
            serverUrl: urlOf(id),
        });
    // The transport: the server's answer, once more after a refresh, as `happyCloudForward` does.
    vi.stubGlobal("fetch", async (input: string | URL | Request) => {
        const url = String(input instanceof Request ? input.url : input);
        const connectionId = /\/connections\/(cloud-[a-z]+)\//u.exec(url)?.[1];
        if (!connectionId) return new Promise(() => undefined);
        const answer = (token: string | undefined): Response =>
            token !== undefined && taken.has(token)
                ? Response.json({
                      access: "active",
                      authenticated: true,
                      userId: "u",
                      methods: [],
                  })
                : (options.refused ?? REFUSALS["Happy's own 401"])();
        const held = shell.credential(connectionId);
        if (!held)
            return Response.json(
                { error: "Sign in to this server.", code: "remote_sign_in_required" },
                { status: 403 },
            );
        const first = answer(held.accessToken);
        if (first.status !== 401) return first;
        const fresh = await shell.refresh(connectionId, held.accessToken);
        if (!fresh || fresh.accessToken === held.accessToken) return first;
        const second = answer(fresh.accessToken);
        if (second.status === 401) shell.signInRequire(connectionId, fresh.accessToken);
        return second;
    });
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
    const erased: string[] = [];
    const store = happyAgentDirectoryStoreCreate(
        quiet<HappyDesktopBridge>({ happyCloud: undefined }),
        runtime,
        {
            cloud: true,
            ...(options.shellReports === "unsupported"
                ? {}
                : {
                      serverSessions: serverSessionsStoreCreate({
                          get: () =>
                              options.shellReports === "never"
                                  ? new Promise(() => undefined)
                                  : Promise.resolve(shell.get()),
                          subscribe: shell.subscribe,
                      }),
                  }),
            connectionDataErase: (id: string) => erased.push(id),
            cloudHostFor: () => quiet(),
            conversationOpen: () => undefined,
            groupOpen: () => undefined,
            groupForget: () => undefined,
            subtasksForget: () => undefined,
            modelPreferencePersistence: () => quiet({ read: () => undefined }),
        } as unknown as HappyAgentDirectoryDeps,
    );
    const unsubscribe = store.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    const entry = (connectionId: string) =>
        store.get().happyAgents.find((item) => item.id === idOf(connectionId))!;
    const connection = (connectionId: string) =>
        opened.filter((record) => record.happyAgentId === idOf(connectionId)).at(-1)!;
    return {
        shell,
        erased,
        entry,
        connection,
        refreshAnswer(answer: (() => Response) | undefined) {
            refresh = answer;
        },
        /** The connection's first read, failing as the real one reports it. */
        async read(connectionId: string) {
            const record = connection(connectionId);
            await record.client.getAuthentication().then(
                () => {
                    record.failure = undefined;
                },
                (error: Error) => {
                    if (record.disposed) return;
                    record.failure = error.message;
                    record.deps.unavailable?.(error);
                    record.deps.changed();
                },
            );
            await vi.advanceTimersByTimeAsync(0);
        },
        dispose() {
            unsubscribe();
            void shell.close();
        },
    };
}

const BAD_ANSWERS = [
    ["a 4xx", () => Response.json({ error: "invalid_client" }, { status: 401 })],
    [
        "HTML",
        () =>
            new Response("<html>Blocked</html>", {
                status: 403,
                headers: { "content-type": "text/html" },
            }),
    ],
] as const;

it.each(
    BAD_ANSWERS.flatMap(([name, answer]) =>
        Object.entries(REFUSALS).map(
            ([refusal, refused]) => [name, refusal, answer, refused] as const,
        ),
    ),
)(
    "waits with the shell while a refresh is answered %s and the server says %s",
    async (_name, _refusal, answer, refused) => {
        const happy = await happyCreate({ refused });
        const before = happy.connection(BROKEN);
        happy.refreshAnswer(answer);
        await vi.advanceTimersByTimeAsync(901_000);
        for (let attempt = 0; attempt < 3; attempt += 1) {
            await happy.read(BROKEN);
            expect(happy.shell.get()).toContainEqual({ connectionId: BROKEN, state: "signedIn" });
            expect(happy.entry(BROKEN).signIn).toBeUndefined();
            expect(happy.entry(BROKEN)).toMatchObject({
                status: "connecting",
                message: "Connecting to Happy.",
            });
        }
        expect(happy.erased).toEqual([]);
        expect(happy.connection(BROKEN)).toBe(before);
        expect(before.disposed).toBe(false);
        // The other server's sign-in was refreshed on time, and it answers.
        await happy.read(FINE);
        expect(happy.connection(FINE).failure).toBeUndefined();
        expect(happy.entry(FINE).signIn).toBeUndefined();

        // The refresh works again: the same connection simply answers.
        happy.refreshAnswer(undefined);
        await happy.read(BROKEN);
        expect(before.failure).toBeUndefined();
        expect(happy.entry(BROKEN).signIn).toBeUndefined();
        expect(happy.erased).toEqual([]);
        happy.dispose();
    },
);

it("offers a sign-in, and erases that server alone, once the shell ended it", async () => {
    const happy = await happyCreate();
    happy.refreshAnswer(() => new Response("<html>", { status: 502 }));
    await vi.advanceTimersByTimeAsync(901_000);
    await happy.read(BROKEN);
    expect(happy.entry(BROKEN).signIn).toBeUndefined();
    happy.refreshAnswer(() => Response.json({ error: "invalid_grant" }, { status: 400 }));
    await happy.read(BROKEN);
    expect(happy.entry(BROKEN)).toMatchObject({
        status: "error",
        message: "Your sign-in to this server ended. Sign in again.",
        signIn: { phase: "required", reason: "ended" },
    });
    expect(happy.erased).toEqual([idOf(BROKEN)]);
    expect(happy.entry(FINE).signIn).toBeUndefined();
    expect(happy.connection(FINE).disposed).toBe(false);
    happy.dispose();
});

it("does not take a refusal for the shell's word before the shell has given it", async () => {
    const happy = await happyCreate({ shellReports: "never" });
    happy.refreshAnswer(() => new Response("<html>", { status: 502 }));
    await vi.advanceTimersByTimeAsync(901_000);
    await happy.read(BROKEN);
    expect(happy.entry(BROKEN)).toMatchObject({ status: "connecting" });
    expect(happy.entry(BROKEN).signIn).toBeUndefined();
    expect(happy.erased).toEqual([]);
    happy.dispose();
});

it("goes by the refusal itself on a shell that reports no sign-ins", async () => {
    const happy = await happyCreate({
        shellReports: "unsupported",
        refused: REFUSALS["a bare 401"],
    });
    happy.refreshAnswer(() => new Response("<html>", { status: 502 }));
    await vi.advanceTimersByTimeAsync(901_000);
    await happy.read(BROKEN);
    expect(happy.entry(BROKEN).signIn).toMatchObject({ phase: "required" });
    happy.dispose();
});

it("still says why a server can't be reached when it isn't the sign-in", async () => {
    const happy = await happyCreate();
    const record = happy.connection(BROKEN);
    record.failure = "The model catalog is broken.";
    record.deps.unavailable?.(new Error(record.failure));
    record.deps.changed();
    await vi.advanceTimersByTimeAsync(0);
    expect(happy.entry(BROKEN)).toMatchObject({
        status: "error",
        message: "The model catalog is broken.",
    });
    happy.dispose();
});
