import type { ConversationGenUiDocument } from "./conversationEntry.js";

export type GenUiConnection = "github" | "inference" | "chatgpt";
export const GEN_UI_PROVIDER_ADD = "happy://settings/providers/add";
export const GEN_UI_CHATGPT_ADD = `${GEN_UI_PROVIDER_ADD}/openai`;

const record = (value: unknown): Record<string, unknown> | undefined =>
    value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;

/** Native identity is reserved for these exact compiler-produced role/action pairs. */
export function genUiConnectionTarget(role: unknown, value: unknown): GenUiConnection | undefined {
    const action = record(value);
    if (!action || Object.keys(action).length !== 2) return undefined;
    if (role === "connect_chatgpt" && action.type === "open" && action.url === GEN_UI_CHATGPT_ADD)
        return "chatgpt";
    if (
        role === "connect_inference" &&
        action.type === "open" &&
        action.url === GEN_UI_PROVIDER_ADD
    )
        return "inference";
    if (role === "connect_github" && action.type === "plugin") {
        const plugin = record(action.plugin);
        if (plugin?.id === "github" && Object.keys(plugin).length === 1) return "github";
    }
    return undefined;
}

/** The single connection offered when a chat can finish. No caller-supplied children, labels,
 * media, form hosts, keys, links or arbitrary actions reach the renderer. */
export function genUiConnectionDocumentRead(value: unknown): ConversationGenUiDocument | undefined {
    const doc = record(value);
    const elements = record(doc?.elements);
    if (
        doc?.genuiRender !== 1 ||
        typeof doc.compiler !== "string" ||
        typeof doc.root !== "string" ||
        !elements
    )
        return undefined;
    const root = record(elements[doc.root]);
    if (root?.type !== "box" || !Array.isArray(root.children) || root.children.length !== 1)
        return undefined;
    const [key] = root.children;
    if (typeof key !== "string") return undefined;
    const node = record(elements[key]);
    const props = record(node?.props);
    const target = genUiConnectionTarget(props?.role, props?.action);
    if (node?.type !== "press" || !target || !props) return undefined;
    return {
        genuiRender: 1,
        compiler: doc.compiler,
        root: "root",
        elements: {
            root: { type: "box", props: { gap: "blocks" }, children: [target] },
            [target]: {
                type: "press",
                props: { role: props.role, action: props.action },
                children: [],
            },
        },
    };
}
