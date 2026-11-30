import { useState } from "react";
import { CopyButton } from "./CopyButton";
import { CloudOnboardingProviderDialog } from "./CloudOnboardingProviderDialog";
import {
    CloudOnboardingProviderMark,
    CloudOnboardingProviderRows,
    type CloudOnboardingProvider,
    type CloudOnboardingProviderRow,
} from "./CloudOnboardingProviderRows";
import type {
    LocalOnboardingAssistant,
    LocalOnboardingAssistantId,
    LocalOnboardingClaudeToken,
    LocalOnboardingCommandCopy,
    LocalOnboardingCustom,
} from "./LocalOnboardingScreen";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { SetupPage, type SetupPageProps } from "./SetupPage";
import { SetupAssistantsReason, type SetupAgentPrompt } from "./SetupAssistants";

/** Which row's dialog is open: one of the three programs, or the custom setup. */
export type LocalOnboardingAiDialog = LocalOnboardingAssistantId | "custom";

export interface LocalOnboardingAiProps {
    /** The page the rows are the body of; the dialogs open beside it, not in its scroll area. */
    readonly page: Omit<SetupPageProps, "children">;
    /** Each program as the machine answered for it; absent while the first check runs. */
    readonly assistants?: readonly LocalOnboardingAssistant[];
    readonly custom?: LocalOnboardingCustom;
    readonly claudeToken?: LocalOnboardingClaudeToken;
    /** What the custom setup's dialog offers to paste into a coding agent. */
    readonly prompts: readonly SetupAgentPrompt[];
    /** A dialog open with the page, for the Blueprint. */
    readonly initialDialog?: LocalOnboardingAiDialog;
    onSignIn?(assistant: LocalOnboardingAssistantId): void;
    onInstall?(assistant: LocalOnboardingAssistantId): void;
    onCancel?(assistant: LocalOnboardingAssistantId): void;
    onClaudeTokenSubmit?(token: string): void;
    onClaudeTokenReset?(): void;
    onCommandCopy?(copy: LocalOnboardingCommandCopy): void;
    onExternalOpen?(url: string): void;
}

/** Each program as the Cloud's row and dialog call the plan it signs in to. */
const PROVIDER: Readonly<
    Record<LocalOnboardingAssistantId, Exclude<CloudOnboardingProvider, "custom" | "bedrock">>
> = { codex: "chatgpt", claude: "claude", grok: "xai" };

/** In the Cloud's order: ChatGPT, Claude, xAI. */
const ORDER: readonly LocalOnboardingAssistantId[] = ["codex", "claude", "grok"];

/** The program's own name, and what its row offers on this computer. */
const PROGRAM: Readonly<
    Record<LocalOnboardingAssistantId, { readonly name: string; readonly offer: string }>
> = {
    codex: { name: "Codex", offer: "Your ChatGPT plan, through Codex" },
    claude: { name: "Claude Code", offer: "Your Claude plan, with a setup token" },
    grok: { name: "Grok", offer: "Your Grok plan, through the Grok CLI" },
};

/** The row's line while it is not connected: where its connecting stands, or what it offers. */
function assistantOffer(assistant: LocalOnboardingAssistant): string {
    const operation = assistant.connect.operation;
    const program = PROGRAM[assistant.id];
    if (operation?.status === "running")
        return operation.kind === "install" ? `Installing ${program.name}…` : "Opening…";
    if (operation?.status === "waiting") return "Waiting for your browser…";
    if (operation?.status === "failed") return operation.message;
    if (assistant.authentication === "checking") return "Checking…";
    if (assistant.authentication === "error")
        return assistant.message ?? "Couldn't verify. Sign in again.";
    return program.offer;
}

/** The custom setup's line: how many configured providers work, or that one needs fixing. */
function customRow(
    custom: LocalOnboardingCustom | undefined,
    onOpen: () => void,
): CloudOnboardingProviderRow {
    const working = (custom?.providers ?? []).filter(
        (provider) => provider.authentication === "valid",
    ).length;
    const broken =
        custom?.authentication === "error" ||
        custom?.providers.some((provider) => provider.authentication === "error") === true;
    return {
        id: "custom",
        accounts: working,
        onOpen,
        offer:
            custom === undefined || custom.authentication === "checking"
                ? "Checking…"
                : broken
                  ? "Couldn't verify. Fix it with your coding agent."
                  : "An API key, Bedrock, a gateway or a proxy",
    };
}

/**
 * Local setup's "Connect your AI", drawn with Happy Cloud's: one row per
 * provider, and one dialog per provider over them. What a row and its dialog
 * do is this computer's own: Codex and Grok install if they are missing and
 * then sign in in the browser through Happy Agent; Claude takes a setup
 * token; a custom setup is made by the coding agent already on the machine,
 * from a prompt copied here. Each program has one sign-in, so a connected row
 * offers no other account.
 */
export function LocalOnboardingAi(props: LocalOnboardingAiProps) {
    const [open, openSet] = useState<LocalOnboardingAiDialog | undefined>(props.initialDialog);
    // Connecting was asked for from the dialog on show, so nothing between the
    // press and the program's first answer reads as stopped.
    const [started, startedSet] = useState(false);
    const assistants = props.assistants;
    const find = (id: LocalOnboardingAssistantId) =>
        assistants?.find((assistant) => assistant.id === id);
    const start = (assistant: LocalOnboardingAssistant): void => {
        if (assistant.id === "claude") return;
        if (!assistant.connect.installed) {
            if (assistant.connect.installable) props.onInstall?.(assistant.id);
        } else props.onSignIn?.(assistant.id);
        startedSet(true);
    };
    const dialogOpen = (id: LocalOnboardingAiDialog): void => {
        openSet(id);
        startedSet(false);
        if (id === "custom") return;
        if (id === "claude") {
            props.onClaudeTokenReset?.();
            return;
        }
        const assistant = find(id);
        const status = assistant?.connect.operation?.status;
        if (
            assistant &&
            assistant.authentication !== "valid" &&
            status !== "running" &&
            status !== "waiting"
        )
            start(assistant);
    };
    const close = (): void => {
        if (open !== undefined && open !== "custom") {
            const status = find(open)?.connect.operation?.status;
            if (status === "running" || status === "waiting") props.onCancel?.(open);
        }
        openSet(undefined);
    };

    const rows: CloudOnboardingProviderRow[] = ORDER.map((id) => {
        const assistant = find(id);
        if (!assistant) return { id: PROVIDER[id], accounts: 0, offer: "Checking…" };
        const connected = assistant.authentication === "valid";
        return {
            id: PROVIDER[id],
            accounts: connected ? 1 : 0,
            single: true,
            onOpen: () => dialogOpen(id),
            ...(connected ? {} : { offer: assistantOffer(assistant) }),
        };
    });
    rows.push(
        assistants
            ? customRow(props.custom, () => dialogOpen("custom"))
            : { id: "custom", accounts: 0, offer: "Checking…" },
    );

    const dialog = (() => {
        if (open === undefined) return null;
        if (open === "custom")
            return (
                <LocalOnboardingCustomDialog
                    {...(props.custom ? { custom: props.custom } : {})}
                    onClose={close}
                    {...(props.onCommandCopy ? { onCommandCopy: props.onCommandCopy } : {})}
                    prompts={props.prompts}
                />
            );
        const assistant = find(open);
        if (!assistant) return null;
        const common = {
            onAddAnother: undefined,
            onApiKeySubmit: () => undefined,
            onAwsKeysSubmit: () => undefined,
            onClose: close,
            ...(props.onExternalOpen ? { onExternalOpen: props.onExternalOpen } : {}),
            onSaveToChange: () => undefined,
            onSignInCodeSubmit: () => undefined,
            onSignInStart: () => start(assistant),
            onWaySelect: () => undefined,
            regionEditable: false,
            saveTo: "computer",
            saveToSwitchable: false,
            team: "",
        } as const;
        if (assistant.id === "claude") {
            const token = props.claudeToken;
            return (
                <CloudOnboardingProviderDialog
                    {...common}
                    {...(token?.phase === "failed" && token.error ? { error: token.error } : {})}
                    onSetupTokenSubmit={(value) => {
                        if (value.trim() !== "") props.onClaudeTokenSubmit?.(value.trim());
                    }}
                    phase={
                        assistant.authentication === "valid" || token?.phase === "saved"
                            ? "done"
                            : token?.phase === "saving"
                              ? "busy"
                              : "idle"
                    }
                    provider="claude"
                    way="token"
                    ways={["token"]}
                />
            );
        }
        const operation = assistant.connect.operation;
        const program = PROGRAM[assistant.id];
        const state: {
            readonly phase: "idle" | "busy" | "waiting" | "done";
            readonly signIn?: { readonly url: string; readonly userCode?: string };
            readonly error?: string;
            readonly waiting?: string;
        } =
            assistant.authentication === "valid"
                ? { phase: "done" }
                : operation?.status === "waiting"
                  ? {
                        phase: "waiting",
                        signIn: {
                            url: operation.url,
                            ...(operation.userCode === undefined
                                ? {}
                                : { userCode: operation.userCode }),
                        },
                    }
                  : operation?.status === "running"
                    ? {
                          phase: "busy",
                          ...(operation.kind === "install"
                              ? { waiting: `Installing ${program.name} on this computer…` }
                              : {}),
                      }
                    : operation?.status === "failed"
                      ? { phase: "idle", error: operation.message }
                      : !assistant.connect.installed && !assistant.connect.installable
                        ? {
                              phase: "idle",
                              error: `Happy can't install ${program.name} on this computer.`,
                          }
                        : assistant.authentication === "checking"
                          ? { phase: "busy", waiting: "Checking your sign-in…" }
                          : assistant.authentication === "error" && assistant.message
                            ? { phase: "idle", error: assistant.message }
                            : started
                              ? { phase: "busy" }
                              : { phase: "idle" };
        return (
            <CloudOnboardingProviderDialog
                {...common}
                {...state}
                onSetupTokenSubmit={() => undefined}
                planSignIn="browser"
                provider={PROVIDER[assistant.id]}
                way="plan"
                ways={["plan"]}
            />
        );
    })();

    return (
        <>
            <SetupPage {...props.page}>
                <CloudOnboardingProviderRows rows={rows} />
            </SetupPage>
            {/* Beside the page, not inside its scroll area: in there the dim would
                paint under the page's pinned corners, and the page would clip it. */}
            {dialog}
        </>
    );
}

/**
 * The custom setup's dialog: what is configured and how its check went, and
 * the prompts that set it up, or fix it, with the coding agent already on the
 * machine. Happy checks what that agent writes by itself.
 */
function LocalOnboardingCustomDialog(props: {
    readonly custom?: LocalOnboardingCustom;
    readonly prompts: readonly SetupAgentPrompt[];
    onClose(): void;
    onCommandCopy?(copy: LocalOnboardingCommandCopy): void;
}) {
    const providers = props.custom?.providers ?? [];
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                anchorHeight={434}
                className="happy-cloud-provider-dialog"
                frame="anchored"
                leading={
                    <span className="happy-cloud-provider-dialog__chip">
                        <CloudOnboardingProviderMark provider="custom" size={16} />
                    </span>
                }
                onClose={props.onClose}
                size="medium"
                title="Custom endpoint"
            >
                <div className="happy-cloud-provider-stack">
                    {providers.length > 0 ? (
                        <div className="happy-local-ai__providers">
                            {providers.map((provider) => (
                                <div
                                    className="happy-local-ai__provider"
                                    data-happy-desktop-ui="local-onboarding-ai-provider"
                                    key={provider.id}
                                >
                                    <span className="happy-local-ai__provider-name">
                                        {provider.name}
                                    </span>
                                    <span
                                        className="happy-cloud-provider-note"
                                        data-happy-desktop-ui="local-onboarding-ai-provider-detail"
                                        data-tone={
                                            provider.authentication === "error"
                                                ? "attention"
                                                : undefined
                                        }
                                    >
                                        {provider.authentication === "valid" ? (
                                            "Ready"
                                        ) : provider.authentication === "checking" ? (
                                            `Checking ${provider.kind}…`
                                        ) : (
                                            <SetupAssistantsReason
                                                text={provider.message ?? "Couldn't verify"}
                                            />
                                        )}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : props.custom?.authentication === "error" ? (
                        <span
                            className="happy-cloud-provider-note"
                            data-happy-desktop-ui="local-onboarding-ai-custom-error"
                            data-tone="attention"
                        >
                            {props.custom.message ?? "Couldn't verify your custom setup."}
                        </span>
                    ) : null}
                    <span className="happy-cloud-provider-note">
                        An API key, Bedrock, a gateway, or a base URL or proxy is set up by the
                        coding agent you already use. Copy a prompt, paste it there, and come back:
                        Happy checks it by itself.
                    </span>
                    {props.prompts.map((prompt) => (
                        <div
                            className="happy-cloud-provider-command"
                            data-happy-desktop-ui="local-onboarding-ai-prompt"
                            key={prompt.id}
                        >
                            <span className="happy-cloud-provider-command__text happy-local-ai__prompt-label">
                                {prompt.label}
                            </span>
                            <CopyButton
                                caption="Copy prompt"
                                copiedCaption="Copied"
                                label={`Copy the prompt "${prompt.label}"`}
                                onCopy={() =>
                                    props.onCommandCopy?.({
                                        assistant: "custom",
                                        kind: "agent-prompt",
                                    })
                                }
                                text={prompt.text}
                            />
                        </div>
                    ))}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
