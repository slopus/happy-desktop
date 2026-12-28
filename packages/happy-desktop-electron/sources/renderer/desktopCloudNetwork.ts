import { cloudStreamWatch } from "../shared/cloudStreamWatch";

const WAKE_AFTER_MS = 20_000;
/** The reads a window or an open chat waits for. No computer has a part in answering them. */
const START_READ =
    /\/v0\/(?:agents\/[^/]+\/(?:activity|question)|cloud\/providers|config|connections|health|messaging\/channels(?:\/[^/]+\/messages)?|onboarding|profile|users)$/u;
const START_READ_MS = 15_000;
/** Any other read, a little past the minute the server itself gives a computer to answer. */
const READ_MS = 75_000;

/**
 * Bounds every read of a Happy Cloud server. A request lost on a bad network is never answered,
 * and nothing below the window gives up on it, so whatever waited for it would wait for good.
 * The time runs from the last sign of life, so a slow download that keeps arriving is left alone.
 * Writes are not touched: only their sender knows whether one may be sent again.
 */
export function desktopCloudFetchCreate(send: typeof globalThis.fetch): typeof globalThis.fetch {
    return async (input, init) => {
        const request = input instanceof Request ? input : undefined;
        if ((init?.method ?? request?.method ?? "GET").toUpperCase() !== "GET")
            return cloudStreamWatch(await send(input, init));
        const { pathname } = new URL(request?.url ?? input.toString(), "https://page.invalid");
        const waitMs = START_READ.test(pathname) ? START_READ_MS : READ_MS;
        const unanswered = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        // Raced as well as aborted: a request waiting on a sign-in refresh does not hear the abort.
        const late = new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
                const error = new DOMException(
                    "Happy Cloud did not answer in time.",
                    "TimeoutError",
                );
                reject(error);
                unanswered.abort(error);
            }, waitMs);
        });
        const asked = init?.signal ?? request?.signal;
        const signal = asked ? AbortSignal.any([asked, unanswered.signal]) : unanswered.signal;
        try {
            const response = await Promise.race([send(input, { ...init, signal }), late]);
            return cloudStreamWatch(response, waitMs);
        } finally {
            clearTimeout(timer);
        }
    };
}

/**
 * Skips the reconnect backoff when the person comes back to a window whose stream is down: a
 * focus, a page shown again, the network returning, or a wake, which need not come with a
 * visibility or online event in Electron.
 *
 * A stream that is still up is left alone. Coming back to the window, or a gap between ticks,
 * says only that this window was out of sight: Chromium runs a hidden window's timers late, so
 * the gap is no evidence of a sleep. A stream a real sleep killed fails its own silence watch
 * moments after waking, and that brings the retry here.
 *
 * Coming back only resumes: an attempt already under way goes on. Restarting it would throw away
 * what it has read, and on a slow network a person clicking in and out of the window would keep
 * it from ever finishing. A new network, or a wake, does restart it, as what it was sent on is
 * likely gone.
 */
export function desktopCloudNetworkWatch(
    host: Window,
    connected: () => boolean,
    reconnect: (attempt: "resume" | "restart") => void,
): () => void {
    let lastTick = Date.now();
    let lastRetry = -Infinity;
    let lastRestart = -Infinity;
    const retry = (attempt: "resume" | "restart") => {
        const now = Date.now();
        // A resume a moment ago does not stand in for a restart.
        const last = attempt === "restart" ? lastRestart : lastRetry;
        if (now >= last && now - last < 1_000) return;
        lastRetry = now;
        if (attempt === "restart") lastRestart = now;
        lastTick = now;
        reconnect(attempt);
    };
    const returned = () => {
        if (!connected()) retry("resume");
    };
    const online = () => retry("restart");
    const visibility = () => {
        if (!host.document.hidden) returned();
    };
    const timer = setInterval(() => {
        const now = Date.now();
        if (now - lastTick >= WAKE_AFTER_MS && !connected()) retry("restart");
        lastTick = now;
    }, 5_000);
    host.addEventListener("focus", returned);
    // A new network can leave a stream that looks open on the old one.
    host.addEventListener("online", online);
    host.addEventListener("pageshow", returned);
    host.document.addEventListener("visibilitychange", visibility);
    return () => {
        clearInterval(timer);
        host.removeEventListener("focus", returned);
        host.removeEventListener("online", online);
        host.removeEventListener("pageshow", returned);
        host.document.removeEventListener("visibilitychange", visibility);
    };
}
