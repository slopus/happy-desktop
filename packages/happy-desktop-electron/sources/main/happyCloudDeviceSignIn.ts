import { chacha20poly1305 } from "@noble/ciphers/chacha.js";
import {
    createHash,
    createHmac,
    createPublicKey,
    diffieHellman,
    generateKeyPairSync,
    randomUUID,
    sign,
    verify,
    type KeyObject,
} from "node:crypto";
import { hostname } from "node:os";
import { execFileHiddenAsync } from "./childProcess";
import { happyCloudDevicePlatform } from "./happyCloudDevice";
import type {
    HappyCloudDeviceSignInHostState,
    HappyCloudDeviceSignInHostUpdate,
} from "happy-desktop-state";
import {
    HAPPY_SHARE_LINK_ORIGIN,
    happyCloudDeviceSignInEmoji,
    happyCloudDeviceSignInMagicPages,
} from "happy-desktop-state/host";
import type { DesktopServerSignInResult } from "../shared/desktopContract";
import {
    HAPPY_CLOUD_API_URL,
    HAPPY_CLOUD_IDENTITY_URL,
    happyCloudServerNameValid,
    happyCloudServerUrl,
} from "../shared/happyCloud";

/**
 * Signing this computer in to a Happy Cloud server from a phone that is
 * already signed in to one. This process is the requester:
 *
 *     POST relay v2/auth/sign-in-request/start  {publicKey, document, signature, magic?} → 201 {id, watchToken, expiresAt}
 *     POST relay v2/auth/sign-in-request/events {id, watchToken}                 → text/event-stream of `state`, `woken` once a phone sees the H
 *     POST relay v2/auth/sign-in-request/cancel {id, watchToken}                 → 204
 *     POST api   token  grant_type=urn:happy:grant-type:device-grant …           → 200 the server's tokens
 *
 * While nobody has scanned it, the code is replaced a minute before it ends:
 * a new request with new keys goes on screen, and the old one stays
 * claimable for its last minute. A magic request's code is also the colorful
 * H; once a phone has seen its first face, its code stays put.
 *
 * The request's Ed25519 and X25519 keys are made for it alone, live only in
 * this process's memory, and are dropped the moment it ends. The phone's
 * answer is the cluster's grant, sealed to the request's X25519 key with
 * HPKE; it is opened and checked here against the account API's own keys,
 * and only then is the person asked. On their yes the grant, with a proof
 * signed by the request's key, is traded at the account API for the server's
 * sign-in, which is held exactly like one Happy Cloud issued any other way.
 *
 * Every call goes to the relay's or the account API's fixed address, never
 * one taken from an answer or the code, and a redirect is refused. The
 * window gets the code's link, the four emoji, the account and server the
 * grant names, and how it ends; never a key, the watch token, the grant or a
 * token.
 */
export interface HappyCloudDeviceSignIn {
    /** `magic`: the code is also the colorful H, which a phone finds by its short code. */
    begin(owner: number, magic: boolean): Promise<HappyCloudDeviceSignInHostUpdate>;
    wait(
        owner: number,
        attemptId: string,
        version: number,
    ): Promise<HappyCloudDeviceSignInHostUpdate>;
    confirm(owner: number, attemptId: string): Promise<void>;
    cancel(owner: number, attemptId: string): Promise<void>;
    /** The window closed or loaded another page: its request is cancelled and forgotten. */
    ownerGone(owner: number): void;
}

const RELAY_URL = new URL("v2/auth/sign-in-request/", HAPPY_CLOUD_IDENTITY_URL);
const START_URL = new URL("start", RELAY_URL);
const EVENTS_URL = new URL("events", RELAY_URL);
const CANCEL_URL = new URL("cancel", RELAY_URL);
const TOKEN_URL = new URL("token", HAPPY_CLOUD_API_URL);
const JWKS_URL = new URL(".well-known/jwks.json", HAPPY_CLOUD_API_URL);

const REQUEST_TIMEOUT_MS = 15_000;
/** With no event for this long, the stream is opened again. The relay pings every 5 s. */
const SILENCE_MS = 12_000;
const RECONNECT_FIRST_MS = 1_000;
const RECONNECT_SLOWEST_MS = 15_000;
/** The longest a request is followed, whatever expiry the relay names. */
const LIFETIME_LONGEST_MS = 10 * 60_000;
/**
 * A new code goes on screen this long before the shown one ends (four
 * minutes into the relay's five), so a phone that scanned the old one can
 * still finish with it.
 */
const RENEW_BEFORE_END_MS = 60_000;
/** A new code that could not be made is asked for again this often while the shown one lasts. */
const RENEW_RETRY_MS = 15_000;
const REDEEM_RETRY_FIRST_MS = 1_000;
const DOCUMENT_BYTES_MAX = 2048;

const SIGN_PREFIX = "happy-sign-in-request:v1\n";
const EMOJI_PREFIX = "happy-sign-in-request:emoji:v1\n";
/** The colorful H's code: the digest the phones' scanner and the relay's lookup share. */
const MAGIC_PREFIX = "happy-prism:v1\n";
const PROOF_PREFIX = "happy-device-grant:v1\n";
const HPKE_INFO = "happy-device-grant:v1";
const GRANT_TYPE = "urn:happy:grant-type:device-grant";
const GRANT_JWT_TYPE = "happy-device-grant+jwt";

const UNREACHABLE = "Happy Cloud isn't reachable right now. Try again.";
const REFUSED = "Happy Cloud couldn't make a code. Try again.";
/**
 * Which check of the phone's answer failed, said in the message so a failure
 * names its step: never anything from the grant itself.
 */
type GrantProblem = "open" | "jwks" | "signature" | "claims" | "expired";
const grantBad = (problem: GrantProblem): string =>
    `Your phone's answer couldn't be checked (${problem}). Try again with a new code.`;
const NOT_SIGNED_IN = "Happy Cloud couldn't sign this computer in. Try again with a new code.";

/** One request at the relay, with keys made for it alone. A window's sign-in moves to a new one every few minutes. */
interface Relayed {
    /** The relay's request ID: b64url(SHA-256(public key)). */
    readonly requestId: string;
    readonly link: string;
    readonly emoji: readonly string[];
    readonly expiresAt: number;
    /** A magic request's colorful H: its four faces. */
    readonly pages?: readonly number[];
    /** A phone saw the H's first face. */
    woken: boolean;
    /** Held by this process alone, with the keys; all dropped the moment the request ends. */
    secrets:
        | {
              readonly watchToken: string;
              readonly signingKey: KeyObject;
              readonly encryptionKey: KeyObject;
              /** The checked grant, from its answer until it is redeemed or dropped. */
              grant?: {
                  readonly jwt: string;
                  readonly serverUrl: string;
                  readonly serverName: string;
              };
          }
        | undefined;
    readonly abort: AbortController;
}

/** A window's sign-in: the request on screen, and the one shown before while a phone may still claim it. */
interface Attempt {
    readonly id: string;
    readonly owner: number;
    readonly magic: boolean;
    /** The request on screen, or the one a phone claimed. */
    request: Relayed;
    /** The request shown before, in its last minute: a phone that scanned it may still claim it. */
    previous?: Relayed;
    /** Signed in, failed, cancelled or expired: nothing more happens. */
    done: boolean;
    version: number;
    state: HappyCloudDeviceSignInHostState;
    readonly waiters: Set<() => void>;
    /** The next new code while waiting, then the grant's end. */
    timer?: ReturnType<typeof setTimeout>;
}

export function happyCloudDeviceSignInCreate(input: {
    readonly fetch: typeof globalThis.fetch;
    /** Holds the server's tokens like any Happy Cloud sign-in and answers its connection ID. */
    readonly hold: (
        serverName: string,
        token: Record<string, unknown>,
    ) => DesktopServerSignInResult<string>;
    /** The native app's version, as the request's document names it. */
    readonly appVersion: string;
    readonly now?: () => number;
}): HappyCloudDeviceSignIn {
    const now = input.now ?? Date.now;
    /** Each window's latest request, kept after it ends so its window can still ask how. */
    const attempts = new Map<number, Attempt>();
    /** Each window's latest begin: one answered after a later one asked is not wanted. */
    const latest = new Map<number, string>();

    /** A POST to a fixed address; `timeout` false for the event stream, which runs until it ends. */
    const request = (
        url: URL,
        init: { readonly body: string; readonly type: string },
        signal?: AbortSignal,
        timeout = true,
    ) => {
        const signals = [
            ...(signal ? [signal] : []),
            ...(timeout ? [AbortSignal.timeout(REQUEST_TIMEOUT_MS)] : []),
        ];
        return input.fetch(url, {
            method: "POST",
            headers: { accept: "application/json", "content-type": init.type },
            body: init.body,
            cache: "no-store",
            credentials: "omit",
            redirect: "error",
            ...(signals.length > 0 ? { signal: AbortSignal.any(signals) } : {}),
        });
    };
    const postJson = (url: URL, body: Record<string, string | boolean>, signal?: AbortSignal) =>
        request(url, { body: JSON.stringify(body), type: "application/json" }, signal);

    const updateOf = (attempt: Attempt): HappyCloudDeviceSignInHostUpdate => ({
        attemptId: attempt.id,
        version: attempt.version,
        state: attempt.state,
    });

    const waitingOf = (relayed: Relayed): HappyCloudDeviceSignInHostState => ({
        kind: "waiting",
        link: relayed.link,
        emoji: relayed.emoji,
        expiresAt: relayed.expiresAt,
        ...(relayed.pages ? { magic: { pages: relayed.pages, woken: relayed.woken } } : {}),
    });

    /** A request no longer followed: its keys, watch token and any grant go with it. */
    const drop = (relayed: Relayed): void => {
        relayed.secrets = undefined;
        relayed.abort.abort();
    };

    /** Drops a request here and cancels it at the relay, which tells a phone that claimed it. */
    const release = (relayed: Relayed): void => {
        const secrets = relayed.secrets;
        drop(relayed);
        if (secrets === undefined) return;
        void postJson(CANCEL_URL, { id: relayed.requestId, watchToken: secrets.watchToken })
            .then((response) => response.body?.cancel())
            .catch(() => undefined);
    };

    const publish = (attempt: Attempt, state: HappyCloudDeviceSignInHostState): void => {
        if (attempt.done || sameState(attempt.state, state)) return;
        attempt.state = state;
        attempt.version += 1;
        if (
            state.kind !== "waiting" &&
            state.kind !== "claimed" &&
            state.kind !== "answered" &&
            state.kind !== "redeeming"
        ) {
            attempt.done = true;
            clearTimeout(attempt.timer);
            drop(attempt.request);
            if (attempt.previous) drop(attempt.previous);
            attempt.previous = undefined;
        }
        for (const waiter of attempt.waiters) waiter();
        attempt.waiters.clear();
    };

    const owned = (owner: number, attemptId: string): Attempt | undefined => {
        const attempt = attempts.get(owner);
        if (attempt?.id === attemptId) return attempt;
        for (const other of attempts.values())
            if (other.id === attemptId) throw new Error("This sign-in belongs to another window.");
        return undefined;
    };

    /** Cancels a sign-in here, and its requests at the relay while they can still be used. */
    const stop = (attempt: Attempt): void => {
        release(attempt.request);
        if (attempt.previous) release(attempt.previous);
        publish(attempt, { kind: "cancelled" });
    };

    /** A new request at the relay, with its own keys, document and code. */
    const relayStart = async (
        magic: boolean,
    ): Promise<Relayed | { readonly failed: HappyCloudDeviceSignInHostState }> => {
        const signing = generateKeyPairSync("ed25519");
        const encryption = generateKeyPairSync("x25519");
        const publicKey = rawPublic(signing.publicKey);
        const document = Buffer.from(
            JSON.stringify({
                v: 1,
                encryptionKey: rawPublic(encryption.publicKey).toString("base64url"),
                name: await deviceName(),
                platform: happyCloudDevicePlatform,
                appVersion: Array.from(input.appVersion).slice(0, 40).join(""),
            }),
            "utf8",
        );
        if (document.length > DOCUMENT_BYTES_MAX)
            return { failed: { kind: "failed", message: REFUSED } };
        const signature = sign(
            null,
            Buffer.concat([Buffer.from(SIGN_PREFIX, "utf8"), document]),
            signing.privateKey,
        );
        const requestId = createHash("sha256").update(publicKey).digest("base64url");
        let response: Response;
        try {
            response = await postJson(START_URL, {
                publicKey: publicKey.toString("base64url"),
                document: document.toString("base64url"),
                signature: signature.toString("base64url"),
                ...(magic ? { magic: true } : {}),
            });
        } catch {
            return { failed: { kind: "failed", message: UNREACHABLE } };
        }
        const json = await jsonRead(response);
        if (response.status !== 201) {
            if (response.status === 429) {
                const seconds = Number(response.headers.get("retry-after"));
                return {
                    failed: {
                        kind: "failed",
                        message:
                            Number.isFinite(seconds) && seconds > 0
                                ? `Too many codes. Try again in ${String(Math.ceil(seconds))} seconds.`
                                : "Too many codes. Try again in a minute.",
                    },
                };
            }
            return {
                failed: {
                    kind: "failed",
                    message: response.status >= 500 ? UNREACHABLE : REFUSED,
                },
            };
        }
        const watchToken = json?.watchToken;
        const expiresAt = json?.expiresAt;
        if (
            json?.id !== requestId ||
            typeof watchToken !== "string" ||
            watchToken.length === 0 ||
            watchToken.length > 512 ||
            typeof expiresAt !== "number" ||
            !Number.isFinite(expiresAt)
        )
            return { failed: { kind: "failed", message: REFUSED } };
        const emoji = happyCloudDeviceSignInEmoji(
            createHash("sha256")
                .update(Buffer.from(EMOJI_PREFIX, "utf8"))
                .update(publicKey)
                .update(document)
                .digest(),
        );
        return {
            requestId,
            link: `${HAPPY_SHARE_LINK_ORIGIN}/#1/sign-in?${publicKey.toString("base64url")}`,
            emoji,
            expiresAt: now() + Math.min(Math.max(expiresAt - now(), 0), LIFETIME_LONGEST_MS),
            ...(magic
                ? {
                      pages: happyCloudDeviceSignInMagicPages(
                          createHash("sha256")
                              .update(Buffer.from(MAGIC_PREFIX, "utf8"))
                              .update(publicKey)
                              .digest(),
                      ),
                  }
                : {}),
            woken: false,
            secrets: {
                watchToken,
                signingKey: signing.privateKey,
                encryptionKey: encryption.privateKey,
            },
            abort: new AbortController(),
        };
    };

    /** Follows a request, and plans the next new code. */
    const follow = (attempt: Attempt, relayed: Relayed): void => {
        void watch(attempt, relayed).catch(() => {
            if (relayed === attempt.request)
                publish(attempt, { kind: "failed", message: UNREACHABLE });
        });
        renewPlan(attempt);
    };

    /**
     * A new code a minute before the one on screen ends, while nobody has
     * claimed it: the old one stays claimable for that minute. A woken H keeps
     * its code until it ends.
     */
    const renewPlan = (attempt: Attempt): void => {
        clearTimeout(attempt.timer);
        const shown = attempt.request;
        if (attempt.done || attempt.state.kind !== "waiting") return;
        attempt.timer = shown.woken
            ? setTimeout(() => relayEnded(attempt, shown), Math.max(0, shown.expiresAt - now()))
            : setTimeout(
                  () => void renew(attempt, false),
                  Math.max(0, shown.expiresAt - RENEW_BEFORE_END_MS - now()),
              );
    };

    /**
     * Puts a new request on screen. `last` once the shown one has ended, when
     * a failure is the window's; before that one is tried again while it lasts.
     */
    const renew = async (attempt: Attempt, last: boolean): Promise<void> => {
        const shown = attempt.request;
        const started = await relayStart(attempt.magic);
        const wanted =
            !attempt.done &&
            attempt.request === shown &&
            attempt.state.kind === "waiting" &&
            (last || !shown.woken);
        if ("failed" in started) {
            if (!wanted) return;
            if (last) return publish(attempt, started.failed);
            if (now() + RENEW_RETRY_MS < shown.expiresAt)
                attempt.timer = setTimeout(() => void renew(attempt, false), RENEW_RETRY_MS);
            return;
        }
        if (!wanted) return release(started);
        if (attempt.previous) release(attempt.previous);
        attempt.previous = shown.secrets && now() < shown.expiresAt ? shown : undefined;
        attempt.request = started;
        publish(attempt, waitingOf(started));
        follow(attempt, started);
    };

    /** A request expired or is gone at the relay. One on screen with no phone on it is renewed. */
    const relayEnded = (attempt: Attempt, relayed: Relayed): void => {
        // Heard both from the relay and from the clock: only the first counts.
        if (relayed.secrets === undefined) return;
        drop(relayed);
        if (relayed === attempt.previous) attempt.previous = undefined;
        if (relayed !== attempt.request || attempt.done) return;
        if (attempt.state.kind !== "waiting") return publish(attempt, { kind: "expired" });
        clearTimeout(attempt.timer);
        void renew(attempt, true);
    };

    /** The request a phone claimed is the one followed from now on; the other is cancelled. */
    const take = (attempt: Attempt, relayed: Relayed): void => {
        clearTimeout(attempt.timer);
        const other = relayed === attempt.request ? attempt.previous : attempt.request;
        attempt.request = relayed;
        attempt.previous = undefined;
        if (other) release(other);
    };

    /**
     * The phone's answer: the grant opened with the request's key and checked
     * against the account API's keys. Anything off ends the request.
     */
    const answered = async (attempt: Attempt, relayed: Relayed, sealed: unknown): Promise<void> => {
        const secrets = relayed.secrets;
        if (!secrets || attempt.done) return;
        let jwt: string;
        try {
            if (typeof sealed !== "string") throw new Error("No result.");
            jwt = new TextDecoder("utf-8", { fatal: true }).decode(
                hpkeOpenBase({
                    recipientKey: secrets.encryptionKey,
                    sealed: b64urlDecode(sealed),
                    info: Buffer.from(HPKE_INFO, "utf8"),
                    aad: Buffer.from(relayed.requestId, "utf8"),
                }),
            );
        } catch {
            return publish(attempt, { kind: "failed", message: grantBad("open") });
        }
        let jwks: unknown;
        try {
            const response = await input.fetch(JWKS_URL, {
                headers: { accept: "application/json" },
                cache: "no-store",
                credentials: "omit",
                redirect: "error",
                signal: AbortSignal.any([
                    relayed.abort.signal,
                    AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                ]),
            });
            if (!response.ok) throw new Error("No keys.");
            jwks = await response.json();
        } catch {
            if (!attempt.done) publish(attempt, { kind: "failed", message: grantBad("jwks") });
            return;
        }
        if (attempt.done) return;
        const grant = grantCheck(jwt, jwks, relayed.requestId, now());
        if ("problem" in grant)
            return publish(attempt, { kind: "failed", message: grantBad(grant.problem) });
        secrets.grant = { jwt, serverUrl: grant.serverUrl, serverName: grant.serverName };
        const expiresAt = grant.expiresAt;
        publish(attempt, {
            kind: "answered",
            accountLabel: grant.accountLabel,
            serverName: grant.serverName,
            expiresAt,
        });
        // A grant not taken in time is no use: the person is offered a new code.
        clearTimeout(attempt.timer);
        attempt.timer = setTimeout(
            () => {
                if (attempt.state.kind === "answered") publish(attempt, { kind: "expired" });
            },
            Math.max(0, expiresAt - now()),
        );
    };

    /** One `state` event from the relay; true once this request is past waiting on it. */
    const stateTake = (attempt: Attempt, relayed: Relayed, data: string): boolean => {
        let json: Record<string, unknown> | undefined;
        try {
            json = objectOf(JSON.parse(data));
        } catch {
            return false;
        }
        if (relayed !== attempt.request && relayed !== attempt.previous) return true;
        const current = attempt.state;
        if (current.kind !== "waiting" && current.kind !== "claimed") return true;
        switch (json?.state) {
            case "waiting":
                // A phone is reading the H: its code stays put until the sign-in ends.
                if (json.woken === true && relayed === attempt.request && relayed.pages) {
                    if (relayed.woken) return false;
                    relayed.woken = true;
                    publish(attempt, waitingOf(relayed));
                    renewPlan(attempt);
                }
                return false;
            case "claimed":
                take(attempt, relayed);
                publish(attempt, {
                    kind: "claimed",
                    emoji: relayed.emoji,
                    expiresAt: relayed.expiresAt,
                });
                return false;
            case "answered":
                take(attempt, relayed);
                void answered(attempt, relayed, json.result).catch(() =>
                    publish(attempt, { kind: "failed", message: grantBad("open") }),
                );
                return true;
            case "cancelled":
                if (relayed === attempt.previous) {
                    attempt.previous = undefined;
                    drop(relayed);
                } else publish(attempt, { kind: "cancelled" });
                return true;
            case "expired":
                relayEnded(attempt, relayed);
                return true;
            default:
                return false;
        }
    };

    /**
     * Follows one request's event stream until it is answered or ends,
     * opening it again after a silence, a drop, or a fault on the way.
     */
    const watch = async (attempt: Attempt, relayed: Relayed): Promise<void> => {
        let delay = RECONNECT_FIRST_MS;
        const pause = (ms: number) =>
            new Promise<void>((resolve) => {
                const timer = setTimeout(resolve, Math.min(ms, relayed.expiresAt - now()));
                relayed.abort.signal.addEventListener(
                    "abort",
                    () => {
                        clearTimeout(timer);
                        resolve();
                    },
                    { once: true },
                );
            });
        while (relayed.secrets && !attempt.done) {
            if (now() >= relayed.expiresAt) return relayEnded(attempt, relayed);
            const secrets = relayed.secrets;
            const silence = new AbortController();
            let silenceTimer = setTimeout(() => silence.abort(), SILENCE_MS);
            const heard = () => {
                clearTimeout(silenceTimer);
                silenceTimer = setTimeout(() => silence.abort(), SILENCE_MS);
            };
            try {
                const response = await request(
                    EVENTS_URL,
                    {
                        body: JSON.stringify({
                            id: relayed.requestId,
                            watchToken: secrets.watchToken,
                        }),
                        type: "application/json",
                    },
                    AbortSignal.any([relayed.abort.signal, silence.signal]),
                    false,
                );
                if (response.status === 404 || response.status === 410) {
                    void response.body?.cancel().catch(() => undefined);
                    return relayEnded(attempt, relayed);
                }
                if (!response.ok || !response.body) {
                    void response.body?.cancel().catch(() => undefined);
                    if (response.status !== 429 && response.status < 500) {
                        if (relayed !== attempt.request) return drop(relayed);
                        return publish(attempt, { kind: "failed", message: UNREACHABLE });
                    }
                    throw new Error("Not now.");
                }
                heard();
                delay = RECONNECT_FIRST_MS;
                for await (const event of serverSentEvents(response.body)) {
                    heard();
                    if (event.type === "state" && stateTake(attempt, relayed, event.data)) {
                        silence.abort();
                        return;
                    }
                }
            } catch {
                // Offline, silent, or dropped: opened again below.
            } finally {
                clearTimeout(silenceTimer);
            }
            if (!relayed.secrets || attempt.done) return;
            await pause(delay);
            delay = Math.min(delay * 2, RECONNECT_SLOWEST_MS);
        }
    };

    /** The grant, with its proof, traded at the account API for the server's sign-in. */
    const redeem = async (attempt: Attempt): Promise<void> => {
        const relayed = attempt.request;
        const secrets = relayed.secrets;
        const grant = secrets?.grant;
        if (!secrets || !grant || attempt.state.kind !== "answered") return;
        const { accountLabel, serverName, expiresAt } = attempt.state;
        publish(attempt, { kind: "redeeming", accountLabel, serverName });
        const proof = sign(
            null,
            Buffer.concat([Buffer.from(PROOF_PREFIX, "utf8"), Buffer.from(grant.jwt, "ascii")]),
            secrets.signingKey,
        ).toString("base64url");
        const body = new URLSearchParams({
            grant_type: GRANT_TYPE,
            client_id: "happy",
            grant: grant.jwt,
            proof,
            resource: grant.serverUrl,
        }).toString();
        let delay = REDEEM_RETRY_FIRST_MS;
        for (;;) {
            if (attempt.done) return;
            let response: Response | undefined;
            try {
                response = await request(
                    TOKEN_URL,
                    { body, type: "application/x-www-form-urlencoded" },
                    relayed.abort.signal,
                );
            } catch {
                response = undefined;
            }
            if (attempt.done) return;
            const json = response ? await jsonRead(response) : undefined;
            if (response?.status === 200 && json) {
                if (json.serverName !== undefined && json.serverName !== serverName)
                    return publish(attempt, { kind: "failed", message: NOT_SIGNED_IN });
                const held = input.hold(serverName, json);
                return publish(
                    attempt,
                    held.ok
                        ? { kind: "signedIn", connectionId: held.value }
                        : { kind: "failed", message: held.message },
                );
            }
            // Unavailable for a moment, or not reached: tried again while the grant lasts.
            const again = response === undefined || response.status === 503;
            if (!again || now() + delay >= expiresAt)
                return publish(attempt, {
                    kind: "failed",
                    message: response === undefined ? UNREACHABLE : NOT_SIGNED_IN,
                });
            await new Promise((resolve) => setTimeout(resolve, delay));
            delay *= 2;
        }
    };

    return {
        async begin(owner, magic) {
            const before = attempts.get(owner);
            if (before) stop(before);
            const id = randomUUID();
            latest.set(owner, id);
            const started = await relayStart(magic);
            if ("failed" in started) return { attemptId: id, version: 1, state: started.failed };
            // A window that asked again, or went, meanwhile: this one is not wanted.
            if (latest.get(owner) !== id) {
                release(started);
                return { attemptId: id, version: 1, state: { kind: "cancelled" } };
            }
            const attempt: Attempt = {
                id,
                owner,
                magic,
                request: started,
                done: false,
                version: 1,
                state: waitingOf(started),
                waiters: new Set(),
            };
            attempts.set(owner, attempt);
            follow(attempt, started);
            return updateOf(attempt);
        },
        async wait(owner, attemptId, version) {
            const attempt = owned(owner, attemptId);
            if (!attempt) return { attemptId, version: version + 1, state: { kind: "cancelled" } };
            if (attempt.version > version) return updateOf(attempt);
            await new Promise<void>((resolve) => attempt.waiters.add(resolve));
            return updateOf(attempt);
        },
        async confirm(owner, attemptId) {
            const attempt = owned(owner, attemptId);
            if (!attempt) return;
            await redeem(attempt).catch(() =>
                publish(attempt, { kind: "failed", message: NOT_SIGNED_IN }),
            );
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

/** How long macOS may take to say the computer's name. */
const COMPUTER_NAME_TIMEOUT_MS = 2_000;
const DEVICE_NAME_LENGTH_MAX = 100;

/**
 * This computer's name as the phone shows it: on macOS the name the person
 * gave it in System Settings (`scutil --get ComputerName`), elsewhere the
 * host name; cleaned by `deviceNameClean`, else "Mac" or "Computer".
 */
async function deviceName(): Promise<string> {
    if (process.platform === "darwin") {
        const named = await execFileHiddenAsync("/usr/sbin/scutil", ["--get", "ComputerName"], {
            timeout: COMPUTER_NAME_TIMEOUT_MS,
        }).then(
            ({ stdout }) => deviceNameClean(stdout),
            () => undefined,
        );
        return named ?? "Mac";
    }
    let name: string;
    try {
        name = hostname();
    } catch {
        return "Computer";
    }
    return deviceNameClean(name.replace(/\.local$/iu, "")) ?? "Computer";
}

/** Windows-1252's characters for the bytes 0x80–0x9F that Latin-1 leaves as controls. */
const CP1252_HIGH = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ";

/** The byte a character is in Latin-1 or Windows-1252, or none. */
function cp1252Byte(char: string): number | undefined {
    const code = char.codePointAt(0)!;
    if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) return code;
    const high = CP1252_HIGH.indexOf(char);
    return high >= 0 ? 0x80 + high : code <= 0x9f ? code : undefined;
}

/**
 * Whether the text is UTF-8 read as Latin-1 or Windows-1252: somewhere a
 * lead byte's character is followed by exactly the continuation bytes a
 * UTF-8 sequence needs. "Zoë’s" is not ("ë" wants two more); "Ã©" is.
 */
function mojibake(text: string): boolean {
    const bytes = Array.from(text, cp1252Byte);
    for (let at = 0; at < bytes.length; at++) {
        const lead = bytes[at];
        if (lead === undefined || lead < 0xc2 || lead > 0xf4) continue;
        const length = lead < 0xe0 ? 2 : lead < 0xf0 ? 3 : 4;
        let continued = true;
        for (let next = 1; next < length; next++) {
            const byte = bytes[at + next];
            if (byte === undefined || byte < 0x80 || byte > 0xbf) continued = false;
        }
        if (continued) return true;
    }
    return false;
}

/**
 * Characters that draw nothing or reorder what is around them: controls
 * (C0 and C1), formats (bidi marks and overrides, zero-width spaces and
 * joiners, the BOM), unassigned and private-use code points, and the
 * blank letters (Hangul fillers, the blank Braille pattern).
 */
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Cn}\p{Co}\p{Cs}\u115F\u1160\u3164\uFFA0\u2800]/gu;

/**
 * A computer's name the cluster takes and a person can read: none at all
 * when it is not valid text or was decoded in the wrong encoding, else with
 * invisible and reordering characters removed, whitespace collapsed, and at
 * most 100 characters. Nothing left is none.
 */
export function deviceNameClean(raw: string): string | undefined {
    // A lone surrogate is not text.
    if (/\p{Cs}/u.test(raw) || raw.includes("\uFFFD") || mojibake(raw)) return undefined;
    const cleaned = raw.normalize("NFC").replace(INVISIBLE, " ").replace(/\s+/gu, " ").trim();
    const capped = Array.from(cleaned).slice(0, DEVICE_NAME_LENGTH_MAX).join("").trim();
    return capped === "" ? undefined : capped;
}

/** An Ed25519 or X25519 public key's 32 raw bytes. */
function rawPublic(key: KeyObject): Buffer {
    const x = key.export({ format: "jwk" }).x;
    if (typeof x !== "string") throw new Error("The key could not be read.");
    return b64urlDecode(x);
}

/** Unpadded canonical base64url, refused otherwise. */
function b64urlDecode(value: string): Buffer {
    if (!/^[A-Za-z0-9_-]*$/u.test(value)) throw new Error("Not base64url.");
    const bytes = Buffer.from(value, "base64url");
    if (bytes.toString("base64url") !== value) throw new Error("Not canonical base64url.");
    return bytes;
}

/*
 * HPKE (RFC 9180), base mode, single shot: DHKEM(X25519, HKDF-SHA256),
 * HKDF-SHA256, ChaCha20-Poly1305.
 */
const KEM_ID = 0x0020;
const KDF_ID = 0x0001;
const AEAD_ID = 0x0003;
const N_ENC = 32;
const N_SECRET = 32;
const N_K = 32;
const N_N = 12;
const N_TAG = 16;

function i2osp(value: number, length: number): Buffer {
    const bytes = Buffer.alloc(length);
    bytes.writeUIntBE(value, 0, length);
    return bytes;
}

const KEM_SUITE = Buffer.concat([Buffer.from("KEM"), i2osp(KEM_ID, 2)]);
const HPKE_SUITE = Buffer.concat([
    Buffer.from("HPKE"),
    i2osp(KEM_ID, 2),
    i2osp(KDF_ID, 2),
    i2osp(AEAD_ID, 2),
]);
const HPKE_V1 = Buffer.from("HPKE-v1");

function hkdfExtract(salt: Buffer, ikm: Buffer): Buffer {
    return createHmac("sha256", salt).update(ikm).digest();
}

function hkdfExpand(prk: Buffer, info: Buffer, length: number): Buffer {
    const blocks: Buffer[] = [];
    let previous = Buffer.alloc(0);
    for (let counter = 1; Buffer.concat(blocks).length < length; counter++) {
        previous = createHmac("sha256", prk)
            .update(Buffer.concat([previous, info, Buffer.from([counter])]))
            .digest();
        blocks.push(previous);
    }
    return Buffer.concat(blocks).subarray(0, length);
}

function labeledExtract(suite: Buffer, salt: Buffer, label: string, ikm: Buffer): Buffer {
    return hkdfExtract(salt, Buffer.concat([HPKE_V1, suite, Buffer.from(label), ikm]));
}

function labeledExpand(
    suite: Buffer,
    prk: Buffer,
    label: string,
    info: Buffer,
    length: number,
): Buffer {
    return hkdfExpand(
        prk,
        Buffer.concat([i2osp(length, 2), HPKE_V1, suite, Buffer.from(label), info]),
        length,
    );
}

/** Opens `enc ‖ ciphertext` sealed to `recipientKey` (an X25519 private key). */
export function hpkeOpenBase(input: {
    readonly recipientKey: KeyObject;
    readonly sealed: Uint8Array;
    readonly info: Buffer;
    readonly aad: Buffer;
}): Buffer {
    const sealed = Buffer.from(input.sealed);
    if (sealed.length < N_ENC + N_TAG) throw new Error("Too short.");
    const enc = sealed.subarray(0, N_ENC);
    const ciphertext = sealed.subarray(N_ENC, sealed.length - N_TAG);
    const tag = sealed.subarray(sealed.length - N_TAG);
    // Decap.
    const ephemeral = createPublicKey({
        key: { kty: "OKP", crv: "X25519", x: enc.toString("base64url") },
        format: "jwk",
    });
    const dh = diffieHellman({ privateKey: input.recipientKey, publicKey: ephemeral });
    if (dh.every((byte) => byte === 0)) throw new Error("Bad share.");
    // A private key's JWK carries its public half as `x`.
    const recipientPublic = rawPublic(input.recipientKey);
    const eaePrk = labeledExtract(KEM_SUITE, Buffer.alloc(0), "eae_prk", dh);
    const sharedSecret = labeledExpand(
        KEM_SUITE,
        eaePrk,
        "shared_secret",
        Buffer.concat([enc, recipientPublic]),
        N_SECRET,
    );
    // Key schedule, mode_base, no PSK.
    const empty = Buffer.alloc(0);
    const pskIdHash = labeledExtract(HPKE_SUITE, empty, "psk_id_hash", empty);
    const infoHash = labeledExtract(HPKE_SUITE, empty, "info_hash", input.info);
    const context = Buffer.concat([Buffer.from([0]), pskIdHash, infoHash]);
    const secret = labeledExtract(HPKE_SUITE, sharedSecret, "secret", empty);
    const key = labeledExpand(HPKE_SUITE, secret, "key", context, N_K);
    const nonce = labeledExpand(HPKE_SUITE, secret, "base_nonce", context, N_N);
    // Sequence number 0: the base nonce itself. Electron's BoringSSL has no
    // ChaCha20-Poly1305 in `node:crypto`, so the AEAD is noble's; it checks
    // the tag before it answers, and throws on a forgery.
    return Buffer.from(
        chacha20poly1305(key, nonce, input.aad).decrypt(Buffer.concat([ciphertext, tag])),
    );
}

/** The grant's claims this computer acts on, once its signature and every claim checked out. */
interface GrantChecked {
    readonly accountLabel: string;
    readonly serverName: string;
    readonly serverUrl: string;
    /** When it stops being taken (epoch ms). */
    readonly expiresAt: number;
}

/**
 * Checks the grant: EdDSA under the account API's key its header names
 * (`signature`, with the header and key it needs), its issuer, audience, the
 * request it is bound to and a server address that is the server name's own
 * (`claims`), and its expiry (`expired`). A failure names its step.
 */
export function grantCheck(
    jwt: string,
    jwks: unknown,
    requestId: string,
    at: number,
): GrantChecked | { readonly problem: GrantProblem } {
    try {
        const parts = jwt.split(".");
        if (parts.length !== 3) return { problem: "signature" };
        const [headerPart, payloadPart, signaturePart] = parts as [string, string, string];
        const header = objectOf(JSON.parse(b64urlDecode(headerPart).toString("utf8")));
        const claims = objectOf(JSON.parse(b64urlDecode(payloadPart).toString("utf8")));
        if (!header || !claims) return { problem: "signature" };
        if (header.alg !== "EdDSA" || header.typ !== GRANT_JWT_TYPE)
            return { problem: "signature" };
        if (typeof header.kid !== "string" || header.kid === "") return { problem: "signature" };
        const keys = objectOf(jwks)?.keys;
        if (!Array.isArray(keys)) return { problem: "signature" };
        const jwk = keys.map(objectOf).find((key) => key?.kid === header.kid);
        if (!jwk || jwk.kty !== "OKP" || jwk.crv !== "Ed25519" || typeof jwk.x !== "string")
            return { problem: "signature" };
        if (jwk.use !== undefined && jwk.use !== "sig") return { problem: "signature" };
        const publicKey = createPublicKey({
            key: { kty: "OKP", crv: "Ed25519", x: jwk.x },
            format: "jwk",
        });
        const signature = b64urlDecode(signaturePart);
        if (
            signature.length !== 64 ||
            !verify(
                null,
                Buffer.from(`${headerPart}.${payloadPart}`, "ascii"),
                publicKey,
                signature,
            )
        )
            return { problem: "signature" };
        const audience = claims.aud;
        if (claims.iss !== HAPPY_CLOUD_API_URL) return { problem: "claims" };
        if (
            audience !== HAPPY_CLOUD_API_URL &&
            !(Array.isArray(audience) && audience.includes(HAPPY_CLOUD_API_URL))
        )
            return { problem: "claims" };
        if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp))
            return { problem: "claims" };
        const expiresAt = claims.exp * 1000;
        if (at >= expiresAt) return { problem: "expired" };
        if (objectOf(claims.cnf)?.kid !== requestId) return { problem: "claims" };
        const { serverName, serverUrl, accountLabel } = claims;
        if (typeof serverName !== "string" || !happyCloudServerNameValid(serverName))
            return { problem: "claims" };
        if (serverUrl !== happyCloudServerUrl(serverName)) return { problem: "claims" };
        if (typeof accountLabel !== "string" || accountLabel.trim() === "")
            return { problem: "claims" };
        if (typeof claims.sub !== "string" || typeof claims.serverId !== "string")
            return { problem: "claims" };
        return {
            accountLabel: Array.from(accountLabel.trim()).slice(0, 200).join(""),
            serverName,
            serverUrl,
            expiresAt,
        };
    } catch {
        return { problem: "signature" };
    }
}

/** The events of a `text/event-stream` body, as they arrive. */
async function* serverSentEvents(
    body: ReadableStream<Uint8Array>,
): AsyncGenerator<{ readonly type: string; readonly data: string }> {
    const decoder = new TextDecoder();
    let buffer = "";
    let type = "";
    let data: string[] = [];
    for await (const chunk of body) {
        buffer += decoder.decode(chunk, { stream: true });
        let newline: number;
        while ((newline = buffer.search(/\r\n|\r|\n/u)) >= 0) {
            const line = buffer.slice(0, newline);
            buffer = buffer.slice(newline + (buffer.startsWith("\r\n", newline) ? 2 : 1));
            if (line === "") {
                if (data.length > 0 || type !== "")
                    yield { type: type === "" ? "message" : type, data: data.join("\n") };
                type = "";
                data = [];
                continue;
            }
            if (line.startsWith(":")) continue;
            const colon = line.indexOf(":");
            const field = colon < 0 ? line : line.slice(0, colon);
            const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /u, "");
            if (field === "event") type = value;
            else if (field === "data") data.push(value);
        }
    }
}

function objectOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function sameState(
    a: HappyCloudDeviceSignInHostState,
    b: HappyCloudDeviceSignInHostState,
): boolean {
    if (a === b) return true;
    if (a.kind !== b.kind) return false;
    if (a.kind === "failed" && b.kind === "failed") return a.message === b.message;
    return a.kind !== "waiting" && a.kind !== "answered" && a.kind !== "redeeming";
}

async function jsonRead(response: Response): Promise<Record<string, unknown> | undefined> {
    return objectOf(await response.json().catch(() => undefined));
}
