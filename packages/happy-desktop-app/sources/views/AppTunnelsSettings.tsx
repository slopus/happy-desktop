import { formatDate, t } from "happy-desktop-i18n";
import {
    happyAgentTunnelRouteModels,
    happyAgentTunnelUpstreamText,
    type HappyAgentClusterSecretOwner,
    type HappyAgentPoliciesSnapshot,
    type HappyAgentTunnel,
    type HappyAgentTunnelAdd,
    type HappyAgentTunnelJoined,
    type HappyAgentTunnelJoinMatch,
    type HappyAgentTunnelsSnapshot,
    type HappyAgentTunnelsStore,
} from "happy-desktop-state";
import {
    HappyAgentTunnelAddDialog,
    HappyAgentTunnelRemoveDialog,
    HappyAgentTunnelRouteAddDialog,
    HappyAgentTunnelRouteRemoveDialog,
    HappyAgentTunnelsSettings,
    type HappyAgentTunnelAddStage,
    type HappyAgentTunnelEndpoints,
    type HappyAgentTunnelJoinView,
    type HappyAgentTunnelRow,
} from "happy-desktop-ui";

/** Settings › Tunnels on Happy Cloud, composed from its store. */
export function AppTunnelsSettings(props: {
    readonly snapshot: HappyAgentTunnelsSnapshot;
    readonly store: HappyAgentTunnelsStore;
    /** The server's policies, for the ones covering the tunnels. */
    readonly policies: HappyAgentPoliciesSnapshot;
    /** Opens a route's endpoint secret in Settings › Secrets. */
    readonly onSecretOpen: (secretId: string) => void;
    /** Opens Settings › Policies; absent where the reader has no such page. */
    readonly onPoliciesOpen?: () => void;
}) {
    const { snapshot, store, onPoliciesOpen } = props;
    const add = snapshot.tunnelAdd;
    const rename = snapshot.tunnelRename;
    const removal = snapshot.tunnelRemoval;
    const routeAdd = snapshot.routeAdd;
    const routeRemoval = snapshot.routeRemoval;
    // Which tunnels a policy covers is the server's to say, and its tunnels do
    // not carry it, so those in force stand once over the page.
    const tunnelPolicies = props.policies.policies.filter(
        (policy) => policy.category === "tunnel" && policy.enabled && policy.ignoredReason === null,
    );
    const routeTunnel = routeAdd
        ? snapshot.tunnels.find((tunnel) => tunnel.id === routeAdd.tunnelId)
        : undefined;
    return (
        <>
            <HappyAgentTunnelsSettings
                {...(snapshot.error ? { error: snapshot.error.message } : {})}
                {...(snapshot.actionNotice ? { actionNotice: snapshot.actionNotice } : {})}
                policies={tunnelPolicies}
                add={snapshot.access === "manage"}
                covered={Boolean(removal ?? routeAdd ?? routeRemoval)}
                {...(rename
                    ? {
                          rename: {
                              tunnelId: rename.tunnelId,
                              name: rename.name,
                              saving: rename.step === "saving",
                              ...(rename.step === "failed" ? { error: rename.error.message } : {}),
                          },
                      }
                    : {})}
                loading={snapshot.loading}
                onRouteAdd={(tunnelId) => store.routeAddOpen(tunnelId)}
                onRouteOpen={props.onSecretOpen}
                onRouteRemove={(tunnelId, secretId) => store.routeRemoveOpen(tunnelId, secretId)}
                onTunnelAdd={() => store.tunnelAddOpen()}
                onTunnelRemove={(tunnelId) => store.tunnelRemoveOpen(tunnelId)}
                {...modelsChangeProps(snapshot)}
                onRouteModelsChange={(tunnelId, secretId, models) =>
                    void store.routeModelsUpdate(tunnelId, secretId, models)
                }
                onTunnelClose={() => store.tunnelRenameClose()}
                onTunnelNameChange={(tunnelId, name) => {
                    // The first key typed opens the rename.
                    if (store.get().tunnelRename?.tunnelId !== tunnelId)
                        store.tunnelRenameOpen(tunnelId);
                    store.tunnelRenameNameUpdate(name);
                }}
                onTunnelNameSave={() => store.tunnelRename()}
                routes={snapshot.routeOwners.length > 0}
                tunnels={snapshot.tunnels.map((tunnel) => tunnelRow(tunnel))}
            />
            {add ? (
                <HappyAgentTunnelAddDialog
                    onClose={() => store.tunnelAddClose()}
                    onCreate={() => store.joinTokenCreate()}
                    onNameChange={(value) => store.tunnelAddNameUpdate(value)}
                    {...(onPoliciesOpen
                        ? {
                              onPoliciesOpen: () => {
                                  // Left open, it would stand over the next dialog with tunnels.
                                  store.tunnelAddClose();
                                  onPoliciesOpen();
                              },
                          }
                        : {})}
                    onJoinedConfirm={(tunnelId) => store.tunnelJoinedConfirm(tunnelId)}
                    stage={addStage(add)}
                    {...(add.step === "shown" ? { join: joinView(add.match) } : {})}
                />
            ) : null}
            {removal ? (
                <HappyAgentTunnelRemoveDialog
                    {...(removal.step === "failed" ? { error: removal.error.message } : {})}
                    name={removal.name}
                    onClose={() => store.tunnelRemoveClose()}
                    onConfirm={() => store.tunnelRemove()}
                    removing={removal.step === "removing"}
                />
            ) : null}
            {routeAdd ? (
                <HappyAgentTunnelRouteAddDialog
                    {...(routeAdd.step === "failed" ? { error: routeAdd.error.message } : {})}
                    creating={routeAdd.step === "creating"}
                    draft={routeAdd.draft}
                    onClose={() => store.routeAddClose()}
                    onCreate={() => store.routeCreate()}
                    onCredentialChange={(value) => store.routeAddCredentialUpdate(value)}
                    onHeaderNameChange={(value) => store.routeAddHeaderNameUpdate(value)}
                    onHeaderPrefixChange={(value) => store.routeAddHeaderPrefixUpdate(value)}
                    onHeaderValueChange={(value) => store.routeAddHeaderValueUpdate(value)}
                    onHostChange={(value) => store.routeAddHostUpdate(value)}
                    onNameChange={(value) => store.routeAddNameUpdate(value)}
                    onOwnerChange={(value) => store.routeAddOwnerUpdate(value)}
                    onUpstreamChange={(value) => store.routeAddUpstreamUpdate(value)}
                    owners={snapshot.routeOwners}
                    tunnel={routeTunnel?.name ?? t().app.tunnels.theTunnel}
                />
            ) : null}
            {routeRemoval ? (
                <HappyAgentTunnelRouteRemoveDialog
                    {...(routeRemoval.step === "failed"
                        ? { error: routeRemoval.error.message }
                        : {})}
                    name={routeRemoval.name}
                    onClose={() => store.routeRemoveClose()}
                    onConfirm={() => store.routeRemove()}
                    removing={routeRemoval.step === "removing"}
                />
            ) : null}
        </>
    );
}

function modelsChangeProps(
    snapshot: HappyAgentTunnelsSnapshot,
): Pick<HappyAgentTunnelEndpoints, "modelsChange"> {
    const change = snapshot.routeModelsChange;
    if (!change) return {};
    return {
        modelsChange: {
            secretId: change.secretId,
            ...(change.step === "failed" ? { error: change.error.message } : {}),
        },
    };
}

/** The reader's tunnels as the custom provider dialog picks an endpoint from them. */
export function appTunnelEndpoints(
    snapshot: HappyAgentTunnelsSnapshot,
    store: HappyAgentTunnelsStore,
    /** Whose a new endpoint is: the provider's own scope. */
    owner: HappyAgentClusterSecretOwner,
): HappyAgentTunnelEndpoints {
    // One opened for the other owner is not this dialog's to show.
    const add = snapshot.modelRouteAdd?.owner === owner ? snapshot.modelRouteAdd : undefined;
    const tunnelAdd = snapshot.tunnelAdd;
    return {
        loading: snapshot.loading,
        ...(snapshot.error ? { error: snapshot.error.message } : {}),
        tunnels: snapshot.tunnels.map((tunnel) => tunnelRow(tunnel)),
        tunnelsAddable: snapshot.access === "manage",
        endpointsAddable: snapshot.routeOwners.includes(owner),
        ...modelsChangeProps(snapshot),
        ...(add
            ? {
                  endpointAdd: {
                      tunnelId: add.tunnelId,
                      owner: add.owner,
                      ...add.draft,
                      creating: add.step === "creating",
                      ...(add.step === "failed" ? { error: add.error.message } : {}),
                  },
              }
            : {}),
        ...(tunnelAdd
            ? {
                  tunnelAdd: {
                      stage: addStage(tunnelAdd),
                      ...(tunnelAdd.step === "shown" ? { join: joinView(tunnelAdd.match) } : {}),
                  },
              }
            : {}),
        onModelsAllow: (tunnelId, secretId) => store.routeModelsUpdate(tunnelId, secretId, true),
        onEndpointAdd: (tunnelId) => store.modelRouteAddOpen(tunnelId, owner),
        onEndpointAddClose: () => store.modelRouteAddClose(),
        onEndpointNameChange: (value) => store.modelRouteAddNameUpdate(value),
        onEndpointAddressChange: (value) => store.modelRouteAddAddressUpdate(value),
        onEndpointKeyChange: (value) => store.modelRouteAddKeyUpdate(value),
        onEndpointCreate: () => store.modelRouteCreate(owner),
        onTunnelAdd: () => store.tunnelAddOpen(),
        onTunnelAddClose: () => store.tunnelAddClose(),
        onTunnelNameChange: (value) => store.tunnelAddNameUpdate(value),
        onTunnelCreate: () => store.joinTokenCreate(),
        onTunnelJoinedConfirm: (tunnelId) => store.tunnelJoinedConfirm(tunnelId),
    };
}

function joinView(match: HappyAgentTunnelJoinMatch): HappyAgentTunnelJoinView {
    const row = (tunnel: HappyAgentTunnelJoined) => ({
        tunnelId: tunnel.tunnelId,
        name: tunnel.name,
        ...(tunnel.hostname === null ? {} : { hostname: tunnel.hostname }),
    });
    switch (match.state) {
        case "online":
            return { state: "online", tunnel: row(match.tunnel) };
        case "asking":
            return { state: "asking", tunnels: match.tunnels.map(row) };
        default:
            return { state: match.state };
    }
}

function addStage(add: HappyAgentTunnelAdd): HappyAgentTunnelAddStage {
    switch (add.step) {
        case "shown":
            return {
                step: "command",
                name: add.name,
                command: add.join.command,
                windowsCommand: add.join.windowsCommand,
                expires: expiresText(add.join.expiresAt),
            };
        case "failed":
            return { step: "naming", name: add.name, creating: false, error: add.error.message };
        case "naming":
        case "creating":
            return { step: "naming", name: add.name, creating: add.step === "creating" };
    }
}

const OS_NAMES: Readonly<Record<string, string>> = {
    macos: "macOS",
    darwin: "macOS",
    linux: "Linux",
    windows: "Windows",
};

function tunnelRow(tunnel: HappyAgentTunnel): HappyAgentTunnelRow {
    const info = tunnel.info;
    const platform = info
        ? [info.os ? (OS_NAMES[info.os] ?? info.os) : undefined, info.arch || undefined]
              .filter(Boolean)
              .join(" ")
        : "";
    const detail = info
        ? [
              info.hostname && info.hostname !== tunnel.name ? info.hostname : undefined,
              platform || undefined,
              info.version ? `happy-tunnel ${info.version}` : undefined,
          ]
              .filter(Boolean)
              .join(" · ")
        : "";
    const seen = tunnel.status === "online" ? undefined : seenText(tunnel.lastSeenAt);
    return {
        id: tunnel.id,
        name: tunnel.name,
        status: tunnel.status,
        ...(detail ? { detail } : {}),
        ...(seen ? { lastSeen: seen } : {}),
        ...(info?.hostname ? { hostname: info.hostname } : {}),
        ...(tunnel.createdBy.name === null ? {} : { addedBy: tunnel.createdBy.name }),
        allow: info?.allow ?? [],
        manage: tunnel.access.manage,
        use: tunnel.access.use,
        routes: tunnel.routes.map((route) => ({
            secretId: route.secretId,
            name: route.name,
            host: route.host,
            upstream: happyAgentTunnelUpstreamText(route.upstream),
            credential: route.credential,
            ...(route.owner ? { owner: route.owner } : {}),
            // A server from before models could go through a tunnel says none of this.
            ...(route.uses
                ? {
                      commands: route.uses.includes("egress"),
                      models: happyAgentTunnelRouteModels(route),
                      manage: route.access.manage,
                      use: route.access.use,
                  }
                : {}),
        })),
    };
}

function seenText(at: number | null): string {
    const words = t().app.tunnels;
    if (at === null || at <= 0) return words.neverConnected;
    const minutes = Math.round((Date.now() - at) / 60_000);
    if (minutes < 1) return words.seenJustNow;
    if (minutes < 60) return words.seenMinutesAgo({ count: minutes });
    const hours = Math.round(minutes / 60);
    if (hours < 24) return words.seenHoursAgo({ count: hours });
    return words.seenOn({ date: formatDate(at, { month: "short", day: "numeric" }) });
}

function expiresText(at: number): string {
    const minutes = Math.round((at - Date.now()) / 60_000);
    const words = t().app.time;
    if (minutes <= 0) return words.expired;
    if (minutes < 60) return words.expiresInMinutes({ count: minutes });
    const hours = Math.round(minutes / 60);
    if (hours < 48) return words.expiresInHours({ count: hours });
    return words.expiresOn({ date: formatDate(at, { month: "short", day: "numeric" }) });
}
