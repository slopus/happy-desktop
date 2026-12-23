import { happyReferencePlaceholder, type ConversationMessageProjection } from "happy-desktop-state";
import type { MessageReferences } from "./messageReferences";
import { formatTime, t } from "happy-desktop-i18n";

/** What a deleted message shows in its place. */
export function conversationDeletedMessage(): string {
    return t().conversation.messagePresentation.deleted;
}

/**
 * The text a message shows. The message keeps its whitespace as sent; leading
 * and trailing blank lines and spaces are only dropped when it is drawn, so the
 * bubble and its measured height hold just the visible text.
 */
export function conversationMessageText(message: ConversationMessageProjection): string {
    return message.text.trim();
}

/** A message's time, after its mark when its author's agent wrote it as them. */
export function conversationMessageTime(
    message: ConversationMessageProjection,
): string | undefined {
    const date = new Date(message.createdAt);
    if (!Number.isFinite(date.getTime())) return undefined;
    const time = formatTime(date, { hour: "numeric", minute: "2-digit" });
    const words = t().conversation.messagePresentation;
    const said = message.edited && !message.deleted ? words.edited({ time }) : time;
    return message.viaAgent ? `${words.withAi} · ${said}` : said;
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
        ...(message.channelMention === undefined ? {} : { channelMention: message.channelMention }),
        view(reference) {
            const view = references.view(reference);
            return reference.kind === "user" && !ids.includes(reference.id)
                ? { type: "text", label: view.label || happyReferencePlaceholder(reference) }
                : view;
        },
    };
}
