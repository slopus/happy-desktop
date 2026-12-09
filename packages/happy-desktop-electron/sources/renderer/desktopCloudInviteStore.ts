import {
    happyCloudInviteLinkParse,
    happyCloudInviteStoreCreate,
    happyExternalLinkParse,
    type HappyCloudInviteLink,
    type HappyCloudInviteStore,
    type ServerSessionsStore,
} from "happy-desktop-state";
import type { DesktopHappyCloud, HappyDesktopBridge } from "../shared/desktopContract";
import { HAPPY_CLOUD_ACCOUNT_ID, happyCloudConnectionId } from "../shared/happyCloud";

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
    | { readonly kind: "signInCompleted" }
    /** With the shell's code; one the person left is not told. */
    | { readonly kind: "signInFailed"; readonly code: string }
    /** The invitation's server was added to this app as `connectionId`, new to it. */
    | { readonly kind: "joined"; readonly connectionId: string };

export function desktopCloudInviteStoreCreate(input: {
    readonly cloud: DesktopHappyCloud;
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
    /**
     * The account the shell holds changed: the invitation signed one in, or
     * signed the one there out. Whatever was asked as the account before
     * belongs to that account.
     */
    readonly accountChanged?: (change: "signedIn" | "signedOut") => void;
    /**
     * The invitation signs this app in to a server, by its connection ID:
     * whatever else saved that server's connection may no longer remove it.
     */
    readonly adopt?: (connectionId: string) => void;
    /** Told what the invitation's flow did; nothing waits on it. */
    readonly report?: (report: DesktopCloudInviteReport) => void;
}): HappyCloudInviteStore {
    const { cloud, bridge } = input;
    const report = input.report ?? (() => undefined);
    const { invitePreview, inviteAccept } = cloud;
    return happyCloudInviteStoreCreate({
        ...(invitePreview && inviteAccept
            ? { invites: { preview: invitePreview, accept: inviteAccept } }
            : {}),
        // The shell does not say who is signed in; the account's servers are
        // read with its session, so whether they can be read answers it. A
        // failure to reach Happy Cloud is not a signed-out account: Join asks.
        async accountSignedIn() {
            const answer = await cloud.serversList();
            return answer.ok || answer.code !== "sign_in_required";
        },
        accountSignIn() {
            let attemptId: string | undefined;
            let cancelled = false;
            const finished = (async () => {
                const { serverSignInBegin, serverSignInFinish } = bridge;
                if (!serverSignInBegin || !serverSignInFinish)
                    return {
                        signedIn: false as const,
                        message: "This version of Happy can't sign in to Happy Cloud.",
                    };
                const begun = await serverSignInBegin(HAPPY_CLOUD_ACCOUNT_ID);
                if (!begun.ok) {
                    report({ kind: "signInFailed", code: begun.code });
                    return { signedIn: false as const, message: begun.message };
                }
                if (cancelled) {
                    void bridge.serverSignInCancel?.(begun.value.attemptId);
                    return { signedIn: false as const };
                }
                attemptId = begun.value.attemptId;
                const ended = await serverSignInFinish(begun.value.attemptId);
                attemptId = undefined;
                if (ended.ok) {
                    input.accountChanged?.("signedIn");
                    report({ kind: "signInCompleted" });
                    return { signedIn: true as const };
                }
                // A sign-in the person gave up has nothing to explain.
                if (cancelled) return { signedIn: false as const };
                report({ kind: "signInFailed", code: ended.code });
                return { signedIn: false as const, message: ended.message };
            })();
            return {
                finished,
                cancel() {
                    cancelled = true;
                    if (attemptId !== undefined) void bridge.serverSignInCancel?.(attemptId);
                    attemptId = undefined;
                },
            };
        },
        accountSignOut: () => {
            // Left as the shell is asked: whatever answers for it later is the old account's.
            input.accountChanged?.("signedOut");
            return cloud.accountSignOut();
        },
        serverInApp: (name) => input.inApp(happyCloudConnectionId(name)),
        async serverFind(name) {
            const listed = await cloud.serversList();
            if (!listed.ok)
                return listed.code === "sign_in_required"
                    ? { kind: "signInRequired" }
                    : { kind: "failed", message: listed.message };
            const server = listed.value.find((entry) => entry.name === name);
            return server
                ? { kind: "found", server: { id: server.id, name: server.name } }
                : { kind: "missing" };
        },
        async serverAdd(server) {
            const connectionId = happyCloudConnectionId(server.name);
            // A server already in this app is signed in to again, not joined.
            const adding = !input.inApp(connectionId);
            if (!adding) {
                // Whoever is signed in to it here is not known to be who
                // joined. Their sign-in ends, and the window lets go of what
                // it kept under it, before the account's own takes its place.
                await cloud.serverSignOut(server.name);
                if (!(await input.left(connectionId)))
                    return {
                        kind: "failed",
                        message: "Happy couldn't sign out of the server saved here. Try again.",
                    };
            }
            input.adopt?.(connectionId);
            const added = await cloud.serverConnect(server.id);
            if (!added.ok)
                return added.code === "sign_in_required"
                    ? { kind: "signInRequired" }
                    : { kind: "failed", message: added.message };
            if (adding) report({ kind: "joined", connectionId });
            return { kind: "added", connection: added.value };
        },
        serverAddQuietly(server) {
            // A server already here stays exactly as it is.
            const connectionId = happyCloudConnectionId(server.name);
            if (input.inApp(connectionId)) return;
            input.adopt?.(connectionId);
            void cloud.serverConnect(server.id).catch(() => undefined);
        },
        async serverShow(connection, wanted) {
            const connected = await input.connect(connection, wanted);
            if (!connected.ok) return { kind: "failed", message: connected.message };
            if (wanted()) input.entered?.();
            return { kind: "shown" };
        },
    });
}

/**
 * Waits for the window to hear that a server's sign-in ended. The shell ends
 * it and says only that sign-ins changed; the window then reads them, and
 * whatever follows a sign-in ending (the connection closing, what was kept
 * under it being erased) runs as it does. `sessions` is the window's own
 * copy, where a sign-in still being restored has not ended either. Answers
 * `false` when `timeoutMs` passes first.
 */
export function desktopCloudServerLeft(
    sessions: Pick<ServerSessionsStore, "get" | "subscribe">,
    connectionId: string,
    timeoutMs: number,
): Promise<boolean> {
    const held = (): boolean => {
        const state = sessions.get().sessions.get(connectionId)?.state;
        return state === "signedIn" || state === "restoring";
    };
    if (!held()) return Promise.resolve(true);
    return new Promise((resolve) => {
        let unsubscribe = (): void => undefined;
        const done = (left: boolean): void => {
            clearTimeout(timer);
            unsubscribe();
            resolve(left);
        };
        const timer = setTimeout(() => done(false), timeoutMs);
        unsubscribe = sessions.subscribe(() => {
            if (!held()) done(true);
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
