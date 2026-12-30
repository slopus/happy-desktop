import type { SetupOption } from "../SetupActivity";
import type { GenUiAction, GenUiRenderNode } from "./genUiRender";

function optionKind(action: GenUiAction): SetupOption["action"] {
    switch (action.type) {
        case "plugin":
            return action.plugin.installationId === undefined ? "plugin" : "plugin_configure";
        case "secret":
        case "cluster_secret":
            return action.type;
        case "open":
        case "open_link":
            return "link";
        default:
            return "other";
    }
}

/** Follow the displayed layout only. Never use labels, targets or element keys as dimensions. */
export function genUiSetupOptions(
    root: GenUiRenderNode,
    compact: boolean,
    supported: ReadonlySet<GenUiAction["type"]>,
) {
    const options = new Map<string, SetupOption["action"]>();
    let plugin = false;
    let secret = false;
    function visit(node: GenUiRenderNode | undefined) {
        if (!node) return;
        if (node.type === "switch") {
            visit(compact ? (node.compact ?? node.regular) : (node.regular ?? node.compact));
            return;
        }
        if ((node.type === "button" || node.type === "press") && node.action) {
            const action = node.action;
            options.set(node.key, optionKind(action));
            if (supported.has(action.type)) {
                plugin ||= action.type === "plugin";
                secret ||= action.type === "secret" || action.type === "cluster_secret";
            }
        }
        if ("children" in node) node.children.forEach(visit);
    }
    visit(root);
    if (!secret && !plugin) return undefined;
    const kind = plugin ? (secret ? "mixed" : "plugin") : "secret";
    const result = new Map<string, SetupOption>();
    for (const [key, action] of options) result.set(key, { kind, action, index: result.size });
    return result;
}
