import type { FeedbackPost } from "happy-desktop-state";
import { HAPPY_CLOUD_API_URL } from "../shared/happyCloud";

const ANSWER_MS = 20_000;

/**
 * Sends one report straight to the Happy team, through the cluster's account
 * API. It takes no sign-in, so none is sent, nor any cookie: someone with only
 * the Happy Agent on their own computer reports the same way.
 */
export const desktopFeedbackPost: FeedbackPost = async (report) => {
    const response = await fetch(new URL("v0/feedback", HAPPY_CLOUD_API_URL), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(report),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(ANSWER_MS),
    });
    // Delta seconds, as the intake says it; anything else is no answer.
    const retryAfter = Number.parseInt(response.headers.get("retry-after") ?? "", 10);
    return {
        status: response.status,
        ...(Number.isFinite(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
    };
};
