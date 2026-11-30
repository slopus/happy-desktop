import {
    UserError,
    type HappyAgentSessionId,
    type HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import {
    messageSettingsPageFromHref,
    type GenUiAction,
    type GenUiMessageHost,
    type MessageSettingsLinks,
} from "happy-desktop-ui";

/** Settings links navigate within Happy; only safe HTTPS links open a browser. */
export function genUiLinkOpen(
    address: string,
    settings: MessageSettingsLinks | undefined,
    open: (url: string) => void,
): void {
    // eslint-disable-next-line no-control-regex -- Match the producer's explicit URL control-character refusal.
    if (/[\s\u0000-\u001f\u007f\\]/u.test(address)) return;
    if (address.startsWith("happy://settings/")) {
        const page = messageSettingsPageFromHref(address, undefined);
        if (page !== undefined && settings?.has(page)) settings.open(page);
        return;
    }
    if (!/^https:\/\//iu.test(address)) return;
    const url = URL.parse(address);
    if (url?.protocol === "https:" && !url.username && !url.password) open(url.href);
}

/** A direct message has only local actions, a send to its own conversation, and plugin pages. */
export function conversationGenUiHostCreate(input: {
    readonly workspace: Pick<HappyAgentWorkspaceStore, "messageSend">;
    readonly conversationId: HappyAgentSessionId;
    readonly writable: boolean;
    readonly online: () => boolean;
    readonly linkOpen: (url: string) => void;
    readonly settingsLinks?: MessageSettingsLinks;
    readonly pluginOpen?: (pluginId: string) => void;
}): GenUiMessageHost {
    const supported: GenUiAction["type"][] = input.writable
        ? ["message", "open", "copy"]
        : ["open", "copy"];
    if (input.pluginOpen) supported.push("plugin");
    return {
        actionsSupported: new Set(supported),
        async onAction(_key, action) {
            switch (action.type) {
                case "message":
                    if (!input.writable) return;
                    if (!input.online()) throw new UserError("Happy Agent is offline.");
                    await input.workspace.messageSend(input.conversationId, action.text);
                    return;
                case "open":
                    genUiLinkOpen(action.url, input.settingsLinks, input.linkOpen);
                    return;
                case "copy":
                    await navigator.clipboard.writeText(action.text);
                    return;
                case "plugin":
                    input.pluginOpen?.(action.plugin.id);
                    return;
                default:
                    return;
            }
        },
    };
}
