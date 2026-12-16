import { randomUUID } from "node:crypto";
import type {
    HappyAgentPhonePairingHostState,
    HappyAgentPhonePairingHostUpdate,
} from "happy-desktop-state";
import { HAPPY_SHARE_LINK_ORIGIN } from "happy-desktop-state/host";
import { HAPPY_CLOUD_API_URL } from "../shared/happyCloud";

/**
 * Signing a phone in to a Happy Cloud server this computer is signed in to,
 * from setup's phone step. Happy Cloud makes the code and a desktop secret;
 * this process proves the sign-in with the server's current refresh token,
 * which Happy Cloud checks without rotating:
 *
 *     POST v1/phone-pairing/start   {refreshToken}          → 201 {code, desktopSecret, expiresAt}
 *     POST v1/phone-pairing/status  {code, desktopSecret}   → 200 {state: waiting | claimed | approved | redeemed}
 *     POST v1/phone-pairing/approve {code, desktopSecret, claimId, refreshToken} → 200
 *     POST v1/phone-pairing/cancel  {code, desktopSecret}   → 204
 *
 * Every call goes to the accounts API's fixed address, never one taken from
 * an answer or the code, and a redirect is refused. The refresh token and
 * the desktop secret stay in this process: the window gets the code's link
 * (`https://link.happy.page/#1/phone?<code>`), the four emoji the phone shows,
 * the claim they belong to, and how the pairing ends. A shell whose Happy
 * Cloud predates this (404 or 405 without a JSON `code`) says so, and the
 * window tells the person how to sign in on their phone themselves; so does
 * a sign-in Happy Cloud says can never add a phone (403 `ineligible`), one
 * that itself came from another device.
 *
 * Only this computer approves, and only the claim whose emoji the person saw:
 * the window names it, and an approval for any other is refused here before
 * Happy Cloud refuses it too. Approving is not the end: the pairing is
 * followed until the phone has taken its sign-in.
 */
export interface HappyCloudPhonePairing {
    begin(owner: number, connectionId: string): Promise<HappyAgentPhonePairingHostUpdate>;
    wait(
        owner: number,
        attemptId: string,
        version: number,
    ): Promise<HappyAgentPhonePairingHostUpdate>;
    approve(
        owner: number,
        attemptId: string,
        claimId: string,
    ): Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }>;
    cancel(owner: number, attemptId: string): Promise<void>;
    /** The window closed or loaded another page: its pairing is stopped and forgotten. */
    ownerGone(owner: number): void;
}

/** How often Happy Cloud is asked how the pairing stands. */
const POLL_MS = 2_000;
/** The first wait after a 429, doubled each time up to the slowest. */
const BACKOFF_MS = 3_000;
const POLL_SLOWEST_MS = 30_000;
const REQUEST_TIMEOUT_MS = 15_000;
/** The longest a code is followed, whatever expiry Happy Cloud names. */
const LIFETIME_LONGEST_MS = 10 * 60_000;
/** A refresh landing between reading the token and Happy Cloud checking it: asked again this often. */
const STALE_RETRIES = 2;

const START_URL = new URL("v1/phone-pairing/start", HAPPY_CLOUD_API_URL);
const STATUS_URL = new URL("v1/phone-pairing/status", HAPPY_CLOUD_API_URL);
const APPROVE_URL = new URL("v1/phone-pairing/approve", HAPPY_CLOUD_API_URL);
const CANCEL_URL = new URL("v1/phone-pairing/cancel", HAPPY_CLOUD_API_URL);

/** What Happy Cloud's codes, secrets and claim IDs are: 32 bytes as unpadded base64url. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/u;

const UNREACHABLE = "Happy Cloud isn't reachable right now. Try again.";
const SIGNED_OUT = "Your sign-in to this server ended. Sign in again, then try again.";
const REFUSED = "Happy Cloud couldn't make a code for your phone. Try again.";
const RATE_LIMITED = "Too many codes. Try again in a minute.";
const CLAIM_CHANGED = "Another phone scanned the code. Check the emoji again.";
const NOT_APPROVED = "Happy Cloud couldn't sign your phone in. Try again.";

interface Attempt {
    readonly id: string;
    readonly owner: number;
    readonly connectionId: string;
    readonly code: string;
    /** Held by this process alone; dropped the moment the pairing ends. */
    desktopSecret: string | undefined;
    readonly expiresAt: number;
    version: number;
    state: HappyAgentPhonePairingHostState;
    readonly waiters: Set<() => void>;
    readonly abort: AbortController;
    timer?: ReturnType<typeof setTimeout>;
}

export function happyCloudPhonePairingCreate(input: {
    readonly fetch: typeof globalThis.fetch;
    /** The server's current refresh token, once any refresh under way has settled. */
    readonly refreshToken: (connectionId: string) => Promise<string | undefined>;
    readonly now?: () => number;
}): HappyCloudPhonePairing {
    const now = input.now ?? Date.now;
    /** Each window's latest pairing, kept after it ends so its window can still ask how. */
    const attempts = new Map<number, Attempt>();
    /** Each window's latest begin: one answered after a later one asked is not wanted. */
    const latest = new Map<number, string>();

    const post = (url: URL, body: Record<string, string>, signal?: AbortSignal) =>
        input.fetch(url, {
            method: "POST",
            headers: { accept: "application/json", "content-type": "application/json" },
            body: JSON.stringify(body),
            cache: "no-store",
            credentials: "omit",
            redirect: "error",
            signal: signal
                ? AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)])
                : AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

    /**
     * A call that proves the sign-in: the current refresh token, asked for
     * again when a refresh slipped in before Happy Cloud checked it.
     */
    const proven = async (
        connectionId: string,
        call: (refreshToken: string) => Promise<Response>,
    ): Promise<Response | "signedOut"> => {
        for (let tries = 0; ; tries++) {
            const refreshToken = await input.refreshToken(connectionId);
            if (!refreshToken) return "signedOut";
            const response = await call(refreshToken);
            if (response.status !== 401 || tries >= STALE_RETRIES) return response;
            const json = await jsonRead(response.clone());
            if (json?.code !== "stale_credential") return response;
            void response.body?.cancel().catch(() => undefined);
        }
    };

    const updateOf = (attempt: Attempt): HappyAgentPhonePairingHostUpdate => ({
        attemptId: attempt.id,
        version: attempt.version,
        state: attempt.state,
    });

    const ended = (attempt: Attempt): boolean => attempt.desktopSecret === undefined;

    const publish = (attempt: Attempt, state: HappyAgentPhonePairingHostState): void => {
        if (ended(attempt) || sameState(attempt.state, state)) return;
        attempt.state = state;
        attempt.version += 1;
        if (state.kind !== "code" && state.kind !== "claimed" && state.kind !== "approved") {
            attempt.desktopSecret = undefined;
            clearTimeout(attempt.timer);
            attempt.abort.abort();
        }
        for (const waiter of attempt.waiters) waiter();
        attempt.waiters.clear();
    };

    const owned = (owner: number, attemptId: string): Attempt | undefined => {
        const attempt = attempts.get(owner);
        if (attempt?.id === attemptId) return attempt;
        for (const other of attempts.values())
            if (other.id === attemptId) throw new Error("This pairing belongs to another window.");
        return undefined;
    };

    /** Stops a pairing here, and at Happy Cloud while it can still be used. */
    const stop = (attempt: Attempt): void => {
        const secret = attempt.desktopSecret;
        publish(attempt, { kind: "cancelled" });
        if (secret === undefined) return;
        void post(CANCEL_URL, { code: attempt.code, desktopSecret: secret })
            .then((response) => response.body?.cancel())
            .catch(() => undefined);
    };

    const follow = (attempt: Attempt): void => {
        let delay = POLL_MS;
        const next = (wait: number): void => {
            if (ended(attempt)) return;
            attempt.timer = setTimeout(
                poll,
                Math.max(0, Math.min(wait, attempt.expiresAt - now())),
            );
        };
        const poll = (): void => {
            void (async () => {
                const secret = attempt.desktopSecret;
                if (secret === undefined) return;
                if (now() >= attempt.expiresAt) return publish(attempt, { kind: "expired" });
                let response: Response;
                try {
                    response = await post(
                        STATUS_URL,
                        { code: attempt.code, desktopSecret: secret },
                        attempt.abort.signal,
                    );
                } catch {
                    // Offline for a moment: asked again, slower, until it expires.
                    delay = Math.min(delay * 2, POLL_SLOWEST_MS);
                    return next(delay);
                }
                if (ended(attempt)) return;
                const json = await jsonRead(response);
                if (ended(attempt)) return;
                if (response.status === 200) {
                    delay = POLL_MS;
                    const state = statusRead(json, attempt);
                    if (state) publish(attempt, state);
                    return next(POLL_MS);
                }
                if (response.status === 410 || response.status === 404)
                    return publish(attempt, {
                        kind: json?.code === "cancelled" ? "cancelled" : "expired",
                    });
                if (response.status === 429) {
                    delay = Math.min(Math.max(delay * 2, BACKOFF_MS), POLL_SLOWEST_MS);
                    return next(delay);
                }
                if (response.status >= 500) {
                    delay = Math.min(delay * 2, POLL_SLOWEST_MS);
                    return next(delay);
                }
                publish(attempt, { kind: "failed", message: NOT_APPROVED });
            })().catch(() => publish(attempt, { kind: "failed", message: NOT_APPROVED }));
        };
        next(POLL_MS);
    };

    return {
        async begin(owner, connectionId) {
            const before = attempts.get(owner);
            if (before) stop(before);
            const id = randomUUID();
            latest.set(owner, id);
            const failed = (state: HappyAgentPhonePairingHostState) => ({
                attemptId: id,
                version: 1,
                state,
            });
            let response: Response | "signedOut";
            try {
                response = await proven(connectionId, (refreshToken) =>
                    post(START_URL, { refreshToken }),
                );
                // Two starts for one sign-in at once: the one that lost asks once more.
                if (response !== "signedOut" && response.status === 429) {
                    void response.body?.cancel().catch(() => undefined);
                    await new Promise((resolve) => setTimeout(resolve, BACKOFF_MS));
                    response = await proven(connectionId, (refreshToken) =>
                        post(START_URL, { refreshToken }),
                    );
                }
            } catch {
                return failed({ kind: "failed", message: UNREACHABLE });
            }
            if (response === "signedOut") return failed({ kind: "failed", message: SIGNED_OUT });
            const json = await jsonRead(response);
            if (response.status !== 201) {
                // A Happy Cloud from before phone pairing has no such route,
                // and a sign-in that itself came from another device can never
                // add a phone: both leave the person to sign in on the phone.
                if (
                    ((response.status === 404 || response.status === 405) && !json?.code) ||
                    (response.status === 403 && json?.code === "ineligible")
                )
                    return failed({ kind: "unsupported" });
                return failed({
                    kind: "failed",
                    message:
                        response.status === 429
                            ? RATE_LIMITED
                            : response.status === 401
                              ? SIGNED_OUT
                              : response.status >= 500
                                ? UNREACHABLE
                                : REFUSED,
                });
            }
            const code = json?.code;
            const desktopSecret = json?.desktopSecret;
            const expiresAt = json?.expiresAt;
            if (
                typeof code !== "string" ||
                !TOKEN.test(code) ||
                typeof desktopSecret !== "string" ||
                !TOKEN.test(desktopSecret) ||
                typeof expiresAt !== "number" ||
                !Number.isFinite(expiresAt)
            )
                return failed({ kind: "failed", message: REFUSED });
            // A window that asked again, or went, meanwhile: this one is not wanted.
            if (latest.get(owner) !== id) {
                void post(CANCEL_URL, { code, desktopSecret }).catch(() => undefined);
                return failed({ kind: "cancelled" });
            }
            const lifetime = Math.min(Math.max(expiresAt - now(), 0), LIFETIME_LONGEST_MS);
            const attempt: Attempt = {
                id,
                owner,
                connectionId,
                code,
                desktopSecret,
                expiresAt: now() + lifetime,
                version: 1,
                state: {
                    kind: "code",
                    link: `${HAPPY_SHARE_LINK_ORIGIN}/#1/phone?${code}`,
                    expiresAt: now() + lifetime,
                },
                waiters: new Set(),
                abort: new AbortController(),
            };
            attempts.set(owner, attempt);
            follow(attempt);
            return updateOf(attempt);
        },
        async wait(owner, attemptId, version) {
            const attempt = owned(owner, attemptId);
            if (!attempt) return { attemptId, version: version + 1, state: { kind: "cancelled" } };
            if (attempt.version > version) return updateOf(attempt);
            await new Promise<void>((resolve) => attempt.waiters.add(resolve));
            return updateOf(attempt);
        },
        async approve(owner, attemptId, claimId) {
            const attempt = owned(owner, attemptId);
            // Only the claim on screen: one that changed since is not approved.
            if (!attempt || attempt.state.kind !== "claimed" || attempt.state.claimId !== claimId)
                return { ok: false, message: CLAIM_CHANGED };
            const secret = attempt.desktopSecret;
            if (secret === undefined) return { ok: false, message: NOT_APPROVED };
            let response: Response | "signedOut";
            try {
                response = await proven(attempt.connectionId, (refreshToken) =>
                    post(
                        APPROVE_URL,
                        { code: attempt.code, desktopSecret: secret, claimId, refreshToken },
                        attempt.abort.signal,
                    ),
                );
            } catch {
                return { ok: false, message: UNREACHABLE };
            }
            if (response === "signedOut") return { ok: false, message: SIGNED_OUT };
            const json = await jsonRead(response);
            if (response.status === 200 && json?.approved === true) {
                publish(attempt, { kind: "approved" });
                return { ok: true };
            }
            if (response.status === 410) {
                publish(attempt, { kind: json?.code === "cancelled" ? "cancelled" : "expired" });
                return { ok: false, message: NOT_APPROVED };
            }
            if (response.status === 403 && json?.code === "ineligible") {
                publish(attempt, { kind: "unsupported" });
                return { ok: false, message: NOT_APPROVED };
            }
            return {
                ok: false,
                message:
                    response.status === 409
                        ? CLAIM_CHANGED
                        : response.status === 401
                          ? SIGNED_OUT
                          : response.status === 429
                            ? RATE_LIMITED
                            : response.status >= 500
                              ? UNREACHABLE
                              : NOT_APPROVED,
            };
        },
        async cancel(owner, attemptId) {
            const attempt = owned(owner, attemptId);
            if (attempt) stop(attempt);
        },
        ownerGone(owner) {
            const attempt = attempts.get(owner);
            if (attempt) stop(attempt);
            attempts.delete(owner);
            latest.delete(owner);
        },
    };
}

/** Happy Cloud's 200 from status, as this pairing stands, or nothing when it can't be read. */
function statusRead(
    json: Record<string, unknown> | undefined,
    attempt: Attempt,
): HappyAgentPhonePairingHostState | undefined {
    switch (json?.state) {
        case "waiting":
            return attempt.state.kind === "code" ? attempt.state : undefined;
        case "claimed": {
            const { claimId, emoji } = json;
            if (typeof claimId !== "string" || !TOKEN.test(claimId)) return undefined;
            if (
                !Array.isArray(emoji) ||
                emoji.length !== 4 ||
                !emoji.every((glyph) => typeof glyph === "string" && emojiValid(glyph))
            )
                return undefined;
            // Approved already: the claim it was for stands, whatever is read.
            if (attempt.state.kind === "approved") return undefined;
            return {
                kind: "claimed",
                claimId,
                emoji: emoji as string[],
                expiresAt: attempt.expiresAt,
            };
        }
        case "approved":
            return { kind: "approved" };
        case "redeemed":
            return { kind: "redeemed" };
        default:
            return undefined;
    }
}

/** One emoji as Happy Cloud sends it: a few code points, nothing unprintable. */
function emojiValid(glyph: string): boolean {
    return (
        glyph.length > 0 &&
        glyph.length <= 16 &&
        !/[\p{Cc}\p{Cf}\s]/u.test(glyph.replace(/[\u200D\uFE0F]/gu, ""))
    );
}

function sameState(
    a: HappyAgentPhonePairingHostState,
    b: HappyAgentPhonePairingHostState,
): boolean {
    if (a === b) return true;
    if (a.kind !== b.kind) return false;
    if (a.kind === "claimed" && b.kind === "claimed")
        return a.claimId === b.claimId && a.emoji.join("") === b.emoji.join("");
    if (a.kind === "failed" && b.kind === "failed") return a.message === b.message;
    return a.kind !== "code";
}

async function jsonRead(response: Response): Promise<Record<string, unknown> | undefined> {
    const json: unknown = await response.json().catch(() => undefined);
    return typeof json === "object" && json !== null && !Array.isArray(json)
        ? (json as Record<string, unknown>)
        : undefined;
}
