import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { HAPPY_CLOUD_API_URL, HAPPY_CLOUD_IDENTITY_URL } from "../shared/happyCloud";
import { happyCloudAccountsCreate } from "./happyCloudAccounts";
import { happyCloudVaultCreate, type HappyCloudStoredSession } from "./happyCloudVault";
import type { OAuthCredential } from "./oauthSignIn";
import { serverSessionsCreate } from "./serverSessions";
import { signInLogCreate, signInLossesCreate, type SignInRecord } from "./signInRecords";

/*
 * What a failed refresh does to a sign-in, and to every other. Several Happy
 * Cloud servers are signed in at once, each answered on its own terms; only
 * the token endpoint's own `invalid_grant` ends one, and only that one.
 */

const TOKEN_URL = "https://login.example.com/token";
const ENDED = "Your sign-in to this server ended. Sign in again.";
const SERVERS = ["cloud-one", "cloud-two", "cloud-three"] as const;
const urlOf = (id: string): string => `https://${id}.example.com/`;
const RAY = "8f1c2d3e4a5b6c7d-SJC";
/** Part of every token here, so a leak of any is one search. */
const SECRET = "SECRET";

const jwt = (audience: string, n: number): string =>
    `${Buffer.from("{}").toString("base64url")}.${Buffer.from(
        JSON.stringify({ aud: audience, n }),
    ).toString("base64url")}.${SECRET}`;

type Answer = () => Response | Promise<Response>;

const invalidGrant: Answer = () =>
    Response.json(
        { error: "invalid_grant", error_description: `${SECRET} is unknown` },
        { status: 400, headers: { "cf-ray": RAY } },
    );
const html =
    (status: number): Answer =>
    () =>
        new Response(`<html>${SECRET}</html>`, {
            status,
            headers: { "content-type": "text/html; charset=utf-8", "cf-ray": RAY },
        });
const hangs: Answer = () => new Promise<Response>(() => undefined);

/** Each a refresh that says nothing about the sign-in itself. */
const KEPT: readonly (readonly [string, Answer, Partial<SignInRecord>])[] = [
    ["400 HTML", html(400), { error: "unreadable_response" }],
    ["401 HTML", html(401), { error: "unreadable_response" }],
    ["403 HTML", html(403), { error: "unreadable_response" }],
    ["200 HTML", html(200), { error: "unreadable_response" }],
    ["502 HTML", html(502), { error: "unreadable_response" }],
    ["404 without a body", () => new Response(null, { status: 404 }), {}],
    [
        "401 invalid_client",
        () => Response.json({ error: "invalid_client" }, { status: 401 }),
        { error: "invalid_client" },
    ],
    [
        "400 invalid_request",
        () => Response.json({ error: "invalid_request" }, { status: 400 }),
        { error: "invalid_request" },
    ],
    ["400 JSON of another shape", () => Response.json({ oops: SECRET }, { status: 400 }), {}],
    [
        "429 naming invalid_grant",
        () => Response.json({ error: "invalid_grant" }, { status: 429 }),
        {},
    ],
    [
        "503 naming invalid_grant",
        () => Response.json({ error: "invalid_grant" }, { status: 503 }),
        {},
    ],
    [
        "200 without tokens",
        () => Response.json({ token_type: "Bearer" }),
        { error: "invalid_response" },
    ],
    [
        "200 with an empty token",
        () => Response.json({ access_token: "", token_type: "Bearer" }),
        { error: "invalid_response" },
    ],
    [
        "a token for another server",
        () =>
            Response.json({
                access_token: jwt("https://other.example.com/", 1),
                refresh_token: `other-${SECRET}`,
                token_type: "Bearer",
                expires_in: 3600,
            }),
        { error: "audience_mismatch" },
    ],
    ["no answer", () => Promise.reject(new TypeError("offline")), { error: "network_error" }],
];

const cipher = {
    isEncryptionAvailable: () => true,
    encryptString: (plain: string) => Buffer.from(plain),
    decryptString: (encrypted: Buffer) => encrypted.toString(),
};

function create(servers: readonly string[] = SERVERS) {
    /** How each server's refreshes are answered, when not with new tokens. */
    const answers = new Map<string, Answer>();
    const sent: { readonly id: string; readonly token: string }[] = [];
    const issued = new Map<string, number>();
    const records: SignInRecord[] = [];
    const listed = new Map(servers.map((id) => [id, urlOf(id)]));
    const path = join(mkdtempSync(join(tmpdir(), "sign-ins-")), "sessions.bin");
    const fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
        const form = new URLSearchParams(String(init?.body));
        const id = servers.find((server) => urlOf(server) === form.get("resource"))!;
        sent.push({ id, token: form.get("refresh_token")! });
        const answer = answers.get(id);
        if (answer) return answer();
        const n = (issued.get(id) ?? 0) + 1;
        issued.set(id, n);
        return Response.json({
            access_token: jwt(urlOf(id), n),
            refresh_token: `${id}-${SECRET}-${String(n)}`,
            token_type: "Bearer",
            expires_in: 3600,
        });
    }) as typeof globalThis.fetch;
    const start = () => {
        const sessions = serverSessionsCreate({
            roster: async () => new Map(),
            fetch,
            browserOpen: async () => undefined,
            healthRead: async () => undefined,
            record: (record) => records.push(record),
            direct: {
                servers: () => listed,
                account: {
                    connectionId: "account",
                    serverUrl: "https://accounts.example.com/",
                    method: {} as never,
                    signInComplete: () => Promise.reject(new Error("unused")),
                },
                refreshUrl: TOKEN_URL,
                vault: happyCloudVaultCreate({
                    path,
                    cipher,
                    record: (record) => records.push(record),
                }),
            },
        });
        sessions.directRestore();
        return sessions;
    };
    return {
        answers,
        listed,
        records,
        sent,
        start,
        refreshes: (id: string) => sent.filter((request) => request.id === id).length,
        /** The refresh token each server has in the shared file. */
        saved: (): Record<string, string> =>
            Object.fromEntries(
                (JSON.parse(readFileSync(path, "utf8")) as HappyCloudStoredSession[]).map(
                    (stored) => [stored.connectionId, stored.refreshToken],
                ),
            ),
    };
}

const credentialOf = (id: string, lifetimeMs = 3600_000): OAuthCredential => ({
    accessToken: jwt(urlOf(id), 0),
    expiresAt: Date.now() + lifetimeMs,
    refreshToken: `${id}-${SECRET}-0`,
    refreshUrl: TOKEN_URL,
    clientId: "happy",
    resource: urlOf(id),
    serverUrl: urlOf(id),
});

/** Every server signed in, with its tokens in the file. */
function signedIn(context: ReturnType<typeof create>, servers: readonly string[] = SERVERS) {
    const sessions = context.start();
    for (const id of servers) sessions.directSignIn(id, credentialOf(id));
    return sessions;
}

const stateOf = (sessions: ReturnType<typeof signedIn>, id: string) =>
    sessions.get().find((session) => session.connectionId === id);

afterEach(() => {
    vi.useRealTimers();
});

it.each(KEPT)(
    "keeps a sign-in in use whose refresh is answered %s",
    async (_name, answer, said) => {
        vi.useFakeTimers();
        const context = create(["cloud-one"]);
        const sessions = signedIn(context, ["cloud-one"]);
        context.answers.set("cloud-one", answer);
        const held = sessions.credential("cloud-one")!.accessToken;
        expect(await sessions.refresh("cloud-one", held)).toBeUndefined();
        // Neither its token nor its place in the file changed, whatever came back.
        expect(sessions.credential("cloud-one")?.accessToken).toBe(held);
        expect(context.saved()).toEqual({ "cloud-one": `cloud-one-${SECRET}-0` });
        expect(context.records).toEqual([
            expect.objectContaining({
                connectionId: "cloud-one",
                path: "refresh",
                outcome: "kept",
                sinceRefreshMs: 0,
                ...said,
            }),
        ]);
        // It asks again by itself with the same refresh token, and recovers.
        context.answers.clear();
        await vi.advanceTimersByTimeAsync(10_000);
        expect(context.sent.at(-1)?.token).toBe(`cloud-one-${SECRET}-0`);
        expect(sessions.credential("cloud-one")?.accessToken).toBe(jwt(urlOf("cloud-one"), 1));
        expect(context.saved()).toEqual({ "cloud-one": `cloud-one-${SECRET}-1` });
    },
);

it.each(KEPT)(
    "keeps a restored sign-in whose refresh is answered %s",
    async (_name, answer, said) => {
        vi.useFakeTimers();
        const context = create(["cloud-one"]);
        await signedIn(context, ["cloud-one"]).close();
        context.answers.set("cloud-one", answer);
        const sessions = context.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(stateOf(sessions, "cloud-one")?.state).toBe("restoring");
        expect(sessions.credential("cloud-one")).toBeUndefined();
        expect(context.saved()).toEqual({ "cloud-one": `cloud-one-${SECRET}-0` });
        expect(context.records).toEqual([
            expect.objectContaining({
                connectionId: "cloud-one",
                path: "restore",
                outcome: "kept",
                sinceRefreshMs: null,
                ...said,
            }),
        ]);
        context.answers.clear();
        await vi.advanceTimersByTimeAsync(5_000);
        expect(stateOf(sessions, "cloud-one")?.state).toBe("signedIn");
    },
);

it.each([400, 401])("ends a restored sign-in refused with %i invalid_grant", async (status) => {
    const context = create(["cloud-one"]);
    await signedIn(context, ["cloud-one"]).close();
    context.answers.set("cloud-one", () => Response.json({ error: "invalid_grant" }, { status }));
    const sessions = context.start();
    await vi.waitFor(() =>
        expect(stateOf(sessions, "cloud-one")).toEqual({
            connectionId: "cloud-one",
            state: "signedOut",
            message: ENDED,
        }),
    );
    expect(context.records).toEqual([
        expect.objectContaining({
            path: "restore",
            outcome: "ended",
            reason: "refused",
            error: "invalid_grant",
        }),
    ]);
});

it.each([
    ["refused with invalid_grant", invalidGrant, "signedOut"],
    ["never answered", hangs, "signedIn"],
    ["answered 403", () => new Response("no", { status: 403 }), "signedIn"],
    ["answered with HTML", html(200), "signedIn"],
] as const)(
    "keeps refreshing the other servers while one is %s",
    async (_name, answer, brokenState) => {
        vi.useFakeTimers();
        const context = create();
        const sessions = signedIn(context);
        context.answers.set("cloud-two", answer);
        // Past four fifths of the hour every token lives, three times over.
        for (let hour = 1; hour <= 3; hour += 1) {
            await vi.advanceTimersByTimeAsync(2880_000);
            expect(stateOf(sessions, "cloud-two")?.state).toBe(brokenState);
            for (const id of ["cloud-one", "cloud-three"]) {
                expect(stateOf(sessions, id)).toEqual({ connectionId: id, state: "signedIn" });
                // Once per lifetime: another's failures neither hurry nor delay it.
                expect(context.refreshes(id)).toBe(hour);
                expect(sessions.credential(id)?.accessToken).toBe(jwt(urlOf(id), hour));
                expect(context.saved()[id]).toBe(`${id}-${SECRET}-${String(hour)}`);
            }
        }
        expect(context.saved()["cloud-two"]).toBe(
            brokenState === "signedOut" ? undefined : `cloud-two-${SECRET}-0`,
        );
        expect(context.records.every((record) => record.connectionId === "cloud-two")).toBe(true);
    },
);

it("restores each server on its own: one refused, one hung, one answered HTML, one fine", async () => {
    vi.useFakeTimers();
    const servers = [...SERVERS, "cloud-four"];
    const context = create(servers);
    await signedIn(context, servers).close();
    context.answers.set("cloud-one", invalidGrant);
    context.answers.set("cloud-two", hangs);
    context.answers.set("cloud-three", html(403));
    const sessions = context.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions.get().map((session) => [session.connectionId, session.state])).toEqual([
        ["cloud-four", "signedIn"],
        ["cloud-one", "signedOut"],
        ["cloud-three", "restoring"],
        ["cloud-two", "restoring"],
    ]);
    // Only the refused one left the file; the others wait there as they were.
    expect(context.saved()).toEqual({
        "cloud-two": `cloud-two-${SECRET}-0`,
        "cloud-three": `cloud-three-${SECRET}-0`,
        "cloud-four": `cloud-four-${SECRET}-1`,
    });
    await vi.advanceTimersByTimeAsync(2880_000);
    expect(context.refreshes("cloud-four")).toBe(2);
    expect(context.saved()["cloud-four"]).toBe(`cloud-four-${SECRET}-2`);
});

it("times each server's refresh by its own token, and a wake refreshes only what is due", async () => {
    vi.useFakeTimers();
    const context = create();
    const sessions = context.start();
    sessions.directSignIn("cloud-one", credentialOf("cloud-one", 100_000));
    sessions.directSignIn("cloud-two", credentialOf("cloud-two", 1000_000));
    await vi.advanceTimersByTimeAsync(79_000);
    sessions.wake();
    await vi.advanceTimersByTimeAsync(0);
    expect(context.sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(context.sent.map((request) => request.id)).toEqual(["cloud-one"]);
    // The computer slept past the second's time: only it is refreshed.
    vi.setSystemTime(Date.now() + 750_000);
    sessions.wake();
    await vi.advanceTimersByTimeAsync(0);
    expect(context.sent.map((request) => request.id)).toEqual(["cloud-one", "cloud-two"]);
});

it("ends and forgets only the server signed out of, refused by its server, or no longer listed", async () => {
    const context = create();
    const sessions = signedIn(context);
    sessions.directSignOut("cloud-one", "signed_out");
    expect(Object.keys(context.saved()).sort()).toEqual(["cloud-three", "cloud-two"]);
    sessions.signInRequire("cloud-two", credentialOf("cloud-two").accessToken, {
        status: 401,
        cfRay: RAY,
    });
    expect(Object.keys(context.saved())).toEqual(["cloud-three"]);
    expect(stateOf(sessions, "cloud-three")?.state).toBe("signedIn");
    context.listed.delete("cloud-three");
    sessions.rosterSeen?.(new Map());
    expect(sessions.get()).toEqual([
        { connectionId: "cloud-one", state: "signedOut" },
        {
            connectionId: "cloud-two",
            state: "signedOut",
            message: "This server asked you to sign in again.",
        },
    ]);
    expect(
        context.records.map(({ connectionId, path, reason, answer }) => [
            connectionId,
            path,
            reason,
            answer?.status,
        ]),
    ).toEqual([
        ["cloud-one", "app", "signed_out", undefined],
        ["cloud-two", "request", "server_refused", 401],
        ["cloud-three", "servers", "server_unlisted", undefined],
    ]);
});

it("records a kept sign-in dropped at launch, and nothing for those kept over a quit", async () => {
    const context = create();
    await signedIn(context).close();
    expect(context.records).toEqual([]);
    context.listed.delete("cloud-one");
    context.start();
    expect(context.records).toEqual([
        {
            connectionId: "cloud-one",
            path: "servers",
            outcome: "ended",
            reason: "server_unlisted",
            sinceRefreshMs: null,
        },
    ]);
});

it("records sign-ins that could not be read at launch or saved, and leaves the file be", async () => {
    const context = create();
    await signedIn(context).close();
    const saved = context.saved();
    const { decryptString, encryptString } = cipher;
    try {
        cipher.decryptString = () => {
            throw new Error("locked");
        };
        const locked = context.start();
        expect(locked.get().map((session) => session.state)).toEqual(Array(3).fill("signedOut"));
        expect(context.records.map((record) => [record.connectionId, record.error])).toEqual(
            SERVERS.map((id) => [id, "storage_unreadable"]),
        );
        await locked.close();
        expect(context.saved()).toEqual(saved);
        cipher.decryptString = decryptString;

        context.records.length = 0;
        const sessions = context.start();
        cipher.encryptString = () => {
            throw new Error("full");
        };
        await vi.waitFor(() =>
            expect(sessions.get().map((session) => session.state)).toEqual(
                Array(3).fill("signedIn"),
            ),
        );
        expect(new Set(context.records.map((record) => record.error))).toEqual(
            new Set(["storage_unwritable"]),
        );
        expect(context.saved()).toEqual(saved);
    } finally {
        Object.assign(cipher, { decryptString, encryptString });
    }
});

it("logs what happened and never a token, a body or an unexpected header", async () => {
    vi.useFakeTimers();
    const path = join(mkdtempSync(join(tmpdir(), "sign-in-log-")), "logs", "sign-ins.log");
    const log = signInLogCreate({ path, appVersion: "2026.12.3" });
    const context = create(["cloud-one"]);
    const sessions = signedIn(context, ["cloud-one"]);
    await vi.advanceTimersByTimeAsync(60_000);
    const refresh = () =>
        sessions.refresh("cloud-one", sessions.credential("cloud-one")!.accessToken);
    for (const [, answer] of KEPT) {
        context.answers.set("cloud-one", answer);
        await refresh();
    }
    // A server that puts a token where its error code or headers belong.
    context.answers.set("cloud-one", () =>
        Response.json(
            { error: `cloud-one-${SECRET}-0` },
            { status: 400, headers: { "cf-ray": SECRET, "content-type": `x ${SECRET}` } },
        ),
    );
    await refresh();
    context.answers.set("cloud-one", invalidGrant);
    await refresh();
    context.records.forEach(log);

    const text = readFileSync(path, "utf8");
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain(credentialOf("cloud-one").accessToken.split(".")[1]);
    expect(text).not.toMatch(/bearer|authorization|refresh_token|<html/iu);
    const lines = text
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(lines).toHaveLength(KEPT.length + 2);
    expect(lines.at(-2)).toMatchObject({ error: "other", cfRay: null, contentType: null });
    expect(lines.at(-1)).toEqual({
        time: expect.any(String),
        connectionId: "cloud-one",
        path: "refresh",
        outcome: "ended",
        reason: "refused",
        status: 400,
        error: "invalid_grant",
        cfRay: RAY,
        contentType: "application/json",
        sinceRefreshMs: 60_000,
        appVersion: "2026.12.3",
    });
});

it("keeps the log to one file and the one before it", () => {
    const path = join(mkdtempSync(join(tmpdir(), "sign-in-log-")), "sign-ins.log");
    const log = signInLogCreate({ path, appVersion: "1.0.0", maxBytes: 1_000 });
    for (let n = 0; n < 100; n += 1)
        log({
            connectionId: "cloud-one",
            path: "refresh",
            outcome: "kept",
            error: "network_error",
            sinceRefreshMs: n,
        });
    expect(statSync(path).size).toBeLessThan(1_500);
    expect(statSync(`${path}.old`).size).toBeLessThan(1_500);
    expect(readFileSync(path, "utf8")).toContain('"sinceRefreshMs":99,');
});

it("hands the window only the losses nobody asked for, with how many went together", () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const losses = signInLossesCreate({ appVersion: "2026.12.3", changed });
    const ended = (connectionId: string, reason: NonNullable<SignInRecord["reason"]>) =>
        losses.add({ connectionId, path: "app", outcome: "ended", reason, sinceRefreshMs: null });
    for (const reason of [
        "signed_out",
        "server_removed",
        "account_signed_out",
        "expired",
        "app_quit",
    ] as const)
        ended("cloud-one", reason);
    // Someone took this team server off the host's list.
    ended("team", "server_unlisted");
    losses.add({
        connectionId: "cloud-one",
        path: "refresh",
        outcome: "kept",
        error: "network_error",
        sinceRefreshMs: 1,
    });
    expect(changed).not.toHaveBeenCalled();
    expect(losses.take()).toEqual([]);

    ended("cloud-one", "refused");
    vi.advanceTimersByTime(1_000);
    ended("cloud-two", "server_refused");
    vi.advanceTimersByTime(60_000);
    ended("cloud-three", "server_unlisted");
    expect(changed).toHaveBeenCalledTimes(3);
    expect(losses.take().map((loss) => [loss.reason, loss.recentCount])).toEqual([
        ["refused", 1],
        ["server_refused", 2],
        ["server_unlisted", 1],
    ]);
    expect(losses.take()).toEqual([]);
});

it("ends the account's own sign-in only when it is refused, and records both", async () => {
    vi.useFakeTimers();
    const path = join(mkdtempSync(join(tmpdir(), "accounts-")), "accounts.bin");
    let answer: Answer = html(403);
    const records: SignInRecord[] = [];
    const accounts = happyCloudAccountsCreate({
        path,
        cipher,
        fetch: (async (input: RequestInfo | URL) =>
            new URL(String(input)).pathname === "/v1/me"
                ? Response.json({ account: { id: "person", email: "person@example.com" } })
                : answer()) as typeof globalThis.fetch,
        changed: () => undefined,
        record: (record) => records.push(record),
    });
    accounts.restore();
    await accounts.signIn(
        {
            accessToken: jwt(HAPPY_CLOUD_API_URL, 0),
            expiresAt: Date.now() + 1000_000,
            refreshToken: `account-${SECRET}`,
            refreshUrl: new URL("token", HAPPY_CLOUD_IDENTITY_URL).href,
            clientId: "happy",
            serverUrl: HAPPY_CLOUD_API_URL,
        },
        0,
        () => true,
    );
    const signedInNow = () => accounts.snapshot().profiles[0]?.signedIn;
    for (const [, next] of KEPT) {
        answer = next;
        await accounts.access(accounts.session("person")!, jwt(HAPPY_CLOUD_API_URL, 0));
        expect(signedInNow()).toBe(true);
    }
    expect(records).toHaveLength(KEPT.length);
    expect(records.every((record) => record.outcome === "kept")).toBe(true);
    answer = invalidGrant;
    await accounts.access(accounts.session("person")!, jwt(HAPPY_CLOUD_API_URL, 0));
    expect(signedInNow()).toBe(false);
    expect(records.at(-1)).toMatchObject({
        connectionId: "happy-cloud-account:person",
        path: "account",
        outcome: "ended",
        reason: "refused",
    });
    expect(JSON.stringify(records)).not.toMatch(/SECRET|person@/u);
    accounts.close();
});
