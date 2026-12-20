import { happyMessagingAgentMentions, happyMessagingChannelMentions } from "happy-desktop-state";

/** The part of a HTML tree node this plugin reads and writes. */
type HtmlNode = {
    type: string;
    tagName?: string;
    value?: string;
    properties?: Record<string, unknown>;
    children?: HtmlNode[];
};

/* Words inside these are code or already a link: `@happy` there is not a summons. */
const OPAQUE = new Set(["a", "code", "pre"]);

/**
 * In a channel, `@happy` summons its writer's own agent, and reads as a tag
 * wherever a message says it, the way a teammate's mention does: the same
 * tint and no padding, so the words wrap and measure exactly as written.
 * It runs on the HTML tree drawn from the Markdown, so the row-height model,
 * which reads the Markdown, is not touched.
 */
export function rehypeAgentMentions() {
    return (tree: HtmlNode): void =>
        walk(tree, happyMessagingAgentMentions, {
            className: ["happy-message__person", "happy-message__agent-mention"],
            dataHappyDesktopUi: "message-agent-mention",
        });
}

/**
 * In a message that mentioned everyone in its channel, `@channel` reads as a
 * tag the same way, the reader's own unless they wrote it. Only such a
 * message runs it: the words alone, without the mention, are just words.
 */
export function rehypeChannelMentions(options: { readonly reader: boolean }) {
    return (tree: HtmlNode): void =>
        walk(tree, happyMessagingChannelMentions, {
            className: ["happy-message__person", "happy-message__channel-mention"],
            dataHappyDesktopUi: "message-channel-mention",
            ...(options.reader ? { dataSelf: "" } : {}),
        });
}

type MentionsFind = (
    text: string,
) => readonly { readonly index: number; readonly length: number }[];

function walk(node: HtmlNode, find: MentionsFind, properties: Record<string, unknown>): void {
    const children = node.children;
    if (children === undefined || children.length === 0) return;
    let next: HtmlNode[] | undefined;
    for (const [index, child] of children.entries()) {
        if (child.type === "element" && OPAQUE.has(child.tagName ?? "")) {
            next?.push(child);
            continue;
        }
        if (child.type !== "text" || child.value === undefined) {
            walk(child, find, properties);
            next?.push(child);
            continue;
        }
        const mentions = find(child.value);
        if (mentions.length === 0) {
            next?.push(child);
            continue;
        }
        next ??= children.slice(0, index);
        let from = 0;
        for (const mention of mentions) {
            if (mention.index > from)
                next.push({ type: "text", value: child.value.slice(from, mention.index) });
            next.push({
                type: "element",
                tagName: "span",
                properties: { ...properties },
                children: [
                    {
                        type: "text",
                        value: child.value.slice(mention.index, mention.index + mention.length),
                    },
                ],
            });
            from = mention.index + mention.length;
        }
        if (from < child.value.length) next.push({ type: "text", value: child.value.slice(from) });
    }
    if (next !== undefined) node.children = next;
}
