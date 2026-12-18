import { afterEach, expect, it, vi } from "vitest";
import type { DesktopHappyCloud } from "../shared/desktopContract";
import {
    desktopCloudConnectStoreCreate,
    type DesktopCloudConnectReport,
    type DesktopCloudConnectServers,
} from "./desktopCloudConnectStore";

/** A window with no server to connect: the sign-in's own tests never reach one. */
const NO_SERVERS: DesktopCloudConnectServers = {
    ask: async () => ({ ok: false, message: "No server." }),
    keep: async () => ({ ok: false, message: "No server." }),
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
 * The connect flow's driver, against a shell whose every answer the test
 * holds until it gives it. Where the flow goes is the model's, held to its
 * vectors by its own test; these follow the core paths through the driver.
 */

/** A call the test answers when it chooses. */
function held<A extends unknown[], T>() {
    const waiting: { readonly args: A; answer(value: T): void }[] = [];
    return {
        waiting,
        fn: (...args: A) => new Promise<T>((answer) => waiting.push({ args, answer })),
        next() {
            const call = waiting.shift();
            if (!call) throw new Error("Nothing was asked.");
            return call;
        },
    };
}

const settle = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);

type Result<K extends "serversList" | "accountRead" | "serverCreate" | "serverConnect"> = Awaited<
    ReturnType<NonNullable<DesktopHappyCloud[K]>>
>;
type Created = Parameters<DesktopCloudConnectServers["enter"]>[1];
type Done = Awaited<ReturnType<DesktopCloudConnectServers["enter"]>>;

const ACME = { id: "s1", name: "acme", displayName: "Acme", url: "https://acme.example" };
const STEVE = { email: "steve@example.com" };
const RESERVED = {
    kind: "create",
    name: "acme",
    placeholderSeed: "acme",
    availability: "available",
    back: false,
    waitlist: { ...STEVE, joined: true },
};

function world(chat?: NonNullable<DesktopHappyCloud["onboardingChatCall"]>) {
    vi.useFakeTimers();
    const list = held<[], Result<"serversList">>();
    const account = held<[], Result<"accountRead">>();
    const create = held<[string], Result<"serverCreate">>();
    const token = held<[string], Result<"serverConnect">>();
    const ask = held<[string], Awaited<ReturnType<DesktopCloudConnectServers["ask"]>>>();
    const keep = held<[string, Created], Done>();
    const enter = held<[string, Created], Done>();
    const open = vi.fn<DesktopCloudConnectServers["open"]>();
    const signInShow = vi.fn<NonNullable<DesktopCloudConnectServers["signInShow"]>>();
    // The servers whose own sign-in the shell holds, by connection ID.
    const signedIn = new Set<string>();
    const reports: DesktopCloudConnectReport[] = [];
    const cloud = {
        ...cloudCreate(async () => ({ ok: true, value: undefined })),
        serversList: list.fn,
        ...(chat
            ? {
                  onboardingChatCall: chat,
                  serversRead: async () => {
                      const listed = await list.fn();
                      return listed.ok
                          ? {
                                ok: true as const,
                                value: { servers: listed.value, onboardingChat: true },
                            }
                          : listed;
                  },
              }
            : {}),
        accountRead: account.fn,
        availability: async () => ({ ok: true as const, value: { available: true as const } }),
        serverCreate: create.fn,
        serverConnect: token.fn,
    };
    const store = desktopCloudConnectStoreCreate({
        cloud,
        bridge: {},
        servers: { ask: ask.fn, keep: keep.fn, enter: enter.fn, open, signInShow },
        inApp: (connectionId) => signedIn.has(connectionId),
        sessions: {
            get: () => ({
                loaded: true,
                sessions: new Map(
                    [...signedIn].map((id) => [id, { connectionId: id, state: "signedIn" }]),
                ),
            }),
            subscribe: () => () => undefined,
        },
        report: (report) => reports.push(report),
    });
    return {
        store,
        cloud,
        list,
        create,
        token,
        ask,
        keep,
        enter,
        open,
        signInShow,
        reports,
        /** The sidebar's "+" on a signed-in account, whose list answers. */
        async opened(
            servers: readonly (typeof ACME)[],
            about: { readonly email: string; readonly serverWaitlist?: boolean } = STEVE,
        ) {
            store.connectOpen();
            await settle();
            list.next().answer({ ok: true, value: servers });
            account.next().answer({ ok: true, value: about });
            await settle();
        },
        /** Types a name, which the accounts service calls free. */
        async named(name: string) {
            store.createNameUpdate(name);
            await vi.advanceTimersByTimeAsync(800);
        },
        /** The shell issues the server's token and holds its sign-in from then on. */
        async connected() {
            const call = token.next();
            expect(call.args).toEqual([ACME.id]);
            signedIn.add("cloud-acme");
            call.answer({ ok: true, value: "cloud-acme" });
            await settle();
        },
    };
}

it("opens the name form for an account with no server, and from +: Reserve with the waitlist on, Create with it off", async () => {
    for (const serverWaitlist of [true, false]) {
        const waitlist = serverWaitlist ? { waitlist: STEVE } : {};
        const first = world();
        await first.opened([], { ...STEVE, serverWaitlist });
        expect(first.store.get()).toEqual({ ...FIRST_SERVER, ...waitlist });
        const plus = world();
        await plus.opened([ACME], { ...STEVE, serverWaitlist });
        plus.store.createOpen();
        expect(plus.store.get()).toEqual({ ...FIRST_SERVER, back: true, ...waitlist });
    }
});

it("creates a server, connects it, and opens it once it is entered", async () => {
    const w = world();
    await w.opened([]);
    await w.named("acme");
    w.store.serverCreate();
    expect(w.store.get()).toMatchObject({ kind: "create", name: "acme", busy: true });
    await settle();
    w.create.next().answer({ ok: true, value: ACME });
    await settle();
    await w.connected();
    const asked = w.ask.next();
    expect(asked.args).toEqual(["cloud-acme"]);
    asked.answer({ ok: true, access: "active" });
    await settle();
    const entering = w.enter.next();
    // Marked as made here, so its creator's setup follows.
    expect(entering.args).toEqual(["cloud-acme", {}]);
    expect(w.open).not.toHaveBeenCalled();
    entering.answer({ ok: true });
    await settle();
    expect(w.store.get()).toBeUndefined();
    expect(w.open.mock.calls).toEqual([["cloud-acme", true]]);
    expect(w.keep.waiting).toEqual([]);
});

it("retries free text at an offer with the original anchor and keeps normal completion after a worker failure", async () => {
    const offer = {
        server: { ...ACME, name: "new-temp" },
        status: "completable",
        input: { kind: "none" },
        awaiting: null,
        text_reply_to: "offer",
        cursor: "a",
        items: [{ id: "offer", role: "agent", text: "You may connect ChatGPT now." }],
    };
    const result = (body: object) => ({ ok: true as const, value: { status: 200, body } });
    let messages = 0;
    const call = vi.fn<NonNullable<DesktopHappyCloud["onboardingChatCall"]>>(async (request) => {
        switch (request.kind) {
            case "create":
                return result({ server: offer.server });
            case "read":
                return request.after ? new Promise(() => undefined) : result(offer);
            case "message":
                if (++messages === 1) return { ok: false, code: "unreachable", message: "Dropped" };
                return result({
                    ...offer,
                    cursor: "b",
                    text_reply_to: undefined,
                    answer: { outcome: "accepted", reply_to: "offer" },
                    items: [{ id: "mine", role: "user", text: "Can I connect later?" }],
                });
            case "complete":
                return result({ server: ACME });
        }
    });
    const w = world(call);
    await w.opened([]);
    const chat = w.store.chat()!;
    expect(chat.get().textReplyTo).toBe("offer");
    chat.textUpdate("  Can I connect later?  ");
    chat.textSubmit("offer");
    chat.completeTap(undefined, "offer");
    await settle();
    expect(chat.get().pending?.replyTo).toBe("offer");
    await vi.advanceTimersByTimeAsync(5_000);
    const sent = call.mock.calls.filter(([request]) => request.kind === "message");
    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual([
        {
            kind: "message",
            serverId: ACME.id,
            replyTo: "offer",
            content: { text: "Can I connect later?" },
            after: "a",
        },
    ]);
    expect(sent[1]).toEqual(sent[0]);
    expect(chat.get().textReplyTo).toBeUndefined();
    expect(chat.get().pending).toBeUndefined();
    chat.textUpdate("Do not send");
    chat.textSubmit("offer");
    chat.completeTap(undefined, "offer");
    expect(call.mock.calls.some(([request]) => request.kind === "complete")).toBe(false);
    chat.completeTap();
    await settle();
    expect(messages).toBe(2);
    expect(call.mock.calls.filter(([request]) => request.kind === "complete")).toHaveLength(1);
});

it.each(["github", "inference", "chatgpt", undefined] as const)(
    "finishes a new account's interview once and waits for admission before opening %s",
    async (choice) => {
        const temporary = { ...ACME, name: "new-temp" };
        const setup_ui = {
            genuiRender: 1,
            compiler: "1.0.0",
            root: "stack",
            elements: {
                stack: {
                    type: "box",
                    props: { gap: "blocks" },
                    children: [choice === "github" ? "code" : "ai"],
                },
                code: {
                    type: "press",
                    props: {
                        role: "connect_github",
                        action: { type: "plugin", plugin: { id: "github" } },
                    },
                },
                ai: {
                    type: "press",
                    props: {
                        role: choice === "chatgpt" ? "connect_chatgpt" : "connect_inference",
                        action: {
                            type: "open",
                            url:
                                choice === "chatgpt"
                                    ? "happy://settings/providers/add/openai"
                                    : "happy://settings/providers/add",
                        },
                    },
                },
            },
        };
        let messages = 0;
        const result = (body: object) => ({ ok: true as const, value: { status: 200, body } });
        const server = { server: temporary, cursor: "last", input: { kind: "none" } };
        const call = vi.fn<NonNullable<DesktopHappyCloud["onboardingChatCall"]>>(
            async (request) => {
                switch (request.kind) {
                    case "create":
                        return result({ server: temporary });
                    case "read":
                        if (request.after) return new Promise(() => undefined);
                        if (!choice) return result({ ...server, status: "completable", items: [] });
                        return result({
                            ...server,
                            status: "waiting",
                            awaiting: "q1",
                            input: { kind: "text" },
                            items: [{ id: "q1", role: "agent", text: "What will you build?" }],
                            setup_ui,
                        });
                    case "message":
                        // The service took the answer but the first response was lost.
                        if (choice === "inference" && ++messages === 1)
                            return {
                                ok: false,
                                code: "unreachable",
                                message: "Connection dropped",
                            };
                        return result({
                            ...server,
                            status: "completable",
                            cursor: "done",
                            answer: { outcome: "accepted", reply_to: "q1" },
                            items: [
                                { id: "u1", role: "user", text: "A rocket" },
                                { id: "q2", role: "agent", text: "All set" },
                            ],
                            setup_ui,
                        });
                    case "complete":
                        return result({ server: ACME });
                }
            },
        );
        const w = world(call);
        await w.opened([]);
        const chat = w.store.chat()!;
        if (choice) {
            expect(chat.get().setupUi).toBeUndefined();
            chat.completeTap();
            expect(chat.get().completing).toBe(false);
            chat.textUpdate(" A rocket ");
            chat.textSubmit("q1");
            await settle();
            if (choice === "inference") {
                expect(chat.get().pending?.replyTo).toBe("q1");
                await vi.advanceTimersByTimeAsync(5_000);
                const sent = call.mock.calls.filter(([request]) => request.kind === "message");
                expect(sent).toHaveLength(2);
                expect(sent[0]).toEqual(sent[1]);
            }
            expect(call).toHaveBeenCalledWith({
                kind: "message",
                serverId: ACME.id,
                replyTo: "q1",
                content: { text: "A rocket" },
                after: "last",
            });
            expect(chat.get().setupUi?.elements.root?.children).toEqual([choice]);
            chat.completeTap(choice === "github" ? "chatgpt" : "github");
            expect(chat.get().completing).toBe(false);
        } else {
            chat.completeTap("github");
            expect(chat.get().completing).toBe(false);
        }
        chat.completeTap(choice);
        chat.completeTap();
        await settle();
        expect(call.mock.calls.filter(([request]) => request.kind === "complete")).toEqual([
            [{ kind: "complete", serverId: ACME.id }],
        ]);
        await w.connected();
        if (choice === "github") {
            w.ask.next().answer({ ok: true, access: "waitlisted" });
            await settle();
            w.keep.next().answer({ ok: true });
            await settle();
            expect(w.open).not.toHaveBeenCalled();
            expect(w.enter.waiting).toEqual([]);
            await vi.advanceTimersByTimeAsync(5_000);
        }
        w.ask.next().answer({ ok: true, access: "active" });
        await settle();
        expect(w.open).not.toHaveBeenCalled();
        w.enter.next().answer({ ok: true });
        await settle();
        // A waitlisted membership was already reported when kept.
        expect(w.open.mock.calls).toEqual([
            choice ? ["cloud-acme", choice !== "github", choice] : ["cloud-acme", true],
        ]);
    },
);

it("shows You're on the waitlist only once the sign-in is saved, asks again every five seconds, and opens the server once let in", async () => {
    const w = world();
    await w.opened([], { ...STEVE, serverWaitlist: true });
    await w.named("acme");
    w.store.serverCreate();
    await settle();
    w.create.next().answer({ ok: true, value: ACME });
    await settle();
    await w.connected();
    w.ask.next().answer({ ok: true, access: "waitlisted" });
    await settle();
    const kept = w.keep.next();
    expect(kept.args).toEqual(["cloud-acme", {}]);
    expect(w.store.get()).toMatchObject({ kind: "create", busy: true });
    kept.answer({ ok: true });
    await settle();
    expect(w.store.get()).toEqual(RESERVED);
    await vi.advanceTimersByTimeAsync(5_000);
    w.ask.next().answer({ ok: true, access: "waitlisted" });
    await settle();
    expect(w.store.get()).toEqual(RESERVED);
    await vi.advanceTimersByTimeAsync(5_000);
    w.ask.next().answer({ ok: true, access: "active" });
    await settle();
    w.enter.next().answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme", true]]);
    // Asked again with the sign-in it kept: one token only.
    expect(w.token.waiting).toEqual([]);
});

it("enters a server tapped in the list, told as joined", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    expect(w.store.get()).toMatchObject({ kind: "servers", joining: "s1" });
    await settle();
    await w.connected();
    w.ask.next().answer({ ok: true, access: "active" });
    await settle();
    const entering = w.enter.next();
    expect(entering.args).toEqual(["cloud-acme", undefined]);
    entering.answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme", true]]);
    expect(w.reports).toEqual([{ kind: "serverJoined", connectionId: "cloud-acme" }]);
});

it("fails an ask that never answers at its limit, and Try again asks again", async () => {
    const w = world();
    await w.opened([ACME]);
    w.store.serverPick("s1");
    await settle();
    await w.connected();
    w.ask.next();
    await vi.advanceTimersByTimeAsync(45_000);
    expect(w.store.get()).toEqual({
        kind: "failed",
        message: "Happy Cloud didn't answer in time. Try again.",
    });
    w.store.connectConfirm();
    await settle();
    w.ask.next().answer({ ok: true, access: "active" });
    await settle();
    w.enter.next().answer({ ok: true });
    await settle();
    expect(w.open.mock.calls).toEqual([["cloud-acme", true]]);
});

it("shows a kept server whose own sign-in ended as itself, to sign in again, signing nobody out", async () => {
    const w = world();
    w.store.waitlistShow("acme");
    expect(w.store.get()).toEqual({ ...RESERVED, waitlist: { joined: true } });
    await settle();
    expect(w.signInShow.mock.calls).toEqual([["cloud-acme"]]);
    expect(w.store.get()).toBeUndefined();
    expect(w.cloud.accountSignOut).not.toHaveBeenCalled();
    expect(w.token.waiting).toEqual([]);
});

it("never opens a cancelled phone login over a new QR approval while waiting for the shell", async () => {
    const listeners = new Set<() => void>();
    const sessions = new Map<string, { connectionId: string; state: "signedIn" }>();
    const ask = vi.fn(NO_SERVERS.ask);
    const store = desktopCloudConnectStoreCreate({
        cloud: {
            ...cloudCreate(vi.fn()),
            deviceSignIn: {
                begin: vi
                    .fn()
                    .mockResolvedValueOnce({
                        attemptId: "first",
                        version: 1,
                        state: { kind: "signedIn", connectionId: "cloud-alpha" },
                    })
                    .mockResolvedValueOnce({
                        attemptId: "second",
                        version: 1,
                        state: {
                            kind: "answered",
                            accountLabel: "second account",
                            serverName: "beta",
                            expiresAt: Date.now() + 60_000,
                        },
                    }),
                wait: () => new Promise(() => undefined),
                cancel: vi.fn(async () => undefined),
                confirm: vi.fn(async () => undefined),
            },
        },
        bridge: {},
        sessions: {
            get: () => ({ loaded: true, sessions }),
            subscribe(listener) {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
        },
        servers: { ...NO_SERVERS, ask },
    });
    await welcomeOpen(store);
    store.deviceSignInOpen();
    await vi.waitFor(() => expect(listeners.size).toBe(1));
    store.connectCancel();
    const waiting = listeners.size;
    await welcomeOpen(store);
    store.deviceSignInOpen();
    await vi.waitFor(() => expect(store.get()?.kind).toBe("deviceSigningIn"));
    sessions.set("cloud-alpha", { connectionId: "cloud-alpha", state: "signedIn" });
    for (const listener of listeners) listener();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(ask).not.toHaveBeenCalled();
    expect(store.get()).toMatchObject({ kind: "deviceSigningIn", serverName: "beta" });
    expect(waiting).toBe(0);
    store.connectCancel();
});
