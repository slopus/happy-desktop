import { HAPPY_CLOUD_NETWORK_FAILED } from "../network/happyNetworkStore.js";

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
    /** The phone approved, and its grant checked out: signing in starts at once. */
    | {
          readonly kind: "answered";
          readonly accountLabel: string;
          readonly serverName: string;
          /** When the grant stops being taken (epoch ms). */
          readonly expiresAt: number;
      }
    /** The account API is trading the grant for the server's sign-in. */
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
    /** Trades the phone's approved grant for the server's sign-in. */
    confirm(attemptId: string): Promise<void>;
    /** Stops the request; the relay tells the phone. */
    cancel(attemptId: string): Promise<void>;
}

/** What the sign-in screen draws. */
export type HappyCloudDeviceSignInState =
    | { readonly kind: "idle" }
    /** Asking the relay for a code. */
    | { readonly kind: "starting" }
    /** `cancelled` here is only ever the phone's: one stopped here leaves the store idle. */
    | {
          readonly kind: "prism";
          readonly emoji?: readonly string[];
          readonly display?: {
              readonly pages: readonly number[];
              readonly ready: number;
              readonly wake?: number;
          };
          readonly unavailable?: true;
      }
    | HappyCloudDeviceSignInHostState;

export interface HappyCloudDeviceSignInStore {
    get(): HappyCloudDeviceSignInState;
    subscribe(listener: () => void): () => void;
    /** A new code: the one on show, if any, is cancelled first. */
    codeShow(mode?: "qr" | "prism"): void;
    /** Cancel, Back, or leaving the screen: the request is cancelled and the store is idle. */
    signInCancel(): void;
}

const UNREACHABLE = HAPPY_CLOUD_NETWORK_FAILED;

/**
 * Follows one request at a time through the shell. A request the phone
 * cancelled, or that expired or failed, waits for the person to ask for a
 * new code. Nothing here holds a key, a grant or a token.
 */
export function happyCloudDeviceSignInStoreCreate(input: {
    readonly host: HappyCloudDeviceSignInHost;
    readonly prismListen?: (link: string, signal: AbortSignal) => Promise<void>;
    readonly prismEnable?: (link: string, signal: AbortSignal) => Promise<readonly number[]>;
    /** The sign-in finished: the server is a connection of this app. */
    readonly onSignedIn?: (connectionId: string) => void;
}): HappyCloudDeviceSignInStore {
    const { host } = input;
    const listeners = new Set<() => void>();
    let state: HappyCloudDeviceSignInState = { kind: "idle" };
    // The request followed now; an answer for any other is let go.
    let current: { readonly attemptId: string } | undefined;
    let run: object | undefined;
    let registration: AbortController | undefined;

    const set = (next: HappyCloudDeviceSignInState): void => {
        state = next;
        for (const listener of listeners) listener();
    };

    const follow = (token: object, update: HappyCloudDeviceSignInHostUpdate): void => {
        if (run !== token) return;
        const next = update.state;
        // A request stopped here is no longer followed, so a cancellation heard is the phone's.
        if (next.kind === "waiting" && registration && input.prismEnable) {
            const controller = registration;
            const pending = { kind: "prism" as const, emoji: next.emoji };
            set(pending);
            void input.prismEnable(next.link, controller.signal).then(
                (pages) => {
                    if (state !== pending || run !== token) return;
                    const display = { pages, ready: performance.now() };
                    const ready = { ...pending, display };
                    set(ready);
                    const wake = () => {
                        if (state === ready && run === token && !controller.signal.aborted)
                            set({ ...pending, display: { ...display, wake: performance.now() } });
                    };
                    if (input.prismListen)
                        void input.prismListen(next.link, controller.signal).then(wake, wake);
                    else wake();
                },
                () => {
                    if (state === pending && run === token) set({ ...pending, unavailable: true });
                },
            );
        } else {
            registration?.abort();
            registration = undefined;
            set(next);
        }
        if (next.kind === "signedIn") {
            current = undefined;
            run = undefined;
            input.onSignedIn?.(next.connectionId);
            return;
        }
        // The phone's approval is the person's yes: nothing is asked again here.
        // The shell moves it to redeeming; the wait under way hears it.
        if (next.kind === "answered" && current)
            void host.confirm(current.attemptId).catch(() => undefined);
        if (next.kind === "expired" || next.kind === "failed" || next.kind === "cancelled") {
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
        registration?.abort();
        registration = undefined;
        const was = current;
        current = undefined;
        run = undefined;
        if (was) void host.cancel(was.attemptId).catch(() => undefined);
    };

    const codeShow = (mode: "qr" | "prism" = "qr"): void => {
        stop();
        const token = {};
        run = token;
        if (mode === "prism" && input.prismEnable) {
            registration = new AbortController();
            set({ kind: "prism" });
        } else set({ kind: "starting" });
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
        signInCancel() {
            stop();
            if (state.kind !== "idle") set({ kind: "idle" });
        },
    };
}
