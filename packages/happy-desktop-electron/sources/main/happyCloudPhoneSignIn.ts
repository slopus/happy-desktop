import { createHash, randomBytes, randomUUID } from "node:crypto";
import { HAPPY_SHARE_LINK_ORIGIN } from "happy-desktop-state";
import { HAPPY_CLOUD_API_URL } from "../shared/happyCloud";
import type {
    DesktopHappyCloudPhoneSignIn,
    DesktopHappyCloudPhoneSignInResult,
} from "../shared/desktopContract";
import type { HappyCloud } from "./happyCloud";

/**
 * Signing this computer in to Happy Cloud from a phone that is already signed
 * in: Resume mobile onboarding, after the phone set the server up. Main makes two secrets, each 32 random bytes as unpadded base64url:
 *
 * - the QR secret, which the code carries to the phone;
 * - the desktop secret, which is held in this process's memory only and is
 *   never in the code, the window, a file or a log.
 *
 * Happy Cloud is told only their hashes (lowercase hex SHA-256 of the secret's
 * text) and a request ID made from both hashes, so a code seen once cannot be
 * registered again against another desktop secret:
 *
 *     requestId = base64url(SHA-256(qrSecretHash + ":" + desktopSecretHash))
 *     code      = https://link.happy.page/#1/signin?<requestId>.<qrSecret>
 *
 *     POST v1/desktop-signin/register {requestId, qrSecretHash, desktopSecretHash, computerName}
 *          → 201 {expiresAt, emoji: [4 strings]}
 *     POST v1/desktop-signin/redeem   {requestId, desktopSecret}
 *          → 202 while the phone has not approved
 *          → 200 the server's own tokens, its name, and who approved
 *          → 404 once the code has expired
 *
 * Both go to the account API's fixed address and nowhere else: no address is
 * ever taken from an answer, and a redirect is refused. Main asks every few
 * seconds until the phone approves, then holds the server's tokens like any
 * other sign-in. The window gets the code, its expiry, the four emoji the
 * phone shows and how it ended. The phone compares the emoji and confirms;
 * nothing is approved here. A Happy Cloud that names no four emoji is from
 * before the phone confirmed: its code is not shown, and the window is told
 * to sign in on this computer instead.
 */
export interface HappyCloudPhoneSignIn {
    /** Makes a code for `owner`, the window asking; the code it had before is stopped. */
    begin(owner: number): Promise<DesktopHappyCloudPhoneSignIn>;
    /** How the code ended. Only the window that made it may ask. */
    wait(owner: number, attemptId: string): Promise<DesktopHappyCloudPhoneSignInResult>;
    /** Stops a code. Only the window that made it may. */
    cancel(owner: number, attemptId: string): void;
    /** The window closed or loaded another page: its code is stopped and forgotten. */
    ownerGone(owner: number): void;
}

/** How often Happy Cloud is asked whether the phone approved. */
const POLL_MS = 3_000;
/** The longest wait between two asks, however often Happy Cloud says to slow down. */
const POLL_SLOWEST_MS = 30_000;
/** How long one request may take. */
const REQUEST_TIMEOUT_MS = 15_000;
/** The longest a code is asked about, whatever expiry Happy Cloud names. */
const LIFETIME_LONGEST_MS = 30 * 60_000;

const REGISTER_URL = new URL("v1/desktop-signin/register", HAPPY_CLOUD_API_URL);
const REDEEM_URL = new URL("v1/desktop-signin/redeem", HAPPY_CLOUD_API_URL);

const UNREACHABLE = "Happy Cloud isn't reachable right now.";
const REFUSED = "Happy Cloud couldn't make a sign-in code. Try again.";
const UNREADABLE = "The server's sign-in couldn't be read.";
const NOT_SIGNED_IN = "Happy Cloud couldn't sign this computer in. Try again.";
const NO_EMOJI =
    "Happy Cloud can't sign this computer in from a phone yet. Choose Cloud and sign in here.";

interface Attempt {
    readonly id: string;
    readonly owner: number;
    readonly result: Promise<DesktopHappyCloudPhoneSignInResult>;
    ended(): boolean;
    end(result: DesktopHappyCloudPhoneSignInResult): void;
}

export function happyCloudPhoneSignInCreate(input: {
    readonly fetch: typeof globalThis.fetch;
    readonly cloud: Pick<HappyCloud, "serverSignedIn">;
    /** This computer's name, as the phone shows it before approving. */
    readonly computerName: string;
}): HappyCloudPhoneSignIn {
    /** Each window's latest code, kept after it ends so its window can still ask how. */
    const attempts = new Map<number, Attempt>();

    const post = (url: URL, body: Record<string, string>, signal: AbortSignal): Promise<Response> =>
        input.fetch(url, {
            method: "POST",
            headers: { accept: "application/json", "content-type": "application/json" },
            body: JSON.stringify(body),
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
        });

    const owned = (owner: number, attemptId: string): Attempt | undefined => {
        const attempt = attempts.get(owner);
        if (attempt?.id === attemptId) return attempt;
        for (const other of attempts.values())
            if (other.id === attemptId) throw new Error("This sign-in belongs to another window.");
        return undefined;
    };

    return {
        async begin(owner) {
            attempts.get(owner)?.end({ kind: "cancelled" });

            const qrSecret = secretMake();
            // Held by this closure alone; dropped the moment the code ends.
            let desktopSecret: string | undefined = secretMake();
            const qrSecretHash = hashOf(qrSecret);
            const desktopSecretHash = hashOf(desktopSecret);
            const requestId = createHash("sha256")
                .update(`${qrSecretHash}:${desktopSecretHash}`, "utf8")
                .digest("base64url");

            const abort = new AbortController();
            let timer: ReturnType<typeof setTimeout> | undefined;
            let ended = false;
            let resolve!: (result: DesktopHappyCloudPhoneSignInResult) => void;
            const attempt: Attempt = {
                id: randomUUID(),
                owner,
                result: new Promise((settle) => {
                    resolve = settle;
                }),
                ended: () => ended,
                end(result) {
                    if (ended) return;
                    ended = true;
                    desktopSecret = undefined;
                    clearTimeout(timer);
                    abort.abort();
                    resolve(result);
                },
            };
            attempts.set(owner, attempt);

            let response: Response;
            try {
                response = await post(
                    REGISTER_URL,
                    {
                        requestId,
                        qrSecretHash,
                        desktopSecretHash,
                        computerName: computerNameRead(input.computerName),
                    },
                    abort.signal,
                );
            } catch {
                const cancelled = ended;
                attempt.end({ kind: "cancelled" });
                return cancelled
                    ? { ok: false, message: "Signing in was cancelled.", code: "cancelled" }
                    : { ok: false, message: UNREACHABLE, code: "remote_unavailable" };
            }
            const json = await jsonRead(response);
            const now = Date.now();
            // How long the code lasts is measured on Happy Cloud's clock, the
            // one its expiry was written by, where the answer says what that
            // clock read: this computer's own may be minutes off.
            const lifetime =
                response.status === 201 &&
                typeof json?.expiresAt === "number" &&
                Number.isFinite(json.expiresAt)
                    ? json.expiresAt - (dateRead(response.headers.get("date")) ?? now)
                    : 0;
            const expiresAt =
                lifetime > 0 ? now + Math.min(lifetime, LIFETIME_LONGEST_MS) : undefined;
            if (ended)
                return { ok: false, message: "Signing in was cancelled.", code: "cancelled" };
            const emoji = response.status === 201 ? emojiRead(json?.emoji) : undefined;
            if (expiresAt !== undefined && emoji === undefined) {
                attempt.end({ kind: "cancelled" });
                return { ok: false, message: NO_EMOJI, code: "unsupported" };
            }
            if (expiresAt === undefined || emoji === undefined) {
                attempt.end({ kind: "cancelled" });
                return response.status === 429
                    ? {
                          ok: false,
                          message: "Too many sign-in codes. Try again in a minute.",
                          code: "rate_limited",
                      }
                    : response.status >= 500
                      ? { ok: false, message: UNREACHABLE, code: "remote_unavailable" }
                      : { ok: false, message: REFUSED, code: "failed" };
            }

            /** Asks again after `delay`, or at the code's expiry when that comes first. */
            const pollAfter = (delay: number): void => {
                timer = setTimeout(poll, Math.max(0, Math.min(delay, expiresAt - Date.now())));
            };
            /** The wait after an answer that was not a plain "not yet": doubled each time. */
            let slowed = POLL_MS;
            const pollSlower = (atLeast = 0): void => {
                slowed = Math.min(Math.max(slowed * 2, atLeast), POLL_SLOWEST_MS);
                pollAfter(slowed);
            };
            const poll = (): void => {
                void (async () => {
                    if (ended || desktopSecret === undefined) return;
                    if (Date.now() >= expiresAt) return attempt.end({ kind: "expired" });
                    let answer: Response;
                    try {
                        answer = await post(REDEEM_URL, { requestId, desktopSecret }, abort.signal);
                    } catch {
                        // Offline for a moment, or the request took too long: asked again.
                        if (!ended) pollSlower();
                        return;
                    }
                    if (ended) return;
                    switch (answer.status) {
                        case 202:
                            // Pending, whether or not a phone scanned yet:
                            // Happy Cloud does not say which.
                            slowed = POLL_MS;
                            void answer.body?.cancel().catch(() => undefined);
                            return pollAfter(POLL_MS);
                        case 200:
                            return attempt.end(await redeemed(answer, () => !ended));
                        case 404:
                        case 410:
                            return attempt.end({ kind: "expired" });
                        case 429:
                            void answer.body?.cancel().catch(() => undefined);
                            return pollSlower(retryAfterRead(answer.headers.get("retry-after")));
                        default:
                            void answer.body?.cancel().catch(() => undefined);
                            if (answer.status >= 500) return pollSlower();
                            return attempt.end({ kind: "failed", message: NOT_SIGNED_IN });
                    }
                })().catch(() => {
                    // Whatever went wrong, the window waiting on this code is told.
                    attempt.end({ kind: "failed", message: NOT_SIGNED_IN });
                });
            };
            pollAfter(POLL_MS);

            return {
                ok: true,
                value: {
                    attemptId: attempt.id,
                    link: `${HAPPY_SHARE_LINK_ORIGIN}/#1/signin?${requestId}.${qrSecret}`,
                    expiresAt,
                    emoji,
                },
            };
        },
        async wait(owner, attemptId) {
            return (await owned(owner, attemptId)?.result) ?? { kind: "cancelled" };
        },
        cancel(owner, attemptId) {
            owned(owner, attemptId)?.end({ kind: "cancelled" });
        },
        ownerGone(owner) {
            attempts.get(owner)?.end({ kind: "cancelled" });
            attempts.delete(owner);
        },
    };

    /**
     * The phone approved: the server's tokens are handed to the sign-ins,
     * which check them, and the window is told which server and who.
     */
    async function redeemed(
        answer: Response,
        wanted: () => boolean,
    ): Promise<DesktopHappyCloudPhoneSignInResult> {
        const json = await jsonRead(answer);
        if (!json) return { kind: "failed", message: UNREADABLE };
        const serverName = typeof json.serverName === "string" ? json.serverName : "";
        const accountLabel = labelRead(json.accountLabel, 320);
        const bearer =
            typeof json.token_type === "string" && json.token_type.toLowerCase() === "bearer";
        // An answer missing who approved or what its tokens are is not held:
        // asked whether it is wanted, the sign-ins revoke it instead.
        const usable = accountLabel !== undefined && bearer;
        const held = await input.cloud.serverSignedIn(serverName, json, () => usable && wanted());
        if (!wanted()) return { kind: "cancelled" };
        if (!held.ok || accountLabel === undefined)
            return { kind: "failed", message: held.ok || !usable ? UNREADABLE : held.message };
        return { kind: "signedIn", connectionId: held.value, serverName, accountLabel };
    }
}

/** The four emoji Happy Cloud names for the code, each a few printable code points, or nothing. */
function emojiRead(value: unknown): readonly string[] | undefined {
    if (!Array.isArray(value) || value.length !== 4) return undefined;
    const emoji: string[] = [];
    for (const glyph of value) {
        if (
            typeof glyph !== "string" ||
            glyph.length === 0 ||
            glyph.length > 16 ||
            /[\p{Cc}\p{Cf}\s]/u.test(glyph.replace(/[\u200D\uFE0F]/gu, ""))
        )
            return undefined;
        emoji.push(glyph);
    }
    return emoji;
}

/** A secret: 32 random bytes as unpadded base64url, 43 characters. */
function secretMake(): string {
    return randomBytes(32).toString("base64url");
}

/** Lowercase hex SHA-256 of a secret's text. */
function hashOf(secret: string): string {
    return createHash("sha256").update(secret, "utf8").digest("hex");
}

async function jsonRead(response: Response): Promise<Record<string, unknown> | undefined> {
    const json: unknown = await response.json().catch(() => undefined);
    return typeof json === "object" && json !== null && !Array.isArray(json)
        ? (json as Record<string, unknown>)
        : undefined;
}

/** Control characters, and the marks that reorder text around them. */
const UNPRINTABLE = /[\p{Cc}\p{Cf}\u2028\u2029]/gu;

/**
 * A name as it may be shown: without control or direction-changing
 * characters, trimmed, and at most `length` characters; nothing when that
 * leaves it empty.
 */
function labelRead(value: unknown, length: number): string | undefined {
    if (typeof value !== "string") return undefined;
    const label = Array.from(value.replace(UNPRINTABLE, "").trim())
        .slice(0, length)
        .join("")
        .trim();
    return label === "" ? undefined : label;
}

/** This computer's name as Happy Cloud takes it: 1 to 100 characters, none of them unprintable. */
function computerNameRead(name: string): string {
    return labelRead(name, 100) ?? "This computer";
}

/** What Happy Cloud's clock read when it answered (`Date`), in epoch ms, or nothing. */
function dateRead(header: string | null): number | undefined {
    const read = header === null ? Number.NaN : Date.parse(header);
    return Number.isNaN(read) ? undefined : read;
}

/** Milliseconds Happy Cloud asked to wait (`Retry-After`, in seconds), or none. */
function retryAfterRead(header: string | null): number {
    return header !== null && /^\d+$/u.test(header.trim()) ? Number(header) * 1000 : 0;
}
