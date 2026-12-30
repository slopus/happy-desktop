import type {
    HappyAgentArtifactId,
    HappyAgentComputerLink,
    HappyAgentGenUiActions,
    HappyAgentGenUiClusterActions,
    HappyAgentInlineArtifactsSnapshot,
    HappyAgentInlineArtifactsStore,
} from "happy-desktop-state";
import type {
    GenUiAction,
    GenUiClusterSecretHost,
    GenUiInlineHost,
    GenUiPluginHost,
    GenUiSecretHost,
    GenUiTeamComputersHost,
    ArtifactLiveRenderer,
    BrowserContentRenderer,
    ConversationInlinePages,
} from "happy-desktop-ui";
import { clusterSecretRow } from "./views/AppClusterSecretSettings";
import {
    GEN_UI_BILLING_SETTINGS_PAGE,
    genUiLinkOpen,
    genUiSettingsPageOpen,
} from "./conversationGenUiHost";

const INLINE_EMPTY: HappyAgentInlineArtifactsSnapshot = new Map();

/** An inline-artifacts store with nothing behind it, for a Happy Agent that keeps no artifacts. */
export const inlineArtifactsStoreNoop: HappyAgentInlineArtifactsStore = {
    get: () => INLINE_EMPTY,
    subscribe: () => () => undefined,
    request: () => undefined,
    [Symbol.dispose]: () => undefined,
};

/**
 * Draws a live artifact's page in a viewer: its recorded address, on the
 * network the artifact was made on, through the artifact's own restricted
 * proxy and in a browser profile of the artifact's own. The network is fixed
 * when the artifact is made, so one that has gone missing fails closed. The
 * page may reach the network: a potential vulnerability, bounded by the
 * daemon deciding every address its proxy connects to.
 */
export function artifactLiveRendererCreate(
    browserContent: BrowserContentRenderer,
    browserConnectionId: string | null,
): ArtifactLiveRenderer {
    return (artifactId, live, props) =>
        browserContent({
            ...props,
            target: { connectionId: browserConnectionId, artifactId, networkId: live.networkId },
        });
}

/**
 * What a conversation needs to show its artifacts and pages in a reply: the
 * artifacts it follows, as their titles, and where one opens beside it.
 */
export function conversationInlinePagesCreate(input: {
    readonly artifacts: HappyAgentInlineArtifactsSnapshot;
    readonly store: HappyAgentInlineArtifactsStore;
    readonly artifactOpen: (artifactId: HappyAgentArtifactId, version?: number) => void;
    readonly spaceOpen?: (spaceId: string, preview: boolean) => void;
    readonly pageOpen: (url: string) => void;
    /** Given only while the server has links. */
    readonly linkOpen?: ConversationInlinePages["linkOpen"];
}): ConversationInlinePages {
    return {
        artifacts: input.artifacts,
        artifactsRequest: (artifactIds) => input.store.request(artifactIds),
        artifactOpen: input.artifactOpen,
        ...(input.spaceOpen ? { spaceOpen: input.spaceOpen } : {}),
        pageOpen: input.pageOpen,
        ...(input.linkOpen ? { linkOpen: input.linkOpen } : {}),
    };
}

/**
 * Runs what a Gen UI artifact's controls ask for, as if the person had done
 * it themselves: a `message` is sent as their next message in this
 * conversation, an `open` opens an https address beside it, and a `copy` puts
 * the text on the clipboard. The model wrote these actions, so nothing runs
 * that the person could not have done with the same tap. `open` accepts safe HTTPS
 * addresses, in-app settings pages, and Happy links, which open as in a message. A `plugin` opens that plugin's page, where the
 * person may install it; the tap installs nothing. A `billing` opens Billing
 * settings, and is disabled where this surface has no Billing page. A
 * `team_computers` explains computers, from where the person may ask their
 * Chief of Staff for a team one. A `tool` call is shown as
 * not supported yet, and so is a `message` where there is no conversation to
 * send it to. `secret` and `cluster_secret` open the artifact's own form, each
 * served on the kind of server that stores it.
 */
export function genUiInlineHostCreate(input: {
    /**
     * False for who may read what holds the card but not write to it: the
     * server refuses what they would submit on it, so nothing that submits is
     * offered, and its button says they may only view. A plugin's button then
     * only opens its page.
     */
    readonly writable?: boolean;
    readonly messageSend?: (text: string) => Promise<void>;
    readonly linkOpen: (url: string) => void;
    readonly happyLinkOpen?: (url: string) => void;
    readonly settingsLinks?: Parameters<typeof genUiLinkOpen>[1];
    readonly pluginOpen?: (pluginId: string, installationId?: string) => void;
    /** Given only while the server has links. */
    readonly computerLinkOpen?: (link: HappyAgentComputerLink) => void;
    readonly plugins?: GenUiPluginHost;
    readonly results?: GenUiInlineHost["results"];
    readonly secrets?: GenUiSecretHost;
    readonly clusterSecrets?: GenUiClusterSecretHost;
    readonly handbook?: GenUiInlineHost["handbook"];
    readonly teamComputers?: GenUiTeamComputersHost;
}): GenUiInlineHost {
    const writable = input.writable !== false;
    const messageSend = writable ? input.messageSend : undefined;
    const supported: GenUiAction["type"][] = ["open", "copy", "team_computers"];
    if (input.settingsLinks?.has(GEN_UI_BILLING_SETTINGS_PAGE)) supported.push("billing");
    if (input.pluginOpen) supported.push("plugin");
    if (input.computerLinkOpen) supported.push("open_link");
    // Only what has a conversation says who may write to it, so a reader's
    // `message` is refused for being a reader, never for having nowhere to go.
    const submitting: GenUiAction["type"][] = [];
    if (messageSend || !writable) submitting.push("message");
    if (input.secrets) submitting.push("secret");
    if (input.clusterSecrets) submitting.push("cluster_secret");
    if (input.handbook) submitting.push("handbook_apply");
    return {
        actionsSupported: new Set(writable ? [...supported, ...submitting] : supported),
        ...(writable ? {} : { actionsViewOnly: new Set(submitting) }),
        ...(input.secrets ? { secrets: input.secrets } : {}),
        ...(input.clusterSecrets ? { clusterSecrets: input.clusterSecrets } : {}),
        ...(input.handbook ? { handbook: input.handbook } : {}),
        ...(input.teamComputers ? { teamComputers: input.teamComputers } : {}),
        ...(writable && input.pluginOpen && input.plugins ? { plugins: input.plugins } : {}),
        ...(input.results ? { results: input.results } : {}),
        onAction: async (_elementKey, action) => {
            switch (action.type) {
                case "message":
                    await messageSend?.(action.text);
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
                case "tool":
                case "secret":
                case "cluster_secret":
                case "handbook_apply":
                case "compute_approval":
                case "team_computers":
                    return;
            }
        },
    };
}

/**
 * The secret forms of Gen UI documents, by the server's kind: a Happy Agent's
 * `secret` form or a Happy Cloud server's `cluster_secret` form. The artifact
 * draws the form; saving it goes through the version's action route, which
 * also tells the agent that asked.
 */
export function genUiSecretHostsCreate(
    actions: HappyAgentGenUiActions,
): { readonly secrets: GenUiSecretHost } | { readonly clusterSecrets: GenUiClusterSecretHost } {
    if (actions.backend === "happyAgent")
        return {
            secrets: {
                formOpen: async (source, element, secretId) => {
                    const form = await actions.secretFormOpen(source, element, secretId);
                    return {
                        secret: form.secret
                            ? {
                                  id: form.secret.id,
                                  description: form.secret.description,
                                  variables: form.secret.environmentVariables,
                              }
                            : undefined,
                        create: async (input) => {
                            await form.create(input);
                        },
                        update: async (input) => {
                            await form.update(input);
                        },
                    };
                },
            },
        };
    return { clusterSecrets: genUiClusterSecretHostCreate(actions) };
}

function genUiClusterSecretHostCreate(
    actions: HappyAgentGenUiClusterActions,
): GenUiClusterSecretHost {
    return {
        formOpen: async (source, element, secretId) => {
            const form = await actions.clusterSecretFormOpen(source, element, secretId);
            return {
                owners: form.owners,
                ...(form.temporary ? { temporary: form.temporary } : {}),
                ...(form.ownersOnly ? { ownersOnly: true } : {}),
                // The form shows no countdown, so the secret's expiry needs no clock correction.
                secret: form.secret ? clusterSecretRow(form.secret, 0) : undefined,
                ...(form.ownerChange ? { ownerChange: form.ownerChange } : {}),
                ...(form.instructions === undefined ? {} : { instructions: form.instructions }),
                create: async (input) => {
                    await form.create(input);
                },
                update: async (version, input) => {
                    await form.update(version, input);
                },
                ownerUpdate: async (version, owner) => {
                    await form.ownerUpdate(version, owner);
                },
            };
        },
    };
}
