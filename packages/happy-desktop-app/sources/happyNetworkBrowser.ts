import type { HappyNetworkProbe } from "happy-desktop-state";

/**
 * The network's edge as a browser page sees it: `navigator.onLine`, its
 * `online` and `offline` events, and whether an HTTPS request gets through at
 * all. A page can neither read a cross-origin answer nor see a captive portal's
 * redirect, so a request that is answered in any way counts as through, and one
 * the browser could not deliver counts as not. That is the whole heuristic, and
 * it stays here; the state package only ever sees the yes or no.
 */

/** Sites that answer from anywhere on the internet; any one answering is enough. */
const INTERNET_REFERENCES = [
    "https://www.gstatic.com/generate_204",
    "https://captive.apple.com/hotspot-detect.html",
    "https://www.cloudflare.com/cdn-cgi/trace",
] as const;

/**
 * A plain-HTTP page made for this: a Wi‑Fi that wants a sign-in can only
 * answer an unencrypted request with its own sign-in page.
 */
const PORTAL_SIGN_IN_PAGE = "http://neverssl.com/";

/** How long one request may take before it counts as not through. */
const REACH_TIMEOUT_MS = 6_000;

async function reach(url: string): Promise<boolean> {
    try {
        await fetch(url, {
            cache: "no-store",
            credentials: "omit",
            mode: "no-cors",
            redirect: "follow",
            referrerPolicy: "no-referrer",
            signal: AbortSignal.timeout(REACH_TIMEOUT_MS),
        });
        return true;
    } catch {
        return false;
    }
}

export function happyNetworkProbeBrowser(): HappyNetworkProbe {
    return {
        online: () => navigator.onLine,
        onlineSubscribe(listener) {
            window.addEventListener("online", listener);
            window.addEventListener("offline", listener);
            return () => {
                window.removeEventListener("online", listener);
                window.removeEventListener("offline", listener);
            };
        },
        internetReach: () =>
            new Promise((resolve) => {
                let left = INTERNET_REFERENCES.length;
                for (const url of INTERNET_REFERENCES)
                    void reach(url).then((through) => {
                        left -= 1;
                        if (through || left === 0) resolve(through);
                    });
            }),
        originReach: (origin) => reach(origin),
    };
}

/**
 * Opens a plain web page where a Wi‑Fi that wants a sign-in shows its own
 * sign-in page. Electron routes it to the reader's chosen browser; a browser
 * tab opens it beside the app.
 */
export function happyNetworkPortalSignInOpen(): void {
    window.open(PORTAL_SIGN_IN_PAGE, "_blank", "noopener,noreferrer");
}
