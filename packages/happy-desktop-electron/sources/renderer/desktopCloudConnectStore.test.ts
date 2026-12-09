import { afterEach, expect, it, vi } from "vitest";
import type { DesktopHappyCloud } from "../shared/desktopContract";
import { happyCloudConnectionId } from "../shared/happyCloud";
import { desktopCloudConnectStoreCreate } from "./desktopCloudConnectStore";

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
        connect: async () => ({ ok: true }),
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
    expect(cloud.passwordSignIn).toHaveBeenCalledWith("qa-desktop", "hunter2");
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
        connect: async () => ({ ok: true }),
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
    expect(cloud.emailCodeVerify).toHaveBeenCalledWith("steve@example.com", "123456");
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
        connect: async () => ({ ok: true }),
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
        connect: async () => ({ ok: true }),
    });
    store.welcomeConnectOpen();
    await vi.waitFor(() => expect(store.get()).toEqual({ ...FIRST_SERVER, start: true }));
    // No empty list behind it: Back signs the account out onto the welcome,
    // so the next opening starts clean instead of on this step.
    store.back();
    expect(store.get()).toEqual({ kind: "welcome", start: true });
    expect(cloud.accountSignOut).toHaveBeenCalled();
});

it("lists an account's servers, and create goes back to them", async () => {
    const cloud = cloudCreate(async () => ({ ok: true, value: undefined }));
    cloud.account.signedIn = true;
    const server = { id: "s1", name: "acme", displayName: "Acme", url: "https://acme.example" };
    vi.mocked(cloud.serversList).mockResolvedValue({ ok: true, value: [server] });
    const store = desktopCloudConnectStoreCreate({
        cloud,
        bridge: {},
        connect: async () => ({ ok: true }),
    });
    store.connectOpen();
    await vi.waitFor(() =>
        expect(store.get()).toEqual({
            kind: "servers",
            servers: {
                status: "ready",
                servers: [{ id: "s1", name: "acme", displayName: "Acme" }],
            },
            joins: new Map(),
        }),
    );
    store.createOpen();
    expect(store.get()).toMatchObject({ kind: "create", back: true });
    store.back();
    expect(store.get()?.kind).toBe("servers");
});

it("lists the servers without waiting on the account, and creating the first waits only a few seconds", async () => {
    vi.useFakeTimers();
    const cloud = cloudCreate(async () => ({ ok: true, value: undefined }));
    cloud.account.signedIn = true;
    // `GET /v1/me` never answers.
    const unanswered = { ...cloud, accountRead: vi.fn(() => new Promise<never>(() => undefined)) };
    const server = { id: "s1", name: "acme", displayName: "Acme", url: "https://acme.example" };
    vi.mocked(cloud.serversList).mockResolvedValueOnce({ ok: true, value: [server] });
    const store = desktopCloudConnectStoreCreate({
        cloud: unanswered,
        bridge: {},
        connect: async () => ({ ok: true }),
    });
    store.connectOpen();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get()).toMatchObject({ kind: "servers", servers: { status: "ready" } });
    store.connectCancel();
    // An account on no server: plain create, once the wait is over.
    store.connectOpen();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get()).toMatchObject({ kind: "servers", servers: { status: "loading" } });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(store.get()).toEqual(FIRST_SERVER);
});

it("keeps create opened while the servers load, with what was typed and Back to them", async () => {
    const cloud = cloudCreate(async () => ({ ok: true, value: undefined }));
    cloud.account.signedIn = true;
    const server = { id: "s1", name: "acme", displayName: "Acme", url: "https://acme.example" };
    let listAnswer: (value: { ok: true; value: (typeof server)[] }) => void = () => undefined;
    vi.mocked(cloud.serversList).mockReturnValueOnce(
        new Promise((resolve) => {
            listAnswer = resolve;
        }),
    );
    const store = desktopCloudConnectStoreCreate({
        cloud: {
            ...cloud,
            accountRead: async () => ({ ok: true, value: { email: "steve@example.com" } }),
        },
        bridge: {},
        connect: async () => ({ ok: true }),
    });
    store.connectOpen();
    store.createOpen();
    await vi.waitFor(() => expect(store.get()).toMatchObject({ kind: "create", back: true }));
    store.createNameUpdate("acme-two");
    listAnswer({ ok: true, value: [server] });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(store.get()).toMatchObject({ kind: "create", name: "acme-two", back: true });
    store.back();
    expect(store.get()).toMatchObject({
        kind: "servers",
        servers: { status: "ready", servers: [{ id: "s1" }] },
    });
});

it("takes a reservation whose server is banned onto that server", async () => {
    const cloud = cloudCreate(async () => ({ ok: true, value: undefined }));
    let banned = false;
    const open = vi.fn();
    const store = desktopCloudConnectStoreCreate({
        cloud,
        bridge: {},
        connect: async () => ({ ok: true }),
        open,
        letIn: () => false,
        banned: () => banned,
    });
    store.waitlistShow("acme");
    store.waitlistReconcile();
    expect(store.get()).toMatchObject({ kind: "create", waitlist: { joined: true } });
    banned = true;
    store.waitlistReconcile();
    expect(store.get()).toBeUndefined();
    expect(open).toHaveBeenCalledWith(happyCloudConnectionId("acme"));
});
