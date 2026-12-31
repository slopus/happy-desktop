import { afterEach, expect, it, vi } from "vitest";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentTunnelsStoreCreate } from "./happyAgentTunnelsStore.js";

/* The tunnel a join command made is the one the server names, never whichever
 * connects first. A server that names none has the person say which it is. */

function tunnel(id: string, userId: string, status: "online" | "offline" = "online") {
    return {
        id,
        name: id,
        status,
        info: { hostname: `${id}.lan` },
        createdBy: { userId },
        access: { manage: true, use: true },
        routes: [],
    };
}

async function commandShown(
    options: { readonly older?: boolean; readonly self?: string | null } = {},
) {
    const server = {
        tunnels: [tunnel("old", "me", "offline")],
        join: { status: "waiting", tunnelId: null } as unknown,
        /** What an earlier command answers, in place of `join`. */
        joins: {} as Record<string, unknown>,
        refusal: undefined as Error | undefined,
        /** What a question about a command waits for before it is answered. */
        gate: undefined as Promise<void> | undefined,
        asked: 0,
        made: 0,
    };
    let hint = (): void => undefined;
    const request: HappyCloudRequest = async (method, path) => {
        if (method === "POST")
            return {
                ...(options.older ? {} : { id: `j${++server.made}` }),
                commands: { unix: "join" },
                expiresAt: Date.now() + 3_600_000,
            };
        if (path === "v0/tunnels") return { access: "manage", tunnels: server.tunnels };
        if (path.startsWith("v0/tunnels/join-tokens/")) {
            server.asked += 1;
            // Decided when it is asked, however late it arrives.
            const answer = server.joins[path.split("/").at(-1)!] ?? server.join;
            if (server.gate) await server.gate;
            if (server.refusal) throw server.refusal;
            return answer;
        }
        return { granted: [] };
    };
    const store = happyAgentTunnelsStoreCreate({
        request,
        selfUserId: async () => (options.self === undefined ? "me" : options.self),
        sync: {
            async *follow({ signal }: { signal: AbortSignal }) {
                while (!signal.aborted) {
                    await new Promise<void>((resolve) => (hint = resolve));
                    yield { kind: "reconcile" };
                }
            },
        } as never,
    });
    store.subscribe(() => undefined);
    await vi.waitFor(() => expect(store.get().loading).toBe(false));
    store.tunnelAddOpen();
    store.joinTokenCreate();
    await vi.waitFor(() => expect(store.get().tunnelAdd?.step).toBe("shown"));
    const match = () => {
        const add = store.get().tunnelAdd;
        return add?.step === "shown" ? add.match : undefined;
    };
    /** `tunnels.changed`, and the reads it starts. */
    const changed = async (): Promise<void> => {
        hint();
        await vi.advanceTimersByTimeAsync(20);
    };
    await vi.advanceTimersByTimeAsync(20);
    return { changed, match, server, store };
}

afterEach(() => vi.useRealTimers());

it.each([
    ["a teammate's", "someone"],
    ["the person's own second", "me"],
])("%s tunnel connecting first is not taken for the new one", async (_whose, userId) => {
    vi.useFakeTimers();
    const { changed, match, server } = await commandShown();
    server.tunnels = [...server.tunnels, tunnel("other", userId)];
    await changed();
    expect(match()).toEqual({ state: "waiting" });

    // It joins before it connects.
    server.join = { status: "joined", tunnelId: "mine" };
    server.tunnels = [...server.tunnels, tunnel("mine", "me", "offline")];
    await changed();
    expect(match()).toEqual({ state: "waiting" });
    server.tunnels = [...server.tunnels.slice(0, -1), tunnel("mine", "me")];
    await changed();
    expect(match()).toEqual({
        state: "online",
        tunnel: { tunnelId: "mine", name: "mine", hostname: "mine.lan" },
    });
});

it.each([false, true])(
    "an old tunnel reconnecting is not the new one (older: %s)",
    async (older) => {
        vi.useFakeTimers();
        const { changed, match, server } = await commandShown({ older });
        server.tunnels = [tunnel("old", "me")];
        await changed();
        expect(match()).toEqual({ state: "waiting" });
    },
);

it("on an older server nothing is taken without a press, and only the person's own is asked about", async () => {
    vi.useFakeTimers();
    const { changed, match, server, store } = await commandShown({ older: true });
    server.tunnels = [...server.tunnels, tunnel("theirs", "someone"), tunnel("mine", "me")];
    await changed();
    expect(match()).toMatchObject({ state: "asking", tunnels: [{ tunnelId: "mine" }] });
    server.tunnels = [...server.tunnels, tunnel("mine-2", "me")];
    await changed();
    expect(match()).toMatchObject({
        state: "asking",
        tunnels: [{ tunnelId: "mine" }, { tunnelId: "mine-2" }],
    });
    store.tunnelJoinedConfirm("theirs");
    expect(match()).toMatchObject({ state: "asking" });
    store.tunnelJoinedConfirm("mine-2");
    expect(match()).toMatchObject({ state: "online", tunnel: { tunnelId: "mine-2" } });
});

it("an older server and a reader it doesn't know leave it to the list", async () => {
    vi.useFakeTimers();
    const { changed, match, server } = await commandShown({ older: true, self: null });
    server.tunnels = [...server.tunnels, { ...tunnel("new", ""), createdBy: { userId: "" } }];
    await changed();
    expect(match()).toEqual({ state: "unknown" });
});

it("a tunnel the reader can't see is said, and an unknown command leaves it to the list", async () => {
    vi.useFakeTimers();
    const { changed, match, server } = await commandShown();
    server.join = { status: "joined", tunnelId: null };
    await changed();
    expect(match()).toEqual({ state: "hidden" });
    server.refusal = new HappyCloudRequestRefusal("Not found", "not_found", 404, {});
    await changed();
    expect(match()).toEqual({ state: "unknown" });
});

it("expiry is asked about by itself, and another command can be made then", async () => {
    vi.useFakeTimers();
    const { match, server, store } = await commandShown();
    const asked = server.asked;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.asked).toBe(asked);
    server.join = { status: "expired", tunnelId: null };
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(match()).toEqual({ state: "expired" });
    server.join = { status: "waiting", tunnelId: null };
    store.joinTokenCreate();
    await vi.advanceTimersByTimeAsync(20);
    expect(match()).toEqual({ state: "waiting" });
});

it("an answer about an earlier command says nothing of the one shown after reopening", async () => {
    vi.useFakeTimers();
    const { changed, match, server, store } = await commandShown();
    let answered = (): void => undefined;
    server.gate = new Promise((resolve) => (answered = resolve));
    server.join = { status: "joined", tunnelId: "first" };
    server.tunnels = [...server.tunnels, tunnel("first", "me")];
    const asked = server.asked;
    await changed();
    expect(server.asked).toBe(asked + 1);
    store.tunnelAddClose();
    server.gate = undefined;
    server.join = { status: "waiting", tunnelId: null };
    store.tunnelAddOpen();
    store.joinTokenCreate();
    await vi.advanceTimersByTimeAsync(20);
    answered();
    await vi.advanceTimersByTimeAsync(20);
    expect(match()).toEqual({ state: "waiting" });
});

it("of two commands made in a row, each shows its own tunnel", async () => {
    vi.useFakeTimers();
    const { changed, match, server, store } = await commandShown();
    store.tunnelAddClose();
    store.tunnelAddOpen();
    store.joinTokenCreate();
    await vi.advanceTimersByTimeAsync(20);
    // The first one is run after the second was made, and connects first.
    server.joins = { j1: { status: "joined", tunnelId: "first" } };
    server.tunnels = [...server.tunnels, tunnel("first", "me")];
    await changed();
    expect(match()).toEqual({ state: "waiting" });
    server.joins = { ...server.joins, j2: { status: "joined", tunnelId: "second" } };
    server.tunnels = [...server.tunnels, tunnel("second", "me")];
    await changed();
    expect(match()).toMatchObject({ state: "online", tunnel: { tunnelId: "second" } });
});
