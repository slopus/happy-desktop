/**
 * How far past its deadline the idle timer may fire before the silence is blamed on this process
 * rather than the stream. A window out of sight, or a Mac napping it, runs timers late, and on
 * waking an overdue timer can run before the heartbeats that arrived meanwhile are read.
 */
const IDLE_LATE_MS = 5_000;
/** How long a stream that may only have looked quiet gets to show it is alive. */
const IDLE_GRACE_MS = 15_000;

/**
 * Ends a byte stream that goes quiet.
 *
 * The daemon writes a heartbeat at least every 15 seconds on every stream, so a stream that
 * delivers nothing for much longer is dead even when no layer below has noticed, such as behind a
 * load balancer that keeps the client's side open. The returned stream fails with `onIdle`'s error
 * and cancels the original, which releases its connection.
 *
 * Silence counts only while this process was awake to hear it: a timer that fires well after its
 * deadline gives the stream one more short wait before failing it.
 */
export function watchStreamIdle(
    body: ReadableStream<Uint8Array<ArrayBuffer>>,
    idleMs: number,
    idleError: () => Error,
): ReadableStream<Uint8Array<ArrayBuffer>> {
    const reader = body.getReader();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let output: ReadableStreamDefaultController<Uint8Array<ArrayBuffer>> | undefined;
    const arm = (waitMs: number, graced: boolean): void => {
        clearTimeout(timer);
        const deadline = Date.now() + waitMs;
        timer = setTimeout(() => {
            if (!graced && Date.now() - deadline > IDLE_LATE_MS) {
                arm(IDLE_GRACE_MS, true);
                return;
            }
            output?.error(idleError());
            void reader.cancel().catch(() => undefined);
        }, waitMs);
    };
    return new ReadableStream<Uint8Array<ArrayBuffer>>({
        start(controller) {
            output = controller;
            arm(idleMs, false);
        },
        async pull(controller) {
            let chunk: ReadableStreamReadResult<Uint8Array<ArrayBuffer>>;
            try {
                chunk = await reader.read();
            } catch (error: unknown) {
                clearTimeout(timer);
                controller.error(error);
                return;
            }
            if (chunk.done) {
                clearTimeout(timer);
                controller.close();
                return;
            }
            arm(idleMs, false);
            controller.enqueue(chunk.value);
        },
        async cancel(reason: unknown) {
            clearTimeout(timer);
            await reader.cancel(reason);
        },
    });
}
