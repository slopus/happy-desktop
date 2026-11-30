import { createHash, randomBytes } from "node:crypto";
import { request } from "node:http";
import { pipeline } from "node:stream";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

const root = fileURLToPath(new URL("../../packages/happy-desktop-web", import.meta.url));
const nonce = () => randomBytes(32).toString("base64url");
const SESSION = "happy_onboarding_session";
const ATTEMPT = "happy_onboarding_attempt";
const cookie = (name, value, age) =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const readCookie = (req, name) =>
    req.headers.cookie
        ?.split(/;\s*/u)
        .find((c) => c.startsWith(`${name}=`))
        ?.slice(name.length + 1);

function reply(res, status, body, headers = {}) {
    res.writeHead(status, {
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
        "content-type": "application/json",
        ...headers,
    });
    res.end(body === undefined ? undefined : JSON.stringify(body));
}

function tokenEndpoints(origin) {
    const exchange = async (fields) => {
        const result = await fetch(new URL("/token", origin), {
            method: "POST",
            body: new URLSearchParams({ client_id: "happy", ...fields }),
            redirect: "error",
            signal: AbortSignal.timeout(10_000),
        });
        if (!result.ok) return undefined;
        const tokens = await result.json();
        if (typeof tokens.access_token !== "string" || typeof tokens.refresh_token !== "string")
            return undefined;
        return { access: tokens.access_token, refresh: tokens.refresh_token };
    };
    return { authorize: new URL("/authorize", origin), exchange };
}

/** Streams HTTP, including SSE and artifact responses, to the fixed local cluster. */
function clusterForward(req, res, api, url, token) {
    const headers = { ...req.headers, host: api.host, authorization: `Bearer ${token}` };
    for (const key of ["cookie", "connection", "upgrade", "proxy-authorization"])
        delete headers[key];
    const upstream = request(
        api,
        { path: `${url.pathname}${url.search}`, method: req.method, headers },
        (response) => {
            const safe = { ...response.headers };
            delete safe["set-cookie"];
            res.writeHead(response.statusCode ?? 502, safe);
            // Propagate premature upstream EOF to the browser so SSE can reconnect.
            // Pipeline also handles the normal case where the browser closes first.
            pipeline(response, res, () => {});
        },
    );
    upstream.on("error", () => {
        if (res.headersSent) res.destroy();
        else reply(res, 502, { error: "Local cluster unavailable" });
    });
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
}

export async function webStart({
    smoke = false,
    port = 4173,
    clusterPort = 18240,
    authPort = clusterPort + 1,
} = {}) {
    const loopback = (port) => {
        if (!Number.isInteger(port) || port < 1 || port > 65535)
            throw new Error("Expected a loopback port number.");
        return new URL(`http://127.0.0.1:${port}`);
    };
    const base = loopback(port);
    const api = loopback(clusterPort);
    const auth = tokenEndpoints(loopback(authPort));
    const callback = new URL("/auth/callback", base).href;
    const attempts = new Map();
    const sessions = new Map();
    const serve = async (req, res, next) => {
        const url = new URL(req.url, base);
        if (req.headers.host !== base.host || url.origin !== base.origin) return reply(res, 403);
        const method = req.method;
        const sessionId = readCookie(req, SESSION);
        const session = sessions.get(sessionId);
        if (url.pathname === "/auth/session" && method === "GET")
            return reply(res, 200, { signedIn: Boolean(session) });
        if (!url.pathname.startsWith("/auth/") && !url.pathname.startsWith("/v0/")) return next();
        // The smoke build has no path to a live API or identity provider.
        if (smoke) return reply(res, 404);
        if (!["GET", "HEAD"].includes(method) && req.headers.origin !== base.origin)
            return reply(res, 403);
        if (url.pathname === "/auth/login" && method === "GET") {
            const now = Date.now();
            for (const [key, attempt] of attempts) if (attempt.until <= now) attempts.delete(key);
            attempts.delete(readCookie(req, ATTEMPT));
            const state = nonce();
            const verifier = nonce();
            const returnTo = URL.parse(url.searchParams.get("return") ?? "/", base);
            const back = returnTo?.origin === base.origin ? returnTo.href : base.href;
            attempts.set(state, { verifier, back, until: now + 300_000 });
            const authorize = new URL(auth.authorize);
            authorize.search = new URLSearchParams({
                client_id: "happy",
                response_type: "code",
                scope: "happy",
                state,
                redirect_uri: callback,
                code_challenge_method: "S256",
                code_challenge: createHash("sha256").update(verifier).digest("base64url"),
            });
            return reply(res, 303, undefined, {
                location: authorize.href,
                "set-cookie": cookie(ATTEMPT, state, 300),
            });
        }
        if (url.pathname === "/auth/callback" && method === "GET") {
            const state = url.searchParams.get("state");
            const code = url.searchParams.get("code");
            if (!state || !code || state !== readCookie(req, ATTEMPT))
                return reply(res, 400, { error: "Sign-in state did not match." });
            const attempt = attempts.get(state);
            attempts.delete(state);
            if (!attempt || attempt.until <= Date.now())
                return reply(res, 400, { error: "Sign-in attempt expired." });
            const tokens = await auth.exchange({
                grant_type: "authorization_code",
                code,
                code_verifier: attempt.verifier,
                redirect_uri: callback,
            });
            if (!tokens) return reply(res, 401, { error: "Dev sign-in refused the code." });
            sessions.delete(sessionId);
            const id = nonce();
            sessions.set(id, { tokens });
            return reply(res, 303, undefined, {
                location: attempt.back,
                "set-cookie": [cookie(ATTEMPT, "", 0), cookie(SESSION, id, 28_800)],
            });
        }
        if (url.pathname === "/auth/logout" && method === "POST") {
            sessions.delete(sessionId);
            return reply(res, 200, { next: "/" }, { "set-cookie": cookie(SESSION, "", 0) });
        }
        if (url.pathname === "/auth/refresh" && method === "POST") {
            if (!session) return reply(res, 401);
            session.refreshing ??= auth.exchange({
                grant_type: "refresh_token",
                refresh_token: session.tokens.refresh,
            });
            try {
                const tokens = await session.refreshing;
                if (!tokens) {
                    sessions.delete(sessionId);
                    return reply(res, 401);
                }
                session.tokens = tokens;
                return reply(res, 204);
            } finally {
                session.refreshing = undefined;
            }
        }
        if (!url.pathname.startsWith("/v0/")) return reply(res, 404);
        if (!session) return reply(res, 401);
        return clusterForward(req, res, api, url, session.tokens.access);
    };
    process.env.HAPPY_TARGET = "cloud-web";
    const server = await preview({
        root,
        build: { outDir: "dist/cloud-web" },
        preview: { host: base.hostname, port, strictPort: true },
        plugins: [
            {
                name: "onboarding-video-loopback",
                configurePreviewServer(vite) {
                    vite.middlewares.use((req, res, next) => {
                        void serve(req, res, next).catch(() => {
                            if (res.headersSent) res.destroy();
                            else reply(res, 502, { error: "Local sign-in or forwarding failed" });
                        });
                    });
                },
            },
        ],
    });
    return { url: base.href, close: () => server.close() };
}
