import type { CloudPhoneSignInState } from "happy-desktop-ui";
import type { DesktopHappyCloud } from "../shared/desktopContract";

/**
 * The shell's phone sign-in, on a shell that has it. An older shell has none
 * of the three, and the window then offers only signing in here.
 */
export type DesktopCloudPhoneSignInBridge = Required<
    Pick<DesktopHappyCloud, "phoneSignInBegin" | "phoneSignInWait" | "phoneSignInCancel">
>;

/** The shell's phone sign-in when this shell has all of it, else nothing. */
export function desktopCloudPhoneSignInBridge(
    cloud: DesktopHappyCloud | undefined,
): DesktopCloudPhoneSignInBridge | undefined {
    const begin = cloud?.phoneSignInBegin;
    const wait = cloud?.phoneSignInWait;
    const cancel = cloud?.phoneSignInCancel;
    if (!begin || !wait || !cancel) return undefined;
    return { phoneSignInBegin: begin, phoneSignInWait: wait, phoneSignInCancel: cancel };
}

/**
 * Where the pages were opened from: the start page, in its place, or the
 * sidebar's "+", over the app, which they can be closed back to at any step.
 */
export type DesktopCloudPhoneSignInOrigin = "start" | "add";

/**
 * A page on show: Happy Cloud's introduction over the two ways to sign in,
 * which asks the shell for nothing, where the phone's sign-in stands, or
 * `desktopOnly` while signing in on this computer stands over the
 * introduction, which then asks the shell for nothing either.
 */
export type DesktopCloudPhoneSignInPage =
    | { readonly kind: "intro" }
    | { readonly kind: "desktopOnly" }
    | CloudPhoneSignInState;

/** Closed, or the page on show and where the pages were opened from. */
export type DesktopCloudPhoneSignInSnapshot =
    | { readonly kind: "closed" }
    | (DesktopCloudPhoneSignInPage & { readonly origin: DesktopCloudPhoneSignInOrigin });

/** The server a phone signed this computer in to. */
export interface DesktopCloudPhoneSignedIn {
    readonly serverName: string;
    readonly connectionId: string;
}

/**
 * Signing this computer in to Happy Cloud from a phone, as the window holds
 * it: the page's state and nothing else. The shell makes the code, asks Happy
 * Cloud about it and holds what comes back; this store is told the code's
 * link and expiry, then how it ended. A code is asked for only when Show QR
 * code is pressed, never by opening or leaving any other page, and it is
 * stopped at the shell the moment its page closes, goes back, gives way to
 * signing in on this computer, asks for another, or the window goes away.
 */
export interface DesktopCloudPhoneSignInStore {
    get(): DesktopCloudPhoneSignInSnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens on Happy Cloud's introduction. Nothing is asked of the shell. */
    open(origin: DesktopCloudPhoneSignInOrigin): void;
    /**
     * Show QR code on the introduction: the code's page, and a code asked of
     * the shell. The one way a code is ever first asked for.
     */
    codeShow(): void;
    /**
     * Signing in on this computer was chosen, on the introduction or instead
     * of the code: a code still waiting is stopped, and the pages stay under
     * the screen that takes over, asking for nothing, until `introOpen` or
     * `close`.
     */
    desktopOnlyOpen(): void;
    /**
     * The introduction and its two ways again, asking for nothing: the way
     * back from signing in on this computer.
     */
    introOpen(): void;
    /**
     * Back: from the introduction, closed; from the code's page, the
     * introduction again, and a code still waiting is stopped; from a server
     * that could not be opened, closed.
     */
    back(): void;
    /** Closes the page; a code still waiting is stopped. */
    close(): void;
    /** A new code, after one expired or failed. */
    retry(): void;
    /** The server signed in to, once a phone approved; the page stays until closed. */
    signedIn(): DesktopCloudPhoneSignedIn | undefined;
    /**
     * Continue was pressed: the server to open, or nothing while none is
     * signed in to or one is already being opened. The page says it is opening.
     */
    continueBegin(): DesktopCloudPhoneSignedIn | undefined;
    /** Opening `server` did not work: the page says why, and Continue tries again. */
    continueFailed(server: DesktopCloudPhoneSignedIn, message: string): void;
    [Symbol.dispose](): void;
}

const CLOSED: DesktopCloudPhoneSignInSnapshot = { kind: "closed" };
const INTRO: DesktopCloudPhoneSignInPage = { kind: "intro" };
const MAKING: DesktopCloudPhoneSignInPage = { kind: "making" };
const DESKTOP_ONLY: DesktopCloudPhoneSignInPage = { kind: "desktopOnly" };
const COUNTDOWN_TICK_MS = 1_000;

export function desktopCloudPhoneSignInStoreCreate(
    bridge: DesktopCloudPhoneSignInBridge,
): DesktopCloudPhoneSignInStore {
    const listeners = new Set<() => void>();
    let snapshot = CLOSED;
    /** Where the pages on show were opened from. */
    let origin: DesktopCloudPhoneSignInOrigin = "start";
    /** Bumped whenever the page closes or asks again: an older answer is dropped. */
    let generation = 0;
    /** The code the shell is asking Happy Cloud about for this page. */
    let attemptId: string | undefined;
    let ticker: ReturnType<typeof setInterval> | undefined;
    let signedIn: DesktopCloudPhoneSignedIn | undefined;

    const publish = (next: DesktopCloudPhoneSignInPage | undefined): void => {
        snapshot = next ? { ...next, origin } : CLOSED;
        for (const listener of listeners) listener();
    };
    /** Stops whatever this page had going; what it shows is the caller's to set. */
    const stop = (): void => {
        generation += 1;
        clearInterval(ticker);
        ticker = undefined;
        signedIn = undefined;
        if (attemptId !== undefined) {
            void bridge.phoneSignInCancel(attemptId).catch(() => undefined);
            attemptId = undefined;
        }
    };
    const failed = (message: string): void => {
        clearInterval(ticker);
        ticker = undefined;
        attemptId = undefined;
        publish({ kind: "failed", message });
    };
    const begin = (): void => {
        stop();
        const mine = generation;
        publish(MAKING);
        void (async () => {
            const begun = await bridge.phoneSignInBegin();
            if (mine !== generation) {
                // Closed or asked again meanwhile: this code is nobody's.
                if (begun.ok)
                    void bridge.phoneSignInCancel(begun.value.attemptId).catch(() => undefined);
                return;
            }
            if (!begun.ok) return failed(begun.message);
            const { link, expiresAt } = begun.value;
            attemptId = begun.value.attemptId;
            publish({ kind: "code", link, expiresAt, now: Date.now() });
            // The countdown under the code, while the code is on show.
            ticker = setInterval(() => {
                if (mine === generation && snapshot.kind === "code") {
                    const { link, expiresAt } = snapshot;
                    publish({ kind: "code", link, expiresAt, now: Date.now() });
                }
            }, COUNTDOWN_TICK_MS);
            const result = await bridge.phoneSignInWait(begun.value.attemptId);
            if (mine !== generation) return;
            clearInterval(ticker);
            ticker = undefined;
            attemptId = undefined;
            switch (result.kind) {
                case "signedIn":
                    signedIn = {
                        serverName: result.serverName,
                        connectionId: result.connectionId,
                    };
                    return publish({
                        kind: "signedIn",
                        serverName: result.serverName,
                        accountLabel: result.accountLabel,
                    });
                case "expired":
                    return publish({ kind: "expired" });
                case "failed":
                    return publish({ kind: "failed", message: result.message });
                case "cancelled":
                    // The shell stopped it for a reason of its own, such as the
                    // window loading again: the page offers a new code.
                    return publish({ kind: "expired" });
            }
        })().catch(() => {
            if (mine === generation) failed("Happy couldn't make a sign-in code. Try again.");
        });
    };
    const close = (): void => {
        stop();
        if (snapshot.kind !== "closed") publish(undefined);
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        open(from) {
            if (snapshot.kind !== "closed") return;
            origin = from;
            publish(INTRO);
        },
        codeShow() {
            if (snapshot.kind === "intro") begin();
        },
        desktopOnlyOpen() {
            switch (snapshot.kind) {
                case "intro":
                case "making":
                case "code":
                case "expired":
                case "failed":
                    stop();
                    return publish(DESKTOP_ONLY);
                default:
                    return;
            }
        },
        introOpen() {
            if (snapshot.kind === "desktopOnly") publish(INTRO);
        },
        back() {
            switch (snapshot.kind) {
                case "closed":
                    return;
                case "intro":
                    return close();
                // Signed in, Back leaves only once the server could not be
                // opened: closed, without opening it. The screen over the
                // code's page has its own Back.
                case "signedIn":
                    if (snapshot.problem !== undefined) close();
                    return;
                case "desktopOnly":
                    return;
                default:
                    stop();
                    return publish(INTRO);
            }
        },
        close,
        retry() {
            if (snapshot.kind === "expired" || snapshot.kind === "failed") begin();
        },
        signedIn: () => signedIn,
        continueBegin() {
            if (snapshot.kind !== "signedIn" || snapshot.continuing || !signedIn) return undefined;
            const { serverName, accountLabel } = snapshot;
            publish({ kind: "signedIn", serverName, accountLabel, continuing: true });
            return signedIn;
        },
        continueFailed(server, message) {
            // A page closed meanwhile, or signed in again since, has moved on.
            if (snapshot.kind !== "signedIn" || signedIn !== server) return;
            const { serverName, accountLabel } = snapshot;
            publish({ kind: "signedIn", serverName, accountLabel, problem: message });
        },
        [Symbol.dispose]() {
            close();
            listeners.clear();
        },
    };
}
