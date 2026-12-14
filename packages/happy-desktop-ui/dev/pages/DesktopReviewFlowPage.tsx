import type { ReactNode } from "react";
import { CloudConnectScreen, type CloudConnectView } from "../../src/CloudConnectScreen";
import {
    CloudOnboardingScreen,
    type CloudOnboardingScreenProps,
    type CloudOnboardingStep,
} from "../../src/CloudOnboardingScreen";
import type { CloudOnboardingPhoneSignIn } from "../../src/CloudPhoneLink";
import { CloudPhoneSignInScreen, type CloudPhoneSignInState } from "../../src/CloudPhoneSignIn";
import { LocalOnboardingScreen, type LocalOnboardingView } from "../../src/LocalOnboardingScreen";
import type {
    MobileDirectConnectorState,
    MobileDirectPairing,
} from "../../src/MobileDirectConnection";
import { OnboardingHelp, OnboardingMore } from "../../src/OnboardingHelp";
import { HappyAgentCloudMobileSettings } from "../../src/pages/settings/HappyAgentCloudMobileSettings";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope } from "../../src/ThemeScope";
import type { WelcomeSlide } from "../../src/WelcomeDeck";
import { WelcomeScreen } from "../../src/WelcomeScreen";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { now as pairingNow } from "./mobilePairingFixtures";
import { linkPairingOptions } from "./mobilePairingSpecimens";

/** The page plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-071";

const noop = () => undefined;
const window = { width: 1280, height: 792 } as const;

/*
 * Review fixtures only: a made-up server, person and emoji, and QR codes that
 * carry an inert address no app opens. Nothing here is a real sign-in.
 */
const INERT_QR = "https://example.invalid/happy-review/inert-qr-not-a-sign-in";
const SERVER = "@acme";
const PERSON = "Alex Rivera";
const EMOJI = ["🦊", "🌵", "🚲", "🍋"] as const;
const NOW = 1_765_000_000_000;
const EXPIRES = NOW + 4 * 60_000 + 12_000;

const slides: readonly WelcomeSlide[] = [
    {
        art: { kind: "logo" },
        copy: "Happy integrates models, teams, and compute into one open-source app.",
        id: "happy",
        title: "Any model. Your team. One app.",
    },
];

function frame(children: ReactNode) {
    return (
        <div
            style={{
                height: "100%",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "100%",
            }}
        >
            {children}
        </div>
    );
}

function welcome(initial: "local" | "cloud") {
    return (
        <WelcomeScreen
            appearance="dark"
            backdrop={{ kind: "sky" }}
            menu={<OnboardingMore onExternalOpen={noop} />}
            onAppearanceChange={noop}
            slides={slides}
            ways={{
                initial,
                label: "Where Happy runs",
                status: null,
                resume: { label: "Resume mobile onboarding", mark: "happy-cloud", onAction: noop },
                ways: [
                    {
                        actionLabel: "Self host on this computer",
                        id: "local",
                        label: "Self Hosted",
                        onAction: noop,
                    },
                    {
                        actionLabel: "Setup Happy Cloud",
                        actionMark: "happy-cloud",
                        id: "cloud",
                        label: "Cloud",
                        onAction: noop,
                        tag: "Beta",
                    },
                ],
            }}
        />
    );
}

const serverGroup = { id: "server-group", label: "Server" };
const setupGroup = { id: "setup-group", label: "AI & tools" };
const STEPS: readonly Omit<CloudOnboardingStep, "done">[] = [
    { id: "server", label: "Create your server", group: serverGroup },
    { id: "profile", label: "Profile", group: serverGroup },
    { id: "inference", label: "AI", group: setupGroup },
    { id: "plugins", label: "Tools", group: setupGroup },
    { id: "computer", label: "Computer", group: setupGroup },
    { id: "teammates", label: "Team" },
    { id: "mobileApp", label: "Phone", barHidden: true },
];
const stepsBefore = (current: string): readonly CloudOnboardingStep[] => {
    const index = STEPS.findIndex((step) => step.id === current);
    return STEPS.map((step, position) => ({ ...step, done: position < index }));
};

function cloudConnect(view: CloudConnectView) {
    return frame(
        <CloudConnectScreen
            appearance="dark"
            onBack={noop}
            onClose={noop}
            onContinue={noop}
            onCreate={noop}
            onCreateNameChange={noop}
            onCreateOpen={noop}
            onEmailChange={noop}
            onEmailChangeOpen={noop}
            onEmailCodeChange={noop}
            onEmailCodeResend={noop}
            onEmailCodeSend={noop}
            onEmailCodeVerify={noop}
            onEmailOpen={noop}
            onExternalOpen={noop}
            onLogoPress={noop}
            onServerPick={noop}
            onServersRetry={noop}
            onSignIn={noop}
            onTestLoginChange={noop}
            onTestPasswordChange={noop}
            onTestSignIn={noop}
            view={view}
            {...(view.kind === "create"
                ? {
                      createSteps: stepsBefore("server"),
                      picture: {
                          onChoose: noop,
                          onCropCancel: noop,
                          onCropConfirm: noop,
                          opening: false,
                      },
                  }
                : {})}
        />,
    );
}

function cloudStep(props: Omit<CloudOnboardingScreenProps, "appearance" | "steps">) {
    return frame(
        <CloudOnboardingScreen
            appearance="dark"
            exit={{ onSelect: noop }}
            steps={stepsBefore(props.currentStep)}
            {...props}
        />,
    );
}

const cloudPhone = (phone: CloudOnboardingPhoneSignIn) =>
    cloudStep({
        currentStep: "mobileApp",
        serverLabel: SERVER,
        action: { label: "Continue", disabled: true, onSelect: noop },
        skip: { onSelect: noop },
        view: {
            kind: "mobileApp",
            appStoreUrl: "https://apps.apple.com/",
            playStoreUrl: "https://play.google.com/",
            registered: false,
            phone,
        },
    });

const node = { name: "Alex’s MacBook Pro", placeholderSeed: "acme" };

/** This computer's own code, as a Happy Agent offers it, carrying the inert address. */
function localPairing(pairing: Partial<MobileDirectPairing>): MobileDirectConnectorState {
    return {
        kind: "ready",
        connector: {
            status: "open",
            devices: [],
            error: null,
            pairing: {
                id: "pairing_review",
                status: "waiting",
                qr: INERT_QR,
                // The pairing parts count down against their own fixed clock.
                expiresAt: pairingNow + 252_000,
                device: null,
                emoji: null,
                desktopConfirmed: false,
                mobileConfirmed: false,
                error: null,
                ...pairing,
            },
        },
    };
}

function local(view: LocalOnboardingView, direct?: MobileDirectConnectorState, confirms = false) {
    return (
        <LocalOnboardingScreen
            appearance="dark"
            happyMobilePairingOptions={linkPairingOptions({
                direct: direct ?? localPairing({}),
                ...(confirms ? { directPhoneConfirmsAlone: true } : {}),
            })}
            node={node}
            onAssistantsContinue={noop}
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

const nothingConnected: LocalOnboardingView = {
    assistants: (["claude", "codex", "grok"] as const).map((id) => ({
        connect: { installable: true, installed: false },
        authentication: "unavailable" as const,
        id,
        status: "missing" as const,
    })),
    custom: { authentication: "invalid", providers: [] },
    kind: "provider-authentication",
    installShell: "posix",
    skippable: true,
};

function resume(view: CloudPhoneSignInState) {
    return frame(
        <CloudPhoneSignInScreen
            appearance="dark"
            help={<OnboardingHelp onExternalOpen={noop} />}
            onCancel={noop}
            onContinue={noop}
            onRetry={noop}
            view={view}
        />,
    );
}

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access", tone: "green" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
];

function settings(phone: CloudOnboardingPhoneSignIn) {
    return (
        <div
            style={{
                display: "flex",
                height: "100%",
                position: "relative",
                transform: "translateZ(0)",
                width: "100%",
            }}
        >
            <HappyAgentSettingsShell
                activeCategoryId="mobile-access"
                categories={categories}
                description="Use this server in Happy on your phone"
                onCategorySelect={noop}
                onClose={noop}
                title="Mobile access"
            >
                <HappyAgentCloudMobileSettings
                    link={{ kind: "code", phone }}
                    onLinkClose={noop}
                    onLinkOpen={noop}
                    serverLabel={SERVER}
                    stores={[]}
                />
            </HappyAgentSettingsShell>
        </div>
    );
}

const phoneConfirms: CloudOnboardingPhoneSignIn = {
    kind: "claimed",
    confirmation: "phone",
    emoji: EMOJI,
    onCancel: noop,
};

const screens: readonly { id: string; label: string; render: () => ReactNode }[] = [
    { id: "welcome-self-hosted", label: "Welcome · Self Hosted", render: () => welcome("local") },
    { id: "welcome-cloud", label: "Welcome · Cloud", render: () => welcome("cloud") },
    {
        id: "self-hosted-ai-skip",
        label: "Self Hosted · AI, Skip for now",
        render: () => local(nothingConnected),
    },
    {
        id: "self-hosted-phone-code",
        label: "Self Hosted · phone last, its code",
        render: () => local({ kind: "happy-mobile-desktop", step: { kind: "link" } }),
    },
    {
        id: "self-hosted-phone-emoji",
        label: "Self Hosted · the phone confirms the emoji",
        render: () =>
            local(
                { kind: "happy-mobile-desktop", step: { kind: "link" } },
                localPairing({
                    status: "verifying",
                    qr: null,
                    device: { name: "Alex’s iPhone", platform: "ios" },
                    emoji: EMOJI,
                }),
                true,
            ),
    },
    {
        id: "cloud-sign-in",
        label: "Cloud · sign in",
        render: () => cloudConnect({ emailSignIn: true, kind: "welcome", start: true }),
    },
    {
        id: "cloud-create-server",
        label: "Cloud · create your server",
        render: () =>
            cloudConnect({
                availability: "available",
                back: false,
                kind: "create",
                name: "acme",
                placeholderSeed: "acme",
                start: true,
            }),
    },
    {
        id: "cloud-profile",
        label: "Cloud · profile",
        render: () =>
            cloudStep({
                currentStep: "profile",
                serverLabel: SERVER,
                action: { label: "Continue", onSelect: noop },
                view: {
                    kind: "profile",
                    busy: false,
                    name: PERSON,
                    placeholderSeed: "acme",
                    onNameChange: noop,
                    onSubmit: noop,
                    onPhotoChoose: noop,
                    onPhotoCropCancel: noop,
                    onPhotoCropConfirm: noop,
                },
            }),
    },
    {
        id: "cloud-ai-skip",
        label: "Cloud · AI, Skip for now",
        render: () =>
            cloudStep({
                currentStep: "inference",
                serverLabel: SERVER,
                action: { label: "Continue", disabled: true, onSelect: noop },
                skip: { onSelect: noop },
                view: {
                    kind: "inference",
                    rows: (["chatgpt", "claude", "xai", "bedrock", "custom"] as const).map(
                        (id) => ({ id, accounts: [], onOpen: noop }),
                    ),
                },
            }),
    },
    {
        id: "cloud-phone-code",
        label: "Cloud · add a phone, its code",
        render: () => cloudPhone({ kind: "code", link: INERT_QR, expiresAt: EXPIRES, now: NOW }),
    },
    {
        id: "cloud-phone-emoji",
        label: "Cloud · add a phone, the phone confirms",
        render: () => cloudPhone(phoneConfirms),
    },
    {
        id: "resume-code-emoji",
        label: "Resume mobile onboarding · code and the phone's emoji",
        render: () =>
            resume({ kind: "code", link: INERT_QR, expiresAt: EXPIRES, now: NOW, emoji: EMOJI }),
    },
    {
        id: "settings-phone-code",
        label: "Settings › Mobile access · code",
        render: () => settings({ kind: "code", link: INERT_QR, expiresAt: EXPIRES, now: NOW }),
    },
    {
        id: "settings-phone-emoji",
        label: "Settings › Mobile access · the phone confirms",
        render: () => settings(phoneConfirms),
    },
];

export function DesktopReviewFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The new Desktop onboarding end to end for review, with made-up data and inert QR codes: the welcome's Self Hosted / Cloud toggle with Resume under either way, skipping AI on both, the phone last, and every phone code with the emoji the phone confirms."
            title="Desktop onboarding review"
        >
            {screens.map((screen, index) => {
                const number = String(index + 1).padStart(2, "0");
                return (
                    <FullScreenSpecimen
                        key={screen.id}
                        detail={`${String(window.width)} × ${String(window.height)} · dark`}
                        label={screen.label}
                        number={number}
                        screen={`${number}-${screen.id}`}
                        window={window}
                    >
                        <ThemeScope mode="dark">{screen.render()}</ThemeScope>
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
