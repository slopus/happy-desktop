import { type ConversationAuthor } from "happy-desktop-state";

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

/** One block of a plain body: words as typed, or a quote drawn with a bar. */
export type MessagePlainTextBlock = { readonly kind: "text" | "quote"; readonly text: string };

const QUOTE_LINE = /^>(?: |$)/u;
const BLANK_LINE = /^[ \t]*$/u;

/**
 * The blocks of normalized plain text, shared by the renderer and the
 * row-height model. A run of lines that start with `> ` or are a bare `>`
 * is a quote when one of them has words; only that marker is removed, and
 * nothing else is read as Markdown. One blank line on each side of a quote is
 * the separator a sender types, which the gap between blocks draws instead.
 */
export function messagePlainTextBlocks(text: string): readonly MessagePlainTextBlock[] {
    const lines = text.split("\n");
    const blocks: MessagePlainTextBlock[] = [];
    let plain: string[] = [];
    const plainFlush = () => {
        const words = plain.join("\n");
        if (words.length > 0) blocks.push({ kind: "text", text: words });
        plain = [];
    };
    let index = 0;
    while (index < lines.length) {
        let end = index;
        while (end < lines.length && QUOTE_LINE.test(lines[end]!)) end += 1;
        const quoted = lines.slice(index, end).map((line) => line.slice(2));
        if (!quoted.some((line) => !BLANK_LINE.test(line))) {
            plain.push(...lines.slice(index, Math.max(end, index + 1)));
            index = Math.max(end, index + 1);
            continue;
        }
        if (plain.length > 0 && BLANK_LINE.test(plain.at(-1)!)) plain.pop();
        plainFlush();
        blocks.push({ kind: "quote", text: quoted.join("\n") });
        index = end < lines.length && BLANK_LINE.test(lines[end]!) ? end + 1 : end;
    }
    plainFlush();
    return blocks;
}

/** The labels of a compact plain body's fold control, shared with the row-height model. */
export const MESSAGE_PLAIN_FOLD_LABELS = { closed: "Show full", open: "Show less" } as const;
