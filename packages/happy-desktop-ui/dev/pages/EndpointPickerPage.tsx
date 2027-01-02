import { useState, type ReactNode } from "react";
import {
    UserError,
    type HappyAgentPlugin,
    type HappyAgentPluginCurrentSnapshot,
    type HappyAgentPluginCurrentStore,
    type HappyAgentPluginEndpoint,
    type HappyAgentPluginEndpointsSnapshot,
    type HappyAgentPluginEndpointsStore,
    type HappyAgentPluginInstallation,
} from "happy-desktop-state";
import {
    EndpointPicker,
    type EndpointPickerChoices,
    type EndpointPickerOption,
} from "../../src/EndpointPicker";
import type { HappyAgentPluginSetupOutcome } from "../../src/pages/plugins/HappyAgentPluginPage";
import { PluginConfigureDialog } from "../../src/pages/plugins/PluginConfigureDialog";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { githubInstallation, githubPlugin } from "./pluginStoreFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-427";

const OPTIONS: readonly EndpointPickerOption[] = [
    {
        id: "office",
        name: "Office Prometheus",
        address: "prometheus.tunnel",
        route: { tunnel: "Office", online: true },
    },
    { id: "public", name: "Public metrics", address: "metrics.example.com", route: "direct" },
    {
        id: "lab",
        name: "Lab Prometheus",
        address: "lab.tunnel:9090",
        route: { tunnel: "Lab", online: false },
    },
    {
        id: "mine",
        name: "My homelab",
        address: "home.example.net",
        route: "direct",
        refusal: "It's only yours, and this plugin is the team's",
    },
];
const ready: EndpointPickerChoices = { status: "ready", options: OPTIONS };
const many: EndpointPickerChoices = {
    status: "ready",
    options: Array.from({ length: 40 }, (_, index) => ({
        ...OPTIONS[index % 3]!,
        id: `many-${String(index)}`,
        name: `Cluster ${String(index + 1)} Prometheus`,
        address: `prometheus-${String(index + 1)}.tunnel`,
    })),
};

const HINT = "The endpoint secret or tunnel route your Prometheus is reached through.";
const noop = () => undefined;

function Field(props: {
    readonly choices: EndpointPickerChoices;
    readonly value?: string;
    readonly size?: "small" | "medium";
    readonly error?: string;
    readonly disabled?: boolean;
}) {
    const [value, setValue] = useState(props.value ?? "");
    return (
        <div style={{ display: "flex", width: 480 }}>
            <EndpointPicker
                choices={props.choices}
                hint={HINT}
                label="Endpoint"
                onSecretsOpen={noop}
                onTunnelsOpen={noop}
                onValueChange={setValue}
                required
                value={value}
                {...(props.size ? { size: props.size } : {})}
                {...(props.error ? { error: props.error } : {})}
                {...(props.disabled ? { disabled: true } : {})}
            />
        </div>
    );
}

const prometheus: HappyAgentPlugin = {
    ...githubPlugin,
    id: "prometheus",
    name: "Prometheus",
    image: null,
    authMethods: [
        {
            type: "fields",
            id: "endpoint",
            label: "Endpoint",
            fields: [
                {
                    key: "secret_id",
                    label: "Endpoint",
                    help: HINT,
                    required: true,
                    secret: false,
                    multiline: false,
                    kind: "endpoint",
                },
                {
                    key: "base_path",
                    label: "Base path",
                    help: "Only when Prometheus is served under a path, such as /prometheus.",
                    required: false,
                    secret: false,
                    multiline: false,
                },
            ],
        },
    ],
    store: null,
};
const installation: HappyAgentPluginInstallation = {
    ...githubInstallation,
    id: "prometheus-1",
    pluginId: "prometheus",
    name: "Prometheus",
    image: null,
    authMethod: "endpoint",
    status: "methodUnavailable",
    defaultTools: null,
    defaultToolGroups: [],
};
const office: HappyAgentPluginEndpoint = {
    secretId: "office",
    name: "Office Prometheus",
    host: "prometheus.tunnel",
    port: 443,
    owner: "team",
    tunnel: { id: "t-office", name: "Office", online: true },
    unusable: null,
};

function storeOf(snapshot: HappyAgentPluginEndpointsSnapshot): HappyAgentPluginEndpointsStore {
    return {
        get: () => snapshot,
        subscribe: () => noop,
        endpointsRead: noop,
        [Symbol.dispose]: noop,
    };
}
const offered = storeOf({
    status: "ready",
    endpoints: [office],
});
const failed = storeOf({
    status: "failed",
    error: new UserError("The server did not answer."),
});

const now: HappyAgentPluginCurrentSnapshot = {
    loading: false,
    endpoints: new Map([["secret_id", "office"]]),
    values: new Map([["base_path", "/prometheus"]]),
};
const current: HappyAgentPluginCurrentStore = {
    get: () => now,
    subscribe: () => noop,
    currentRead: noop,
    [Symbol.dispose]: noop,
};

const settle = () => Promise.resolve();

/** The setup dialog, its window-fixed overlay held inside its specimen. */
function Dialog(props: {
    readonly mode: ThemeMode;
    readonly store: HappyAgentPluginEndpointsStore;
}): ReactNode {
    return (
        <ThemeScope mode={props.mode}>
            <div style={{ width: "100%", height: "100%", transform: "translateZ(0)" }}>
                <PluginConfigureDialog
                    formSource={{
                        endpoints: () => props.store,
                        current: () => current,
                        onSecretsOpen: noop,
                        onTunnelsOpen: noop,
                    }}
                    installation={installation}
                    manage
                    onClose={noop}
                    onConfigure={(): Promise<HappyAgentPluginSetupOutcome> =>
                        Promise.resolve({
                            message: "Prometheus did not answer.",
                            fields: new Map([["secret_id", "The tunnel Office is offline."]]),
                        })
                    }
                    onConnect={settle}
                    onDisconnect={settle}
                    plugin={prometheus}
                />
            </div>
        </ThemeScope>
    );
}

export function EndpointPickerPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A plugin form's endpoint, picked from the reader's endpoint secrets and tunnel routes. Press a field to open its list; one over eight rows is searched."
            title="Endpoint picker"
        >
            <div className="specimen-grid specimen-grid--wide">
                <Specimen detail="36px well" label="Nothing picked" number="01" stage="surface">
                    <Field choices={ready} />
                </Specimen>
                <Specimen detail="Online" label="Through a tunnel" number="02" stage="surface">
                    <Field choices={ready} value="office" />
                </Specimen>
                <Specimen detail="Still pickable" label="Offline" number="03" stage="surface">
                    <Field choices={ready} value="lab" />
                </Specimen>
                <Specimen detail="28px well" label="Direct, small" number="04" stage="surface">
                    <Field choices={ready} size="small" value="public" />
                </Specimen>
                <Specimen detail="Over the hint" label="Refused" number="05" stage="surface">
                    <Field
                        choices={ready}
                        error="Prometheus did not answer at this endpoint."
                        value="office"
                    />
                </Specimen>
                <Specimen detail="Deleted elsewhere" label="Gone" number="06" stage="surface">
                    <Field choices={ready} value="deleted" />
                </Specimen>
                <Specimen detail="Same height" label="Loading" number="07" stage="surface">
                    <Field choices={{ status: "loading" }} />
                </Specimen>
                <Specimen detail="Try again" label="Failed" number="08" stage="surface">
                    <Field
                        choices={{
                            status: "failed",
                            message: "The server did not answer.",
                            onRetry: noop,
                        }}
                    />
                </Specimen>
                <Specimen detail="Says where to add" label="Empty" number="09" stage="surface">
                    <Field choices={{ status: "ready", options: [] }} />
                </Specimen>
                <Specimen detail="Searched" label="Forty endpoints" number="10" stage="surface">
                    <Field choices={many} />
                </Specimen>
                <Specimen detail="While saving" label="Disabled" number="11" stage="surface">
                    <Field choices={ready} disabled value="office" />
                </Specimen>
            </div>
            <FullScreenSpecimen
                detail="Set up again: the endpoint and the base path in use are filled in. Save answers with a refusal under the field."
                label="Setup dialog"
                number="S1"
                screen="s1-setup-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <Dialog mode="light" store={offered} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The list could not be read."
                label="Setup dialog, failed, dark"
                number="S2"
                screen="s2-setup-failed-dark-1100x760"
                window={{ width: 1100, height: 760 }}
            >
                <Dialog mode="dark" store={failed} />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
