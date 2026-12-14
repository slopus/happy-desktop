/**
 * Signing this computer in to Happy Cloud from a phone that already is: the
 * computer shows a QR code, the phone scans it, the person checks the four
 * emoji match, and the phone approves. The shell holds the request's keys,
 * talks to the relay and the account API, and installs the server's sign-in;
 * this window only follows how it stands and says yes or no.
 */

/**
 * The 64 emoji both sides draw the request's check from, by index. `❄` is
 * U+2744 with no variation selector.
 */
export const HAPPY_CLOUD_DEVICE_SIGN_IN_EMOJI: readonly string[] = [
    "🐶",
    "🐱",
    "🦊",
    "🐻",
    "🐼",
    "🐨",
    "🐯",
    "🦁",
    "🐮",
    "🐷",
    "🐸",
    "🐵",
    "🐔",
    "🐧",
    "🐦",
    "🦆",
    "🦉",
    "🐴",
    "🦄",
    "🐝",
    "🦋",
    "🐌",
    "🐢",
    "🐍",
    "🐙",
    "🦀",
    "🐬",
    "🐳",
    "🦈",
    "🐘",
    "🦒",
    "🦓",
    "🌵",
    "🌲",
    "🌻",
    "🌹",
    "🍀",
    "🍄",
    "🌙",
    "\u2B50",
    "🔥",
    "🌈",
    "\u2744",
    "🍎",
    "🍌",
    "🍇",
    "🍓",
    "🍒",
    "🍕",
    "🍔",
    "🍩",
    "🍪",
    "🎂",
    "🍿",
    "\u26BD",
    "🏀",
    "🎸",
    "🎲",
    "🚀",
    "🚲",
    "\u26F5",
    "🎈",
    "🔑",
    "📚",
];

/** The four emoji for a request's digest: `EMOJI[digest[i] mod 64]` for its first four bytes. */
export function happyCloudDeviceSignInEmoji(digest: Uint8Array): readonly string[] {
    return Array.from(
        digest.subarray(0, 4),
        (byte) => HAPPY_CLOUD_DEVICE_SIGN_IN_EMOJI[byte % 64]!,
    );
}

export type HappyCloudDeviceSignInHostState =
    /** The code is on screen until `expiresAt` (epoch ms); no phone has scanned it. */
    | {
          readonly kind: "waiting";
          readonly link: string;
          readonly emoji: readonly string[];
          readonly expiresAt: number;
      }
    /** A phone scanned it: the person confirms there. */
    | { readonly kind: "claimed"; readonly emoji: readonly string[]; readonly expiresAt: number }
    /** The phone approved, and its grant checked out: signing in waits for the person's yes. */
    | {
          readonly kind: "answered";
          readonly accountLabel: string;
          readonly serverName: string;
          /** When the grant stops being taken (epoch ms). */
          readonly expiresAt: number;
      }
    /** The person said yes; the account API is trading the grant for the server's sign-in. */
    | { readonly kind: "redeeming"; readonly accountLabel: string; readonly serverName: string }
    /** Signed in: the server is a connection of this app. */
    | { readonly kind: "signedIn"; readonly connectionId: string }
    | { readonly kind: "expired" }
    /** Stopped here, or on the phone. */
    | { readonly kind: "cancelled" }
    | { readonly kind: "failed"; readonly message: string };

export interface HappyCloudDeviceSignInHostUpdate {
    readonly attemptId: string;
    /** Grows with every change, so a wait asks only for what it has not seen. */
    readonly version: number;
    readonly state: HappyCloudDeviceSignInHostState;
}

/** The desktop shell's side: one request per window at a time. */
export interface HappyCloudDeviceSignInHost {
    /** Makes a new request and its code; any request this window had is cancelled. */
    begin(): Promise<HappyCloudDeviceSignInHostUpdate>;
    /** Answers once the request is past `version`, or at once when it already is. */
    wait(attemptId: string, version: number): Promise<HappyCloudDeviceSignInHostUpdate>;
    /** The person's yes to the account and server on screen. */
    confirm(attemptId: string): Promise<void>;
    /** Stops the request; the relay tells the phone. */
    cancel(attemptId: string): Promise<void>;
}

/** What the sign-in screen draws. */
export type HappyCloudDeviceSignInState =
    | { readonly kind: "idle" }
    /** Asking the relay for a code. */
    | { readonly kind: "starting" }
    | Exclude<HappyCloudDeviceSignInHostState, { readonly kind: "cancelled" }>;

export interface HappyCloudDeviceSignInStore {
    get(): HappyCloudDeviceSignInState;
    subscribe(listener: () => void): () => void;
    /** A new code: the one on show, if any, is cancelled first. */
    codeShow(): void;
    /** Sign in as the account on screen. */
    signInConfirm(): void;
    /** Cancel, Back, or leaving the screen: the request is cancelled and the store is idle. */
    signInCancel(): void;
}

const UNREACHABLE = "Happy Cloud isn't reachable right now. Try again.";

/**
 * Follows one request at a time through the shell. A request the phone
 * cancelled starts over with a fresh code; one that expired waits for the
 * person to ask for another. Nothing here holds a key, a grant or a token.
 */
export function happyCloudDeviceSignInStoreCreate(input: {
    readonly host: HappyCloudDeviceSignInHost;
    /** The sign-in finished: the server is a connection of this app. */
    readonly onSignedIn?: (connectionId: string) => void;
}): HappyCloudDeviceSignInStore {
    const { host } = input;
    const listeners = new Set<() => void>();
    let state: HappyCloudDeviceSignInState = { kind: "idle" };
    // The request followed now; an answer for any other is let go.
    let current: { readonly attemptId: string } | undefined;
    let run: object | undefined;

    const set = (next: HappyCloudDeviceSignInState): void => {
        state = next;
        for (const listener of listeners) listener();
    };

    const follow = (token: object, update: HappyCloudDeviceSignInHostUpdate): void => {
        if (run !== token) return;
        const next = update.state;
        if (next.kind === "cancelled") {
            // Stopped on the phone: a fresh code, as a new request.
            current = undefined;
            return codeShow();
        }
        set(next);
        if (next.kind === "signedIn") {
            current = undefined;
            run = undefined;
            input.onSignedIn?.(next.connectionId);
            return;
        }
        if (next.kind === "expired" || next.kind === "failed") {
            current = undefined;
            run = undefined;
            return;
        }
        void host.wait(update.attemptId, update.version).then(
            (later) => follow(token, later),
            () => run === token && set({ kind: "failed", message: UNREACHABLE }),
        );
    };

    const stop = (): void => {
        const was = current;
        current = undefined;
        run = undefined;
        if (was) void host.cancel(was.attemptId).catch(() => undefined);
    };

    const codeShow = (): void => {
        stop();
        const token = {};
        run = token;
        set({ kind: "starting" });
        void host.begin().then(
            (update) => {
                if (run !== token) {
                    void host.cancel(update.attemptId).catch(() => undefined);
                    return;
                }
                current = { attemptId: update.attemptId };
                // Begin's own failure is shown, not started over.
                if (update.state.kind === "cancelled")
                    return set({ kind: "failed", message: UNREACHABLE });
                follow(token, update);
            },
            () => run === token && set({ kind: "failed", message: UNREACHABLE }),
        );
    };

    return {
        get: () => state,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        codeShow,
        signInConfirm() {
            if (state.kind !== "answered" || !current) return;
            // The shell moves it to redeeming; the wait under way hears it.
            void host.confirm(current.attemptId).catch(() => undefined);
        },
        signInCancel() {
            stop();
            if (state.kind !== "idle") set({ kind: "idle" });
        },
    };
}
