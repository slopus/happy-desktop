import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { CopyButton } from "./CopyButton";
import {
    CloudOnboardingProviderDialog,
    type CloudOnboardingProviderDialogProvider,
    type CloudOnboardingProviderDialogProps,
    type CloudOnboardingProviderWay,
} from "./CloudOnboardingProviderDialog";
import {
    CloudOnboardingProviderMark,
    CloudOnboardingProviderRows,
    type CloudOnboardingProviderRow,
} from "./CloudOnboardingProviderRows";
import type {
    LocalOnboardingAccountAdd,
    LocalOnboardingAccountType,
    LocalOnboardingAssistant,
    LocalOnboardingAssistantId,
    LocalOnboardingBedrock,
    LocalOnboardingClaudeToken,
    LocalOnboardingCommandCopy,
    LocalOnboardingCustom,
    LocalOnboardingCustomProvider,
} from "./LocalOnboardingScreen";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { SetupPage, type SetupPageProps } from "./SetupPage";
import { SetupAssistantsReason } from "./SetupAssistants";
import { Spinner } from "./Spinner";

/** The providers offered on this computer: Google Gemini connects on Happy Cloud only. */
type LocalOnboardingProvider = Exclude<CloudOnboardingProviderDialogProvider, "gemini">;

/** Which row's dialog is open: a provider, or the custom setup. */
export type LocalOnboardingAiDialog = LocalOnboardingProvider | "custom";

export interface LocalOnboardingAiProps {
    /** The page the rows are the body of; the dialogs open beside it, not in its scroll area. */
    readonly page: Omit<SetupPageProps, "children">;
    steps(progress: number): ReactNode;
    /** Each program as the machine answered for it; absent while the first check runs. */
    readonly assistants?: readonly LocalOnboardingAssistant[];
    readonly custom?: LocalOnboardingCustom;
    readonly claudeToken?: LocalOnboardingClaudeToken;
    readonly accountAdd?: LocalOnboardingAccountAdd;
    /**
     * Happy Agent can add accounts of its own. Without it a provider offers
     * only its program's own sign-in, once, and Bedrock is not listed.
     */
    readonly accountsAddable?: boolean;
    /** The one prompt the custom setup's dialog offers to paste into a coding agent. */
    readonly prompt: string;
    /** A dialog open with the page, for the Blueprint. */
    readonly initialDialog?: LocalOnboardingAiDialog;
    onSignIn?(assistant: "grok"): void;
    onInstall?(assistant: "claude" | "grok"): void;
    onCancel?(assistant: LocalOnboardingAssistantId): void;
    onClaudeTokenSubmit?(token: string): void;
    onClaudeTokenReset?(): void;
    onAccountKeyAdd?(type: "claude" | "codex" | "grok", apiKey: string): void;
    onAccountBedrockAdd?(bedrock: LocalOnboardingBedrock): void;
    onAccountSignInAdd?(type: "grok"): void;
    onAccountTokenAdd?(token: string): void;
    onAccountAddClose?(): void;
    onCommandCopy?(copy: LocalOnboardingCommandCopy): void;
    onExternalOpen?(url: string): void;
}

/** Each provider as Happy Agent types its accounts. */
const TYPE: Readonly<Record<LocalOnboardingProvider, LocalOnboardingAccountType>> = {
    chatgpt: "codex",
    claude: "claude",
    xai: "grok",
    bedrock: "bedrock",
};

/** The program whose own sign-in is a provider's first account, where it has one. */
const PROGRAM: Readonly<
    Partial<
        Record<
            LocalOnboardingProvider,
            { readonly id: LocalOnboardingAssistantId; readonly name: string }
        >
    >
> = {
    chatgpt: { id: "codex", name: "Codex" },
    claude: { id: "claude", name: "Claude Code" },
    xai: { id: "grok", name: "Grok" },
};

/** The ways each provider connects on this computer, plan first. */
const WAYS: Readonly<Record<LocalOnboardingProvider, readonly CloudOnboardingProviderWay[]>> = {
    // ChatGPT plan authorization belongs to Happy Cloud, which standalone setup lacks.
    chatgpt: ["key"],
    claude: ["token", "key"],
    xai: ["plan", "key"],
    bedrock: ["key"],
};

/** What a row offers here where it differs from Happy Cloud's: Grok signs in with its plan too. */
function offers(): Readonly<Partial<Record<LocalOnboardingProvider, string>>> {
    const words = t().onboarding.localAi;
    return { chatgpt: words.openAiKey, xai: words.grokOffer };
}

/** What a row offers where Happy Agent cannot add accounts of its own: no API keys. */
function offersProgram(): Readonly<Record<LocalOnboardingProvider, string>> {
    const words = t().onboarding.localAi;
    return {
        chatgpt: words.chatGptProgram,
        claude: words.claudeProgram,
        xai: words.grokProgram,
        bedrock: words.bedrockProgram,
    };
}

const ROWS: readonly LocalOnboardingProvider[] = ["chatgpt", "claude", "xai", "bedrock"];

/** A configured account that is not a program's own sign-in, by the provider it counts for. */
function providerOf(account: LocalOnboardingCustomProvider): LocalOnboardingAiDialog {
    switch (account.type) {
        case "codex":
            return "chatgpt";
        case "claude":
            return "claude";
        case "grok":
            return "xai";
        case "bedrock":
            return "bedrock";
        default:
            return "custom";
    }
}

/**
 * What one attempt in a dialog goes through: the program's own install and
 * sign-in, or the token saved for it, for a provider's first account; Happy
 * Agent's account routes for every other one, and for every key.
 */
type Attempt = "program" | "account";

interface DialogState {
    readonly phase: "idle" | "busy" | "waiting" | "done";
    readonly signIn?: { readonly url: string; readonly userCode?: string };
    readonly error?: string;
    readonly waiting?: string;
}

/**
 * Local setup's "Connect your AI", drawn with Happy Cloud's: one row per
 * provider, and the provider's dialog over them, adding as many accounts as
 * the person has. Standalone Happy Agent can use existing OpenAI connections
 * and add API keys. Only Happy Cloud starts a ChatGPT plan sign-in. Grok can
 * sign in locally and Claude uses a setup token.
 */
export function LocalOnboardingAi(props: LocalOnboardingAiProps) {
    const addable = props.accountsAddable === true;
    // Without Happy Agent's own accounts a key cannot be added here, and
    // Bedrock, which is only ever keys, is set up by the coding agent instead.
    const ways = (provider: LocalOnboardingProvider) =>
        addable ? WAYS[provider] : WAYS[provider].filter((each) => each !== "key");
    const dialogFor = (id: LocalOnboardingAiDialog): LocalOnboardingAiDialog =>
        id !== "custom" && ways(id).length === 0 ? "custom" : id;
    const [open, openSet] = useState<LocalOnboardingAiDialog | undefined>(
        props.initialDialog && dialogFor(props.initialDialog),
    );
    const [way, waySet] = useState<CloudOnboardingProviderWay>(
        props.initialDialog && props.initialDialog !== "custom"
            ? (ways(props.initialDialog)[0] ?? "plan")
            : "plan",
    );
    const [attempt, attemptSet] = useState<Attempt | undefined>(undefined);
    // Why a form was not sent, said where it was typed.
    const [refusal, refusalSet] = useState<string | undefined>(undefined);
    const assistants = props.assistants;
    const accounts = props.custom?.providers ?? [];
    const program = (provider: LocalOnboardingProvider) => {
        const known = PROGRAM[provider];
        return known ? assistants?.find((assistant) => assistant.id === known.id) : undefined;
    };
    /** The program's own sign-in does not work yet: what is added now is the first account. */
    const first = (provider: LocalOnboardingProvider) => {
        const assistant = program(provider);
        return assistant !== undefined && assistant.authentication !== "valid";
    };
    const reset = () => {
        attemptSet(undefined);
        refusalSet(undefined);
        props.onAccountAddClose?.();
        props.onClaudeTokenReset?.();
    };
    const dialogOpen = (id: LocalOnboardingAiDialog) => {
        reset();
        const shown = dialogFor(id);
        openSet(shown);
        if (shown !== "custom") waySet(ways(shown)[0]!);
    };
    const close = () => {
        if (open !== undefined && open !== "custom" && attempt === "program") {
            const assistant = program(open);
            const status = assistant?.connect.operation?.status;
            if (assistant && (status === "running" || status === "waiting"))
                props.onCancel?.(assistant.id);
        }
        reset();
        openSet(undefined);
    };

    const rows: CloudOnboardingProviderRow[] = [
        ...ROWS.map((provider): CloudOnboardingProviderRow => {
            if (!assistants)
                return { id: provider, accounts: [], offer: t().onboarding.localAi.checking };
            const own = program(provider);
            const added = accounts.filter((account) => providerOf(account) === provider);
            const connected = added
                .filter((account) => account.authentication === "valid")
                .map(({ id, name }) => ({ id, label: name, detail: "Happy Agent" }));
            if (own?.authentication === "valid")
                connected.unshift({
                    id: `program/${own.id}`,
                    label: PROGRAM[provider]!.name,
                    detail: t().onboarding.localAi.thisComputer,
                });
            const offer =
                connected.length > 0
                    ? undefined
                    : ((own
                          ? programOffer(own, PROGRAM[provider]!.name)
                          : added.some((account) => account.authentication === "error")
                            ? t().onboarding.localAi.verifyFailedAdd
                            : undefined) ??
                      (addable ? offers()[provider] : offersProgram()[provider]));
            // Another account needs Happy Agent's own accounts; without them
            // a row opens only while its program's sign-in is still to do,
            // or, for Bedrock, the coding agent's setup.
            const opens =
                addable ||
                (provider !== "chatgpt" &&
                    (connected.length === 0 || first(provider) || !PROGRAM[provider]));
            return {
                id: provider,
                accounts: connected,
                ...(opens ? { onOpen: () => dialogOpen(provider) } : {}),
                ...(offer ? { offer } : {}),
            };
        }),
        customRow(
            accounts.filter((account) => providerOf(account) === "custom"),
            props.custom,
            assistants ? () => dialogOpen("custom") : undefined,
        ),
    ];

    const dialog = ((): CloudOnboardingProviderDialogProps | undefined => {
        if (open === undefined || open === "custom") return;
        const provider = open;
        const type = TYPE[provider];
        const own = program(provider);
        const add = props.accountAdd?.type === type ? props.accountAdd : undefined;
        // An install or sign-in of the program already going is this dialog's
        // first account, whoever started it.
        const status = own?.connect.operation?.status;
        const attemptNow =
            attempt ??
            (own &&
            provider === "xai" &&
            first(provider) &&
            (status === "running" || status === "waiting")
                ? "program"
                : undefined);
        const accountState = (): DialogState => {
            if (!add) return { phase: "busy" };
            if (add.phase === "failed")
                return { phase: "idle", ...(add.error ? { error: add.error } : {}) };
            if (add.phase === "done" && type === "claude" && way === "token") {
                const made = accounts.find((account) => account.id === add.providerId);
                if (made?.authentication === "valid") return { phase: "done" };
                if (made?.authentication === "error")
                    return {
                        phase: "idle",
                        error: made.message ?? t().onboarding.localAi.tokenRefused,
                    };
                return { phase: "busy", waiting: t().onboarding.localAi.checkingToken };
            }
            return { phase: add.phase, ...(add.signIn ? { signIn: add.signIn } : {}) };
        };
        const state: DialogState = refusal
            ? { phase: "idle", error: refusal }
            : attemptNow === "account"
              ? accountState()
              : attemptNow === "program" && own
                ? provider === "claude"
                    ? claudeTokenState(own, props.claudeToken)
                    : programState(own, PROGRAM[provider]!.name)
                : { phase: "idle" };
        const signInStart = () => {
            refusalSet(undefined);
            if (type !== "grok") return;
            if (own && first(provider)) {
                attemptSet("program");
                if (own.connect.installed) props.onSignIn?.(type);
                else if (own.connect.installable) props.onInstall?.(type);
                else
                    refusalSet(
                        t().onboarding.localAi.cantInstall({ name: PROGRAM[provider]!.name }),
                    );
                return;
            }
            attemptSet("account");
            props.onAccountSignInAdd?.(type);
        };
        const install = own?.connect.operation;
        const installError =
            install?.kind === "install" && install.status === "failed"
                ? install.message
                : undefined;
        return {
            ...state,
            ...(provider === "claude" &&
            own &&
            !own.connect.installed &&
            own.connect.installable &&
            props.onInstall
                ? {
                      claudeInstall: {
                          busy: install?.kind === "install" && install.status === "running",
                          ...(installError ? { error: installError } : {}),
                          onStart: () => props.onInstall?.("claude"),
                      },
                  }
                : {}),
            ...(addable ? { onAddAnother: reset } : {}),
            onApiKeySubmit: (secret, region) => {
                refusalSet(undefined);
                const key = secret.trim();
                if (key === "") return;
                if (type === "bedrock") {
                    if (!region) {
                        refusalSet(t().onboarding.localAi.region);
                        return;
                    }
                    attemptSet("account");
                    props.onAccountBedrockAdd?.({ region, bearerToken: key });
                    return;
                }
                attemptSet("account");
                props.onAccountKeyAdd?.(type, key);
            },
            onAwsKeysSubmit: (input) => {
                refusalSet(undefined);
                const accessKeyId = input.accessKeyId.trim();
                const secretAccessKey = input.secretAccessKey.trim();
                if (accessKeyId === "" || secretAccessKey === "") return;
                const region = input.region?.trim();
                if (!region) {
                    refusalSet(t().onboarding.localAi.region);
                    return;
                }
                attemptSet("account");
                props.onAccountBedrockAdd?.({ region, accessKeyId, secretAccessKey });
            },
            onClose: close,
            ...(props.onExternalOpen ? { onExternalOpen: props.onExternalOpen } : {}),
            onSaveToChange: () => undefined,
            onSetupTokenSubmit: (token) => {
                refusalSet(undefined);
                const value = token.trim();
                if (value === "") return;
                if (first("claude")) {
                    attemptSet("program");
                    props.onClaudeTokenSubmit?.(value);
                } else {
                    attemptSet("account");
                    props.onAccountTokenAdd?.(value);
                }
            },
            onSignInCodeSubmit: () => undefined,
            onSignInStart: signInStart,
            onWaySelect: (next) => {
                reset();
                waySet(next);
            },
            provider,
            regionEditable: true,
            saveTo: "computer",
            saveToSwitchable: false,
            team: "",
            way,
            ways: ways(provider),
        };
    })();

    const busy =
        dialog?.phase === "busy" ||
        dialog?.phase === "waiting" ||
        dialog?.claudeInstall?.busy ||
        assistants?.some(
            ({ connect }) =>
                connect.operation?.status === "running" || connect.operation?.status === "waiting",
        );
    const ready = rows.some((row) => row.accounts.length > 0);
    const progress =
        (ready && !open) || dialog?.phase === "done"
            ? 1
            : busy
              ? 0.75
              : open
                ? 0.5
                : assistants
                  ? 0.25
                  : 0.1;
    const page = { ...props.page, steps: props.steps(progress) };
    return (
        <>
            <SetupPage {...page}>
                <CloudOnboardingProviderRows rows={rows} />
            </SetupPage>
            {/* Beside the page, not inside its scroll area: in there the dim would
                paint under the page's pinned corners, and the page would clip it. */}
            {dialog ? <CloudOnboardingProviderDialog {...dialog} /> : null}
            {open === "custom" ? (
                <LocalOnboardingCustomDialog
                    // Everything configured, whatever its type: a gateway in
                    // front of Claude is a Claude account, and it is what the
                    // agent just set up.
                    accounts={accounts}
                    {...(props.custom?.authentication === "error" && props.custom.message
                        ? { message: props.custom.message }
                        : {})}
                    onClose={close}
                    {...(props.onCommandCopy ? { onCommandCopy: props.onCommandCopy } : {})}
                    prompt={props.prompt}
                />
            ) : null}
        </>
    );
}

/** A program's own sign-in, installed first when it is missing, as its dialog shows it. */
function programState(own: LocalOnboardingAssistant, name: string): DialogState {
    const operation = own.connect.operation;
    if (own.authentication === "valid") return { phase: "done" };
    if (operation?.status === "waiting")
        return {
            phase: "waiting",
            signIn: {
                url: operation.url,
                ...(operation.userCode === undefined ? {} : { userCode: operation.userCode }),
            },
        };
    if (operation?.status === "running")
        return operation.kind === "install"
            ? { phase: "busy", waiting: t().onboarding.localAi.installingHere({ name }) }
            : { phase: "busy" };
    if (operation?.status === "failed") return { phase: "idle", error: operation.message };
    if (own.authentication === "checking")
        return { phase: "busy", waiting: t().onboarding.localAi.checkingSignIn };
    return { phase: "busy" };
}

/**
 * Claude's setup token, saved for Claude Code's own sign-in. Happy Agent keeps
 * a token without asking Anthropic, so it is connected only once its check
 * passes.
 */
function claudeTokenState(
    own: LocalOnboardingAssistant,
    token: LocalOnboardingClaudeToken | undefined,
): DialogState {
    if (own.authentication === "valid") return { phase: "done" };
    if (token?.phase === "saved")
        return own.authentication === "error"
            ? { phase: "idle", error: own.message ?? t().onboarding.localAi.tokenRefused }
            : { phase: "busy", waiting: t().onboarding.localAi.checkingToken };
    if (token?.phase === "failed")
        return { phase: "idle", ...(token.error ? { error: token.error } : {}) };
    return { phase: "busy" };
}

/** A provider row's line while nothing of it is connected, from its program's state. */
function programOffer(own: LocalOnboardingAssistant, name: string): string | undefined {
    const operation = own.connect.operation;
    const words = t().onboarding.localAi;
    if (operation?.status === "running")
        return operation.kind === "install" ? words.installing({ name }) : words.opening;
    if (operation?.status === "waiting") return words.waitingBrowser;
    if (operation?.status === "failed") return operation.message;
    if (own.authentication === "checking") return words.checking;
    if (own.authentication === "error") return own.message ?? words.verifyFailedSignIn;
    return undefined;
}

/** The custom endpoint's row: how many of its accounts work, or that one needs fixing. */
function customRow(
    accounts: readonly LocalOnboardingCustomProvider[],
    custom: LocalOnboardingCustom | undefined,
    onOpen: (() => void) | undefined,
): CloudOnboardingProviderRow {
    const working = accounts.filter((account) => account.authentication === "valid");
    const broken =
        custom?.authentication === "error" ||
        accounts.some((account) => account.authentication === "error");
    return {
        id: "custom",
        accounts: working.map(({ id, name }) => ({ id, label: name })),
        ...(onOpen ? { onOpen } : {}),
        ...(working.length > 0
            ? {}
            : {
                  offer:
                      custom === undefined || custom.authentication === "checking"
                          ? t().onboarding.localAi.checking
                          : broken
                            ? t().onboarding.localAi.verifyFailedFix
                            : t().onboarding.localAi.customOffer,
              }),
    };
}

/**
 * The custom setup's dialog: one prompt for the coding agent already on the
 * machine, which reads Happy's own documentation, asks the person about their
 * setup and configures it; then what is configured, each with how its check
 * went, as Happy finds it by itself.
 */
function LocalOnboardingCustomDialog(props: {
    readonly accounts: readonly LocalOnboardingCustomProvider[];
    readonly message?: string;
    readonly prompt: string;
    onClose(): void;
    onCommandCopy?(copy: LocalOnboardingCommandCopy): void;
}) {
    const words = t().onboarding.localAi;
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                anchorHeight={476}
                className="happy-cloud-provider-dialog"
                frame="anchored"
                leading={
                    <span className="happy-cloud-provider-dialog__chip">
                        <CloudOnboardingProviderMark provider="custom" size={16} />
                    </span>
                }
                onClose={props.onClose}
                size="medium"
                title={t().onboarding.providerRows.custom}
            >
                <ol className="happy-cloud-provider-steps">
                    <li className="happy-cloud-provider-step">
                        <span className="happy-cloud-provider-step__n">1.</span>
                        <div className="happy-cloud-provider-step__body">
                            <span className="happy-cloud-provider-step__title">
                                {words.copyThisPrompt}
                            </span>
                            <div
                                className="happy-local-ai__prompt"
                                data-happy-desktop-ui="local-onboarding-ai-prompt"
                            >
                                <p className="happy-local-ai__prompt-text">{props.prompt}</p>
                                <div className="happy-local-ai__prompt-copy">
                                    <CopyButton
                                        caption={words.copyPrompt}
                                        copiedCaption={t().common.state.copied}
                                        label={words.copyPrompt}
                                        onCopy={() =>
                                            props.onCommandCopy?.({
                                                assistant: "custom",
                                                kind: "agent-prompt",
                                            })
                                        }
                                        text={props.prompt}
                                    />
                                </div>
                            </div>
                        </div>
                    </li>
                    <li className="happy-cloud-provider-step">
                        <span className="happy-cloud-provider-step__n">2.</span>
                        <div className="happy-cloud-provider-step__body">
                            <span className="happy-cloud-provider-step__title">
                                {words.pasteIntoAgent}
                            </span>
                            <span className="happy-cloud-provider-note">{words.pasteNote}</span>
                        </div>
                    </li>
                    <li className="happy-cloud-provider-step">
                        <span className="happy-cloud-provider-step__n">3.</span>
                        <div className="happy-cloud-provider-step__body">
                            <span className="happy-cloud-provider-step__title">
                                {words.comeBack}
                            </span>
                            {props.accounts.length > 0 ? (
                                <div className="happy-local-ai__providers">
                                    {props.accounts.map((account) => (
                                        <div
                                            className="happy-local-ai__provider"
                                            data-happy-desktop-ui="local-onboarding-ai-provider"
                                            key={account.id}
                                        >
                                            <div className="happy-local-ai__provider-line">
                                                <span className="happy-local-ai__provider-name">
                                                    {account.name}
                                                </span>
                                                <span
                                                    className="happy-local-ai__provider-state"
                                                    data-tone={
                                                        account.authentication === "error"
                                                            ? "attention"
                                                            : undefined
                                                    }
                                                >
                                                    {account.authentication === "valid"
                                                        ? words.ready
                                                        : account.authentication === "checking"
                                                          ? words.checking
                                                          : words.notWorking}
                                                </span>
                                            </div>
                                            {account.authentication === "error" ? (
                                                <span
                                                    className="happy-cloud-provider-note"
                                                    data-happy-desktop-ui="local-onboarding-ai-provider-detail"
                                                >
                                                    <SetupAssistantsReason
                                                        text={account.message ?? words.verifyFailed}
                                                    />
                                                </span>
                                            ) : null}
                                        </div>
                                    ))}
                                </div>
                            ) : props.message ? (
                                <span
                                    className="happy-cloud-provider-note"
                                    data-happy-desktop-ui="local-onboarding-ai-custom-error"
                                    data-tone="attention"
                                >
                                    {props.message}
                                </span>
                            ) : (
                                <div className="happy-cloud-provider-wait" role="status">
                                    <Spinner size={14} />
                                    <span>{words.picksUp}</span>
                                </div>
                            )}
                        </div>
                    </li>
                </ol>
            </Modal>
        </ModalOverlay>
    );
}
