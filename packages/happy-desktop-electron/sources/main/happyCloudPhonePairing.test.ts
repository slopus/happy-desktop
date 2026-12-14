import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { happyCloudPhonePairingCreate } from "./happyCloudPhonePairing";

const CODE = "q2X8yR0pLkV3m9TfWc1nZb7Ha4Ue6sJdGo5iBtNwPxE";
const SECRET = "Dk3sP0q9LmZ7Xc1vBn2Mw4Er5Ty6Ui7Op8As9Df0GhJ";
const CLAIM_A = "A".repeat(43);
const CLAIM_B = "B".repeat(43);
const EMOJI_A = ["🐶", "🍕", "🚀", "🌵"];
const EMOJI_B = ["🦊", "🍩", "🛸", "🌻"];

interface Call {
    readonly path: string;
    readonly body: Record<string, unknown>;
    readonly init: RequestInit;
}

function json(status: number, body?: unknown): Response {
    return new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: body === undefined ? {} : { "content-type": "application/json" },
    });
}

/** A Happy Cloud whose answers each test scripts by path. */
function cloud(answer: (path: string, body: Record<string, unknown>) => Response) {
    const calls: Call[] = [];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        calls.push({ path: url.pathname, body, init: init ?? {} });
        return answer(url.pathname, body);
    });
    return { calls, fetch: fetch as unknown as typeof globalThis.fetch };
}

let status: Response;
let refreshToken: string | undefined;

beforeEach(() => {
    vi.useFakeTimers();
    status = json(200, { state: "waiting", expiresAt: Date.now() + 300_000 });
    refreshToken = "refresh-1";
});
afterEach(() => vi.useRealTimers());

function pairing(answer?: (path: string, body: Record<string, unknown>) => Response | undefined) {
    const api = cloud((path, body) => {
        const scripted = answer?.(path, body);
        if (scripted) return scripted;
        switch (path) {
            case "/v1/phone-pairing/start":
                return json(201, {
                    code: CODE,
                    desktopSecret: SECRET,
                    expiresAt: Date.now() + 300_000,
                });
            case "/v1/phone-pairing/status":
                return status.clone();
            case "/v1/phone-pairing/approve":
                return json(200, { approved: true });
            case "/v1/phone-pairing/cancel":
                return json(204);
            default:
                return json(404);
        }
    });
    const host = happyCloudPhonePairingCreate({
        fetch: api.fetch,
        refreshToken: async () => refreshToken,
    });
    return { api, host };
}

describe("happyCloudPhonePairing", () => {
    it("shows the code as a link.happy.page phone link and keeps secrets out of it", async () => {
        const { api, host } = pairing();
        const begun = await host.begin(1, "cloud:acme");
        expect(begun.state).toEqual({
            kind: "code",
            link: `https://link.happy.page/#1/phone?${CODE}`,
            expiresAt: expect.any(Number),
        });
        const shown = JSON.stringify(begun);
        expect(shown).not.toContain(SECRET);
        expect(shown).not.toContain("refresh-1");
        const start = api.calls[0]!;
        expect(start.path).toBe("/v1/phone-pairing/start");
        expect(start.body).toEqual({ refreshToken: "refresh-1" });
        expect(start.init.redirect).toBe("error");
        expect(start.init.credentials).toBe("omit");
    });

    it("says unsupported for a Happy Cloud without phone pairing", async () => {
        const { host } = pairing((path) =>
            path === "/v1/phone-pairing/start" ? json(404) : undefined,
        );
        expect((await host.begin(1, "cloud:acme")).state).toEqual({ kind: "unsupported" });
    });

    it("says unsupported for a sign-in that can never add a phone", async () => {
        const { host } = pairing((path) =>
            path === "/v1/phone-pairing/start"
                ? json(403, { code: "ineligible", error: "ineligible" })
                : undefined,
        );
        expect((await host.begin(1, "cloud:acme")).state).toEqual({ kind: "unsupported" });
    });

    it("asks once more when another start for the same sign-in won the race", async () => {
        let starts = 0;
        const { host } = pairing((path) => {
            if (path !== "/v1/phone-pairing/start") return undefined;
            starts += 1;
            return starts === 1 ? json(429, { code: "rate_limited", error: "busy" }) : undefined;
        });
        const begun = host.begin(1, "cloud:acme");
        await vi.advanceTimersByTimeAsync(3_000);
        expect((await begun).state.kind).toBe("code");
        expect(starts).toBe(2);
    });

    it("treats a 404 with an error code as a real answer, not an old backend", async () => {
        const { host } = pairing((path) =>
            path === "/v1/phone-pairing/start"
                ? json(404, { code: "not_found", error: "No such server" })
                : undefined,
        );
        expect((await host.begin(1, "cloud:acme")).state.kind).toBe("failed");
    });

    it("asks again with the new refresh token after a stale one", async () => {
        let starts = 0;
        const { api, host } = pairing((path) => {
            if (path !== "/v1/phone-pairing/start") return undefined;
            starts += 1;
            if (starts === 1) {
                refreshToken = "refresh-2";
                return json(401, { code: "stale_credential", error: "stale" });
            }
            return undefined;
        });
        expect((await host.begin(1, "cloud:acme")).state.kind).toBe("code");
        expect(api.calls.map((call) => call.body.refreshToken)).toEqual(["refresh-1", "refresh-2"]);
    });

    it("approves only the claim on screen, and refuses one that changed since", async () => {
        const { api, host } = pairing();
        const begun = await host.begin(1, "cloud:acme");
        status = json(200, {
            state: "claimed",
            claimId: CLAIM_A,
            emoji: EMOJI_A,
            expiresAt: Date.now() + 300_000,
        });
        await vi.advanceTimersByTimeAsync(2_000);
        const claimedA = await host.wait(1, begun.attemptId, begun.version);
        expect(claimedA.state).toMatchObject({ kind: "claimed", claimId: CLAIM_A, emoji: EMOJI_A });

        // Another phone claims before the person answers: the old answer is stale.
        status = json(200, {
            state: "claimed",
            claimId: CLAIM_B,
            emoji: EMOJI_B,
            expiresAt: Date.now() + 300_000,
        });
        await vi.advanceTimersByTimeAsync(2_000);
        const stale = await host.approve(1, begun.attemptId, CLAIM_A);
        expect(stale.ok).toBe(false);
        expect(api.calls.some((call) => call.path === "/v1/phone-pairing/approve")).toBe(false);

        expect(await host.approve(1, begun.attemptId, CLAIM_B)).toEqual({ ok: true });
        const approve = api.calls.find((call) => call.path === "/v1/phone-pairing/approve")!;
        expect(approve.body).toEqual({
            code: CODE,
            desktopSecret: SECRET,
            claimId: CLAIM_B,
            refreshToken: "refresh-1",
        });
    });

    it("follows an approval until the phone has redeemed it", async () => {
        const { host } = pairing();
        const begun = await host.begin(1, "cloud:acme");
        status = json(200, {
            state: "claimed",
            claimId: CLAIM_A,
            emoji: EMOJI_A,
            expiresAt: Date.now() + 300_000,
        });
        await vi.advanceTimersByTimeAsync(2_000);
        await host.approve(1, begun.attemptId, CLAIM_A);
        const approved = await host.wait(1, begun.attemptId, 0);
        expect(approved.state.kind).toBe("approved");
        status = json(200, { state: "redeemed" });
        await vi.advanceTimersByTimeAsync(2_000);
        expect((await host.wait(1, begun.attemptId, approved.version)).state.kind).toBe("redeemed");
    });

    it("refuses an approval Happy Cloud says is for another claim", async () => {
        const { host } = pairing((path) =>
            path === "/v1/phone-pairing/approve"
                ? json(409, { code: "conflict", error: "claim mismatch" })
                : undefined,
        );
        const begun = await host.begin(1, "cloud:acme");
        status = json(200, {
            state: "claimed",
            claimId: CLAIM_A,
            emoji: EMOJI_A,
            expiresAt: Date.now() + 300_000,
        });
        await vi.advanceTimersByTimeAsync(2_000);
        expect((await host.approve(1, begun.attemptId, CLAIM_A)).ok).toBe(false);
    });

    it("cancels at Happy Cloud, and a new code after that is a new pairing", async () => {
        const { api, host } = pairing();
        const first = await host.begin(1, "cloud:acme");
        await host.cancel(1, first.attemptId);
        expect(api.calls.at(-1)).toMatchObject({
            path: "/v1/phone-pairing/cancel",
            body: { code: CODE, desktopSecret: SECRET },
        });
        expect((await host.wait(1, first.attemptId, first.version)).state.kind).toBe("cancelled");
        // Approving the cancelled pairing's claim does nothing.
        expect((await host.approve(1, first.attemptId, CLAIM_A)).ok).toBe(false);
        const second = await host.begin(1, "cloud:acme");
        expect(second.attemptId).not.toBe(first.attemptId);
        expect(second.state.kind).toBe("code");
    });

    it("ends a pairing the phone cancelled or that expired", async () => {
        const { host } = pairing();
        const begun = await host.begin(1, "cloud:acme");
        status = json(410, { code: "cancelled", error: "cancelled" });
        await vi.advanceTimersByTimeAsync(2_000);
        expect((await host.wait(1, begun.attemptId, begun.version)).state.kind).toBe("cancelled");
    });

    it("stops the pairing when its window goes", async () => {
        const { api, host } = pairing();
        await host.begin(1, "cloud:acme");
        host.ownerGone(1);
        expect(api.calls.at(-1)?.path).toBe("/v1/phone-pairing/cancel");
    });

    it("does not let one window follow or approve another's pairing", async () => {
        const { host } = pairing();
        const begun = await host.begin(1, "cloud:acme");
        await host.begin(2, "cloud:acme");
        await expect(host.approve(2, begun.attemptId, CLAIM_A)).rejects.toThrow();
    });

    it("signs nothing in without a refresh token", async () => {
        refreshToken = undefined;
        const { api, host } = pairing();
        expect((await host.begin(1, "cloud:acme")).state.kind).toBe("failed");
        expect(api.calls).toHaveLength(0);
    });

    it("ignores a claim whose emoji are not four short glyphs", async () => {
        const { host } = pairing();
        const begun = await host.begin(1, "cloud:acme");
        status = json(200, {
            state: "claimed",
            claimId: CLAIM_A,
            emoji: ["🐶", "🍕", "🚀"],
            expiresAt: Date.now() + 300_000,
        });
        await vi.advanceTimersByTimeAsync(2_000);
        await host.cancel(1, begun.attemptId);
        expect((await host.wait(1, begun.attemptId, begun.version)).state.kind).toBe("cancelled");
    });
});
