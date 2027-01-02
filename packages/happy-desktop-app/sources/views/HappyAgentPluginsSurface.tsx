import { useSyncExternalStore } from "react";
import {
    HappyAgentPluginFieldsError,
    HappyAgentPluginNextStepError,
    HappyAgentPluginSignInRequiredError,
    type HappyAgentGenUiActionResultsStore,
    type HappyAgentPluginsStore,
    type HappyAgentPoliciesSnapshot,
    type HappyAgentPoliciesStore,
    type HappyAgentPolicyStatus,
} from "happy-desktop-state";
import {
    HappyAgentPluginPage,
    HappyAgentPluginsPage,
    HappyAgentPolicyCheckDialog,
    type HappyAgentPolicyNotice,
    type PluginPerson,
} from "happy-desktop-ui";
import { appPolicyNotice } from "./appPolicyNotice";

/** What the policies covering each installation decided, by installation ID. */
function installationPolicies(
    installations: readonly {
        readonly id: string;
        readonly policy?: HappyAgentPolicyStatus;
    }[],
    policies: HappyAgentPoliciesSnapshot | undefined,
): ReadonlyMap<string, HappyAgentPolicyNotice> {
    const notices = new Map<string, HappyAgentPolicyNotice>();
    if (!policies) return notices;
    for (const installation of installations) {
        const notice = appPolicyNotice(policies, installation.policy);
        if (notice) notices.set(installation.id, notice);
    }
    return notices;
}

/** One machine's plugins: the catalog, or one plugin when `pluginId` names it. */
export function HappyAgentPluginsSurface(props: {
    readonly store: HappyAgentPluginsStore;
    readonly pluginId?: string;
    /** The installation of it whose setup opens over its page. */
    readonly installationId?: string;
    /** Told while a plugin's page shows, so a Gen UI tap submits its setup. */
    readonly genUiActionResults?: HappyAgentGenUiActionResultsStore;
    onPluginOpen(pluginId: string): void;
    /** Sends the person's browser to a provider's sign-in. */
    onExternalLinkOpen(url: string): void;
    /** Opens Settings › Tunnels, for a new route to pick in a setup form; absent without the page. */
    onTunnelsOpen?(): void;
    /** Opens Settings › Secrets, for a new endpoint secret to pick in a setup form. */
    onSecretsOpen?(): void;
    /** Drawn inside Settings, which supplies the header and the scrolling. */
    readonly embedded?: boolean;
    /** The server's members, to name and picture who installed one of their own. */
    readonly people?: readonly PluginPerson[];
    /** The server's policies, for the ones covering each installation. */
    readonly policies?: HappyAgentPoliciesSnapshot;
    /** Reads which policies apply to an installation and its tools. */
    readonly policiesStore?: HappyAgentPoliciesStore;
}) {
    const store = props.store;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    const { pluginId, genUiActionResults: reports } = props;
    // How an installation is set up, from the store's install and from a plugin's page alike.
    const setup = {
        onConfigure: async (
            installationId: string,
            methodId: string,
            values: ReadonlyMap<string, string>,
        ) => {
            try {
                await store.installationConfigure(installationId, methodId, values);
                return undefined;
            } catch (error) {
                if (error instanceof HappyAgentPluginFieldsError)
                    return { message: error.message, fields: error.fields };
                if (error instanceof HappyAgentPluginNextStepError)
                    return { nextStep: error.fields };
                if (error instanceof HappyAgentPluginSignInRequiredError)
                    return { signInMethodId: error.methodId };
                throw error;
            }
        },
        onConnect: (installationId: string, methodId: string) =>
            store.installationConnect(installationId, methodId, {
                open: props.onExternalLinkOpen,
            }),
        onConnectLink: async (installationId: string, methodId: string) => {
            let link = "";
            await store.installationConnect(installationId, methodId, {
                open: (url) => {
                    link = url;
                },
            });
            return link;
        },
        onDefaultToolGroupsChange: store.installationDefaultToolGroupsUpdate,
        onDisconnect: store.installationDisconnect,
        onLinkOpen: props.onExternalLinkOpen,
        formSource: {
            endpoints: store.pluginEndpoints,
            current: store.installationCurrent,
            ...(props.onTunnelsOpen ? { onTunnelsOpen: props.onTunnelsOpen } : {}),
            ...(props.onSecretsOpen ? { onSecretsOpen: props.onSecretsOpen } : {}),
        },
    };
    const { policies, policiesStore } = props;
    // A server too old to answer what applies to an installation offers no way in.
    const policiesOpen =
        policies?.documents && policiesStore ? { onPoliciesOpen: policiesStore.checkOpen } : {};
    const check =
        policies?.check && policiesStore ? (
            <HappyAgentPolicyCheckDialog
                check={policies.check}
                key={policies.check.installationId}
                onClose={policiesStore.checkClose}
                onToolSelect={policiesStore.checkToolSelect}
            />
        ) : null;
    if (pluginId === undefined)
        return (
            <>
                <HappyAgentPluginsPage
                    {...(props.embedded ? { embedded: true } : {})}
                    onPluginInstall={store.pluginInstall}
                    onPluginOpen={props.onPluginOpen}
                    {...policiesOpen}
                    plugins={snapshot}
                    setup={setup}
                />
                {check}
            </>
        );
    return (
        <>
            <HappyAgentPluginPage
                {...(props.embedded ? { embedded: true } : {})}
                {...setup}
                {...policiesOpen}
                onDefaultToolsChange={store.installationDefaultToolsUpdate}
                onEnabledChange={store.installationEnabledUpdate}
                onLabelChange={store.installationLabelUpdate}
                onInstall={store.pluginInstall}
                onRemove={store.installationRemove}
                {...(props.people ? { people: props.people } : {})}
                pluginId={pluginId}
                {...(props.installationId === undefined
                    ? {}
                    : { configureInstallationId: props.installationId })}
                policies={installationPolicies(snapshot.installations, props.policies)}
                {...(reports
                    ? {
                          ref: (element: HTMLDivElement | null) => {
                              if (!element) return;
                              reports.pluginPageShow(pluginId);
                              return () => reports.pluginPageHide(pluginId);
                          },
                      }
                    : {})}
                plugins={snapshot}
            />
            {check}
        </>
    );
}
