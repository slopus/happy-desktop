import { formatList, t } from "happy-desktop-i18n";
import { happyAgentTunnelAddressParse, happyAgentTunnelAllows } from "happy-desktop-state";
import { useId, useState, type ReactNode } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import type { ModalProps } from "../../Modal";
import { SecretValueField } from "../../SecretValueField";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import {
    HappyAgentTunnelAddFields,
    HappyAgentTunnelJoinStatus,
    HappyAgentTunnelStatus,
    type HappyAgentTunnelAddStage,
    type HappyAgentTunnelJoinView,
    type HappyAgentTunnelRouteRow,
    type HappyAgentTunnelRow,
} from "./HappyAgentTunnelsSettings";

/** The endpoint a provider goes through, and the API's base path behind it. */
export interface HappyAgentTunnelEndpointChoice {
    readonly secretId: string;
    /** `/v1`, or empty. */
    readonly path: string;
}

/** A new endpoint as typed, while its step is open. */
export interface HappyAgentTunnelEndpointAddView {
    readonly tunnelId: string;
    /** Who may use it once it is made: its maker alone, or the team. */
    readonly owner: "me" | "team";
    readonly name: string;
    readonly address: string;
    readonly key: string;
    readonly creating: boolean;
    readonly error?: string;
}

/** The reader's tunnels, and adding to them, as the custom provider dialog takes them. */
export interface HappyAgentTunnelEndpoints {
    readonly loading: boolean;
    readonly error?: string;
    /** Online first. */
    readonly tunnels: readonly HappyAgentTunnelRow[];
    /** Whether the reader may add a tunnel. */
    readonly tunnelsAddable: boolean;
    /** Whether the reader may add an endpoint for whom the provider is for. */
    readonly endpointsAddable: boolean;
    /** The endpoint models are being allowed on, or why that was refused. */
    readonly modelsChange?: { readonly secretId: string; readonly error?: string };
    /** Open while an endpoint is added. */
    readonly endpointAdd?: HappyAgentTunnelEndpointAddView;
    /** Open while a tunnel is added; `join` once its command is shown. */
    readonly tunnelAdd?: {
        readonly stage: HappyAgentTunnelAddStage;
        readonly join?: HappyAgentTunnelJoinView;
    };
    /** Lets models use an endpoint; answers whether it went through. */
    onModelsAllow: (tunnelId: string, secretId: string) => Promise<boolean>;
    onEndpointAdd: (tunnelId: string) => void;
    onEndpointAddClose: () => void;
    onEndpointNameChange: (value: string) => void;
    onEndpointAddressChange: (value: string) => void;
    onEndpointKeyChange: (value: string) => void;
    /** Answers with the endpoint and the path typed with its address, once it is made. */
    onEndpointCreate: () => Promise<HappyAgentTunnelEndpointChoice | undefined>;
    onTunnelAdd: () => void;
    onTunnelAddClose: () => void;
    onTunnelNameChange: (value: string) => void;
    onTunnelCreate: () => void;
    /** The person says which of the tunnels asked about is the new one. */
    onTunnelJoinedConfirm: (tunnelId: string) => void;
}

/** Why a provider can't go through an endpoint now, for the row and the form alike. */
export type HappyAgentTunnelEndpointBar = "personal" | "use" | "models";

export function happyAgentTunnelEndpointBar(
    tunnel: HappyAgentTunnelRow,
    route: HappyAgentTunnelRouteRow,
    team: boolean,
): HappyAgentTunnelEndpointBar | undefined {
    if (team && route.owner === "me") return "personal";
    if (!tunnel.use || route.use === false) return "use";
    return route.models === true ? undefined : "models";
}

/** A listed endpoint with its tunnel. */
export function happyAgentTunnelEndpointFind(
    tunnels: readonly HappyAgentTunnelRow[],
    secretId: string,
): { readonly tunnel: HappyAgentTunnelRow; readonly route: HappyAgentTunnelRouteRow } | undefined {
    for (const tunnel of tunnels) {
        const route = tunnel.routes.find((entry) => entry.secretId === secretId);
        if (route) return { tunnel, route };
    }
    return undefined;
}

export interface HappyAgentTunnelEndpointPickerProps {
    readonly endpoints: HappyAgentTunnelEndpoints;
    /** The provider is the team's, which can't go through a personal endpoint. */
    readonly team: boolean;
    /** The endpoint picked; empty before one is. */
    readonly secretId: string;
    /** What the provider being edited went through can't be used by the reader any more. */
    readonly unavailable: boolean;
    readonly disabled: boolean;
    onPick: (secretId: string) => void;
    /** Lets models use an endpoint, to go through it once they may. */
    onModelsAllow: (tunnelId: string, secretId: string) => void;
}

/**
 * The reader's tunnels, each with the endpoints behind it, to pick the one a
 * model server is behind. A tunnel keeps its place while the list is open,
 * whatever its status turns to; one that joins meanwhile stands last.
 */
export function HappyAgentTunnelEndpointPicker(props: HappyAgentTunnelEndpointPickerProps) {
    const words = t().settingsGeneral.tunnelEndpoint;
    const tunnelWords = t().settingsAccess.tunnels;
    const { endpoints } = props;
    const group = useId();
    const [order, setOrder] = useState<readonly string[]>([]);
    const unplaced = endpoints.tunnels.filter((tunnel) => !order.includes(tunnel.id));
    if (unplaced.length > 0) setOrder([...order, ...unplaced.map((tunnel) => tunnel.id)]);
    const tunnels = order.flatMap(
        (id) => endpoints.tunnels.find((tunnel) => tunnel.id === id) ?? [],
    );
    const picked = happyAgentTunnelEndpointFind(endpoints.tunnels, props.secretId);
    const pickedBar =
        picked && happyAgentTunnelEndpointBar(picked.tunnel, picked.route, props.team);
    const personal =
        props.team &&
        endpoints.tunnels.some((tunnel) => tunnel.routes.some((route) => route.owner === "me"));
    const row = (tunnel: HappyAgentTunnelRow, route: HappyAgentTunnelRouteRow): ReactNode => {
        const bar = happyAgentTunnelEndpointBar(tunnel, route, props.team);
        const checked = route.secretId === props.secretId;
        const change =
            endpoints.modelsChange?.secretId === route.secretId
                ? endpoints.modelsChange
                : undefined;
        const allowing = change !== undefined && change.error === undefined;
        const note =
            change?.error ??
            (bar === "personal"
                ? words.personalOnly
                : bar === "use"
                  ? words.cannotUse
                  : bar === "models"
                    ? route.manage
                        ? words.modelsOff
                        : words.modelsOffManaged
                    : undefined);
        return (
            <Box
                className="happy-agent-tunnel-picker__row"
                data-happy-desktop-ui="tunnel-picker-endpoint"
                key={route.secretId}
            >
                <label
                    className="happy-agent-tunnel-picker__choice"
                    data-disabled={bar !== undefined || props.disabled ? "" : undefined}
                >
                    <input
                        checked={checked}
                        className="happy-agent-tunnel-picker__radio"
                        disabled={props.disabled || bar !== undefined}
                        name={group}
                        onChange={() => props.onPick(route.secretId)}
                        type="radio"
                    />
                    <span className="happy-agent-tunnel-picker__text">
                        <span className="happy-agent-tunnel-picker__line">
                            <span className="happy-agent-tunnel-picker__name" title={route.name}>
                                {route.name}
                            </span>
                            <code
                                className="happy-agent-tunnel-picker__upstream"
                                title={route.upstream}
                            >
                                {route.upstream}
                            </code>
                        </span>
                        {note === undefined ? null : (
                            <span
                                className="happy-agent-tunnel-picker__note"
                                data-tone={change?.error === undefined ? undefined : "danger"}
                            >
                                {note}
                            </span>
                        )}
                    </span>
                </label>
                {bar === "models" && route.manage ? (
                    <Button
                        disabled={props.disabled}
                        loading={allowing}
                        onClick={() => props.onModelsAllow(tunnel.id, route.secretId)}
                        size="small"
                        variant="secondary"
                    >
                        {tunnelWords.allowModels}
                    </Button>
                ) : null}
            </Box>
        );
    };
    const add = endpoints.tunnelsAddable ? (
        <Box className="happy-agent-tunnel-picker__add">
            <Button
                disabled={props.disabled}
                icon="plus"
                onClick={endpoints.onTunnelAdd}
                size="small"
                variant="secondary"
            >
                {tunnelWords.addTunnel}
            </Button>
        </Box>
    ) : null;
    return (
        <Box className="happy-agent-tunnel-picker" data-happy-desktop-ui="tunnel-picker">
            <Box className="happy-agent-tunnel-picker__heading">
                <span className="happy-agent-tunnel-picker__title">{words.endpoint}</span>
                {personal ? (
                    <span className="happy-agent-tunnel-picker__note">{words.teamOnlyNote}</span>
                ) : null}
            </Box>
            {props.unavailable && !picked ? (
                <Banner title={words.unavailableTitle} tone="warning">
                    {words.unavailable}
                </Banner>
            ) : pickedBar === "models" ? (
                <Banner title={words.modelsOffTitle} tone="warning">
                    {words.modelsOffPicked}
                </Banner>
            ) : null}
            {endpoints.error ? (
                <Banner title={tunnelWords.unavailable} tone="danger">
                    {endpoints.error}
                </Banner>
            ) : endpoints.loading ? (
                <Box className="happy-agent-tunnel-picker__pending">
                    <Spinner size={16} />
                    <span>{tunnelWords.reading}</span>
                </Box>
            ) : tunnels.length === 0 ? (
                <Box
                    className="happy-agent-tunnel-picker__frame happy-agent-tunnel-picker__empty"
                    data-happy-desktop-ui="tunnel-picker-empty"
                >
                    <span className="happy-agent-tunnel-picker__title">{tunnelWords.empty}</span>
                    <span className="happy-agent-tunnel-picker__note">
                        {endpoints.tunnelsAddable ? words.noTunnelsAdd : words.noTunnelsAsk}
                    </span>
                    {add}
                </Box>
            ) : (
                <>
                    <Box
                        aria-label={words.endpoint}
                        className="happy-agent-tunnel-picker__frame"
                        role="radiogroup"
                    >
                        {tunnels.map((tunnel) => (
                            <Box
                                className="happy-agent-tunnel-picker__tunnel"
                                data-happy-desktop-ui="tunnel-picker-tunnel"
                                key={tunnel.id}
                            >
                                <Box className="happy-agent-tunnel-picker__head">
                                    <span
                                        className="happy-agent-tunnel-picker__tunnel-name"
                                        title={tunnel.name}
                                    >
                                        {tunnel.name}
                                    </span>
                                    {tunnel.lastSeen ? (
                                        <span className="happy-agent-tunnel-picker__note">
                                            {tunnel.lastSeen}
                                        </span>
                                    ) : null}
                                    <HappyAgentTunnelStatus status={tunnel.status} />
                                </Box>
                                {tunnel.hostname || tunnel.addedBy ? (
                                    <span
                                        className="happy-agent-tunnel-picker__note happy-agent-tunnel-picker__origin"
                                        data-happy-desktop-ui="tunnel-picker-origin"
                                    >
                                        {[
                                            tunnel.hostname
                                                ? words.machine({ hostname: tunnel.hostname })
                                                : undefined,
                                            tunnel.addedBy
                                                ? words.addedBy({ name: tunnel.addedBy })
                                                : undefined,
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </span>
                                ) : null}
                                {tunnel.routes.length === 0 ? (
                                    <span className="happy-agent-tunnel-picker__note">
                                        {words.noEndpoints}
                                    </span>
                                ) : (
                                    tunnel.routes.map((route) => row(tunnel, route))
                                )}
                                {tunnel.manage && endpoints.endpointsAddable ? (
                                    <Box className="happy-agent-tunnel-picker__add">
                                        <Button
                                            disabled={props.disabled}
                                            icon="plus"
                                            onClick={() => endpoints.onEndpointAdd(tunnel.id)}
                                            size="small"
                                            variant="ghost"
                                        >
                                            {words.addEndpoint}
                                        </Button>
                                    </Box>
                                ) : null}
                            </Box>
                        ))}
                    </Box>
                    {add}
                </>
            )}
        </Box>
    );
}

/** What a step puts in the dialog in place of the provider's form. */
export type HappyAgentTunnelEndpointStep = Pick<
    ModalProps,
    "title" | "footer" | "onBack" | "backLabel" | "busy" | "children"
>;

/** Example values the endpoint's fields show while empty, the same in every language. */
const EXAMPLES = { name: "Ollama", address: "http://127.0.0.1:11434" } as const;

/**
 * Whether the tunnel's machine may refuse the address typed: none of the rules
 * it reported clearly covers it. Only a warning, as the machine alone knows
 * what a name resolves to there.
 */
function addressUnclear(tunnel: HappyAgentTunnelRow | undefined, address: string): boolean {
    const typed = happyAgentTunnelAddressParse(address);
    return (
        tunnel !== undefined &&
        typed !== undefined &&
        !happyAgentTunnelAllows(tunnel.allow, typed.upstream)
    );
}

/**
 * The step the picker opened, adding an endpoint or a tunnel, in the same
 * dialog as the form; absent while the form itself is shown.
 */
export function happyAgentTunnelEndpointStep(
    endpoints: HappyAgentTunnelEndpoints,
    onCreated: (choice: HappyAgentTunnelEndpointChoice) => void,
): HappyAgentTunnelEndpointStep | undefined {
    const words = t().settingsGeneral.tunnelEndpoint;
    const tunnelWords = t().settingsAccess.tunnels;
    const { endpointAdd, tunnelAdd } = endpoints;
    if (endpointAdd) {
        const tunnel = endpoints.tunnels.find((entry) => entry.id === endpointAdd.tunnelId);
        const create = (): void => {
            if (endpointAdd.creating) return;
            void endpoints.onEndpointCreate().then((choice) => {
                if (choice) onCreated(choice);
            });
        };
        return {
            title: words.addEndpointTitle({ tunnel: tunnel?.name ?? "" }),
            busy: endpointAdd.creating,
            onBack: endpoints.onEndpointAddClose,
            backLabel: words.backToProvider,
            footer: (
                <Button loading={endpointAdd.creating} onClick={create}>
                    {words.addEndpoint}
                </Button>
            ),
            children: (
                <Box
                    className="happy-agent-tunnel-picker__step"
                    data-happy-desktop-ui="tunnel-endpoint-add"
                >
                    {endpointAdd.error ? (
                        <Banner title={tunnelWords.notAdded} tone="danger">
                            {endpointAdd.error}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        disabled={endpointAdd.creating}
                        fullWidth
                        label={t().common.word.name}
                        onSubmit={create}
                        onValueChange={endpoints.onEndpointNameChange}
                        placeholder={EXAMPLES.name}
                        value={endpointAdd.name}
                    />
                    <TextField
                        disabled={endpointAdd.creating}
                        fullWidth
                        hint={words.addressHint}
                        label={words.address}
                        onSubmit={create}
                        onValueChange={endpoints.onEndpointAddressChange}
                        placeholder={EXAMPLES.address}
                        value={endpointAdd.address}
                    />
                    <SecretValueField
                        autoComplete="new-password"
                        disabled={endpointAdd.creating}
                        fullWidth
                        hint={words.keyHint}
                        label={t().settingsGeneral.customProvider.apiKey}
                        onSubmit={create}
                        onValueChange={endpoints.onEndpointKeyChange}
                        placeholder={t().common.state.optional}
                        value={endpointAdd.key}
                    />
                    <span className="happy-agent-tunnel-picker__note">
                        {endpointAdd.owner === "team" ? words.ownerTeam : words.ownerMe}
                    </span>
                    {/* The tunnel is shared whoever may use the endpoint. */}
                    <span className="happy-agent-tunnel-picker__note">
                        {tunnelWords.accessDefault}
                    </span>
                    {/* Last, so it moves no field as the address is typed. */}
                    {tunnel && addressUnclear(tunnel, endpointAdd.address) ? (
                        <Banner title={words.unclearTitle} tone="warning">
                            {tunnel.allow.length === 0
                                ? words.unclearNoRules
                                : words.unclear({ rules: formatList(tunnel.allow) })}
                        </Banner>
                    ) : null}
                </Box>
            ),
        };
    }
    if (tunnelAdd) {
        const { stage, join } = tunnelAdd;
        const joined = join?.state === "online" ? join.tunnel : undefined;
        // Nothing here says which tunnel it is: the list behind this step does.
        const listed = join?.state === "hidden" || join?.state === "unknown";
        const creating = stage.step === "naming" && stage.creating;
        const joinedTunnel =
            joined && endpoints.tunnels.find((entry) => entry.id === joined.tunnelId);
        const next = joinedTunnel?.manage === true && endpoints.endpointsAddable;
        return {
            title: tunnelWords.addTitle,
            busy: creating,
            onBack: endpoints.onTunnelAddClose,
            backLabel: words.backToProvider,
            footer:
                stage.step === "naming" || join?.state === "expired" ? (
                    <Button loading={creating} onClick={endpoints.onTunnelCreate}>
                        {tunnelWords.createJoinCommand}
                    </Button>
                ) : (
                    <Button
                        disabled={joined === undefined && !listed}
                        onClick={() => {
                            endpoints.onTunnelAddClose();
                            if (joined && next) endpoints.onEndpointAdd(joined.tunnelId);
                        }}
                    >
                        {(joined === undefined && !listed) || next
                            ? words.addEndpoint
                            : t().common.action.done}
                    </Button>
                ),
            children: (
                <HappyAgentTunnelAddFields
                    after={
                        join ? (
                            <HappyAgentTunnelJoinStatus
                                join={join}
                                onConfirm={endpoints.onTunnelJoinedConfirm}
                            />
                        ) : null
                    }
                    onCreate={endpoints.onTunnelCreate}
                    onNameChange={endpoints.onTunnelNameChange}
                    stage={stage}
                />
            ),
        };
    }
    return undefined;
}

/** One short request through a saved provider: waiting for it, or how it went. */
export type HappyAgentCustomProviderTestView =
    | { readonly status: "testing" }
    /** `modelId` is the model that answered, as its server names it. */
    | { readonly status: "passed"; readonly modelId: string | null }
    | { readonly status: "failed"; readonly message: string };

/** The dialog's step for a test: it waits, then says how it went and what can be done. */
export function happyAgentCustomProviderTestStep(props: {
    readonly test: HappyAgentCustomProviderTestView;
    /** The provider, as it is saved. */
    readonly name: string;
    /** Its first model, which the request goes to. */
    readonly model: string;
    onTest: () => void;
    onBack: () => void;
    onClose: () => void;
}): HappyAgentTunnelEndpointStep {
    const words = t().settingsGeneral.tunnelEndpoint;
    const { test } = props;
    return {
        title: words.testConnection,
        onBack: props.onBack,
        backLabel: words.backToProvider,
        footer:
            test.status === "failed" ? (
                <>
                    <Button onClick={props.onClose} variant="ghost">
                        {t().common.action.done}
                    </Button>
                    <Button onClick={props.onTest}>{t().common.action.tryAgain}</Button>
                </>
            ) : (
                <Button onClick={props.onClose}>{t().common.action.done}</Button>
            ),
        children: (
            <Box
                className="happy-agent-tunnel-picker__step"
                data-happy-desktop-ui="custom-provider-test"
            >
                {test.status === "testing" ? (
                    <>
                        <Box className="happy-agent-tunnel-picker__pending" role="status">
                            <Spinner size={16} />
                            <span>{words.testing}</span>
                        </Box>
                        <span className="happy-agent-tunnel-picker__note">
                            {words.testingNote({ name: props.name, model: props.model })}
                        </span>
                    </>
                ) : test.status === "passed" ? (
                    <Banner icon="check-circle" title={words.passed} tone="success">
                        {words.passedNote({ model: test.modelId ?? props.model })}
                    </Banner>
                ) : (
                    <>
                        <Banner title={words.failed} tone="danger">
                            {test.message}
                        </Banner>
                        <span className="happy-agent-tunnel-picker__note">
                            {words.failedNote({ name: props.name })}
                        </span>
                    </>
                )}
            </Box>
        ),
    };
}
