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

/**
 * The colorful H's four faces for a request's code digest: SHA-256 of
 * `happy-prism:v1\n` and the raw public key. Each face carries 15 of the
 * digest's high 60 bits, a nibble of their CRC-16 and its 2-bit index, as the
 * phones' scanner reads them.
 */
export function happyCloudDeviceSignInMagicPages(digest: Uint8Array): readonly number[] {
    let crc = 0xffff;
    const pages: number[] = [];
    for (let i = 0; i < 60; i++) {
        const bit = (digest[i >> 3]! >> (7 - (i % 8))) & 1;
        const mix = (crc >> 15) ^ bit;
        crc = ((crc << 1) & 0xffff) ^ (mix ? 0x1021 : 0);
        const page = Math.floor(i / 15);
        pages[page] = ((pages[page] ?? 0) << 1) | bit;
    }
    return pages.map(
        (payload, index) => payload | (((crc >> (12 - index * 4)) & 15) << 15) | (index << 19),
    );
}

export type HappyCloudDeviceSignInHostState =
    /**
     * The code is on screen until `expiresAt` (epoch ms); no phone has scanned
     * it. A new one replaces it a minute before then while nobody has.
     */
    | {
          readonly kind: "waiting";
          readonly link: string;
          readonly emoji: readonly string[];
          readonly expiresAt: number;
          /**
           * A magic request's colorful H: its four faces, and whether a phone
           * has seen the first one, after which its code stays put.
           */
          readonly magic?: { readonly pages: readonly number[]; readonly woken: boolean };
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
    /**
     * Makes a new request and its code; any request this window had is
     * cancelled. `magic`: the code is also the colorful H. A shell from before
     * the H ignores it and answers no `magic`.
     */
    begin(magic: boolean): Promise<HappyCloudDeviceSignInHostUpdate>;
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
    /**
     * The colorful H: no `display` while asking the relay, `unavailable` when
     * the shell could not make one. `wake` once a phone has seen its first face.
     */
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
    /** `cancelled` here is only ever the phone's: one stopped here leaves the store idle. */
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
    /** The sign-in finished: the server is a connection of this app. */
    readonly onSignedIn?: (connectionId: string) => void;
}): HappyCloudDeviceSignInStore {
    const { host } = input;
    const listeners = new Set<() => void>();
    let state: HappyCloudDeviceSignInState = { kind: "idle" };
    // The request followed now; an answer for any other is let go.
    let current: { readonly attemptId: string } | undefined;
    let run: object | undefined;
    /** The H on show: its faces and when it appeared and woke, on the display clock. */
    /** The run that asked for the colorful H. */
    let magic: object | undefined;
    let display:
        | {
              readonly link: string;
              readonly pages: readonly number[];
              readonly ready: number;
              readonly wake?: number;
          }
        | undefined;

    const set = (next: HappyCloudDeviceSignInState): void => {
        state = next;
        for (const listener of listeners) listener();
    };

    const follow = (token: object, update: HappyCloudDeviceSignInHostUpdate): void => {
        if (run !== token) return;
        const next = update.state;
        // A request stopped here is no longer followed, so a cancellation heard is the phone's.
        if (next.kind === "waiting" && magic === token) {
            if (!next.magic) set({ kind: "prism", emoji: next.emoji, unavailable: true });
            else {
                // A new code is a new H; the same one keeps its clock and wakes once.
                if (display?.link !== next.link)
                    display = {
                        link: next.link,
                        pages: next.magic.pages,
                        ready: performance.now(),
                    };
                if (next.magic.woken && display.wake === undefined)
                    display = { ...display, wake: performance.now() };
                const { pages, ready, wake } = display;
                set({
                    kind: "prism",
                    emoji: next.emoji,
                    display: { pages, ready, ...(wake === undefined ? {} : { wake }) },
                });
            }
        } else set(next);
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
        display = undefined;
        magic = undefined;
        const was = current;
        current = undefined;
        run = undefined;
        if (was) void host.cancel(was.attemptId).catch(() => undefined);
    };

    const codeShow = (mode: "qr" | "prism" = "qr"): void => {
        stop();
        const token = {};
        run = token;
        if (mode === "prism") {
            magic = token;
            set({ kind: "prism" });
        } else set({ kind: "starting" });
        void host.begin(mode === "prism").then(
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
