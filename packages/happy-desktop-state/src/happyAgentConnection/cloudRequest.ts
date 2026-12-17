import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { UserError } from "../types.js";
import { HappyAgentApiError } from "@slopus/happy-agent-client";

export const CLOUD_RESPONSE_MS = 15_000;
export const CLOUD_RETRY_MS = 500;

export function cloudRetryable(error: unknown): boolean {
    if (error instanceof UserError && !(error instanceof HappyCloudRequestRefusal))
        return error.code === "offline";
    return (
        !(error instanceof HappyAgentApiError || error instanceof HappyCloudRequestRefusal) ||
        error.status === 408 ||
        error.status === 429 ||
        error.status >= 500
    );
}

/** Bound the wait even if the transport does not settle on abort. */
export async function cloudRequest<T>(
    parent: AbortSignal,
    request: (signal: AbortSignal) => Promise<T>,
    timeoutMs = CLOUD_RESPONSE_MS,
): Promise<T> {
    parent.throwIfAborted();
    const controller = new AbortController();
    const signal = AbortSignal.any([parent, controller.signal]);
    const timer = setTimeout(
        () => controller.abort(new DOMException("Cloud did not answer in time.", "TimeoutError")),
        timeoutMs,
    );
    let abort!: () => void;
    const aborted = new Promise<never>((_, reject) => {
        abort = () => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
    });
    try {
        return await Promise.race([request(signal), aborted]);
    } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
    }
}

/** The SDK's body idle timer starts after the response opens. Bound headers and hello, too. */
export async function* cloudUpdates<T>(
    signal: AbortSignal,
    open: (signal: AbortSignal) => AsyncGenerator<T>,
): AsyncGenerator<T> {
    const scope = new AbortController();
    let feed: AsyncGenerator<T> | undefined;
    try {
        let step = await cloudRequest(AbortSignal.any([signal, scope.signal]), async (bound) => {
            feed = open(bound);
            return feed.next();
        });
        while (!step.done && !signal.aborted) {
            yield step.value;
            step = await feed!.next();
        }
    } finally {
        scope.abort();
        void feed?.return(undefined).catch(() => undefined);
    }
}
