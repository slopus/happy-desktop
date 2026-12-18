/** Cloud sends comment heartbeats every 15s. Allow two missed beats and 10s of jitter. */
const STREAM_SILENCE_MS = 40_000;
const WAKE_AFTER_MS = 20_000;
/**
 * How far past its deadline the silence timer may fire before the silence is blamed on this
 * window rather than the stream. A window out of sight, or a Mac napping it, runs timers late,
 * and on waking an overdue timer can run before the bytes that arrived meanwhile are read.
 */
const SILENCE_LATE_MS = 5_000;
/** How long a stream that may only have looked quiet gets to show it is alive. */
const SILENCE_GRACE_MS = 15_000;

/** Observe bytes, including SSE comments that never become SDK updates. */
export function desktopCloudStreamWatch(response: Response): Response {
    if (
        !response.body ||
        !response.ok ||
        !response.headers.get("content-type")?.startsWith("text/event-stream")
    )
        return response;
    const reader = response.body.getReader();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    const body = new ReadableStream<Uint8Array>({
        async pull(controller) {
            // Only measure time spent waiting for bytes, never application backpressure.
            const arm = (waitMs: number, graced: boolean): void => {
                const deadline = Date.now() + waitMs;
                timer = setTimeout(() => {
                    if (!graced && Date.now() - deadline > SILENCE_LATE_MS) {
                        arm(SILENCE_GRACE_MS, true);
                        return;
                    }
                    closed = true;
                    controller.error(
                        new DOMException("The Cloud event stream went quiet.", "TimeoutError"),
                    );
                    void reader.cancel().catch(() => undefined);
                }, waitMs);
            };
            arm(STREAM_SILENCE_MS, false);
            try {
                const part = await reader.read();
                if (closed) return;
                if (part.done) controller.close();
                else controller.enqueue(part.value);
            } finally {
                clearTimeout(timer);
            }
        },
        cancel(reason) {
            closed = true;
            clearTimeout(timer);
            return reader.cancel(reason);
        },
    });
    return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
    });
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
 */
export function desktopCloudNetworkWatch(
    host: Window,
    connected: () => boolean,
    reconnect: () => void,
): () => void {
    let lastTick = Date.now();
    let lastRetry = -Infinity;
    const retry = () => {
        const now = Date.now();
        if (now >= lastRetry && now - lastRetry < 1_000) return;
        lastRetry = now;
        lastTick = now;
        reconnect();
    };
    const returned = () => {
        if (!connected()) retry();
    };
    const visibility = () => {
        if (!host.document.hidden) returned();
    };
    const timer = setInterval(() => {
        const now = Date.now();
        if (now - lastTick >= WAKE_AFTER_MS) returned();
        lastTick = now;
    }, 5_000);
    host.addEventListener("focus", returned);
    // A new network can leave a stream that looks open on the old one.
    host.addEventListener("online", retry);
    host.addEventListener("pageshow", returned);
    host.document.addEventListener("visibilitychange", visibility);
    return () => {
        clearInterval(timer);
        host.removeEventListener("focus", returned);
        host.removeEventListener("online", retry);
        host.removeEventListener("pageshow", returned);
        host.document.removeEventListener("visibilitychange", visibility);
    };
}
