import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { happyAgentCloudProvidersApiCreate } from "./happyAgentCloudProviders.js";
import {
    happyAgentCloudProviderAddFlows,
    happyAgentCloudProviderAddOptions,
    happyAgentCloudProvidersStoreCreate,
} from "./happyAgentCloudProvidersStore.js";
import { happyAgentProviderAddLinkParse } from "./happyAgentProviderAddLink.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";

/* A member's own Grok subscription, over the routes Happy Cloud answers: only
 * where the server says `grokSignIn`, by device code, into their own account,
 * with the code shown to the session that asked for it alone. */

const GROK = { kind: "grok" } as const;
const KEY = { kind: "apiKey", vendor: "grok" } as const;
const PAGE = "https://accounts.example.com/activate";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

interface Attempt {
    id: string;
    status: string;
    mine: boolean;
    code: string;
    error?: { code: string; message: string };
}

/** Happy Cloud's provider routes, with one Grok attempt as it keeps one per member. */
function serverCreate(capabilities: object = { grokSignIn: true }) {
    const sent: { method: string; path: string; body: unknown }[] = [];
    const server = {
        sent,
        capabilities,
        /** The attempt as the server holds it; `mine` where this session began it. */
        attempt: undefined as Attempt | undefined,
        /** Answers this session's reads as it answers every other's. */
        hide: false,
        refuse: undefined as Error | undefined,
        credentials: [] as object[],
    };
    let attempts = 0;
    const operation = () => {
        const attempt = server.attempt;
        if (!attempt) return { providerCli: { operation: null } };
        const shown = attempt.mine && !server.hide;
        return {
            providerCli: {
                operation: {
                    id: attempt.id,
                    kind: "sign_in",
                    status: attempt.status,
                    authorization:
                        attempt.status === "waiting"
                            ? {
                                  method: "device",
                                  url: shown ? PAGE : null,
                                  userCode: shown ? attempt.code : null,
                                  expiresAt: 1_900_000_000_000,
                                  ...(shown ? {} : { codeHidden: true }),
                              }
                            : null,
                    error: attempt.error ?? null,
                    ...(attempt.status === "succeeded" ? { credentialId: "c-grok" } : {}),
                },
            },
        };
    };
    const request = async (method: string, path: string, body?: unknown): Promise<unknown> => {
        if (method !== "GET") sent.push({ method, path, body });
        if (path === "v0/cloud/providers")
            return {
                providers: [
                    {
                        id: "private",
                        name: "My account",
                        scope: "private",
                        vendors: [],
                        models: [],
                        enabled: true,
                        credentialCount: server.credentials.length,
                        credentials: server.credentials,
                    },
                    {
                        id: "grok",
                        name: "xAI",
                        scope: "team",
                        vendors: ["grok"],
                        models: [],
                        enabled: true,
                        credentialCount: 0,
                        credentials: [],
                    },
                ],
                capabilities: server.capabilities,
            };
        if (path === "v0/permissions") return { granted: ["providers.own", "providers.manage"] };
        // A server that lists the sign-in anyway is still asked what it can do.
        if (path === "v0/provider-clis") return { providerClis: [{ id: "grok", signIn: {} }] };
        if (path === "v0/provider-clis/grok/sign-in") {
            if (server.refuse) throw server.refuse;
            attempts++;
            server.attempt = {
                id: `op-${String(attempts)}`,
                status: "waiting",
                mine: true,
                code: `WXYZ-000${String(attempts)}`,
            };
            return operation();
        }
        if (path === "v0/provider-clis/grok/cancel") {
            if (server.attempt) server.attempt.status = "cancelled";
            return operation();
        }
        if (path === "v0/provider-clis/grok") return operation();
        return {};
    };
    /** An event of this server, which has the app read what it follows again. */
    let told: (() => void) | undefined;
    const sync = {
        async *follow({ signal }: { signal: AbortSignal }) {
            while (!signal.aborted) {
                yield { kind: "reconcile" };
                await new Promise<void>((resolve) => (told = resolve));
            }
        },
    } as unknown as HappyAgentSync;
    return Object.assign(server, { request, sync, event: () => told?.() });
}

type Server = ReturnType<typeof serverCreate>;

async function storeOpen(server: Server) {
    const store = happyAgentCloudProvidersStoreCreate({
        api: happyAgentCloudProvidersApiCreate(server.request),
        sync: server.sync,
    });
    store.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().loading).toBe(false);
    expect(store.get().teamAllowed).toBe(true);
    return store;
}

/** The app's poll of a waiting sign-in. */
const poll = () => vi.advanceTimersByTimeAsync(3_000);

async function codeAsked(server: Server) {
    const store = await storeOpen(server);
    store.addOpen({ flow: GROK, to: "private" });
    await vi.advanceTimersByTimeAsync(0);
    store.signInStart();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().add?.signIn?.userCode).toBe("WXYZ-0001");
    return store;
}

const signInsSent = (server: Server) =>
    server.sent.filter(({ path }) => path === "v0/provider-clis/grok/sign-in");
const cancelsSent = (server: Server) =>
    server.sent.filter(({ path }) => path === "v0/provider-clis/grok/cancel");

it("is offered only where the server says so, and never for the team", async () => {
    for (const capabilities of [{}, { grokSignIn: false }, { grokSignIn: "yes" }]) {
        const store = await storeOpen(serverCreate(capabilities));
        expect(store.get().signIns.has("grok")).toBe(false);
        store.addOpen({ to: "private" });
        expect(happyAgentCloudProviderAddFlows(store.get())).not.toContainEqual(GROK);
        // Asked for anyway, such as by a link: xAI's key.
        store.addOpen({ flow: GROK, to: "private" });
        expect(store.get().add?.flow).toEqual(KEY);
        store[Symbol.dispose]();
    }
    const store = await storeOpen(serverCreate());
    expect(store.get().signIns.has("grok")).toBe(true);
    store.addOpen({ to: "private" });
    expect(happyAgentCloudProviderAddFlows(store.get())).toContainEqual(GROK);
    store.addOpen({ to: "team" });
    expect(happyAgentCloudProviderAddFlows(store.get())).not.toContainEqual(GROK);
    expect(happyAgentCloudProviderAddOptions(store.get().connections, GROK, "team")).toEqual([]);
    store.addClose();
    store.addOpen({ flow: GROK, to: "team" });
    expect(store.get().add).toBeUndefined();
    store.addOpen({ flow: GROK, to: "private" });
    store.addScopeUpdate("team");
    expect(store.get().add?.to).toBe("private");
    store[Symbol.dispose]();
});

it("asks for a code only when told to, by device code into the reader's own account", async () => {
    const server = serverCreate();
    const store = await storeOpen(server);
    store.addOpen({ flow: GROK, to: "private" });
    await poll();
    expect(server.sent).toEqual([]);
    store.signInStart();
    await vi.advanceTimersByTimeAsync(0);
    expect(server.sent).toEqual([
        {
            method: "POST",
            path: "v0/provider-clis/grok/sign-in",
            body: {
                method: "device",
                target: { scope: "private" },
                mutationId: expect.any(String),
            },
        },
    ]);
    expect(store.get().add).toMatchObject({
        phase: "waiting",
        signIn: {
            method: "device",
            url: PAGE,
            userCode: "WXYZ-0001",
            expiresAt: 1_900_000_000_000,
        },
    });
    store[Symbol.dispose]();
});

it("keeps its code through an event and an answer that hides it, then finishes", async () => {
    const server = serverCreate();
    const store = await codeAsked(server);
    const shown = store.get().add?.signIn;
    server.hide = true;
    server.event();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().add).toMatchObject({ phase: "waiting", signIn: shown });
    await poll();
    await poll();
    expect(store.get().add).toMatchObject({ phase: "waiting", signIn: shown });
    expect(store.get().add?.elsewhere).toBeUndefined();
    server.attempt!.status = "succeeded";
    await poll();
    expect(store.get().add).toMatchObject({ phase: "done", done: "Grok connected" });
    store[Symbol.dispose]();
});

it("says a sign-in was started on another device, and starts here instead", async () => {
    const server = serverCreate();
    server.attempt = { id: "op-phone", status: "waiting", mine: false, code: "AAAA-BBBB" };
    const store = await storeOpen(server);
    store.addOpen({ flow: GROK, to: "private" });
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().add).toMatchObject({ phase: "idle", elsewhere: true });
    expect(store.get().add?.signIn).toBeUndefined();
    expect(JSON.stringify(store.get().add)).not.toContain("AAAA-BBBB");
    store.signInStart();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().add).toMatchObject({
        phase: "waiting",
        signIn: { userCode: "WXYZ-0001" },
    });
    expect(store.get().add?.elsewhere).toBeUndefined();
    store[Symbol.dispose]();
});

it("stops saying so once the other device's sign-in ends, without being asked", async () => {
    const server = serverCreate();
    server.attempt = { id: "op-phone", status: "waiting", mine: false, code: "AAAA-BBBB" };
    const store = await storeOpen(server);
    store.addOpen({ flow: GROK, to: "private" });
    await poll();
    expect(store.get().add?.elsewhere).toBe(true);
    server.attempt.status = "cancelled";
    await poll();
    expect(store.get().add?.elsewhere).toBeUndefined();
    expect(store.get().add?.phase).toBe("idle");
    store[Symbol.dispose]();
});

it("lets another device take the sign-in over, and doesn't end it on closing", async () => {
    const server = serverCreate();
    const store = await codeAsked(server);
    server.attempt = { id: "op-phone", status: "waiting", mine: false, code: "AAAA-BBBB" };
    await poll();
    // The code on screen no longer works: this one is another's.
    expect(store.get().add).toMatchObject({ phase: "idle", elsewhere: true });
    expect(store.get().add?.signIn).toBeUndefined();
    store.addClose();
    await vi.advanceTimersByTimeAsync(0);
    expect(cancelsSent(server)).toEqual([]);
    store[Symbol.dispose]();
});

it("ends its own sign-in on closing, but not one begun since on another device", async () => {
    const server = serverCreate();
    const store = await codeAsked(server);
    store.addClose();
    await vi.advanceTimersByTimeAsync(0);
    expect(cancelsSent(server)).toHaveLength(1);
    store.addOpen({ flow: GROK, to: "private" });
    await vi.advanceTimersByTimeAsync(0);
    store.signInStart();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().add?.signIn?.userCode).toBe("WXYZ-0002");
    server.attempt = { id: "op-phone", status: "waiting", mine: false, code: "AAAA-BBBB" };
    store.addClose();
    await vi.advanceTimersByTimeAsync(0);
    expect(cancelsSent(server)).toHaveLength(1);
    store[Symbol.dispose]();
});

it.each([
    ["expired", "The sign-in code expired. Start again."],
    ["denied", "The sign-in was declined on the vendor's page."],
    ["not_authorized", "You no longer have permission to add this provider."],
    ["turned_off", "Grok subscription isn't turned on for this server."],
    ["interrupted", "The server restarted during the sign-in. Start again."],
    ["session_ended", "Happy couldn't confirm the session this sign-in began from. Start again."],
    [
        "blocked",
        "xAI isn't letting people connect Grok to Happy right now. You can use an xAI API key instead.",
    ],
    ["unavailable", "Grok couldn't be reached. Try again."],
    ["sign_in_failed", "Grok didn't accept the sign-in. Try again."],
])("says why it failed in the server's own words: %s", async (code, message) => {
    const server = serverCreate();
    const store = await codeAsked(server);
    // Turned off mid-way: the open form stays to say why.
    if (code === "turned_off") {
        server.capabilities = { grokSignIn: false };
        server.event();
        await vi.advanceTimersByTimeAsync(0);
        expect(store.get().signIns.has("grok")).toBe(false);
        expect(store.get().add?.signIn?.userCode).toBe("WXYZ-0001");
    }
    Object.assign(server.attempt!, { status: "failed", error: { code, message } });
    await poll();
    expect(store.get().add).toMatchObject({ flow: GROK, phase: "idle", error: { message } });
    expect(store.get().add?.signIn).toBeUndefined();
    store.addFlowSelect(KEY);
    expect(store.get().add).toMatchObject({ flow: KEY, phase: "idle" });
    expect(store.get().add?.error).toBeUndefined();
    store[Symbol.dispose]();
});

it("signs a listed account in again under it, and moves it nowhere but the reader's own", async () => {
    const server = serverCreate();
    server.credentials = [
        {
            id: "c-grok",
            vendor: "grok-subscription",
            kind: "oauth",
            label: "Grok (ann@example.com)",
            enabled: true,
            state: "invalid",
            reason: "signin_missing",
        },
    ];
    const store = await storeOpen(server);
    store.credentialMove("private", "c-grok", "grok");
    store.credentialMove("private", "c-grok", "grok-subscription");
    expect(server.sent).toEqual([]);
    expect(store.get().connections[0]?.credentials).toHaveLength(1);
    store.detailOpen("private");
    store.credentialReauthStart("c-grok");
    await vi.advanceTimersByTimeAsync(0);
    // What the code is for comes first, so none was asked for yet.
    expect(store.get().add).toMatchObject({
        flow: GROK,
        phase: "idle",
        anchor: { connectionId: "private", credentialId: "c-grok" },
    });
    expect(signInsSent(server)).toEqual([]);
    store.signInStart();
    await vi.advanceTimersByTimeAsync(0);
    expect(signInsSent(server)).toHaveLength(1);
    expect(store.get().add?.signIn?.userCode).toBe("WXYZ-0001");
    store[Symbol.dispose]();
});

it("opens from a link, for the reader alone", () => {
    expect(happyAgentProviderAddLinkParse("providers/add/grok")).toEqual({ flow: GROK });
    expect(happyAgentProviderAddLinkParse("providers/add/grok?to=private")).toEqual({
        flow: GROK,
        to: "private",
    });
    expect(happyAgentProviderAddLinkParse("providers/add/grok?to=team")).toBeUndefined();
});
