import { useSyncExternalStore } from "react";
import type {
    HappyAgentPluginAuthField,
    HappyAgentPluginAuthMethod,
    HappyAgentPluginCurrentSnapshot,
    HappyAgentPluginCurrentStore,
    HappyAgentPluginEndpoint,
    HappyAgentPluginEndpointReason,
    HappyAgentPluginEndpointsSnapshot,
    HappyAgentPluginEndpointsStore,
    HappyAgentPluginInstallation,
    HappyAgentPluginOwner,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import {
    EndpointPicker,
    type EndpointPickerChoices,
    type EndpointPickerOption,
} from "../../EndpointPicker";

/** Where a plugin's form reads what it offers and what it is filled in with now. */
export interface HappyAgentPluginFormSource {
    /** The endpoints to pick from, for the team's installation or the reader's own. */
    readonly endpoints: (owner: HappyAgentPluginOwner) => HappyAgentPluginEndpointsStore;
    /** What one installation is set up with. */
    readonly current: (installationId: string) => HappyAgentPluginCurrentStore;
    /** Opens Settings › Tunnels, where a route is added; absent where there is no such page. */
    readonly onTunnelsOpen?: () => void;
    /** Opens Settings › Secrets, where an endpoint secret is added; absent where there is none. */
    readonly onSecretsOpen?: () => void;
}

const UNSUPPORTED: HappyAgentPluginEndpointsSnapshot = { status: "unsupported" };
const UNKNOWN: HappyAgentPluginCurrentSnapshot = {
    loading: false,
    endpoints: new Map(),
    values: new Map(),
};
const unwatched = () => () => undefined;
const unsupported = () => UNSUPPORTED;
const unknown = () => UNKNOWN;

/** The endpoints a form offers, read while it is on screen; absent, it asks for a host in words. */
export function usePluginEndpoints(
    store: HappyAgentPluginEndpointsStore | undefined,
): HappyAgentPluginEndpointsSnapshot {
    return useSyncExternalStore(
        store?.subscribe ?? unwatched,
        store?.get ?? unsupported,
        store?.get ?? unsupported,
    );
}

/** A fields method's form: what each field shows, and what saving it sends. */
export interface PluginForm {
    readonly endpoints: HappyAgentPluginEndpointsSnapshot;
    /** What each field shows: what the person put there, else what is in use now. */
    readonly shown: ReadonlyMap<string, string>;
    /** What saving sends: what is shown, without an endpoint that can't be picked any more. */
    readonly submitted: ReadonlyMap<string, string>;
    /** A required field is empty. */
    readonly missing: boolean;
    /** What is in use now is still being read, so saving could wipe it. */
    readonly waiting: boolean;
    /** An endpoint is all that is missing. */
    readonly endpointMissing: boolean;
    /** The form is one endpoint to pick, so nothing of it is pasted. */
    readonly picksOnly: boolean;
    /** It has an endpoint, which a connected installation may change on its own. */
    readonly hasEndpoint: boolean;
    readonly onEndpointsRead: () => void;
}

/** Reads what a method's form needs while `open`, over what the person typed in it. */
export function usePluginForm(input: {
    readonly source: HappyAgentPluginFormSource | undefined;
    readonly installation: HappyAgentPluginInstallation;
    readonly method: HappyAgentPluginAuthMethod | undefined;
    /** The form is on screen, rather than what it set up. */
    readonly open: boolean;
    readonly typed: ReadonlyMap<string, string>;
}): PluginForm {
    const { installation, method, source, typed } = input;
    const fields = method?.type === "fields" ? method.fields : [];
    const endpointsStore =
        input.open && fields.some((field) => field.kind === "endpoint")
            ? source?.endpoints(installation.owner)
            : undefined;
    const endpoints = usePluginEndpoints(endpointsStore);
    const currentStore = fields.length > 0 ? source?.current(installation.id) : undefined;
    const current = useSyncExternalStore(
        currentStore?.subscribe ?? unwatched,
        currentStore?.get ?? unknown,
        currentStore?.get ?? unknown,
    );
    // Another method's form starts blank: the texts told are the installation's own method's.
    const own = method !== undefined && installation.authMethod === method.id;
    const shown = new Map<string, string>();
    const submitted = new Map<string, string>();
    for (const field of fields) {
        const picked = field.kind === "endpoint" && endpoints.status !== "unsupported";
        const listed = (id: string | undefined) =>
            endpoints.status === "ready"
                ? endpoints.endpoints.find((entry) => entry.secretId === id)
                : undefined;
        const inUse = picked
            ? listed(current.endpoints.get(field.key))?.secretId
            : own && !field.secret && field.kind !== "endpoint"
              ? current.values.get(field.key)
              : undefined;
        const value = typed.get(field.key) ?? inUse;
        if (value === undefined) continue;
        shown.set(field.key, value);
        if (!picked || listed(value)?.unusable === null) submitted.set(field.key, value);
    }
    const empty = fields.filter(
        (field) => field.required && !(submitted.get(field.key) ?? "").trim(),
    );
    return {
        endpoints,
        shown,
        submitted,
        endpointMissing:
            endpoints.status !== "unsupported" &&
            empty.length > 0 &&
            empty.every((field) => field.kind === "endpoint"),
        missing: empty.length > 0,
        waiting: own && current.loading,
        picksOnly:
            fields.length === 1 &&
            fields[0]?.kind === "endpoint" &&
            endpoints.status !== "unsupported",
        hasEndpoint: fields.some((field) => field.kind === "endpoint"),
        onEndpointsRead: () => endpointsStore?.endpointsRead(),
    };
}

function refusalOf(reason: HappyAgentPluginEndpointReason): string {
    const words = t().content.plugins.endpoint;
    switch (reason) {
        case "personal":
            return words.personal;
        case "severalHosts":
            return words.severalHosts;
        case "tunnelRemoved":
            return words.tunnelRemoved;
        case "other":
            return words.unusable;
    }
}

function optionOf(entry: HappyAgentPluginEndpoint): EndpointPickerOption {
    return {
        id: entry.secretId,
        name: entry.name,
        address: entry.port === 443 ? entry.host : `${entry.host}:${String(entry.port)}`,
        // A removed tunnel is neither online nor direct: its reason says it all.
        route:
            entry.unusable === "tunnelRemoved"
                ? null
                : entry.tunnel
                  ? { tunnel: entry.tunnel.name, online: entry.tunnel.online }
                  : "direct",
        ...(entry.unusable === null ? {} : { refusal: refusalOf(entry.unusable) }),
    };
}

/** A plugin form's endpoint field, over what the server offers. */
export function PluginEndpointField(props: {
    readonly field: HappyAgentPluginAuthField;
    readonly endpoints: Exclude<
        HappyAgentPluginEndpointsSnapshot,
        { readonly status: "unsupported" }
    >;
    readonly value: string;
    readonly onValueChange: (value: string) => void;
    readonly onRead: () => void;
    readonly size?: "small" | "medium";
    readonly disabled?: boolean;
    readonly hint?: string;
    readonly error?: string;
    readonly onTunnelsOpen?: () => void;
    readonly onSecretsOpen?: () => void;
}) {
    const { endpoints, field } = props;
    const choices: EndpointPickerChoices =
        endpoints.status === "ready"
            ? { status: "ready", options: endpoints.endpoints.map(optionOf) }
            : endpoints.status === "failed"
              ? { status: "failed", message: endpoints.error.message, onRetry: props.onRead }
              : { status: "loading" };
    return (
        <EndpointPicker
            choices={choices}
            label={field.label}
            onOpen={props.onRead}
            onValueChange={props.onValueChange}
            required={field.required}
            value={props.value}
            {...(props.size ? { size: props.size } : {})}
            {...(props.disabled ? { disabled: true } : {})}
            {...(props.hint ? { hint: props.hint } : {})}
            {...(props.error ? { error: props.error } : {})}
            {...(props.onTunnelsOpen ? { onTunnelsOpen: props.onTunnelsOpen } : {})}
            {...(props.onSecretsOpen ? { onSecretsOpen: props.onSecretsOpen } : {})}
        />
    );
}
