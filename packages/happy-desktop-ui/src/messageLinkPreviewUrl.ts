import { happyCloudWebLinkParse, happyShareLinkParse } from "happy-desktop-state";
import { messageMarkdownParse, type MessageMarkdownAst } from "./messageMarkdownAst";

type MarkdownNode = MessageMarkdownAst | MessageMarkdownAst["children"][number];

/** Bodies already read, by their text; a transcript asks again on every render. */
const urls = new Map<string, string | null>();
const URLS_LIMIT = 2_000;

function linkFirst(node: MarkdownNode): string | undefined {
    if (node.type === "link") {
        // A share link, or a link into a Happy Cloud server, is Happy's own
        // address, which the transcript opens itself.
        if (
            /^https?:\/\//iu.test(node.url) &&
            happyShareLinkParse(node.url) === undefined &&
            happyCloudWebLinkParse(node.url) === undefined
        )
            return node.url;
        return undefined;
    }
    // Code is text, never a link, so it has no children to look in.
    if (!("children" in node)) return undefined;
    for (const child of node.children as readonly MarkdownNode[]) {
        const url = linkFirst(child);
        if (url !== undefined) return url;
    }
    return undefined;
}

/**
 * The link a person's message shows a preview of: its first web link, as the
 * same Markdown parse the transcript renders and measures with reads it — a
 * written link or a bare address alike, and never one inside code.
 */
export function messageLinkPreviewUrl(text: string): string | undefined {
    if (!/https?:\/\/|www\./iu.test(text)) return undefined;
    const held = urls.get(text);
    if (held !== undefined) return held ?? undefined;
    const url = linkFirst(messageMarkdownParse(text));
    if (urls.size >= URLS_LIMIT) urls.clear();
    urls.set(text, url ?? null);
    return url;
}
