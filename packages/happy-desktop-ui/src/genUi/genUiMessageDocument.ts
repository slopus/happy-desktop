import { happyAgentSpaceLinkParse, parseHappyUrl } from "happy-desktop-state";
import {
    genUiRenderParseText,
    type GenUiRenderDocument,
    type GenUiActionType,
    type GenUiRenderNode,
} from "./genUiRender";
import { t } from "happy-desktop-i18n";

/**
 * Direct messages can open public HTTPS links, never credentials, and Happy
 * links by the shared grammar: a settings page, or what an entity or file link
 * names on this server. Any other scheme, and an instance link, is refused.
 */
export function genUiMessageLinkSafe(value: string): boolean {
    // eslint-disable-next-line no-control-regex -- Match the producer's explicit URL control-character refusal.
    if (/[\s\u0000-\u001f\u007f\\]/u.test(value)) return false;
    // Settings pages, the app's own list included, open only where the host has them.
    if (value.startsWith("happy://settings/")) return true;
    if (value.startsWith("happy://")) {
        const link = parseHappyUrl(value);
        return (
            (link !== undefined && link.instanceId === undefined) ||
            happyAgentSpaceLinkParse(value) !== undefined
        );
    }
    if (!/^https:\/\//iu.test(value)) return false;
    try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password;
    } catch {
        return false;
    }
}

/** Apply the direct-message contract to the existing renderer's parsed tree. */
export function genUiMessageDocumentParse(value: unknown): GenUiRenderDocument {
    try {
        // The same byte bound as artifact files applies to an in-message document.
        return messageDocument(genUiRenderParseText(JSON.stringify(value) ?? ""));
    } catch {
        // Malformed/deep input must never take the surrounding conversation down.
        return fallback();
    }
}

/** The same contract, for a document that arrives as its JSON text. */
export function genUiMessageDocumentParseText(source: string): GenUiRenderDocument {
    try {
        return messageDocument(genUiRenderParseText(source));
    } catch {
        return fallback();
    }
}

function fallback(text?: string): GenUiRenderDocument {
    return { fallback: text || t().conversation.genUiMessage.unreadable, viewers: new Map() };
}

function messageDocument(document: GenUiRenderDocument): GenUiRenderDocument {
    // Pictures are the call's own media, resolved by `media/<n>`; one it did not show stays a placeholder.
    const visit = (node: GenUiRenderNode): GenUiRenderNode => {
        if (node.type === "text")
            return {
                ...node,
                spans: node.spans.map((span) => {
                    if (span.link === undefined || genUiMessageLinkSafe(span.link)) return span;
                    const { link: _link, ...plain } = span;
                    return plain;
                }),
            };
        if (node.type === "switch")
            return {
                ...node,
                ...(node.compact ? { compact: visit(node.compact) } : {}),
                ...(node.regular ? { regular: visit(node.regular) } : {}),
            };
        if (node.type === "button" || node.type === "press") {
            const { action, ...rest } = node;
            const safeAction =
                action?.type === "open" && !genUiMessageLinkSafe(action.url) ? undefined : action;
            return {
                ...rest,
                ...(safeAction ? { action: safeAction } : {}),
                ...(node.type === "press" ? { children: node.children.map(visit) } : {}),
            };
        }
        return "children" in node ? { ...node, children: node.children.map(visit) } : node;
    };
    const root = document.root ? visit(document.root) : undefined;
    if (!root) return fallback(document.fallback);
    return { ...document, root };
}

const actionsKnown = new WeakMap<object, ReadonlySet<GenUiActionType>>();

/** Every kind of action a direct message's card offers, read once for each document. */
export function genUiMessageActions(value: object): ReadonlySet<GenUiActionType> {
    const known = actionsKnown.get(value);
    if (known) return known;
    const actions = new Set<GenUiActionType>();
    const visit = (node: GenUiRenderNode): void => {
        if ((node.type === "button" || node.type === "press") && node.action)
            actions.add(node.action.type);
        if (node.type === "switch") {
            if (node.compact) visit(node.compact);
            if (node.regular) visit(node.regular);
        }
        if ("children" in node) for (const child of node.children) visit(child);
    };
    const { root } = genUiMessageDocumentParse(value);
    if (root) visit(root);
    actionsKnown.set(value, actions);
    return actions;
}
