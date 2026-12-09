import { happyReferencePlaceholder, type ConversationMessageProjection } from "happy-desktop-state";
import type { MessageReferences } from "./messageReferences";

export const CONVERSATION_DELETED_MESSAGE = "This message was deleted";

/**
 * The text a message shows. The message keeps its whitespace as sent; leading
 * and trailing blank lines and spaces are only dropped when it is drawn, so the
 * bubble and its measured height hold just the visible text.
 */
export function conversationMessageText(message: ConversationMessageProjection): string {
    return message.text.trim();
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

export function conversationMessageTime(
    message: ConversationMessageProjection,
): string | undefined {
    const date = new Date(message.createdAt);
    if (!Number.isFinite(date.getTime())) return undefined;
    const time = timeFormat.format(date);
    return message.edited && !message.deleted ? `(edited) ${time}` : time;
}

/** A rich-text link is not necessarily a mention. Both layout and paint resolve the same tags. */
export function conversationMessageReferences(
    message: ConversationMessageProjection,
    references: MessageReferences | undefined,
): MessageReferences | undefined {
    const ids = message.mentionUserIds;
    if (!references || ids === undefined) return references;
    return {
        ...references,
        view(reference) {
            const view = references.view(reference);
            return reference.kind === "user" && !ids.includes(reference.id)
                ? { type: "text", label: view.label || happyReferencePlaceholder(reference) }
                : view;
        },
    };
}
