import type { ConversationErrorAssistance } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";

/** Shared by the card and its exact virtual-row text geometry. */
export function conversationErrorAssistanceText(assistance: ConversationErrorAssistance): {
    readonly label: string;
    readonly detail?: string;
    readonly disabled: boolean;
} {
    const words = t().conversation.errorAssistance;
    const name = assistance.chiefName ?? words.chiefOfStaff;
    switch (assistance.status) {
        case "ready":
            return { label: words.ask({ name }), disabled: false };
        case "pending":
            return { label: words.preparing({ name }), disabled: true };
        case "prepared":
            return { label: words.prepared({ name }), disabled: true };
        case "failed":
            return {
                label: words.ask({ name }),
                detail: words.failed({ reason: assistance.reason }),
                disabled: false,
            };
        case "unavailable":
            return {
                label: words.ask({ name }),
                detail: assistance.reason,
                disabled: true,
            };
    }
}
