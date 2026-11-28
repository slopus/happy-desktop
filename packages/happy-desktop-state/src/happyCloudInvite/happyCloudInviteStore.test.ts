import { expect, it, vi } from "vitest";
import {
    happyCloudInviteStoreCreate,
    type HappyCloudInviteAcceptResult,
    type HappyCloudInvitePreview,
    type HappyCloudInvitePreviewResult,
    type HappyCloudInviteServer,
    type HappyCloudInviteServerAddResult,
    type HappyCloudInviteServerFindResult,
    type HappyCloudInviteServerShowResult,
    type HappyCloudInviteSnapshot,
} from "./happyCloudInviteStore.js";

/*
 * The invite steps, one transition at a time, against a Happy Cloud whose
 * every answer the test holds until it chooses to give it. Opening a link
 * never accepts anything: only Join, or Sign in to join, does.
 */

const TOKEN = "q3T9vYk2mLx8RfA0pWn4cZs7HbE1uJd6GoV5iNy_-Xt";
const OTHER = "7Hq2mZpX4tB9cLw0KdYs3FvNe6RgUj1ToAi5MhQx_-8";
const LINK = { kind: "invite", token: TOKEN } as const;
const ACME: HappyCloudInvitePreview = {
    server: { name: "acme", displayName: "Acme Corp" },
    inviter: { name: "Steve" },
    roleName: "Member",
    expiresAt: "2026-12-05T18:00:00Z",
};
const GUILD: HappyCloudInvitePreview = {
    server: { name: "guild" },
    roleName: "Admin",
    expiresAt: "2027-01-15T09:30:00Z",
};
const SERVER = { id: "s1", name: "acme" };

/** A promise the test settles when it is ready to. */
function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((yes, no) => {
        resolve = yes;
        reject = no;
    });
    return { promise, resolve, reject };
}

type SignInAnswer = { signedIn: true } | { signedIn: false; message?: string };

/** Happy Cloud and this app, as the store is given them: each call waits to be answered. */
function world(options: { signedIn?: boolean; invites?: false } = {}) {
    const state = { signedIn: options.signedIn ?? false, inApp: new Set<string>() };
    const previews: {
        token: string;
        answer: ReturnType<typeof deferred<HappyCloudInvitePreviewResult>>;
    }[] = [];
    const accepts: {
        token: string;
        answer: ReturnType<typeof deferred<HappyCloudInviteAcceptResult>>;
    }[] = [];
    // The app signing in to a server as the account signed in now.
    const adds: {
        server: HappyCloudInviteServer;
        answer: ReturnType<typeof deferred<HappyCloudInviteServerAddResult>>;
    }[] = [];
    // A server added for an invitation no longer on show.
    const quiet: HappyCloudInviteServer[] = [];
    const finds: {
        name: string;
        answer: ReturnType<typeof deferred<HappyCloudInviteServerFindResult>>;
    }[] = [];
    // A server asked onto the screen, with whether it is still wanted there.
    const shows: {
        connection: string;
        wanted: () => boolean;
        answer: ReturnType<typeof deferred<HappyCloudInviteServerShowResult>>;
    }[] = [];
    const signIns: { answer: ReturnType<typeof deferred<SignInAnswer>>; cancelled: boolean }[] = [];
    const signOut = vi.fn(async () => {
        state.signedIn = false;
    });
    const store = happyCloudInviteStoreCreate({
        ...(options.invites === false
            ? {}
            : {
                  invites: {
                      preview(token) {
                          const answer = deferred<HappyCloudInvitePreviewResult>();
                          previews.push({ token, answer });
                          return answer.promise;
                      },
                      accept(token) {
                          const answer = deferred<HappyCloudInviteAcceptResult>();
                          accepts.push({ token, answer });
                          return answer.promise;
                      },
                  },
              }),
        accountSignedIn: async () => state.signedIn,
        accountSignIn() {
            const answer = deferred<SignInAnswer>();
            const attempt = { answer, cancelled: false };
            signIns.push(attempt);
            return {
                finished: answer.promise,
                cancel() {
                    attempt.cancelled = true;
                    answer.resolve({ signedIn: false });
                },
            };
        },
        accountSignOut: signOut,
        serverInApp: (name) => state.inApp.has(name),
        serverFind(name) {
            const answer = deferred<HappyCloudInviteServerFindResult>();
            finds.push({ name, answer });
            return answer.promise;
        },
        serverAdd(server) {
            const answer = deferred<HappyCloudInviteServerAddResult>();
            adds.push({ server, answer });
            return answer.promise;
        },
        serverAddQuietly: (server) => quiet.push(server),
        serverShow(connection, wanted) {
            const answer = deferred<HappyCloudInviteServerShowResult>();
            shows.push({ connection, wanted, answer });
            return answer.promise;
        },
    });
    const views: (HappyCloudInviteSnapshot | undefined)[] = [];
    store.subscribe(() => views.push(store.get()));
    return { store, state, previews, accepts, adds, quiet, finds, shows, signIns, signOut, views };
}

const kind = (store: { get(): HappyCloudInviteSnapshot | undefined }) => store.get()?.kind;
/** Lets every settled answer reach the store. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Leaves the invitation and lets its screen go, the way the screen does. */
function leave(store: ReturnType<typeof world>["store"]) {
    store.inviteClose();
    const leaving = store.get();
    expect(leaving?.kind).toBe("leaving");
    if (leaving?.kind === "leaving") store.inviteLeft(leaving.invitation);
}

/** Answers the newest sign-in to a server and the showing of it. */
async function entered(w: ReturnType<typeof world>) {
    w.adds.at(-1)!.answer.resolve({ kind: "added", connection: "cloud:acme" });
    await settled();
    w.shows.at(-1)!.answer.resolve({ kind: "shown" });
    await settled();
}

/** Opens the link and answers its preview with ACME. */
async function offered(w: ReturnType<typeof world>, invite = ACME) {
    w.store.inviteOpen(LINK);
    expect(w.store.get()).toEqual({ kind: "loading" });
    w.previews.at(-1)!.answer.resolve({ kind: "invite", invite });
    await settled();
}

it("shows nothing until a link arrives, and starts nothing by being made", () => {
    const w = world();
    expect(w.store.get()).toBeUndefined();
    expect(w.previews).toHaveLength(0);
});

it("calls a misshapen link invalid without asking Happy Cloud", () => {
    const w = world();
    w.store.inviteOpen({ kind: "invalid" });
    expect(w.store.get()).toMatchObject({ kind: "closed", code: "invalid" });
    expect(w.previews).toHaveLength(0);
    leave(w.store);
    expect(w.store.get()).toBeUndefined();
});

it("offers the invitation before any sign-in, and accepts nothing by opening it", async () => {
    const signedOut = world();
    await offered(signedOut);
    expect(signedOut.previews.map((entry) => entry.token)).toEqual([TOKEN]);
    expect(signedOut.store.get()).toEqual({ kind: "offered", invite: ACME, signedIn: false });
    const signedIn = world({ signedIn: true });
    await offered(signedIn);
    expect(signedIn.store.get()).toEqual({ kind: "offered", invite: ACME, signedIn: true });
    await settled();
    for (const w of [signedOut, signedIn]) {
        expect(w.accepts).toHaveLength(0);
        expect(w.signIns).toHaveLength(0);
        expect(w.adds).toHaveLength(0);
    }
});

it("closes on Happy Cloud's refusal of the preview, with its sentence and no Join", async () => {
    for (const code of ["invalid", "expired", "revoked", "exhausted", "accepted"] as const) {
        const w = world({ signedIn: true });
        w.store.inviteOpen(LINK);
        w.previews[0]!.answer.resolve({ kind: "closed", code, detail: `It is ${code}.` });
        await settled();
        expect(w.store.get()).toEqual({ kind: "closed", code, detail: `It is ${code}.` });
        // Nothing left to join, sign in to, or retry.
        w.store.inviteJoin();
        w.store.inviteSignIn();
        w.store.inviteRetry();
        w.store.inviteServerOpen();
        expect(w.store.get()?.kind).toBe("closed");
        expect(w.accepts).toHaveLength(0);
        expect(w.previews).toHaveLength(1);
    }
});

it("fails when the preview cannot be asked, and Try again asks it again", async () => {
    const w = world();
    w.store.inviteOpen(LINK);
    w.previews[0]!.answer.resolve({ kind: "failed", message: "Unreachable." });
    await settled();
    expect(w.store.get()).toEqual({ kind: "failed", message: "Unreachable." });
    w.store.inviteRetry();
    expect(kind(w.store)).toBe("loading");
    // A thrown request reads the same as a failed one.
    w.previews[1]!.answer.reject(new Error("boom"));
    await settled();
    expect(kind(w.store)).toBe("failed");
    w.store.inviteRetry();
    w.previews[2]!.answer.resolve({ kind: "invite", invite: ACME });
    await settled();
    expect(kind(w.store)).toBe("offered");
    expect(w.previews.map((entry) => entry.token)).toEqual([TOKEN, TOKEN, TOKEN]);
});

it("joins on Join, adds the server, and leaves once it is open", async () => {
    const w = world({ signedIn: true });
    await offered(w);
    // Sign in to join is not this state's button.
    w.store.inviteSignIn();
    expect(w.signIns).toHaveLength(0);
    w.store.inviteJoin();
    expect(w.store.get()).toEqual({ kind: "joining", invite: ACME });
    // A second press, and leaving, wait for the answer.
    w.store.inviteJoin();
    w.store.inviteClose();
    expect(kind(w.store)).toBe("joining");
    expect(w.accepts.map((entry) => entry.token)).toEqual([TOKEN]);
    w.accepts[0]!.answer.resolve({ kind: "joined", server: SERVER });
    await settled();
    // Still joining while the app signs in to the server behind it.
    expect(kind(w.store)).toBe("joining");
    expect(w.adds.map((entry) => entry.server)).toEqual([SERVER]);
    expect(w.shows).toHaveLength(0);
    w.adds[0]!.answer.resolve({ kind: "added", connection: "cloud:acme" });
    await settled();
    // And while it comes onto the screen.
    expect(kind(w.store)).toBe("joining");
    expect(w.shows.map((entry) => entry.connection)).toEqual(["cloud:acme"]);
    expect(w.shows[0]!.wanted()).toBe(true);
    w.shows[0]!.answer.resolve({ kind: "shown" });
    await settled();
    expect(w.store.get()).toBeUndefined();
    expect(w.quiet).toEqual([]);
});

it("signs in to a server already in this app as the account that joined, never as whoever was there", async () => {
    // The server is here from an earlier account; who is signed in to it is not known.
    const w = world({ signedIn: true });
    w.state.inApp.add("acme");
    await offered(w);
    // In the app or not, the invitation is offered and waits for Join.
    expect(kind(w.store)).toBe("offered");
    w.store.inviteJoin();
    w.accepts[0]!.answer.resolve({ kind: "joined", server: SERVER });
    await settled();
    // Nothing is shown on the strength of the name: the account's own sign-in is asked for.
    expect(kind(w.store)).toBe("joining");
    expect(w.shows).toHaveLength(0);
    expect(w.adds.map((entry) => entry.server)).toEqual([SERVER]);
    // A saved sign-in that cannot be replaced is not opened in its place.
    w.adds[0]!.answer.resolve({ kind: "failed", message: "Couldn't sign in to the server." });
    await settled();
    expect(w.store.get()).toEqual({ kind: "failed", message: "Couldn't sign in to the server." });
    expect(w.shows).toHaveLength(0);
    w.store.inviteRetry();
    await entered(w);
    expect(w.store.get()).toBeUndefined();
    expect(w.accepts).toHaveLength(1);
});

it("signs in on Sign in to join, then joins without another press", async () => {
    const w = world();
    await offered(w);
    // Join is not this state's button.
    w.store.inviteJoin();
    expect(w.accepts).toHaveLength(0);
    w.store.inviteSignIn();
    expect(w.store.get()).toEqual({ kind: "signingIn", invite: ACME });
    await settled();
    expect(w.signIns).toHaveLength(1);
    expect(w.accepts).toHaveLength(0);
    w.signIns[0]!.answer.resolve({ signedIn: true });
    await settled();
    expect(w.store.get()).toEqual({ kind: "joining", invite: ACME });
    expect(w.accepts.map((entry) => entry.token)).toEqual([TOKEN]);
});

it("returns to the invitation, signed out, when the sign-in is cancelled or fails", async () => {
    const w = world();
    await offered(w);
    w.store.inviteSignIn();
    await settled();
    w.store.inviteSignInCancel();
    expect(w.store.get()).toEqual({ kind: "offered", invite: ACME, signedIn: false });
    expect(w.signIns[0]!.cancelled).toBe(true);
    await settled();
    expect(w.store.get()).toEqual({ kind: "offered", invite: ACME, signedIn: false });

    w.store.inviteSignIn();
    await settled();
    w.signIns[1]!.answer.resolve({ signedIn: false, message: "Signing in didn't finish." });
    await settled();
    expect(w.store.get()).toEqual({
        kind: "offered",
        invite: ACME,
        signedIn: false,
        error: "Signing in didn't finish.",
    });
    expect(w.accepts).toHaveLength(0);
});

it("says which email the invitation is for, and signs in again as another account", async () => {
    const w = world({ signedIn: true });
    await offered(w);
    w.store.inviteJoin();
    w.accepts[0]!.answer.resolve({ kind: "emailMismatch", emailHint: "s•••@acme.com" });
    await settled();
    expect(w.store.get()).toEqual({ kind: "mismatch", invite: ACME, emailHint: "s•••@acme.com" });
    expect(w.signOut).not.toHaveBeenCalled();
    w.store.inviteAccountSwitch();
    expect(kind(w.store)).toBe("signingIn");
    await settled();
    // The account left before the new sign-in began.
    expect(w.signOut).toHaveBeenCalledTimes(1);
    expect(w.signIns).toHaveLength(1);
    w.signIns[0]!.answer.resolve({ signedIn: true });
    await settled();
    expect(kind(w.store)).toBe("joining");
    expect(w.accepts.map((entry) => entry.token)).toEqual([TOKEN, TOKEN]);
});

it("closes when the accept is refused, and opens an accepted invitation's server as this account if it is here", async () => {
    const refused = world({ signedIn: true });
    await offered(refused);
    refused.store.inviteJoin();
    refused.accepts[0]!.answer.resolve({ kind: "closed", code: "revoked", detail: "Revoked." });
    await settled();
    expect(refused.store.get()).toEqual({ kind: "closed", code: "revoked", detail: "Revoked." });

    // Accepted before, by someone whose app does not hold that server.
    const elsewhere = world({ signedIn: true });
    await offered(elsewhere);
    elsewhere.store.inviteJoin();
    elsewhere.accepts[0]!.answer.resolve({ kind: "closed", code: "accepted", detail: "Done." });
    await settled();
    expect(elsewhere.store.get()).toEqual({ kind: "closed", code: "accepted", detail: "Done." });

    const here = world({ signedIn: true });
    here.state.inApp.add("acme");
    await offered(here);
    here.store.inviteJoin();
    here.accepts[0]!.answer.resolve({ kind: "closed", code: "accepted", detail: "Done." });
    await settled();
    const accepted = {
        kind: "closed",
        code: "accepted",
        detail: "Done.",
        server: { name: "acme", displayName: "Acme Corp" },
    } as const;
    expect(here.store.get()).toEqual(accepted);
    // The way out signs in to the account's own server of that name; the one
    // saved here is not opened as it stands.
    here.store.inviteServerOpen();
    expect(here.store.get()).toEqual({ ...accepted, opening: true });
    expect(here.shows).toHaveLength(0);
    // A second press, and leaving, wait for it.
    here.store.inviteServerOpen();
    here.store.inviteClose();
    expect(here.store.get()).toEqual({ ...accepted, opening: true });
    expect(here.finds.map((entry) => entry.name)).toEqual(["acme"]);
    here.finds[0]!.answer.resolve({ kind: "found", server: SERVER });
    await settled();
    expect(here.adds.map((entry) => entry.server)).toEqual([SERVER]);
    await entered(here);
    expect(here.store.get()).toBeUndefined();
    // The invitation was never accepted a second time.
    expect(here.accepts).toHaveLength(1);

    // An account that is not on that server is told so, and nothing is opened.
    const stranger = world({ signedIn: true });
    stranger.state.inApp.add("acme");
    await offered(stranger);
    stranger.store.inviteJoin();
    stranger.accepts[0]!.answer.resolve({ kind: "closed", code: "accepted", detail: "Done." });
    await settled();
    stranger.store.inviteServerOpen();
    stranger.finds[0]!.answer.resolve({ kind: "missing" });
    await settled();
    expect(stranger.store.get()).toEqual({
        kind: "failed",
        message: "Happy Cloud doesn't list Acme Corp for this account.",
    });
    expect(stranger.adds).toHaveLength(0);
    expect(stranger.shows).toHaveLength(0);
    // Try again asks for the server again, and only that.
    stranger.store.inviteRetry();
    expect(stranger.store.get()).toEqual({ ...accepted, opening: true });
    stranger.finds[1]!.answer.resolve({ kind: "found", server: SERVER });
    await settled();
    stranger.adds[0]!.answer.resolve({ kind: "signInRequired" });
    await settled();
    expect(kind(stranger.store)).toBe("failed");
    expect(stranger.accepts).toHaveLength(1);
    expect(stranger.previews).toHaveLength(1);
    leave(stranger.store);
    expect(stranger.store.get()).toBeUndefined();
    // Another refusal never offers a server, in the app or not.
    const revoked = world({ signedIn: true });
    revoked.state.inApp.add("acme");
    await offered(revoked);
    revoked.store.inviteJoin();
    revoked.accepts[0]!.answer.resolve({ kind: "closed", code: "revoked", detail: "Revoked." });
    await settled();
    expect(revoked.store.get()).toEqual({ kind: "closed", code: "revoked", detail: "Revoked." });
});

it("returns to the invitation, signed out, when the account's session is gone", async () => {
    const w = world({ signedIn: true });
    await offered(w);
    w.store.inviteJoin();
    w.accepts[0]!.answer.resolve({ kind: "signInRequired" });
    await settled();
    expect(w.store.get()).toEqual({ kind: "offered", invite: ACME, signedIn: false });
});

it("fails when the accept cannot be asked, and Try again accepts again", async () => {
    const w = world({ signedIn: true });
    await offered(w);
    w.store.inviteJoin();
    w.accepts[0]!.answer.resolve({ kind: "failed", message: "Unreachable." });
    await settled();
    expect(w.store.get()).toEqual({ kind: "failed", message: "Unreachable." });
    w.store.inviteRetry();
    expect(w.store.get()).toEqual({ kind: "joining", invite: ACME });
    // The invitation is not asked about again: it is accepted again.
    expect(w.previews).toHaveLength(1);
    expect(w.accepts).toHaveLength(2);
    w.accepts[1]!.answer.reject(new Error("boom"));
    await settled();
    expect(kind(w.store)).toBe("failed");
    w.store.inviteRetry();
    w.accepts[2]!.answer.resolve({ kind: "joined", server: SERVER });
    await settled();
    await entered(w);
    expect(w.store.get()).toBeUndefined();
});

it("retries only the step that failed once the invitation is accepted", async () => {
    const w = world({ signedIn: true });
    await offered(w);
    w.store.inviteJoin();
    w.accepts[0]!.answer.resolve({ kind: "joined", server: SERVER });
    await settled();
    w.adds[0]!.answer.resolve({ kind: "failed", message: "Couldn't sign in to the server." });
    await settled();
    expect(w.store.get()).toEqual({ kind: "failed", message: "Couldn't sign in to the server." });
    w.store.inviteRetry();
    await settled();
    // Accepting twice would spend a second use, or be refused as accepted.
    expect(w.accepts).toHaveLength(1);
    expect(w.adds).toHaveLength(2);
    // The session ending there asks for a sign-in, which resumes at the same step.
    w.adds[1]!.answer.resolve({ kind: "signInRequired" });
    await settled();
    expect(w.store.get()).toEqual({ kind: "offered", invite: ACME, signedIn: false });
    w.store.inviteSignIn();
    await settled();
    w.signIns[0]!.answer.resolve({ signedIn: true });
    await settled();
    expect(w.accepts).toHaveLength(1);
    // Signed in to, but it could not be brought onto the screen.
    w.adds[2]!.answer.resolve({ kind: "added", connection: "cloud:acme" });
    await settled();
    w.shows[0]!.answer.resolve({ kind: "failed", message: "Couldn't open the server." });
    await settled();
    expect(w.store.get()).toEqual({ kind: "failed", message: "Couldn't open the server." });
    w.store.inviteRetry();
    await settled();
    expect(w.accepts).toHaveLength(1);
    expect(w.previews).toHaveLength(1);
    await entered(w);
    expect(w.store.get()).toBeUndefined();
});

it("replaces the invitation on show when a second link arrives", async () => {
    const w = world({ signedIn: true });
    await offered(w);
    w.store.inviteJoin();
    // The first invitation's accept is still out when the second link lands.
    w.store.inviteOpen({ kind: "invite", token: OTHER });
    expect(kind(w.store)).toBe("loading");
    w.accepts[0]!.answer.resolve({ kind: "joined", server: SERVER });
    await settled();
    // The first one was accepted on Happy Cloud all the same: its server is
    // added quietly, and nothing on show changes or is opened.
    expect(kind(w.store)).toBe("loading");
    expect(w.quiet).toEqual([SERVER]);
    expect(w.adds).toHaveLength(0);
    expect(w.shows).toHaveLength(0);
    w.previews[1]!.answer.resolve({ kind: "invite", invite: GUILD });
    await settled();
    expect(w.store.get()).toEqual({ kind: "offered", invite: GUILD, signedIn: true });
    w.store.inviteJoin();
    expect(w.accepts.map((entry) => entry.token)).toEqual([TOKEN, OTHER]);

    // A refusal or a failure of the replaced one shows nowhere either.
    for (const answer of [
        { kind: "emailMismatch", emailHint: "s•••@acme.com" },
        { kind: "closed", code: "revoked", detail: "Revoked." },
        { kind: "signInRequired" },
        { kind: "failed", message: "Unreachable." },
    ] as const) {
        const stale = world({ signedIn: true });
        await offered(stale);
        stale.store.inviteJoin();
        stale.store.inviteOpen({ kind: "invite", token: OTHER });
        stale.accepts[0]!.answer.resolve(answer);
        await settled();
        expect(kind(stale.store)).toBe("loading");
        expect(stale.quiet).toEqual([]);
        expect(stale.signOut).not.toHaveBeenCalled();
    }

    // A sign-in under way for the first is given up, and a late preview dropped.
    const signing = world();
    await offered(signing);
    signing.store.inviteSignIn();
    await settled();
    signing.store.inviteOpen({ kind: "invite", token: OTHER });
    expect(signing.signIns[0]!.cancelled).toBe(true);
    signing.store.inviteOpen(LINK);
    signing.previews[1]!.answer.resolve({ kind: "invite", invite: GUILD });
    await settled();
    expect(kind(signing.store)).toBe("loading");
    signing.previews[2]!.answer.resolve({ kind: "invite", invite: ACME });
    await settled();
    expect(signing.store.get()).toEqual({ kind: "offered", invite: ACME, signedIn: false });
    // An invalid link replaces it too.
    signing.store.inviteOpen({ kind: "invalid" });
    expect(signing.store.get()).toMatchObject({ kind: "closed", code: "invalid" });
});

it("never opens the first invitation's server once a second is on show", async () => {
    // The second link lands while the app is signing in to the first one's server.
    const adding = world({ signedIn: true });
    await offered(adding);
    adding.store.inviteJoin();
    adding.accepts[0]!.answer.resolve({ kind: "joined", server: SERVER });
    await settled();
    expect(adding.adds).toHaveLength(1);
    adding.store.inviteOpen({ kind: "invite", token: OTHER });
    adding.adds[0]!.answer.resolve({ kind: "added", connection: "cloud:acme" });
    await settled();
    // Signed in to, and left there: it is not brought onto the screen.
    expect(adding.shows).toHaveLength(0);
    expect(kind(adding.store)).toBe("loading");

    // Or while that server is on its way onto the screen.
    const showing = world({ signedIn: true });
    await offered(showing);
    showing.store.inviteJoin();
    showing.accepts[0]!.answer.resolve({ kind: "joined", server: SERVER });
    await settled();
    showing.adds[0]!.answer.resolve({ kind: "added", connection: "cloud:acme" });
    await settled();
    expect(showing.shows[0]!.wanted()).toBe(true);
    showing.store.inviteOpen({ kind: "invite", token: OTHER });
    // Whoever shows it is told the moment has passed, before anything changes.
    expect(showing.shows[0]!.wanted()).toBe(false);
    showing.shows[0]!.answer.resolve({ kind: "shown" });
    await settled();
    // The second invitation is still there.
    expect(kind(showing.store)).toBe("loading");
    showing.previews[1]!.answer.resolve({ kind: "invite", invite: GUILD });
    await settled();
    expect(showing.store.get()).toEqual({ kind: "offered", invite: GUILD, signedIn: true });
});

it("is over the moment it is left, while its screen is still going", async () => {
    const w = world();
    w.store.inviteOpen(LINK);
    w.store.inviteClose();
    // The screen stays for its exit, showing what it showed, and is already over.
    expect(w.store.get()).toEqual({ kind: "leaving", invitation: 1, view: { kind: "loading" } });
    w.previews[0]!.answer.resolve({ kind: "invite", invite: ACME });
    await settled();
    expect(w.store.get()).toEqual({ kind: "leaving", invitation: 1, view: { kind: "loading" } });
    // Nothing can be pressed on it.
    w.store.inviteJoin();
    w.store.inviteSignIn();
    w.store.inviteRetry();
    w.store.inviteClose();
    expect(kind(w.store)).toBe("leaving");
    w.store.inviteLeft(1);
    expect(w.store.get()).toBeUndefined();

    // Left while its sign-in is finishing: the sign-in is given up at once,
    // and one that completes anyway joins nothing.
    await offered(w);
    w.store.inviteSignIn();
    await settled();
    w.store.inviteClose();
    expect(w.store.get()).toEqual({
        kind: "leaving",
        invitation: 2,
        view: { kind: "signingIn", invite: ACME },
    });
    expect(w.signIns[0]!.cancelled).toBe(true);
    const racing = world();
    await offered(racing);
    racing.store.inviteSignIn();
    await settled();
    // The browser's answer and the press to leave arrive together.
    racing.signIns[0]!.answer.resolve({ signedIn: true });
    racing.store.inviteClose();
    await settled();
    expect(kind(racing.store)).toBe("leaving");
    expect(racing.accepts).toHaveLength(0);
    racing.store.inviteLeft(1);
    await settled();
    expect(racing.store.get()).toBeUndefined();
    expect(racing.accepts).toHaveLength(0);
});

it("keeps a new invitation when the screen of the one before finishes going", async () => {
    const w = world({ signedIn: true });
    await offered(w);
    w.store.inviteClose();
    expect(w.store.get()).toMatchObject({ kind: "leaving", invitation: 1 });
    // A second link lands while the first one's screen is on its way out.
    w.store.inviteOpen({ kind: "invite", token: OTHER });
    expect(kind(w.store)).toBe("loading");
    // The first screen's exit ends now; it is not the second's.
    w.store.inviteLeft(1);
    expect(kind(w.store)).toBe("loading");
    w.previews[1]!.answer.resolve({ kind: "invite", invite: GUILD });
    await settled();
    expect(w.store.get()).toEqual({ kind: "offered", invite: GUILD, signedIn: true });
    // Nor does an exit that was never begun take anything away.
    w.store.inviteLeft(2);
    expect(kind(w.store)).toBe("offered");
});

it("joins only after the sign-in its own press started", async () => {
    const w = world();
    await offered(w);
    // The account is signed in somewhere else in the app while the invitation waits.
    w.state.signedIn = true;
    await settled();
    expect(w.store.get()).toEqual({ kind: "offered", invite: ACME, signedIn: false });
    expect(w.accepts).toHaveLength(0);
    w.store.inviteSignIn();
    await settled();
    // Still nothing: the consent is to the sign-in this press started.
    expect(kind(w.store)).toBe("signingIn");
    expect(w.accepts).toHaveLength(0);
    // Cancelled, then pressed again: only the second attempt's answer joins.
    w.store.inviteSignInCancel();
    w.store.inviteSignIn();
    await settled();
    expect(w.signIns[0]!.cancelled).toBe(true);
    expect(kind(w.store)).toBe("signingIn");
    expect(w.accepts).toHaveLength(0);
    w.signIns[1]!.answer.resolve({ signedIn: true });
    await settled();
    expect(kind(w.store)).toBe("joining");
    expect(w.accepts.map((entry) => entry.token)).toEqual([TOKEN]);
});

it("says the app needs an update where it cannot ask about invitations", () => {
    const w = world({ invites: false });
    w.store.inviteOpen(LINK);
    expect(w.store.get()).toEqual({ kind: "unavailable" });
    // A misshapen link is still just invalid.
    w.store.inviteOpen({ kind: "invalid" });
    expect(w.store.get()).toMatchObject({ kind: "closed", code: "invalid" });
});

it("keeps the token out of everything it shows", async () => {
    const w = world();
    await offered(w);
    w.store.inviteSignIn();
    await settled();
    w.signIns[0]!.answer.resolve({ signedIn: true });
    await settled();
    w.accepts[0]!.answer.resolve({ kind: "emailMismatch", emailHint: "s•••@acme.com" });
    await settled();
    w.store.inviteAccountSwitch();
    await settled();
    w.signIns[1]!.answer.resolve({ signedIn: true });
    await settled();
    w.accepts[1]!.answer.resolve({ kind: "failed", message: "Unreachable." });
    await settled();
    w.store.inviteRetry();
    w.accepts[2]!.answer.resolve({ kind: "closed", code: "expired", detail: "Expired." });
    await settled();
    expect(w.views.map((view) => view?.kind)).toEqual([
        "loading",
        "offered",
        "signingIn",
        "joining",
        "mismatch",
        "signingIn",
        "joining",
        "failed",
        "joining",
        "closed",
    ]);
    expect(JSON.stringify(w.views)).not.toContain(TOKEN);
});
