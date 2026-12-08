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
        if (page !== undefined) genUiSettingsPageOpen(page, settings);
        return;
    }
    if (!/^https:\/\//iu.test(address)) return;
    const url = URL.parse(address);
    if (url?.protocol === "https:" && !url.username && !url.password) open(url.href);
}

/** Opens a settings page this surface has; one it lacks opens nothing. */
export function genUiSettingsPageOpen(page: string, settings: MessageSettingsLinks | undefined) {
    if (settings?.has(page)) settings.open(page);
}

/** Billing settings, which a `billing` action opens; agents link it as `happy://settings/payments`. */
export const GEN_UI_BILLING_SETTINGS_PAGE = "payments";

/** A direct message has only local actions, a send to its own conversation, and plugin and Billing pages. */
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
    if (input.settingsLinks?.has(GEN_UI_BILLING_SETTINGS_PAGE)) supported.push("billing");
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
                case "billing":
                    genUiSettingsPageOpen(GEN_UI_BILLING_SETTINGS_PAGE, input.settingsLinks);
                    return;
                default:
                    return;
            }
        },
    };
}
