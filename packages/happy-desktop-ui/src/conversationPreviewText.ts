import type { ConversationAttachment, ConversationEntry } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { messageMarkdownParse, type MessageMarkdownAst } from "./messageMarkdownAst";
import { messageReferencesPlainText, type MessageReferences } from "./messageReferences";

type MarkdownNode = MessageMarkdownAst | MessageMarkdownAst["children"][number];

/**
 * What the agent last said to the reader, in a few plain words for a surface
 * too small for the message itself: the question it waits on, else its newest
 * finished message or card since the reader's own last message. A picture, a
 * file or a card is named by what it is. Undefined when it said nothing.
 */
export function conversationPreviewText(
    entries: readonly ConversationEntry[],
    references?: MessageReferences,
): string | undefined {
    for (const entry of [...entries].reverse())
        if (
            entry.kind === "request" &&
            entry.request.kind === "userInput" &&
            entry.request.status === "pending"
        ) {
            const question = entry.request.questions[0]?.question.trim();
            if (question) return question;
        }
    for (const entry of [...entries].reverse()) {
        if (entry.kind === "message") {
            const { message } = entry;
            if (message.sender?.kind === "human") return undefined;
            if (message.deleted || message.generationStatus === "streaming") continue;
            const text = markdownPlainText(messageReferencesPlainText(message.text, references));
            if (text !== "") return text;
            const attachment = message.attachments[0];
            if (attachment) return attachmentName(attachment);
        } else if (
            entry.kind === "agentActivity" &&
            entry.activity.kind === "tool" &&
            entry.activity.tool.presentation?.type === "gen_ui"
        )
            return t().surfaces.channelReplies.card;
    }
    return undefined;
}

function attachmentName(attachment: ConversationAttachment): string {
    const words = t().surfaces.channelReplies;
    if (attachment.kind === "inlineImage") return words.photo;
    if (attachment.attachmentKind === "image") return words.photo;
    if (attachment.attachmentKind === "video") return words.video;
    return attachment.name;
}

/** The words of a Markdown body without their marks, each block on a line of its own. */
function markdownPlainText(source: string): string {
    const lines: string[] = [];
    const walk = (node: MarkdownNode): string => {
        if (node.type === "html" || node.type === "definition") return "";
        if ("value" in node && typeof node.value === "string") return node.value;
        if (!("children" in node)) return "";
        const parts = (node.children as readonly MarkdownNode[]).map(walk);
        if (node.type === "paragraph" || node.type === "heading" || node.type === "tableRow")
            return `${parts.join((node.type as string) === "tableRow" ? " " : "")}\n`;
        return parts.join("");
    };
    for (const block of messageMarkdownParse(source).children)
        for (const line of walk(block).split("\n")) {
            const words = line.replace(/\s+/gu, " ").trim();
            if (words !== "") lines.push(words);
        }
    return lines.join("\n");
}
