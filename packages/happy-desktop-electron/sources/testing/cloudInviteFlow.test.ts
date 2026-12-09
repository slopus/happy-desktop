import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { happyCloudCreate } from "../main/happyCloud";
import { happyExternalLinkUrl, happyInviteLinkUrl } from "../main/happyLink";
import type { ServerSessions } from "../main/serverSessions";
import {
    desktopCloudInviteStoreCreate,
    desktopCloudServerLeft,
    desktopExternalLinkRoute,
    desktopInviteLinkTake,
} from "../renderer/desktopCloudInviteStore";
import type { DesktopHappyCloud, HappyDesktopBridge } from "../shared/desktopContract";
import { HAPPY_CLOUD_ACCOUNT_ID, HAPPY_CLOUD_API_URL } from "../shared/happyCloud";
import { fakeHappyCloudAccountCreate } from "./fakeHappyCloudAccount";

/*
 * An invite link from the moment the system hands it to Happy until its
 * server is open: the shell takes the link as it takes any `happy://` one,
 * the window reads it and shows the invitation, and the shell asks Happy
 * Cloud, here a fake account API, on the window's behalf. The shell's side is
 * the real one; only the network and the browser are stood in for.
 */

const TOKEN = "q3T9vYk2mLx8RfA0pWn4cZs7HbE1uJd6GoV5iNy_-Xt";
const LINK = `happy://cloud/join#${TOKEN}`;

const consoles = (["log", "info", "warn", "error", "debug"] as const).map((method) => ({
    method,
    spy: vi.spyOn(console, method),
}));
beforeEach(() => {
    for (const { spy } of consoles) spy.mockClear();
});
afterEach(() => {
    // An invitation's token is never written to a log, whatever happened.
    for (const { method, spy } of consoles)
        expect(JSON.stringify(spy.mock.calls), `console.${method}`).not.toContain(TOKEN);
});

/** Happy with a Cloud-capable shell: the fake account API behind it, and a browser to sign in with. */
function happyCreate(options: { readonly invites?: false } = {}) {
    const account = fakeHappyCloudAccountCreate();
    account.serverAdd({ id: "s1", name: "acme", displayName: "Acme Corp" });
    // The sign-ins the shell holds, by connection ID.
    const held = new Map<string, { accessToken: string; refreshToken: string | null }>();
    const sessions = {
        credential: (id: string) => held.get(id),
        directSignIn: (
            id: string,
            credential: { accessToken: string; refreshToken: string | null },
        ) => void held.set(id, credential),
        directSignOut(id: string) {
            const refreshToken = held.get(id)?.refreshToken ?? null;
            held.delete(id);
            return refreshToken;
        },
        signInRequire: (id: string) => void held.delete(id),
        directChanged: () => undefined,
    } as unknown as ServerSessions;
    const shell = happyCloudCreate({
        listPath: join(mkdtempSync(join(tmpdir(), "happy-cloud-")), "servers.json"),
        fetch: account.fetch,
        sessions: () => sessions,
    });
    // What a test holds back until it chooses to let it through.
    const hold: { accept?: Promise<void>; serverConnect?: Promise<void>; connect?: Promise<void> } =
        {};
    const cloud = {
        serversList: () => shell.serversList(),
        async serverConnect(serverId: string) {
            await hold.serverConnect;
            return shell.serverConnect(serverId);
        },
        serverSignOut: (name: string) => shell.serverSignOut(name),
        accountSignOut: async () => shell.accountSignOut(),
        ...(options.invites === false
            ? {}
            : {
                  invitePreview: (token: string) => shell.invitePreview(token),
                  async inviteAccept(token: string) {
                      await hold.accept;
                      return shell.inviteAccept(token);
                  },
              }),
    } as unknown as DesktopHappyCloud;

    // The system browser: a sign-in waits there until the person finishes or gives up.
    const attempts = new Map<
        string,
        (answer: { ok: true; value: null } | { ok: false; message: string; code: string }) => void
    >();
    const bridge: Pick<
        HappyDesktopBridge,
        "serverSignInBegin" | "serverSignInFinish" | "serverSignInCancel"
    > = {
        serverSignInBegin: async (connectionId) => {
            expect(connectionId).toBe(HAPPY_CLOUD_ACCOUNT_ID);
            return {
                ok: true,
                value: { attemptId: `attempt-${String(attempts.size + 1)}`, host: "auth" },
            };
        },
        serverSignInFinish: (attemptId) =>
            new Promise((resolve) => {
                attempts.set(attemptId, resolve);
            }),
        serverSignInCancel: async (attemptId) => {
            attempts.get(attemptId)?.({ ok: false, message: "Cancelled.", code: "cancelled" });
            attempts.delete(attemptId);
        },
    };
    const browser = {
        waiting: () => attempts.size,
        /** The person signs in as `email`; the shell then holds that account's session. */
        signIn(email: string) {
            const [attemptId, resolve] = [...attempts.entries()][0]!;
            attempts.delete(attemptId);
            sessions.directSignIn(HAPPY_CLOUD_ACCOUNT_ID, {
                accessToken: account.sessionOpen(email),
                refreshToken: "account-refresh",
            } as never);
            resolve({ ok: true, value: null });
        },
    };

    const inApp = new Set<string>();
    // The servers selected on screen, and the ones asked for but no longer wanted.
    const connected: string[] = [];
    const unwanted: string[] = [];
    // The servers the window let go of, each with whose sign-in the shell
    // still held for it at that moment: nobody's, once it was signed out.
    const left: { connectionId: string; held: string | undefined }[] = [];
    const entered = vi.fn();
    const other: string[] = [];
    const store = desktopCloudInviteStoreCreate({
        cloud,
        bridge,
        inApp: (connectionId) => inApp.has(connectionId),
        left: async (connectionId) => {
            left.push({ connectionId, held: held.get(connectionId)?.accessToken });
            return !held.has(connectionId);
        },
        connect: async (connectionId, wanted) => {
            await hold.connect;
            if (!wanted()) {
                unwanted.push(connectionId);
                return { ok: true };
            }
            connected.push(connectionId);
            inApp.add(connectionId);
            return { ok: true };
        },
        entered,
    });
    /** Signs the Happy Cloud account in as `email`, as a sign-in anywhere in the app does. */
    const accountSignIn = (email: string): void =>
        sessions.directSignIn(HAPPY_CLOUD_ACCOUNT_ID, {
            accessToken: account.sessionOpen(email),
            refreshToken: `account-refresh-${email}`,
        } as never);
    /** Whose sign-in the shell holds for a server, by the account it was issued to. */
    const signedInAs = (connectionId: string): string | undefined => {
        const credential = held.get(connectionId);
        return credential ? account.serverTokenAccount(credential.accessToken) : undefined;
    };
    /** The system opens Happy with `url`: the shell takes it, the window reads it. */
    const systemOpen = (url: string): boolean => {
        const taken = happyExternalLinkUrl(url);
        if (taken === undefined) return false;
        desktopExternalLinkRoute(taken, {
            cloudInvite: store.inviteOpen,
            other: (link) => void other.push(link),
        });
        return true;
    };
    return {
        account,
        sessions,
        held,
        shell,
        store,
        browser,
        hold,
        inApp,
        connected,
        unwanted,
        left,
        entered,
        other,
        systemOpen,
        accountSignIn,
        signedInAs,
    };
}

const kind = (happy: ReturnType<typeof happyCreate>) => happy.store.get()?.kind;
const invite = { token: TOKEN, serverId: "s1", roleName: "Member", inviter: { name: "Steve" } };

it("opens an invite link in the app and finishes it there, signing in on the way", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    expect(happy.systemOpen(LINK)).toBe(true);
    expect(happy.other).toEqual([]);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    // The invitation is shown before any sign-in, with one request and no session.
    expect(happy.store.get()).toMatchObject({
        kind: "offered",
        signedIn: false,
        invite: {
            server: { name: "acme", displayName: "Acme Corp" },
            inviter: { name: "Steve" },
            roleName: "Member",
        },
    });
    expect(happy.account.requests.map((request) => request.path)).toEqual(["/v1/invites/preview"]);
    expect(happy.account.requests[0]!.authorization).toBeUndefined();

    happy.store.inviteSignIn();
    await vi.waitFor(() => expect(happy.browser.waiting()).toBe(1));
    expect(kind(happy)).toBe("signingIn");
    happy.browser.signIn("kirill@example.com");
    // Joined without another press, added with its own token, and open.
    await vi.waitFor(() => expect(happy.store.get()).toBeUndefined());
    expect(happy.connected).toEqual(["cloud-acme"]);
    expect(happy.signedInAs("cloud-acme")).toBe("kirill@example.com");
    expect(happy.entered).toHaveBeenCalledTimes(1);
    // The account's pass was spent on the server and revoked straight after.
    expect(happy.account.requests.map((request) => request.path)).toEqual([
        "/v1/invites/preview",
        "/v1/invites/accept",
        "/v1/servers/s1/token",
        "/revoke",
    ]);
    expect(happy.sessions.credential(HAPPY_CLOUD_ACCOUNT_ID)).toBeUndefined();
    // The token went to the preview and the accept, in their bodies, and nowhere else.
    for (const request of happy.account.requests) {
        expect(request.url).not.toContain(TOKEN);
        expect(request.body?.includes(TOKEN) ?? false).toBe(
            request.path.startsWith("/v1/invites/"),
        );
    }
});

it("joins on one press when the account is already signed in", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    happy.sessions.directSignIn(HAPPY_CLOUD_ACCOUNT_ID, {
        accessToken: happy.account.sessionOpen("kirill@example.com"),
        refreshToken: null,
    } as never);
    happy.systemOpen(LINK);
    await vi.waitFor(() =>
        expect(happy.store.get()).toMatchObject({ kind: "offered", signedIn: true }),
    );
    // Opening the link joined nothing.
    expect(happy.account.requests.some((request) => request.path === "/v1/invites/accept")).toBe(
        false,
    );
    happy.store.inviteJoin();
    await vi.waitFor(() => expect(happy.store.get()).toBeUndefined());
    expect(happy.connected).toEqual(["cloud-acme"]);
    expect(happy.browser.waiting()).toBe(0);
});

/** A promise the test settles when it is ready to. */
function gate() {
    let open!: () => void;
    const promise = new Promise<void>((resolve) => {
        open = resolve;
    });
    return { promise, open };
}

it("signs in to a server saved under another account as the account that joined", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    // Alice added the server to this app, and her sign-in to it is still held.
    happy.account.memberAdd("s1", "alice@example.com");
    happy.accountSignIn("alice@example.com");
    await happy.shell.serversList();
    expect(await happy.shell.serverConnect("s1")).toEqual({ ok: true, value: "cloud-acme" });
    happy.inApp.add("cloud-acme");
    expect(happy.signedInAs("cloud-acme")).toBe("alice@example.com");
    const alice = happy.held.get("cloud-acme")!;
    // The Happy Cloud account is switched to Bob, who opens an invitation to the same server.
    happy.accountSignIn("bob@example.com");
    happy.systemOpen(LINK);
    await vi.waitFor(() =>
        expect(happy.store.get()).toMatchObject({ kind: "offered", signedIn: true }),
    );
    // Nothing of Alice's is touched by opening the link.
    expect(happy.signedInAs("cloud-acme")).toBe("alice@example.com");
    const before = happy.account.requests.length;
    const bob = happy.sessions.credential(HAPPY_CLOUD_ACCOUNT_ID)?.accessToken;
    happy.store.inviteJoin();
    await vi.waitFor(() => expect(happy.store.get()).toBeUndefined());
    // Bob is in as Bob: Alice's sign-in ended and was revoked, the window let
    // go of what it kept under it, and only then was Bob's own asked for.
    expect(happy.signedInAs("cloud-acme")).toBe("bob@example.com");
    expect(happy.left).toEqual([{ connectionId: "cloud-acme", held: undefined }]);
    const after = happy.account.requests.slice(before);
    expect(after.map((request) => request.path)).toEqual([
        "/v1/invites/accept",
        "/revoke",
        "/v1/servers/s1/token",
        "/revoke",
    ]);
    expect(after[1]!.body).toContain(encodeURIComponent(String(alice.refreshToken)));
    expect(after[2]!.authorization).toBe(`Bearer ${String(bob)}`);
    expect(happy.connected).toEqual(["cloud-acme"]);
    expect(happy.entered).toHaveBeenCalledTimes(1);
});

it("opens the joined server, not a sign-in prompt, when the saved one is signed out", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    // The server is listed in the app from an earlier run, with no sign-in held.
    happy.inApp.add("cloud-acme");
    expect(happy.sessions.credential("cloud-acme")).toBeUndefined();
    happy.accountSignIn("bob@example.com");
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    happy.store.inviteJoin();
    await vi.waitFor(() => expect(happy.store.get()).toBeUndefined());
    expect(happy.signedInAs("cloud-acme")).toBe("bob@example.com");
    expect(happy.connected).toEqual(["cloud-acme"]);
});

it("asks for the account's own sign-in even when the saved one is that account's", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    happy.account.memberAdd("s1", "kirill@example.com");
    happy.accountSignIn("kirill@example.com");
    await happy.shell.serversList();
    await happy.shell.serverConnect("s1");
    happy.inApp.add("cloud-acme");
    const saved = happy.sessions.credential("cloud-acme")!.accessToken;
    // Joining spent the account's pass; the same account signs in again.
    happy.accountSignIn("kirill@example.com");
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    happy.store.inviteJoin();
    await vi.waitFor(() => expect(happy.store.get()).toBeUndefined());
    // The app keeps no record of whose sign-in a saved server holds, so it is
    // never opened as it stands: a fresh one is issued to the account.
    expect(happy.sessions.credential("cloud-acme")!.accessToken).not.toBe(saved);
    expect(happy.signedInAs("cloud-acme")).toBe("kirill@example.com");
    expect(happy.connected).toEqual(["cloud-acme"]);
});

it("does not open a saved server whose earlier sign-in the window never let go of", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    happy.account.memberAdd("s1", "alice@example.com");
    happy.accountSignIn("alice@example.com");
    await happy.shell.serversList();
    await happy.shell.serverConnect("s1");
    happy.inApp.add("cloud-acme");
    happy.accountSignIn("bob@example.com");
    // The shell refuses to end the saved sign-in, so the window still holds Alice's.
    vi.spyOn(happy.shell, "serverSignOut").mockResolvedValue(undefined);
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    happy.store.inviteJoin();
    await vi.waitFor(() => expect(kind(happy)).toBe("failed"));
    expect(happy.connected).toEqual([]);
    expect(happy.entered).not.toHaveBeenCalled();
    // The one server sign-in ever issued is Alice's own, from before: Bob's
    // is not asked for while hers is still what the window holds.
    expect(
        happy.account.requests.filter((request) => request.path.endsWith("/token")),
    ).toHaveLength(1);
    expect(happy.signedInAs("cloud-acme")).toBe("alice@example.com");
});

it("opens an already accepted invitation's server as the account signed in now", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd({ ...invite, email: "bob@example.com" });
    // The server is in this app under Alice.
    happy.account.memberAdd("s1", "alice@example.com");
    happy.accountSignIn("alice@example.com");
    await happy.shell.serversList();
    await happy.shell.serverConnect("s1");
    happy.inApp.add("cloud-acme");
    // Bob opens his invitation here, and accepts it on another device before pressing Join.
    happy.accountSignIn("bob@example.com");
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    await happy.account.fetch(new URL("v1/invites/accept", HAPPY_CLOUD_API_URL), {
        method: "POST",
        headers: {
            authorization: `Bearer ${String(happy.sessions.credential(HAPPY_CLOUD_ACCOUNT_ID)?.accessToken)}`,
        },
        body: JSON.stringify({ token: TOKEN }),
    });
    happy.store.inviteJoin();
    await vi.waitFor(() =>
        expect(happy.store.get()).toMatchObject({
            kind: "closed",
            code: "accepted",
            server: { name: "acme", displayName: "Acme Corp" },
        }),
    );
    // Showing the way out opened nothing and changed nobody's sign-in.
    expect(happy.signedInAs("cloud-acme")).toBe("alice@example.com");
    expect(happy.connected).toEqual([]);
    happy.store.inviteServerOpen();
    await vi.waitFor(() => expect(happy.store.get()).toBeUndefined());
    expect(happy.signedInAs("cloud-acme")).toBe("bob@example.com");
    expect(happy.connected).toEqual(["cloud-acme"]);

    // An account that is not on that server is told so; Alice's server stays hers.
    const stranger = happyCreate();
    stranger.account.inviteAdd({ ...invite, uses: 1 });
    stranger.account.memberAdd("s1", "alice@example.com");
    stranger.accountSignIn("alice@example.com");
    await stranger.shell.serversList();
    await stranger.shell.serverConnect("s1");
    stranger.inApp.add("cloud-acme");
    stranger.accountSignIn("carol@example.com");
    stranger.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(stranger)).toBe("offered"));
    // The store is told "accepted" for an invitation Carol never joined through.
    vi.spyOn(stranger.shell, "inviteAccept").mockResolvedValue({
        kind: "closed",
        code: "accepted",
        detail: "This invitation has already been accepted.",
    });
    stranger.store.inviteJoin();
    await vi.waitFor(() => expect(kind(stranger)).toBe("closed"));
    stranger.store.inviteServerOpen();
    await vi.waitFor(() => expect(kind(stranger)).toBe("failed"));
    expect(stranger.signedInAs("cloud-acme")).toBe("alice@example.com");
    expect(stranger.connected).toEqual([]);
});

it("adds a replaced invitation's server quietly and never opens it", async () => {
    const second = "7Hq2mZpX4tB9cLw0KdYs3FvNe6RgUj1ToAi5MhQx_-8";
    const guild = { token: second, serverId: "s2", roleName: "Admin" };

    // The second link lands while the first invitation's accept is out.
    const accepting = happyCreate();
    accepting.account.serverAdd({ id: "s2", name: "guild" });
    accepting.account.inviteAdd(invite);
    accepting.account.inviteAdd(guild);
    accepting.accountSignIn("kirill@example.com");
    accepting.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(accepting)).toBe("offered"));
    const accept = gate();
    accepting.hold.accept = accept.promise;
    accepting.store.inviteJoin();
    accepting.systemOpen(`happy://cloud/join#${second}`);
    accepting.hold.accept = undefined;
    accept.open();
    // The membership exists on Happy Cloud, so the app signs in to its server,
    // and that is all: the second invitation keeps the screen.
    await vi.waitFor(() => expect(accepting.signedInAs("cloud-acme")).toBe("kirill@example.com"));
    await vi.waitFor(() =>
        expect(accepting.store.get()).toMatchObject({
            kind: "offered",
            invite: { server: { name: "guild" } },
        }),
    );
    expect(accepting.connected).toEqual([]);
    expect(accepting.unwanted).toEqual([]);
    expect(accepting.entered).not.toHaveBeenCalled();

    // It lands while the app is signing in to the first one's server.
    const adding = happyCreate();
    adding.account.serverAdd({ id: "s2", name: "guild" });
    adding.account.inviteAdd(invite);
    adding.account.inviteAdd(guild);
    adding.accountSignIn("kirill@example.com");
    adding.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(adding)).toBe("offered"));
    const token = gate();
    adding.hold.serverConnect = token.promise;
    adding.store.inviteJoin();
    await vi.waitFor(() => expect(adding.account.requests.at(-1)?.path).toBe("/v1/invites/accept"));
    adding.systemOpen(`happy://cloud/join#${second}`);
    adding.hold.serverConnect = undefined;
    token.open();
    await vi.waitFor(() => expect(adding.signedInAs("cloud-acme")).toBe("kirill@example.com"));
    await vi.waitFor(() => expect(kind(adding)).toBe("offered"));
    expect(adding.connected).toEqual([]);
    expect(adding.entered).not.toHaveBeenCalled();

    // It lands while that server is on its way onto the screen.
    const showing = happyCreate();
    showing.account.serverAdd({ id: "s2", name: "guild" });
    showing.account.inviteAdd(invite);
    showing.account.inviteAdd(guild);
    showing.accountSignIn("kirill@example.com");
    showing.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(showing)).toBe("offered"));
    const select = gate();
    showing.hold.connect = select.promise;
    showing.store.inviteJoin();
    await vi.waitFor(() => expect(showing.signedInAs("cloud-acme")).toBe("kirill@example.com"));
    showing.systemOpen(`happy://cloud/join#${second}`);
    select.open();
    await vi.waitFor(() => expect(showing.unwanted).toEqual(["cloud-acme"]));
    await vi.waitFor(() =>
        expect(showing.store.get()).toMatchObject({
            kind: "offered",
            invite: { server: { name: "guild" } },
        }),
    );
    // Not selected, and the Cloud's own screen was not dismissed for it.
    expect(showing.connected).toEqual([]);
    expect(showing.entered).not.toHaveBeenCalled();

    // A server already in the app is left exactly as it is by a replaced invitation.
    const saved = happyCreate();
    saved.account.serverAdd({ id: "s2", name: "guild" });
    saved.account.inviteAdd(invite);
    saved.account.inviteAdd(guild);
    saved.account.memberAdd("s1", "alice@example.com");
    saved.accountSignIn("alice@example.com");
    await saved.shell.serversList();
    await saved.shell.serverConnect("s1");
    saved.inApp.add("cloud-acme");
    saved.accountSignIn("bob@example.com");
    saved.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(saved)).toBe("offered"));
    const late = gate();
    saved.hold.accept = late.promise;
    saved.store.inviteJoin();
    saved.systemOpen(`happy://cloud/join#${second}`);
    saved.hold.accept = undefined;
    late.open();
    await vi.waitFor(() =>
        expect(
            saved.account.requests.some((request) => request.path === "/v1/invites/accept"),
        ).toBe(true),
    );
    await vi.waitFor(() => expect(kind(saved)).toBe("offered"));
    expect(saved.signedInAs("cloud-acme")).toBe("alice@example.com");
    expect(saved.left).toEqual([]);
});

it("accepts nothing once the invitation is left, even as its sign-in finishes", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    happy.store.inviteSignIn();
    await vi.waitFor(() => expect(happy.browser.waiting()).toBe(1));
    // The person comes back signed in and leaves the invitation in the same moment.
    happy.browser.signIn("kirill@example.com");
    happy.store.inviteClose();
    expect(kind(happy)).toBe("leaving");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(happy.account.requests.map((request) => request.path)).toEqual(["/v1/invites/preview"]);
    const leaving = happy.store.get();
    if (leaving?.kind === "leaving") happy.store.inviteLeft(leaving.invitation);
    expect(happy.store.get()).toBeUndefined();
    expect(happy.connected).toEqual([]);
});

it("closes on an email invitation opened again after it was accepted", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd({ ...invite, email: "kirill@example.com" });
    happy.sessions.directSignIn(HAPPY_CLOUD_ACCOUNT_ID, {
        accessToken: happy.account.sessionOpen("kirill@example.com"),
        refreshToken: null,
    } as never);
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    happy.store.inviteJoin();
    await vi.waitFor(() => expect(happy.store.get()).toBeUndefined());
    // The same link again: no longer pending, so Happy Cloud will not even describe it.
    happy.systemOpen(LINK);
    await vi.waitFor(() =>
        expect(happy.store.get()).toMatchObject({ kind: "closed", code: "accepted" }),
    );
    expect(happy.store.get()).not.toHaveProperty("server");
});

it("asks for the invited email after a mismatch, and joins as that account", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd({ ...invite, email: "steve@acme.com" });
    happy.sessions.directSignIn(HAPPY_CLOUD_ACCOUNT_ID, {
        accessToken: happy.account.sessionOpen("kirill@example.com"),
        refreshToken: "account-refresh",
    } as never);
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    happy.store.inviteJoin();
    await vi.waitFor(() => expect(kind(happy)).toBe("mismatch"));
    expect(happy.store.get()).toMatchObject({ emailHint: "s•••@acme.com" });
    expect(happy.connected).toEqual([]);

    happy.store.inviteAccountSwitch();
    await vi.waitFor(() => expect(happy.browser.waiting()).toBe(1));
    // The first account is signed out here and its session revoked at Happy Cloud.
    expect(happy.account.requests.at(-1)).toMatchObject({ path: "/revoke" });
    happy.browser.signIn("steve@acme.com");
    await vi.waitFor(() => expect(happy.store.get()).toBeUndefined());
    expect(happy.connected).toEqual(["cloud-acme"]);
});

it("returns to the invitation when the sign-in is given up", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    happy.store.inviteSignIn();
    await vi.waitFor(() => expect(happy.browser.waiting()).toBe(1));
    happy.store.inviteSignInCancel();
    expect(happy.store.get()).toMatchObject({ kind: "offered", signedIn: false });
    await vi.waitFor(() => expect(happy.browser.waiting()).toBe(0));
    expect(happy.store.get()).not.toHaveProperty("error");
    expect(happy.account.requests.map((request) => request.path)).toEqual(["/v1/invites/preview"]);
});

it("fails while Happy Cloud is unreachable, and Try again picks the invitation up", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    happy.account.offline = true;
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("failed"));
    happy.account.offline = false;
    happy.store.inviteRetry();
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
});

it("calls a link invalid without asking Happy Cloud when its token is not in the fragment", async () => {
    const happy = happyCreate();
    happy.account.inviteAdd(invite);
    for (const url of [
        `happy://cloud/join?token=${TOKEN}`,
        `happy://cloud/join#${TOKEN.slice(1)}`,
        `happy://cloud/join#${TOKEN}#${TOKEN}`,
        "happy://cloud/join",
    ]) {
        expect(happy.systemOpen(url)).toBe(true);
        expect(happy.store.get(), url).toMatchObject({ kind: "closed", code: "invalid" });
    }
    expect(happy.account.requests).toEqual([]);
    // A decorated link is still its invitation: the query is not read.
    expect(happy.systemOpen(`HAPPY://Cloud/join?utm_source=mail#${TOKEN}`)).toBe(true);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    expect(happy.account.requests.map((request) => request.path)).toEqual(["/v1/invites/preview"]);
    expect(happy.account.requests[0]!.url).not.toContain("utm_source");
    // Another path under happy://cloud is no invitation: it goes the way of any unknown link.
    expect(happy.systemOpen(`happy://cloud/joins#${TOKEN}`)).toBe(true);
    expect(happy.other).toEqual([`happy://cloud/joins#${TOKEN}`]);
    // An over-long link never reaches the window at all.
    expect(happy.systemOpen(`happy://cloud/join#${"a".repeat(5000)}`)).toBe(false);
});

it("replaces the invitation on show when another link arrives", async () => {
    const happy = happyCreate();
    const second = "7Hq2mZpX4tB9cLw0KdYs3FvNe6RgUj1ToAi5MhQx_-8";
    happy.account.serverAdd({ id: "s2", name: "guild" });
    happy.account.inviteAdd(invite);
    happy.account.inviteAdd({ token: second, serverId: "s2", roleName: "Admin" });
    happy.systemOpen(LINK);
    await vi.waitFor(() => expect(kind(happy)).toBe("offered"));
    happy.systemOpen(`happy://cloud/join#${second}`);
    await vi.waitFor(() =>
        expect(happy.store.get()).toMatchObject({
            kind: "offered",
            invite: { server: { name: "guild" }, roleName: "Admin" },
        }),
    );
});

it("says the app needs an update on a shell from before invitations", () => {
    const happy = happyCreate({ invites: false });
    happy.systemOpen(LINK);
    expect(happy.store.get()).toEqual({ kind: "unavailable" });
    expect(happy.account.requests).toEqual([]);
});

it("leaves an invite link to the unknown-link notice on a shell without Happy Cloud", () => {
    const other: string[] = [];
    const cloudServers = vi.fn();
    // No Cloud here: nothing is given to show the Cloud's links with.
    desktopExternalLinkRoute(LINK, { other: (url) => void other.push(url) });
    desktopExternalLinkRoute("happy://cloud/servers", { other: (url) => void other.push(url) });
    expect(other).toEqual([LINK, "happy://cloud/servers"]);
    // With it, each Cloud link goes to its own screen and nothing else does.
    const invites: unknown[] = [];
    const to = {
        cloudServers,
        cloudInvite: (link: unknown) => void invites.push(link),
        other: (url: string) => void other.push(url),
    };
    desktopExternalLinkRoute("happy://cloud/servers", to);
    desktopExternalLinkRoute(LINK, to);
    desktopExternalLinkRoute("happy://k3x9q2m7p0a4b8c1d5e6f7g2/agents/a1", to);
    expect(cloudServers).toHaveBeenCalledTimes(1);
    expect(invites).toEqual([{ kind: "invite", token: TOKEN }]);
    expect(other.at(-1)).toBe("happy://k3x9q2m7p0a4b8c1d5e6f7g2/agents/a1");
    expect(other).toHaveLength(3);
});

it("takes an invite link met in the app's own browser to the invitation, not to a page", () => {
    const invites: unknown[] = [];
    const other: string[] = [];
    const to = {
        invite: (link: unknown) => void invites.push(link),
        other: (url: string) => other.push(url),
    };
    const web = `https://happybases.com/join#${TOKEN}`;
    // Typed into the address bar in either form, pressed in a page, or about to load.
    for (const [candidate, from] of [
        [LINK, "address"],
        [web, "address"],
        [`https://happybases.com/join?utm_source=mail#${TOKEN}`, "address"],
        [web, "popup"],
        [web, "load"],
    ] as const)
        expect(desktopInviteLinkTake(candidate, from, to), candidate).toBe(true);
    expect(invites).toEqual(Array.from({ length: 5 }, () => ({ kind: "invite", token: TOKEN })));
    // An invite address without a real token is invalid when submitted or pressed.
    expect(desktopInviteLinkTake("https://happybases.com/join", "address", to)).toBe(true);
    expect(desktopInviteLinkTake("happy://cloud/join#short", "popup", to)).toBe(true);
    expect(invites.slice(5)).toEqual([{ kind: "invalid" }, { kind: "invalid" }]);
    // A tab sitting on the join page's bare address just shows that page.
    expect(desktopInviteLinkTake("https://happybases.com/join", "load", to)).toBe(false);
    // Everything else is the browser's.
    for (const candidate of [
        "https://happybases.com/",
        `https://happybases.com/joins#${TOKEN}`,
        `https://example.com/join#${TOKEN}`,
        "happy invite link",
        "happy://cloud/servers",
    ])
        expect(desktopInviteLinkTake(candidate, "address", to), candidate).toBe(false);
    expect(invites).toHaveLength(7);
    expect(other).toEqual([]);

    // Without Happy Cloud the app's own form gets the unknown-link notice,
    // and the web form is a web page like any other.
    const bare = { other: (url: string) => other.push(url) };
    expect(desktopInviteLinkTake(LINK, "address", bare)).toBe(true);
    expect(desktopInviteLinkTake(web, "address", bare)).toBe(false);
    expect(other).toEqual([LINK]);
});

it("hands an invite link from a page the app shows to the window in the app's own form", () => {
    // What the shell gives the window for a link a guest page followed.
    for (const candidate of [
        `https://happybases.com/join#${TOKEN}`,
        `https://happybases.com/join?fbclid=abc#${TOKEN}`,
        `HTTPS://HappyBases.com/join#${TOKEN}`,
        LINK,
    ])
        expect(happyInviteLinkUrl(candidate), candidate).toBe(LINK);
    // The web address never travels, and neither does a decoration.
    expect(happyInviteLinkUrl("https://happybases.com/join?token=x")).toBe("happy://cloud/join");
    expect(happyInviteLinkUrl(`https://happybases.com/join#${TOKEN}#x`)).toBe("happy://cloud/join");
    for (const candidate of [
        "https://happybases.com/",
        `https://happybases.com/join/#${TOKEN}`,
        `https://example.com/join#${TOKEN}`,
        "happy://cloud/servers",
        "about:blank",
    ])
        expect(happyInviteLinkUrl(candidate), candidate).toBeUndefined();
    // The window reads it back as the invitation it was.
    const happy = happyCreate();
    expect(happy.systemOpen(happyInviteLinkUrl(`https://happybases.com/join#${TOKEN}`)!)).toBe(
        true,
    );
    expect(kind(happy)).toBe("loading");
});

it("waits for the window to hear that a server's sign-in ended", async () => {
    let state: "signedIn" | "restoring" | "signedOut" = "signedIn";
    const listeners = new Set<() => void>();
    const sessions = {
        get: () => ({
            loaded: true,
            sessions: new Map([["cloud-acme", { connectionId: "cloud-acme", state }]]),
        }),
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
    };
    const leaving = desktopCloudServerLeft(sessions, "cloud-acme", 1_000);
    // A change that is not this server's sign-in ending is not it.
    for (const listener of listeners) listener();
    // Being restored is not ended either.
    state = "restoring";
    for (const listener of listeners) listener();
    let left: boolean | undefined;
    void leaving.then((value) => (left = value));
    await Promise.resolve();
    expect(left).toBeUndefined();
    state = "signedOut";
    for (const listener of listeners) listener();
    expect(await leaving).toBe(true);
    expect(listeners.size).toBe(0);
    // Already signed out: nothing to wait for.
    expect(await desktopCloudServerLeft(sessions, "cloud-acme", 1_000)).toBe(true);
    // Never heard: it says so rather than waiting for ever.
    state = "restoring";
    expect(await desktopCloudServerLeft(sessions, "cloud-acme", 10)).toBe(false);
    expect(listeners.size).toBe(0);
});
