import type { ConversationServiceNoticeEntry } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";

/** One heading shared by the error renderer and its unmounted row-height model. */
export function conversationErrorTitle(entry: ConversationServiceNoticeEntry): string {
    const words = t().conversation.errorTitle;
    if (entry.error?.code === "authentication_failed") return words.authenticationFailed;
    if (entry.retry === undefined) return entry.title ?? words.error;
    return entry.retry.attempt === undefined || entry.retry.attempt === 1
        ? words.connection
        : words.connectionAttempt({ attempt: entry.retry.attempt });
}
