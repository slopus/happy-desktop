import { useSyncExternalStore } from "react";
import {
    HappyAgentPluginFieldsError,
    type HappyAgentGenUiActionResultsStore,
    type HappyAgentPluginsStore,
    type HappyAgentPoliciesSnapshot,
} from "happy-desktop-state";
import {
    HappyAgentPluginPage,
    HappyAgentPluginsPage,
    type HappyAgentPolicyNotice,
} from "happy-desktop-ui";
import { appPolicyNotice } from "./appPolicyNotice";

/** What the policies covering each installation decided, by installation ID. */
function installationPolicies(
    installations: readonly {
        readonly id: string;
        readonly policy?: Parameters<typeof appPolicyNotice>[3];
    }[],
    policies: HappyAgentPoliciesSnapshot | undefined,
): ReadonlyMap<string, HappyAgentPolicyNotice> {
    const notices = new Map<string, HappyAgentPolicyNotice>();
    if (!policies) return notices;
    for (const installation of installations) {
        const notice = appPolicyNotice(policies, "plugin", installation.id, installation.policy);
        if (notice) notices.set(installation.id, notice);
    }
    return notices;
}

/** One machine's plugins: the catalog, or one plugin when `pluginId` names it. */
export function HappyAgentPluginsSurface(props: {
    readonly store: HappyAgentPluginsStore;
    readonly pluginId?: string;
    /** Told while a plugin's page shows, so a Gen UI tap submits its setup. */
    readonly genUiActionResults?: HappyAgentGenUiActionResultsStore;
    onPluginOpen(pluginId: string): void;
    /** Sends the person's browser to a provider's sign-in. */
    onExternalLinkOpen(url: string): void;
    /** Drawn inside Settings, which supplies the header and the scrolling. */
    readonly embedded?: boolean;
    /** The server's policies, for the ones covering each installation. */
    readonly policies?: HappyAgentPoliciesSnapshot;
}) {
    const store = props.store;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    const { pluginId, genUiActionResults: reports } = props;
    if (pluginId === undefined)
        return (
            <HappyAgentPluginsPage
                {...(props.embedded ? { embedded: true } : {})}
                onPluginInstall={store.pluginInstall}
                onPluginOpen={props.onPluginOpen}
                plugins={snapshot}
            />
        );
    return (
        <HappyAgentPluginPage
            {...(props.embedded ? { embedded: true } : {})}
            onConfigure={async (installationId, methodId, values) => {
                try {
                    await store.installationConfigure(installationId, methodId, values);
                    return undefined;
                } catch (error) {
                    if (error instanceof HappyAgentPluginFieldsError)
                        return { message: error.message, fields: error.fields };
                    throw error;
                }
            }}
            onConnect={(installationId, methodId) =>
                store.installationConnect(installationId, methodId, {
                    open: props.onExternalLinkOpen,
                })
            }
            onDefaultToolGroupsChange={store.installationDefaultToolGroupsUpdate}
            onDefaultToolsChange={store.installationDefaultToolsUpdate}
            onDisconnect={store.installationDisconnect}
            onConfigurationSubmit={store.installationConfigurationSubmit}
            onConfigurationCancel={store.installationConfigurationCancel}
            onEnabledChange={store.installationEnabledUpdate}
            onInstall={store.pluginInstall}
            onLinkOpen={props.onExternalLinkOpen}
            onRemove={store.installationRemove}
            pluginId={pluginId}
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
    );
}
