import { formatDate, t } from "happy-desktop-i18n";
import {
    type HappyAgentPoliciesSnapshot,
    type HappyAgentTunnel,
    type HappyAgentTunnelAdd,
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
}) {
    const { snapshot, store } = props;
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
                    stage={addStage(add)}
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
        allow: info?.allow ?? [],
        manage: tunnel.access.manage,
        use: tunnel.access.use,
        routes: tunnel.routes.map((route) => ({
            secretId: route.secretId,
            name: route.name,
            host: route.host,
            upstream: `${route.upstream.scheme}://${hostText(route.upstream.host)}:${String(route.upstream.port)}`,
            credential: route.credential,
        })),
    };
}

/** An IPv6 literal is bracketed when a port follows it. */
function hostText(host: string): string {
    return host.includes(":") ? `[${host}]` : host;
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
