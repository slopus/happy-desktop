import type { DesktopCloudConnectStore } from "./desktopCloudConnectStore";
import {
    desktopCloudPhoneSignInStoreCreate,
    type DesktopCloudPhoneSignInBridge,
    type DesktopCloudPhoneSignInOrigin,
    type DesktopCloudPhoneSignInStore,
} from "./desktopCloudPhoneSignInStore";
import { desktopCloudResumedFromPhoneUpdate } from "./desktopCloudResumedFromPhone";
import type { HappyAgentDirectoryStore } from "./happyAgentDirectoryStore";

/**
 * Resume mobile onboarding: a phone that set a Happy Cloud server up signs
 * this computer in to it, from the welcome's Resume under either way, on the
 * start page or over the app from the sidebar's "+".
 */
export interface DesktopCloudPhoneSignIn {
    readonly store: DesktopCloudPhoneSignInStore;
    /** The code's page, with a code asked of the shell. */
    open(origin: DesktopCloudPhoneSignInOrigin): void;
    /** Cancel or ✕: the code stops, back to where it was opened from. */
    cancel(): void;
    /**
     * Into the server a phone signed this computer in to, as its access
     * allows: on its own the moment the phone confirms, with no page between,
     * and again from Try again after it could not.
     */
    continue(): void;
    [Symbol.dispose](): void;
}

/**
 * The shell holds the sign-in; what follows it is the Cloud's own rules for a
 * server, asked of the server itself: let in, kept waiting its turn, or
 * refused. A server let in is marked as resumed, so its setup here does not
 * ask for the computer and AI the phone already covered.
 */
export function desktopCloudPhoneSignInCreate(input: {
    readonly bridge: DesktopCloudPhoneSignInBridge;
    readonly cloudConnect: Pick<DesktopCloudConnectStore, "waitlistShow">;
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
    const signIn: DesktopCloudPhoneSignIn = {
        store,
        open(origin) {
            inAppBefore = new Set(input.serversInApp());
            store.open(origin);
        },
        cancel() {
            const from = store.get();
            if (from.kind === "closed") return;
            store.close();
            // The "+"'s two ways were closed for this page: they come back.
            if (from.origin === "add") input.waysOpen();
        },
        continue() {
            const server = store.continueBegin();
            if (!server) return;
            const { connectionId, serverName } = server;
            // Marked before the server's setup reads its steps.
            desktopCloudResumedFromPhoneUpdate(connectionId, true);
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
                        const kept = await input.keep(connectionId);
                        if (store.signedIn() !== server) return;
                        if (!kept.ok) return store.continueFailed(server, kept.message);
                        store.close();
                        return cloudConnect.waitlistShow(serverName);
                    }
                    case "banned":
                        store.close();
                        return cloudConnect.waitlistShow(serverName);
                }
            })().catch(() =>
                store.continueFailed(server, "Happy couldn't open this server. Try again."),
            );
        },
        [Symbol.dispose]() {
            signedInUnsubscribe();
            store[Symbol.dispose]();
        },
    };
    // The phone's confirmation goes straight on into its server, in the same
    // call as it arrives, so no page ever says it was signed in.
    const signedInUnsubscribe = store.subscribe(() => {
        const page = store.get();
        if (page.kind === "signedIn" && page.continuing !== true && page.problem === undefined)
            signIn.continue();
    });
    return signIn;
}
