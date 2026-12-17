/** Cloud sends comment heartbeats every 15s. Allow two missed beats and 10s of jitter. */
const STREAM_SILENCE_MS = 40_000;
const WAKE_AFTER_MS = 20_000;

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
            timer = setTimeout(() => {
                closed = true;
                controller.error(
                    new DOMException("The Cloud event stream went quiet.", "TimeoutError"),
                );
                void reader.cancel().catch(() => undefined);
            }, STREAM_SILENCE_MS);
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

/** A wake need not have a corresponding visibility or online event in Electron. */
export function desktopCloudNetworkWatch(
    host: Window,
    connected: () => boolean,
    reconnect: () => void,
): () => void {
    let lastTick = Date.now();
    let lastRetry = -Infinity;
    let hiddenAt: number | undefined;
    const retry = () => {
        const now = Date.now();
        if (now >= lastRetry && now - lastRetry < 1_000) return;
        lastRetry = now;
        lastTick = now;
        reconnect();
    };
    const focus = () => {
        const now = Date.now();
        if (
            !connected() ||
            now - lastTick >= WAKE_AFTER_MS ||
            (hiddenAt !== undefined && now - hiddenAt >= WAKE_AFTER_MS)
        )
            retry();
        hiddenAt = undefined;
    };
    const visibility = () => {
        if (host.document.hidden) hiddenAt = Date.now();
        else focus();
    };
    const timer = setInterval(() => {
        const now = Date.now();
        if (now - lastTick >= WAKE_AFTER_MS) retry();
        lastTick = now;
    }, 5_000);
    host.addEventListener("focus", focus);
    host.addEventListener("online", retry);
    host.addEventListener("pageshow", focus);
    host.document.addEventListener("visibilitychange", visibility);
    return () => {
        clearInterval(timer);
        host.removeEventListener("focus", focus);
        host.removeEventListener("online", retry);
        host.removeEventListener("pageshow", focus);
        host.document.removeEventListener("visibilitychange", visibility);
    };
}
