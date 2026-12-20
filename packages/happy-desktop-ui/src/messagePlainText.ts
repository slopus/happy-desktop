import { type ConversationAuthor } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";

/**
 * How a message body is read. An agent's reply is Markdown; a person's message
 * is shown exactly as they typed it, with no Markdown, links, or reflowing.
 */
export type MessageBodyFormat = "markdown" | "plain";

/** An agent writes Markdown; anyone else is read exactly as typed. */
export function messageBodyFormat(sender: ConversationAuthor | undefined): MessageBodyFormat {
    return sender?.kind === "agent" ? "markdown" : "plain";
}

/**
 * The text a plain body paints, shared by the renderer and the row-height
 * model. Normalize line endings as CSS does and drop blank lines before the
 * first line and after the last, which would only pad the bubble; preserve
 * every other space, tab, and blank line as typed.
 */
export function messagePlainTextNormalize(text: string): string {
    return text
        .replace(/\r\n?/gu, "\n")
        .replace(/^(?:[ \t]*\n)+/u, "")
        .replace(/(?:\n[ \t]*)+$/u, "");
}

/** The labels of a compact plain body's fold control, shared with the row-height model. */
export function messagePlainFoldLabels(): { readonly closed: string; readonly open: string } {
    const words = t().conversation.messageReferences;
    return { closed: words.showFull, open: words.showLess };
}
