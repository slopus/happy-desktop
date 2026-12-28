/** Cloud sends comment heartbeats every 15s. Allow two missed beats and 10s of jitter. */
const STREAM_SILENCE_MS = 40_000;
/**
 * How far past its deadline the silence timer may fire before the silence is blamed on this
 * process rather than the stream. A window out of sight, or a Mac napping it, runs timers late,
 * and on waking an overdue timer can run before the bytes that arrived meanwhile are read.
 */
const SILENCE_LATE_MS = 5_000;
/** How long a stream that may only have looked quiet gets to show it is alive. */
const SILENCE_GRACE_MS = 15_000;

/** Told how a watched body goes, by whoever has to give up its connection or its request. */
export interface CloudStreamListener {
    /** More is being waited for, or it arrived and its reader has not asked for more yet. */
    reading(waiting: boolean): void;
    /** The body is over: read to its end, given up by its reader, or, with `error`, broken off. */
    ended(error?: unknown): void;
}

/**
 * Observe bytes, including SSE comments that never become SDK updates. Anything but an event
 * stream is watched only where the caller says how long it may be silent.
 */
export function cloudStreamWatch(
    response: Response,
    bodyMs?: number,
    listener?: CloudStreamListener,
): Response {
    const stream = response.headers.get("content-type")?.startsWith("text/event-stream") === true;
    const silenceMs = stream ? STREAM_SILENCE_MS : bodyMs;
    // A refused redirect has status 0, which no response may be made with.
    if (!response.body || response.status < 200 || silenceMs === undefined) {
        listener?.ended();
        return response;
    }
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
                    const error = new DOMException("Happy Cloud went quiet.", "TimeoutError");
                    controller.error(error);
                    void reader.cancel().catch(() => undefined);
                    listener?.ended(error);
                }, waitMs);
            };
            arm(silenceMs, false);
            listener?.reading(true);
            try {
                const part = await reader.read();
                if (closed) return;
                if (part.done) {
                    controller.close();
                    listener?.ended();
                } else {
                    listener?.reading(false);
                    controller.enqueue(part.value);
                }
            } catch (error) {
                if (closed) return;
                closed = true;
                listener?.ended(error);
                throw error;
            } finally {
                clearTimeout(timer);
            }
        },
        cancel(reason) {
            closed = true;
            clearTimeout(timer);
            const cancelled = reader.cancel(reason);
            listener?.ended();
            return cancelled;
        },
    });
    return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
    });
}
