/** Retries an authoritative surface read without touching the shared transport. */
export async function happyAgentSyncRead<T>(
    signal: AbortSignal,
    read: () => Promise<T>,
    failed: (error: unknown) => void,
    /**
     * For a read that is heavy on the server: the longest wait between tries, each then spread
     * out so windows that failed together do not all ask again together. `waiting` is given what
     * ends the current wait early, for when the connection comes back meanwhile.
     */
    heavy?: {
        readonly longestDelayMs: number;
        readonly waiting: (retryNow: () => void) => void;
    },
): Promise<T> {
    let delay = 1_000;
    while (!signal.aborted) {
        try {
            return await read();
        } catch (error) {
            if (signal.aborted) break;
            failed(error);
            await new Promise<void>((resolve) => {
                const finish = (): void => {
                    clearTimeout(timer);
                    signal.removeEventListener("abort", finish);
                    resolve();
                };
                const timer = setTimeout(
                    finish,
                    heavy === undefined ? delay : delay * (0.75 + Math.random() / 2),
                );
                signal.addEventListener("abort", finish, { once: true });
                heavy?.waiting(finish);
                if (signal.aborted) finish();
            });
            delay = Math.min(delay * 2, heavy?.longestDelayMs ?? 10_000);
        }
    }
    throw signal.reason;
}
