import { type AssistantMarkName } from "./AssistantMark";
import {
    desktopMobileSetupPage,
    MobileAppCopy,
    desktopMobilePairingOptionsCopy,
    type DesktopMobilePairingOptions,
    type DesktopMobileSetupPreparing,
    type DesktopMobileSetupStep,
} from "./DesktopMobileSetup";
import { OnboardingHelp } from "./OnboardingHelp";
import { OnboardingNode, type OnboardingNodeIdentity } from "./OnboardingNode";
import { OnboardingSteps, type OnboardingStage } from "./OnboardingSteps";
import { LocalOnboardingAi } from "./LocalOnboardingAi";
import { SetupPage, type SetupPageProgress, type SetupPageStatus } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";
import { windowsSandboxSetupPage, type WindowsSandboxSetupState } from "./WindowsSandboxSetup";

/** The coding assistants Happy looks for, and nothing beyond them. */
export type LocalOnboardingAssistantId = "claude" | "codex" | "grok";

/**
 * One Subscriptions card's command the person copied: whose card, and whether
 * it installs, signs in, or is a prompt for their own coding agent. Never the
 * text itself.
 */
/** The shell the official install commands are written for on this machine. */
export type LocalOnboardingInstallShell = "powershell" | "posix";

export interface LocalOnboardingCommandCopy {
    readonly assistant: LocalOnboardingAssistantId | "custom";
    readonly kind: "install" | "sign-in" | "agent-prompt";
}

/**
 * One of them as the machine answered for it: the command is here, or it is
 * not. Whether a command that is here can actually run is the connected Happy Agent's
 * answer rather than the shell's, and the screen showing this carries it.
 */
export interface LocalOnboardingAssistant {
    readonly id: LocalOnboardingAssistantId;
    /** What the daemon proved about the currently configured local credential. */
    readonly authentication: "checking" | "valid" | "invalid" | "error" | "unavailable";
    readonly status: "found" | "missing";
    /** Where the machine keeps it, when it has it. */
    readonly command?: string;
    /** Why it could not be verified, while that is its answer. */
    readonly message?: string;
    /** What Happy Agent can do about it itself: every card is one button. */
    readonly connect: LocalOnboardingAssistantConnect;
}

/** Happy Agent's own install and sign-in for one assistant. */
export interface LocalOnboardingAssistantConnect {
    /** Whether Happy Agent found the program, wherever it lives. */
    readonly installed: boolean;
    /** Whether Happy Agent can install it from the vendor's own installer. */
    readonly installable: boolean;
    /** The install or sign-in going on now, or the one that just failed. */
    readonly operation?: LocalOnboardingAssistantOperation;
}

export type LocalOnboardingAssistantOperation =
    | { readonly kind: "install" | "sign-in"; readonly status: "running" }
    | {
          readonly kind: "sign-in";
          readonly status: "waiting";
          /** The vendor's page that finishes it. */
          readonly url: string;
          /** The code to confirm on that page, for a sign-in on another device. */
          readonly userCode?: string;
      }
    | { readonly kind: "install" | "sign-in"; readonly status: "failed"; readonly message: string };

/** Saving a Claude setup token: idle, on its way, refused, or saved. */
export interface LocalOnboardingClaudeToken {
    readonly phase: "idle" | "saving" | "failed" | "saved";
    readonly error?: string;
}

/**
 * Model access configured some other way than the three CLIs: an API key,
 * Bedrock, a gateway, or more accounts. `invalid` means none is configured.
 */
export interface LocalOnboardingCustom {
    /** The column as a whole: one provider that works is enough to go on. */
    readonly authentication: "checking" | "valid" | "invalid" | "error";
    /** Every provider configured, each with its own check. */
    readonly providers: readonly LocalOnboardingCustomProvider[];
    /** Why nothing could be checked, when the configuration could not be read. */
    readonly message?: string;
}

/** One configured provider and how its check went. */
export interface LocalOnboardingCustomProvider {
    readonly id: string;
    /**
     * Happy Agent's type for it, such as `claude`, `codex`, `grok`, `bedrock`
     * or `openai_compatible`: a second Claude account counts on Claude's row.
     */
    readonly type: string;
    /** Its display name, or its kind and ID, for example "Bedrock · corp-sso". */
    readonly name: string;
    /** What kind it is, as a person names it, for example "Bedrock". */
    readonly kind: string;
    readonly authentication: "checking" | "valid" | "error";
    /** Why it failed, when it did. */
    readonly message?: string;
}

/** An account type Connect your AI adds on this computer, as Happy Agent names it. */
export type LocalOnboardingAccountType = "claude" | "codex" | "grok" | "bedrock";

/** Bedrock's credential: AWS access keys, or a Bedrock API key. Both name a region. */
export type LocalOnboardingBedrock =
    | {
          readonly region: string;
          readonly accessKeyId: string;
          readonly secretAccessKey: string;
      }
    | { readonly region: string; readonly bearerToken: string };

/**
 * An account being added from a provider's dialog, until the dialog closes:
 * the request on its way, a sign-in waiting on the vendor's page, added, or
 * refused with the reason.
 */
export interface LocalOnboardingAccountAdd {
    readonly type: LocalOnboardingAccountType;
    /**
     * The account Happy Agent made, once it has. A saved Claude token is not
     * checked as it is saved, so `done` means it is connected only once this
     * account's own check passes.
     */
    readonly providerId?: string;
    readonly phase: "busy" | "waiting" | "done" | "failed";
    readonly signIn?: { readonly url: string; readonly userCode?: string };
    readonly error?: string;
}

/**
 * The Happy Agent archive arriving, while it is arriving. Counted by the
 * process fetching it; absent before the first byte and after the last.
 */
export interface LocalOnboardingDownload {
    readonly receivedBytes: number;
    readonly totalBytes: number;
}

export type LocalOnboardingAgentSetupPhase =
    | { readonly kind: "preparing" }
    | { readonly download?: LocalOnboardingDownload; readonly kind: "downloading" }
    | { readonly kind: "retrying"; readonly message: string }
    | { readonly kind: "ready"; readonly version: string }
    | { readonly kind: "starting" };

export type LocalOnboardingView =
    | {
          readonly kind: "happy-mobile-desktop";
          readonly step: DesktopMobileSetupStep;
          /**
           * The phone's code is on screen before this computer's Happy Agent
           * answers: how far its setup got, said in the code's place.
           */
          readonly preparing?: LocalOnboardingAgentSetupPhase;
          /**
           * Happy Agent will not start until an AI subscription is connected:
           * said in the code's place, with the way to Subscriptions.
           */
          readonly providersFirst?: boolean;
      }
    | { readonly kind: "checking"; readonly message?: string }
    | { readonly kind: "node-missing" }
    | {
          readonly kind: "agent-setup";
          readonly message?: string;
          readonly phase: LocalOnboardingAgentSetupPhase;
      }
    | { readonly kind: "connecting" }
    | { readonly kind: "connect-failed"; readonly message: string; readonly retrying: boolean }
    | {
          /**
           * This machine's data was written by a newer Happy Agent than the one
           * Happy can run here. Trying again refuses the same way every time,
           * so the only way on is an update.
           */
          readonly kind: "data-newer";
          /** What refused, verbatim. */
          readonly message: string;
          /** The update that would continue, when one is on offer. */
          readonly update?: { readonly version?: string; readonly busy: boolean };
          /** Why the last attempt at that update failed, until the next one. */
          readonly updateError?: string;
      }
    | {
          /**
           * Binary discovery followed by daemon-owned inference verification.
           *
           * Each assistant carries its own answer, and one of them proving out
           * is the whole condition for going on, so there is nothing here about
           * a pass being finished: a second assistant still being checked does
           * not make a subscription that already works any less usable.
           */
          readonly kind: "provider-authentication";
          readonly assistants: readonly LocalOnboardingAssistant[];
          readonly custom: LocalOnboardingCustom;
          /** Which of each vendor's install commands this machine can run. */
          readonly installShell: LocalOnboardingInstallShell;
          /** Saving a Claude setup token, on a Happy Agent that takes one. */
          readonly claudeToken?: LocalOnboardingClaudeToken;
          /** An account being added from a provider's dialog. */
          readonly accountAdd?: LocalOnboardingAccountAdd;
          /**
           * This Happy Agent can add accounts of its own: API keys, Bedrock,
           * and another account beside a program's sign-in. Without it only
           * the programs' own sign-ins and the custom setup are offered.
           */
          readonly accountsAddable?: boolean;
      }
    | {
          /**
           * Setup, revisited. Nothing is owed here — it exists so the first
           * step of the sequence is somewhere a person can go back to and see
           * what Happy put on their machine.
           */
          readonly kind: "agent-ready";
          readonly version?: string;
          readonly nodeVersion?: string;
      }
    | { readonly kind: "examining" }
    /** Windows' sandbox, which only the person's press may set up. */
    | { readonly kind: "windows-sandbox"; readonly state: WindowsSandboxSetupState }
    | { readonly kind: "happy-mobile-checking" }
    | {
          readonly busy: boolean;
          readonly kind: "happy-mobile-offer";
          readonly message?: string;
      }
    /** The direct pairing code; its state is in `happyMobilePairingOptions`. */
    | { readonly kind: "happy-mobile-pairing" }
    | {
          /**
           * Mobile setup is answered and the app is opening. The host shows its
           * workspace for this; there is no further setup page.
           */
          readonly kind: "finishing";
          readonly busy: boolean;
          readonly message?: string;
      };

export interface LocalOnboardingScreenProps {
    readonly showSteps?: boolean;
    /** Opens the custom setup's dialog with the page, for the Blueprint. */
    readonly agentPromptsOpen?: boolean;
    /** Opens Claude's dialog with the page, for the Blueprint. */
    readonly claudeDialogOpen?: boolean;
    readonly appearance: ThemeMode;
    readonly view: LocalOnboardingView;
    /** The Happy Agent being set up, once it has said who it is. */
    readonly node?: OnboardingNodeIdentity;
    /**
     * The steps the bar may send someone to from here, behind or ahead.
     * Absent, every finished step before the current one.
     */
    readonly selectableStages?: readonly OnboardingStage[];
    /** The Windows sandbox step is part of this machine's sequence. */
    readonly sandboxStep?: boolean;
    onAssistantsContinue(): void;
    /** Starts Windows sandbox setup, or retries it after an unfinished attempt. */
    onSandboxSetup?(): void;
    /** Goes on without the Windows sandbox, for Full access only. Not offered when absent. */
    onSandboxSkip?(): void;
    onConnectRetry(): void;
    /** Installs the update a newer-data refusal is waiting for. */
    onAgentUpdate?(): void;
    /** Returns to an earlier step. Absent where stepping back is not offered. */
    onStageSelect?(stage: OnboardingStage): void;
    /** Opens an external page: the host owns how a link leaves the app. */
    onExternalOpen?(url: string): void;
    /** A Subscriptions card's command or prompt was copied. */
    onCommandCopy?(copy: LocalOnboardingCommandCopy): void;
    onHappyMobileConnect(): void;
    onHappyMobileSkip(): void;
    /** Goes to Subscriptions from the phone's page, which comes back once Happy Agent answers. */
    onHappyMobileProvidersFirst?(): void;
    /** The direct pairing code, shown while linking. */
    readonly happyMobilePairingOptions: DesktopMobilePairingOptions;
    /** Asks Happy Agent to run Codex's or Grok's own sign-in. */
    onAssistantSignIn?(assistant: LocalOnboardingAssistantId): void;
    /** Asks Happy Agent to install a missing assistant from its vendor. */
    onAssistantInstall?(assistant: LocalOnboardingAssistantId): void;
    /** Stops the install or sign-in going on for one assistant. */
    onAssistantConnectCancel?(assistant: LocalOnboardingAssistantId): void;
    /** A pasted Claude setup token, for Happy Agent to keep. */
    onClaudeTokenSubmit?(token: string): void;
    /** The Claude dialog opened again: forget how the last save went. */
    onClaudeTokenReset?(): void;
    /** Adds an account with an API key; Happy Agent checks it with the vendor first. */
    onAccountKeyAdd?(type: "claude" | "codex" | "grok", apiKey: string): void;
    onAccountBedrockAdd?(bedrock: LocalOnboardingBedrock): void;
    /** Adds another Codex or Grok account and signs it in in the browser. */
    onAccountSignInAdd?(type: "codex" | "grok"): void;
    /** Adds another Claude account with a setup token. */
    onAccountTokenAdd?(token: string): void;
    /** Stops an add on its way, or forgets how the last one went, as its dialog closes. */
    onAccountAddClose?(): void;
}

/** What a reader is told to run when Happy cannot start their Happy Agent itself. */
const DAEMON_START_COMMAND = "happy-agent start";

/**
 * The download as the button reports it: the counted share and both sizes while
 * an archive is on the way, and an unmeasured wait otherwise.
 *
 * The two ends of a download are genuinely unmeasured rather than zero and one
 * hundred — the release is being looked up, then what arrived is being checked
 * and unpacked — so neither is dressed up as a fraction.
 */
function downloadProgress(download: LocalOnboardingDownload | undefined): SetupPageProgress {
    if (!download || download.totalBytes <= 0) return { kind: "waiting" };
    return {
        detail: `${byteSize(download.receivedBytes)} of ${byteSize(download.totalBytes)}`,
        fraction: download.receivedBytes / download.totalBytes,
        kind: "measured",
    };
}

function agentSetupProgress(phase: LocalOnboardingAgentSetupPhase): SetupPageProgress {
    if (phase.kind === "ready") return { detail: phase.version, fraction: 1, kind: "measured" };
    return phase.kind === "downloading" ? downloadProgress(phase.download) : { kind: "waiting" };
}

/** The whole of setup's status line: what it is doing, as briefly as it can be said. */
function agentSetupStatus(phase: LocalOnboardingAgentSetupPhase): SetupPageStatus {
    switch (phase.kind) {
        case "preparing":
            return { label: "Preparing…", progress: { kind: "waiting" } };
        case "downloading":
            return { label: "Downloading…", progress: downloadProgress(phase.download) };
        case "retrying":
            return { busy: true, label: `${phase.message} Retrying…` };
        case "ready":
        case "starting":
            return { label: "Starting…", progress: agentSetupProgress(phase) };
    }
}

/** The same progress in the phone code's place, where the code will stand once setup is done. */
function agentSetupPreparing(phase: LocalOnboardingAgentSetupPhase): DesktopMobileSetupPreparing {
    switch (phase.kind) {
        case "preparing":
            return { label: "Setting up this computer…" };
        case "downloading": {
            const progress = downloadProgress(phase.download);
            return progress.kind === "measured"
                ? {
                      fraction: progress.fraction,
                      label: `Downloading Happy Agent · ${progress.detail ?? ""}`,
                  }
                : { label: "Downloading Happy Agent…" };
        }
        case "retrying":
            return { label: `${phase.message} Retrying…` };
        case "ready":
        case "starting":
            return { label: "Starting Happy Agent…" };
    }
}

/** A size as someone would say it, at the one decimal a release is worth. */
function byteSize(bytes: number): string {
    if (bytes < 1024) return `${String(bytes)} B`;
    if (bytes < 1024 * 1024) return `${String(Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Each assistant as its column says it: whose mark it carries, the product's
 * name, and the command that name is on this machine.
 *
 * The id is the command, which is why nothing here is looked up twice — but all
 * three are written out separately anyway. What a person is told to install and
 * what they are told to type are not always the same word, and the mark belongs
 * to the company rather than to the command: Codex is OpenAI's, so that is what
 * its mark is called here. Putting the wrong name on somebody else's trademark
 * is not a shortcut worth taking.
 */
const ASSISTANTS: Record<
    LocalOnboardingAssistantId,
    {
        command: string;
        mark: AssistantMarkName;
        name: string;
        /** What the vendor's own install page says to run, when the machine has not got it. */
        install: Record<LocalOnboardingInstallShell, string>;
        /** What signs you in, taken from each vendor's own documentation. */
        signIn: string;
    }
> = {
    claude: {
        command: "claude",
        install: {
            posix: "curl -fsSL https://claude.ai/install.sh | bash",
            // code.claude.com/docs/en/setup, for Windows PowerShell.
            powershell: "irm https://claude.ai/install.ps1 | iex",
        },
        mark: "claude",
        name: "Claude Code",
        signIn: "claude auth login",
    },
    codex: {
        command: "codex",
        // learn.chatgpt.com/docs/codex/cli: the standalone installers come
        // first; npm and Homebrew are offered as alternatives.
        install: {
            posix: "curl -fsSL https://chatgpt.com/codex/install.sh | sh",
            powershell:
                'powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"',
        },
        mark: "openai",
        name: "Codex",
        signIn: "codex login",
    },
    grok: {
        command: "grok",
        install: {
            posix: "curl -fsSL https://x.ai/cli/install.sh | bash",
            // The header of x.ai/cli/install.ps1.
            powershell: "irm https://x.ai/cli/install.ps1 | iex",
        },
        mark: "grok",
        name: "Grok",
        signIn: "grok login",
    },
};

/**
 * One card on the report that follows an install: what is on the machine, and
 * where.
 *
 * A found assistant shows the path the shell gave, because the one question
 * somebody has about a machine that "has" a command is which one it found —
 * two versions on a PATH is the ordinary case, not the exotic one.
 */
/**
 * The command that installs one assistant here. Windows gets the vendors'
 * PowerShell installers: their POSIX one-liners fail there, in PowerShell
 * because `curl` is not curl and in either shell because there is no `bash`.
 */
export function localOnboardingInstallCommand(
    assistant: LocalOnboardingAssistantId,
    shell: LocalOnboardingInstallShell,
): string {
    return ASSISTANTS[assistant].install[shell];
}

/**
 * The one prompt the custom endpoint hands to the coding agent somebody already
 * uses. The agent does the work: it reads Happy's guide, asks how this person
 * reaches their models, writes the provider and reloads Happy.
 */
const AGENT_PROMPT =
    "Help me connect my AI to Happy on this computer. First read Happy's guide, ~/.happy/docs/configuration.md: Providers, Amazon Bedrock, OpenAI-compatible endpoints and Applying configuration changes. Then ask me how I reach my models (an API key, Amazon Bedrock, a company gateway, a proxy or a custom base URL), and look at what this computer already uses, like ~/.claude/settings.json and ~/.codex/config.toml. Add the matching provider to Happy's happy.toml, keeping keys out of the file where the guide allows, check the file is valid and reload Happy as the guide says. Tell me when it's done.";

interface MachineSetupProjection {
    readonly copy?: string;
    readonly status?: SetupPageStatus;
    readonly title: string;
}

const SETUP_COPY = "One-time download for this machine.";
/**
 * Connect your AI says one thing from the moment it opens, in Happy Cloud's
 * words: the rows are where it stands, so the words above them never change
 * while checks come back.
 */
const AI_TITLE = "Connect your AI";
const AI_COPY = "Use a plan you already pay for, or an API key.";
/** The same words on a Happy Agent that cannot add keys yet. */
const AI_COPY_PLANS = "Use a plan you already pay for.";

function machineSetupProject(view: LocalOnboardingView): MachineSetupProjection | undefined {
    if (view.kind === "agent-setup")
        return {
            copy: SETUP_COPY,
            status: agentSetupStatus(view.phase),
            title: "Setting up",
        };
    if (view.kind === "connecting")
        return {
            copy: SETUP_COPY,
            status: { label: "Starting…", progress: { kind: "waiting" } },
            title: "Setting up",
        };
    return undefined;
}

/**
 * First-run setup for this machine, as one machine-setup surface followed by
 * the optional mobile app. Link Mobile App is the last page: answering it, or
 * skipping mobile setup, opens the app.
 *
 * Every state is one `SetupPage`: a picture of what is happening, a sentence
 * naming it, a line explaining it, and at most one thing to do. Download,
 * launch, subscription discovery, and automatic verification retain one transition
 * identity so their live progress changes in place instead of becoming a tour
 * of setup pages.
 *
 * Which stage is showing is entirely the caller's, derived from what is true of
 * the machine rather than from a position someone remembered, so an interrupted
 * install or a restart resumes at the truthful stage. This component only draws
 * it.
 */
export function LocalOnboardingScreen(props: LocalOnboardingScreenProps) {
    const { view } = props;
    const identity = props.node ? <OnboardingNode node={props.node} /> : undefined;
    // Every step is drawn by this one `SetupPage`, never by a component of its
    // own: a different component here would remount the sky and the step bar,
    // and only the page's content is meant to change between steps.
    if (view.kind === "happy-mobile-desktop")
        return (
            <SetupPage
                {...desktopMobileSetupPage({
                    appearance: props.appearance,
                    help: <OnboardingHelp onExternalOpen={props.onExternalOpen} />,
                    ...(identity ? { identity } : {}),
                    step: view.step,
                    ...(props.showSteps === undefined ? {} : { onboarding: props.showSteps }),
                    ...(props.sandboxStep ? { sandboxStep: true } : {}),
                    ...(props.onStageSelect ? { onStageSelect: props.onStageSelect } : {}),
                    ...(props.selectableStages ? { selectableStages: props.selectableStages } : {}),
                    onContinue: props.onHappyMobileConnect,
                    onSkip: props.onHappyMobileSkip,
                    ...(props.onExternalOpen ? { onExternalOpen: props.onExternalOpen } : {}),
                    pairingOptions: props.happyMobilePairingOptions,
                    ...(view.preparing ? { preparing: agentSetupPreparing(view.preparing) } : {}),
                    ...(view.providersFirst && props.onHappyMobileProvidersFirst
                        ? {
                              prerequisite: {
                                  title: "Connect your AI first",
                                  detail: "Happy Agent starts once an AI subscription is connected. Your code comes right after.",
                                  actionLabel: "Connect your AI",
                                  onSelect: props.onHappyMobileProvidersFirst,
                              },
                          }
                        : {}),
                })}
            />
        );
    // Download and start are one machine-setup surface, and discovery and
    // verification another: Subscriptions is laid out differently, so it
    // dissolves in rather than rearranging the setup page in place. Mobile
    // setup begins its own pages after that machine work.
    const transitionKey = (() => {
        switch (view.kind) {
            case "finishing":
            case "happy-mobile-checking":
            case "happy-mobile-offer":
            case "happy-mobile-pairing":
                return view.kind;
            case "examining":
            case "provider-authentication":
                return "local-subscriptions";
            default:
                return "local-agent-setup";
        }
    })();
    const frame = {
        backdrop: { appearance: props.appearance, kind: "sky" },
        transitionKey,
        help: <OnboardingHelp onExternalOpen={props.onExternalOpen} />,
        ...(identity ? { identity } : {}),
        steps: props.showSteps ? (
            <OnboardingSteps
                scope="desktop"
                stage={localOnboardingStage(view)}
                {...(props.selectableStages ? { selectable: props.selectableStages } : {})}
                {...(props.sandboxStep ? { sandbox: true } : {})}
                {...(props.onStageSelect ? { onStageSelect: props.onStageSelect } : {})}
                failed={
                    view.kind === "node-missing" ||
                    view.kind === "connect-failed" ||
                    view.kind === "data-newer"
                }
            />
        ) : undefined,
    } as const;
    const machineSetup = machineSetupProject(view);
    if (machineSetup)
        return (
            <SetupPage
                {...frame}
                className="happy-local-onboarding__machine-setup"
                {...(machineSetup.copy ? { copy: machineSetup.copy } : {})}
                data-testid="local-onboarding-screen"
                scene="owl"
                {...(machineSetup.status ? { status: machineSetup.status } : {})}
                title={machineSetup.title}
            />
        );

    if (view.kind === "examining" || view.kind === "provider-authentication") {
        const ready =
            view.kind === "provider-authentication" &&
            (view.custom.authentication === "valid" ||
                view.assistants.some((assistant) => assistant.authentication === "valid"));
        return (
            <LocalOnboardingAi
                page={{
                    ...frame,
                    action: {
                        disabled: !ready,
                        label: "Continue",
                        onSelect: props.onAssistantsContinue,
                    },
                    // Happy Cloud's AI step, in its frame: the words near the
                    // top, the rows hanging under them.
                    className:
                        "happy-local-onboarding__ai happy-cloud-onboarding happy-cloud-onboarding--wide",
                    copy:
                        view.kind === "provider-authentication" && view.accountsAddable === true
                            ? AI_COPY
                            : AI_COPY_PLANS,
                    "data-testid": "local-onboarding-screen",
                    placement: "top",
                    title: AI_TITLE,
                }}
                {...(view.kind === "provider-authentication"
                    ? {
                          assistants: view.assistants,
                          custom: view.custom,
                          ...(view.claudeToken ? { claudeToken: view.claudeToken } : {}),
                      }
                    : {})}
                {...(props.claudeDialogOpen
                    ? { initialDialog: "claude" as const }
                    : props.agentPromptsOpen
                      ? { initialDialog: "custom" as const }
                      : {})}
                {...(view.kind === "provider-authentication" && view.accountAdd
                    ? { accountAdd: view.accountAdd }
                    : {})}
                accountsAddable={
                    view.kind === "provider-authentication" && view.accountsAddable === true
                }
                prompt={AGENT_PROMPT}
                {...(props.onAssistantSignIn ? { onSignIn: props.onAssistantSignIn } : {})}
                {...(props.onAssistantInstall ? { onInstall: props.onAssistantInstall } : {})}
                {...(props.onAssistantConnectCancel
                    ? { onCancel: props.onAssistantConnectCancel }
                    : {})}
                {...(props.onClaudeTokenSubmit
                    ? { onClaudeTokenSubmit: props.onClaudeTokenSubmit }
                    : {})}
                {...(props.onClaudeTokenReset
                    ? { onClaudeTokenReset: props.onClaudeTokenReset }
                    : {})}
                {...(props.onAccountKeyAdd ? { onAccountKeyAdd: props.onAccountKeyAdd } : {})}
                {...(props.onAccountBedrockAdd
                    ? { onAccountBedrockAdd: props.onAccountBedrockAdd }
                    : {})}
                {...(props.onAccountSignInAdd
                    ? { onAccountSignInAdd: props.onAccountSignInAdd }
                    : {})}
                {...(props.onAccountTokenAdd ? { onAccountTokenAdd: props.onAccountTokenAdd } : {})}
                {...(props.onAccountAddClose ? { onAccountAddClose: props.onAccountAddClose } : {})}
                {...(props.onCommandCopy ? { onCommandCopy: props.onCommandCopy } : {})}
                {...(props.onExternalOpen ? { onExternalOpen: props.onExternalOpen } : {})}
            />
        );
    }

    if (view.kind === "windows-sandbox")
        return (
            <SetupPage
                {...windowsSandboxSetupPage({
                    appearance: props.appearance,
                    help: frame.help,
                    ...(identity ? { identity } : {}),
                    state: view.state,
                    ...(frame.steps ? { steps: frame.steps } : {}),
                    onContinue: () => props.onSandboxSetup?.(),
                    ...(props.onSandboxSkip ? { onSkip: props.onSandboxSkip } : {}),
                })}
            />
        );

    if (view.kind === "agent-ready")
        return (
            <SetupPage
                {...frame}
                action={{ label: "Continue", onSelect: props.onAssistantsContinue }}
                copy="Installed and connected."
                data-testid="local-onboarding-screen"
                scene="owl"
                title="Happy Agent is running"
            >
                <div className="happy-local-onboarding__facts">
                    {view.version ? <span>Happy Agent {view.version}</span> : null}
                    {view.nodeVersion ? <span>Node {view.nodeVersion}</span> : null}
                </div>
            </SetupPage>
        );

    if (view.kind === "checking")
        return (
            <SetupPage
                {...frame}
                data-testid="local-onboarding-screen"
                scene="snail"
                status={{ busy: true, label: view.message ?? "Checking…" }}
                title="Checking this machine"
            />
        );

    if (view.kind === "node-missing")
        return (
            <SetupPage
                {...frame}
                copy="Install Node.js to continue."
                data-testid="local-onboarding-screen"
                scene="wand"
                status={{ busy: true, label: "Waiting for Node.js…" }}
                title="Node.js is required"
            />
        );

    const skipMobile = { label: "Skip mobile setup", onSelect: props.onHappyMobileSkip };

    if (view.kind === "happy-mobile-checking")
        return (
            <SetupPage
                {...frame}
                data-testid="local-onboarding-screen"
                scene="snail"
                secondary={skipMobile}
                status={{ busy: true, label: "Checking…" }}
                title="Checking Happy Mobile"
            />
        );

    if (view.kind === "happy-mobile-offer")
        return (
            <SetupPage
                {...frame}
                action={{
                    busy: view.busy,
                    label: "Link Mobile App",
                    onSelect: props.onHappyMobileConnect,
                }}
                className="happy-local-onboarding__mobile"
                copy={<MobileAppCopy onExternalOpen={props.onExternalOpen} />}
                data-testid="local-onboarding-screen"
                scene="alien-monster"
                secondary={skipMobile}
                {...(view.message ? { status: { label: view.message } } : {})}
                title="Get Mobile App"
            />
        );

    if (view.kind === "happy-mobile-pairing")
        return (
            <SetupPage
                {...frame}
                className="happy-local-onboarding__mobile happy-local-onboarding__mobile-options"
                copy={desktopMobilePairingOptionsCopy(props.happyMobilePairingOptions)}
                data-testid="local-onboarding-screen"
                placement="centered"
                {...(props.happyMobilePairingOptions.completed
                    ? { action: { label: "Continue", onSelect: props.onHappyMobileConnect } }
                    : { secondary: skipMobile })}
                title={
                    props.happyMobilePairingOptions.completed
                        ? "Mobile App Linked"
                        : "Scan This Code"
                }
            >
                {props.happyMobilePairingOptions.view}
            </SetupPage>
        );

    if (view.kind === "connect-failed")
        return (
            <SetupPage
                {...frame}
                action={{
                    busy: view.retrying,
                    label: "Try again",
                    onSelect: props.onConnectRetry,
                }}
                command={DAEMON_START_COMMAND}
                copy="Run the command below, then retry."
                data-testid="local-onboarding-screen"
                scene="owl"
                // Whatever actually refused, verbatim, so a daemon failing for a
                // nameable reason does not look like a button that does nothing.
                status={{ label: view.message }}
                title="Can't reach Happy Agent"
            />
        );

    if (view.kind === "data-newer")
        return (
            <SetupPage
                {...frame}
                {...(view.update && props.onAgentUpdate
                    ? {
                          action: {
                              busy: view.update.busy,
                              label: view.update.version
                                  ? `Update to ${view.update.version}`
                                  : "Update Happy Agent",
                              onSelect: props.onAgentUpdate,
                              width: 280,
                          },
                          ...(view.updateError ? { status: { label: view.updateError } } : {}),
                      }
                    : {
                          // Nothing to press: Happy checks for the update by
                          // itself and offers it here as soon as there is one.
                          status: { busy: true, label: "Waiting for a newer Happy Agent…" },
                      })}
                // What refused, verbatim: it names the version the data needs.
                copy={view.message}
                data-testid="local-onboarding-screen"
                scene="owl"
                title="Update Happy Agent to continue"
            />
        );

    return null;
}

/** Which step of the bar a view belongs to. */
export function localOnboardingStage(view: LocalOnboardingView): OnboardingStage {
    switch (view.kind) {
        case "examining":
        case "provider-authentication":
            return "subscriptions";
        case "windows-sandbox":
            return "sandbox";
        case "happy-mobile-desktop":
        case "happy-mobile-checking":
        case "happy-mobile-offer":
        case "happy-mobile-pairing":
        case "finishing":
            return "get-app";
        default:
            return "setup";
    }
}
