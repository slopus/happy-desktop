import { readFileSync, renameSync, writeFileSync } from "node:fs";
import {
    HAPPY_CLOUD_ACCOUNT_ID,
    HAPPY_CLOUD_API_URL,
    HAPPY_CLOUD_IDENTITY_URL,
    happyCloudConnectionId,
    happyCloudServerNameOf,
    happyCloudServerNameValid,
    happyCloudServerUrl,
    type HappyCloudServer,
} from "../shared/happyCloud";
import type {
    DesktopHappyCloudAccount,
    DesktopHappyCloudAvailability,
    DesktopHappyCloudEmailCodeResult,
    DesktopHappyCloudOnboardingChatCall,
    DesktopHappyCloudOnboardingChatMediaBody,
    DesktopServerSignInResult,
} from "../shared/desktopContract";
import { completeOAuthSignIn, type OAuthCredential } from "./oauthSignIn";
import type {
    HappyCloudInviteAcceptResult,
    HappyCloudInviteClosedCode,
    HappyCloudInvitePreview,
    HappyCloudInvitePreviewResult,
} from "happy-desktop-state";
import type { ServerSessions, ServerSessionsDeps } from "./serverSessions";
import { happyCloudProfileRead, type HappyCloudAccounts } from "./happyCloudAccounts";
import type { HappyCloudVault } from "./happyCloudVault";

export interface HappyCloud {
    /** What the sign-ins hold for Happy Cloud: the added servers and the account. */
    readonly direct: NonNullable<ServerSessionsDeps["direct"]>;
    /** Who the signed-in account is: `GET /v1/me`, read with the account's session. */
    accountRead(accountId?: string): Promise<DesktopServerSignInResult<DesktopHappyCloudAccount>>;
    /** The directory's most recent label for a server's stable name. */
    serverDisplayName(name: string, connectionId?: string): string;
    serversList(
        accountId?: string,
    ): Promise<DesktopServerSignInResult<readonly HappyCloudServer[]>>;
    /** `GET /v1/servers` with whether the account's onboarding chat is on. */
    serversRead(accountId?: string): Promise<
        DesktopServerSignInResult<{
            readonly servers: readonly HappyCloudServer[];
            readonly onboardingChat: boolean;
            readonly serverWaitlist?: boolean;
            readonly revision?: number;
        }>
    >;
    /**
     * One call of the onboarding chat, sent with the account's session; the
     * account API's status and body come back untouched, for the window's
     * typed reader. A server in the body is known as the account's.
     */
    onboardingChatCall(
        call: DesktopHappyCloudOnboardingChatCall,
        accountId?: string,
    ): Promise<DesktopServerSignInResult<{ readonly status: number; readonly body: unknown }>>;
    availability(
        name: string,
        accountId?: string,
    ): Promise<DesktopServerSignInResult<DesktopHappyCloudAvailability>>;
    /**
     * `POST /v1/servers {name, idempotency_key}`. Every attempt of one create
     * the person asked for sends the same key; a repeat answers the server it made.
     */
    serverCreate(
        name: string,
        idempotencyKey: string,
        accountId?: string,
    ): Promise<DesktopServerSignInResult<HappyCloudServer>>;
    serverJoin(
        name: string,
        code: string,
        accountId?: string,
    ): Promise<DesktopServerSignInResult<HappyCloudServer>>;
    /**
     * Has the account API issue tokens for a server the account belongs to,
     * lists it as a connection signed in with them, and returns its
     * connection ID. Each account keeps its own independent session.
     */
    serverConnect(serverId: string, accountId?: string): Promise<DesktopServerSignInResult<string>>;
    /** A listed server's picture as a `data:` URL, read with the account token. */
    imageRead(serverId: string, accountId?: string): Promise<string | undefined>;
    /** Revokes a server's sign-in at the account API, then forgets the server here. */
    serverRemove(name: string, connectionId?: string): Promise<void>;
    /** Revokes a server's sign-in and forgets it here, kept copy included; the server stays listed. */
    serverSignOut(
        name: string,
        connectionId?: string,
        /** Signing out of its account signs out of each of its servers. */
        reason?: "signed_out" | "account_signed_out",
    ): Promise<void>;
    /** Revokes and forgets the account's session; the servers' own sign-ins stay. */
    accountSignOut(): void;
    /**
     * Signs in to a test account with its login and password, which go to
     * the identity provider and nowhere else; the session is held like one
     * from the browser.
     */
    passwordSignIn(login: string, password: string): Promise<DesktopServerSignInResult<void>>;
    /** Has the identity provider email a one-time sign-in code to `email`. */
    emailCodeStart(email: string): Promise<DesktopHappyCloudEmailCodeResult>;
    /**
     * Signs in to the account with the code emailed to `email`; the session
     * is held like one from password sign-in.
     */
    emailCodeVerify(email: string, code: string): Promise<DesktopHappyCloudEmailCodeResult>;
    /**
     * What an invitation is to, by its token. Asked with no account session
     * and no cookies: anyone holding the link may read it.
     */
    invitePreview(token: string): Promise<HappyCloudInvitePreviewResult>;
    /**
     * Accepts an invitation as the signed-in account. The server it answers
     * with is one of the account's from then on, so `serverConnect` takes it.
     * The token goes to the account API in the request's body and nowhere else.
     */
    inviteAccept(token: string, accountId?: string): Promise<HappyCloudInviteAcceptResult>;
    /**
     * Holds a server's tokens the account API issued for a device grant (a
     * phone's approval), exactly like any other server sign-in, and returns
     * its connection ID.
     */
    serverTokenHold(
        name: string,
        token: Record<string, unknown>,
    ): DesktopServerSignInResult<string>;
}

/** How long an onboarding chat call may take, past a read's own long poll. */
const CHAT_TIMEOUT_MS = 10_000;
/** How long one of the chat's pictures may take, and how large it may be. */
const CHAT_MEDIA_TIMEOUT_MS = 30_000;
const CHAT_MEDIA_MAX_BYTES = 16 * 1024 * 1024;

/** The body of an account API answer that was not JSON; told apart by identity. */
const UNREADABLE: Record<string, unknown> = Object.freeze({});

/** A chat picture's answer as its type and bytes: only a picture, and not past the bound. */
async function chatMediaRead(response: Response): Promise<Record<string, unknown>> {
    const mime = response.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    const length = Number(response.headers.get("content-length") ?? "0");
    if (!mime.startsWith("image/") || length > CHAT_MEDIA_MAX_BYTES) return UNREADABLE;
    const buffer = await response.arrayBuffer().catch(() => undefined);
    if (!buffer || buffer.byteLength > CHAT_MEDIA_MAX_BYTES) return UNREADABLE;
    const body: DesktopHappyCloudOnboardingChatMediaBody = { mime, bytes: new Uint8Array(buffer) };
    return { ...body };
}

type Failure = { readonly ok: false; readonly message: string; readonly code: string };

const SIGN_IN_REQUIRED: Failure = {
    ok: false,
    message: "Sign in to Happy Cloud to continue.",
    code: "sign_in_required",
};

const UNREACHABLE: Failure = {
    ok: false,
    message: "Happy Cloud isn't reachable right now.",
    code: "remote_unavailable",
};

const TIMED_OUT: Failure = {
    ok: false,
    message: "Happy Cloud didn't answer in time. Try again.",
    code: "timed_out",
};

/** How long accepting an invitation may take before the window is told it didn't. */
const INVITE_ACCEPT_TIMEOUT_MS = 30_000;

/**
 * Happy Cloud as main holds it. The account's token stays in the sign-ins'
 * memory and is sent only to the account API from here; the window gets the
 * answers. The servers the person added are one JSON list of names in this
 * app's data, so they are listed again after a restart and want a sign-in.
 */
export function happyCloudCreate(input: {
    readonly listPath: string;
    readonly onServerNameChange?: (name: string) => void;
    readonly fetch: typeof globalThis.fetch;
    readonly sessions: () => ServerSessions;
    /** Where the servers' sign-ins are kept across restarts, when this computer can. */
    readonly vault?: HappyCloudVault;
    readonly accounts?: HappyCloudAccounts;
    /**
     * `Happy-Onboarding-Context` for each onboarding chat `read`: what this
     * computer says about the person's language and device, in the window's
     * `appLanguage`. Undefined sends no header.
     */
    readonly onboardingContext?: (appLanguage: string | undefined) => Promise<string | undefined>;
}): HappyCloud {
    const listed = listRead(input.listPath);
    let names = listed ?? [];
    /** The list is there but could not be read: servers it held may be missing from `names`. */
    let unreadable = listed === undefined;
    /** Takes in servers the unread list held, from it if it reads now, else as `more` names them. */
    const listRecover = (more: readonly string[]): void => {
        names = [...new Set([...(listRead(input.listPath) ?? []), ...more, ...names])];
    };
    /** Written whole beside the list, then put in its place, so a quit or crash never cuts it. */
    const listWrite = (): void => {
        try {
            const temporary = `${input.listPath}.tmp`;
            writeFileSync(temporary, `${JSON.stringify(names)}\n`);
            renameSync(temporary, input.listPath);
        } catch (error) {
            console.error("Happy Cloud servers could not be saved.", error);
        }
    };
    const { accounts } = input;
    const servers = (): ReadonlyMap<string, string> => {
        const result = new Map(
            names.map((name) => [happyCloudConnectionId(name), happyCloudServerUrl(name)]),
        );
        for (const [id, url] of accounts?.servers() ?? []) result.set(id, url);
        return result;
    };
    const accountsCall = async <T>(
        accountId: string | undefined,
        method: "GET" | "POST",
        path: string,
        body: unknown,
        read: (status: number, json: Record<string, unknown>) => T | Failure,
        /** How long to wait for the answer before giving up on it. */
        timeoutMs?: number,
        /** `bytes`: an answer that went through is read as a picture's type and bytes, not JSON. */
        as: "json" | "bytes" = "json",
        headers: Readonly<Record<string, string>> = {},
    ): Promise<T | Failure> => {
        const account = accountId ? accounts?.session(accountId) : undefined;
        if (accounts && !account) return SIGN_IN_REQUIRED;
        const url = new URL(path, HAPPY_CLOUD_API_URL);
        if (url.origin !== new URL(HAPPY_CLOUD_API_URL).origin || url.username || url.password)
            return UNREACHABLE;
        let rejected: string | undefined;
        for (;;) {
            const accessToken =
                account && accounts
                    ? await accounts.access(account, rejected)
                    : input.sessions().credential(HAPPY_CLOUD_ACCOUNT_ID)?.accessToken;
            if (account && (!accounts?.current(account) || !account.stored.refreshToken))
                return SIGN_IN_REQUIRED;
            if (!accessToken) return account?.stored.refreshToken ? UNREACHABLE : SIGN_IN_REQUIRED;
            const deadline = AbortSignal.timeout(timeoutMs ?? 30_000);
            let response: Response;
            try {
                response = await input.fetch(url, {
                    method,
                    ...(account ? { credentials: "omit" as const } : {}),
                    headers: {
                        ...headers,
                        accept: as === "bytes" ? "image/*" : "application/json",
                        authorization: `Bearer ${accessToken}`,
                        ...(body === undefined ? {} : { "content-type": "application/json" }),
                    },
                    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
                    signal: deadline,
                    redirect: "error",
                });
            } catch {
                return deadline.aborted ? TIMED_OUT : UNREACHABLE;
            }
            const json =
                as === "bytes" && response.ok
                    ? await chatMediaRead(response)
                    : ((await response.json().catch(() => UNREADABLE)) as Record<string, unknown>);
            if (account && (!accounts?.current(account) || !account.stored.refreshToken))
                return SIGN_IN_REQUIRED;
            if (response.status !== 401) return read(response.status, json);
            if (!account) input.sessions().signInRequire(HAPPY_CLOUD_ACCOUNT_ID, accessToken);
            if (!account || rejected !== undefined) return SIGN_IN_REQUIRED;
            rejected = accessToken;
        }
    };

    /** Lists `name` if it is new here, and holds its sign-in. */
    const serverHold = (
        name: string,
        issued: OAuthCredential,
        membership?: { accountId: string; server: HappyCloudServer },
    ): DesktopServerSignInResult<string> => {
        if (!membership && !names.includes(name)) {
            if (unreadable) listRecover([]);
            names = [...names.filter((entry) => entry !== name), name];
            listWrite();
            input.sessions().directChanged();
        }
        const connectionId = happyCloudConnectionId(
            name,
            membership && { accountId: membership.accountId, serverId: membership.server.id },
        );
        try {
            if (membership) accounts?.serverAdd(membership.accountId, membership.server);
            input.sessions().directSignIn(connectionId, issued);
        } catch (error) {
            return {
                ok: false,
                message: error instanceof Error ? error.message : "Signing in didn't work.",
                code: "failed",
            };
        }
        return { ok: true, value: connectionId };
    };

    // Directory results belong to the session which requested them. Replacing an
    // account drops its old membership and picture cache along with its credentials.
    const directories = new WeakMap<
        object,
        { known: Map<string, HappyCloudServer>; images: Map<string, string> }
    >();
    const directory = (id?: string) => {
        const owner = id ? accounts?.session(id) : input;
        const cached = owner && directories.get(owner);
        if (cached) return cached;
        const created = {
            known: new Map<string, HappyCloudServer>(),
            images: new Map<string, string>(),
        };
        if (owner) directories.set(owner, created);
        return created;
    };
    const seen =
        (id?: string) =>
        (server: HappyCloudServer): HappyCloudServer => {
            const { known } = directory(id);
            const previous = known.get(server.id);
            known.set(server.id, server);
            if (previous?.displayName !== server.displayName || previous.name !== server.name)
                input.onServerNameChange?.(server.name);
            return server;
        };

    const failure = (json: Record<string, unknown>, fallback: string): Failure => ({
        ok: false,
        message: typeof json.error === "string" && json.error !== "" ? json.error : fallback,
        code: typeof json.code === "string" ? json.code : "failed",
    });

    const result = <T>(value: T | Failure): DesktopServerSignInResult<T> =>
        typeof value === "object" && value !== null && "ok" in value && value.ok === false
            ? value
            : { ok: true, value: value as T };

    /**
     * The cluster's answer to an identity token: the account's session, or
     * its refusal. A token for another app is refused here, never sent on.
     */
    const sessionOpen = async (
        idToken: unknown,
    ): Promise<{ readonly status: number; readonly json: Record<string, unknown> }> => {
        if (typeof idToken !== "string" || !identityTokenForApp(idToken))
            return { status: 401, json: { code: "invalid_token" } };
        const response = await input.fetch(new URL("v1/session", HAPPY_CLOUD_API_URL), {
            method: "POST",
            headers: { accept: "application/json", "content-type": "application/json" },
            body: JSON.stringify({ id_token: idToken }),
            credentials: "omit",
            signal: AbortSignal.timeout(15_000),
            redirect: "error",
        });
        const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
        return { status: response.status, json };
    };

    /** An unscoped host can hold only a single-use pass. */
    const accountSignIn = (json: Record<string, unknown>): DesktopServerSignInResult<void> => {
        if (typeof json.access_token !== "string" || json.access_token === "")
            return failure(json, "Signing in didn't work.");
        try {
            input.sessions().directSignIn(HAPPY_CLOUD_ACCOUNT_ID, {
                accessToken: json.access_token,
                expiresAt:
                    typeof json.expires_in === "number" && json.expires_in > 0
                        ? Date.now() + json.expires_in * 1000
                        : null,
                refreshToken:
                    typeof json.refresh_token === "string" && json.refresh_token !== ""
                        ? json.refresh_token
                        : null,
                refreshUrl: null,
                clientId: "happy",
                resource: HAPPY_CLOUD_API_URL,
                serverUrl: HAPPY_CLOUD_API_URL,
            });
        } catch (error) {
            return {
                ok: false,
                message: error instanceof Error ? error.message : "Signing in didn't work.",
                code: "failed",
            };
        }
        return { ok: true, value: undefined };
    };

    /** Trades an identity token for the account's session and holds it. */
    const accountSessionOpen = async (
        idToken: unknown,
        started: number,
    ): Promise<DesktopServerSignInResult<void>> => {
        let opened: Awaited<ReturnType<typeof sessionOpen>>;
        try {
            opened = await sessionOpen(idToken);
        } catch {
            return UNREACHABLE;
        }
        if (opened.status !== 200) return failure(opened.json, "Signing in didn't work.");
        if (!accounts) return accountSignIn(opened.json);
        const credential = serverTokenRead(opened.json, HAPPY_CLOUD_API_URL);
        if (!credential || !tokenForServer(credential.accessToken, HAPPY_CLOUD_API_URL))
            return failure({}, "Signing in didn't work.");
        try {
            const accountId = await accounts.signIn(credential, started, () => true);
            return { ok: true, value: undefined, accountId };
        } catch {
            return failure({}, "Happy couldn't finish signing in. Try again.");
        }
    };

    /**
     * One step of email-code sign-in, which needs no account pass: its
     * refusals worded for the person, and a refusal for too many tries with
     * how long to wait.
     */
    const emailCall = async (
        path: string,
        body: Record<string, string>,
        unavailable: string,
        answered: (
            json: Record<string, unknown>,
        ) => DesktopHappyCloudEmailCodeResult | Promise<DesktopHappyCloudEmailCodeResult>,
    ): Promise<DesktopHappyCloudEmailCodeResult> => {
        let response: Response;
        try {
            response = await input.fetch(new URL(path, HAPPY_CLOUD_IDENTITY_URL), {
                method: "POST",
                headers: { accept: "application/json", "content-type": "application/json" },
                body: JSON.stringify(body),
                redirect: "error",
            });
        } catch {
            return UNREACHABLE;
        }
        const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
        if (response.ok) return answered(json);
        const code = typeof json.code === "string" ? json.code : "failed";
        if (response.status === 429)
            return {
                ok: false,
                message: "Too many tries.",
                code: "rate_limited",
                retryAfter: retryAfterRead(response.headers.get("retry-after"), json.retryAfter),
            };
        switch (code) {
            case "invalid_email":
                return { ok: false, message: "That email address doesn't look right.", code };
            case "invalid_code":
                return { ok: false, message: "That code is wrong or has expired.", code };
            case "unavailable":
                return { ok: false, message: unavailable, code };
            case "unsupported_provider":
                return failure(json, "Signing in by email isn't available.");
            default:
                return failure(json, "Signing in didn't work.");
        }
    };

    /** Revokes a refresh token at the account API; nothing is held here to forget. */
    const revoke = async (refreshToken: string): Promise<void> => {
        // RFC 7009: the answer is always 200, and a failed revocation
        // still leaves the sign-in forgotten here.
        await input
            .fetch(new URL("revoke", HAPPY_CLOUD_API_URL), {
                method: "POST",
                headers: { "content-type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({ token: refreshToken, client_id: "happy" }).toString(),
                redirect: "error",
                credentials: "omit",
                signal: AbortSignal.timeout(15_000),
            })
            .catch(() => undefined);
    };

    /** Ends a sign-in here and revokes it at the account API. */
    const signOut = async (
        connectionId: string,
        reason: Parameters<ServerSessions["directSignOut"]>[1] = "signed_out",
    ): Promise<void> => {
        const refreshToken = input.sessions().directSignOut(connectionId, reason);
        if (refreshToken !== null) await revoke(refreshToken);
    };

    const serversRead: HappyCloud["serversRead"] = async (accountId) =>
        result(
            await accountsCall(accountId, "GET", "v1/servers", undefined, (status, json) => {
                if (status !== 200 || !Array.isArray(json.servers))
                    return failure(json, "Your servers couldn't be read.");
                // The directory response must belong to the account whose grant we used.
                const owner = accountId ? accounts?.session(accountId) : undefined;
                const profile = happyCloudProfileRead(json);
                if (accountId && (!owner || profile?.id !== accountId))
                    return failure({}, "Your servers couldn't be read.");
                const { images } = directory(accountId);
                images.clear();
                const servers = json.servers.flatMap((value) => {
                    const server = serverRead(value);
                    if (!server) return [];
                    seen(accountId)(server);
                    const url = imageUrlRead(value);
                    if (url !== undefined) images.set(server.id, url);
                    return [server];
                });
                return {
                    servers,
                    onboardingChat: json.onboarding_chat === true,
                    ...(owner
                        ? {
                              revision: owner.revision,
                              serverWaitlist:
                                  typeof json.server_waitlist === "boolean"
                                      ? json.server_waitlist
                                      : owner.stored.profile.serverWaitlist === true,
                          }
                        : {}),
                };
            }),
        );

    return {
        serverDisplayName(name, connectionId) {
            const owner = accounts
                ?.snapshot()
                .profiles.find((entry) => connectionId && entry.connections.includes(connectionId));
            for (const server of directory(owner?.id).known.values()) {
                if (server.name !== name) continue;
                // Keep untrusted labels to one line in native permission surfaces.
                return server.displayName.replace(/[\p{Cc}\p{Bidi_Control}]/gu, " ").trim() || name;
            }
            return name;
        },
        direct: {
            servers,
            serversUnreadable: () => unreadable,
            serversRecover(connectionIds) {
                listRecover(
                    connectionIds.flatMap((connectionId) => {
                        const name = happyCloudServerNameOf(connectionId);
                        // Only legacy and QR connections belong in the public list.
                        return name !== undefined && happyCloudConnectionId(name) === connectionId
                            ? [name]
                            : [];
                    }),
                );
                unreadable = false;
                listWrite();
            },
            ...(input.vault ? { vault: input.vault } : {}),
            refreshUrl: new URL("token", HAPPY_CLOUD_API_URL).href,
            refreshFetch: input.fetch,
            account: {
                connectionId: HAPPY_CLOUD_ACCOUNT_ID,
                serverUrl: HAPPY_CLOUD_API_URL,
                method: {
                    type: "oauth",
                    id: "happy-cloud",
                    name: "Happy Cloud",
                    authorizationUrl: new URL("authorize", HAPPY_CLOUD_IDENTITY_URL).href,
                    tokenUrl: new URL("token", HAPPY_CLOUD_IDENTITY_URL).href,
                    clientId: "happy",
                    scope: "openid",
                },
                ...(accounts
                    ? {
                          signInStart() {
                              const started = accounts.generation();
                              return (credential: OAuthCredential, valid: () => boolean) =>
                                  accounts.signIn(credential, started, valid);
                          },
                      }
                    : {}),
                // The identity provider answers the code with an identity
                // token, which the cluster trades for the account's session:
                // that session is what the sign-in holds.
                signInComplete: (signIn, callbackUrl) =>
                    completeOAuthSignIn(signIn, callbackUrl, {
                        fetch: async (url, init) => {
                            const identity = await input.fetch(url, init);
                            if (!identity.ok) return identity;
                            const json = (await identity.json().catch(() => ({}))) as Record<
                                string,
                                unknown
                            >;
                            const opened = await sessionOpen(json.id_token);
                            if (opened.status === 200)
                                return Response.json({ token_type: "Bearer", ...opened.json });
                            return Response.json(
                                {
                                    error:
                                        typeof opened.json.code === "string"
                                            ? opened.json.code
                                            : "invalid_token",
                                    error_description:
                                        typeof opened.json.error === "string"
                                            ? opened.json.error
                                            : "Signing in didn't work.",
                                },
                                { status: opened.status },
                            );
                        },
                    }),
            },
        },
        async accountRead(accountId) {
            return result(
                await accountsCall(accountId, "GET", "v1/me", undefined, (status, json) => {
                    if (accountId) {
                        const profile = happyCloudProfileRead(json);
                        return status === 200 && profile?.id === accountId
                            ? profile
                            : SIGN_IN_REQUIRED;
                    }
                    const account =
                        typeof json.account === "object" && json.account !== null
                            ? (json.account as Record<string, unknown>)
                            : undefined;
                    const email = typeof account?.email === "string" ? account.email : "";
                    if (status !== 200 || email === "")
                        return failure(json, "Your account couldn't be read.");
                    return {
                        email,
                        ...(typeof account?.name === "string" && account.name !== ""
                            ? { name: account.name }
                            : {}),
                    };
                }),
            );
        },
        async serversList(accountId) {
            const read = await serversRead(accountId);
            return read.ok ? { ok: true, value: read.value.servers } : read;
        },
        serversRead,
        async onboardingChatCall(call, accountId) {
            const base = (serverId: string) =>
                `v1/servers/${encodeURIComponent(serverId)}/onboarding-chat`;
            // One of the chat's own pictures: its type and bytes, or the status that refused it.
            if (call.kind === "media")
                return result(
                    await accountsCall(
                        accountId,
                        "GET",
                        `${base(call.serverId)}/media/${call.digest}`,
                        undefined,
                        (status, body) => ({ status, body: body as unknown }),
                        CHAT_MEDIA_TIMEOUT_MS,
                        "bytes",
                    ),
                );
            const request = ((): {
                readonly method: "GET" | "POST";
                readonly path: string;
                readonly body?: unknown;
                readonly timeoutMs: number;
                readonly context?: true;
            } => {
                switch (call.kind) {
                    case "create":
                        return {
                            method: "POST",
                            path: "v1/servers",
                            body: { onboarding_chat: true, idempotency_key: call.idempotencyKey },
                            timeoutMs: CHAT_TIMEOUT_MS,
                        };
                    case "read": {
                        const query = new URLSearchParams({ wait: String(call.wait) });
                        if (call.after !== undefined) query.set("after", call.after);
                        return {
                            method: "GET",
                            path: `${base(call.serverId)}?${query.toString()}`,
                            // The long poll's own wait, and then some.
                            timeoutMs: call.wait * 1000 + CHAT_TIMEOUT_MS,
                            context: true,
                        };
                    }
                    case "message":
                        return {
                            method: "POST",
                            path: `${base(call.serverId)}/messages`,
                            body: {
                                reply_to: call.replyTo,
                                ...("text" in call.content
                                    ? { text: call.content.text }
                                    : "optionId" in call.content
                                      ? { option_id: call.content.optionId }
                                      : { option_ids: call.content.optionIds }),
                                ...(call.after === undefined ? {} : { after: call.after }),
                            },
                            timeoutMs: CHAT_TIMEOUT_MS,
                        };
                    case "complete":
                        return {
                            method: "POST",
                            path: `${base(call.serverId)}/complete`,
                            timeoutMs: CHAT_TIMEOUT_MS,
                        };
                }
            })();
            // What the computer says about the person never holds up or fails the read.
            const context =
                request.context && call.kind === "read" && input.onboardingContext
                    ? await input.onboardingContext(call.appLanguage).catch((error: unknown) => {
                          console.error("[Happy Cloud] onboarding context unreadable.", error);
                          return undefined;
                      })
                    : undefined;
            const answered = await accountsCall(
                accountId,
                request.method,
                request.path,
                request.body,
                (status, json) => {
                    // A server the chat names is the account's, to connect by its ID.
                    if (status >= 200 && status < 300) serverSeen(json.server, seen(accountId));
                    return { status, body: json as unknown, unreadable: json === UNREADABLE };
                },
                request.timeoutMs,
                "json",
                context === undefined ? {} : { "Happy-Onboarding-Context": context },
            );
            // Every call that did not go through, for whoever reads this app's
            // output: what it was and how it failed, never a token or what was said.
            if ("ok" in answered)
                console.error(
                    `[Happy Cloud] onboarding chat ${call.kind} failed: ${answered.code}${
                        answered.code === "timed_out"
                            ? ` after ${String(request.timeoutMs)} ms`
                            : ""
                    }`,
                );
            else if (answered.status >= 300 || answered.unreadable) {
                const body = answered.body as Record<string, unknown>;
                const said = [body.code, body.error]
                    .filter((value) => typeof value === "string")
                    .map((value) => JSON.stringify(value))
                    .join(" ");
                console.error(
                    `[Happy Cloud] onboarding chat ${call.kind} answered HTTP ${String(
                        answered.status,
                    )}${said ? ` ${said}` : ""}${answered.unreadable ? " (body not JSON)" : ""}`,
                );
            }
            return result(
                "ok" in answered ? answered : { status: answered.status, body: answered.body },
            );
        },
        async availability(name, accountId) {
            return result(
                await accountsCall(
                    accountId,
                    "GET",
                    `v1/servers/availability?name=${encodeURIComponent(name)}`,
                    undefined,
                    (status, json): DesktopHappyCloudAvailability | Failure =>
                        status !== 200 || typeof json.available !== "boolean"
                            ? failure(json, "That name couldn't be checked.")
                            : json.available
                              ? { available: true }
                              : {
                                    available: false,
                                    reason:
                                        json.reason === "taken" || json.reason === "reserved"
                                            ? json.reason
                                            : "invalid",
                                },
                ),
            );
        },
        async serverCreate(name, idempotencyKey, accountId) {
            const body = { name, idempotency_key: idempotencyKey };
            return result(
                await accountsCall(accountId, "POST", "v1/servers", body, (status, json) =>
                    // 201 made it; 200 is the server this key, or this name, made before.
                    status === 201 || status === 200
                        ? (serverSeen(json.server, seen(accountId)) ??
                          failure(json, "The server couldn't be created."))
                        : failure(
                              json,
                              status === 409
                                  ? "That name is taken."
                                  : "The server couldn't be created.",
                          ),
                ),
            );
        },
        async serverJoin(name, code, accountId) {
            return result(
                await accountsCall(
                    accountId,
                    "POST",
                    "v1/servers/join",
                    { name, code },
                    (status, json) =>
                        status === 200
                            ? (serverSeen(json.server, seen(accountId)) ??
                              failure(json, "Joining didn't work."))
                            : failure(
                                  json,
                                  status === 404
                                      ? "No server has that name and invite code."
                                      : "Joining didn't work.",
                              ),
                ),
            );
        },
        async imageRead(serverId, accountId) {
            const url = directory(accountId).images.get(serverId);
            if (!url) return undefined;
            const image = await accountsCall(
                accountId,
                "GET",
                url,
                undefined,
                (status, body) => {
                    if (
                        status !== 200 ||
                        !(body.bytes instanceof Uint8Array) ||
                        typeof body.mime !== "string"
                    )
                        return undefined;
                    return `data:${body.mime};base64,${Buffer.from(body.bytes).toString("base64")}`;
                },
                CHAT_MEDIA_TIMEOUT_MS,
                "bytes",
            );
            return typeof image === "string" ? image : undefined;
        },
        async serverRemove(name, connectionId = happyCloudConnectionId(name)) {
            const signedOut = signOut(connectionId, "server_removed");
            if (connectionId !== happyCloudConnectionId(name)) {
                accounts?.serverRemove(connectionId);
                input.sessions().directChanged();
                return signedOut;
            }
            if (names.includes(name)) {
                names = names.filter((entry) => entry !== name);
                listWrite();
                input.sessions().directChanged();
            }
            await signedOut;
        },
        serverSignOut: (name, connectionId = happyCloudConnectionId(name), reason) =>
            signOut(connectionId, reason),
        accountSignOut() {
            void signOut(HAPPY_CLOUD_ACCOUNT_ID);
        },
        async passwordSignIn(login, password) {
            const started = accounts?.generation() ?? 0;
            let response: Response;
            try {
                response = await input.fetch(
                    new URL("v2/auth/password", HAPPY_CLOUD_IDENTITY_URL),
                    {
                        method: "POST",
                        headers: { accept: "application/json", "content-type": "application/json" },
                        body: JSON.stringify({ login, password }),
                        redirect: "error",
                    },
                );
            } catch {
                return UNREACHABLE;
            }
            const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
            if (response.status === 429) {
                const seconds = typeof json.retryAfter === "number" ? json.retryAfter : 60;
                const minutes = Math.max(1, Math.ceil(seconds / 60));
                return {
                    ok: false,
                    message: `Too many tries. Try again in ${String(minutes)} min.`,
                    code: "locked",
                };
            }
            if (response.status === 401)
                return {
                    ok: false,
                    message: "That login or password is wrong.",
                    code: "invalid_credentials",
                };
            if (!response.ok) return failure(json, "Signing in didn't work.");
            return accountSessionOpen(json.id_token, started);
        },
        emailCodeStart: (email) =>
            emailCall(
                "v2/auth/email/start",
                { email },
                "Happy Cloud couldn't send a code right now. Try again.",
                () => ({ ok: true }),
            ),
        emailCodeVerify: (email, code) => {
            const started = accounts?.generation() ?? 0;
            return emailCall(
                "v2/auth/email/verify",
                { email, code },
                "Happy Cloud couldn't check the code right now. Try again.",
                async (json) => {
                    const signedIn = await accountSessionOpen(json.id_token, started);
                    return signedIn.ok
                        ? {
                              ok: true,
                              ...(signedIn.accountId ? { accountId: signedIn.accountId } : {}),
                          }
                        : signedIn;
                },
            );
        },
        async invitePreview(token) {
            let response: Response;
            try {
                response = await input.fetch(new URL("v1/invites/preview", HAPPY_CLOUD_API_URL), {
                    method: "POST",
                    headers: { accept: "application/json", "content-type": "application/json" },
                    body: JSON.stringify({ token }),
                    credentials: "omit",
                    redirect: "error",
                });
            } catch {
                return { kind: "failed", message: UNREACHABLE.message };
            }
            const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
            if (response.status === 410) return inviteClosedRead(json);
            const invite = response.status === 200 ? invitePreviewRead(json) : undefined;
            if (invite) return { kind: "invite", invite };
            return {
                kind: "failed",
                message:
                    response.status >= 500
                        ? UNREACHABLE.message
                        : "Happy Cloud couldn't read this invitation.",
            };
        },
        async inviteAccept(token, accountId) {
            const answer = await accountsCall(
                accountId,
                "POST",
                "v1/invites/accept",
                { token },
                (status, json): HappyCloudInviteAcceptResult => {
                    if (status === 410) return inviteClosedRead(json);
                    if (
                        status === 403 &&
                        json.code === "email_mismatch" &&
                        typeof json.emailHint === "string"
                    )
                        return { kind: "emailMismatch", emailHint: json.emailHint };
                    const server =
                        status === 200 ? serverSeen(json.server, seen(accountId)) : undefined;
                    if (server)
                        return { kind: "joined", server: { id: server.id, name: server.name } };
                    return {
                        kind: "failed",
                        message:
                            status >= 500
                                ? UNREACHABLE.message
                                : "Happy Cloud couldn't accept this invitation.",
                    };
                },
                INVITE_ACCEPT_TIMEOUT_MS,
            );
            if (!("ok" in answer)) return answer;
            return answer.code === SIGN_IN_REQUIRED.code
                ? { kind: "signInRequired" }
                : { kind: "failed", message: answer.message };
        },
        async serverConnect(serverId, accountId) {
            const owner = directory(accountId);
            const server = owner.known.get(serverId);
            if (!server)
                return { ok: false, message: "That server isn't one of yours.", code: "not_found" };
            const issued = await accountsCall(
                accountId,
                "POST",
                `v1/servers/${encodeURIComponent(server.id)}/token`,
                undefined,
                (status, json): OAuthCredential | Failure =>
                    status === 200 || status === 201
                        ? (serverTokenRead(json, server.url) ??
                          failure(json, "The server's sign-in couldn't be read."))
                        : failure(json, "Happy Cloud couldn't sign you in to this server."),
            );
            if ("ok" in issued) return issued;
            if (accountId) {
                if (directory(accountId) !== owner) {
                    if (issued.refreshToken) void revoke(issued.refreshToken);
                    return SIGN_IN_REQUIRED;
                }
                if (!tokenForServer(issued.accessToken, server.url))
                    return {
                        ok: false,
                        message: "This sign-in is for a different server.",
                        code: "audience_mismatch",
                    };
                return serverHold(server.name, issued, { accountId, server });
            }
            // A single-use host has no durable account directory.
            if (!server.onboardingChatOpen) void signOut(HAPPY_CLOUD_ACCOUNT_ID);
            return serverHold(server.name, issued);
        },
        serverTokenHold(name, token) {
            const issued = happyCloudServerNameValid(name)
                ? serverTokenRead(token, happyCloudServerUrl(name))
                : undefined;
            if (!issued)
                return {
                    ok: false,
                    message: "The server's sign-in couldn't be read.",
                    code: "failed",
                };
            return serverHold(name, issued);
        },
    };
}

const INVITE_CLOSED_CODES: readonly HappyCloudInviteClosedCode[] = [
    "invalid",
    "expired",
    "revoked",
    "exhausted",
    "accepted",
];
/** The longest picture an invitation may carry inline, as a `data:` URL. */
const INVITE_IMAGE_LENGTH_MAX = 2 * 1024 * 1024;

/** Why Happy Cloud will not take an invitation; a reason it does not name reads as invalid. */
function inviteClosedRead(json: Record<string, unknown>): {
    readonly kind: "closed";
    readonly code: HappyCloudInviteClosedCode;
    readonly detail: string;
} {
    return {
        kind: "closed",
        code: INVITE_CLOSED_CODES.find((code) => code === json.code) ?? "invalid",
        detail:
            typeof json.error === "string" && json.error !== ""
                ? json.error
                : "This invitation can't be used.",
    };
}

/**
 * An invitation as the account API describes it, or nothing for an answer
 * that is not one. A picture is taken only as inline image data: this answer
 * needs no account, so nothing in it is ever fetched.
 */
function invitePreviewRead(json: Record<string, unknown>): HappyCloudInvitePreview | undefined {
    const text = (value: unknown): string | undefined =>
        typeof value === "string" && value.trim() !== "" ? value : undefined;
    const image = (value: unknown): string | undefined =>
        typeof value === "string" &&
        value.length <= INVITE_IMAGE_LENGTH_MAX &&
        /^data:image\/(?:png|jpeg|webp|gif);base64,/u.test(value)
            ? value
            : undefined;
    const record = (value: unknown): Record<string, unknown> | undefined =>
        typeof value === "object" && value !== null
            ? (value as Record<string, unknown>)
            : undefined;
    const server = record(json.server);
    const roleName = text(json.roleName);
    if (
        typeof server?.name !== "string" ||
        !happyCloudServerNameValid(server.name) ||
        roleName === undefined ||
        typeof json.expiresAt !== "string" ||
        Number.isNaN(Date.parse(json.expiresAt))
    )
        return undefined;
    const displayName = text(server.displayName);
    const serverImage = image(server.image);
    const inviter = record(json.inviter);
    const inviterName = text(inviter?.name);
    const inviterImage = image(inviter?.image);
    return {
        server: {
            name: server.name,
            ...(displayName === undefined ? {} : { displayName }),
            ...(serverImage === undefined ? {} : { image: serverImage }),
        },
        ...(inviter
            ? {
                  inviter: {
                      ...(inviterName === undefined ? {} : { name: inviterName }),
                      ...(inviterImage === undefined ? {} : { image: inviterImage }),
                  },
              }
            : {}),
        roleName,
        expiresAt: json.expiresAt,
    };
}

/**
 * Seconds until the identity provider takes another try: its `Retry-After`
 * header, else the body's `retryAfter`, else a minute.
 */
function retryAfterRead(header: string | null, body: unknown): number {
    const seconds = header !== null && /^\d+$/u.test(header.trim()) ? Number(header) : body;
    return typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0
        ? Math.ceil(seconds)
        : 60;
}

/** The names listed, none when there is no list yet, or `undefined` when it cannot be read. */
function listRead(path: string): string[] | undefined {
    try {
        const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
        return Array.isArray(parsed)
            ? parsed.filter(
                  (name): name is string =>
                      typeof name === "string" && happyCloudServerNameValid(name),
              )
            : undefined;
    } catch (error) {
        return (error as NodeJS.ErrnoException).code === "ENOENT" ? [] : undefined;
    }
}

function serverRead(value: unknown): HappyCloudServer | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const server = value as Record<string, unknown>;
    if (
        typeof server.id !== "string" ||
        typeof server.name !== "string" ||
        !happyCloudServerNameValid(server.name)
    )
        return undefined;
    const image = server.image as Record<string, unknown> | null | undefined;
    return {
        id: server.id,
        name: server.name,
        displayName:
            typeof server.displayName === "string" && server.displayName.trim() !== ""
                ? server.displayName
                : server.name,
        // The address is this build's, from the name: never one the API hands over.
        url: happyCloudServerUrl(server.name),
        ...(typeof image?.thumbhash === "string" ? { image: { thumbhash: image.thumbhash } } : {}),
        ...(server.onboarding_chat_open === true ? { onboardingChatOpen: true as const } : {}),
        ...(server.private === true ? { private: true as const } : {}),
    };
}

function serverSeen(
    value: unknown,
    seen: (server: HappyCloudServer) => HappyCloudServer,
): HappyCloudServer | undefined {
    const server = serverRead(value);
    return server ? seen(server) : undefined;
}

/**
 * The server tokens the account API issued for `serverUrl`. They refresh at
 * the account API with no account token, for that server alone.
 */
function serverTokenRead(
    json: Record<string, unknown>,
    serverUrl: string,
): OAuthCredential | undefined {
    if (typeof json.access_token !== "string" || json.access_token === "") return undefined;
    return {
        accessToken: json.access_token,
        expiresAt:
            typeof json.expires_in === "number" && json.expires_in > 0
                ? Date.now() + json.expires_in * 1000
                : null,
        refreshToken:
            typeof json.refresh_token === "string" && json.refresh_token !== ""
                ? json.refresh_token
                : null,
        refreshUrl: new URL("token", HAPPY_CLOUD_API_URL).href,
        clientId: "happy",
        resource: serverUrl,
        serverUrl,
    };
}

/** A server's picture address, only when it is on the account API's origin the token belongs to. */
function imageUrlRead(value: unknown): string | undefined {
    const image = (value as { readonly image?: { readonly url?: unknown } | null }).image;
    if (typeof image?.url !== "string") return undefined;
    try {
        const url = new URL(image.url, HAPPY_CLOUD_API_URL);
        return url.origin === new URL(HAPPY_CLOUD_API_URL).origin ? url.href : undefined;
    } catch {
        return undefined;
    }
}

/**
 * Whether a server's access token names exactly `serverUrl` as an audience
 * (`aud`, one address or a list that may name others too). It is not verified
 * here; the server verifies it, and this only keeps tokens issued for another
 * server from being held as this one's.
 */
function tokenForServer(token: string, serverUrl: string): boolean {
    try {
        const claims = JSON.parse(
            Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"),
        ) as { readonly aud?: unknown };
        const audiences = typeof claims.aud === "string" ? [claims.aud] : claims.aud;
        return Array.isArray(audiences) && audiences.includes(serverUrl);
    } catch {
        return false;
    }
}

/**
 * Whether an identity token was issued to this app (`aud` names `happy`).
 * It is not verified here; the cluster verifies it, and this only keeps a
 * token meant for another app from being sent on.
 */
function identityTokenForApp(token: string): boolean {
    try {
        const claims = JSON.parse(
            Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"),
        ) as { readonly aud?: unknown };
        const audiences = typeof claims.aud === "string" ? [claims.aud] : claims.aud;
        return Array.isArray(audiences) && audiences.includes("happy");
    } catch {
        return false;
    }
}

/** Why the window's own onboarding chat call was refused here: final, never tried again. */
export const HAPPY_CLOUD_ONBOARDING_CHAT_INVALID = "invalid_request";

/**
 * A create's idempotency key as the account API takes it: 16 to 128 of
 * `[A-Za-z0-9_-]`. The window sends a UUID v4.
 */
export function happyCloudIdempotencyKeyValid(value: unknown): value is string {
    return typeof value === "string" && /^[\w-]{16,128}$/u.test(value);
}

/**
 * An onboarding chat call as the window sent it, checked before anything is
 * asked of the account API, or why it was refused. The server's ID is a
 * plain ID; the agent's message IDs, the cursor and option IDs are the
 * server's own, so only their size and control characters are checked; text
 * is held to a bound far above what the chat takes, which says so itself.
 */
export function happyCloudOnboardingChatCallRead(
    value: unknown,
):
    | { readonly ok: true; readonly call: DesktopHappyCloudOnboardingChatCall }
    | { readonly ok: false; readonly message: string } {
    try {
        return { ok: true, call: callRead(value) };
    } catch (error) {
        return {
            ok: false,
            message: error instanceof Error ? error.message : "Happy sent the chat a bad call.",
        };
    }
}

function callRead(value: unknown): DesktopHappyCloudOnboardingChatCall {
    const call = (typeof value === "object" && value !== null ? value : {}) as Record<
        string,
        unknown
    >;
    const id = (field: unknown): string => {
        if (typeof field !== "string" || !/^[\w.:-]{1,128}$/u.test(field))
            throw new Error("Happy asked the onboarding chat with an invalid ID.");
        return field;
    };
    // One line, as the server writes it: any characters but control ones.
    const token = (field: unknown): string => {
        // eslint-disable-next-line no-control-regex -- control characters are exactly what is refused
        if (typeof field !== "string" || !/^[^\u0000-\u001f\u007f]{1,256}$/u.test(field))
            throw new Error("Happy asked the onboarding chat with an invalid reference.");
        return field;
    };
    const after = call.after === undefined ? {} : { after: token(call.after) };
    switch (call.kind) {
        case "create":
            if (!happyCloudIdempotencyKeyValid(call.idempotencyKey))
                throw new Error("Happy asked to create a server with an invalid key.");
            return { kind: "create", idempotencyKey: call.idempotencyKey };
        case "read": {
            const wait = typeof call.wait === "number" ? Math.trunc(call.wait) : NaN;
            if (!(wait >= 0 && wait <= 25))
                throw new Error("Happy asked the onboarding chat to wait too long.");
            // The window's language, as a BCP 47 tag.
            const appLanguage =
                call.appLanguage === undefined
                    ? {}
                    : typeof call.appLanguage === "string" &&
                        /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8}){0,6}$/u.test(call.appLanguage) &&
                        call.appLanguage.length <= 64
                      ? { appLanguage: call.appLanguage }
                      : (() => {
                            throw new Error(
                                "Happy asked the onboarding chat in an invalid language.",
                            );
                        })();
            return { kind: "read", serverId: id(call.serverId), wait, ...after, ...appLanguage };
        }
        case "message": {
            const content = (call.content ?? {}) as Record<string, unknown>;
            let read:
                | { readonly text: string }
                | { readonly optionId: string }
                | { readonly optionIds: readonly string[] };
            if (typeof content.text === "string" && content.text.length <= 65_536)
                read = { text: content.text };
            else if (content.optionId !== undefined) read = { optionId: token(content.optionId) };
            else if (
                Array.isArray(content.optionIds) &&
                content.optionIds.length >= 1 &&
                content.optionIds.length <= 8
            ) {
                const optionIds = content.optionIds.map(token);
                if (new Set(optionIds).size !== optionIds.length)
                    throw new Error("Happy sent the onboarding chat the same option twice.");
                read = { optionIds };
            } else throw new Error("Happy sent the onboarding chat an invalid answer.");
            return {
                kind: "message",
                serverId: id(call.serverId),
                replyTo: token(call.replyTo),
                content: read,
                ...after,
            };
        }
        case "complete":
            return { kind: "complete", serverId: id(call.serverId) };
        case "media":
            if (typeof call.digest !== "string" || !/^[0-9a-f]{64}$/u.test(call.digest))
                throw new Error("Happy asked the onboarding chat for an invalid picture.");
            return { kind: "media", serverId: id(call.serverId), digest: call.digest };
        default:
            throw new Error("Happy asked the onboarding chat for something it doesn't do.");
    }
}
