import { requestRetriable } from "../utils/requestRetriable.js";
import { HappyAgentApiError } from "happy-desktop-client";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";

const FIRST_MS = 1_000;
const MAX_MS = 30_000;

/** Whether asking again could end differently: not when the server refused the request itself. */
export function happyAgentReadRetryable(error: unknown): boolean {
    return requestRetriable(
        error instanceof HappyCloudRequestRefusal || error instanceof HappyAgentApiError
            ? error.status
            : undefined,
    );
}

/**
 * Asks again for a read that failed while its surface is watched, waiting
 * longer after each failure in a row, so a page never waits for an event or a
 * visit to recover.
 */
export interface HappyAgentReadRetry {
    /** The read failed: `read` runs again after a wait, unless the server refused it for good. */
    failed(error: unknown): void;
    /** The read succeeded, or nothing watches any more: no wait is left and the next starts short. */
    reset(): void;
}

export function happyAgentReadRetryCreate(read: () => void): HappyAgentReadRetry {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    const cancel = (): void => {
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
    };
    return {
        failed(error) {
            cancel();
            if (!happyAgentReadRetryable(error)) return;
            const delay = Math.min(MAX_MS, FIRST_MS * 2 ** failures);
            failures += 1;
            timer = setTimeout(() => {
                timer = undefined;
                read();
            }, delay);
        },
        reset() {
            cancel();
            failures = 0;
        },
    };
}
