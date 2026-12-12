import type { ReactNode } from "react";
import { LocalOnboardingScreen, type LocalOnboardingView } from "../../src/LocalOnboardingScreen";
import type { OnboardingNodeIdentity } from "../../src/OnboardingNode";
import type { OnboardingStage } from "../../src/OnboardingSteps";
import { OnboardingMore } from "../../src/OnboardingHelp";
import { ThemeScope } from "../../src/ThemeScope";
import type { WelcomeSlide } from "../../src/WelcomeDeck";
import { WelcomeScreen } from "../../src/WelcomeScreen";
import {
    windowsSandboxSetupPage,
    type WindowsSandboxSetupProps,
} from "../../src/WindowsSandboxSetup";
import { SetupPage } from "../../src/SetupPage";
import { SplashCover } from "../../src/SplashCover";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import type { DesktopMobilePairingOptions } from "../../src/DesktopMobileSetup";
import {
    customProviders,
    customProvidersAssistants,
    customProvidersChecking,
} from "./customProviderFixtures";
import { direct } from "./mobilePairingFixtures";
import { linkPairingOptions, setupPairingOptions } from "./mobilePairingSpecimens";

/** The sandbox step drawn alone, the way the flow's retained `SetupPage` draws it. */
function WindowsSandboxSetup(props: WindowsSandboxSetupProps) {
    return <SetupPage {...windowsSandboxSetupPage(props)} />;
}

/** The page plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-014";

const noop = () => undefined;

/** What setup shows a phone: the direct code, `starting` while it is on its way. */
function appPairingOptions(starting = false): DesktopMobilePairingOptions {
    return linkPairingOptions({ direct: starting ? direct.loading : direct.waiting });
}

/** The window Happy opens at, and the smallest one it allows. */
const windows = [
    { id: "default", width: 1100, height: 760 },
    { id: "minimum", width: 720, height: 640 },
] as const;

/* The app's first slide, word for word, so the pitch reads as it ships. */
const pitch: readonly WelcomeSlide[] = [
    {
        art: { kind: "logo" },
        copy: "Happy integrates models, teams, and compute into one open-source app.",
        id: "happy",
        title: "Any model. Your team. One app.",
    },
];

/** The welcome's toggle as the app words it; Local is the way into this flow. */
const welcomeWays = {
    label: "Where Happy runs",
    ways: [
        {
            actionLabel: "Set up Happy on this computer",
            id: "local",
            label: "Local",
            onAction: noop,
        },
        {
            actionLabel: "Sign up",
            id: "cloud",
            label: "Happy Cloud",
            onAction: noop,
            tag: "Beta",
        },
    ],
} as const;

/** The machine being set up, as its Happy Agent names itself; no picture, so its placeholder. */
const node: OnboardingNodeIdentity = { name: "Studio Mac", placeholderSeed: "Studio Mac" };

function onboarding(
    view: LocalOnboardingView,
    selectableStages?: readonly OnboardingStage[],
    agentPromptsOpen = false,
    appearance: "dark" | "light" = "dark",
    pairingOptions: DesktopMobilePairingOptions = appPairingOptions(),
) {
    // Until Happy Agent is installed and running there is no machine to name.
    const named =
        view.kind !== "checking" &&
        view.kind !== "node-missing" &&
        view.kind !== "agent-setup" &&
        view.kind !== "connecting";
    return (
        <LocalOnboardingScreen
            happyMobilePairingOptions={pairingOptions}
            agentPromptsOpen={agentPromptsOpen}
            appearance={appearance}
            {...(named ? { node } : {})}
            onAssistantsContinue={noop}
            onConnectRetry={noop}
            onExternalOpen={noop}
            onHappyMobileConnect={noop}
            onHappyMobileProvidersFirst={noop}
            onHappyMobileSkip={noop}
            onStageSelect={noop}
            showSteps
            view={view}
            {...(selectableStages ? { selectableStages } : {})}
        />
    );
}

/**
 * Subscriptions where Happy Agent signs the assistants in itself: each card's
 * button carries its state, and a connected one says so in words.
 */
function connectOnboarding(view: LocalOnboardingView) {
    return (
        <LocalOnboardingScreen
            happyMobilePairingOptions={setupPairingOptions()}
            appearance="dark"
            node={node}
            onAssistantConnectCancel={noop}
            onAssistantInstall={noop}
            onAssistantSignIn={noop}
            onAssistantsContinue={noop}
            onClaudeTokenSubmit={noop}
            onConnectRetry={noop}
            onExternalOpen={noop}
            onHappyMobileConnect={noop}
            onHappyMobileSkip={noop}
            onStageSelect={noop}
            showSteps
            view={view}
        />
    );
}

/** Claude to connect, Codex connected, Grok waiting on its page with a device code. */
const connectSubscriptions: LocalOnboardingView = {
    assistants: [
        {
            authentication: "invalid",
            connect: { installable: true, installed: true },
            id: "claude",
            status: "found",
        },
        {
            authentication: "valid",
            connect: { installable: true, installed: true },
            id: "codex",
            status: "found",
        },
        {
            authentication: "invalid",
            connect: {
                installable: true,
                installed: true,
                operation: {
                    kind: "sign-in",
                    status: "waiting",
                    url: "https://accounts.x.ai/device",
                    userCode: "WDJB-MJHT",
                },
            },
            id: "grok",
            status: "found",
        },
    ],
    custom: { authentication: "invalid", providers: [] },
    kind: "provider-authentication",
    installShell: "posix",
};

/** Still checking Claude, installing Codex, and a Grok sign-in that did not finish. */
const connectBusySubscriptions: LocalOnboardingView = {
    assistants: [
        {
            authentication: "checking",
            connect: { installable: true, installed: true },
            id: "claude",
            status: "found",
        },
        {
            authentication: "unavailable",
            connect: {
                installable: true,
                installed: false,
                operation: { kind: "install", status: "running" },
            },
            id: "codex",
            status: "missing",
        },
        {
            authentication: "invalid",
            connect: {
                installable: true,
                installed: true,
                operation: { kind: "sign-in", message: "Sign-in was cancelled.", status: "failed" },
            },
            id: "grok",
            status: "found",
        },
    ],
    custom: { authentication: "invalid", providers: [] },
    kind: "provider-authentication",
    installShell: "posix",
};

/** First run in the order a new person meets it, one happy path, then a restart. */
/** One of each card state side by side: signed in, not installed, not signed in, custom. */
const mixedSubscriptions: LocalOnboardingView = {
    assistants: [
        {
            connect: { installable: true, installed: true },
            authentication: "valid",
            command: "/opt/homebrew/bin/claude",
            id: "claude",
            status: "found",
        },
        {
            connect: { installable: true, installed: false },
            authentication: "unavailable",
            id: "codex",
            status: "missing",
        },
        {
            connect: { installable: true, installed: true },
            authentication: "invalid",
            command: "/usr/local/bin/grok",
            id: "grok",
            status: "found",
        },
    ],
    custom: { authentication: "invalid", providers: [] },
    kind: "provider-authentication",
    installShell: "posix",
};

/**
 * Checks that settled as failed: Claude Code behind a custom base URL that did
 * not answer, and a Claude-type provider in `happy.toml` that failed the same way.
 */
const unverifiedSubscriptions: LocalOnboardingView = {
    assistants: [
        {
            connect: { installable: true, installed: true },
            authentication: "error",
            command: "/opt/homebrew/bin/claude",
            id: "claude",
            message: "Timed out after 60s",
            status: "found",
        },
        {
            connect: { installable: true, installed: false },
            authentication: "unavailable",
            id: "codex",
            status: "missing",
        },
        {
            connect: { installable: true, installed: false },
            authentication: "unavailable",
            id: "grok",
            status: "missing",
        },
    ],
    custom: {
        authentication: "error",
        providers: [
            {
                authentication: "error",
                id: "work-proxy",
                kind: "Claude",
                type: "claude",
                message: "Couldn't reach https://llm-proxy.internal: connection refused",
                name: "Work proxy",
            },
        ],
    },
    kind: "provider-authentication",
    installShell: "posix",
};

const screens: readonly {
    appearance?: "dark" | "light";
    id: string;
    label: string;
    render: () => ReactNode;
}[] = [
    {
        id: "welcome",
        label: "Welcome deck · first slide",
        render: () => (
            <WelcomeScreen
                appearance="dark"
                backdrop={{ kind: "sky" }}
                menu={<OnboardingMore onExternalOpen={noop} />}
                onAppearanceChange={noop}
                slides={pitch}
                ways={welcomeWays}
            />
        ),
    },
    {
        appearance: "light",
        id: "welcome-light",
        label: "Welcome deck · native light palette",
        render: () => (
            <WelcomeScreen
                appearance="light"
                backdrop={{ kind: "sky" }}
                menu={<OnboardingMore onExternalOpen={noop} />}
                onAppearanceChange={noop}
                slides={pitch}
                ways={welcomeWays}
            />
        ),
    },
    {
        id: "connect-phone-downloading",
        label: "Get Mobile App · the next screen, while Happy Agent downloads",
        render: () =>
            onboarding(
                {
                    kind: "happy-mobile-desktop",
                    step: { kind: "link" },
                    preparing: {
                        download: {
                            receivedBytes: 61 * 1024 * 1024,
                            totalBytes: 148 * 1024 * 1024,
                        },
                        kind: "downloading",
                    },
                },
                undefined,
                false,
                "dark",
                appPairingOptions(true),
            ),
    },
    {
        id: "connect-phone-starting",
        label: "Get Mobile App · Happy Agent starting",
        render: () =>
            onboarding(
                {
                    kind: "happy-mobile-desktop",
                    step: { kind: "link" },
                    preparing: { kind: "starting" },
                },
                undefined,
                false,
                "dark",
                appPairingOptions(true),
            ),
    },
    {
        id: "connect-phone-ai-first",
        label: "Get Mobile App · an AI subscription comes first",
        render: () =>
            onboarding(
                { kind: "happy-mobile-desktop", step: { kind: "link" }, providersFirst: true },
                undefined,
                false,
                "dark",
                appPairingOptions(true),
            ),
    },
    {
        id: "connect-code-loading",
        label: "Get Mobile App · code on its way",
        render: () =>
            onboarding(
                { kind: "happy-mobile-desktop", step: { kind: "link" } },
                undefined,
                false,
                "dark",
                appPairingOptions(true),
            ),
    },
    {
        id: "connect-phone",
        label: "Get Mobile App · one code",
        render: () => onboarding({ kind: "happy-mobile-desktop", step: { kind: "link" } }),
    },
    {
        appearance: "light",
        id: "connect-phone-light",
        label: "Get Mobile App · one code · light appearance",
        render: () =>
            onboarding(
                { kind: "happy-mobile-desktop", step: { kind: "link" } },
                undefined,
                false,
                "light",
            ),
    },
    {
        id: "phone-connected",
        label: "Link Mobile App · linked, the last page",
        render: () =>
            onboarding({ kind: "happy-mobile-desktop", step: { kind: "connected", online: true } }),
    },
    {
        id: "setup-downloading",
        label: "Setup · downloading Happy Agent, on this desktop only",
        render: () =>
            onboarding({
                kind: "agent-setup",
                phase: {
                    download: { receivedBytes: 61 * 1024 * 1024, totalBytes: 148 * 1024 * 1024 },
                    kind: "downloading",
                },
            }),
    },
    {
        id: "setup-starting",
        label: "Setup · starting Happy Agent",
        render: () => onboarding({ kind: "agent-setup", phase: { kind: "starting" } }),
    },
    {
        id: "subscriptions-checking",
        label: "Subscriptions · checking",
        render: () => onboarding({ kind: "examining" }),
    },
    {
        id: "subscriptions-sign-in",
        label: "Subscriptions · none signed in yet",
        render: () =>
            onboarding({
                assistants: [
                    {
                        connect: { installable: true, installed: true },
                        authentication: "invalid",
                        command: "/opt/homebrew/bin/claude",
                        id: "claude",
                        status: "found",
                    },
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "codex",
                        status: "missing",
                    },
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "grok",
                        status: "missing",
                    },
                ],
                custom: { authentication: "invalid", providers: [] },
                kind: "provider-authentication",
                installShell: "posix",
            }),
    },
    {
        id: "subscriptions-empty",
        label: "Subscriptions · nothing on this machine",
        render: () =>
            onboarding({
                assistants: [
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "claude",
                        status: "missing",
                    },
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "codex",
                        status: "missing",
                    },
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "grok",
                        status: "missing",
                    },
                ],
                custom: { authentication: "invalid", providers: [] },
                kind: "provider-authentication",
                installShell: "posix",
            }),
    },
    {
        id: "subscriptions-agent-prompts",
        label: "Subscriptions · set up with your agent",
        render: () =>
            onboarding(
                {
                    assistants: [
                        {
                            connect: { installable: true, installed: false },
                            authentication: "unavailable",
                            id: "claude",
                            status: "missing",
                        },
                        {
                            connect: { installable: true, installed: false },
                            authentication: "unavailable",
                            id: "codex",
                            status: "missing",
                        },
                        {
                            connect: { installable: true, installed: false },
                            authentication: "unavailable",
                            id: "grok",
                            status: "missing",
                        },
                    ],
                    custom: { authentication: "invalid", providers: [] },
                    kind: "provider-authentication",
                    installShell: "posix",
                },
                undefined,
                true,
            ),
    },
    {
        id: "subscriptions-unverified",
        label: "Subscriptions · couldn't verify",
        render: () => onboarding(unverifiedSubscriptions),
    },
    {
        id: "subscriptions-unverified-prompts",
        label: "Subscriptions · couldn't verify, custom endpoint with your agent",
        render: () => onboarding(unverifiedSubscriptions, undefined, true),
    },
    {
        id: "subscriptions-custom-ready",
        label: "Subscriptions · custom configuration ready",
        render: () =>
            onboarding({
                assistants: [
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "claude",
                        status: "missing",
                    },
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "codex",
                        status: "missing",
                    },
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "grok",
                        status: "missing",
                    },
                ],
                custom: {
                    authentication: "valid",
                    providers: [
                        {
                            authentication: "valid",
                            id: "corp-bedrock",
                            kind: "Bedrock",
                            type: "bedrock",
                            name: "Bedrock · corp-bedrock",
                        },
                    ],
                },
                kind: "provider-authentication",
                installShell: "posix",
            }),
    },
    {
        id: "subscriptions-custom-checking",
        label: "Subscriptions · custom providers, each checked on its own",
        render: () =>
            onboarding({
                assistants: customProvidersAssistants("checking"),
                custom: { authentication: "valid", providers: customProvidersChecking },
                kind: "provider-authentication",
                installShell: "posix",
            }),
    },
    {
        id: "subscriptions-custom-settled",
        label: "Subscriptions · custom providers, each with its own answer",
        render: () =>
            onboarding({
                assistants: customProvidersAssistants("invalid"),
                custom: { authentication: "valid", providers: customProviders },
                kind: "provider-authentication",
                installShell: "posix",
            }),
    },
    {
        id: "subscriptions-ready",
        label: "Subscriptions · one signed in",
        render: () =>
            onboarding({
                assistants: [
                    {
                        connect: { installable: true, installed: true },
                        authentication: "valid",
                        command: "/opt/homebrew/bin/claude",
                        id: "claude",
                        status: "found",
                    },
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "codex",
                        status: "missing",
                    },
                    {
                        connect: { installable: true, installed: false },
                        authentication: "unavailable",
                        id: "grok",
                        status: "missing",
                    },
                ],
                custom: { authentication: "invalid", providers: [] },
                kind: "provider-authentication",
                installShell: "posix",
            }),
    },
    {
        id: "subscriptions-connect",
        label: "Subscriptions · connect, connected, waiting on the browser",
        render: () => connectOnboarding(connectSubscriptions),
    },
    {
        id: "subscriptions-connect-busy",
        label: "Subscriptions · checking, installing, sign-in failed",
        render: () => connectOnboarding(connectBusySubscriptions),
    },
    {
        id: "subscriptions-mixed",
        label: "Subscriptions · every card state",
        render: () => onboarding(mixedSubscriptions),
    },
    {
        id: "subscriptions-mixed-accounts",
        label: "Subscriptions · every card state, on a Happy Agent with accounts: keys and Add another",
        render: () => onboarding({ ...mixedSubscriptions, accountsAddable: true }),
    },
    {
        appearance: "light",
        id: "subscriptions-mixed-light",
        label: "Subscriptions · every card state, light appearance",
        render: () => onboarding(mixedSubscriptions, undefined, false, "light"),
    },
    ...(["before", "waiting", "unfinished"] as const).map((state) => ({
        id: `windows-sandbox-${state}`,
        label: `Sandbox · Windows · ${state}`,
        render: () => (
            <WindowsSandboxSetup appearance="dark" state={state} onContinue={noop} onSkip={noop} />
        ),
    })),
    {
        appearance: "light",
        id: "windows-sandbox-before-light",
        label: "Sandbox · Windows · light appearance",
        render: () => (
            <WindowsSandboxSetup
                appearance="light"
                state="before"
                onContinue={noop}
                onSkip={noop}
            />
        ),
    },
    {
        id: "restart",
        label: "Any later launch · until the workspace is ready",
        render: () => (
            <SplashCover quiet ready={false}>
                {null}
            </SplashCover>
        ),
    },
];

export function OnboardingFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="First run as one happy path, every screen at the window Happy opens at and at its minimum window. Each viewport is named for `pnpm blueprint:screens`."
            title="Onboarding flow"
        >
            {windows.flatMap((window) =>
                screens.map((screen, index) => {
                    const number = String(index + 1).padStart(2, "0");
                    return (
                        <FullScreenSpecimen
                            key={`${window.id}-${screen.id}`}
                            detail={`${String(window.width)} × ${String(window.height)} · ${window.id} window`}
                            label={screen.label}
                            number={number}
                            screen={`${number}-${screen.id}-${String(window.width)}x${String(window.height)}`}
                            window={window}
                        >
                            <ThemeScope mode={screen.appearance ?? "dark"}>
                                {screen.render()}
                            </ThemeScope>
                        </FullScreenSpecimen>
                    );
                }),
            )}
        </ComponentPage>
    );
}
