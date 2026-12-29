import { t } from "happy-desktop-i18n";
import {
    UserError,
    happyAgentSpaceLinkParse,
    parseHappyUrl,
    type HappyAgentComputerLink,
    type HappyAgentGenUiActionResult,
    type HappyAgentGenUiSource,
    type HappyAgentSessionId,
    type HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import {
    messageSettingsPageFromHref,
    type GenUiAction,
    type GenUiClusterSecretHost,
    type GenUiComputeApprovalHost,
    type GenUiMessageForms,
    type GenUiMessageFormRequests,
    type GenUiMessageHost,
    type GenUiPluginHost,
    type GenUiTeamComputersHost,
    type MessageSettingsLinks,
} from "happy-desktop-ui";

/**
 * Settings links navigate within Happy, and a Happy link to an artifact,
 * agent, workspace, project, Surface, person, service or file opens it as the
 * same link in a message does; only safe HTTPS links open a browser.
 */
export function genUiLinkOpen(
    address: string,
    settings: MessageSettingsLinks | undefined,
    open: (url: string) => void,
    happyLinkOpen?: (url: string) => void,
): void {
    // eslint-disable-next-line no-control-regex -- Match the producer's explicit URL control-character refusal.
    if (/[\s\u0000-\u001f\u007f\\]/u.test(address)) return;
    if (address.startsWith("happy://settings/")) {
        const page = messageSettingsPageFromHref(address, undefined);
        if (page !== undefined) genUiSettingsPageOpen(page, settings);
        return;
    }
    if (address.startsWith("happy://")) {
        const link = parseHappyUrl(address);
        // An instance link names an installation; a card names things on its own server.
        if (
            (link !== undefined && link.instanceId === undefined) ||
            happyAgentSpaceLinkParse(address)
        )
            happyLinkOpen?.(address);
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

/**
 * A direct message has only local actions, a send to its own conversation,
 * plugin and Billing pages, and the explanation of computers. A card the
 * server recorded with its call, where the server takes such cards' actions,
 * also saves its secret form, reports its plugin's setup and sends a computer
 * owner's answer through that call.
 */
export function conversationGenUiHostCreate(input: {
    readonly workspace: Pick<HappyAgentWorkspaceStore, "messageSend">;
    readonly conversationId: HappyAgentSessionId;
    readonly writable: boolean;
    readonly online: () => boolean;
    readonly linkOpen: (url: string) => void;
    readonly happyLinkOpen?: (url: string) => void;
    readonly settingsLinks?: MessageSettingsLinks;
    readonly pluginOpen?: (pluginId: string, installationId?: string) => void;
    /** Given only while the server has links. */
    readonly computerLinkOpen?: (link: HappyAgentComputerLink) => void;
    /** Given only where the server saves recorded cards' forms. */
    readonly clusterSecrets?: GenUiClusterSecretHost;
    /** Given only where the server takes owners' answers on join cards. */
    readonly computeApprovals?: GenUiComputeApprovalHost;
    readonly teamComputers?: GenUiTeamComputersHost;
    readonly plugins?: GenUiPluginHost;
    readonly results?: (
        source: HappyAgentGenUiSource,
    ) => ReadonlyMap<string, HappyAgentGenUiActionResult>;
    /** Forms' answers on a server that takes them; sent only where the chat takes input. */
    readonly forms?: Omit<GenUiMessageForms, "writable">;
    /** Given only where GenUI Forms wait in the tray: calls that raised one show its record. */
    readonly formRequests?: GenUiMessageFormRequests;
}): GenUiMessageHost {
    const supported: GenUiAction["type"][] = input.writable
        ? ["message", "open", "copy", "team_computers"]
        : ["open", "copy", "team_computers"];
    if (input.settingsLinks?.has(GEN_UI_BILLING_SETTINGS_PAGE)) supported.push("billing");
    if (input.pluginOpen) supported.push("plugin");
    if (input.computerLinkOpen) supported.push("open_link");
    if (input.clusterSecrets && input.writable) supported.push("cluster_secret");
    if (input.computeApprovals) supported.push("compute_approval");
    return {
        actionsSupported: new Set(supported),
        ...(input.clusterSecrets && input.writable ? { clusterSecrets: input.clusterSecrets } : {}),
        ...(input.computeApprovals ? { computeApprovals: input.computeApprovals } : {}),
        ...(input.teamComputers ? { teamComputers: input.teamComputers } : {}),
        ...(input.pluginOpen && input.plugins ? { plugins: input.plugins } : {}),
        ...(input.results ? { results: input.results } : {}),
        ...(input.forms ? { forms: { ...input.forms, writable: input.writable } } : {}),
        ...(input.formRequests ? { formRequests: input.formRequests } : {}),
        async onAction(_key, action) {
            switch (action.type) {
                case "message":
                    if (!input.writable) return;
                    if (!input.online()) throw new UserError(t().app.errors.offlineTryAgain);
                    await input.workspace.messageSend(input.conversationId, action.text);
                    return;
                case "open":
                    genUiLinkOpen(
                        action.url,
                        input.settingsLinks,
                        input.linkOpen,
                        input.happyLinkOpen,
                    );
                    return;
                case "open_link":
                    input.computerLinkOpen?.(action.link);
                    return;
                case "copy":
                    await navigator.clipboard.writeText(action.text);
                    return;
                case "plugin":
                    input.pluginOpen?.(action.plugin.id, action.plugin.installationId);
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
