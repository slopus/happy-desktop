import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { Button } from "./Button";
import {
    CloudOnboardingProviderMark,
    type CloudOnboardingProvider,
} from "./CloudOnboardingProviderRows";
import { CloudGrokSignIn, cloudGrokPrimaryLabel } from "./CloudGrokSignIn";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { SegmentedControl } from "./SegmentedControl";
import { Spinner } from "./Spinner";
import { TextField } from "./TextField";
import { HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS } from "./pages/settings/HappyAgentProviderAddDialog";
import {
    HappyAgentProviderAuthSelect,
    HappyAgentProviderHeadersEditor,
    happyAgentProviderHeadersComplete,
    type HappyAgentProviderAuth,
    type HappyAgentProviderHeaderRow,
} from "./pages/settings/HappyAgentProviderConnectionFields";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** A provider that is connected in this dialog: every one but a custom endpoint. */
export type CloudOnboardingProviderDialogProvider = Exclude<CloudOnboardingProvider, "custom">;

/** One way to connect a provider: its plan, a Claude setup token, or an API key. */
export type CloudOnboardingProviderWay = "plan" | "token" | "key";

export interface CloudOnboardingProviderDialogProps {
    readonly provider: CloudOnboardingProviderDialogProvider;
    /** The ways this server offers for the provider, plan first. */
    readonly ways: readonly CloudOnboardingProviderWay[];
    readonly way: CloudOnboardingProviderWay;
    /** The server, as the save line names it: "Saved in Acme for everyone to use." */
    readonly team: string;
    /**
     * Where the account is kept: for the team, for the reader alone, or on
     * this computer, for its own Happy Agent, where nobody else shares it.
     */
    readonly saveTo: "team" | "private" | "computer";
    /** Whether the reader may change where it is kept: they may add both for the team and for themselves. */
    readonly saveToSwitchable: boolean;
    /**
     * - `idle`: waiting on the person.
     * - `busy`: a request is out.
     * - `waiting`: a sign-in waits on the vendor's page.
     * - `done`: added.
     */
    readonly phase: "idle" | "busy" | "waiting" | "done";
    /** The sign-in the plan way started, once the server has its page. */
    readonly signIn?: { readonly url: string; readonly userCode?: string };
    /**
     * ChatGPT's plan signs in in the browser, which comes back to this
     * computer by itself, instead of with a device code.
     */
    readonly planBrowser?: boolean;
    /**
     * xAI's plan on Happy Cloud: the reader's own Grok subscription, signed in
     * by a code they ask for. Absent on a computer, whose Grok CLI signs in.
     */
    readonly grokCode?: {
        readonly expiresAt?: number;
        /** A sign-in waits on another device, which alone shows its code. */
        readonly elsewhere?: true;
        /** Adds an xAI API key instead, offered where the sign-in failed. */
        onKeyInstead(): void;
    };
    /** Only on a computer where Happy Agent can install Claude Code itself. */
    readonly claudeInstall?: { readonly busy: boolean; readonly error?: string; onStart(): void };
    /** What the plan's wait says while something before the sign-in runs, such as an install. */
    readonly waiting?: string;
    /** Why the last attempt failed, said where it happened. */
    readonly error?: string;
    /**
     * For a custom Anthropic endpoint: where its requests go instead of
     * Anthropic's own API, how it signs them there and the headers it adds.
     * Absent for an ordinary account.
     */
    readonly endpoint?: {
        /** Empty for Anthropic itself. */
        readonly url: string;
        readonly auth: HappyAgentProviderAuth;
        readonly headers: readonly HappyAgentProviderHeaderRow[];
        onUrlChange(url: string): void;
        onAuthChange(auth: HappyAgentProviderAuth): void;
        onHeadersChange(headers: readonly HappyAgentProviderHeaderRow[]): void;
    };
    /** Whether the reader may set the region every team Bedrock key routes to. */
    readonly regionEditable: boolean;
    onWaySelect(way: CloudOnboardingProviderWay): void;
    onSaveToChange(to: "team" | "private"): void;
    onClose(): void;
    /** The same form again, for one more account. Absent where there is only ever one. */
    onAddAnother?(): void;
    /** Starts the plan's sign-in again after it failed. */
    onSignInStart(): void;
    onSignInCodeSubmit(code: string): void;
    /** Lets go of the browser sign-in and signs in with a device code instead. */
    onSignInCodeInstead?(): void;
    /** Sends the address the browser was left on, where it didn't come back by itself. */
    onSignInAddressSubmit?(address: string): void;
    onSetupTokenSubmit(token: string): void;
    /** A Bedrock key may name the region every team Bedrock key routes to. */
    onApiKeySubmit(secret: string, region?: string): void;
    onAwsKeysSubmit(input: {
        readonly accessKeyId: string;
        readonly secretAccessKey: string;
        readonly region?: string;
    }): void;
    /** Opens a vendor's page; a browser tab when absent. */
    onExternalOpen?(url: string): void;
}

interface Vendor {
    readonly name: string;
    /** Whose page a plan's sign-in is on. */
    readonly site: string;
    /** Who bills a key, and where to make one. */
    readonly keyVendor: string;
    readonly keyLabel: string;
    readonly keyPlaceholder: string;
    readonly keysUrl: string;
    readonly planLabel?: string;
    /**
     * The height of the dialog's tallest view, measured: its key form (Claude's
     * token form is as tall). The card's top is set so that view is centred,
     * and every other view hangs from the same top.
     */
    readonly tallest: number;
}

function vendors(): Readonly<Record<CloudOnboardingProviderDialogProvider, Vendor>> {
    const words = t().onboarding.providerDialog;
    return {
        chatgpt: {
            name: "ChatGPT",
            site: "OpenAI",
            keyVendor: "OpenAI",
            keyLabel: words.openAiKey,
            keyPlaceholder: "sk-…",
            keysUrl: "https://platform.openai.com/api-keys",
            planLabel: words.chatGptPlan,
            tallest: 476,
        },
        claude: {
            name: "Claude",
            site: "Claude",
            keyVendor: "Anthropic",
            keyLabel: words.anthropicKey,
            keyPlaceholder: "sk-ant-…",
            keysUrl: "https://console.anthropic.com/settings/keys",
            planLabel: words.claudePlan,
            tallest: 476,
        },
        xai: {
            name: "xAI",
            site: "xAI",
            keyVendor: "xAI",
            keyLabel: words.xaiKey,
            keyPlaceholder: "xai-…",
            keysUrl: "https://console.x.ai",
            planLabel: words.grokPlan,
            tallest: 362,
        },
        gemini: {
            name: "Google Gemini",
            site: "Google",
            keyVendor: "Google AI Studio",
            keyLabel: words.geminiKey,
            // Google documents no shape for its keys, so none is hinted.
            keyPlaceholder: words.keyPaste,
            keysUrl: "https://aistudio.google.com/apikey",
            tallest: 362,
        },
        bedrock: {
            name: "Amazon Bedrock",
            site: "AWS",
            keyVendor: "AWS",
            keyLabel: words.bedrockKey,
            keyPlaceholder: "ABSK…",
            keysUrl: "https://console.aws.amazon.com/bedrock",
            tallest: 434,
        },
    };
}

function wayLabel(
    provider: CloudOnboardingProviderDialogProvider,
    way: CloudOnboardingProviderWay,
    onComputer: boolean,
) {
    if (way === "plan" && provider === "xai" && !onComputer) return t().onboarding.grokSignIn.name;
    const vendor = vendors()[provider];
    const words = t().onboarding.providerDialog;
    if (way === "plan") return vendor.planLabel ?? vendor.name;
    if (way === "token") return words.setupToken;
    return provider === "bedrock" ? words.awsKeys : vendor.keyLabel;
}

function wayNote(provider: CloudOnboardingProviderDialogProvider, way: CloudOnboardingProviderWay) {
    const vendor = vendors()[provider];
    const words = t().onboarding.providerDialog;
    if (way === "plan") return words.planNote({ plan: vendor.planLabel ?? vendor.name });
    if (way === "token") return words.tokenNote;
    return words.keyNote({ vendor: vendor.keyVendor });
}

/** A visible label over a control that has none of its own. */
function Field(props: {
    readonly label: string;
    readonly note?: string;
    readonly children: ReactNode;
}) {
    return (
        <div className="happy-cloud-provider-field">
            <span className="happy-cloud-provider-field__label">{props.label}</span>
            {props.children}
            {props.note ? <span className="happy-cloud-provider-note">{props.note}</span> : null}
        </div>
    );
}

/** Numbered steps: what to do, in the order to do it. */
function Steps(props: { readonly children: ReactNode }) {
    return <ol className="happy-cloud-provider-steps">{props.children}</ol>;
}

function Step(props: {
    readonly n: number;
    readonly title: string;
    readonly children?: ReactNode;
}) {
    return (
        <li className="happy-cloud-provider-step">
            <span className="happy-cloud-provider-step__n">{`${String(props.n)}.`}</span>
            <div className="happy-cloud-provider-step__body">
                <span className="happy-cloud-provider-step__title">{props.title}</span>
                {props.children}
            </div>
        </li>
    );
}

/**
 * Where the account is saved, said once under the title in every view of the
 * dialog, so the switch never comes and goes while it is open. Only the person
 * changes it; picking a way never does.
 */
export function CloudOnboardingProviderSaveLine(props: {
    readonly team: string;
    readonly saveTo: "team" | "private" | "computer";
    readonly teamOnly: boolean;
    /** Offered: the reader may keep it either way, and nothing is saved yet. */
    readonly switchable: boolean;
    readonly disabled: boolean;
    onChange(to: "team" | "private"): void;
}) {
    const team = props.saveTo === "team" || props.teamOnly;
    const words = t().onboarding.providerDialog;
    if (props.saveTo === "computer")
        return (
            <div
                className="happy-cloud-provider-save"
                data-happy-desktop-ui="cloud-onboarding-provider-save"
            >
                <span className="happy-cloud-provider-save__icon">
                    <Ionicon name="laptop-outline" size={14} />
                </span>
                <span className="happy-cloud-provider-save__text">{words.savedOnComputer}</span>
            </div>
        );
    return (
        <div
            className="happy-cloud-provider-save"
            data-happy-desktop-ui="cloud-onboarding-provider-save"
        >
            <span className="happy-cloud-provider-save__icon">
                {team ? (
                    <Icon name="users" size={14} />
                ) : (
                    <Ionicon name="person-outline" size={14} />
                )}
            </span>
            <span className="happy-cloud-provider-save__text">
                {props.teamOnly
                    ? words.savedTeamOnly
                    : team
                      ? words.savedInTeam({ team: props.team })
                      : words.private}
            </span>
            {props.switchable && !props.teamOnly ? (
                // Held at the line's right edge both ways, so it does not move when it flips.
                <Button
                    disabled={props.disabled}
                    onClick={() => props.onChange(team ? "private" : "team")}
                    size="small"
                    variant="ghost"
                >
                    {team ? words.keepPrivate : words.shareWithTeam}
                </Button>
            ) : null}
        </div>
    );
}

/** The command that makes a Claude setup token, typed as is in every language. */
const CLAUDE_SETUP_TOKEN_COMMAND = "claude setup-token";

/** AWS access keys while they are typed. */
interface AwsDraft {
    readonly accessKeyId: string;
    readonly secretAccessKey: string;
    readonly region: string;
}

const AWS_EMPTY: AwsDraft = { accessKeyId: "", secretAccessKey: "", region: "" };

/**
 * C-372 CloudOnboardingProviderDialog — one provider's dialog in Happy Cloud
 * onboarding's AI step, and nothing about any other provider. It opens the
 * same way for the first account and for another one.
 *
 * Its plan comes first where it has one, then a setup token, then an API key,
 * as a switch at the top of the body. The save line under the title says
 * where the account is kept, in every view. The card is as tall as what it
 * shows: its top is set once so the provider's tallest view is centred, and
 * its header, save line and switch hold still while only the bottom edge
 * moves. It has no Back. What the person types is held here only until it is
 * sent.
 */
export function CloudOnboardingProviderDialog(props: CloudOnboardingProviderDialogProps) {
    const form = useCloudOnboardingProviderForm(props)!;
    const done = props.phase === "done";
    return (
        <ModalOverlay onDismiss={form.close}>
            <Modal
                anchorHeight={form.tallest}
                busy={form.locked}
                className="happy-cloud-provider-dialog"
                {...(form.footer ? { footer: form.footer } : {})}
                frame="anchored"
                leading={
                    <span className="happy-cloud-provider-dialog__chip">
                        <CloudOnboardingProviderMark
                            provider={props.provider}
                            size={props.provider === "bedrock" ? 18 : 16}
                        />
                    </span>
                }
                onClose={form.close}
                size="medium"
                subheader={
                    <CloudOnboardingProviderSaveLine
                        disabled={props.phase === "busy"}
                        onChange={props.onSaveToChange}
                        saveTo={props.saveTo}
                        switchable={props.saveToSwitchable && !done}
                        team={props.team}
                        teamOnly={props.provider === "bedrock"}
                    />
                }
                title={vendors()[props.provider].name}
            >
                {form.body}
            </Modal>
        </ModalOverlay>
    );
}

/** One provider's form, for a dialog of its own or a step of a longer flow. */
export interface CloudOnboardingProviderForm {
    /** The way switch, then the way's own view. */
    readonly body: ReactNode;
    /** Its one button, or Done and Add another once added. */
    readonly footer: ReactNode | undefined;
    /** A request carrying what the person typed is out: nothing may leave until it is answered. */
    readonly locked: boolean;
    /** The provider's tallest view, for an anchored frame. */
    readonly tallest: number;
    /** Lets go of what the person typed. */
    forget(): void;
    /** Closes, unless it is locked. */
    close(): void;
}

/**
 * The form a provider's dialog shows, holding what the person types until it
 * is sent. Nothing while there is no provider, so a flow whose first step
 * picks one keeps one card throughout.
 */
export function useCloudOnboardingProviderForm(
    props: CloudOnboardingProviderDialogProps | undefined,
): CloudOnboardingProviderForm | undefined {
    const [text, setText] = useState("");
    const [region, setRegion] = useState("");
    const [aws, setAws] = useState<AwsDraft | undefined>(AWS_EMPTY);
    if (props === undefined) return undefined;
    return providerForm(props, { text, setText, region, setRegion, aws, setAws });
}

interface Draft {
    readonly text: string;
    setText(text: string): void;
    readonly region: string;
    setRegion(region: string): void;
    readonly aws: AwsDraft | undefined;
    setAws(aws: AwsDraft | undefined): void;
}

function providerForm(
    props: CloudOnboardingProviderDialogProps,
    draft: Draft,
): CloudOnboardingProviderForm {
    const { text, setText, region, setRegion, aws, setAws } = draft;
    const vendor = vendors()[props.provider];
    const words = t().onboarding.providerDialog;
    const done = props.phase === "done";
    const busy = props.phase === "busy";
    const way = props.way;
    // A request carrying what the person typed: nothing may leave until it is answered.
    const locked = busy && (way !== "plan" || props.signIn !== undefined);
    const open = (url: string): void => {
        if (props.onExternalOpen) props.onExternalOpen(url);
        else window.open(url, "_blank", "noopener,noreferrer");
    };
    const forget = (): void => {
        setText("");
        setRegion("");
        setAws(AWS_EMPTY);
    };
    const waySelect = (next: string): void => {
        const chosen = props.ways.find((entry) => entry === next);
        if (!chosen || chosen === way) return;
        forget();
        props.onWaySelect(chosen);
    };
    const keySubmit = (): void => {
        if (props.provider === "bedrock" && aws) {
            props.onAwsKeysSubmit({
                accessKeyId: aws.accessKeyId,
                secretAccessKey: aws.secretAccessKey,
                ...(aws.region.trim() ? { region: aws.region } : {}),
            });
            return;
        }
        const routed = props.provider === "bedrock" ? region.trim() : "";
        props.onApiKeySubmit(text, routed === "" ? undefined : routed);
    };
    const close = (): void => {
        if (!locked) props.onClose();
    };
    const error = props.error;
    let body: ReactNode;
    // The primary stays pressable, as drawn: the store ignores an empty field.
    let primary:
        | { readonly label: string; readonly disabled?: boolean; onClick(): void }
        | undefined;
    if (done)
        body = (
            <div
                className="happy-cloud-provider-success"
                data-happy-desktop-ui="cloud-onboarding-provider-success"
            >
                <span className="happy-cloud-provider-success__title">
                    <Icon name="check" size={18} />
                    {words.connected({ name: props.grokCode ? "Grok" : vendor.name })}
                </span>
                <span className="happy-cloud-provider-success__detail">
                    {words.doneDetail({
                        way: wayLabel(props.provider, way, props.saveTo === "computer"),
                        status:
                            props.saveTo === "computer"
                                ? words.usableHere
                                : props.saveTo === "team" || props.provider === "bedrock"
                                  ? words.usableByTeam({ team: props.team })
                                  : words.usableByYou,
                    })}
                </span>
            </div>
        );
    else if (way === "plan" && props.grokCode) {
        const grok = props.grokCode;
        body = (
            <CloudGrokSignIn
                {...(props.signIn?.userCode
                    ? { code: { url: props.signIn.url, userCode: props.signIn.userCode } }
                    : {})}
                {...(grok.expiresAt === undefined ? {} : { expiresAt: grok.expiresAt })}
                elsewhere={grok.elsewhere === true}
                waiting={props.phase === "waiting"}
                onOpen={open}
                {...(error ? { error, onKeyInstead: grok.onKeyInstead } : {})}
            />
        );
        // Once the code is on screen the sign-in finishes by itself.
        if (props.phase !== "waiting")
            primary = {
                label: cloudGrokPrimaryLabel(grok.elsewhere === true, error !== undefined),
                onClick: props.onSignInStart,
            };
    } else if (way === "plan" && props.provider === "xai") {
        const code = props.signIn?.userCode;
        const signIn = props.signIn;
        body = (
            <Steps>
                <Step n={1} title={words.signInAt({ site: vendor.site })}>
                    <div className="happy-cloud-provider-line">
                        <Button
                            loading={busy && !signIn}
                            onClick={() => {
                                if (signIn) open(signIn.url);
                                else props.onSignInStart();
                            }}
                            size="small"
                            trailingIcon="open-external"
                        >
                            {words.openSite({ site: vendor.site })}
                        </Button>
                        {signIn ? (
                            <CopyButton
                                caption={t().common.action.copyLink}
                                copiedCaption={t().common.state.copied}
                                label={words.copySignInLink}
                                text={signIn.url}
                            />
                        ) : null}
                    </div>
                </Step>
                <Step n={2} title={words.comeBack}>
                    <div
                        className="happy-cloud-provider-wait"
                        data-tone={error ? "attention" : undefined}
                        role="status"
                    >
                        {error ? (
                            <Icon name="alert" size={14} />
                        ) : busy || signIn ? (
                            <Spinner size={14} />
                        ) : null}
                        <span>
                            {error ??
                                (signIn
                                    ? code
                                        ? words.waitingCode({ site: vendor.site, code })
                                        : words.waiting({ site: vendor.site })
                                    : busy
                                      ? (props.waiting ?? words.opening({ site: vendor.site }))
                                      : words.finishesOnSignIn)}
                        </span>
                    </div>
                </Step>
            </Steps>
        );
    } else if (way === "plan" && props.provider === "chatgpt" && props.planBrowser) {
        const signIn = props.signIn;
        const addressSubmit = props.onSignInAddressSubmit;
        body = (
            <Steps>
                <Step n={1} title={words.signInAt({ site: "ChatGPT" })}>
                    <div className="happy-cloud-provider-line">
                        <Button
                            disabled={!signIn}
                            loading={busy && !signIn}
                            onClick={() => {
                                if (signIn) open(signIn.url);
                            }}
                            size="small"
                            trailingIcon="open-external"
                        >
                            {words.openSite({ site: "ChatGPT" })}
                        </Button>
                        {signIn ? (
                            <CopyButton
                                caption={t().common.action.copyLink}
                                copiedCaption={t().common.state.copied}
                                label={words.copySignInLink}
                                text={signIn.url}
                            />
                        ) : null}
                        {props.onSignInCodeInstead ? (
                            <Button
                                disabled={locked}
                                onClick={props.onSignInCodeInstead}
                                size="small"
                                variant="ghost"
                            >
                                {words.useCode}
                            </Button>
                        ) : null}
                    </div>
                </Step>
                <Step n={2} title={words.comeBack}>
                    <div
                        className="happy-cloud-provider-wait"
                        data-tone={error ? "attention" : undefined}
                        role="status"
                    >
                        {error ? <Icon name="alert" size={14} /> : <Spinner size={14} />}
                        <span>
                            {error ??
                                (signIn
                                    ? words.waiting({ site: "ChatGPT" })
                                    : words.opening({ site: "ChatGPT" }))}
                        </span>
                    </div>
                    {props.phase === "idle" ? (
                        <div className="happy-cloud-provider-line">
                            <Button onClick={props.onSignInStart} size="small" variant="secondary">
                                {t().common.action.tryAgain}
                            </Button>
                        </div>
                    ) : signIn && addressSubmit ? (
                        <TextField
                            aria-label={words.addressLabel}
                            autoComplete="off"
                            disabled={locked}
                            fullWidth
                            hint={words.addressHint}
                            onSubmit={() => addressSubmit(text)}
                            onValueChange={setText}
                            // eslint-disable-next-line happy-i18n/no-raw-text -- the shape of a loopback address, the same in every language.
                            placeholder="http://127.0.0.1:…"
                            size="small"
                            value={text}
                        />
                    ) : null}
                </Step>
            </Steps>
        );
    } else if (way === "plan" && props.provider === "chatgpt") {
        const code = props.signIn?.userCode;
        body = (
            <Steps>
                <Step n={1} title={words.copyThisCode}>
                    <div
                        className="happy-cloud-provider-code"
                        data-happy-desktop-ui="cloud-onboarding-provider-code"
                    >
                        <span className="happy-cloud-provider-code__value">
                            {code ?? (error ? null : <Spinner size={16} />)}
                        </span>
                        {code ? (
                            <CopyButton
                                caption={t().common.action.copy}
                                copiedCaption={t().common.state.copied}
                                label={words.copyCode}
                                text={code}
                            />
                        ) : null}
                    </div>
                </Step>
                <Step n={2} title={words.enterAtOpenAi}>
                    <div className="happy-cloud-provider-line">
                        <Button
                            disabled={!code}
                            loading={busy && !props.signIn}
                            onClick={() => {
                                if (!props.signIn || !code) return;
                                void navigator.clipboard?.writeText(code).catch(() => undefined);
                                open(props.signIn.url);
                            }}
                            size="small"
                            trailingIcon="open-external"
                        >
                            {words.copyAndOpen}
                        </Button>
                        {props.signIn ? (
                            <CopyButton
                                caption={t().common.action.copyLink}
                                copiedCaption={t().common.state.copied}
                                label={words.copySignInLink}
                                text={props.signIn.url}
                            />
                        ) : null}
                    </div>
                </Step>
                <Step n={3} title={words.comeBack}>
                    <div
                        className="happy-cloud-provider-wait"
                        data-tone={error ? "attention" : undefined}
                        role="status"
                    >
                        {error ? <Icon name="alert" size={14} /> : <Spinner size={14} />}
                        <span>{error ?? words.waiting({ site: "OpenAI" })}</span>
                    </div>
                    {/* A sign-in that stopped is started again here, so the card
                        keeps the one height every plan view has: no button row. */}
                    {props.phase === "idle" ? (
                        <div className="happy-cloud-provider-line">
                            <Button onClick={props.onSignInStart} size="small" variant="secondary">
                                {t().common.action.tryAgain}
                            </Button>
                        </div>
                    ) : null}
                </Step>
            </Steps>
        );
    } else if (way === "plan") {
        body = (
            <Steps>
                <Step n={1} title={words.signInAt({ site: "Claude" })}>
                    <div className="happy-cloud-provider-line">
                        <Button
                            disabled={!props.signIn}
                            loading={busy && !props.signIn}
                            onClick={() => {
                                if (props.signIn) open(props.signIn.url);
                            }}
                            size="small"
                            trailingIcon="open-external"
                        >
                            {words.openSite({ site: "Claude" })}
                        </Button>
                        {props.signIn ? (
                            <CopyButton
                                caption={t().common.action.copyLink}
                                copiedCaption={t().common.state.copied}
                                label={words.copySignInLink}
                                text={props.signIn.url}
                            />
                        ) : null}
                    </div>
                </Step>
                <Step n={2} title={words.pasteClaudeCode}>
                    <TextField
                        aria-label={words.claudeCode}
                        autoComplete="off"
                        disabled={locked}
                        fullWidth
                        onSubmit={() => props.onSignInCodeSubmit(text)}
                        onValueChange={setText}
                        placeholder={words.claudeCode}
                        value={text}
                        {...(error ? { error } : { hint: words.claudeCodeHint })}
                    />
                </Step>
            </Steps>
        );
        primary =
            props.phase === "idle" && !props.signIn
                ? { label: t().common.action.tryAgain, onClick: props.onSignInStart }
                : {
                      label: t().common.action.connect,
                      onClick: () => props.onSignInCodeSubmit(text),
                  };
    } else if (way === "token") {
        body = (
            <Steps>
                <Step n={1} title={props.claudeInstall ? words.getClaudeCode : words.runInTerminal}>
                    {props.claudeInstall ? (
                        <>
                            <div className="happy-cloud-provider-line">
                                <Button
                                    size="small"
                                    loading={props.claudeInstall.busy}
                                    onClick={props.claudeInstall.onStart}
                                    disabled={locked}
                                >
                                    {words.installClaudeCode}
                                </Button>
                                <span className="happy-cloud-provider-note">
                                    {props.claudeInstall.busy ? words.installing : words.haveToken}
                                </span>
                            </div>
                            {props.claudeInstall.error ? (
                                <span
                                    className="happy-cloud-provider-note"
                                    data-tone="attention"
                                    role="alert"
                                >
                                    {props.claudeInstall.error}
                                </span>
                            ) : null}
                        </>
                    ) : (
                        <>
                            <div className="happy-cloud-provider-command">
                                <code className="happy-cloud-provider-command__text">
                                    {CLAUDE_SETUP_TOKEN_COMMAND}
                                </code>
                                <CopyButton
                                    caption={t().common.action.copy}
                                    copiedCaption={t().common.state.copied}
                                    label={words.copyCommand}
                                    text={CLAUDE_SETUP_TOKEN_COMMAND}
                                />
                            </div>
                            <span className="happy-cloud-provider-note">
                                {words.approveInBrowser}
                            </span>
                        </>
                    )}
                </Step>
                <Step n={2} title={words.pasteToken}>
                    <TextField
                        aria-label={words.setupToken}
                        autoComplete="off"
                        disabled={locked}
                        fullWidth
                        onSubmit={() => props.onSetupTokenSubmit(text)}
                        onValueChange={setText}
                        // eslint-disable-next-line happy-i18n/no-raw-text -- the prefix of an Anthropic token, the same in every language.
                        placeholder="sk-ant-oat01-…"
                        type="password"
                        value={text}
                        {...(error
                            ? { error }
                            : {
                                  hint: busy && props.waiting ? props.waiting : words.tokenHint,
                              })}
                    />
                </Step>
            </Steps>
        );
        primary = {
            label: t().common.action.connect,
            onClick: () => props.onSetupTokenSubmit(text),
        };
    } else if (props.provider === "bedrock") {
        body = (
            <div className="happy-cloud-provider-stack">
                <Field label={words.signWith}>
                    <SegmentedControl
                        aria-label={words.signWith}
                        disabled={locked}
                        fullWidth
                        onChange={(kind) => {
                            setText("");
                            setRegion("");
                            setAws(kind === "aws" ? AWS_EMPTY : undefined);
                        }}
                        segments={[
                            { value: "apiKey", label: words.bedrockKey },
                            { value: "aws", label: words.awsAccessKeys },
                        ]}
                        size="small"
                        value={aws ? "aws" : "apiKey"}
                    />
                </Field>
                {aws ? (
                    <>
                        <div className="happy-cloud-provider-pair">
                            <TextField
                                autoComplete="off"
                                className="happy-cloud-provider-pair__wide"
                                disabled={locked}
                                fullWidth
                                label={words.accessKeyId}
                                onSubmit={keySubmit}
                                onValueChange={(accessKeyId) => setAws({ ...aws, accessKeyId })}
                                // eslint-disable-next-line happy-i18n/no-raw-text -- the prefix of an AWS access key ID, the same in every language.
                                placeholder="AKIA…"
                                value={aws.accessKeyId}
                            />
                            <TextField
                                autoComplete="off"
                                className="happy-cloud-provider-pair__narrow"
                                disabled={locked}
                                fullWidth
                                label={words.region}
                                onSubmit={keySubmit}
                                onValueChange={(value) => setAws({ ...aws, region: value })}
                                // eslint-disable-next-line happy-i18n/no-raw-text -- an AWS region identifier, the same in every language.
                                placeholder="us-east-1"
                                value={aws.region}
                            />
                        </div>
                        <TextField
                            autoComplete="off"
                            disabled={locked}
                            fullWidth
                            label={words.secretAccessKey}
                            onSubmit={keySubmit}
                            onValueChange={(secretAccessKey) => setAws({ ...aws, secretAccessKey })}
                            type="password"
                            value={aws.secretAccessKey}
                            {...(error ? { error } : { hint: words.awsHint })}
                        />
                    </>
                ) : (
                    <div className="happy-cloud-provider-pair">
                        <TextField
                            autoComplete="off"
                            className="happy-cloud-provider-pair__wide"
                            disabled={locked}
                            fullWidth
                            label={words.bedrockKey}
                            onSubmit={keySubmit}
                            onValueChange={setText}
                            placeholder={vendor.keyPlaceholder}
                            type="password"
                            value={text}
                            {...(error
                                ? { error }
                                : props.regionEditable
                                  ? {
                                        hint: words.regionHint,
                                    }
                                  : {})}
                        />
                        {props.regionEditable ? (
                            <TextField
                                autoComplete="off"
                                className="happy-cloud-provider-pair__narrow"
                                disabled={locked}
                                fullWidth
                                label={words.region}
                                onSubmit={keySubmit}
                                onValueChange={setRegion}
                                // eslint-disable-next-line happy-i18n/no-raw-text -- an AWS region identifier, the same in every language.
                                placeholder="us-east-1"
                                value={region}
                            />
                        ) : null}
                    </div>
                )}
            </div>
        );
        primary = {
            label: words.addKeys,
            onClick: keySubmit,
        };
    } else {
        const endpoint = props.provider === "claude" ? props.endpoint : undefined;
        const custom = endpoint !== undefined && endpoint.url.trim() !== "";
        const keyless = custom && endpoint.auth === "none";
        const anthropic = HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS.anthropic;
        body = (
            <>
                {endpoint ? (
                    <TextField
                        autoComplete="off"
                        disabled={locked}
                        fullWidth
                        hint={t().settingsGeneral.providerAdd.endpointHint({
                            vendor: anthropic.name,
                        })}
                        label={t().settingsGeneral.providerAdd.endpoint}
                        onSubmit={keySubmit}
                        onValueChange={endpoint.onUrlChange}
                        placeholder={anthropic.official}
                        value={endpoint.url}
                        {...(keyless && error ? { error } : {})}
                    />
                ) : null}
                {custom ? (
                    <HappyAgentProviderAuthSelect
                        disabled={locked}
                        onChange={endpoint.onAuthChange}
                        value={endpoint.auth}
                        vendor={anthropic}
                    />
                ) : null}
                {keyless ? null : (
                    <TextField
                        autoComplete="off"
                        disabled={locked}
                        fullWidth
                        label={custom ? t().settingsGeneral.customProvider.apiKey : vendor.keyLabel}
                        onSubmit={keySubmit}
                        onValueChange={setText}
                        {...(custom ? {} : { placeholder: vendor.keyPlaceholder })}
                        type="password"
                        value={text}
                        {...(error
                            ? { error }
                            : custom
                              ? {}
                              : {
                                    hint: words.keyHint({ vendor: vendor.keyVendor }),
                                })}
                    />
                )}
                {custom ? (
                    <HappyAgentProviderHeadersEditor
                        disabled={locked}
                        onChange={endpoint.onHeadersChange}
                        rows={endpoint.headers}
                    />
                ) : (
                    <div
                        className="happy-cloud-provider-help"
                        data-happy-desktop-ui="cloud-onboarding-provider-help"
                    >
                        <div className="happy-cloud-provider-help__text">
                            <span className="happy-cloud-provider-help__title">{words.noKey}</span>
                            <span className="happy-cloud-provider-note">
                                {words.createKey({ vendor: vendor.keyVendor })}
                            </span>
                        </div>
                        <Button
                            onClick={() => open(vendor.keysUrl)}
                            size="small"
                            trailingIcon="open-external"
                            variant="secondary"
                        >
                            {words.openSite({ site: vendor.keyVendor })}
                        </Button>
                    </div>
                )}
            </>
        );
        primary = {
            label: words.addKey,
            // A named header without its value is not sent.
            disabled: custom && !happyAgentProviderHeadersComplete(endpoint.headers),
            onClick: keySubmit,
        };
    }
    return {
        body: (
            <>
                {props.ways.length > 1 && !done ? (
                    <Field
                        label={words.connectWith}
                        {...(props.grokCode ? {} : { note: wayNote(props.provider, way) })}
                    >
                        <SegmentedControl
                            aria-label={words.connectWith}
                            disabled={locked}
                            fullWidth
                            onChange={waySelect}
                            segments={props.ways.map((entry) => ({
                                value: entry,
                                label: wayLabel(props.provider, entry, props.saveTo === "computer"),
                            }))}
                            size="medium"
                            value={way}
                        />
                    </Field>
                ) : null}
                {body}
            </>
        ),
        footer: done ? (
            <>
                {props.onAddAnother ? (
                    <Button
                        onClick={() => {
                            forget();
                            props.onAddAnother?.();
                        }}
                        variant="secondary"
                        width={128}
                    >
                        {words.addAnother}
                    </Button>
                ) : null}
                <Button onClick={props.onClose} width={128}>
                    {t().common.action.done}
                </Button>
            </>
        ) : primary ? (
            <Button
                disabled={primary.disabled === true && !locked}
                loading={locked || (busy && props.grokCode !== undefined)}
                onClick={primary.onClick}
                // What Grok's says is longer, and its languages' longer still.
                {...(props.grokCode ? {} : { width: 128 })}
            >
                {primary.label}
            </Button>
        ) : undefined,
        locked,
        // A Grok subscription's tallest view is its refusal, with the key offered.
        tallest:
            props.provider === "xai" && props.saveTo !== "computer" && props.ways.includes("plan")
                ? 448
                : vendor.tallest,
        forget,
        close,
    };
}
