import type { HappyCloudInviteLink } from "../happyLinks/happyCloudInviteLink.js";
import { HAPPY_CLOUD_NETWORK_FAILED } from "../network/happyNetworkStore.js";

/*
 * An invitation to a Happy Cloud server, opened from its link and finished in
 * the app. The same steps on every Happy client:
 *
 *     link ── token misshapen ──────────────────────▶ closed (invalid)
 *      │
 *      ▼
 *   loading ── Happy Cloud refuses ──▶ closed         no Join, one way out
 *      │   └── unreachable ──▶ failed ── Try again ──▶ loading
 *      ▼
 *   offered   the server, who invited, the role and the expiry, shown before
 *      │      any sign-in
 *      ├─ signed in  : Join ────────────▶ joining
 *      └─ signed out : Sign in to join ─▶ signingIn ─▶ joining
 *                                          └─ cancelled or failed ─▶ offered
 *   joining ── joined ──▶ the app signs in to the server as the account that
 *           │             joined, the server opens, and the invitation goes
 *           ├─ another email ──▶ mismatch ── Sign in with another email ──▶
 *           │                     the account signs out ──▶ signingIn
 *           ├─ refused ──▶ closed
 *           ├─ session gone ──▶ offered (signed out)
 *           └─ unreachable ──▶ failed ── Try again ──▶ the step that failed
 *
 * Any page can open an invite link, so opening one only ever shows the
 * invitation: nothing is accepted without the person's press on Join or on
 * Sign in to join. That press is consent to one invitation, and on Sign in to
 * join to the one sign-in it starts: a sign-in begun anywhere else, or one
 * that ends after the invitation was left or replaced, accepts nothing.
 *
 * Leaving is at once. Closing an invitation ends its work, its sign-in and
 * its consent in the same call; the screen may take a moment to go, and while
 * it does the invitation is already over (`leaving`).
 *
 * An invitation that is replaced while its accept is out is still accepted on
 * Happy Cloud. Its answer changes nothing on show: the server is added to the
 * app quietly when it is not here, and is never opened.
 *
 * A server already in this app is not proof of who is signed in to it. After
 * a join, the app always signs in to the server as the account that joined;
 * a sign-in already held there is never opened in its place.
 *
 * The token is held here in memory while its invitation is on show and is in
 * no snapshot, so nothing that draws, records, or reports the screen has it.
 */

/** Why Happy Cloud will not take an invitation, as it names the reason. */
export type HappyCloudInviteClosedCode =
    | "invalid"
    | "expired"
    | "revoked"
    | "exhausted"
    | "accepted";

/** What an invitation is to, as Happy Cloud says before anyone signs in. */
export interface HappyCloudInvitePreview {
    readonly server: {
        /** The server's handle, shown as `@name`. */
        readonly name: string;
        /** The server's own name for itself; absent while it has none. */
        readonly displayName?: string;
        /** The server's picture as a `data:` URL; absent when it has none. */
        readonly image?: string;
    };
    /** Who sent it; absent for a link anyone on the server may hand out. */
    readonly inviter?: {
        readonly name?: string;
        /** Their picture as a `data:` URL. */
        readonly image?: string;
    };
    /** The role the person joins as, in the server's words. */
    readonly roleName: string;
    /** When the invitation stops working, as an RFC 3339 instant. */
    readonly expiresAt: string;
}

/** Happy Cloud's answer to "what is this invitation?". */
export type HappyCloudInvitePreviewResult =
    | { readonly kind: "invite"; readonly invite: HappyCloudInvitePreview }
    | {
          readonly kind: "closed";
          readonly code: HappyCloudInviteClosedCode;
          /** Happy Cloud's own sentence about it. */
          readonly detail: string;
      }
    /** Happy Cloud could not be asked; `message` is fit to show. */
    | { readonly kind: "failed"; readonly message: string };

/** Happy Cloud's answer to accepting an invitation as the signed-in account. */
export type HappyCloudInviteAcceptResult =
    /** The account is on the server, newly or already. */
    | { readonly kind: "joined"; readonly server: HappyCloudInviteServer }
    /** The invitation was sent to another address; `emailHint` is that address, masked. */
    | { readonly kind: "emailMismatch"; readonly emailHint: string }
    | {
          readonly kind: "closed";
          readonly code: HappyCloudInviteClosedCode;
          readonly detail: string;
      }
    /** The account's session is gone. */
    | { readonly kind: "signInRequired" }
    | { readonly kind: "failed"; readonly message: string };

/** A server of the account's, as Happy Cloud names it. */
export interface HappyCloudInviteServer {
    readonly id: string;
    /** The server's handle. */
    readonly name: string;
}

/** How signing this app in to a server, as the account signed in now, ended. */
export type HappyCloudInviteServerAddResult =
    /** The app holds that account's sign-in; `connection` is what it is shown by. */
    | { readonly kind: "added"; readonly connection: string }
    | { readonly kind: "signInRequired" }
    | { readonly kind: "failed"; readonly message: string };

/** How finding one of the account's servers by its handle ended. */
export type HappyCloudInviteServerFindResult =
    | { readonly kind: "found"; readonly server: HappyCloudInviteServer }
    /** The account is not on a server of that name. */
    | { readonly kind: "missing" }
    | { readonly kind: "signInRequired" }
    | { readonly kind: "failed"; readonly message: string };

/** How bringing a server onto the screen ended. */
export type HappyCloudInviteServerShowResult =
    | { readonly kind: "shown" }
    | { readonly kind: "failed"; readonly message: string };

/** One sign-in to the Happy Cloud account, under way. */
export interface HappyCloudInviteSignIn {
    /** Settles once the sign-in ends: signed in, or not, with why when there is a why. */
    readonly finished: Promise<
        { readonly signedIn: true } | { readonly signedIn: false; readonly message?: string }
    >;
    /** Gives the sign-in up; `finished` then answers not signed in. */
    cancel(): void;
}

export interface HappyCloudInviteStoreDeps {
    /**
     * Asking Happy Cloud about invitations. Absent where this app cannot yet:
     * an invitation then says the app needs an update.
     */
    readonly invites?: {
        /** Needs no account. */
        preview(token: string): Promise<HappyCloudInvitePreviewResult>;
        /** As the signed-in account. */
        accept(token: string): Promise<HappyCloudInviteAcceptResult>;
    };
    /** Whether a Happy Cloud account is signed in right now. */
    accountSignedIn(): Promise<boolean>;
    /** Starts the account's sign-in, the way this app signs in to Happy Cloud. */
    accountSignIn(): HappyCloudInviteSignIn;
    accountSignOut(): Promise<void>;
    /** Whether a server, by its handle, is already in this app. */
    serverInApp(name: string): boolean;
    /** The account's server of that handle, as Happy Cloud lists it for the account signed in now. */
    serverFind(name: string): Promise<HappyCloudInviteServerFindResult>;
    /**
     * Signs this app in to a server as the account signed in now, with a
     * sign-in Happy Cloud issues for that account, adding the server when it
     * is not here. A sign-in the app already holds for that server may be
     * someone else's, so it is ended first, with what the app kept under it,
     * unless the app knows it to be this account's. Nothing is shown.
     */
    serverAdd(server: HappyCloudInviteServer): Promise<HappyCloudInviteServerAddResult>;
    /**
     * The same for an invitation that is no longer on show: the server is
     * added when it is not in this app, and a server that is here is left
     * exactly as it is. Nothing the person can see changes but the new
     * server's place in the list.
     */
    serverAddQuietly(server: HappyCloudInviteServer): void;
    /**
     * Brings a server just added onto the screen. `wanted` is asked right
     * before anything on screen would change; once it answers no, nothing
     * does.
     */
    serverShow(
        connection: string,
        wanted: () => boolean,
    ): Promise<HappyCloudInviteServerShowResult>;
}

/** What an invitation shows while it is on show. */
export type HappyCloudInviteView =
    | { readonly kind: "loading" }
    | {
          readonly kind: "offered";
          readonly invite: HappyCloudInvitePreview;
          /** Signed in, the invitation takes one press; otherwise signing in comes first. */
          readonly signedIn: boolean;
          /** Why a sign-in that was tried did not work. */
          readonly error?: string;
      }
    /** The account's sign-in is open; the join follows it by itself. */
    | { readonly kind: "signingIn"; readonly invite: HappyCloudInvitePreview }
    | { readonly kind: "joining"; readonly invite: HappyCloudInvitePreview }
    | {
          readonly kind: "mismatch";
          readonly invite: HappyCloudInvitePreview;
          /** The address the invitation was sent to, masked by Happy Cloud. */
          readonly emailHint: string;
      }
    | {
          readonly kind: "closed";
          readonly code: HappyCloudInviteClosedCode;
          readonly detail: string;
          /**
           * The invitation's server is already in this app, so the way out is
           * onto it. Only an invitation already accepted says so.
           */
          readonly server?: { readonly name: string; readonly displayName: string };
          /** The way out was taken: the app is signing in to that server as this account. */
          readonly opening?: true;
      }
    | { readonly kind: "failed"; readonly message: string }
    /** This app cannot ask Happy Cloud about invitations until it is updated. */
    | { readonly kind: "unavailable" };

export type HappyCloudInviteSnapshot =
    | HappyCloudInviteView
    /**
     * The invitation was left and is over: its work, its sign-in and its
     * consent ended when it was. `view` is what its screen showed, for the
     * moment the screen takes to go; `invitation` says which screen that is,
     * so the end of its going cannot be taken for a later invitation's.
     */
    | {
          readonly kind: "leaving";
          readonly invitation: number;
          readonly view: HappyCloudInviteView;
      };

export interface HappyCloudInviteStore {
    /** The invitation on show, or nothing. */
    get(): HappyCloudInviteSnapshot | undefined;
    subscribe(listener: () => void): () => void;
    /** An invite link reached the app; it replaces an invitation already on show. */
    inviteOpen(link: HappyCloudInviteLink): void;
    /** Join, signed in. */
    inviteJoin(): void;
    /** Sign in to join: signs in, then joins without another press. */
    inviteSignIn(): void;
    /** Cancel on the sign-in: back to the invitation, signed out. */
    inviteSignInCancel(): void;
    /** Sign in with another email, after a mismatch: signs the account out, then signs in. */
    inviteAccountSwitch(): void;
    /** Try again after Happy Cloud could not be reached, at the step that failed. */
    inviteRetry(): void;
    /** Onto the server an already accepted invitation was for, as the account signed in now. */
    inviteServerOpen(): void;
    /**
     * Leaves the invitation, at once: whatever it had under way is given up
     * and can no longer join anything, and the snapshot turns to `leaving`.
     * Not while the invitation is being accepted or its server opened, which
     * cannot be taken back.
     */
    inviteClose(): void;
    /**
     * The screen of the invitation numbered `invitation` has gone. Nothing
     * happens when another invitation is on show by then.
     */
    inviteLeft(invitation: number): void;
}

/** Happy Cloud's own sentence for a token it does not know, said here for one it is never asked about. */
const INVALID_DETAIL =
    "This invitation link is invalid. Check the link or ask for a new invitation.";
const UNREACHABLE = HAPPY_CLOUD_NETWORK_FAILED;
const SIGNED_OUT = "Your Happy Cloud sign-in ended. Sign in to Happy Cloud, then try again.";

/**
 * The invitation on show in this window. The constructor opens nothing; an
 * arriving link starts everything, and each arrival supersedes the one before.
 */
export function happyCloudInviteStoreCreate(
    deps: HappyCloudInviteStoreDeps,
): HappyCloudInviteStore {
    const listeners = new Set<() => void>();
    let snapshot: HappyCloudInviteSnapshot | undefined;
    // The invitation's secret, while it is on show. Never in a snapshot.
    let token: string | undefined;
    // Each arrival and each leaving; an answer for an earlier one changes nothing.
    let generation = 0;
    // Which invitation is on show, counted from the first link.
    let invitation = 0;
    let signingIn: HappyCloudInviteSignIn | undefined;
    // Where Try again resumes.
    let retry: "preview" | "accept" | "enter" | "open" = "preview";
    // The server already joined: from then on the invitation is never accepted again.
    let joined: HappyCloudInviteServer | undefined;
    // The invitation as Happy Cloud described it, kept for a retry past the preview.
    let offer: HappyCloudInvitePreview | undefined;
    // The accepted invitation whose server is being opened, kept for a retry.
    let accepted: Extract<HappyCloudInviteView, { kind: "closed" }> | undefined;

    const set = (next: HappyCloudInviteSnapshot | undefined): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const current = (asked: number): boolean => asked === generation;
    const signInDrop = (): void => {
        const attempt = signingIn;
        signingIn = undefined;
        attempt?.cancel();
    };
    /** Ends this invitation's work and forgets its secret. */
    const forget = (): void => {
        generation += 1;
        signInDrop();
        token = undefined;
        joined = undefined;
        offer = undefined;
        accepted = undefined;
    };
    const failed = (step: typeof retry, message: string): void => {
        retry = step;
        set({ kind: "failed", message });
    };
    /** The view the person can act on: none once the invitation is leaving. */
    const view = (): HappyCloudInviteView | undefined =>
        snapshot === undefined || snapshot.kind === "leaving" ? undefined : snapshot;

    const load = (asked: number, held: string): void => {
        const { invites } = deps;
        if (!invites) return;
        set({ kind: "loading" });
        void Promise.all([invites.preview(held), deps.accountSignedIn()]).then(
            ([answer, signedIn]) => {
                if (!current(asked)) return;
                if (answer.kind === "invite") {
                    offer = answer.invite;
                    set({ kind: "offered", invite: answer.invite, signedIn });
                } else if (answer.kind === "closed") {
                    // Nothing more can come of this invitation.
                    token = undefined;
                    set({ kind: "closed", code: answer.code, detail: answer.detail });
                } else failed("preview", answer.message);
            },
            () => {
                if (current(asked)) failed("preview", UNREACHABLE);
            },
        );
    };

    /**
     * Signs the app in to `server` as the account signed in now, then shows
     * it. Whoever was signed in to that server here before is not who joined:
     * the account's own sign-in is always asked for. `step` is where Try
     * again resumes; `signedOut` is what a session that ended leads to.
     */
    const enter = (
        asked: number,
        server: HappyCloudInviteServer,
        step: "enter" | "open",
        signedOut: () => void,
    ): void => {
        void deps
            .serverAdd(server)
            .then((added) => {
                // Signed in to, and nothing more: the invitation is not on show.
                if (!current(asked)) return undefined;
                if (added.kind === "signInRequired") {
                    signedOut();
                    return undefined;
                }
                if (added.kind === "failed") {
                    failed(step, added.message);
                    return undefined;
                }
                return deps.serverShow(added.connection, () => current(asked));
            })
            .then(
                (shown) => {
                    if (shown === undefined || !current(asked)) return;
                    if (shown.kind === "failed") {
                        failed(step, shown.message);
                        return;
                    }
                    forget();
                    set(undefined);
                },
                () => {
                    if (current(asked)) failed(step, UNREACHABLE);
                },
            );
    };

    const join = (asked: number, invite: HappyCloudInvitePreview): void => {
        const held = token;
        const { invites } = deps;
        if (held === undefined || !invites) return;
        set({ kind: "joining", invite });
        const signedOut = (): void => set({ kind: "offered", invite, signedIn: false });
        if (joined) {
            // Accepted on an earlier try; only signing in to the server is left.
            enter(asked, joined, "enter", signedOut);
            return;
        }
        void invites.accept(held).then(
            (answer) => {
                if (!current(asked)) {
                    // The invitation was replaced while this was out. It is
                    // accepted all the same, so its server is added, quietly.
                    if (answer.kind === "joined") deps.serverAddQuietly(answer.server);
                    return;
                }
                switch (answer.kind) {
                    case "joined":
                        joined = answer.server;
                        enter(asked, answer.server, "enter", signedOut);
                        return;
                    case "emailMismatch":
                        set({ kind: "mismatch", invite, emailHint: answer.emailHint });
                        return;
                    case "closed": {
                        token = undefined;
                        const { name, displayName } = invite.server;
                        set({
                            kind: "closed",
                            code: answer.code,
                            detail: answer.detail,
                            ...(answer.code === "accepted" && deps.serverInApp(name)
                                ? { server: { name, displayName: displayName ?? name } }
                                : {}),
                        });
                        return;
                    }
                    case "signInRequired":
                        signedOut();
                        return;
                    case "failed":
                        failed("accept", answer.message);
                }
            },
            () => {
                if (current(asked)) failed("accept", UNREACHABLE);
            },
        );
    };

    /**
     * Onto the server of an invitation already accepted. That it is in this
     * app does not say the account signed in now is who is signed in to it,
     * so the account's own server of that name is found and signed in to.
     */
    const open = (
        asked: number,
        closed: Extract<HappyCloudInviteView, { kind: "closed" }>,
    ): void => {
        const { server } = closed;
        if (!server) return;
        accepted = closed;
        set({ ...closed, opening: true });
        void deps.serverFind(server.name).then(
            (found) => {
                if (!current(asked)) return;
                if (found.kind === "found") {
                    enter(asked, found.server, "open", () => failed("open", SIGNED_OUT));
                    return;
                }
                failed(
                    "open",
                    found.kind === "failed"
                        ? found.message
                        : found.kind === "signInRequired"
                          ? SIGNED_OUT
                          : `Happy Cloud doesn't list ${server.displayName} for this account.`,
                );
            },
            () => {
                if (current(asked)) failed("open", UNREACHABLE);
            },
        );
    };

    /** Signs in, after `before` when the account must leave first, then joins. */
    const signIn = (
        asked: number,
        invite: HappyCloudInvitePreview,
        before?: Promise<void>,
    ): void => {
        set({ kind: "signingIn", invite });
        void (async () => {
            await before?.catch(() => undefined);
            if (!current(asked)) return;
            // The one sign-in this press consents to joining after.
            const attempt = deps.accountSignIn();
            signingIn = attempt;
            const answer = await attempt.finished.catch(() => ({ signedIn: false as const }));
            if (signingIn === attempt) signingIn = undefined;
            if (!current(asked)) return;
            if (answer.signedIn) join(asked, invite);
            else
                set({
                    kind: "offered",
                    invite,
                    signedIn: false,
                    ...("message" in answer && answer.message !== undefined
                        ? { error: answer.message }
                        : {}),
                });
        })();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        inviteOpen(link) {
            forget();
            invitation += 1;
            retry = "preview";
            if (link.kind === "invalid") {
                set({ kind: "closed", code: "invalid", detail: INVALID_DETAIL });
                return;
            }
            if (!deps.invites) {
                set({ kind: "unavailable" });
                return;
            }
            token = link.token;
            load(generation, link.token);
        },
        inviteJoin() {
            const shown = view();
            if (shown?.kind !== "offered" || !shown.signedIn) return;
            join(generation, shown.invite);
        },
        inviteSignIn() {
            const shown = view();
            if (shown?.kind !== "offered" || shown.signedIn) return;
            signIn(generation, shown.invite);
        },
        inviteSignInCancel() {
            const shown = view();
            if (shown?.kind !== "signingIn") return;
            generation += 1;
            signInDrop();
            set({ kind: "offered", invite: shown.invite, signedIn: false });
        },
        inviteAccountSwitch() {
            const shown = view();
            if (shown?.kind !== "mismatch") return;
            signIn(generation, shown.invite, deps.accountSignOut());
        },
        inviteRetry() {
            if (view()?.kind !== "failed") return;
            if (retry === "open") {
                if (accepted) open(generation, accepted);
                return;
            }
            if (token === undefined) return;
            if (retry === "preview") {
                load(generation, token);
                return;
            }
            // Past the preview, the invitation as it was offered is what is joined.
            if (offer) join(generation, offer);
        },
        inviteServerOpen() {
            const shown = view();
            if (shown?.kind !== "closed" || !shown.server || shown.opening) return;
            open(generation, shown);
        },
        inviteClose() {
            const shown = view();
            if (shown === undefined || shown.kind === "joining") return;
            if (shown.kind === "closed" && shown.opening) return;
            // Over now, whatever the screen still has to do to go.
            forget();
            set({ kind: "leaving", invitation, view: shown });
        },
        inviteLeft(left) {
            if (snapshot?.kind === "leaving" && snapshot.invitation === left) set(undefined);
        },
    };
}
