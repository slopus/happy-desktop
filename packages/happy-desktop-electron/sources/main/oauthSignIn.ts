/**
 * OAuth authorization code sign-in with PKCE for native apps (RFC 8252).
 *
 * These functions talk only to the authorization server a method names. The
 * daemon that advertised the method is not trusted with credentials: it never
 * sees the code, the verifier, or a refresh token, and a refresh token is only
 * ever sent to the refresh URL recorded when it was issued. The token and
 * refresh URLs must share the authorization URL's origin, so a code goes only
 * to the server that issued it, and an access token is returned only when its
 * `aud` names the server being signed in to, so a server that copied another
 * deployment's method never receives that deployment's token.
 */

import { type Static, Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { signInAnswerRead, type SignInAnswer } from "../shared/serverRemoteAuthorization";

const urlSchema = Type.String({ minLength: 1, maxLength: 2048 });

/**
 * A sign-in completed with the OAuth authorization code flow and PKCE.
 *
 * The client talks to these endpoints directly. The daemon never receives the
 * authorization code, the PKCE verifier, or a refresh token.
 */
const oauthAuthenticationMethodSchema = Type.Object({
    type: Type.Literal("oauth"),
    /** Stable method identity, such as `"jwt"`. */
    id: Type.String({ minLength: 1 }),
    /** Human-readable method name for display. */
    name: Type.String({ minLength: 1, maxLength: 64 }),
    /** The authorization endpoint, opened in the system browser. */
    authorizationUrl: urlSchema,
    /** Where the authorization code is exchanged for tokens. */
    tokenUrl: urlSchema,
    /** Where a refresh token is exchanged; absent when refresh is unavailable. */
    refreshUrl: Type.Optional(urlSchema),
    /** The public OAuth client identifier. */
    clientId: Type.String({ minLength: 1, maxLength: 256 }),
    /** The space-separated scope requested during authorization. */
    scope: Type.Optional(Type.String({ minLength: 1, maxLength: 1024 })),
    /**
     * The RFC 8707 resource indicator sent on the authorization, token, and refresh requests;
     * absent when the deployment configures none.
     */
    resource: Type.Optional(urlSchema),
});
export type OAuthAuthenticationMethod = Static<typeof oauthAuthenticationMethodSchema>;

/** A successful OAuth token endpoint response (RFC 6749 section 5.1). */
const oauthTokenResponseSchema = Type.Object({
    access_token: Type.String({ minLength: 1, maxLength: 16_384 }),
    token_type: Type.String({ pattern: "^[Bb][Ee][Aa][Rr][Ee][Rr]$" }),
    expires_in: Type.Optional(Type.Number({ minimum: 0 })),
    refresh_token: Type.Optional(Type.String({ minLength: 1, maxLength: 16_384 })),
});

/** An OAuth error response (RFC 6749 section 5.2) or authorization error redirect. */
const oauthErrorResponseSchema = Type.Object({
    error: Type.String({ minLength: 1, maxLength: 256 }),
    error_description: Type.Optional(Type.String({ maxLength: 2048 })),
});

/**
 * A failed OAuth sign-in or refresh.
 *
 * `code` is the authorization server's OAuth error, such as `invalid_grant`, or
 * one of this module's own: `state_mismatch`, `invalid_response`, `unreadable_response`, `insecure_url`,
 * `audience_mismatch`, `refresh_unavailable`, and `network_error`.
 */
export class HappyAgentOAuthError extends Error {
    readonly code: string;

    constructor(
        code: string,
        message: string,
        /** The token endpoint's answer, when it gave one. */
        readonly answer?: SignInAnswer,
    ) {
        super(message);
        this.name = "HappyAgentOAuthError";
        this.code = code;
    }
}

/**
 * Whether the token endpoint itself refused the refresh token, which is the
 * only answer that ends a sign-in. A gateway or rate limiter may answer JSON
 * with the same error field, so the status must be one OAuth refuses with.
 */
export function oauthRefreshRefused(error: unknown): boolean {
    return (
        error instanceof HappyAgentOAuthError &&
        error.code === "invalid_grant" &&
        (error.answer?.status === 400 || error.answer?.status === 401)
    );
}

/**
 * A sign-in in progress. Keep it in memory until the redirect arrives. It is
 * frozen, with its own frozen copy of the method, so the endpoints checked at
 * the start are the ones used at the end.
 */
export interface OAuthSignIn {
    /** Open this in the system browser. */
    readonly url: string;
    /** The authorization server's host, to show the person where they are signing in. */
    readonly host: string;
    readonly redirectUri: string;
    readonly state: string;
    readonly codeVerifier: string;
    readonly method: OAuthAuthenticationMethod;
    /** The server the token is for; its access token must name it in `aud`. */
    readonly serverUrl: string;
}

/** Tokens from a completed sign-in or refresh. Keeping them only in memory is supported. */
export interface OAuthCredential {
    /** The bearer token for the daemon. */
    readonly accessToken: string;
    /** When the access token expires, in epoch milliseconds, when the server said. */
    readonly expiresAt: number | null;
    /** The refresh token, or `null` when refresh is unavailable. */
    readonly refreshToken: string | null;
    /** The refresh URL recorded at sign-in; refresh tokens go nowhere else. */
    readonly refreshUrl: string | null;
    readonly clientId: string;
    /**
     * The RFC 8707 resource recorded at sign-in and sent again on refresh. Absent or `null`
     * when the method named none, including for credentials stored by older versions.
     */
    readonly resource?: string | null;
    /** The server recorded at sign-in; every refreshed token must name it in `aud` too. */
    readonly serverUrl: string;
}

export interface OAuthRequestOptions {
    /** The `fetch` for the authorization server. Defaults to the global one. */
    readonly fetch?: typeof globalThis.fetch;
    readonly signal?: AbortSignal;
}

/**
 * Start a sign-in: generate state and PKCE, and build the authorization URL.
 *
 * `serverUrl` is the server the person is signing in to, such as the URL from
 * a server link; the access token is accepted only when its `aud` names it.
 */
export async function beginOAuthSignIn(
    method: OAuthAuthenticationMethod,
    options: { readonly redirectUri: string; readonly serverUrl: string },
): Promise<OAuthSignIn> {
    if (!Value.Check(oauthAuthenticationMethodSchema, method)) {
        throw new HappyAgentOAuthError("invalid_response", "The sign-in method is not valid.");
    }
    method = Object.freeze({ ...method });
    const authorizationUrl = oneOriginAuthorizationUrl(method);
    secureUrl(options.serverUrl);
    if (method.resource !== undefined) resourceIndicator(method.resource);
    const redirect = new URL(options.redirectUri);
    if (redirect.hash !== "") {
        throw new HappyAgentOAuthError(
            "insecure_url",
            "The redirect URI must not have a fragment.",
        );
    }
    const state = randomBase64Url(16);
    const codeVerifier = randomBase64Url(32);
    const challenge = base64Url(
        new Uint8Array(
            await globalThis.crypto.subtle.digest(
                "SHA-256",
                new TextEncoder().encode(codeVerifier),
            ),
        ),
    );
    const parameters = {
        response_type: "code",
        client_id: method.clientId,
        redirect_uri: options.redirectUri,
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
        ...(method.scope === undefined ? {} : { scope: method.scope }),
        ...(method.resource === undefined ? {} : { resource: method.resource }),
    };
    for (const [name, value] of Object.entries(parameters)) {
        authorizationUrl.searchParams.set(name, value);
    }
    return Object.freeze({
        codeVerifier,
        host: authorizationUrl.host,
        method,
        redirectUri: options.redirectUri,
        serverUrl: options.serverUrl,
        state,
        url: authorizationUrl.toString(),
    });
}

/** Finish a sign-in from the redirect it produced, exchanging the code at the method's token URL. */
export async function completeOAuthSignIn(
    signIn: OAuthSignIn,
    callbackUrl: string | URL,
    options: OAuthRequestOptions = {},
): Promise<OAuthCredential> {
    // A backstop for an attempt that was not built by `beginOAuthSignIn`: the
    // code still goes only to the origin the person was sent to sign in at.
    if (oneOriginAuthorizationUrl(signIn.method).origin !== new URL(signIn.url).origin) {
        throw differentSite();
    }
    const parameters = new URL(callbackUrl.toString()).searchParams;
    if (parameters.get("state") !== signIn.state) {
        throw new HappyAgentOAuthError(
            "state_mismatch",
            "The sign-in result does not match this sign-in attempt.",
        );
    }
    const error = parameters.get("error");
    if (error !== null) {
        throw new HappyAgentOAuthError(
            error,
            parameters.get("error_description") ?? "The sign-in was not completed.",
        );
    }
    const code = parameters.get("code");
    if (code === null || code.length === 0) {
        throw new HappyAgentOAuthError(
            "invalid_response",
            "The sign-in result does not contain an authorization code.",
        );
    }
    return await requestTokens(
        signIn.method.tokenUrl,
        {
            grant_type: "authorization_code",
            code,
            redirect_uri: signIn.redirectUri,
            client_id: signIn.method.clientId,
            code_verifier: signIn.codeVerifier,
            ...(signIn.method.resource === undefined ? {} : { resource: signIn.method.resource }),
        },
        {
            clientId: signIn.method.clientId,
            refreshToken: null,
            refreshUrl: signIn.method.refreshUrl ?? null,
            resource: signIn.method.resource ?? null,
            serverUrl: signIn.serverUrl,
        },
        options,
    );
}

/** Exchange the credential's refresh token at the refresh URL recorded when it was issued. */
export async function refreshOAuthCredential(
    credential: OAuthCredential,
    options: OAuthRequestOptions = {},
): Promise<OAuthCredential> {
    if (credential.refreshToken === null || credential.refreshUrl === null) {
        throw new HappyAgentOAuthError(
            "refresh_unavailable",
            "This sign-in cannot be refreshed. Sign in again.",
        );
    }
    return await requestTokens(
        credential.refreshUrl,
        {
            grant_type: "refresh_token",
            refresh_token: credential.refreshToken,
            client_id: credential.clientId,
            ...(credential.resource == null ? {} : { resource: credential.resource }),
        },
        {
            clientId: credential.clientId,
            refreshToken: credential.refreshToken,
            refreshUrl: credential.refreshUrl,
            resource: credential.resource ?? null,
            serverUrl: credential.serverUrl,
        },
        options,
    );
}

async function requestTokens(
    url: string,
    form: Record<string, string>,
    previous: {
        readonly clientId: string;
        readonly refreshToken: string | null;
        readonly refreshUrl: string | null;
        readonly resource: string | null;
        readonly serverUrl: string;
    },
    options: OAuthRequestOptions,
): Promise<OAuthCredential> {
    const fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
    let response: Response;
    try {
        response = await fetch(secureUrl(url), {
            method: "POST",
            headers: {
                accept: "application/json",
                "content-type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams(form).toString(),
            redirect: "error",
            signal: options.signal ?? null,
        });
    } catch (error: unknown) {
        if (options.signal?.aborted === true) throw error;
        throw new HappyAgentOAuthError("network_error", "The sign-in server could not be reached.");
    }
    const answer = signInAnswerRead(response.status, (name) => response.headers.get(name));
    let body: unknown;
    let invalid = "invalid_response";
    try {
        body = await response.json();
    } catch {
        // Cut short, or not the sign-in server's words at all, such as a
        // network's own page.
        invalid = "unreadable_response";
    }
    if (!response.ok) {
        if (Value.Check(oauthErrorResponseSchema, body)) {
            throw new HappyAgentOAuthError(
                body.error,
                body.error_description ?? "The sign-in server rejected the request.",
                answer,
            );
        }
        throw new HappyAgentOAuthError(
            invalid,
            `The sign-in server answered ${String(response.status)}.`,
            answer,
        );
    }
    if (!Value.Check(oauthTokenResponseSchema, body)) {
        throw new HappyAgentOAuthError(
            invalid,
            "The sign-in server returned an invalid token response.",
            answer,
        );
    }
    if (!tokenNamesServer(body.access_token, previous.serverUrl)) {
        throw new HappyAgentOAuthError(
            "audience_mismatch",
            "This sign-in is for a different server.",
            answer,
        );
    }
    return {
        accessToken: body.access_token,
        clientId: previous.clientId,
        expiresAt: body.expires_in === undefined ? null : Date.now() + body.expires_in * 1_000,
        refreshToken: body.refresh_token ?? previous.refreshToken,
        refreshUrl: previous.refreshUrl,
        ...(previous.resource === null ? {} : { resource: previous.resource }),
        serverUrl: previous.serverUrl,
    };
}

/**
 * Whether a JWT access token's `aud` names the server: an absolute URL with its
 * origin whose path, with a trailing `/` added when missing, equals the
 * server's. The token is not verified; only a genuine token is worth stealing,
 * and its genuine `aud` names the server it was issued for.
 */
function tokenNamesServer(token: string, serverUrl: string): boolean {
    let claims: unknown;
    try {
        const payload = token.split(".")[1] ?? "";
        const binary = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
        const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        claims = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
        return false;
    }
    if (!Value.Check(accessTokenAudienceSchema, claims)) return false;
    const server = new URL(serverUrl);
    const audiences = typeof claims.aud === "string" ? [claims.aud] : claims.aud;
    return audiences.some((audience) => {
        let url: URL;
        try {
            url = new URL(audience);
        } catch {
            return false;
        }
        return (
            url.origin === server.origin && withSlash(url.pathname) === withSlash(server.pathname)
        );
    });
}

const accessTokenAudienceSchema = Type.Object({
    aud: Type.Union([Type.String(), Type.Array(Type.String())]),
});

function withSlash(path: string): string {
    return path.endsWith("/") ? path : `${path}/`;
}

/** The method's authorization URL, after checking its token and refresh URLs share its origin. */
function oneOriginAuthorizationUrl(method: OAuthAuthenticationMethod): URL {
    const authorizationUrl = secureUrl(method.authorizationUrl);
    for (const url of [method.tokenUrl, method.refreshUrl]) {
        if (url !== undefined && secureUrl(url).origin !== authorizationUrl.origin) {
            throw differentSite();
        }
    }
    return authorizationUrl;
}

function differentSite(): HappyAgentOAuthError {
    return new HappyAgentOAuthError(
        "insecure_url",
        "This server's sign-in settings would send your sign-in to a different site, so they can't be used.",
    );
}

/** Credentials only travel over https, or plain http to this machine. */
function secureUrl(value: string): URL {
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        throw new HappyAgentOAuthError("insecure_url", "A sign-in URL is not valid.");
    }
    const loopback =
        url.hostname === "localhost" ||
        url.hostname === "[::1]" ||
        /^127(?:\.\d{1,3}){3}$/u.test(url.hostname);
    if (
        (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
        url.username !== "" ||
        url.password !== "" ||
        url.hash !== ""
    ) {
        throw new HappyAgentOAuthError(
            "insecure_url",
            "Sign-in URLs must use https, or http only on this machine.",
        );
    }
    return url;
}

/** An RFC 8707 resource indicator: an absolute URI without a fragment. */
function resourceIndicator(value: string): void {
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        throw new HappyAgentOAuthError("invalid_response", "The sign-in resource is not valid.");
    }
    if (url.hash !== "" || value.includes("#")) {
        throw new HappyAgentOAuthError(
            "invalid_response",
            "The sign-in resource must not have a fragment.",
        );
    }
}

function randomBase64Url(bytes: number): string {
    return base64Url(globalThis.crypto.getRandomValues(new Uint8Array(bytes)));
}

function base64Url(bytes: Uint8Array): string {
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}
