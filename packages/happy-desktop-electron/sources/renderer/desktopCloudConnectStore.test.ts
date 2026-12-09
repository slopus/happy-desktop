import { afterEach, expect, it, vi } from "vitest";
import type { DesktopHappyCloud } from "../shared/desktopContract";
import {
    desktopCloudConnectStoreCreate,
    type DesktopCloudConnectReport,
    type DesktopCloudConnectServers,
} from "./desktopCloudConnectStore";
import { desktopCloudSignInMemoryCreate } from "./desktopCloudSignInMemory";

/** A window with no server to connect: the sign-in's own tests never reach one. */
const NO_SERVERS: DesktopCloudConnectServers = {
    ask: async () => ({ ok: false, message: "No server." }),
    keep: () => undefined,
    enter: async () => ({ ok: false, message: "No server." }),
    open: () => undefined,
};

/*
 * Test-account sign-in hides behind ten presses on the welcome's logo within
 * four seconds. The password goes to the shell with the request and is not
 * kept in the screen's state; a refusal is said inline.
 */

/** An account that is signed out until a sign-in on the welcome succeeds. */
function cloudCreate(passwordSignIn: DesktopHappyCloud["passwordSignIn"]) {
    const account = { signedIn: false };
    const cloud: DesktopHappyCloud & { readonly account: typeof account } = {
        account,
        serversList: vi.fn(async () =>
            account.signedIn
                ? { ok: true as const, value: [] }
                : { ok: false as const, code: "sign_in_required", message: "Sign in." },
        ),
        availability: vi.fn(),
        serverCreate: vi.fn(),
        serverJoin: vi.fn(),
        serverConnect: vi.fn(),
        imageRead: vi.fn(async () => undefined),
        serverRemove: vi.fn(),
        accountSignOut: vi.fn(async () => undefined),
        passwordSignIn: vi.fn(async (login: string, password: string) => {
            const answer = await passwordSignIn(login, password);
            if (answer.ok) account.signedIn = true;
            return answer;
        }),
        credentialScan: vi.fn(async () => []),
        credentialImport: vi.fn(async () => ({ ok: true as const, value: [] })),
        serverSignOut: vi.fn(async () => undefined),
        signInsKept: vi.fn(async () => true),
    };
    return cloud;
}

/** The sidebar's "+" on a signed-out account lands on the welcome. */
async function welcomeOpen(store: ReturnType<typeof desktopCloudConnectStoreCreate>) {
    store.connectOpen();
    await vi.waitFor(() => expect(store.get()?.kind).toBe("welcome"));
}

/**
 * An account on no server yet: signing in lands on creating its first. Where
 * the account is not known to start servers on the waitlist, that is plain
 * creation.
 */
const FIRST_SERVER = {
    kind: "create",
    name: "",
    placeholderSeed: expect.any(String),
    availability: "idle",
    back: false,
};

async function storeCreate(cloud: DesktopHappyCloud) {
    let clock = 0;
    const store = desktopCloudConnectStoreCreate({
        cloud,
        bridge: {},
        servers: NO_SERVERS,
        now: () => clock,
    });
    // The test sign-in lives on Happy Cloud's welcome.
    await welcomeOpen(store);
    return {
        store,
        press(times: number, every: number) {
            for (let i = 0; i < times; i += 1) {
                store.logoPress();
                clock += every;
            }
        },
    };
}

it("reveals test sign-in only after ten presses within four seconds", async () => {
    // Presses spread wider than the window never add up.
    const spread = await storeCreate(cloudCreate(async () => ({ ok: true, value: undefined })));
    spread.press(30, 450);
    expect(spread.store.get()).toEqual({ kind: "welcome" });
    const { store, press } = await storeCreate(
        cloudCreate(async () => ({ ok: true, value: undefined })),
    );
    press(9, 100);
    expect(store.get()).toEqual({ kind: "welcome" });
    press(1, 100);
    expect(store.get()).toEqual({ kind: "welcome", testSignIn: { login: "", password: "" } });
});

it("sends the password once, keeps none of it, and goes on to create the first server", async () => {
    const cloud = cloudCreate(async () => ({ ok: true, value: undefined }));
    const { store, press } = await storeCreate(cloud);
    press(10, 10);
    store.testLoginUpdate(" qa-desktop ");
    store.testPasswordUpdate("hunter2");
    store.testSignIn();
    expect(JSON.stringify(store.get())).not.toContain("hunter2");
    await vi.waitFor(() =>
        expect(cloud.passwordSignIn).toHaveBeenCalledWith("qa-desktop", "hunter2"),
    );
    expect(cloud.passwordSignIn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(store.get())).not.toContain("hunter2");
    await vi.waitFor(() => expect(store.get()).toEqual(FIRST_SERVER));
});

it("says why a test sign-in was refused, with the password cleared", async () => {
    const { store, press } = await storeCreate(
        cloudCreate(async () => ({
            ok: false,
            code: "invalid_credentials",
            message: "That login or password is wrong.",
        })),
    );
    press(10, 10);
    store.testLoginUpdate("qa-desktop");
    store.testPasswordUpdate("wrong");
    store.testSignIn();
    await vi.waitFor(() =>
        expect(store.get()).toEqual({
            kind: "welcome",
            testSignIn: {
                login: "qa-desktop",
                password: "",
                error: "That login or password is wrong.",
            },
        }),
    );
});

/*
 * Email-code sign-in, offered only where the shell can do it: the address,
 * then the code, with Resend after a minute and Change email. Too many tries
 * count down on the step and hold its buttons until the wait is over.
 */

afterEach(() => {
    vi.useRealTimers();
});

function emailCloudCreate(
    start: NonNullable<DesktopHappyCloud["emailCodeStart"]>,
    verify: NonNullable<DesktopHappyCloud["emailCodeVerify"]> = async () => ({ ok: true }),
) {
    const cloud = cloudCreate(async () => ({ ok: true, value: undefined }));
    return {
        ...cloud,
        emailCodeStart: vi.fn(start),
        emailCodeVerify: vi.fn(async (email: string, code: string) => {
            const answer = await verify(email, code);
            if (answer.ok) cloud.account.signedIn = true;
            return answer;
        }),
    };
}

async function emailStoreCreate(cloud: DesktopHappyCloud) {
    const store = desktopCloudConnectStoreCreate({
        cloud,
        bridge: {},
        servers: NO_SERVERS,
        now: () => Date.now(),
    });
    await welcomeOpen(store);
    return store;
}

it("offers email sign-in only where the shell has it", async () => {
    const old = await emailStoreCreate(cloudCreate(async () => ({ ok: true, value: undefined })));
    expect(old.get()).toEqual({ kind: "welcome" });
    old.emailOpen();
    expect(old.get()).toEqual({ kind: "welcome" });
    const store = await emailStoreCreate(emailCloudCreate(async () => ({ ok: true })));
    expect(store.get()).toEqual({ kind: "welcome", emailSignIn: true });
    store.emailOpen();
    expect(store.get()).toEqual({ kind: "email", email: "" });
});

it("sends a code, signs in with it, and goes on to create an empty account's first server", async () => {
    vi.useFakeTimers();
    const cloud = emailCloudCreate(async () => ({ ok: true }));
    const store = await emailStoreCreate(cloud);
    store.emailOpen();
    store.emailUpdate(" steve@example.com ");
    store.emailCodeSend();
    expect(store.get()).toMatchObject({ kind: "email", busy: true });
    await vi.waitFor(() =>
        expect(store.get()).toEqual({
            kind: "emailCode",
            email: "steve@example.com",
            code: "",
            resendIn: 60,
        }),
    );
    expect(cloud.emailCodeStart).toHaveBeenCalledWith("steve@example.com");
    store.emailCodeUpdate(" 123456 ");
    store.emailCodeVerify();
    await vi.waitFor(() =>
        expect(cloud.emailCodeVerify).toHaveBeenCalledWith("steve@example.com", "123456"),
    );
    await vi.waitFor(() => expect(store.get()).toEqual(FIRST_SERVER));
});

it("offers Resend after a minute, and Change email keeps the address", async () => {
    vi.useFakeTimers();
    const cloud = emailCloudCreate(async () => ({ ok: true }));
    const store = await emailStoreCreate(cloud);
    store.emailOpen();
    store.emailUpdate("steve@example.com");
    store.emailCodeSend();
    await vi.waitFor(() => expect(store.get()).toMatchObject({ resendIn: 60 }));
    store.emailCodeResend();
    expect(cloud.emailCodeStart).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(18_000);
    expect(store.get()).toMatchObject({ kind: "emailCode", resendIn: 42 });
    vi.advanceTimersByTime(42_000);
    expect(store.get()).toMatchObject({ kind: "emailCode", resendIn: 0 });
    store.emailCodeResend();
    expect(cloud.emailCodeStart).toHaveBeenCalledTimes(2);
    await vi.waitFor(() =>
        expect(store.get()).toMatchObject({ kind: "emailCode", resent: true, resendIn: 60 }),
    );
    store.emailChangeOpen();
    expect(store.get()).toEqual({ kind: "email", email: "steve@example.com" });
});

it("says why a code was refused and keeps it to correct", async () => {
    const cloud = emailCloudCreate(
        async () => ({ ok: true }),
        async () => ({
            ok: false,
            code: "invalid_code",
            message: "That code is wrong or has expired.",
        }),
    );
    const store = await emailStoreCreate(cloud);
    store.emailOpen();
    store.emailUpdate("steve@example.com");
    store.emailCodeSend();
    await vi.waitFor(() => expect(store.get()).toMatchObject({ kind: "emailCode" }));
    store.emailCodeUpdate("111111");
    store.emailCodeVerify();
    await vi.waitFor(() =>
        expect(store.get()).toMatchObject({
            kind: "emailCode",
            code: "111111",
            error: "That code is wrong or has expired.",
        }),
    );
    store.emailCodeUpdate("123456");
    expect(store.get()).toEqual({
        kind: "emailCode",
        email: "steve@example.com",
        code: "123456",
        resendIn: expect.any(Number),
    });
});

it("counts down after too many tries and holds Send until it is over", async () => {
    vi.useFakeTimers();
    const cloud = emailCloudCreate(async () => ({
        ok: false,
        code: "rate_limited",
        message: "Too many tries.",
        retryAfter: 3,
    }));
    const store = await emailStoreCreate(cloud);
    store.emailOpen();
    store.emailUpdate("steve@example.com");
    store.emailCodeSend();
    await vi.waitFor(() =>
        expect(store.get()).toEqual({
            kind: "email",
            email: "steve@example.com",
            error: "Too many tries.",
            wait: 3,
        }),
    );
    // Typing keeps the wait and what it is for.
    store.emailUpdate("steve@example.org");
    store.emailCodeSend();
    expect(cloud.emailCodeStart).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1_000);
    expect(store.get()).toMatchObject({ error: "Too many tries.", wait: 2 });
    vi.advanceTimersByTime(2_000);
    expect(store.get()).toEqual({ kind: "email", email: "steve@example.org" });
    store.emailCodeSend();
    expect(cloud.emailCodeStart).toHaveBeenCalledTimes(2);
});

/*
 * The start page's Happy Cloud card already made the case, so it opens on the
 * browser sign-in, not on another welcome, and leaving the sign-in returns to
 * the start page.
 */
it("opens the start page's way in on the welcome, signs in the way chosen, and Cancel goes back to it", async () => {
    const cloud = cloudCreate(async () => ({ ok: true, value: undefined }));
    const bridge = {
        serverSignInBegin: vi.fn(async () => ({
            ok: true as const,
            value: { attemptId: "a1", host: "cloud.happy.engineering" },
        })),
        // The browser never answers: the person changes their mind first.
        serverSignInFinish: vi.fn(() => new Promise<never>(() => undefined)),
        serverSignInCancel: vi.fn(async () => undefined),
    };
    const store = desktopCloudConnectStoreCreate({
        cloud,
        bridge,
        servers: NO_SERVERS,
    });
    store.welcomeConnectOpen();
    await vi.waitFor(() => expect(store.get()).toEqual({ kind: "welcome", start: true }));
    store.signInStart("github");
    expect(store.get()).toEqual({ kind: "signingIn", start: true });
    await vi.waitFor(() => expect(bridge.serverSignInFinish).toHaveBeenCalledWith("a1"));
    expect(bridge.serverSignInBegin).toHaveBeenCalledWith("happy-cloud-account", "github");
    store.back();
    expect(store.get()).toEqual({ kind: "welcome", start: true });
    expect(bridge.serverSignInCancel).toHaveBeenCalledWith("a1");
});

it("lands a signed-in account from the start page on creating its first server", async () => {
    const cloud = cloudCreate(async () => ({ ok: true, value: undefined }));
    cloud.account.signedIn = true;
    const store = desktopCloudConnectStoreCreate({
        cloud,
        bridge: {},
        servers: NO_SERVERS,
    });
    store.welcomeConnectOpen();
    await vi.waitFor(() => expect(store.get()).toEqual({ ...FIRST_SERVER, start: true }));
    // No empty list behind it: Back signs the account out onto the welcome,
    // so the next opening starts clean instead of on this step.
    store.back();
    expect(store.get()).toEqual({ kind: "welcome", start: true });
    expect(cloud.accountSignOut).toHaveBeenCalled();
});

/*
 * The connect flow. Where it goes is `happyCloudFlowStep`, which its own
 * test holds to the model's vectors; these tests hold the driver to what the
 * model asks of the code around it, against a shell and a window whose every
 * answer the test holds until it chooses to give it:
 *
 * - every press and every answer becomes an event, and a late answer, one
 *   for an account since left, or a promise that rejects moves nothing;
 * - every effect is answered exactly once, a timeout and a rejection as
 *   `failed`;
 * - a waitlisted server is kept, and a server opened, only by `keep` and
 *   `open`;
 * - the waitlist setting and the email come only from `load`, together.
 */

interface Held<A extends readonly unknown[], T> {
    readonly fn: (...args: A) => Promise<T>;
    /** The calls not yet answered, oldest first. */
    readonly waiting: {
        readonly args: A;
        answer(value: T): void;
        reject(error: unknown): void;
    }[];
    /** How many calls were ever made. */
    count(): number;
}

/** A call the test answers when it chooses. */
function held<A extends readonly unknown[], T>(): Held<A, T> {
    const waiting: Held<A, T>["waiting"] = [];
    let count = 0;
    return {
        waiting,
        count: () => count,
        fn: (...args) =>
            new Promise<T>((answer, reject) => {
                count += 1;
                waiting.push({ args, answer, reject });
            }),
    };
}

/** The oldest call not yet answered. */
function take<A extends readonly unknown[], T>(calls: Held<A, T>): Held<A, T>["waiting"][number] {
    const call = calls.waiting.shift();
    if (!call) throw new Error("Nothing was asked.");
    return call;
}

/** Everything already answered is heard: promises settle, and timers due now fire. */
const settle = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);

type Result<
    K extends "serversList" | "accountRead" | "homeRead" | "serverCreate" | "serverConnect",
> = Awaited<ReturnType<NonNullable<DesktopHappyCloud[K]>>>;

const ACME = { id: "s1", name: "acme", displayName: "Acme", url: "https://acme.example" };
const GUILD = { id: "s2", name: "guild", displayName: "Guild", url: "https://guild.example" };
const ACME_ROW = { id: "s1", name: "acme", displayName: "Acme" };
const GUILD_ROW = { id: "s2", name: "guild", displayName: "Guild" };
const STEVE = { email: "steve@example.com" };
const SIGN_IN_REQUIRED = { ok: false, code: "sign_in_required", message: "Sign in." } as const;

/**
 * A shell and a window for the flow. `home`: the shell answers
 * `GET /v1/servers` whole (`homeRead`), as one made after this flow will;
 * otherwise it is asked for the servers and the account side by side.
 */
function world(options: { readonly home?: boolean } = {}) {
    vi.useFakeTimers();
    const list = held<[], Result<"serversList">>();
    const account = held<[], Result<"accountRead">>();
    const home = held<[], Result<"homeRead">>();
    const create = held<[string], Result<"serverCreate">>();
    const token = held<[string], Result<"serverConnect">>();
    const ask = held<[string], Awaited<ReturnType<DesktopCloudConnectServers["ask"]>>>();
    const enter = held<
        Parameters<DesktopCloudConnectServers["enter"]>,
        Awaited<ReturnType<DesktopCloudConnectServers["enter"]>>
    >();
    const finish = held<[string], { ok: true; value: null }>();
    /** The connections the shell holds a live sign-in for, and the ones in this app. */
    const session = new Set<string>();
    const app = new Set<string>();
    const keep = vi.fn<DesktopCloudConnectServers["keep"]>();
    const open = vi.fn<DesktopCloudConnectServers["open"]>();
    const accountSignOut = vi.fn(async () => undefined);
    const reports: DesktopCloudConnectReport[] = [];
    const stored = new Map<string, string>();
    const memory = desktopCloudSignInMemoryCreate({
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => void stored.set(key, value),
    } as Storage);
    let attempts = 0;
    const cloud: DesktopHappyCloud = {
        serversList: list.fn,
        accountRead: account.fn,
        ...(options.home ? { homeRead: home.fn } : {}),
        availability: async () => ({ ok: true, value: { available: true } }),
        serverCreate: create.fn,
        serverJoin: vi.fn(),
        serverConnect: token.fn,
        imageRead: vi.fn(async () => undefined),
        serverRemove: vi.fn(),
        accountSignOut,
        passwordSignIn: vi.fn(),
        credentialScan: vi.fn(async () => []),
        credentialImport: vi.fn(async () => ({ ok: true as const, value: [] })),
        serverSignOut: vi.fn(async () => undefined),
        signInsKept: vi.fn(async () => true),
    };
    const store = desktopCloudConnectStoreCreate({
        cloud,
        bridge: {
            serverSignInBegin: async () => {
                attempts += 1;
                return {
                    ok: true,
                    value: { attemptId: `a${String(attempts)}`, host: "auth.example" },
                };
            },
            serverSignInFinish: finish.fn,
            serverSignInCancel: async () => undefined,
        },
        servers: { ask: ask.fn, keep, enter: enter.fn, open },
        memory,
        inApp: (connectionId) => app.has(connectionId),
        signedIn: (connectionId) => session.has(connectionId),
        report: (report) => reports.push(report),
    });
    /** Every screen drawn, in order. */
    const drawn: (ReturnType<typeof store.get> | undefined)[] = [];
    store.subscribe(() => drawn.push(store.get()));
    return {
        store,
        cloud,
        list,
        account,
        home,
        create,
        token,
        ask,
        enter,
        finish,
        session,
        app,
        keep,
        open,
        accountSignOut,
        reports,
        memory,
        drawn,
        /** The sidebar's "+" on an account that is signed in, whose list answers. */
        async opened(
            servers: readonly (typeof ACME)[],
            about: { readonly email: string; readonly serverWaitlist?: boolean } = STEVE,
        ) {
            store.connectOpen();
            await settle();
            take(list).answer({ ok: true, value: servers });
            take(account).answer({ ok: true, value: about });
            await settle();
        },
        /** Types a name into the form and waits for the accounts service to call it free. */
        async named(name: string) {
            store.createNameUpdate(name);
            await vi.advanceTimersByTimeAsync(800);
        },
        /** The shell issues the server's token and holds its sign-in from then on. */
        async tokenIssued(server: typeof ACME) {
            const call = take(token);
            expect(call.args).toEqual([server.id]);
            session.add(`cloud-${server.name}`);
            app.add(`cloud-${server.name}`);
            call.answer({ ok: true, value: `cloud-${server.name}` });
            await settle();
        },
    };
}

const FORM = { kind: "create", placeholderSeed: expect.any(String), availability: "available" };

it("makes an account's first server and opens it: created, let in, entered, then opened once", async () => {
    const w = world();
    w.store.connectOpen();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    await settle();
    take(w.list).answer({ ok: true, value: [] });
    take(w.account).answer({ ok: true, value: STEVE });
    await settle();
    // No empty list: Create your server in its place.
    expect(w.store.get()).toEqual(FIRST_SERVER);
    await w.named("acme");
    w.store.serverCreate();
    expect(w.store.get()).toEqual({ ...FORM, name: "acme", back: false, busy: true });
    await settle();
    const made = take(w.create);
    expect(made.args).toEqual(["acme"]);
    made.answer({ ok: true, value: ACME });
    await settle();
    await w.tokenIssued(ACME);
    const asked = take(w.ask);
    expect(asked.args).toEqual(["cloud-acme"]);
    // The form's words do not change as its own server joins the list.
    expect(w.store.get()).toEqual({ ...FORM, name: "acme", back: false, busy: true });
    asked.answer({ ok: true, access: "active" });
    await settle();
    const entering = take(w.enter);
    // The pass of the answer that let the account in, and the server marked as made here.
    expect(entering.args).toEqual(["cloud-acme", {}]);
    expect(w.open).not.toHaveBeenCalled();
    expect(w.store.get()).toMatchObject({ kind: "create", busy: true });
    entering.answer({ ok: true });
    await settle();
    expect(w.store.get()).toBeUndefined();
    expect(w.open.mock.calls).toEqual([["cloud-acme"]]);
    expect(w.keep).not.toHaveBeenCalled();
    // One create, one token, one answer from the server.
    expect([w.create.count(), w.token.count(), w.ask.count()]).toEqual([1, 1, 1]);
    expect(w.reports).toEqual([
        {
            kind: "serverCreated",
            result: { ok: true, connectionId: "cloud-acme" },
            durationMs: expect.any(Number),
        },
    ]);
});

it("reserves an account's first server while new servers start on the waitlist, keeps it, and Back lists it", async () => {
    const w = world();
    await w.opened([], { ...STEVE, serverWaitlist: true });
    // Reserve server handle, with where its turn is told.
    expect(w.store.get()).toEqual({ ...FIRST_SERVER, waitlist: STEVE });
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    take(w.create).answer({ ok: true, value: ACME });
    await settle();
    await w.tokenIssued(ACME);
    expect(w.keep).not.toHaveBeenCalled();
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    // Kept in the step that took the server's answer, and not opened.
    expect(w.keep.mock.calls).toEqual([["cloud-acme", {}]]);
    expect(w.open).not.toHaveBeenCalled();
    expect(w.enter.count()).toBe(0);
    expect(w.store.get()).toEqual({
        kind: "create",
        name: "acme",
        placeholderSeed: "acme",
        availability: "available",
        back: false,
        waitlist: { ...STEVE, joined: true },
    });
    // Back is Your servers, which lists the server just made, read again as it shows.
    w.store.back();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [{ ...ACME_ROW, inApp: true }] },
        account: STEVE,
    });
    expect(w.accountSignOut).not.toHaveBeenCalled();
    await settle();
    expect(w.list.count()).toBe(2);
});

it("reads the waitlist setting and the account with the list where the shell says them together", async () => {
    const w = world({ home: true });
    w.store.connectOpen();
    await settle();
    take(w.home).answer({
        ok: true,
        value: { servers: [], serverWaitlist: true, account: { ...STEVE, name: "Steve" } },
    });
    await settle();
    expect(w.store.get()).toEqual({ ...FIRST_SERVER, waitlist: STEVE });
    // One request: the servers and the account are not asked for apart.
    expect([w.home.count(), w.list.count(), w.account.count()]).toEqual([1, 0, 0]);
});

it("opens Create your own as the list it was read with says: reserve with the waitlist on, create with it off", async () => {
    const on = world();
    await on.opened([ACME], { ...STEVE, serverWaitlist: true });
    on.store.createOpen();
    expect(on.store.get()).toEqual({
        kind: "create",
        name: "",
        placeholderSeed: expect.any(String),
        availability: "idle",
        back: true,
        waitlist: STEVE,
    });
    const off = world();
    await off.opened([ACME]);
    off.store.createOpen();
    expect(off.store.get()).toEqual({
        kind: "create",
        name: "",
        placeholderSeed: expect.any(String),
        availability: "idle",
        back: true,
    });
    // Back is the list, read again.
    off.store.back();
    expect(off.store.get()).toMatchObject({ kind: "servers", servers: { status: "ready" } });
    await settle();
    expect(off.list.count()).toBe(2);
});

it("keeps a plain create that comes back waitlisted, asks it again every five seconds, and opens it once let in", async () => {
    const w = world();
    await w.opened([]);
    expect(w.store.get()).toEqual(FIRST_SERVER);
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    take(w.create).answer({ ok: true, value: ACME });
    await settle();
    await w.tokenIssued(ACME);
    // The form shown never decides: the server's answer does.
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.keep.mock.calls).toEqual([["cloud-acme", {}]]);
    expect(w.store.get()).toMatchObject({
        kind: "create",
        name: "acme",
        waitlist: { joined: true },
    });
    // Asked again on its timer, with the sign-in the app holds: no second token.
    await vi.advanceTimersByTimeAsync(5_000);
    expect(w.ask.count()).toBe(2);
    // One ask at a time: the timer does not pile them up.
    await vi.advanceTimersByTimeAsync(5_000);
    expect(w.ask.count()).toBe(2);
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(w.ask.count()).toBe(3);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    // Let in: the reservation stays on show while the device signs in.
    expect(w.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    expect(w.open).not.toHaveBeenCalled();
    const entering = take(w.enter);
    expect(entering.args).toEqual(["cloud-acme", {}]);
    entering.answer({ ok: true });
    await settle();
    expect(w.store.get()).toBeUndefined();
    expect(w.open.mock.calls).toEqual([["cloud-acme"]]);
    expect(w.keep).toHaveBeenCalledTimes(1);
    expect(w.token.count()).toBe(1);
    // Off screen, nothing is asked any more.
    await vi.advanceTimersByTimeAsync(30_000);
    expect(w.ask.count()).toBe(3);
});

it("shows a server made but not connected as a failure: Try again asks it again, Back lists it, and neither makes it twice", async () => {
    const w = world();
    await w.opened([]);
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    take(w.create).answer({ ok: true, value: ACME });
    await settle();
    // The token could not be issued.
    take(w.token).answer({ ok: false, code: "remote_unavailable", message: "Offline." });
    await settle();
    expect(w.store.get()).toEqual({ kind: "failed", message: "Offline." });
    w.store.connectConfirm();
    expect(w.store.get()).toMatchObject({ kind: "create", name: "acme", busy: true });
    await settle();
    await w.tokenIssued(ACME);
    // The server could not be asked.
    take(w.ask).answer({ ok: false, message: "Happy couldn't finish signing in to this server." });
    await settle();
    expect(w.store.get()).toEqual({
        kind: "failed",
        message: "Happy couldn't finish signing in to this server.",
    });
    // Try again once more: the sign-in is held, so no second token.
    w.store.connectConfirm();
    await settle();
    expect(w.token.count()).toBe(2);
    take(w.ask).answer({ ok: true, access: undefined });
    await settle();
    expect(w.store.get()).toEqual({
        kind: "failed",
        message: "Happy Cloud isn't reachable right now.",
    });
    // Back is the list with the server in it: never the sign-in, never the form again.
    w.store.back();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [{ ...ACME_ROW, inApp: true }] },
        account: STEVE,
    });
    expect(w.create.count()).toBe(1);
    expect(w.accountSignOut).not.toHaveBeenCalled();
    expect(w.keep).not.toHaveBeenCalled();
    expect(w.open).not.toHaveBeenCalled();
});

it("keeps the form and what was typed when a list read before it answers late, or its promise rejects", async () => {
    const w = world();
    await w.opened([ACME]);
    // The window comes back: the list is read again.
    w.store.serversRefresh();
    await settle();
    expect(w.list.count()).toBe(2);
    w.store.createOpen();
    await w.named("acme-two");
    const form = { ...FORM, name: "acme-two", back: true };
    expect(w.store.get()).toEqual(form);
    // The read the form no longer waits for rejects.
    take(w.list).reject(new Error("The bridge is gone."));
    take(w.account).reject(new Error("The bridge is gone."));
    await settle();
    expect(w.store.get()).toEqual(form);
    // Back, and the list is read once more; Create your own again, and that
    // read answers an account on no server while the form is open.
    w.store.back();
    await settle();
    w.store.createOpen();
    await w.named("acme-three");
    take(w.list).answer({ ok: true, value: [] });
    take(w.account).answer({
        ok: true,
        value: { email: "other@example.com", serverWaitlist: true },
    });
    await settle();
    expect(w.store.get()).toEqual({ ...FORM, name: "acme-three", back: true });
    // Nothing was thrown away unhandled, and no time limit was left running into a failure.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(w.store.get()).toEqual({ ...FORM, name: "acme-three", back: true });
});

it("does not open the form while the servers load, and a list that could not be read says so", async () => {
    const w = world();
    w.store.connectOpen();
    w.store.createOpen();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    await settle();
    take(w.list).reject(new Error("The bridge is gone."));
    take(w.account).answer({ ok: true, value: STEVE });
    await settle();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "error", message: "Happy Cloud isn't reachable right now." },
    });
    w.store.createOpen();
    expect(w.store.get()).toMatchObject({ kind: "servers", servers: { status: "error" } });
    // Try again reads it again, and a failure once recovered does not come back.
    w.store.serversRetry();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    await settle();
    take(w.list).answer({ ok: true, value: [ACME] });
    take(w.account).answer({ ok: true, value: STEVE });
    await settle();
    w.store.createOpen();
    w.store.back();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [ACME_ROW] },
        account: STEVE,
    });
});

it("takes Create and Join pressed in quick succession as the first of them alone", async () => {
    const created = world();
    await created.opened([ACME, GUILD]);
    created.store.createOpen();
    created.store.serverPick("s1");
    await settle();
    // The form stays: the row behind it was not pressed.
    expect(created.store.get()).toMatchObject({ kind: "create", name: "" });
    expect(created.token.count()).toBe(0);
    const joined = world();
    await joined.opened([ACME, GUILD]);
    joined.store.serverPick("s1");
    joined.store.createOpen();
    joined.store.serverPick("s2");
    await settle();
    // One server is connected at a time, on its row.
    expect(joined.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [ACME_ROW, GUILD_ROW] },
        joining: "s1",
        account: STEVE,
    });
    expect(joined.token.waiting.map((call) => call.args)).toEqual([["s1"]]);
});

it("joins a server from its row and opens it, told as joined once", async () => {
    const w = world();
    await w.opened([ACME, GUILD]);
    w.store.serverPick("s2");
    await settle();
    await w.tokenIssued(GUILD);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    // Joined from its row, it was not made here.
    expect(take(w.enter).args).toEqual(["cloud-guild", undefined]);
    expect(w.store.get()).toMatchObject({ kind: "servers", joining: "s2" });
    w.enter.waiting.length = 0;
});

it("opens a server already in this app without a new token", async () => {
    const w = world();
    w.session.add("cloud-acme");
    w.app.add("cloud-acme");
    await w.opened([ACME]);
    expect(w.store.get()).toMatchObject({
        servers: { servers: [{ ...ACME_ROW, inApp: true }] },
    });
    w.store.serverPick("s1");
    await settle();
    expect(w.token.count()).toBe(0);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    take(w.enter).answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme"]]);
    // It was here already: nothing was joined.
    expect(w.reports).toEqual([]);
});

it("keeps the remembered sign-in right through an account switch, whatever the account left answers late", async () => {
    const w = world();
    w.store.connectOpen();
    await settle();
    take(w.list).answer(SIGN_IN_REQUIRED);
    take(w.account).answer(SIGN_IN_REQUIRED);
    await settle();
    expect(w.store.get()).toEqual({ kind: "welcome" });
    // The first account signs in with GitHub; its list is slow.
    w.store.signInStart("github");
    await settle();
    take(w.finish).answer({ ok: true, value: null });
    await settle();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    const firstList = take(w.list);
    const firstAccount = take(w.account);
    // Use another account, and the second signs in with Google.
    w.store.back();
    expect(w.store.get()).toEqual({ kind: "welcome" });
    expect(w.accountSignOut).toHaveBeenCalledTimes(2);
    w.store.signInStart("google");
    await settle();
    take(w.finish).answer({ ok: true, value: null });
    await settle();
    // The account left answers now: its list, its email, its waitlist setting.
    firstAccount.answer({ ok: true, value: { email: "first@example.com", serverWaitlist: true } });
    firstList.answer({ ok: true, value: [ACME] });
    await settle();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    expect(w.memory.get()).toBeUndefined();
    take(w.list).answer({ ok: true, value: [] });
    take(w.account).answer({ ok: true, value: { email: "second@example.com" } });
    await settle();
    // The second account's form: no waitlist, none of the first's servers.
    expect(w.store.get()).toEqual(FIRST_SERVER);
    // The label is the list the flow took, with the way that list was signed in.
    expect(w.memory.get()).toEqual({ email: "second@example.com", method: "google" });
    // Each sign-in is told once: the first's list did answer, with a server.
    expect(w.reports).toEqual([
        { kind: "signInCompleted", surface: "add_account", newAccount: false, provider: "github" },
        { kind: "signInCompleted", surface: "add_account", newAccount: true, provider: "google" },
    ]);
    // A reservation made now says the second account's email, never the first's.
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    take(w.create).answer({ ok: true, value: ACME });
    await settle();
    await w.tokenIssued(ACME);
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.store.get()).toMatchObject({
        waitlist: { email: "second@example.com", joined: true },
    });
});

it("goes Back while connecting, and the answers that arrive late keep nothing and open nothing", async () => {
    const w = world();
    await w.opened([ACME, GUILD]);
    w.store.serverPick("s1");
    await settle();
    expect(w.store.get()).toMatchObject({ kind: "servers", joining: "s1" });
    w.store.back();
    // The list again, read again as it shows.
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [ACME_ROW, GUILD_ROW] },
        account: STEVE,
    });
    await w.tokenIssued(ACME);
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.keep).not.toHaveBeenCalled();
    expect(w.enter.count()).toBe(0);
    // Back while the device signs in, too.
    w.store.serverPick("s2");
    await settle();
    await w.tokenIssued(GUILD);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    const entering = take(w.enter);
    w.store.back();
    entering.answer({ ok: true });
    await settle();
    expect(w.open).not.toHaveBeenCalled();
    expect(w.keep).not.toHaveBeenCalled();
    expect(w.store.get()).toMatchObject({ kind: "servers", servers: { status: "ready" } });
    expect(w.store.get()).not.toHaveProperty("joining");
});

it("goes Back while creating: the name is the person's again, and what the create answers changes nothing", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.createOpen();
    await w.named("acme-two");
    w.store.serverCreate();
    expect(w.store.get()).toMatchObject({ kind: "create", busy: true });
    w.store.back();
    expect(w.store.get()).toEqual({ ...FORM, name: "acme-two", back: true });
    await settle();
    take(w.create).answer({ ok: true, value: { ...GUILD, name: "acme-two" } });
    await settle();
    expect(w.store.get()).toEqual({ ...FORM, name: "acme-two", back: true });
    expect(w.token.count()).toBe(0);
});

it("lands on the welcome, signed out, when the account's session has ended", async () => {
    const joining = world();
    await joining.opened([ACME]);
    joining.store.serverPick("s1");
    await settle();
    take(joining.token).answer(SIGN_IN_REQUIRED);
    await settle();
    expect(joining.store.get()).toEqual({ kind: "welcome" });
    expect(joining.accountSignOut).toHaveBeenCalledTimes(1);
    expect(joining.store.surface()).toBe("sign_in_again");
    expect(joining.keep).not.toHaveBeenCalled();
    expect(joining.open).not.toHaveBeenCalled();
    // While creating, and while the list on show is read again.
    const creating = world();
    await creating.opened([]);
    await creating.named("acme");
    creating.store.serverCreate();
    await settle();
    take(creating.create).answer(SIGN_IN_REQUIRED);
    await settle();
    expect(creating.store.get()).toEqual({ kind: "welcome" });
    const listing = world();
    await listing.opened([ACME]);
    listing.store.serversRefresh();
    await settle();
    take(listing.list).answer(SIGN_IN_REQUIRED);
    await settle();
    expect(listing.store.get()).toEqual({ kind: "welcome" });
    expect(listing.accountSignOut).toHaveBeenCalledTimes(1);
});

it("shows a kept reservation that is banned as unavailable before anything closes, and opens nothing", async () => {
    const w = world();
    w.session.add("cloud-acme");
    w.app.add("cloud-acme");
    // The sidebar's waitlisted server: its reservation, asked at once.
    w.store.waitlistShow("acme");
    expect(w.store.get()).toEqual({
        kind: "create",
        name: "acme",
        placeholderSeed: "acme",
        availability: "available",
        back: false,
        waitlist: { joined: true },
    });
    await settle();
    expect(take(w.ask).args).toEqual(["cloud-acme"]);
    await vi.advanceTimersByTimeAsync(5_000);
    // Not answered yet, so not asked twice.
    expect(w.ask.count()).toBe(1);
    w.store.connectCancel();
    w.store.waitlistShow("acme");
    await settle();
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    await vi.advanceTimersByTimeAsync(5_000);
    take(w.ask).answer({ ok: true, access: "banned" });
    await settle();
    expect(w.store.get()).toEqual({ kind: "banned" });
    expect(w.open).not.toHaveBeenCalled();
    expect(w.keep).not.toHaveBeenCalled();
    expect(w.token.count()).toBe(0);
    // It is asked no more, and Back takes the screen away.
    await vi.advanceTimersByTimeAsync(30_000);
    expect(w.ask.waiting).toEqual([]);
    w.store.back();
    expect(w.store.get()).toBeUndefined();
});

it("shows a ban met on the account's own reservation, whose Back is its servers", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.keep.mock.calls).toEqual([["cloud-acme", undefined]]);
    // Joined from its row, a server new to this app.
    expect(w.reports).toEqual([{ kind: "serverJoined", connectionId: "cloud-acme" }]);
    await vi.advanceTimersByTimeAsync(5_000);
    take(w.ask).answer({ ok: true, access: "banned" });
    await settle();
    expect(w.store.get()).toEqual({ kind: "banned" });
    w.store.back();
    expect(w.store.get()).toMatchObject({ kind: "servers", servers: { status: "ready" } });
    expect(w.open).not.toHaveBeenCalled();
});

it("answers every effect once: a time limit and a promise that rejects are failures, and what comes after changes nothing", async () => {
    const w = world();
    w.store.connectOpen();
    await settle();
    // The list never answers.
    await vi.advanceTimersByTimeAsync(20_000);
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "error", message: "Happy Cloud didn't answer in time. Try again." },
    });
    const late = take(w.list);
    w.store.serversRetry();
    await settle();
    // The first read answers at last, with another list: it is not the one awaited.
    late.answer({ ok: true, value: [ACME, GUILD] });
    await settle();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    w.account.waiting.length = 0;
    take(w.list).answer({ ok: true, value: [] });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(w.store.get()).toEqual(FIRST_SERVER);
    await w.named("acme");
    // The create rejects: the form says so, with the name still in it.
    w.store.serverCreate();
    await settle();
    take(w.create).reject(new Error("The bridge is gone."));
    await settle();
    expect(w.store.get()).toEqual({
        ...FORM,
        name: "acme",
        back: false,
        error: "Happy Cloud isn't reachable right now.",
    });
    // The create times out, then answers: no server is connected behind the form.
    w.store.serverCreate();
    await settle();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(w.store.get()).toMatchObject({
        name: "acme",
        error: "Happy Cloud didn't answer in time. Try again.",
    });
    take(w.create).answer({ ok: true, value: ACME });
    await settle();
    expect(w.token.count()).toBe(0);
    // Typing puts the failure away.
    await w.named("acme-two");
    expect(w.store.get()).toEqual({ ...FORM, name: "acme-two", back: false });
    // Asking the server rejects: connecting failed, and nothing was kept or opened.
    w.store.serverCreate();
    await settle();
    take(w.create).answer({ ok: true, value: { ...GUILD, name: "acme-two" } });
    await settle();
    take(w.token).answer({ ok: true, value: "cloud-acme-two" });
    w.session.add("cloud-acme-two");
    await settle();
    take(w.ask).reject(new Error("The bridge is gone."));
    await settle();
    expect(w.store.get()).toEqual({
        kind: "failed",
        message: "Happy Cloud isn't reachable right now.",
    });
    expect(w.keep).not.toHaveBeenCalled();
    expect(w.open).not.toHaveBeenCalled();
});

it("says why a name was refused in the accounts service's words, and that a waitlist was not joined in its own", async () => {
    const w = world();
    await w.opened([], { ...STEVE, serverWaitlist: true });
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    take(w.create).answer({ ok: false, code: "taken", message: "That name is taken." });
    await settle();
    expect(w.store.get()).toMatchObject({ name: "acme", error: "That name is taken." });
    w.store.serverCreate();
    await settle();
    take(w.create).answer({
        ok: false,
        code: "limit",
        message: "One server per account while Happy Cloud has a waitlist.",
    });
    await settle();
    expect(w.store.get()).toMatchObject({
        error: "One server per account while Happy Cloud has a waitlist.",
    });
    w.store.serverCreate();
    await settle();
    take(w.create).answer({
        ok: false,
        code: "remote_unavailable",
        message: "Happy Cloud isn't reachable right now.",
    });
    await settle();
    expect(w.store.get()).toMatchObject({
        waitlist: STEVE,
        error: "Couldn’t join the waitlist, so @acme isn’t reserved yet. Try again.",
    });
    expect(w.reports.map((report) => report.kind)).toEqual([
        "serverCreated",
        "serverCreated",
        "serverCreated",
    ]);
});

it("draws the list and who is signed in together, and never fails a load for the account's sake", async () => {
    const w = world();
    w.store.connectOpen();
    await settle();
    // The servers answer first: the list waits for the account's word, briefly.
    take(w.list).answer({ ok: true, value: [ACME] });
    await settle();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    take(w.account).answer({ ok: true, value: { ...STEVE, name: "Steve" } });
    await settle();
    const listed = {
        kind: "servers",
        servers: { status: "ready", servers: [ACME_ROW] },
        account: { ...STEVE, name: "Steve" },
    };
    expect(w.store.get()).toEqual(listed);
    // The first list drawn already said whose it is: nothing arrived after it.
    expect(w.drawn.filter((view) => view?.kind === "servers" && "account" in view)).toEqual([
        listed,
    ]);
    expect(
        w.drawn.some(
            (view) =>
                view?.kind === "servers" &&
                view.servers.status === "ready" &&
                view.account === undefined,
        ),
    ).toBe(false);
    // An account that cannot be read leaves the email unknown and the waitlist off.
    const failed = world();
    failed.store.connectOpen();
    await settle();
    take(failed.account).reject(new Error("The bridge is gone."));
    take(failed.list).answer({ ok: true, value: [ACME] });
    await settle();
    expect(failed.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [ACME_ROW] },
    });
    // One that never answers holds the list three seconds from the start, and no longer.
    const silent = world();
    silent.store.connectOpen();
    await vi.advanceTimersByTimeAsync(1_000);
    take(silent.list).answer({ ok: true, value: [] });
    await vi.advanceTimersByTimeAsync(1_999);
    expect(silent.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    await vi.advanceTimersByTimeAsync(1);
    expect(silent.store.get()).toEqual(FIRST_SERVER);
    // Its word, when it comes, changes nothing: the form stays Create your server.
    take(silent.account).answer({ ok: true, value: { ...STEVE, serverWaitlist: true } });
    await settle();
    expect(silent.store.get()).toEqual(FIRST_SERVER);
});
