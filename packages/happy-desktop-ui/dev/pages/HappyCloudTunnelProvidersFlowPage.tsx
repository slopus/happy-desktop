import type { ReactNode } from "react";
import {
    HappyAgentCustomProviderDialog,
    HappyAgentSettingsShell,
    type HappyAgentCustomProviderDialogProps,
    type HappyAgentCustomProviderValues,
    type HappyAgentTunnelEndpoints,
    type HappyAgentTunnelRow,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-078";

const noop = () => undefined;

const endpoint = { credential: false, commands: false, models: true, manage: true, use: true };

/** A home tunnel with a model server, a lab whose machine is off, and an office that has no endpoint. */
const tunnels: readonly HappyAgentTunnelRow[] = [
    {
        id: "t1",
        name: "Home server",
        status: "online",
        hostname: "mini.lan",
        addedBy: "Ada Park",
        allow: ["127.0.0.1", "::1", "localhost"],
        manage: true,
        use: true,
        routes: [
            {
                ...endpoint,
                secretId: "s1",
                name: "Ollama",
                host: "ollama.tunnel",
                upstream: "http://127.0.0.1:11434",
                owner: "me",
            },
            {
                ...endpoint,
                secretId: "s2",
                name: "Internal wiki",
                host: "wiki.internal",
                upstream: "http://127.0.0.1:8080",
                owner: "me",
                commands: true,
                models: false,
            },
        ],
    },
    {
        id: "t3",
        name: "Office network",
        status: "online",
        // The server doesn't name who added it.
        hostname: "gateway-01.office.example.com",
        allow: ["10.0.0.0/8:443"],
        manage: true,
        use: true,
        routes: [],
    },
    {
        id: "t2",
        name: "Lab",
        status: "offline",
        hostname: "bench-02.lan",
        addedBy: "Sam Rivera",
        lastSeen: "Last seen 3 h ago",
        allow: ["10.20.0.0/16"],
        manage: false,
        use: true,
        routes: [
            {
                ...endpoint,
                secretId: "s3",
                name: "Shared vLLM",
                host: "shared-vllm.tunnel",
                upstream: "http://10.20.0.9:8000",
                owner: "team",
                credential: true,
            },
            {
                ...endpoint,
                secretId: "s4",
                name: "Build cache",
                host: "cache.internal",
                upstream: "http://10.20.0.4:9000",
                owner: "team",
                commands: true,
                models: false,
                manage: false,
            },
        ],
    },
];

const endpoints: HappyAgentTunnelEndpoints = {
    loading: false,
    tunnels,
    tunnelsAddable: true,
    endpointsAddable: true,
    onModelsAllow: () => Promise.resolve(true),
    onEndpointAdd: noop,
    onEndpointAddClose: noop,
    onEndpointNameChange: noop,
    onEndpointAddressChange: noop,
    onEndpointKeyChange: noop,
    onEndpointCreate: () => Promise.resolve(undefined),
    onTunnelAdd: noop,
    onTunnelAddClose: noop,
    onTunnelNameChange: noop,
    onTunnelCreate: noop,
    onTunnelJoinedConfirm: noop,
};

/** The same with one endpoint changed, as the server lists it a moment later. */
function endpointsWith(
    secretId: string,
    change: Partial<HappyAgentTunnelRow["routes"][number]>,
): HappyAgentTunnelEndpoints {
    return {
        ...endpoints,
        tunnels: tunnels.map((tunnel) => ({
            ...tunnel,
            routes: tunnel.routes.map((route) =>
                route.secretId === secretId ? { ...route, ...change } : route,
            ),
        })),
    };
}

const model = { images: false, efforts: [] } as const;

/** Home Ollama, saved with one model. */
const values: HappyAgentCustomProviderValues = {
    providerId: "private_home",
    name: "Home Ollama",
    baseUrl: null,
    tunnelRoute: { secretId: "s1", path: "/v1" },
    protocol: "openai_chat",
    promptCacheKey: false,
    models: [{ ...model, id: "qwen3:8b", name: "Qwen3 8B", contextWindow: 32768 }],
};

/** The same provider at a public address, with a key of its own. */
const publicValues: HappyAgentCustomProviderValues = {
    ...values,
    baseUrl: "https://llm.example.com/v1",
    tunnelRoute: null,
};

/** A new provider with nothing filled in but where its server is. */
const blank: HappyAgentCustomProviderValues = {
    ...values,
    providerId: "",
    name: "",
    tunnelRoute: { secretId: "", path: "/v1" },
    models: [{ ...model, id: "", name: "", contextWindow: null }],
};

const listed: HappyAgentCustomProviderDialogProps["endpointModels"] = {
    status: "loaded",
    models: [{ id: "gemma3:12b" }, { id: "llama3.1:8b" }, { id: "qwen3:8b" }],
};

/** The window Happy opens at, and its minimum. */
const WINDOWS = [
    { width: 1280, height: 800 },
    { width: 760, height: 670 },
] as const;

const COMMAND =
    "curl -fsSL https://acme.example.com/tunnel/install.sh | sudo HAPPY_JOIN_URL='https://acme.example.com' HAPPY_JOIN_TOKEN='example-join-token' sh";
const WINDOWS_COMMAND =
    "$env:HAPPY_JOIN_URL='https://acme.example.com'; $env:HAPPY_JOIN_TOKEN='example-join-token'; irm https://acme.example.com/tunnel/install.ps1 | iex";

/** The dialog over Settings › Inference, at both review window sizes. */
function Screen(
    props: Partial<HappyAgentCustomProviderDialogProps> & {
        readonly number: string;
        readonly screen: string;
        readonly detail: string;
    },
): ReactNode {
    const { number, screen, detail, ...dialog } = props;
    return WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={detail}
            key={window.width}
            label={`Custom provider through a tunnel, ${String(window.width)} × ${String(window.height)}`}
            number={number}
            screen={`${screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            {/* The overlay is fixed; the transform keeps a dialog inside its screen. */}
            <div style={{ display: "flex", transform: "translateZ(0)" }}>
                <HappyAgentSettingsShell
                    activeCategoryId="providers"
                    categories={HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES}
                    description="The models agents run on, and the accounts behind them"
                    onCategorySelect={noop}
                    onClose={noop}
                    title="Inference"
                >
                    <HappyAgentCustomProviderDialog
                        loading={false}
                        onClose={noop}
                        onModelsLoad={noop}
                        onSave={noop}
                        onTunnelModelsLoad={noop}
                        removing={false}
                        saving={false}
                        scope="private"
                        tunnelEndpoints={endpoints}
                        {...dialog}
                    />
                </HappyAgentSettingsShell>
            </div>
        </FullScreenSpecimen>
    ));
}

const editing = {
    providerId: "private_home",
    values,
    onRemove: noop,
    onTest: noop,
    onTestClose: noop,
} as const;

export function HappyCloudTunnelProvidersFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A custom provider whose model server is on a private network: choosing that it goes through a tunnel, picking the endpoint or adding one, adding a first tunnel, its models with their context windows, the test of the saved provider, and editing it later."
            title="Happy Cloud tunnel providers flow"
            width={WINDOWS[0].width + 96}
        >
            <Screen detail="where the server is" number="01" screen="01-where" />
            <Screen
                detail="picking an endpoint, online tunnels first"
                number="02"
                screen="02-picker"
                values={blank}
            />
            <Screen
                detail="a team provider, which takes no personal endpoint"
                number="03"
                scope="team"
                screen="03-picker-team"
                values={blank}
            />
            <Screen
                detail="reading the tunnels"
                number="04"
                screen="04-reading"
                tunnelEndpoints={{ ...endpoints, loading: true, tunnels: [] }}
                values={blank}
            />
            <Screen
                detail="no tunnel yet"
                number="05"
                screen="05-no-tunnel"
                tunnelEndpoints={{ ...endpoints, tunnels: [] }}
                values={blank}
            />
            <Screen
                detail="no tunnel, for someone who may not add one"
                number="06"
                screen="06-no-tunnel-viewer"
                tunnelEndpoints={{ ...endpoints, tunnels: [], tunnelsAddable: false }}
                values={blank}
            />
            <Screen
                detail="the join command, waiting for the tunnel"
                number="07"
                screen="07-tunnel-waiting"
                tunnelEndpoints={{
                    ...endpoints,
                    tunnels: [],
                    tunnelAdd: {
                        stage: {
                            step: "command",
                            name: "Home server",
                            command: COMMAND,
                            windowsCommand: WINDOWS_COMMAND,
                            expires: "Expires in 1 hour",
                        },
                        join: { state: "waiting" },
                    },
                }}
                values={blank}
            />
            <Screen
                detail="the tunnel has connected"
                number="08"
                screen="08-tunnel-joined"
                tunnelEndpoints={{
                    ...endpoints,
                    tunnelAdd: {
                        stage: {
                            step: "command",
                            name: "Home server",
                            command: COMMAND,
                            windowsCommand: WINDOWS_COMMAND,
                            expires: "Expires in 1 hour",
                        },
                        join: {
                            state: "online",
                            tunnel: { tunnelId: "t1", name: "Home server", hostname: "mini.lan" },
                        },
                    },
                }}
                values={blank}
            />
            <Screen
                detail="adding an endpoint"
                number="09"
                screen="09-endpoint-add"
                tunnelEndpoints={{
                    ...endpoints,
                    endpointAdd: {
                        tunnelId: "t1",
                        owner: "me",
                        name: "Ollama",
                        address: "http://127.0.0.1:11434/v1",
                        key: "",
                        creating: false,
                    },
                }}
                values={blank}
            />
            <Screen
                detail="an address the tunnel may not allow, and a key too short"
                number="10"
                screen="10-endpoint-unclear"
                tunnelEndpoints={{
                    ...endpoints,
                    endpointAdd: {
                        tunnelId: "t1",
                        owner: "me",
                        name: "vLLM",
                        address: "http://10.0.0.5:8000",
                        key: "short-key",
                        creating: false,
                        error: "Keys shorter than 16 characters cannot be used, because Happy could not safely remove them from replies.",
                    },
                }}
                values={blank}
            />
            <Screen
                detail="asking the server for its models"
                endpointModels={{ status: "loading" }}
                number="11"
                screen="11-models-asking"
                values={{ ...blank, name: "Home Ollama", tunnelRoute: values.tunnelRoute ?? null }}
            />
            <Screen
                detail="its models, with no context windows"
                endpointModels={listed}
                number="12"
                screen="12-models"
                values={{ ...values, providerId: "" }}
            />
            <Screen
                detail="the list was refused, so they are typed"
                endpointModels={{
                    status: "failed",
                    message:
                        "Nothing answers at 127.0.0.1:11434 on the tunnel's machine. Check that the model server is running.",
                }}
                number="13"
                screen="13-models-failed"
                values={{ ...values, providerId: "" }}
            />
            <Screen
                {...editing}
                detail="the test waits for the model"
                number="14"
                screen="14-testing"
                test={{ status: "testing" }}
            />
            <Screen
                {...editing}
                detail="the test passed"
                number="15"
                screen="15-test-passed"
                test={{ status: "passed", modelId: "qwen3:8b" }}
            />
            <Screen
                {...editing}
                detail="the test failed"
                number="16"
                screen="16-test-failed"
                test={{
                    status: "failed",
                    message:
                        'The tunnel "Home server" is offline. Start its machine and try again.',
                }}
            />
            <Screen
                {...editing}
                detail="editing it, ready"
                endpointModels={listed}
                number="17"
                screen="17-edit-ready"
            />
            <Screen
                {...editing}
                detail="editing it after models were turned off for its endpoint"
                number="18"
                screen="18-edit-models-off"
                tunnelEndpoints={endpointsWith("s1", { commands: true, models: false })}
            />
            <Screen
                {...editing}
                detail="editing it after its endpoint was removed"
                number="19"
                screen="19-edit-unavailable"
                tunnelEndpoints={{ ...endpoints, tunnels: tunnels.slice(1) }}
                values={{
                    ...values,
                    tunnelRoute: { secretId: "gone", path: "/v1", unavailable: true },
                }}
            />
            <Screen
                {...editing}
                detail="editing one at a public address; choosing the tunnel says its key goes"
                endpointModels={listed}
                number="20"
                keySaved
                screen="20-edit-public"
                values={publicValues}
            />
            <Screen
                {...editing}
                detail="somebody else changed it before it was saved"
                endpointModels={listed}
                error="This provider has changed since you opened it, so nothing was saved. What you typed is still here, and saving now replaces what is stored."
                number="21"
                screen="21-edit-conflict"
            />
            <Screen
                detail="an older server can't say which new tunnel is this one, so the person does"
                number="22"
                screen="22-tunnel-asking"
                tunnelEndpoints={{
                    ...endpoints,
                    tunnelAdd: {
                        stage: {
                            step: "command",
                            name: "Home server",
                            command: COMMAND,
                            windowsCommand: null,
                            expires: "Expires in 1 hour",
                        },
                        join: {
                            state: "asking",
                            tunnels: [
                                { tunnelId: "t1", name: "Home server", hostname: "mini.lan" },
                                { tunnelId: "t2", name: "Lab", hostname: "bench-02.lan" },
                            ],
                        },
                    },
                }}
                values={blank}
            />
            <Screen
                {...editing}
                detail="somebody else moved it to a tunnel before it was saved"
                error="This provider was moved to the endpoint Ollama on the tunnel Home server after you opened it, so nothing was saved. What you typed is still here, and saving now replaces that."
                number="23"
                screen="23-edit-moved"
                // Its form was opened at this address: press "Public address" to see it as left.
                values={{ ...values, baseUrl: "https://llm.example.com/v1" }}
            />
            <Screen
                detail="a new team provider whose ID is taken"
                error="The ID home-ollama is already taken, so nothing was saved. Choose another ID."
                number="24"
                scope="team"
                screen="24-id-taken"
                values={{ ...publicValues, providerId: "home-ollama" }}
            />
            <Screen
                detail="an endpoint a policy may keep the reader, though not their agents, from using"
                number="25"
                screen="25-policy"
                tunnelEndpoints={endpointsWith("s1", { use: false })}
                values={blank}
            />
        </ComponentPage>
    );
}
