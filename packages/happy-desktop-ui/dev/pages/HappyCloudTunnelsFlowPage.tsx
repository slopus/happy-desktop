import type { ReactNode } from "react";
import {
    HappyAgentSettingsShell,
    HappyAgentTunnelAddDialog,
    HappyAgentTunnelRemoveDialog,
    HappyAgentTunnelRouteAddDialog,
    HappyAgentTunnelRouteRemoveDialog,
    HappyAgentTunnelsSettings,
    type HappyAgentTunnelRouteAddDialogProps,
    type HappyAgentTunnelRouteDraftView,
    type HappyAgentTunnelRow,
    type HappyAgentTunnelsSettingsProps,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-066";

const noop = () => undefined;

/**
 * An office network's tunnel with four routes, for agents' commands, for models
 * and for both, and one from a server that doesn't say; a
 * staging tunnel that is offline and has none yet.
 */
const tunnels: readonly HappyAgentTunnelRow[] = [
    {
        id: "t1",
        name: "Office network",
        status: "online",
        detail: "gw-01.acme.internal · Linux x86_64 · happy-tunnel 0.3.1",
        allow: ["127.0.0.1", "10.0.0.0/8:443", "10.20.0.5:3000"],
        routes: [
            {
                secretId: "s1",
                name: "Grafana",
                host: "grafana.internal",
                upstream: "http://10.20.0.5:3000",
                credential: false,
                commands: true,
                models: false,
                manage: true,
                use: true,
            },
            {
                secretId: "s3",
                name: "Shared vLLM",
                host: "shared-vllm.tunnel",
                upstream: "http://10.20.0.9:8000",
                credential: true,
                commands: true,
                models: true,
                manage: true,
                use: true,
            },
            {
                secretId: "s4",
                name: "Ollama",
                host: "ollama.tunnel",
                upstream: "http://127.0.0.1:11434",
                credential: false,
                commands: false,
                models: true,
                manage: true,
                use: true,
            },
            {
                secretId: "s2",
                name: "Internal billing API",
                host: "billing-api.acme.internal",
                upstream: "https://10.0.4.12:443",
                credential: true,
            },
        ],
        manage: true,
        use: true,
    },
    {
        id: "t2",
        name: "Staging VPC",
        status: "offline",
        detail: "ip-172-31-8-4 · Linux aarch64 · happy-tunnel 0.3.0",
        lastSeen: "Last seen 3 h ago",
        allow: [],
        routes: [],
        manage: true,
        use: true,
    },
];

/** The same tunnels for a reader the policies let see but not change, or use. */
const viewed: readonly HappyAgentTunnelRow[] = tunnels.map((tunnel) => ({
    ...tunnel,
    manage: false,
    routes: tunnel.routes.map((route) => (route.manage ? { ...route, manage: false } : route)),
    use: tunnel.id === "t1",
}));

/** The window Happy opens at, and its minimum. */
const WINDOWS = [
    { width: 1100, height: 760 },
    { width: 720, height: 640 },
] as const;

/** One screen of the settings window on Tunnels, at both review window sizes. */
function Screen(props: { number: string; screen: string; detail: string; children: ReactNode }) {
    return WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={props.detail}
            key={window.width}
            label={`Settings — Tunnels, ${String(window.width)} × ${String(window.height)}`}
            number={props.number}
            screen={`${props.screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            {/* The overlay is fixed; the transform keeps a dialog inside its screen. */}
            <div style={{ display: "flex", transform: "translateZ(0)" }}>
                <HappyAgentSettingsShell
                    activeCategoryId="tunnels"
                    categories={HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES}
                    description="The networks agents reach through happy-tunnel"
                    onCategorySelect={noop}
                    onClose={noop}
                    title="Tunnels"
                >
                    {props.children}
                </HappyAgentSettingsShell>
            </div>
        </FullScreenSpecimen>
    ));
}

function List(props: Partial<HappyAgentTunnelsSettingsProps>) {
    return (
        <HappyAgentTunnelsSettings
            add
            loading={false}
            onRouteAdd={noop}
            onRouteModelsChange={noop}
            onRouteOpen={noop}
            onRouteRemove={noop}
            onTunnelAdd={noop}
            onTunnelRemove={noop}
            onTunnelClose={noop}
            onTunnelNameChange={noop}
            onTunnelNameSave={noop}
            routes
            tunnels={tunnels}
            {...props}
        />
    );
}

const draft: HappyAgentTunnelRouteDraftView = {
    name: "Grafana",
    host: "grafana.internal",
    upstream: "http://10.20.0.5:3000",
    credential: false,
    headerName: "Authorization",
    headerPrefix: "Bearer ",
    headerValue: "",
    owner: "team",
};

function RouteAdd(props: Partial<HappyAgentTunnelRouteAddDialogProps>) {
    return (
        <HappyAgentTunnelRouteAddDialog
            creating={false}
            draft={draft}
            onClose={noop}
            onCreate={noop}
            onCredentialChange={noop}
            onHeaderNameChange={noop}
            onHeaderPrefixChange={noop}
            onHeaderValueChange={noop}
            onHostChange={noop}
            onNameChange={noop}
            onOwnerChange={noop}
            onUpstreamChange={noop}
            owners={["team", "me"]}
            tunnel="Office network"
            {...props}
        />
    );
}

const COMMAND =
    "curl -fsSL https://acme.happy-clusters.com/tunnel/install.sh | sudo HAPPY_JOIN_URL='https://acme.happy-clusters.com' HAPPY_JOIN_TOKEN='eyJhbGciOiJFZERTQSJ9.eyJzdWIiOiJ0dW5uZWwifQ.c2ln' sh";

const WINDOWS_COMMAND =
    "$env:HAPPY_JOIN_URL='https://acme.happy-clusters.com'; $env:HAPPY_JOIN_TOKEN='eyJhbGciOiJFZERTQSJ9.eyJzdWIiOiJ0dW5uZWwifQ.c2ln'; irm https://acme.happy-clusters.com/tunnel/install.ps1 | iex";

export function HappyCloudTunnelsFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A Happy Cloud server's tunnels: each happy-tunnel machine that dials out from another network, whether it is connected, its own allow rules and its endpoints, adding one with a one-time join command, renaming and revoking it, and adding and removing endpoints."
            title="Happy Cloud tunnels flow"
            width={WINDOWS[0].width + 96}
        >
            <Screen detail="no tunnels yet" number="01" screen="01-empty">
                <List tunnels={[]} />
            </Screen>
            <Screen detail="no tunnels, for a viewer" number="02" screen="02-empty-viewer">
                <List add={false} tunnels={[]} />
            </Screen>
            <Screen detail="the tunnels" number="03" screen="03-list">
                <List />
            </Screen>
            <Screen detail="tunnels, for a viewer" number="04" screen="04-viewer">
                <List add={false} routes={false} tunnels={viewed} />
            </Screen>
            <Screen detail="naming a new tunnel" number="05" screen="05-add">
                <List />
                <HappyAgentTunnelAddDialog
                    onClose={noop}
                    onCreate={noop}
                    onNameChange={noop}
                    onPoliciesOpen={noop}
                    stage={{ step: "naming", name: "Office network", creating: false }}
                />
            </Screen>
            <Screen detail="the join command" number="06" screen="06-command">
                <List />
                <HappyAgentTunnelAddDialog
                    join={{ state: "waiting" }}
                    onClose={noop}
                    onCreate={noop}
                    onNameChange={noop}
                    stage={{
                        step: "command",
                        name: "Office network",
                        command: COMMAND,
                        windowsCommand: WINDOWS_COMMAND,
                        expires: "Expires in 1 hour",
                    }}
                />
            </Screen>
            <Screen
                detail="one tunnel, on General, its name being changed"
                number="07"
                screen="07-rename"
            >
                <List
                    initialOpen={{ tunnelId: "t1" }}
                    rename={{ tunnelId: "t1", name: "Berlin office", saving: false }}
                />
            </Screen>
            <Screen detail="one tunnel, on Endpoints" number="07a" screen="07a-routes">
                <List initialOpen={{ tunnelId: "t1", section: "routes" }} />
            </Screen>
            <Screen
                detail="a tunnel with no endpoints, for a viewer who can't use it"
                number="07b"
                screen="07b-routes-viewer"
            >
                <List
                    add={false}
                    initialOpen={{ tunnelId: "t2", section: "routes" }}
                    routes={false}
                    tunnels={viewed}
                />
            </Screen>
            <Screen detail="revoking a tunnel" number="08" screen="08-revoke">
                <List />
                <HappyAgentTunnelRemoveDialog
                    name="Staging VPC"
                    onClose={noop}
                    onConfirm={noop}
                    removing={false}
                />
            </Screen>
            <Screen detail="adding an endpoint without a credential" number="09" screen="09-route">
                <List />
                <RouteAdd />
            </Screen>
            <Screen
                detail="adding an endpoint with a header credential"
                number="10"
                screen="10-route-credential"
            >
                <List />
                <RouteAdd
                    draft={{
                        ...draft,
                        name: "Internal billing API",
                        host: "billing-api.acme.internal",
                        upstream: "https://10.0.4.12",
                        credential: true,
                        headerValue: "sk_live_0123456789abcdef",
                    }}
                    error="The credential's value is 16 to 4,096 characters."
                    owners={["me"]}
                />
            </Screen>
            <Screen detail="removing an endpoint" number="11" screen="11-route-remove">
                <List />
                <HappyAgentTunnelRouteRemoveDialog
                    error="Happy couldn't connect. Check your internet connection and try again."
                    name="grafana.internal"
                    onClose={noop}
                    onConfirm={noop}
                    removing={false}
                />
            </Screen>
            <Screen
                detail="letting models use an endpoint was refused"
                number="12"
                screen="12-models-refused"
            >
                <List
                    initialOpen={{ tunnelId: "t1", section: "routes" }}
                    modelsChange={{
                        secretId: "s1",
                        error: "The endpoint was changed in the meantime. Try again.",
                    }}
                />
            </Screen>
        </ComponentPage>
    );
}
