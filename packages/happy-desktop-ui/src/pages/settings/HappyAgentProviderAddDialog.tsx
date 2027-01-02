import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { CloudGrokSignIn, cloudGrokPrimaryLabel } from "../../CloudGrokSignIn";
import { CopyButton } from "../../CopyButton";
import { Icon } from "../../Icon";
import { IconTile, type IconTileProps } from "../../IconTile";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SegmentedControl } from "../../SegmentedControl";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import {
    HappyAgentProviderAuthSelect,
    HappyAgentProviderHeadersEditor,
    HappyAgentProviderSupportsImages,
    happyAgentProviderHeadersComplete,
    happyAgentProviderHeadersOf,
    type HappyAgentProviderAuth,
    type HappyAgentProviderEndpointVendor,
    type HappyAgentProviderHeader,
    type HappyAgentProviderHeaderRow,
} from "./HappyAgentProviderConnectionFields";

/** The vendors an API key is added for by hand; Bedrock also takes AWS access keys. */
export type HappyAgentProviderKeyVendor = "openai" | "anthropic" | "grok" | "gemini" | "bedrock";

/** One way of adding a token: a vendor's API key, a ChatGPT, Claude or Grok sign-in, or a setup token. */
export type HappyAgentProviderAddFlow =
    | { readonly kind: "apiKey"; readonly vendor: HappyAgentProviderKeyVendor }
    | { readonly kind: "chatgpt" }
    | { readonly kind: "claude"; readonly setupToken: boolean }
    | { readonly kind: "grok" };

/** One provider the dialog offers to keep what it adds in. */
export interface HappyAgentProviderAddDestinationOption {
    readonly id: string;
    readonly name: string;
}

/** Where what is added is kept: a provider already listed, or a new one by this name. */
export type HappyAgentProviderAddDestination =
    | { readonly kind: "existing"; readonly id: string }
    | { readonly kind: "new"; readonly name: string };

/** The token form itself, as the add dialog and a provider's sheet both show it. */
export interface HappyAgentProviderAddFormProps {
    /** The ways offered, in order; a provider's sheet offers only those it takes. */
    readonly flows: readonly HappyAgentProviderAddFlow[];
    readonly flow: HappyAgentProviderAddFlow;
    /** The name typed for the token. */
    readonly label: string;
    /** The name it gets when none is typed; a sign-in is named after its account. */
    readonly labelPlaceholder?: string;
    /**
     * - `idle`: waiting on the person.
     * - `busy`: a request is out.
     * - `waiting`: a sign-in waits on the vendor's page.
     * - `done`: added; the dialog's `done` says what.
     */
    readonly phase: "idle" | "busy" | "waiting" | "done";
    readonly signIn?: {
        /** `browser` when the page signs in in the browser and comes back by itself. */
        readonly method?: "browser" | "device";
        readonly url: string;
        readonly userCode?: string;
        readonly acceptsCode: boolean;
        /** Epoch milliseconds when its code stops working, where known. */
        readonly expiresAt?: number;
    };
    /** With the `grok` flow. */
    readonly grokCode?: {
        /** A sign-in waits on another device, which alone shows its code. */
        readonly elsewhere?: true;
        /** Adds an xAI API key instead, offered where the sign-in failed. */
        onKeyInstead(): void;
    };
    /**
     * ChatGPT signs in in the browser, which comes back to this computer by
     * itself, instead of with a device code.
     */
    readonly planBrowser?: boolean;
    readonly error?: {
        readonly title: string;
        readonly message: string;
        /**
         * The key works but its endpoint doesn't serve the vendor's models,
         * so the banner offers `onCustomProviderOffer`.
         */
        readonly customProviderOffer?: boolean;
    };
    /** Adds the endpoint and key typed as an OpenAI-compatible provider of the team's own. */
    onCustomProviderOffer?: () => void;
    /** Whether the reader may set team routing, such as Bedrock's region. */
    readonly teamRoutingEditable: boolean;
    /**
     * Whether an OpenAI, Anthropic or xAI key may name its own endpoint, such
     * as a proxy, with how it signs requests there and headers of its own.
     */
    readonly endpoints: boolean;
    /** The endpoint typed; empty for the vendor's own API. */
    readonly endpoint: string;
    /** How the key signs requests to `endpoint`; `none` takes no key. */
    readonly auth: HappyAgentProviderAuth;
    /** Whether an OpenAI key's `endpoint` may be said to make images. */
    readonly endpointImages: boolean;
    /** Whether GPT image requests may go to `endpoint`. */
    readonly supportsImages: boolean;
    onFlowSelect: (flow: HappyAgentProviderAddFlow) => void;
    onLabelChange: (label: string) => void;
    onEndpointChange: (endpoint: string) => void;
    onAuthChange: (auth: HappyAgentProviderAuth) => void;
    onSupportsImagesChange: (supportsImages: boolean) => void;
    /**
     * A Bedrock key may name the region every team Bedrock key routes to; a
     * key with an endpoint of its own may add headers.
     */
    onApiKeySubmit: (
        secret: string,
        options: {
            readonly region?: string;
            readonly headers?: readonly HappyAgentProviderHeader[];
        },
    ) => void;
    onAwsKeysSubmit: (input: {
        readonly accessKeyId: string;
        readonly secretAccessKey: string;
        readonly region?: string;
    }) => void;
    onSetupTokenSubmit: (token: string) => void;
    onSignInStart: () => void;
    onSignInCodeSubmit: (code: string) => void;
    /** Lets go of the browser sign-in and signs in with a device code instead. */
    onSignInCodeInstead?: () => void;
    /** Sends the address the browser was left on, where it didn't come back by itself. */
    onSignInAddressSubmit?: (address: string) => void;
    /** Opens a vendor's page; a browser tab when absent. */
    onExternalOpen?: (url: string) => void;
}

export interface HappyAgentProviderAddDialogProps extends HappyAgentProviderAddFormProps {
    /** Whose it is: the team's, or the reader's own. */
    readonly to: "private" | "team";
    /** Whether the reader may choose: both Team and Personal are allowed. */
    readonly scopeChoice: boolean;
    /** The providers of `to` that can take it, the default first. */
    readonly destinations: readonly HappyAgentProviderAddDestinationOption[];
    readonly destination: HappyAgentProviderAddDestination;
    /** Whether it may go in a new provider; Bedrock's keys may not. */
    readonly newAllowed: boolean;
    /** Whether the chosen key can only be kept for the team, as Bedrock's is. */
    readonly teamOnly: boolean;
    /** What was added, once `phase` is `done`. */
    readonly done?: string;
    onClose: () => void;
    onScopeChange: (to: "private" | "team") => void;
    onDestinationSelect: (id: string) => void;
    onDestinationNewSelect: () => void;
    onDestinationNameChange: (name: string) => void;
    /** Starts a custom provider for the team; the Custom vendor is offered only with it. */
    onCustomProviderCreate?: () => void;
}

/**
 * A dialog over a provider's sheet: a token added to that provider, or a
 * sign-in run again for one of its tokens (`reauth`), which asks for nothing
 * but the sign-in.
 */
export interface HappyAgentProviderTokenDialogProps extends HappyAgentProviderAddFormProps {
    readonly title: string;
    /** Who or what it is about, such as the provider or the token signed in again. */
    readonly subject: string;
    readonly reauth?: boolean;
    onClose: () => void;
}

type FamilyId = "chatgpt" | "claude" | "grok" | "gemini" | "bedrock";

const FAMILIES: readonly {
    readonly id: FamilyId;
    readonly name: string;
    readonly tile: IconTileProps;
}[] = [
    { id: "chatgpt", name: "ChatGPT", tile: { mark: "openai", tone: "green", size: "small" } },
    { id: "claude", name: "Claude", tile: { mark: "claude", tone: "orange", size: "small" } },
    { id: "grok", name: "Grok", tile: { mark: "grok", tone: "gray", size: "small" } },
    {
        id: "gemini",
        name: "Google Gemini",
        tile: { mark: "gemini", tone: "blue", size: "small" },
    },
    {
        id: "bedrock",
        name: "Amazon Bedrock",
        tile: { ionicon: "cloud-outline", tone: "orange", size: "small" },
    },
];

const VENDOR_NAMES: Record<HappyAgentProviderKeyVendor, string> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    grok: "xAI",
    gemini: "Google Gemini",
    bedrock: "Amazon Bedrock",
};

function keyPlaceholders(): Record<HappyAgentProviderKeyVendor, string> {
    return {
        openai: "sk-…",
        anthropic: "sk-ant-…",
        grok: "xai-…",
        // Google documents no shape for its keys, so none is hinted.
        gemini: t().onboarding.providerDialog.keyPaste,
        bedrock: "ABSK…",
    };
}

function familyOf(flow: HappyAgentProviderAddFlow): FamilyId {
    if (flow.kind === "chatgpt") return "chatgpt";
    if (flow.kind === "claude") return "claude";
    if (flow.kind === "grok") return "grok";
    if (flow.vendor === "openai") return "chatgpt";
    if (flow.vendor === "anthropic") return "claude";
    return flow.vendor;
}

/** A way in "Connect with"; Bedrock's access keys are a way of their own. */
type Method = "sign-in" | "setup-token" | "api-key" | "aws";

function methodOf(flow: HappyAgentProviderAddFlow): Method {
    if (flow.kind === "apiKey") return "api-key";
    return flow.kind === "claude" && flow.setupToken ? "setup-token" : "sign-in";
}

/** A way's radio: what it is, and what it runs on. */
function methodWords(
    way: HappyAgentProviderAddFlow | "aws",
    endpoints: boolean,
): { readonly title: string; readonly detail: string } {
    const words = t().settingsGeneral.providerAdd;
    if (way === "aws") return { title: words.awsKeys, detail: words.awsKeysDetail };
    if (way.kind === "chatgpt")
        return { title: words.chatgptPlan, detail: words.chatgptPlanDetail };
    if (way.kind === "claude")
        return way.setupToken
            ? { title: words.setupToken, detail: words.setupTokenDetail }
            : { title: words.claudePlan, detail: words.claudePlanDetail };
    if (way.kind === "grok")
        return { title: t().onboarding.grokSignIn.name, detail: t().onboarding.grokSignIn.scope };
    if (way.vendor === "bedrock") return { title: words.apiKey, detail: words.bedrockKeyDetail };
    const vendor = VENDOR_NAMES[way.vendor];
    return endpoints && way.vendor !== "gemini"
        ? { title: words.endpointKey, detail: words.endpointKeyDetail({ vendor }) }
        : { title: words.apiKey, detail: words.keyDetail({ vendor }) };
}

/** Each vendor whose API keys may name an endpoint of their own, and how it signs its own API's requests. */
export const HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS: Record<
    Exclude<HappyAgentProviderKeyVendor, "bedrock" | "gemini">,
    HappyAgentProviderEndpointVendor
> = {
    openai: { name: "OpenAI", official: "https://api.openai.com/v1", signs: "bearer" },
    anthropic: { name: "Anthropic", official: "https://api.anthropic.com", signs: "x-api-key" },
    grok: { name: "xAI", official: "https://api.x.ai/v1", signs: "bearer" },
};

function flowKey(flow: HappyAgentProviderAddFlow): string {
    if (flow.kind === "apiKey") return `apiKey:${flow.vendor}`;
    return flow.kind === "claude" ? `claude:${String(flow.setupToken)}` : flow.kind;
}

/** What is typed for one way, held only while that way is shown. */
interface Draft {
    readonly flow: string;
    readonly aws: boolean;
    readonly secret: string;
    readonly accessKeyId: string;
    readonly secretAccessKey: string;
    readonly region: string;
    readonly code: string;
    readonly headers: readonly HappyAgentProviderHeaderRow[];
}

interface Primary {
    readonly label: string;
    readonly onClick: () => void;
    readonly disabled: boolean;
    readonly loading: boolean;
}

/**
 * The form's parts, for the dialog and the sheet to lay out: which vendor and
 * way, the token's name, and the key or the sign-in, with the one button that
 * sends it. A secret is held here only until it is sent.
 */
function useProviderAddForm(
    props: HappyAgentProviderAddFormProps & { readonly reauth?: boolean },
): {
    readonly chooser: ReactNode;
    readonly name: ReactNode;
    readonly credential: ReactNode;
    readonly primary?: Primary;
} {
    const key = flowKey(props.flow);
    const [held, setHeld] = useState<Draft | undefined>(undefined);
    const draft: Draft =
        held?.flow === key
            ? held
            : {
                  flow: key,
                  aws: false,
                  secret: "",
                  accessKeyId: "",
                  secretAccessKey: "",
                  region: "",
                  code: "",
                  headers: [],
              };
    const update = (change: Partial<Omit<Draft, "flow">>): void => setHeld({ ...draft, ...change });
    const busy = props.phase === "busy";
    const waiting = props.phase === "waiting";
    const idle = props.phase === "idle";
    const flow = props.flow;
    const open = (url: string): void => {
        if (props.onExternalOpen) props.onExternalOpen(url);
        else window.open(url, "_blank", "noopener,noreferrer");
    };
    const keySubmit = (): void => {
        const region = draft.region.trim();
        props.onApiKeySubmit(draft.secret, {
            ...(region === "" ? {} : { region }),
            ...(custom && draft.headers.length > 0
                ? { headers: happyAgentProviderHeadersOf(draft.headers) }
                : {}),
        });
    };
    const awsSubmit = (): void =>
        props.onAwsKeysSubmit({
            accessKeyId: draft.accessKeyId,
            secretAccessKey: draft.secretAccessKey,
            ...(draft.region.trim() ? { region: draft.region } : {}),
        });

    const family = familyOf(flow);
    const families = FAMILIES.filter((each) =>
        props.flows.some((offered) => familyOf(offered) === each.id),
    );
    const ways = props.flows.filter((offered) => familyOf(offered) === family);
    const methods: (HappyAgentProviderAddFlow | "aws")[] = [...ways];
    if (flow.kind === "apiKey" && flow.vendor === "bedrock") methods.push("aws");
    const method: Method = draft.aws ? "aws" : methodOf(flow);
    const words = t().settingsGeneral.providerAdd;
    const common = t().common;
    const chooser = props.reauth ? null : (
        <>
            <Box className="happy-agent-provider-add__field">
                <span className="happy-agent-provider-add__label">{words.vendor}</span>
                <Box
                    aria-label={words.vendor}
                    className="happy-agent-provider-add__vendors"
                    data-happy-desktop-ui="happy-agent-provider-add-vendors"
                    role="radiogroup"
                >
                    {families.map((each) => (
                        <button
                            aria-checked={each.id === family}
                            className="happy-agent-provider-add__vendor"
                            data-vendor={each.id}
                            disabled={!idle && !waiting}
                            key={each.id}
                            onClick={() => {
                                if (each.id === family) return;
                                const first = props.flows.find(
                                    (offered) => familyOf(offered) === each.id,
                                );
                                if (first) props.onFlowSelect(first);
                            }}
                            role="radio"
                            type="button"
                        >
                            <IconTile {...each.tile} />
                            <span className="happy-agent-provider-add__vendor-name">
                                {each.name}
                            </span>
                        </button>
                    ))}
                </Box>
            </Box>
            <Box className="happy-agent-provider-add__field">
                <span className="happy-agent-provider-add__label">{words.connectWith}</span>
                <Box
                    aria-label={words.connectWith}
                    className="happy-agent-provider-add__options"
                    data-happy-desktop-ui="happy-agent-provider-add-methods"
                    role="radiogroup"
                >
                    {methods.map((way) => {
                        const value: Method = way === "aws" ? "aws" : methodOf(way);
                        const labels = methodWords(way, props.endpoints);
                        return (
                            <button
                                aria-checked={value === method}
                                className="happy-agent-provider-add__option"
                                data-method={value}
                                disabled={busy}
                                key={value}
                                onClick={() => {
                                    if (way === "aws") {
                                        update({ aws: true, secret: "" });
                                        return;
                                    }
                                    if (draft.aws) update({ aws: false });
                                    if (flowKey(way) !== key) props.onFlowSelect(way);
                                }}
                                role="radio"
                                type="button"
                            >
                                <span
                                    aria-hidden="true"
                                    className="happy-agent-provider-add__radio"
                                />
                                <span className="happy-agent-provider-add__option-text">
                                    <span className="happy-agent-provider-add__option-name">
                                        {labels.title}
                                    </span>
                                    <span className="happy-agent-provider-add__option-detail">
                                        {labels.detail}
                                    </span>
                                </span>
                            </button>
                        );
                    })}
                </Box>
            </Box>
        </>
    );

    const signIn =
        flow.kind === "chatgpt" ||
        flow.kind === "grok" ||
        (flow.kind === "claude" && !flow.setupToken);
    const endpointVendor =
        props.endpoints &&
        flow.kind === "apiKey" &&
        flow.vendor !== "bedrock" &&
        flow.vendor !== "gemini" &&
        !draft.aws
            ? HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS[flow.vendor]
            : undefined;
    // Auth and headers belong to an endpoint of the key's own, such as a proxy.
    const custom = endpointVendor !== undefined && props.endpoint.trim() !== "";
    const keyless = custom && props.auth === "none";
    const name =
        props.reauth === true ? null : (
            <TextField
                autoComplete="off"
                disabled={!idle}
                fullWidth
                label={words.accountName}
                onValueChange={props.onLabelChange}
                {...(props.labelPlaceholder === undefined
                    ? { hint: words.accountNameHint }
                    : { placeholder: props.labelPlaceholder })}
                value={props.label}
            />
        );

    const credential = ((): ReactNode => {
        if (flow.kind === "apiKey" && draft.aws)
            return (
                <>
                    <TextField
                        autoComplete="off"
                        disabled={busy}
                        fullWidth
                        label={words.accessKeyId}
                        onSubmit={awsSubmit}
                        onValueChange={(accessKeyId) => update({ accessKeyId })}
                        // eslint-disable-next-line happy-i18n/no-raw-text -- the shape of an AWS key ID, the same in every language.
                        placeholder="AKIA…"
                        value={draft.accessKeyId}
                    />
                    <TextField
                        autoComplete="off"
                        disabled={busy}
                        fullWidth
                        label={words.secretAccessKey}
                        onSubmit={awsSubmit}
                        onValueChange={(secretAccessKey) => update({ secretAccessKey })}
                        type="password"
                        value={draft.secretAccessKey}
                    />
                    <TextField
                        autoComplete="off"
                        disabled={busy}
                        fullWidth
                        label={words.region}
                        onSubmit={awsSubmit}
                        onValueChange={(region) => update({ region })}
                        // eslint-disable-next-line happy-i18n/no-raw-text -- an AWS region ID, the same in every language.
                        placeholder="us-east-1"
                        value={draft.region}
                    />
                </>
            );
        if (flow.kind === "apiKey")
            return (
                <>
                    {endpointVendor ? (
                        <TextField
                            autoComplete="off"
                            disabled={!idle}
                            fullWidth
                            hint={words.endpointHint({ vendor: endpointVendor.name })}
                            label={words.endpoint}
                            onSubmit={keySubmit}
                            onValueChange={props.onEndpointChange}
                            placeholder={endpointVendor.official}
                            value={props.endpoint}
                        />
                    ) : null}
                    {custom ? (
                        <HappyAgentProviderAuthSelect
                            disabled={!idle}
                            onChange={props.onAuthChange}
                            value={props.auth}
                            vendor={endpointVendor}
                        />
                    ) : null}
                    {keyless ? null : (
                        <TextField
                            autoComplete="off"
                            disabled={busy}
                            fullWidth
                            label={
                                custom
                                    ? words.token
                                    : words.vendorApiKey({ vendor: VENDOR_NAMES[flow.vendor] })
                            }
                            onSubmit={keySubmit}
                            onValueChange={(secret) => update({ secret })}
                            placeholder={custom ? "" : keyPlaceholders()[flow.vendor]}
                            type="password"
                            value={draft.secret}
                        />
                    )}
                    {custom ? (
                        <HappyAgentProviderHeadersEditor
                            disabled={!idle}
                            onChange={(headers) => update({ headers })}
                            rows={draft.headers}
                        />
                    ) : null}
                    {custom && props.endpointImages && flow.vendor === "openai" ? (
                        <HappyAgentProviderSupportsImages
                            checked={props.supportsImages}
                            disabled={!idle}
                            onChange={props.onSupportsImagesChange}
                        />
                    ) : null}
                    {flow.vendor === "bedrock" && props.teamRoutingEditable ? (
                        <TextField
                            autoComplete="off"
                            disabled={busy}
                            fullWidth
                            hint={words.bedrockRegionHint}
                            label={words.region}
                            onSubmit={keySubmit}
                            onValueChange={(region) => update({ region })}
                            // eslint-disable-next-line happy-i18n/no-raw-text -- an AWS region ID, the same in every language.
                            placeholder="us-east-1"
                            value={draft.region}
                        />
                    ) : null}
                </>
            );
        if (flow.kind === "claude" && flow.setupToken)
            return (
                <TextField
                    autoComplete="off"
                    disabled={busy}
                    fullWidth
                    hint={words.setupTokenHint}
                    label={words.setupTokenLabel}
                    onSubmit={() => props.onSetupTokenSubmit(draft.secret)}
                    onValueChange={(secret) => update({ secret })}
                    // eslint-disable-next-line happy-i18n/no-raw-text -- the shape of a setup token, the same in every language.
                    placeholder="sk-ant-oat01-…"
                    type="password"
                    value={draft.secret}
                />
            );
        if (flow.kind === "claude")
            return waiting && props.signIn ? (
                <Box
                    className="happy-agent-provider-add__sign-in"
                    data-happy-desktop-ui="happy-agent-provider-add-sign-in"
                >
                    <span className="happy-agent-provider-add__text">{words.claudeBrowser}</span>
                    <Box className="happy-agent-provider-add__row">
                        <Button
                            onClick={() => open(props.signIn!.url)}
                            size="small"
                            trailingIcon="open-external"
                            variant="secondary"
                        >
                            {words.openClaude}
                        </Button>
                        <CopyButton
                            caption={common.action.copyLink}
                            copiedCaption={common.state.copied}
                            label={words.copyLink}
                            text={props.signIn!.url}
                        />
                    </Box>
                    <TextField
                        autoComplete="off"
                        fullWidth
                        label={words.code}
                        onSubmit={() => props.onSignInCodeSubmit(draft.code)}
                        onValueChange={(code) => update({ code })}
                        type="password"
                        value={draft.code}
                    />
                </Box>
            ) : (
                <span className="happy-agent-provider-add__text">
                    {props.reauth ? words.claudeReauth : words.claudeIntro}
                </span>
            );
        if (flow.kind === "grok")
            // Why it failed is said in the banner above.
            return (
                <CloudGrokSignIn
                    {...(props.signIn?.userCode
                        ? { code: { url: props.signIn.url, userCode: props.signIn.userCode } }
                        : {})}
                    {...(props.signIn?.expiresAt === undefined
                        ? {}
                        : { expiresAt: props.signIn.expiresAt })}
                    elsewhere={props.grokCode?.elsewhere === true}
                    waiting={waiting}
                    onOpen={open}
                    {...(props.error && props.grokCode
                        ? { onKeyInstead: props.grokCode.onKeyInstead }
                        : {})}
                />
            );
        if (waiting && props.signIn?.method === "browser") {
            const addressSubmit = props.onSignInAddressSubmit;
            return (
                <Box
                    className="happy-agent-provider-add__sign-in"
                    data-happy-desktop-ui="happy-agent-provider-add-sign-in"
                >
                    <span className="happy-agent-provider-add__text">{words.chatgptBrowser}</span>
                    <Box className="happy-agent-provider-add__row">
                        <Button
                            onClick={() => open(props.signIn!.url)}
                            size="small"
                            trailingIcon="open-external"
                            variant="secondary"
                        >
                            {words.openChatgpt}
                        </Button>
                        <CopyButton
                            caption={common.action.copyLink}
                            copiedCaption={common.state.copied}
                            label={words.copyLink}
                            text={props.signIn!.url}
                        />
                        <Box className="happy-agent-provider-add__waiting">
                            <Spinner size={14} />
                            <span>{words.waiting}</span>
                        </Box>
                    </Box>
                    {addressSubmit ? (
                        <TextField
                            aria-label={words.address}
                            autoComplete="off"
                            fullWidth
                            hint={words.addressHint}
                            onSubmit={() => addressSubmit(draft.code)}
                            onValueChange={(code) => update({ code })}
                            // eslint-disable-next-line happy-i18n/no-raw-text -- the shape of a loopback address, the same in every language.
                            placeholder="http://127.0.0.1:…"
                            size="small"
                            value={draft.code}
                        />
                    ) : null}
                    {props.onSignInCodeInstead ? (
                        <Box className="happy-agent-provider-add__row">
                            <Button
                                onClick={props.onSignInCodeInstead}
                                size="small"
                                variant="ghost"
                            >
                                {words.codeInstead}
                            </Button>
                        </Box>
                    ) : null}
                </Box>
            );
        }
        return waiting && props.signIn ? (
            <Box
                className="happy-agent-provider-add__sign-in"
                data-happy-desktop-ui="happy-agent-provider-add-sign-in"
            >
                <span className="happy-agent-provider-add__text">{words.enterCodeOpenai}</span>
                {props.signIn.userCode ? (
                    <Box className="happy-agent-provider-add__code">
                        <span
                            className="happy-agent-provider-add__user-code"
                            data-happy-desktop-ui="happy-agent-provider-add-code"
                        >
                            {props.signIn.userCode}
                        </span>
                        <CopyButton
                            caption={common.action.copy}
                            copiedCaption={common.state.copied}
                            label={words.copyCode}
                            text={props.signIn.userCode}
                        />
                    </Box>
                ) : null}
                <Box className="happy-agent-provider-add__row">
                    <Button
                        onClick={() => open(props.signIn!.url)}
                        size="small"
                        trailingIcon="open-external"
                        variant="secondary"
                    >
                        {words.openOpenai}
                    </Button>
                    <CopyButton
                        caption={common.action.copyLink}
                        copiedCaption={common.state.copied}
                        label={words.copyLink}
                        text={props.signIn!.url}
                    />
                    <Box className="happy-agent-provider-add__waiting">
                        <Spinner size={14} />
                        <span>{words.waiting}</span>
                    </Box>
                </Box>
            </Box>
        ) : (
            <span className="happy-agent-provider-add__text">
                {props.reauth
                    ? words.chatgptReauth
                    : props.planBrowser
                      ? words.chatgptBrowserIntro
                      : words.chatgptDeviceIntro}
            </span>
        );
    })();

    const primary = ((): Primary | undefined => {
        if (props.phase === "done") return undefined;
        const base = { disabled: false, loading: busy };
        if (flow.kind === "apiKey" && draft.aws)
            return {
                ...base,
                label: words.addKeys,
                onClick: awsSubmit,
                disabled:
                    !busy &&
                    (draft.accessKeyId.trim() === "" || draft.secretAccessKey.trim() === ""),
            };
        if (flow.kind === "apiKey")
            return {
                ...base,
                label: words.addKey,
                onClick: keySubmit,
                disabled:
                    !busy &&
                    ((draft.secret.trim() === "" && !keyless) ||
                        (custom && !happyAgentProviderHeadersComplete(draft.headers))),
            };
        if (!signIn)
            return {
                ...base,
                label: words.addToken,
                onClick: () => props.onSetupTokenSubmit(draft.secret),
                disabled: !busy && draft.secret.trim() === "",
            };
        if (flow.kind === "claude" && waiting)
            return {
                ...base,
                label: common.action.connect,
                onClick: () => props.onSignInCodeSubmit(draft.code),
                disabled: draft.code.trim() === "",
            };
        // A ChatGPT sign-in finishes on its own once the code is entered; it says it is waiting.
        if (waiting) return undefined;
        if (flow.kind === "grok")
            return {
                ...base,
                label: cloudGrokPrimaryLabel(
                    props.grokCode?.elsewhere === true,
                    props.error !== undefined,
                ),
                onClick: props.onSignInStart,
            };
        const label = flow.kind === "chatgpt" ? words.signInChatgpt : words.signInClaude;
        return { ...base, label, onClick: props.onSignInStart };
    })();
    return { chooser, name, credential, ...(primary ? { primary } : {}) };
}

function errorBanner(props: HappyAgentProviderAddFormProps) {
    const error = props.error;
    const offer = error?.customProviderOffer ? props.onCustomProviderOffer : undefined;
    return error ? (
        <Banner
            tone="danger"
            title={error.title}
            {...(offer
                ? {
                      action: {
                          label: t().settingsGeneral.providerAdd.addCompatible,
                          onClick: offer,
                      },
                  }
                : {})}
        >
            {error.message}
        </Banner>
    ) : null;
}

const NEW_DESTINATION = "new";

/**
 * Adds an AI provider's token on Happy Cloud, all on one page in one fixed
 * card: the vendor, how to connect it and what that takes — the key and,
 * for an API, its endpoint, auth and headers, or a button that runs the
 * sign-in — then whose it is, which provider keeps it, one already there or
 * a new one by name, and what the token is called. Nothing opens over it and
 * nothing goes back.
 */
export function HappyAgentProviderAddDialog(props: HappyAgentProviderAddDialogProps) {
    const form = useProviderAddForm(props);
    const busy = props.phase === "busy";
    const idle = props.phase === "idle";
    const done = props.phase === "done";
    const close = (): void => {
        if (!busy) props.onClose();
    };
    const destination = props.destination;
    const primary = form.primary;
    const words = t().settingsGeneral.providerAdd;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={busy}
                footer={
                    done ? (
                        <Button onClick={props.onClose}>{t().common.action.done}</Button>
                    ) : primary ? (
                        <Button
                            disabled={primary.disabled && !primary.loading}
                            loading={primary.loading}
                            onClick={primary.onClick}
                        >
                            {primary.label}
                        </Button>
                    ) : undefined
                }
                icon="spark"
                onClose={close}
                size="sheet"
                title={words.title}
            >
                <Box
                    className="happy-agent-provider-add"
                    data-flow={props.flow.kind}
                    data-happy-desktop-ui="happy-agent-provider-add"
                >
                    {done ? (
                        <Box
                            className="happy-agent-provider-add__done"
                            data-happy-desktop-ui="happy-agent-provider-add-done"
                        >
                            <Icon name="check-circle" size={20} />
                            <span>{props.done}</span>
                        </Box>
                    ) : (
                        <>
                            {errorBanner(props)}
                            {form.chooser}
                            {form.credential}
                            <Box className="happy-agent-provider-add__divider" />
                            {props.scopeChoice ? (
                                <Box className="happy-agent-provider-add__field">
                                    <span className="happy-agent-provider-add__label">
                                        {words.for}
                                    </span>
                                    <SegmentedControl
                                        aria-label={words.for}
                                        disabled={!idle}
                                        onChange={(to) =>
                                            props.onScopeChange(to === "team" ? "team" : "private")
                                        }
                                        segments={[
                                            { value: "team", label: words.team },
                                            { value: "private", label: words.personal },
                                        ]}
                                        size="small"
                                        value={props.to}
                                    />
                                </Box>
                            ) : null}
                            <Select
                                disabled={!idle}
                                fullWidth
                                label={words.addTo}
                                onValueChange={(value) => {
                                    if (value === NEW_DESTINATION) props.onDestinationNewSelect();
                                    else props.onDestinationSelect(value.slice(1));
                                }}
                                options={[
                                    ...props.destinations.map((option) => ({
                                        // Prefixed so no provider's ID can be taken for "new".
                                        value: `:${option.id}`,
                                        label: option.name,
                                    })),
                                    ...(props.newAllowed
                                        ? [{ value: NEW_DESTINATION, label: words.newProvider }]
                                        : []),
                                ]}
                                {...(props.teamOnly
                                    ? {
                                          hint: words.bedrockTeamOnly,
                                      }
                                    : {})}
                                value={
                                    destination.kind === "new"
                                        ? NEW_DESTINATION
                                        : `:${destination.id}`
                                }
                            />
                            {destination.kind === "new" ? (
                                <TextField
                                    autoComplete="off"
                                    autoFocus
                                    disabled={!idle}
                                    fullWidth
                                    label={words.providerName}
                                    onValueChange={props.onDestinationNameChange}
                                    placeholder={words.providerNamePlaceholder}
                                    value={destination.name}
                                />
                            ) : null}
                            {form.name}
                            {props.onCustomProviderCreate ? (
                                <span className="happy-agent-provider-add__hint">
                                    {words.customQuestion}{" "}
                                    <button
                                        className="happy-agent-provider-add__link"
                                        onClick={props.onCustomProviderCreate}
                                        type="button"
                                    >
                                        {words.customLink}
                                    </button>
                                </span>
                            ) : null}
                        </>
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

/**
 * The same form in a dialog of its own over a provider's sheet: it adds to
 * that provider, so it asks only for the way, the key and the name. With
 * `reauth` it runs one token's sign-in again and asks for nothing else.
 */
export function HappyAgentProviderTokenDialog(props: HappyAgentProviderTokenDialogProps) {
    const form = useProviderAddForm(props);
    const busy = props.phase === "busy";
    const primary = form.primary;
    const close = (): void => {
        if (!busy) props.onClose();
    };
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={busy}
                footer={
                    primary ? (
                        <Button
                            disabled={primary.disabled && !primary.loading}
                            loading={primary.loading}
                            onClick={primary.onClick}
                        >
                            {primary.label}
                        </Button>
                    ) : undefined
                }
                frame="anchored"
                icon={props.reauth ? "repeat" : "plus"}
                onClose={close}
                size="medium"
                subheader={
                    <span className="happy-agent-provider-add__subject">{props.subject}</span>
                }
                title={props.title}
            >
                <Box
                    className="happy-agent-provider-add"
                    data-flow={props.flow.kind}
                    data-happy-desktop-ui={
                        props.reauth
                            ? "happy-agent-provider-reauth"
                            : "happy-agent-provider-token-add"
                    }
                >
                    {errorBanner(props)}
                    {form.chooser}
                    {form.credential}
                    {form.name}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
