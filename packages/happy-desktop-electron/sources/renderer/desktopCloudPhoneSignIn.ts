import type { DesktopCloudConnectStore } from "./desktopCloudConnectStore";
import {
    desktopCloudPhoneSignInStoreCreate,
    type DesktopCloudPhoneSignInBridge,
    type DesktopCloudPhoneSignInOrigin,
    type DesktopCloudPhoneSignInStore,
} from "./desktopCloudPhoneSignInStore";
import type { HappyAgentDirectoryStore } from "./happyAgentDirectoryStore";

/**
 * Signing in to Happy Cloud: Happy Cloud's introduction over two ways to sign
 * in, the phone's code or this computer, and where their ways out lead. One
 * flow for both ways in: the start page, and the sidebar's "+" over the app.
 */
export interface DesktopCloudPhoneSignIn {
    readonly store: DesktopCloudPhoneSignInStore;
    /** Opens on Happy Cloud's introduction; a code is made only by Show QR code. */
    open(origin: DesktopCloudPhoneSignInOrigin): void;
    /**
     * Back: from the code's page to the introduction, and from the
     * introduction, or from a server a phone signed in to that could not be
     * opened, to where it was opened from, the start page or the "+"'s two ways.
     */
    back(): void;
    /**
     * Signing in on this computer, from the introduction or instead of the
     * code: the Cloud's own ways to sign in over these pages, without the
     * introduction again. Any code waiting is stopped.
     */
    desktopOnly(): void;
    /**
     * Back from the first of the Cloud's own screens. Opened from these
     * pages, that is the introduction and its two ways again, with no code
     * made; otherwise it closes them.
     */
    cloudStartBack(): void;
    /**
     * Those screens are closing over these pages: the pages go at once, so
     * they leave for what is behind both.
     */
    cloudCloseStart(): void;
    /**
     * Into the server a phone signed this computer in to, as its access
     * allows: on its own the moment a phone approves, with no page between,
     * and again from Try again after it could not.
     */
    continue(): void;
    [Symbol.dispose](): void;
}

/**
 * The shell holds the sign-in; what follows it is the Cloud's own rules for a
 * server, asked of the server itself: let in, kept waiting its turn, or
 * refused.
 */
export function desktopCloudPhoneSignInCreate(input: {
    readonly bridge: DesktopCloudPhoneSignInBridge;
    readonly cloudConnect: Pick<
        DesktopCloudConnectStore,
        "get" | "subscribe" | "welcomeConnectOpen" | "connectCancel" | "waitlistShow"
    >;
    readonly ask: NonNullable<HappyAgentDirectoryStore["happyAgentCloudAsk"]>;
    readonly keep: NonNullable<HappyAgentDirectoryStore["happyAgentCloudKeep"]>;
    readonly enter: NonNullable<HappyAgentDirectoryStore["happyAgentCloudEnter"]>;
    /** The connection IDs of the Cloud servers in this app. */
    serversInApp(): readonly string[];
    /** The sidebar's "+": its two ways, over the app again. */
    waysOpen(): void;
    /** Opens a server in this app; `joined`: it was not in the app before. */
    serverOpen(connectionId: string, joined: boolean): void;
}): DesktopCloudPhoneSignIn {
    const { cloudConnect } = input;
    const store = desktopCloudPhoneSignInStoreCreate(input.bridge);
    // The servers in this app when the page opened: one signed in to that was
    // not among them is new here.
    let inAppBefore: ReadonlySet<string> = new Set();
    // The Cloud's own screens over these pages are gone, as when one of
    // their servers opens: the pages under them go too. Back from them has
    // put the introduction back by then, and it stays.
    const cloudUnsubscribe = cloudConnect.subscribe(() => {
        if (cloudConnect.get() === undefined && store.get().kind === "desktopOnly") store.close();
    });
    const signIn: DesktopCloudPhoneSignIn = {
        store,
        open(origin) {
            inAppBefore = new Set(input.serversInApp());
            store.open(origin);
        },
        back() {
            const from = store.get();
            store.back();
            // The "+"'s two ways were closed for the introduction: Back from
            // it, or leaving a server that could not be opened, shows them again.
            if (
                (from.kind === "intro" || from.kind === "signedIn") &&
                from.origin === "add" &&
                store.get().kind === "closed"
            )
                input.waysOpen();
        },
        desktopOnly() {
            const from = store.get();
            if (from.kind === "closed") return;
            cloudConnect.welcomeConnectOpen({
                explained: true,
                closable: from.origin === "add",
            });
            // A code is stopped once those screens are over these pages, and
            // only then.
            if (cloudConnect.get() !== undefined) store.desktopOnlyOpen();
        },
        cloudStartBack() {
            // The introduction first, so the pages are not taken for ones
            // left behind when the screens over them go. No code is asked for:
            // the person chooses again.
            store.introOpen();
            cloudConnect.connectCancel();
        },
        cloudCloseStart() {
            if (store.get().kind === "desktopOnly") store.close();
        },
        continue() {
            const server = store.continueBegin();
            if (!server) return;
            const { connectionId, serverName } = server;
            // The page stays, saying it is opening, until the server's own
            // screen is ready behind it.
            void (async () => {
                const asked = await input.ask(connectionId);
                if (store.signedIn() !== server) return;
                if (!asked.ok) return store.continueFailed(server, asked.message);
                switch (asked.access) {
                    case undefined:
                        return store.continueFailed(
                            server,
                            "Happy Cloud isn't reachable right now. Try again.",
                        );
                    case "active": {
                        const entered = await input.enter(connectionId);
                        if (store.signedIn() !== server) return;
                        if (!entered.ok) return store.continueFailed(server, entered.message);
                        store.close();
                        return input.serverOpen(connectionId, !inAppBefore.has(connectionId));
                    }
                    case "waitlisted": {
                        // Remembered as waiting its turn, then its
                        // reservation, which asks again as it does.
                        const kept = await input.keep(connectionId);
                        if (store.signedIn() !== server) return;
                        if (!kept.ok) return store.continueFailed(server, kept.message);
                        store.close();
                        return cloudConnect.waitlistShow(serverName);
                    }
                    case "banned":
                        // The Cloud's own screen says so.
                        store.close();
                        return cloudConnect.waitlistShow(serverName);
                }
            })().catch(() =>
                store.continueFailed(server, "Happy couldn't open this server. Try again."),
            );
        },
        [Symbol.dispose]() {
            cloudUnsubscribe();
            signedInUnsubscribe();
            store[Symbol.dispose]();
        },
    };
    // A phone's approval goes straight on into its server, in the same call
    // as it arrives, so no page ever says it was signed in.
    const signedInUnsubscribe = store.subscribe(() => {
        const page = store.get();
        if (page.kind === "signedIn" && page.continuing !== true && page.problem === undefined)
            signIn.continue();
    });
    return signIn;
}
