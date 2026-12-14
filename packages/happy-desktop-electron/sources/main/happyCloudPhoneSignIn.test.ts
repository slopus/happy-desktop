import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { happyCloudPhoneSignInCreate } from "./happyCloudPhoneSignIn";

const EMOJI = ["🦊", "🌵", "🚲", "🍋"];

interface Call {
    readonly path: string;
    readonly body: Record<string, string>;
    readonly init: RequestInit;
}

function json(status: number, body?: unknown): Response {
    return new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: body === undefined ? {} : { "content-type": "application/json" },
    });
}

let register: () => Response;
let redeem: () => Response;

beforeEach(() => {
    vi.useFakeTimers();
    register = () => json(201, { expiresAt: Date.now() + 300_000, emoji: EMOJI });
    redeem = () => json(202);
});
afterEach(() => vi.useRealTimers());

function signIn() {
    const calls: Call[] = [];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, string>;
        calls.push({ path: url.pathname, body, init: init ?? {} });
        if (url.pathname === "/v1/desktop-signin/register") return register();
        if (url.pathname === "/v1/desktop-signin/redeem") return redeem();
        return json(404);
    });
    const serverSignedIn = vi.fn(async () => ({ ok: true as const, value: "cloud:acme" }));
    const host = happyCloudPhoneSignInCreate({
        fetch: fetch as unknown as typeof globalThis.fetch,
        cloud: { serverSignedIn },
        computerName: "Alex’s MacBook Pro",
    });
    return { calls, host, serverSignedIn };
}

const hash = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

describe("happyCloudPhoneSignIn", () => {
    it("registers only hashes, and draws a signin link with the four emoji to compare", async () => {
        const { calls, host } = signIn();
        const begun = await host.begin(1);
        if (!begun.ok) throw new Error(begun.message);
        expect(begun.value.emoji).toEqual(EMOJI);
        const match = /^https:\/\/link\.happy\.page\/#1\/signin\?([\w-]{43})\.([\w-]{43})$/u.exec(
            begun.value.link,
        );
        expect(match).not.toBeNull();
        const [, requestId, qrSecret] = match!;
        const registered = calls[0]!;
        expect(registered.path).toBe("/v1/desktop-signin/register");
        expect(registered.init.redirect).toBe("error");
        expect(registered.init.credentials).toBe("omit");
        expect(registered.body.requestId).toBe(requestId);
        expect(registered.body.qrSecretHash).toBe(hash(qrSecret!));
        // Neither secret travels to Happy Cloud at registration.
        expect(JSON.stringify(registered.body)).not.toContain(qrSecret);
        expect(Object.keys(registered.body).sort()).toEqual([
            "computerName",
            "desktopSecretHash",
            "qrSecretHash",
            "requestId",
        ]);
    });

    it("shows no code where Happy Cloud names no four emoji to compare", async () => {
        register = () => json(201, { expiresAt: Date.now() + 300_000 });
        const { host } = signIn();
        const begun = await host.begin(1);
        expect(begun).toMatchObject({ ok: false, code: "unsupported" });
        register = () => json(201, { expiresAt: Date.now() + 300_000, emoji: ["🦊", "🌵"] });
        expect(await host.begin(1)).toMatchObject({ ok: false, code: "unsupported" });
    });

    it("waits while the phone confirms, then holds the server's sign-in", async () => {
        const { calls, host, serverSignedIn } = signIn();
        const begun = await host.begin(1);
        if (!begun.ok) throw new Error(begun.message);
        const result = host.wait(1, begun.value.attemptId);
        await vi.advanceTimersByTimeAsync(3_000);
        const redeemCall = calls.find((call) => call.path === "/v1/desktop-signin/redeem")!;
        // The desktop secret only ever goes to redeem, and it matches its registered hash.
        expect(hash(redeemCall.body.desktopSecret!)).toBe(calls[0]!.body.desktopSecretHash);
        redeem = () =>
            json(200, {
                serverName: "acme",
                accountLabel: "Alex Rivera",
                token_type: "Bearer",
                access_token: "a",
                refresh_token: "r",
            });
        await vi.advanceTimersByTimeAsync(3_000);
        expect(await result).toEqual({
            kind: "signedIn",
            connectionId: "cloud:acme",
            serverName: "acme",
            accountLabel: "Alex Rivera",
        });
        expect(serverSignedIn).toHaveBeenCalledOnce();
    });

    it("stops asking once cancelled, and a new code is a new request", async () => {
        const { calls, host } = signIn();
        const first = await host.begin(1);
        if (!first.ok) throw new Error(first.message);
        const result = host.wait(1, first.value.attemptId);
        host.cancel(1, first.value.attemptId);
        expect(await result).toEqual({ kind: "cancelled" });
        await vi.advanceTimersByTimeAsync(30_000);
        expect(calls.filter((call) => call.path === "/v1/desktop-signin/redeem")).toHaveLength(0);
        const second = await host.begin(1);
        if (!second.ok) throw new Error(second.message);
        expect(second.value.link).not.toBe(first.value.link);
    });

    it("ends an expired code", async () => {
        const { host } = signIn();
        const begun = await host.begin(1);
        if (!begun.ok) throw new Error(begun.message);
        redeem = () => json(404);
        const result = host.wait(1, begun.value.attemptId);
        await vi.advanceTimersByTimeAsync(3_000);
        expect(await result).toEqual({ kind: "expired" });
    });

    it("does not let another window follow or stop a code", async () => {
        const { host } = signIn();
        const begun = await host.begin(1);
        if (!begun.ok) throw new Error(begun.message);
        await expect(host.wait(2, begun.value.attemptId)).rejects.toThrow();
        expect(() => host.cancel(2, begun.value.attemptId)).toThrow();
    });
});
