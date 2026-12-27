import {
    type HappyCloudInviteClosedCode,
    type HappyCloudInvitePreviewResult,
    type HappyCloudInviteAcceptResult,
    happyCloudInviteLinkParse,
    happyCloudInviteStoreCreate,
    happyExternalLinkParse,
    type HappyCloudInviteLink,
    type HappyCloudInviteStore,
} from "happy-desktop-state";
import type { DesktopHappyCloud, HappyDesktopBridge } from "../shared/desktopContract";
import {
    HAPPY_CLOUD_ACCOUNT_ID,
    happyCloudConnectionId,
    happyCloudServerNameOf,
} from "../shared/happyCloud";
import { t } from "happy-desktop-i18n";

/**
 * An invitation to a Happy Cloud server, in this window: the invite steps
 * `happy-desktop-state` owns, bound to the shell. The shell asks Happy Cloud
 * on the window's behalf and holds the account's session; the window holds an
 * invitation's token only while that invitation is on show.
 *
 * The account signs in the way it does everywhere in this app, in the system
 * browser, and each press on Sign in to join is its own attempt: only that
 * attempt's answer is the invitation's.
 *
 * A joined server is signed in to as the account that joined, with a sign-in
 * Happy Cloud issues for it. The app keeps no word of whose sign-in a server
 * already here holds, so that one is never opened in its place: it is ended
 * first, with everything the window kept under it, and the server comes back
 * as the account that joined.
 */
/**
 * What an invitation's flow tells whoever counts how it is used: never a
 * name, an address, or a message, only the shell's codes. The account's own
 * sign-in inside it lists no servers, so it says nothing of them.
 */
export type DesktopCloudInviteReport =
    /** Sign in to join was pressed: the account's sign-in begins. */
    | { readonly kind: "signInStarted" }
    | { readonly kind: "signInCompleted" }
    /** That sign-in was given up, in the browser or with Cancel. */
    | { readonly kind: "signInCancelled" }
    /** With the shell's code; one the person left is not told. */
    | { readonly kind: "signInFailed"; readonly code: string }
    /** The invitation's server was added to this app as `connectionId`, new to it. */
    | { readonly kind: "joined"; readonly connectionId: string }
    /** The invitation could not be used, or joining with it failed. */
    | { readonly kind: "joinFailed"; readonly reason: DesktopCloudInviteJoinFailure };

/**
 * Why an invitation did not join: Happy Cloud's reason for refusing it, an
 * invitation for another address, Happy Cloud not answering, or a join that
 * failed after it was accepted.
 */
export type DesktopCloudInviteJoinFailure =
    | HappyCloudInviteClosedCode
    | "emailMismatch"
    | "unreachable"
    | "failed";

/** The shell's codes for Happy Cloud not answering. */
const UNREACHABLE_CODES: ReadonlySet<string> = new Set([
    "unreachable",
    "remote_unavailable",
    "timed_out",
]);

export function desktopCloudInviteStoreCreate(input: {
    readonly cloud: DesktopHappyCloud;
    readonly activeConnection?: () => string | undefined;
    readonly bridge: Pick<
        HappyDesktopBridge,
        "serverSignInBegin" | "serverSignInFinish" | "serverSignInCancel"
    >;
    /**
     * Selects a server the shell just signed in to, once the window hears of
     * it. `wanted` is asked right before the selection; when it answers no,
     * nothing on screen changes.
     */
    readonly connect: (
        connectionId: string,
        wanted: () => boolean,
    ) => Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }>;
    /** Whether a server, by its connection ID, is already in this app. */
    readonly inApp: (connectionId: string) => boolean;
    /**
     * Settles once the window has let go of a server whose sign-in the shell
     * just ended: its session closed and what was kept under it erased.
     * `false` when the window never heard of the sign-in ending.
     */
    readonly left: (connectionId: string) => Promise<boolean>;
    /** A server from an invitation is on show: whatever else stood over the app gives way. */
    readonly entered?: () => void;
    /** Told what the invitation's flow did; nothing waits on it. */
    readonly report?: (report: DesktopCloudInviteReport) => void;
}): HappyCloudInviteStore {
    const { cloud, bridge } = input;
    const report = input.report ?? (() => undefined);
    const { invitePreview, inviteAccept, accounts } = cloud;
    let accountId: string | undefined;
    let connections: readonly string[] = [];
    let opening = 0;
    // A late acceptance may still install its server quietly. Carry its owner
    // with that exact result, even after a newer invitation has opened.
    const owners = new WeakMap<object, string>();
    const connectionFor = (server: { name: string; id: string }) => {
        const id = owners.get(server);
        return happyCloudConnectionId(
            server.name,
            id ? { accountId: id, serverId: server.id } : undefined,
        );
    };
    const joinFailed = (reason: DesktopCloudInviteJoinFailure): void =>
        report({ kind: "joinFailed", reason });
    // The same snapshot owns the request until the invitation is left or replaced.
    const inviteAnswer = async <
        T extends HappyCloudInvitePreviewResult | HappyCloudInviteAcceptResult,
    >(
        request: Promise<T>,
    ): Promise<T> => {
        const shown = store.get();
        const answer = await request.catch((error: unknown) => {
            if (shown === store.get()) joinFailed("unreachable");
            throw error;
        });
        if (shown === store.get()) {
            if (answer.kind === "closed") joinFailed(answer.code);
            if (answer.kind === "emailMismatch") joinFailed("emailMismatch");
            if (answer.kind === "failed") joinFailed("unreachable");
        }
        return answer;
    };
    const store: HappyCloudInviteStore = happyCloudInviteStoreCreate({
        ...(invitePreview && inviteAccept
            ? {
                  invites: {
                      preview: (token) => inviteAnswer(invitePreview(token)),
                      async accept(token) {
                          const id = accountId;
                          const answer = await inviteAnswer(
                              accounts ? inviteAccept(token, id) : inviteAccept(token),
                          );
                          if (id && answer.kind === "joined") owners.set(answer.server, id);
                          return answer;
                      },
                  },
              }
            : {}),
        // The shell does not say who is signed in; the account's servers are
        // read with its session, so whether they can be read answers it. A
        // failure to reach Happy Cloud is not a signed-out account: Join asks.
        async accountSignedIn() {
            if (accounts) {
                const active = input.activeConnection?.();
                const at = opening;
                const { profiles } = await accounts.get();
                if (opening !== at) return false;
                const signedIn = profiles.filter((profile) => profile.signedIn);
                const selected =
                    signedIn.find((profile) => active && profile.connections.includes(active)) ??
                    (signedIn.length === 1 ? signedIn[0] : undefined);
                accountId = selected?.id;
                connections = selected?.connections ?? [];
                return !!selected;
            }
            const answer = await cloud.serversList();
            return answer.ok || answer.code !== "sign_in_required";
        },
        accountSignIn() {
            let attemptId: string | undefined;
            let pending = true;
            report({ kind: "signInStarted" });
            const finished = (async () => {
                const { serverSignInBegin, serverSignInFinish } = bridge;
                if (!serverSignInBegin || !serverSignInFinish)
                    return {
                        ok: false as const,
                        code: "sign_in_unavailable",
                        message: t().desktop.cloud.versionCantSignIn,
                    };
                const begun = await serverSignInBegin(HAPPY_CLOUD_ACCOUNT_ID);
                if (!begun.ok) return begun;
                if (!pending) {
                    void bridge.serverSignInCancel?.(begun.value.attemptId);
                    return;
                }
                attemptId = begun.value.attemptId;
                return serverSignInFinish(attemptId);
            })()
                .catch(() => ({ ok: false as const, code: "unreachable" }))
                .then((ended) => {
                    if (!pending || !ended) return { signedIn: false as const };
                    pending = false;
                    if (ended.ok) {
                        if (accounts && !ended.accountId) return { signedIn: false as const };
                        accountId = ended.accountId;
                        report({ kind: "signInCompleted" });
                        return { signedIn: true as const };
                    }
                    if (ended.code === "cancelled" || ended.code === "closed")
                        report({ kind: "signInCancelled" });
                    else report({ kind: "signInFailed", code: ended.code });
                    return {
                        signedIn: false as const,
                        ...("message" in ended ? { message: ended.message } : {}),
                    };
                });
            return {
                finished,
                cancel() {
                    if (!pending) return;
                    pending = false;
                    report({ kind: "signInCancelled" });
                    if (attemptId !== undefined) void bridge.serverSignInCancel?.(attemptId);
                },
            };
        },
        async accountSignOut() {
            accountId = undefined;
            connections = [];
            if (!accounts) await cloud.accountSignOut();
        },
        serverInApp: (name) =>
            accounts
                ? connections.some((id) => happyCloudServerNameOf(id) === name && input.inApp(id))
                : input.inApp(happyCloudConnectionId(name)),
        async serverFind(name) {
            const id = accountId;
            const listed = await (accounts ? cloud.serversList(id) : cloud.serversList());
            if (!listed.ok)
                return listed.code === "sign_in_required"
                    ? { kind: "signInRequired" }
                    : { kind: "failed", message: listed.message };
            const server = listed.value.find((entry) => entry.name === name);
            if (!server) return { kind: "missing" };
            if (id) owners.set(server, id);
            return { kind: "found", server };
        },
        async serverAdd(server) {
            const shown = store.get();
            const owner = owners.get(server);
            if (accounts && !owner) return { kind: "signInRequired" };
            const connectionId = connectionFor(server);
            // A server already in this app is signed in to again, not joined.
            const adding = !input.inApp(connectionId);
            if (!adding && !accounts) {
                // Whoever is signed in to it here is not known to be who
                // joined. Their sign-in ends, and the window lets go of what
                // it kept under it, before the account's own takes its place.
                await cloud.serverSignOut(server.name);
                if (!(await input.left(connectionId))) {
                    if (shown === store.get()) joinFailed("failed");
                    return {
                        kind: "failed",
                        message: t().desktop.cloud.signOutFailed,
                    };
                }
            }
            const added = await (
                accounts ? cloud.serverConnect(server.id, owner) : cloud.serverConnect(server.id)
            ).catch((error: unknown) => {
                if (shown === store.get()) joinFailed("unreachable");
                throw error;
            });
            if (!added.ok) {
                if (added.code === "sign_in_required") return { kind: "signInRequired" };
                if (shown === store.get())
                    joinFailed(UNREACHABLE_CODES.has(added.code) ? "unreachable" : "failed");
                return { kind: "failed", message: added.message };
            }
            if (adding) report({ kind: "joined", connectionId });
            return { kind: "added", connection: added.value };
        },
        serverAddQuietly(server) {
            // A server already here stays exactly as it is.
            const owner = owners.get(server);
            if ((accounts && !owner) || input.inApp(connectionFor(server))) return;
            void (
                accounts ? cloud.serverConnect(server.id, owner) : cloud.serverConnect(server.id)
            ).catch(() => undefined);
        },
        async serverShow(connection, wanted) {
            const connected = await input.connect(connection, wanted).catch((error: unknown) => {
                if (wanted()) joinFailed("unreachable");
                throw error;
            });
            if (!connected.ok) {
                if (wanted()) joinFailed("failed");
                return { kind: "failed", message: connected.message };
            }
            if (wanted()) input.entered?.();
            return { kind: "shown" };
        },
    });
    return {
        ...store,
        inviteOpen(link) {
            opening++;
            accountId = undefined;
            connections = [];
            // A link that is no invitation is refused before Happy Cloud is asked.
            if (link.kind === "invalid") joinFailed("invalid");
            store.inviteOpen(link);
        },
    };
}

/**
 * Waits for the window to hear that a server's sign-in ended. The shell ends
 * it and says only that sign-ins changed; the window then reads them, and
 * whatever follows a sign-in ending (the connection closing, what was kept
 * under it being erased) runs as it does. `signedIn` reads the window's own
 * copy. Answers `false` when `timeoutMs` passes first.
 */
export function desktopCloudServerLeft(
    sessions: {
        signedIn(connectionId: string): boolean;
        subscribe(listener: () => void): () => void;
    },
    connectionId: string,
    timeoutMs: number,
): Promise<boolean> {
    if (!sessions.signedIn(connectionId)) return Promise.resolve(true);
    return new Promise((resolve) => {
        let unsubscribe = (): void => undefined;
        const done = (left: boolean): void => {
            clearTimeout(timer);
            unsubscribe();
            resolve(left);
        };
        const timer = setTimeout(() => done(false), timeoutMs);
        unsubscribe = sessions.subscribe(() => {
            if (!sessions.signedIn(connectionId)) done(true);
        });
    });
}

/**
 * Hands a link the system opened Happy with, or one pressed inside the
 * window, to what shows it: the Cloud's servers, one of them by its handle,
 * an invitation, or the server an instance link names. A Cloud link on a shell without Happy Cloud goes
 * the way of any link this app cannot open. The link is never logged: an
 * invitation's is a secret.
 */
export function desktopExternalLinkRoute(
    url: string,
    to: {
        /** `happy://cloud/servers`; absent without Happy Cloud. */
        readonly cloudServers?: () => void;
        /**
         * `happy://cloud/servers/<name>` or `https://happybases.com/servers/<name>`,
         * by the server's handle; absent without Happy Cloud.
         */
        readonly cloudServer?: (name: string) => void;
        /** An invite link; absent without Happy Cloud. */
        readonly cloudInvite?: (invite: HappyCloudInviteLink) => void;
        /** Every other link, and a Cloud link nothing here can show. */
        readonly other: (url: string) => void;
    },
): void {
    const link = happyExternalLinkParse(url);
    if (link.kind === "cloudServers" && to.cloudServers) to.cloudServers();
    else if (link.kind === "cloudServer" && to.cloudServer) to.cloudServer(link.name);
    else if (link.kind === "cloudInvite" && to.cloudInvite) to.cloudInvite(link.invite);
    else to.other(url);
}

/**
 * Takes an invite link met inside the window out of the window's own browser:
 * one typed into its address bar or pressed in a page (`address`, `popup`),
 * or one the browser was about to load as a page by itself (`load`). It goes
 * to the invitation's screen through the same door as a link from outside,
 * before the browser loads it, searches for it, or keeps it in a tab. `true`
 * means it was taken, and the browser does nothing with it.
 *
 * An address the reader submits or presses is taken whatever its token looks
 * like, and shown as invalid when it is. A page the browser loads by itself
 * is taken only for a well-formed token, so a tab that sits on the join
 * page's bare address just shows that page.
 *
 * Where this app shows no invitations (`invite` absent), the app's own form
 * goes the way of any link the app cannot open, and the web form is left a
 * web page like any other, whose address no tab keeps whole.
 */
export function desktopInviteLinkTake(
    candidate: string,
    from: "address" | "load" | "popup",
    to: {
        /** Shows the invitation; absent without Happy Cloud. */
        readonly invite?: (invite: HappyCloudInviteLink) => void;
        /** A `happy://` link nothing here can show. */
        readonly other: (url: string) => void;
    },
): boolean {
    const invite = happyCloudInviteLinkParse(candidate);
    if (invite === undefined) return false;
    if (from === "load" && invite.kind === "invalid") return false;
    if (to.invite) {
        to.invite(invite);
        return true;
    }
    if (!/^happy:/iu.test(candidate)) return false;
    to.other(candidate);
    return true;
}
