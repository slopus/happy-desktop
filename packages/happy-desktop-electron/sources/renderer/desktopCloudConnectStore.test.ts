import { afterEach, expect, it, vi } from "vitest";
import type { HappyAgentProfilePhotoCodec, ServerSession } from "happy-desktop-state";
import type {
    DesktopHappyCloud,
    DesktopHappyCloudEmailCodeResult,
} from "../shared/desktopContract";
import {
    desktopCloudConnectStoreCreate,
    type DesktopCloudConnectReport,
    type DesktopCloudConnectServers,
} from "./desktopCloudConnectStore";
import { desktopCloudSelectionAdopt } from "./desktopCloudSelectionAdopt";
import { desktopCloudSignInMemoryCreate } from "./desktopCloudSignInMemory";
import type { HappyAgentDirectorySnapshot } from "./happyAgentDirectoryStore";

/** A window with no server to connect: the sign-in's own tests never reach one. */
const NO_SERVERS: DesktopCloudConnectServers = {
    ask: async () => ({ ok: false, message: "No server." }),
    keep: async () => ({ ok: false, message: "No server." }),
    enter: async () => ({ ok: false, message: "No server." }),
    open: () => undefined,
    forget: () => undefined,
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
 *
 * The shell behaves as the real one does, whose host process this window
 * cannot change: issuing a server's token ends whichever account's session it
 * holds by then and saves the server's connection (`tokenIssued`); create
 * reports anything but a `201`, a repeat's `200` included, as a failure; and
 * the waitlist setting comes only with the list.
 */
function world(
    options: {
        readonly home?: boolean;
        readonly availability?: DesktopHappyCloud["availability"];
        readonly email?: boolean;
        readonly photoCodec?: HappyAgentProfilePhotoCodec;
        readonly placeholderStillUrl?: (seed: string) => string;
        /**
         * The window's copy of the shell's sign-ins lags behind the shell:
         * it is read again only when the shell says they changed, or when
         * asked to (`refresh`).
         */
        readonly staleSessions?: boolean;
    } = {},
) {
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
    const finish = held<
        [string],
        { ok: true; value: null } | { ok: false; code: string; message: string }
    >();
    const begun: (string | undefined)[] = [];
    const signOut = held<[], undefined>();
    const emailStart = held<[string], DesktopHappyCloudEmailCodeResult>();
    const emailVerify = held<[string, string], DesktopHappyCloudEmailCodeResult>();
    /**
     * The connections the shell holds a live sign-in for, those whose sign-in
     * kept from an earlier run it is still restoring, and the ones in this app.
     */
    const session = new Set<string>();
    const restoring = new Set<string>();
    const app = new Set<string>();
    const sessionListeners = new Set<() => void>();
    const sessionsRead = () => ({
        loaded: true,
        sessions: new Map<string, ServerSession>([
            ...[...session].map((id): [string, ServerSession] => [
                id,
                { connectionId: id, state: "signedIn" },
            ]),
            ...[...restoring].map((id): [string, ServerSession] => [
                id,
                { connectionId: id, state: "restoring" },
            ]),
        ]),
    });
    let sessionsCopy = sessionsRead();
    const sessions = {
        get: () => (options.staleSessions ? sessionsCopy : sessionsRead()),
        subscribe(listener: () => void) {
            sessionListeners.add(listener);
            return () => void sessionListeners.delete(listener);
        },
        ...(options.staleSessions
            ? {
                  refresh: async () => {
                      sessionsCopy = sessionsRead();
                      for (const listener of sessionListeners) listener();
                      return true;
                  },
              }
            : {}),
    };
    /** Whose session the shell holds: who signed in last, until it ends. */
    const holder: { current: string | undefined } = { current: undefined };
    const keep = vi.fn<DesktopCloudConnectServers["keep"]>(async () => ({ ok: true }));
    const open = vi.fn<DesktopCloudConnectServers["open"]>();
    const forget = vi.fn<DesktopCloudConnectServers["forget"]>();
    const signInShow = vi.fn<NonNullable<DesktopCloudConnectServers["signInShow"]>>();
    const serverRemove = vi.fn(async (name: string) => {
        session.delete(`cloud-${name}`);
        app.delete(`cloud-${name}`);
    });
    /** The account's sign-out, answered at once unless the test holds it. */
    let signOutHeld = false;
    const accountSignOut = vi.fn(async () => {
        holder.current = undefined;
        if (signOutHeld) await signOut.fn();
    });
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
        availability:
            options.availability ?? (async () => ({ ok: true, value: { available: true } })),
        serverCreate: create.fn,
        serverJoin: vi.fn(),
        serverConnect: token.fn,
        imageRead: vi.fn(async () => undefined),
        serverRemove,
        accountSignOut,
        ...(options.email
            ? { emailCodeStart: emailStart.fn, emailCodeVerify: emailVerify.fn }
            : {}),
        passwordSignIn: vi.fn(),
        credentialScan: vi.fn(async () => []),
        credentialImport: vi.fn(async () => ({ ok: true as const, value: [] })),
        serverSignOut: vi.fn(async () => undefined),
        signInsKept: vi.fn(async () => true),
    };
    const store = desktopCloudConnectStoreCreate({
        cloud,
        bridge: {
            serverSignInBegin: async (_account, way) => {
                begun.push(way);
                attempts += 1;
                return {
                    ok: true,
                    value: { attemptId: `a${String(attempts)}`, host: "auth.example" },
                };
            },
            serverSignInFinish: finish.fn,
            serverSignInCancel: async () => undefined,
        },
        servers: { ask: ask.fn, keep, enter: enter.fn, open, forget, signInShow },
        memory,
        ...(options.photoCodec ? { photoCodec: options.photoCodec } : {}),
        ...(options.placeholderStillUrl
            ? { placeholderStillUrl: options.placeholderStillUrl }
            : {}),
        inApp: (connectionId) => app.has(connectionId),
        sessions,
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
        begun,
        signOut,
        emailStart,
        emailVerify,
        session,
        restoring,
        /** The shell says its sign-ins changed. */
        sessionsChanged() {
            sessionsCopy = sessionsRead();
            for (const listener of sessionListeners) listener();
        },
        sessionListeners,
        app,
        holder,
        keep,
        open,
        forget,
        signInShow,
        serverRemove,
        accountSignOut,
        /** From now on, the account's sign-out waits for the test to answer it. */
        signOutHold() {
            signOutHeld = true;
        },
        /** The browser's sign-in finishes as `who`: the shell holds that session now. */
        async signInFinished(who: string) {
            take(finish).answer({ ok: true, value: null });
            holder.current = who;
            await settle();
        },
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
        /**
         * The shell issues the server's token, as the real one does: it ends
         * whichever account's session it holds now, and saves the server's
         * connection, whose sign-in it holds from then on.
         */
        async tokenIssued(server: typeof ACME) {
            const call = take(token);
            expect(call.args).toEqual([server.id]);
            holder.current = undefined;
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
    expect(w.keep.mock.calls).toEqual([["cloud-acme", {}, expect.any(Function)]]);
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
    expect(w.keep.mock.calls).toEqual([["cloud-acme", {}, expect.any(Function)]]);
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
    // Each sign-in is told once. The first's list answered, but nobody saw
    // it, so whether that account is new is not told.
    expect(w.reports).toEqual([
        { kind: "signInCompleted", surface: "add_account", provider: "github" },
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
    // Nobody waits for it: the server is asked nothing, and the connection
    // the shell saved for it is removed again.
    expect(w.ask.count()).toBe(0);
    expect(w.serverRemove.mock.calls).toEqual([["acme"]]);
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
    // Back before the create is sent: it is never sent.
    w.store.back();
    expect(w.store.get()).toEqual({ ...FORM, name: "acme-two", back: true });
    await settle();
    expect(w.create.count()).toBe(0);
    // Back once it is out: what it answers changes nothing.
    w.store.serverCreate();
    await settle();
    w.store.back();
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
    expect(w.keep.mock.calls).toEqual([["cloud-acme", undefined, expect.any(Function)]]);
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
    // The create rejects: the account's list, read once, has no such
    // server, so the form says so, with the name still in it.
    w.store.serverCreate();
    await settle();
    take(w.create).reject(new Error("The bridge is gone."));
    await settle();
    take(w.list).answer({ ok: true, value: [] });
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
    // Not a refusal: the account's list is read once, and has no such server.
    take(w.list).answer({ ok: true, value: [] });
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

/*
 * The connect flow model's second version: a waitlisted server's sign-in is
 * saved before You're on the waitlist shows (`keep` answers), Use another
 * account works while the list loads or can't be read, and the name check
 * that finds the session over goes to the sign-in (`sessionEnded`).
 */

/** A promise the test settles when it chooses. */
function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((settle) => {
        resolve = settle;
    });
    return { promise, resolve };
}

it("shows You're on the waitlist only once the sign-in is saved, and a save that fails is Try again", async () => {
    const w = world();
    await w.opened([ACME, GUILD], { ...STEVE, serverWaitlist: true });
    const saving = deferred<{ ok: false; message: string }>();
    w.keep.mockImplementationOnce(() => saving.promise);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.keep.mock.calls).toEqual([["cloud-acme", undefined, expect.any(Function)]]);
    // Still Connecting, on its row, while the sign-in is saved.
    expect(w.store.get()).toMatchObject({ kind: "servers", joining: "s1" });
    saving.resolve({ ok: false, message: "Happy couldn't save this server's sign-in." });
    await settle();
    // Never the waitlist: Try again.
    expect(w.store.get()).toEqual({
        kind: "failed",
        message: "Happy couldn't save this server's sign-in.",
    });
    // Nobody was told it was joined.
    expect(w.reports).toEqual([]);
    w.store.connectConfirm();
    await settle();
    // The sign-in is held: no second token.
    expect(w.token.count()).toBe(1);
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.keep).toHaveBeenCalledTimes(2);
    expect(w.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    expect(w.reports).toEqual([{ kind: "serverJoined", connectionId: "cloud-acme" }]);
});

/*
 * Finding 1: the shell ends whichever account's session it holds as it
 * issues a server's token. A token for an account left must not end the
 * next one's, and the connection it saved for an ask nobody waits for any
 * more is removed again.
 */

it("holds the next sign-in until a token still on its way arrives, and removes the connection it saved", async () => {
    const w = world();
    await w.opened([ACME, GUILD]);
    w.holder.current = "first@example.com";
    // The first account presses Join; its token is slow.
    w.store.serverPick("s1");
    await settle();
    expect(w.token.count()).toBe(1);
    // Back, Use another account, and the second account chooses Google.
    w.store.back();
    w.store.back();
    expect(w.store.get()).toEqual({ kind: "welcome" });
    // The list Back read again, for the account left.
    await settle();
    take(w.list);
    take(w.account);
    w.store.signInStart("google");
    await vi.advanceTimersByTimeAsync(1_000);
    // The browser is not opened while the first account's token is on its way.
    expect(w.begun).toEqual([]);
    expect(w.store.get()).toEqual({ kind: "signingIn" });
    // The token arrives: the shell ends the session it holds, and saves the server.
    await w.tokenIssued(ACME);
    expect(w.begun).toEqual(["google"]);
    await w.signInFinished("second@example.com");
    // The second account's session is still its own.
    expect(w.holder.current).toBe("second@example.com");
    // The first account's server was not in this app before: removed again,
    // never asked, never shown as joined.
    expect(w.serverRemove.mock.calls).toEqual([["acme"]]);
    expect(w.forget.mock.calls).toEqual([["cloud-acme"]]);
    expect(w.app.has("cloud-acme")).toBe(false);
    expect(w.ask.count()).toBe(0);
    take(w.list).answer({ ok: true, value: [GUILD] });
    take(w.account).answer({ ok: true, value: { email: "second@example.com" } });
    await settle();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [GUILD_ROW] },
        account: { email: "second@example.com" },
    });
    expect(w.reports.filter((report) => report.kind === "serverJoined")).toEqual([]);
});

it("holds the next sign-in for a token no longer than ten seconds, and leaves a server kept before alone", async () => {
    const w = world();
    // In this app already, its sign-in ended: asking it needs a token.
    w.app.add("cloud-acme");
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    w.store.back();
    w.store.back();
    w.store.signInStart("github");
    await vi.advanceTimersByTimeAsync(9_999);
    expect(w.begun).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    // Nobody is held for ever.
    expect(w.begun).toEqual(["github"]);
    // The token arrives at last: the server was kept before, so it stays.
    await w.tokenIssued(ACME);
    expect(w.serverRemove).not.toHaveBeenCalled();
    expect(w.forget).not.toHaveBeenCalled();
});

/*
 * Finding 2: a name check that finds the session ended is the sign-in, not
 * a name refused, and no name check is "checking" for ever.
 */

it("goes to the sign-in when the name check finds the session ended, and stops checking at its limit", async () => {
    const ended = world({ availability: async () => SIGN_IN_REQUIRED });
    await ended.opened([]);
    await ended.named("acme");
    expect(ended.store.get()).toEqual({ kind: "welcome" });
    expect(ended.accountSignOut).toHaveBeenCalledTimes(1);
    expect(ended.store.surface()).toBe("sign_in_again");
    // A check that never answers.
    const silent = world({ availability: () => new Promise(() => undefined) });
    await silent.opened([]);
    await silent.named("acme");
    expect(silent.store.get()).toMatchObject({ name: "acme", availability: "checking" });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(silent.store.get()).toMatchObject({
        name: "acme",
        availability: "idle",
        error: "Happy Cloud didn't answer in time. Try again.",
    });
    // Reserving says so in its own way.
    const reserving = world({ availability: () => new Promise(() => undefined) });
    await reserving.opened([], { ...STEVE, serverWaitlist: true });
    await reserving.named("acme");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(reserving.store.get()).toMatchObject({ name: "acme", availability: "unreachable" });
});

/*
 * Finding 3: a create whose answer was lost, and the repeat the server
 * answers `200`, which the shell reports as a failure, are found in the
 * account's list and connected.
 */

it("finds a create whose answer was lost in the account's list, and connects it from the form", async () => {
    const w = world();
    await w.opened([GUILD]);
    w.store.createOpen();
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    // The create went through; its answer didn't reach the window in time.
    take(w.create).answer({ ok: false, code: "timed_out", message: "Timed out." });
    await settle();
    // Read once: not listed yet.
    take(w.list).answer({ ok: true, value: [GUILD] });
    await settle();
    expect(w.store.get()).toMatchObject({ kind: "create", name: "acme", error: "Timed out." });
    // Create again: the server answers the repeat with `200` and the server it
    // made, which the shell reports as a failure without a code.
    w.store.serverCreate();
    await settle();
    take(w.create).answer({
        ok: false,
        code: "failed",
        message: "The server couldn't be created.",
    });
    await settle();
    take(w.list).answer({ ok: true, value: [GUILD, ACME] });
    await settle();
    // Made: connected from the form, as any server made there.
    await w.tokenIssued(ACME);
    expect(w.store.get()).toMatchObject({ kind: "create", name: "acme", busy: true });
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    take(w.enter).answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme"]]);
    expect(w.create.count()).toBe(2);
    // A name refused is not looked for.
    const taken = world();
    await taken.opened([]);
    await taken.named("acme");
    taken.store.serverCreate();
    await settle();
    take(taken.create).answer({ ok: false, code: "taken", message: "That name is taken." });
    await settle();
    expect(taken.list.count()).toBe(1);
    expect(taken.store.get()).toMatchObject({ error: "That name is taken." });
});

/*
 * Finding 4: a sign-in whose session is refused at once returns to the step
 * it came from, as it was; Try again signs in the way the person was using.
 */

it("returns an email sign-in refused at once to the code step, address and code intact", async () => {
    const w = world({ email: true });
    w.store.connectOpen();
    await settle();
    take(w.list).answer(SIGN_IN_REQUIRED);
    take(w.account).answer(SIGN_IN_REQUIRED);
    await settle();
    // GitHub first, then the person changes their mind for email.
    w.store.signInStart("github");
    await settle();
    w.store.back();
    expect(w.store.get()).toEqual({ kind: "welcome", emailSignIn: true });
    w.store.emailOpen();
    w.store.emailUpdate("steve@example.com");
    w.store.emailCodeSend();
    await settle();
    take(w.emailStart).answer({ ok: true });
    await settle();
    w.store.emailCodeUpdate("123456");
    w.store.emailCodeVerify();
    await settle();
    const verified = take(w.emailVerify);
    expect(verified.args).toEqual(["steve@example.com", "123456"]);
    // Verified, but the first list read says the session is not taken.
    verified.answer({ ok: true });
    await settle();
    take(w.list).answer(SIGN_IN_REQUIRED);
    take(w.account).answer(SIGN_IN_REQUIRED);
    await settle();
    expect(w.store.get()).toEqual({
        kind: "emailCode",
        email: "steve@example.com",
        code: "123456",
        resendIn: 60,
        error: "Signing in didn't work.",
    });
    // Try again is the same code, by email, never the browser.
    w.store.emailCodeVerify();
    await settle();
    expect(take(w.emailVerify).args).toEqual(["steve@example.com", "123456"]);
    expect(w.begun).toEqual(["github"]);
});

it("signs in again the way that was refused: Try again after Google is Google", async () => {
    const w = world();
    w.store.connectOpen();
    await settle();
    take(w.list).answer(SIGN_IN_REQUIRED);
    take(w.account).answer(SIGN_IN_REQUIRED);
    await settle();
    w.store.signInStart("google");
    await settle();
    await w.signInFinished("steve@example.com");
    take(w.list).answer(SIGN_IN_REQUIRED);
    take(w.account).answer(SIGN_IN_REQUIRED);
    await settle();
    expect(w.store.get()).toEqual({ kind: "failed", message: "Signing in didn't work." });
    w.store.connectConfirm();
    await settle();
    expect(w.begun).toEqual(["google", "google"]);
});

/*
 * Finding 5: an answer nobody waits for changes nothing the person can see:
 * a row's name, the server Join uses, whether an account is new.
 */

it("changes no row and no server Join uses from a list nobody waits for", async () => {
    const w = world();
    await w.opened([ACME]);
    // Read again as the window comes back; + is pressed before it answers.
    w.store.serversRefresh();
    await settle();
    const stale = { first: take(w.list), account: take(w.account) };
    w.store.createOpen();
    w.store.back();
    await settle();
    // The list read nobody waits for answers with another server by the same name.
    stale.first.answer({
        ok: true,
        value: [{ id: "s9", name: "acme", displayName: "Someone else's", url: "https://x" }],
    });
    stale.account.answer({ ok: true, value: STEVE });
    await settle();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [ACME_ROW] },
        account: STEVE,
    });
    // Join is for the server the person sees.
    w.store.serverPick("s1");
    await settle();
    expect(take(w.token).args).toEqual(["s1"]);
});

/*
 * Finding 6: the sign-out every sign-in waits on, and the email steps, have
 * limits.
 */

it("waits for a sign-out no longer than five seconds, and an email step no longer than thirty", async () => {
    const w = world();
    w.signOutHold();
    await w.opened([ACME]);
    // Use another account; the shell never says the session ended.
    w.store.back();
    w.store.signInStart("github");
    await vi.advanceTimersByTimeAsync(4_999);
    expect(w.begun).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(w.begun).toEqual(["github"]);
    // Email: a code sent that is never answered, then one checked that is never answered.
    const e = world({ email: true });
    e.store.connectOpen();
    await settle();
    take(e.list).answer(SIGN_IN_REQUIRED);
    take(e.account).answer(SIGN_IN_REQUIRED);
    await settle();
    e.store.emailOpen();
    e.store.emailUpdate("steve@example.com");
    e.store.emailCodeSend();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(e.store.get()).toEqual({
        kind: "email",
        email: "steve@example.com",
        error: "Happy Cloud didn't answer in time. Try again.",
    });
    // The send that timed out answers nobody.
    take(e.emailStart);
    e.store.emailCodeSend();
    await settle();
    take(e.emailStart).answer({ ok: true });
    await settle();
    e.store.emailCodeUpdate("123456");
    e.store.emailCodeVerify();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(e.store.get()).toMatchObject({
        kind: "emailCode",
        code: "123456",
        error: "Happy Cloud didn't answer in time. Try again.",
    });
    // Not busy any more: the code can be checked again.
    expect(e.store.get()).toMatchObject({ busy: undefined });
    // The late word that it worked changes nothing.
    take(e.emailVerify).answer({ ok: true });
    await settle();
    expect(e.store.get()).toMatchObject({ kind: "emailCode" });
});

/*
 * Finding 7, the connect flow's side: a server that did not land answers
 * `enter` with a failure, and nothing opens (the directory's side is in
 * `happyAgentDirectoryAccess.test.ts`).
 */

it("opens nothing when the server didn't land, and Try again asks it again", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    take(w.enter).answer({ ok: false, message: "Happy couldn't finish opening this server." });
    await settle();
    expect(w.store.get()).toEqual({
        kind: "failed",
        message: "Happy couldn't finish opening this server.",
    });
    expect(w.open).not.toHaveBeenCalled();
    w.store.connectConfirm();
    await settle();
    expect(w.ask.count()).toBe(2);
    expect(w.token.count()).toBe(1);
});

/*
 * Finding 8: the picture chosen on the create step goes with the
 * reservation, so the server is given it when it lets its member in.
 */

/** A PNG's header, `size` pixels square: enough for the picture checks to read. */
function png(size: number): Blob {
    const bytes = new Uint8Array(33);
    const view = new DataView(bytes.buffer);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    view.setUint32(8, 13);
    bytes.set([0x49, 0x48, 0x44, 0x52], 12);
    view.setUint32(16, size);
    view.setUint32(20, size);
    return new Blob([bytes], { type: "image/png" });
}

/** Which of the test's pictures an image is, by its width. */
const pictureSize = (created: { readonly picture?: { readonly data: ArrayBuffer } } | undefined) =>
    created?.picture ? new DataView(created.picture.data).getUint32(16) : undefined;

it("keeps the chosen picture with a plain create that comes back waitlisted, and gives it once let in", async () => {
    const placeholder = Buffer.from(await png(2).arrayBuffer()).toString("base64");
    const w = world({
        // A picture chosen is cropped to a 1-pixel square; the placeholder is 2.
        photoCodec: {
            open: async () => ({
                imageUrl: "blob:source",
                width: 64,
                height: 64,
                crop: async () => png(1),
                close: () => undefined,
            }),
        },
        placeholderStillUrl: () => `data:image/png;base64,${placeholder}`,
    });
    await w.opened([]);
    const picture = w.store.picture!;
    await picture.pictureChoose(png(64));
    await picture.pictureCropConfirm({ x: 0, y: 0, size: 64 });
    expect(picture.get().picked).toBeDefined();
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    take(w.create).answer({ ok: true, value: ACME });
    await settle();
    await w.tokenIssued(ACME);
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    // Kept with the picture chosen.
    expect(w.keep).toHaveBeenCalledTimes(1);
    expect(pictureSize(w.keep.mock.calls[0][1])).toBe(1);
    expect(w.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    // The form, and the picture store with it, are gone; let in, the
    // server is still given the picture chosen, not the placeholder.
    expect(picture.get().picked).toBeUndefined();
    await vi.advanceTimersByTimeAsync(5_000);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    const entering = take(w.enter);
    expect(pictureSize(entering.args[1])).toBe(1);
});

/*
 * Finding 9: while an invitation covers the flow's screen, answers and ticks
 * wait; and the account's servers on show are read again now and then.
 */

it("holds answers and ticks while an invitation covers the screen, and gives them once it is gone", async () => {
    const w = world();
    w.session.add("cloud-acme");
    w.app.add("cloud-acme");
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(w.ask.count()).toBe(2);
    // An invitation is drawn over the reservation; the server lets the member in.
    w.store.coveredUpdate(true);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    // Nothing moves under it: no sign-in, and no more asking.
    expect(w.enter.count()).toBe(0);
    expect(w.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(w.ask.count()).toBe(2);
    // On top again: the answer that came meanwhile.
    w.store.coveredUpdate(false);
    await settle();
    expect(w.enter.count()).toBe(1);
    take(w.enter).answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme"]]);
});

it("reads the account's servers on show again every twenty seconds, but not while covered", async () => {
    const w = world();
    await w.opened([ACME]);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(w.list.count()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(w.list.count()).toBe(2);
    // Someone added this account to another server.
    take(w.list).answer({ ok: true, value: [ACME, GUILD] });
    take(w.account).answer({ ok: true, value: STEVE });
    await settle();
    expect(w.store.get()).toMatchObject({
        servers: { status: "ready", servers: [ACME_ROW, GUILD_ROW] },
    });
    w.store.coveredUpdate(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(w.list.count()).toBe(2);
    w.store.coveredUpdate(false);
    expect(w.list.count()).toBe(2);
    await settle();
    // One read for the ticks held.
    expect(w.list.count()).toBe(3);
});

/*
 * Finding 10: a create is told as the person saw it, once: a timeout as a
 * timeout, a late success not at all, a create left with Back not at all.
 */

it("tells a create that timed out as timed out, once, and nothing for one nobody waits for", async () => {
    const w = world();
    await w.opened([]);
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(w.reports).toEqual([
        { kind: "serverCreated", result: { ok: false, code: "timed_out" }, durationMs: 30_000 },
    ]);
    // It succeeds after the form said it failed: nothing more is told.
    take(w.create).answer({ ok: true, value: ACME });
    await settle();
    // Created again and left with Back before the answer: nothing told either.
    w.store.serverCreate();
    await settle();
    w.store.back();
    take(w.create).answer({ ok: true, value: ACME });
    await settle();
    expect(w.reports).toHaveLength(1);
});

/*
 * Finding 11: a list that couldn't be read offers Try again and Use another
 * account, and both work; so does Use another account while it loads.
 */

it("offers Try again and Use another account when the list can't be read, and while it loads", async () => {
    const w = world();
    w.store.connectOpen();
    await settle();
    take(w.list).answer({ ok: false, code: "remote_unavailable", message: "Offline." });
    take(w.account).answer({ ok: true, value: STEVE });
    await settle();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "error", message: "Offline." },
    });
    w.store.serversRetry();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    // Use another account while it loads.
    w.store.back();
    expect(w.store.get()).toEqual({ kind: "welcome" });
    expect(w.accountSignOut).toHaveBeenCalledTimes(1);
    // And from the list that can't be read.
    w.store.signInStart("github");
    await settle();
    await w.signInFinished("other@example.com");
    // The list the account left answers late: it changes nothing.
    take(w.list).answer({ ok: true, value: [ACME] });
    take(w.account).answer({ ok: true, value: STEVE });
    await settle();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    take(w.list).answer({ ok: false, code: "remote_unavailable", message: "Offline." });
    take(w.account).answer({ ok: true, value: STEVE });
    await settle();
    expect(w.store.get()).toMatchObject({ servers: { status: "error" } });
    w.store.back();
    expect(w.store.get()).toEqual({ kind: "welcome" });
    expect(w.accountSignOut).toHaveBeenCalledTimes(2);
});

/*
 * Review round 2. A late answer undoes nothing a later attempt did; what is
 * held belongs to the account it was asked as; nothing is written for an
 * answer the flow does not take, nor under an invitation.
 */

const TIMED_OUT = "Happy Cloud didn't answer in time. Try again.";

it("never removes a server a retry opened when the first ask answers late, even after the flow closed", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    // New to this app: its token is saved, and the server takes too long to answer.
    await w.tokenIssued(ACME);
    const first = take(w.ask);
    await vi.advanceTimersByTimeAsync(45_000);
    expect(w.store.get()).toEqual({ kind: "failed", message: TIMED_OUT });
    // Try again takes on the sign-in already saved, and gets in.
    w.store.connectConfirm();
    await settle();
    expect(w.token.count()).toBe(1);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    take(w.enter).answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme"]]);
    w.store.connectOpen();
    w.store.connectCancel();
    // The first ask answers at last, with the flow closed: nothing is undone.
    first.answer({ ok: true, access: "active" });
    await settle();
    expect(w.serverRemove).not.toHaveBeenCalled();
    expect(w.forget).not.toHaveBeenCalled();
    expect(w.app.has("cloud-acme")).toBe(true);
});

it("never removes a server an invitation signed in to, and closing the flow for it lets go of nothing held", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    const asked = take(w.ask);
    // An invitation to the same server is drawn over the flow and joins it:
    // it signs in to the server, then the flow gives way before the cover goes.
    w.store.coveredUpdate(true);
    w.store.connectionAdopt("cloud-acme");
    w.store.connectCancel();
    asked.answer({ ok: true, access: "active" });
    await settle();
    w.store.coveredUpdate(false);
    await settle();
    expect(w.store.get()).toBeUndefined();
    expect(w.enter.count()).toBe(0);
    expect(w.open).not.toHaveBeenCalled();
    expect(w.serverRemove).not.toHaveBeenCalled();
    expect(w.forget).not.toHaveBeenCalled();
});

it("drops an expiry held for the account an invitation replaced, and reads the servers as the new one", async () => {
    const w = world();
    w.store.connectOpen();
    await settle();
    // An invitation covers the list being read; the read says the session ended.
    w.store.coveredUpdate(true);
    take(w.list).answer(SIGN_IN_REQUIRED);
    take(w.account).answer(SIGN_IN_REQUIRED);
    await settle();
    // Inside the invitation, another account signs in; the invitation closes.
    w.store.accountChanged("signedIn");
    w.store.coveredUpdate(false);
    await settle();
    expect(w.accountSignOut).not.toHaveBeenCalled();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    take(w.list).answer({ ok: true, value: [GUILD] });
    take(w.account).answer({ ok: true, value: { email: "b@example.com" } });
    await settle();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [GUILD_ROW] },
        account: { email: "b@example.com" },
    });
    expect(w.accountSignOut).not.toHaveBeenCalled();
});

it("puts a server's screen from the list up again as the account there now, and an old expiry signs nobody out", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    // The token is asked as the account the invitation then replaces.
    w.store.coveredUpdate(true);
    take(w.token).answer(SIGN_IN_REQUIRED);
    await settle();
    w.store.accountChanged("signedIn");
    // Who is signed in now is read: another account.
    take(w.account).answer({ ok: true, value: { email: "second@example.com" } });
    w.store.coveredUpdate(false);
    await settle();
    // Nobody is signed out, and the servers are read as the account there now.
    expect(w.accountSignOut).not.toHaveBeenCalled();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
});

it("holds the name check's word while covered, and drops it once the account changed", async () => {
    const check = held<[string], Awaited<ReturnType<DesktopHappyCloud["availability"]>>>();
    // Covered: the session it found ended is heard only once the invitation goes.
    const same = world({ availability: check.fn });
    await same.opened([]);
    await same.named("acme");
    same.store.coveredUpdate(true);
    take(check).answer(SIGN_IN_REQUIRED);
    await settle();
    expect(same.accountSignOut).not.toHaveBeenCalled();
    expect(same.store.get()).toMatchObject({ kind: "create", name: "acme" });
    same.store.coveredUpdate(false);
    expect(same.store.get()).toEqual({ kind: "welcome" });
    expect(same.accountSignOut).toHaveBeenCalledTimes(1);
    // Another account signed in under the invitation: the old word ends nobody.
    const switched = world({ availability: check.fn });
    await switched.opened([]);
    await switched.named("acme");
    switched.store.coveredUpdate(true);
    take(check).answer(SIGN_IN_REQUIRED);
    await settle();
    switched.store.accountChanged("signedIn");
    take(switched.account).answer({ ok: true, value: { email: "second@example.com" } });
    switched.store.coveredUpdate(false);
    await settle();
    expect(switched.accountSignOut).not.toHaveBeenCalled();
    expect(switched.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
});

it("writes nothing for a keep dismissed while its picture is read, and nothing under an invitation", async () => {
    // The placeholder's bytes, read each time a keep needs them.
    let image = deferred<Response>();
    vi.stubGlobal("fetch", () => image.promise);
    const codec: HappyAgentProfilePhotoCodec = {
        open: async () => {
            throw new Error("No picture is chosen here.");
        },
    };
    const stillUrl = () => "https://assets.example/still.png";
    const keepWaiting = async (w: ReturnType<typeof world>) => {
        await w.opened([]);
        await w.named("acme");
        w.store.serverCreate();
        await settle();
        take(w.create).answer({ ok: true, value: ACME });
        await settle();
        await w.tokenIssued(ACME);
        take(w.ask).answer({ ok: true, access: "waitlisted" });
        await settle();
    };
    try {
        const dismissed = world({ photoCodec: codec, placeholderStillUrl: stillUrl });
        await keepWaiting(dismissed);
        // The placeholder is being read; the person closes the flow.
        dismissed.store.connectCancel();
        image.resolve(new Response(null, { status: 404 }));
        await settle();
        expect(dismissed.keep).not.toHaveBeenCalled();

        image = deferred<Response>();
        const covered = world({ photoCodec: codec, placeholderStillUrl: stillUrl });
        await keepWaiting(covered);
        covered.store.coveredUpdate(true);
        image.resolve(new Response(null, { status: 404 }));
        await settle();
        expect(covered.keep).not.toHaveBeenCalled();
        covered.store.coveredUpdate(false);
        await settle();
        expect(covered.keep).toHaveBeenCalledTimes(1);
        expect(covered.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    } finally {
        vi.unstubAllGlobals();
    }
});

it("signs in again the way chosen when the browser's sign-in rejects", async () => {
    const w = world();
    w.store.connectOpen();
    await settle();
    take(w.list).answer(SIGN_IN_REQUIRED);
    take(w.account).answer(SIGN_IN_REQUIRED);
    await settle();
    w.store.signInStart("google");
    await settle();
    take(w.finish).reject(new Error("The bridge is gone."));
    await settle();
    expect(w.store.get()).toEqual({
        kind: "failed",
        message: "Happy Cloud isn't reachable right now.",
    });
    w.store.connectConfirm();
    await settle();
    expect(w.begun).toEqual(["google", "google"]);
});

it("tells a server joined once it opens after its first ask failed", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    take(w.ask).answer({ ok: false, message: "Happy couldn't finish signing in to this server." });
    await settle();
    expect(w.store.get()).toMatchObject({ kind: "failed" });
    w.store.connectConfirm();
    await settle();
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    take(w.enter).answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme"]]);
    expect(w.reports).toEqual([{ kind: "serverJoined", connectionId: "cloud-acme" }]);
});

it("times a create found by the list after it, not before", async () => {
    const w = world();
    await w.opened([]);
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    take(w.create).answer({
        ok: false,
        code: "failed",
        message: "The server couldn't be created.",
    });
    await settle();
    await vi.advanceTimersByTimeAsync(9_000);
    take(w.list).answer({ ok: true, value: [ACME] });
    await settle();
    expect(w.reports).toEqual([
        {
            kind: "serverCreated",
            result: { ok: true, connectionId: "cloud-acme" },
            durationMs: 9_000,
        },
    ]);
});

/*
 * `expired` is the session of the account the flow acts as. A kept server's
 * own screen has no account under it: its ended sign-in is never renewed
 * through whichever account is signed in, and never a reason to sign anybody
 * out. It is shown as ended, where the person signs in to it again; one still
 * being restored has not ended, and is waited for.
 */

it("never asks the account for a kept server whose own sign-in ended, and shows it as ended", async () => {
    const w = world();
    await w.opened([ACME], { email: "b@example.com" });
    w.store.connectCancel();
    w.app.add("cloud-acme");
    const listed = w.list.count();
    w.store.waitlistShow("acme");
    await settle();
    // No account is read, no token asked for, nobody signed out.
    expect(w.list.count()).toBe(listed);
    expect(w.token.count()).toBe(0);
    expect(w.accountSignOut).not.toHaveBeenCalled();
    // The reservation gives way to the server itself, signed out.
    expect(w.store.get()).toBeUndefined();
    expect(w.signInShow.mock.calls).toEqual([["cloud-acme"]]);
});

it("waits for a kept server's sign-in still being restored, and offers a sign-in only once it ended", async () => {
    // Restored: the reservation stays up, and is asked once it is.
    const restored = world();
    restored.app.add("cloud-acme");
    restored.restoring.add("cloud-acme");
    restored.store.waitlistShow("acme");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(restored.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    expect(restored.ask.count()).toBe(0);
    expect(restored.signInShow).not.toHaveBeenCalled();
    restored.restoring.delete("cloud-acme");
    restored.session.add("cloud-acme");
    restored.sessionsChanged();
    await settle();
    take(restored.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(restored.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    expect(restored.token.count()).toBe(0);
    expect(restored.signInShow).not.toHaveBeenCalled();
    expect(restored.sessionListeners.size).toBe(0);
    // Refused once restored: only then is the sign-in offered.
    const ended = world();
    ended.app.add("cloud-acme");
    ended.restoring.add("cloud-acme");
    ended.store.waitlistShow("acme");
    await settle();
    expect(ended.signInShow).not.toHaveBeenCalled();
    ended.restoring.delete("cloud-acme");
    ended.sessionsChanged();
    await settle();
    expect(ended.store.get()).toBeUndefined();
    expect(ended.signInShow.mock.calls).toEqual([["cloud-acme"]]);
    expect(ended.token.count()).toBe(0);
    // Still restoring at the ask's limit: not answered, so the reservation
    // stays and asks again on its next tick, never offering a sign-in.
    const slow = world();
    slow.app.add("cloud-acme");
    slow.restoring.add("cloud-acme");
    slow.store.waitlistShow("acme");
    await vi.advanceTimersByTimeAsync(45_000);
    expect(slow.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    expect(slow.sessionListeners.size).toBe(0);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(slow.sessionListeners.size).toBe(1);
    expect(slow.signInShow).not.toHaveBeenCalled();
    expect(slow.token.count()).toBe(0);
    // From a server's Try again rather than its reservation, the same limit is a failure.
    const retried = world();
    await retried.opened([ACME]);
    retried.app.add("cloud-acme");
    retried.restoring.add("cloud-acme");
    retried.store.serverPick("s1");
    await vi.advanceTimersByTimeAsync(45_000);
    expect(retried.store.get()).toMatchObject({ kind: "failed" });
    expect(retried.token.count()).toBe(0);
});

/*
 * Review round 3.
 */

it("never removes a server an invitation adopted while the flow's token for it was still on its way", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    expect(w.token.count()).toBe(1);
    // An invitation joins the same server, adopts it, and the flow gives way.
    w.store.coveredUpdate(true);
    w.store.connectionAdopt("cloud-acme");
    w.store.connectCancel();
    // Only now does the flow's own token come back.
    await w.tokenIssued(ACME);
    w.store.coveredUpdate(false);
    await settle();
    expect(w.serverRemove).not.toHaveBeenCalled();
    expect(w.forget).not.toHaveBeenCalled();
    expect(w.app.has("cloud-acme")).toBe(true);
});

it("removes a connection two abandoned asks saved once the last of them is answered, whichever answers first", async () => {
    for (const order of ["retryFirst", "firstFirst"] as const) {
        const w = world();
        await w.opened([ACME]);
        w.store.serverPick("s1");
        await settle();
        // The first ask saves the server's sign-in, then times out waiting for it.
        await w.tokenIssued(ACME);
        const first = take(w.ask);
        await vi.advanceTimersByTimeAsync(45_000);
        expect(w.store.get()).toEqual({ kind: "failed", message: TIMED_OUT });
        // Try again, then Cancel.
        w.store.connectConfirm();
        await settle();
        const retry = take(w.ask);
        w.store.connectCancel();
        const answers = order === "retryFirst" ? [retry, first] : ([first, retry] as const);
        answers[0].answer({ ok: true, access: "active" });
        await settle();
        expect(w.serverRemove, order).not.toHaveBeenCalled();
        answers[1].answer({ ok: true, access: "active" });
        await settle();
        expect(w.serverRemove.mock.calls, order).toEqual([["acme"]]);
        expect(w.forget.mock.calls, order).toEqual([["cloud-acme"]]);
        expect(w.enter.count(), order).toBe(0);
        expect(w.open, order).not.toHaveBeenCalled();
    }
});

it("leaves a server's admission for the account an invitation replaced unopened, and lists the new account's servers", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    // Under an invitation the server lets the first account in.
    w.store.coveredUpdate(true);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    // Inside it, another account signs in; it closes without entering its server.
    w.store.accountChanged("signedIn");
    take(w.account).answer({ ok: true, value: { email: "second@example.com" } });
    w.store.coveredUpdate(false);
    await settle();
    expect(w.enter.count()).toBe(0);
    expect(w.open).not.toHaveBeenCalled();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    take(w.list).answer({ ok: true, value: [GUILD] });
    take(w.account).answer({ ok: true, value: { email: "b@example.com" } });
    await settle();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "ready", servers: [GUILD_ROW] },
        account: { email: "b@example.com" },
    });
    // The first account's server, joined here for nobody now, is removed again.
    expect(w.serverRemove.mock.calls).toEqual([["acme"]]);
    expect(w.open).not.toHaveBeenCalled();
});

it("keeps a kept server's own screen up through an account change", async () => {
    const w = world();
    w.app.add("cloud-acme");
    w.session.add("cloud-acme");
    w.store.waitlistShow("acme");
    await settle();
    w.store.coveredUpdate(true);
    w.store.accountChanged("signedIn");
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    w.store.coveredUpdate(false);
    await settle();
    expect(w.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    expect(w.list.count()).toBe(0);
});

it("asks the shell for nothing for a ticket under an invitation, and nothing for one it no longer waits for", async () => {
    const w = world();
    await w.opened([]);
    await w.named("acme");
    // Covered as Create is pressed: the create waits for the screen to be on top.
    w.store.serverCreate();
    w.store.coveredUpdate(true);
    await settle();
    expect(w.create.count()).toBe(0);
    w.store.coveredUpdate(false);
    await settle();
    expect(w.create.count()).toBe(1);
    take(w.create).answer({ ok: true, value: ACME });
    await settle();
    // The same for the token, and once the flow is closed under the
    // invitation, it is never asked for.
    expect(w.token.count()).toBe(1);
    const tokenCovered = world();
    await tokenCovered.opened([ACME]);
    tokenCovered.store.coveredUpdate(true);
    tokenCovered.store.serverPick("s1");
    await settle();
    tokenCovered.store.connectCancel();
    tokenCovered.store.coveredUpdate(false);
    await settle();
    expect(tokenCovered.token.count()).toBe(0);
    expect(tokenCovered.accountSignOut).not.toHaveBeenCalled();
});

it("enters a server only while the flow still waits for it with nothing over it", async () => {
    // The placeholder's bytes, read as the server the form made is entered.
    let image = deferred<Response>();
    vi.stubGlobal("fetch", () => image.promise);
    const codec: HappyAgentProfilePhotoCodec = {
        open: async () => {
            throw new Error("No picture is chosen here.");
        },
    };
    const stillUrl = () => "https://assets.example/still.png";
    const letIn = async (w: ReturnType<typeof world>) => {
        await w.opened([]);
        await w.named("acme");
        w.store.serverCreate();
        await settle();
        take(w.create).answer({ ok: true, value: ACME });
        await settle();
        await w.tokenIssued(ACME);
        take(w.ask).answer({ ok: true, access: "active" });
        await settle();
    };
    try {
        // Closed while the picture is read: nothing is entered.
        const closed = world({ photoCodec: codec, placeholderStillUrl: stillUrl });
        await letIn(closed);
        closed.store.connectCancel();
        image.resolve(new Response(null, { status: 404 }));
        await settle();
        expect(closed.enter.count()).toBe(0);
        // Covered while it is read: entered once the invitation is gone.
        image = deferred<Response>();
        const covered = world({ photoCodec: codec, placeholderStillUrl: stillUrl });
        await letIn(covered);
        covered.store.coveredUpdate(true);
        image.resolve(new Response(null, { status: 404 }));
        await settle();
        expect(covered.enter.count()).toBe(0);
        covered.store.coveredUpdate(false);
        await settle();
        expect(covered.enter.count()).toBe(1);
    } finally {
        vi.unstubAllGlobals();
    }
});

it("never leaves the name typed last checking: an older check's word never takes its place", async () => {
    const check = held<[string], Awaited<ReturnType<DesktopHappyCloud["availability"]>>>();
    const w = world({ availability: check.fn });
    await w.opened([]);
    await w.named("alpha");
    await w.named("bravo");
    expect(check.waiting.map((call) => call.args[0])).toEqual(["alpha", "bravo"]);
    w.store.coveredUpdate(true);
    const [alpha, bravo] = [take(check), take(check)];
    // The current name answers first, the older one after.
    bravo.answer({ ok: true, value: { available: true } });
    await settle();
    alpha.answer({ ok: true, value: { available: false, reason: "taken" } });
    await settle();
    w.store.coveredUpdate(false);
    expect(w.store.get()).toMatchObject({
        kind: "create",
        name: "bravo",
        availability: "available",
    });
    w.store.serverCreate();
    await settle();
    expect(w.create.waiting.map((call) => call.args[0])).toEqual(["bravo"]);
});

it("ends with the name typed last checked, whatever order the checks under an invitation answer in", async () => {
    for (const currentFirst of [true, false]) {
        const check = held<[string], Awaited<ReturnType<DesktopHappyCloud["availability"]>>>();
        const w = world({ availability: check.fn });
        await w.opened([]);
        await w.named("alpha");
        await w.named("bravo");
        w.store.coveredUpdate(true);
        const [alpha, bravo] = [take(check), take(check)];
        const answers = [
            () => bravo.answer({ ok: true, value: { available: true } }),
            () => alpha.answer({ ok: true, value: { available: false, reason: "taken" } }),
        ];
        if (!currentFirst) answers.reverse();
        for (const answer of answers) {
            answer();
            await settle();
        }
        w.store.coveredUpdate(false);
        await vi.advanceTimersByTimeAsync(800);
        // The current name's own word, held, ends its check: one check per
        // name typed, and nothing asked again.
        expect(check.count()).toBe(2);
        expect(w.store.get()).toMatchObject({
            kind: "create",
            name: "bravo",
            availability: "available",
        });
    }
});

it("checks the name again, exactly once, when its word was for the session the same account replaced", async () => {
    const check = held<[string], Awaited<ReturnType<DesktopHappyCloud["availability"]>>>();
    const w = world({ availability: check.fn });
    await w.opened([]);
    await w.named("acme");
    expect(check.count()).toBe(1);
    // Under an invitation the same account signs in again, and the check
    // asked under its session before says that session ended.
    w.store.coveredUpdate(true);
    w.store.accountChanged("signedIn");
    take(w.account).answer({ ok: true, value: STEVE });
    take(check).answer(SIGN_IN_REQUIRED);
    await settle();
    w.store.coveredUpdate(false);
    await vi.advanceTimersByTimeAsync(800);
    // Nobody is signed out; the name is asked about once more.
    expect(w.accountSignOut).not.toHaveBeenCalled();
    expect(check.count()).toBe(2);
    take(check).answer({ ok: true, value: { available: true } });
    await settle();
    expect(w.store.get()).toMatchObject({
        kind: "create",
        name: "acme",
        availability: "available",
    });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(check.count()).toBe(2);
});

it("makes no server once its flow is closed in the turn an invitation over it closes", async () => {
    const w = world();
    await w.opened([]);
    await w.named("acme");
    w.store.serverCreate();
    // An invitation opens over the flow before the create is sent.
    w.store.coveredUpdate(true);
    await settle();
    expect(w.create.count()).toBe(0);
    // It closes, and in the very next turn the person closes the flow.
    let madeBeforeClosing = -1;
    w.store.coveredUpdate(false);
    queueMicrotask(() => {
        madeBeforeClosing = w.create.count();
        w.store.connectCancel();
    });
    await settle();
    // Whatever was sent, was sent while the flow still waited for it.
    expect(w.create.count()).toBe(madeBeforeClosing);
});

it("asks a server's token again when the same account signs in under an invitation, never signing it out", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    expect(w.token.count()).toBe(1);
    // Under an invitation the same account signs in again; the token asked
    // under its session before is refused for that session.
    w.store.coveredUpdate(true);
    w.store.accountChanged("signedIn");
    take(w.token).answer(SIGN_IN_REQUIRED);
    await settle();
    // Who is signed in now is read: the account the flow acts as.
    take(w.account).answer({ ok: true, value: STEVE });
    w.store.coveredUpdate(false);
    await settle();
    // Asked again under the new session, inside the same effect.
    expect(w.accountSignOut).not.toHaveBeenCalled();
    expect(w.token.count()).toBe(2);
    expect(w.store.get()).toMatchObject({ kind: "servers", joining: "s1" });
    await w.tokenIssued(ACME);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    take(w.enter).answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme"]]);
});

it("keeps what was held for the same account signed in again under an invitation", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    // The server lets the account in under an invitation, where the same
    // account then signs in again.
    w.store.coveredUpdate(true);
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    w.store.accountChanged("signedIn");
    take(w.account).answer({ ok: true, value: STEVE });
    w.store.coveredUpdate(false);
    await settle();
    // The admission is the account's: the server is entered, the list not read again.
    expect(w.list.count()).toBe(1);
    take(w.enter).answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme"]]);
});

it("reads the servers again for an account it cannot tell is the same", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.coveredUpdate(true);
    w.store.accountChanged("signedIn");
    // Who signed in cannot be read.
    take(w.account).answer({ ok: false, code: "unreachable", message: "No." });
    w.store.coveredUpdate(false);
    await settle();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
    expect(w.accountSignOut).not.toHaveBeenCalled();
});

it("never lets a read of who signed in before a sign-out decide for a sign-in after it", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.coveredUpdate(true);
    w.store.accountChanged("signedIn");
    // "Use another account", and someone signs in again, before the first read answers.
    w.store.accountChanged("signedOut");
    w.store.accountChanged("signedIn");
    // The first read: the session before the sign-out's, the same account.
    take(w.account).answer({ ok: true, value: STEVE });
    w.store.coveredUpdate(false);
    await settle();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "loading" },
        accountUnknown: true,
    });
    // Who signed in after it: another account, whose servers are read.
    take(w.account).answer({ ok: true, value: { email: "rae@example.com" } });
    await settle();
    expect(w.list.count()).toBe(2);
});

it("shows nothing of the account before while it reads who an invitation signed in, once the invitation closes", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.coveredUpdate(true);
    w.store.accountChanged("signedIn");
    // The invitation closes before who signed in is known.
    w.store.coveredUpdate(false);
    await settle();
    expect(w.store.get()).toEqual({
        kind: "servers",
        servers: { status: "loading" },
        accountUnknown: true,
    });
    // Nothing of the list before can be pressed meanwhile.
    w.store.serverPick("s1");
    w.store.createOpen();
    await settle();
    expect(w.token.count()).toBe(0);
    // The same account: its list is back as it was.
    take(w.account).answer({ ok: true, value: STEVE });
    await settle();
    expect(w.store.get()).toMatchObject({ kind: "servers", servers: { status: "ready" } });
});

it("follows a sign-out under an invitation even when a read of who signed in before it says the same account", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.coveredUpdate(true);
    w.store.accountChanged("signedIn");
    // "Use another account": the account is signed out before the read answers.
    w.store.accountChanged("signedOut");
    take(w.account).answer({ ok: true, value: STEVE });
    w.store.coveredUpdate(false);
    await settle();
    expect(w.store.get()).toEqual({ kind: "servers", servers: { status: "loading" } });
});

it("asks a token again after a server's Sign in again renewed the account's session, signing nobody out", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    // Another server's "Sign in again" signs the same account in meanwhile,
    // and the shell ends that session again as it issues that server's.
    const exchange = w.store.accountExchange();
    take(w.account).answer({ ok: true, value: STEVE });
    await exchange.read;
    take(w.token).answer(SIGN_IN_REQUIRED);
    await settle();
    exchange.end();
    await settle();
    expect(w.accountSignOut).not.toHaveBeenCalled();
    expect(w.token.count()).toBe(2);
    // Refused again with nothing new since: that session has ended.
    take(w.token).answer(SIGN_IN_REQUIRED);
    await settle();
    expect(w.accountSignOut).toHaveBeenCalledTimes(1);
});

it("asks a kept server again on its reservation when the window's copy of sign-ins lags behind the shell's", async () => {
    const w = world({ staleSessions: true });
    w.app.add("cloud-acme");
    // The shell holds the server's sign-in again; the window has not heard yet.
    w.session.add("cloud-acme");
    w.store.waitlistShow("acme");
    await settle();
    // The shell is asked afresh: the reservation asks the server, and stays.
    expect(w.signInShow).not.toHaveBeenCalled();
    take(w.ask).answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
});

it("never removes a server the person selected while the flow's ask for it was out", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    // The person leaves the flow, and picks the server in the sidebar.
    w.store.connectCancel();
    const listeners = new Set<() => void>();
    let active = "local";
    const directory = {
        get: () =>
            ({
                activeHappyAgentId: active,
                happyAgents: [{ id: "connection:cloud-acme", remoteId: "cloud-acme" }],
            }) as unknown as HappyAgentDirectorySnapshot,
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
    };
    const stop = desktopCloudSelectionAdopt(directory, w.store.connectionAdopt);
    active = "connection:cloud-acme";
    for (const listener of listeners) listener();
    // The ask settles after.
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    expect(w.serverRemove).not.toHaveBeenCalled();
    stop();
});

it("never removes a server the person opened on its reservation while the flow's ask for it was out", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    w.store.connectCancel();
    // The sidebar's waitlist opens it, and the person leaves it again.
    w.store.waitlistShow("acme");
    await settle();
    w.store.connectCancel();
    for (const call of w.ask.waiting.splice(0)) call.answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.serverRemove).not.toHaveBeenCalled();
});

it("removes the connection a failed ask saved once its screen is left", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    take(w.ask).answer({ ok: false, message: "The server didn't answer." });
    await settle();
    // Its screen still uses it.
    expect(w.serverRemove).not.toHaveBeenCalled();
    w.store.back();
    await settle();
    expect(w.serverRemove.mock.calls).toEqual([["acme"]]);
});

it("removes the connection of an ask nobody waits for any more without waiting for an invitation to close", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.tokenIssued(ACME);
    // An invitation opens over the flow, and the server it opens closes the flow.
    w.store.coveredUpdate(true);
    w.store.connectCancel();
    take(w.ask).answer({ ok: true, access: "active" });
    await settle();
    expect(w.serverRemove.mock.calls).toEqual([["acme"]]);
});
