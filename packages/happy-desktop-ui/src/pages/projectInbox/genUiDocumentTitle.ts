import type { GenUiRenderDocument, GenUiRenderNode } from "../../genUi/genUiRender";

/** What a card calls itself: the words of its first title. */
export function genUiDocumentTitle(document: GenUiRenderDocument): string | undefined {
    const title = (node: GenUiRenderNode): string | undefined => {
        if (node.type === "text" && (node.role === "title" || node.role === "heading"))
            return node.spans.map((span) => span.text).join("") || undefined;
        if (!("children" in node)) return undefined;
        for (const child of node.children) {
            const found = title(child);
            if (found !== undefined) return found;
        }
        return undefined;
    };
    return document.root ? title(document.root) : undefined;
}
