import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import {
    OnboardingSteps,
    type MobileOnboardingStage,
    type OnboardingStage,
} from "./OnboardingSteps";
import { messageParts } from "./messageParts";
import { MobileLegacyLinkCodes } from "./MobileLegacyLinkCodes";
import { MobileLinkCodes } from "./MobileLinkCodes";
import { PairingResult } from "./MobilePairingParts";
import { PhoneAppChoices, PhoneAppDownload, type PhoneAppChoice } from "./PhoneApp";
import { SetupDrift } from "./SetupDrift";
import type { SetupPageProps } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";

export type DesktopMobileSetupStep =
    /** The one code that gets the app and pairs it; its own panel shows how far it got. */
    | { readonly kind: "link" }
    | { readonly kind: "connected"; readonly online: boolean; readonly message?: string };

/** The direct pairing code on a setup page, and whether its emoji step leads. */
export interface DesktopMobilePairingOptions {
    /** MobilePairingOptions: `dialog` under MobileLinkCodes' heading, `setup` alone. */
    readonly view: ReactNode;
    /** A phone has connected directly (`mobileDirectPairingEngaged`). */
    readonly verifying: boolean;
    /**
     * A direct pairing is finished and the page is still here: it offers
     * Continue instead of Skip. First-run setup on this computer moves on by
     * itself when the code it showed is the one that paired, so there this is
     * only a pairing made some other way, such as from another window.
     */
    readonly completed: boolean;
    /** Only the phone confirms the emoji (`MobileDirectPairingPanel`'s `phoneConfirmsAlone`). */
    readonly phoneConfirmsAlone?: boolean;
}

/** The subtitle over the code, or over the emoji step once a phone connects. */
export function desktopMobilePairingOptionsCopy(options: DesktopMobilePairingOptions): string {
    const words = t().onboarding.desktopMobile;
    if (options.completed) return words.linked;
    if (options.verifying)
        return options.phoneConfirmsAlone === true ? words.confirmEmoji : words.checkEmoji;
    return words.scanToConnect;
}

export interface DesktopMobileSetupProps {
    /** Full first-run context; Settings shows only the opted-in mobile branch. */
    readonly onboarding?: boolean;
    /** The Windows sandbox step is part of this machine's onboarding. */
    readonly sandboxStep?: boolean;
    /** Pinned bottom-right on every step, the way the rest of setup carries it. */
    readonly help?: ReactNode;
    /** Pinned top-left on every step: whose setup this is. */
    readonly identity?: ReactNode;
    /** Returns to an earlier onboarding step from the shared step bar. */
    onStageSelect?(stage: OnboardingStage): void;
    /** The steps the shared bar may send someone to; absent, every finished one behind. */
    readonly selectableStages?: readonly OnboardingStage[];
    readonly appearance: ThemeMode;
    readonly step: DesktopMobileSetupStep;
    readonly onContinue: () => void;
    readonly onSkip: () => void;
    /** Opens an external page: the host owns how a link leaves the app. */
    onExternalOpen?(url: string): void;
    /** The direct pairing code, shown on the link step with its own state. */
    readonly pairingOptions: DesktopMobilePairingOptions;
    /**
     * Asks first whether Happy is on the phone: already there goes straight
     * to the pairing code, needing it shows the download code and then the
     * pairing code. Absent, the pairing code shows at once.
     */
    readonly phoneApp?: {
        /** Unanswered until the reader picks a card. */
        readonly choice: PhoneAppChoice | undefined;
        onChoose(choice: PhoneAppChoice): void;
    };
}

const ENCRYPTION_DOCS_URL = "https://happy.engineering/docs/security/";
/** What drifts beside the code: a phone, its privacy, and its company. */
const DOWNLOAD_DRIFT = [
    "alien-monster",
    "monkey-hear-no-evil",
    "sparkles",
    "robot",
    "closed-lock",
    "cherry-blossom",
] as const;

/** The one line every phone screen leads with, and where encryption is explained. */
export function MobileAppCopy(props: { onExternalOpen?(url: string): void }) {
    return (
        <>
            {messageParts(t().onboarding.desktopMobile.appCopy, {
                link: <EncryptionLink onExternalOpen={props.onExternalOpen} />,
            })}
        </>
    );
}

/** What the codes lead with on setup: how the app keeps your work private. */
export function MobileEncryptionCopy(props: { onExternalOpen?(url: string): void }) {
    return (
        <>
            {messageParts(t().onboarding.desktopMobile.encryptionCopy, {
                link: <EncryptionLink onExternalOpen={props.onExternalOpen} />,
            })}
        </>
    );
}

function EncryptionLink(props: { onExternalOpen?(url: string): void }) {
    return (
        <a
            className="happy-desktop-mobile-setup__link"
            href={ENCRYPTION_DOCS_URL}
            onClick={(event) => {
                if (!props.onExternalOpen) return;
                event.preventDefault();
                props.onExternalOpen(ENCRYPTION_DOCS_URL);
            }}
            rel="noopener noreferrer"
            target="_blank"
        >
            {t().onboarding.desktopMobile.howItWorks}
        </a>
    );
}

/** Linking with Happy itself, in the code's heading once the person said Happy is installed. */
export function mobilePairingSteps() {
    const words = t().onboarding.desktopMobile;
    return [
        words.stepOpen,
        messageParts(words.stepPress, {
            button: (
                <strong className="happy-mobile-link-codes__emphasis">{words.scanQrCode}</strong>
            ),
        }),
        messageParts(words.stepScan, {
            fromHappy: (
                <strong className="happy-mobile-link-codes__emphasis">{words.fromHappy}</strong>
            ),
        }),
    ] as const;
}

/**
 * Optional desktop-to-phone setup, as the props of the one retained `SetupPage`
 * a flow draws every step with, so its sky and step bar stay put between steps.
 * All operations and progress arrive through props.
 */
export function desktopMobileSetupPage(props: DesktopMobileSetupProps): SetupPageProps {
    const { step } = props;
    // One screen gets the app and links it; Settings' own bar still names both.
    const mobile: MobileOnboardingStage = step.kind === "connected" ? "complete" : "get-app";
    // A failed pairing shows in its own panel, not on the bar.
    const steps = props.onboarding ? (
        <OnboardingSteps
            scope="desktop"
            stage="get-app"
            {...(props.sandboxStep ? { sandbox: true } : {})}
            {...(props.onStageSelect ? { onStageSelect: props.onStageSelect } : {})}
            {...(props.selectableStages ? { selectable: props.selectableStages } : {})}
        />
    ) : (
        <OnboardingSteps scope="mobile" stage={mobile} />
    );
    const frame = {
        backdrop: { appearance: props.appearance, kind: "sky" },
        className: "happy-desktop-mobile-setup",
        ...(props.help ? { help: props.help } : {}),
        ...(props.identity ? { identity: props.identity } : {}),
        steps,
        "data-testid": "local-onboarding-screen",
        // Approval replaces only the QR body, not the retained linking page or its sticker.
        transitionKey: `desktop-mobile-${step.kind}`,
    } as const;
    const words = t().onboarding.desktopMobile;
    const skip = { label: words.skip, onSelect: props.onSkip };

    // One screen gets the app and links it: one code, straight on the
    // backdrop, with the same scenes drifting round it. Pairing replaces only
    // what stands in the code's place.
    if (step.kind === "link") {
        const { completed } = props.pairingOptions;
        // A phone that already scanned, or finished, stays on its pairing.
        const phoneApp =
            props.phoneApp && !completed && !props.pairingOptions.verifying
                ? props.phoneApp
                : undefined;
        if (phoneApp && phoneApp.choice === undefined)
            return {
                ...frame,
                secondary: skip,
                children: <PhoneAppChoices onChoose={phoneApp.onChoose} />,
                copy: words.haveAppCopy,
                decoration: <SetupDrift scenes={DOWNLOAD_DRIFT} />,
                placement: "centered",
                title: words.getHappyTitle,
                transitionKey: "desktop-mobile-choose",
            };
        if (phoneApp?.choice === "download")
            return {
                ...frame,
                action: {
                    label: words.showQr,
                    onSelect: () => phoneApp.onChoose("installed"),
                },
                secondary: skip,
                children: <PhoneAppDownload note={words.afterDownload} />,
                copy: words.downloadCopy,
                decoration: <SetupDrift scenes={DOWNLOAD_DRIFT} />,
                placement: "centered",
                title: words.downloadTitle,
                transitionKey: "desktop-mobile-download",
            };
        // Once a phone has scanned, the emoji check is Link This Computer's.
        const legacy = props.pairingOptions.verifying && !completed;
        const result = completed ? (
            <PairingResult
                detail={words.linked}
                icon="checkmark-circle"
                title={words.linkedTitle}
                tone="success"
            />
        ) : undefined;
        return {
            ...frame,
            ...(completed
                ? { action: { label: t().common.action.continue, onSelect: props.onContinue } }
                : { secondary: skip }),
            children: legacy ? (
                <MobileLegacyLinkCodes
                    pairing={props.pairingOptions.view}
                    scanned={props.pairingOptions.verifying}
                    {...(result ? { result } : {})}
                />
            ) : (
                <MobileLinkCodes
                    code={props.pairingOptions.view}
                    scanned={props.pairingOptions.verifying}
                    {...(phoneApp
                        ? {
                              steps: mobilePairingSteps(),
                              title: t().onboarding.mobileLinkCodes.scanWithAppLabel,
                          }
                        : {})}
                    {...(result ? { result } : {})}
                />
            ),
            className: "happy-desktop-mobile-setup happy-desktop-mobile-setup--codes",
            copy: legacy ? (
                desktopMobilePairingOptionsCopy(props.pairingOptions)
            ) : (
                <MobileEncryptionCopy onExternalOpen={props.onExternalOpen} />
            ),
            decoration: <SetupDrift scenes={DOWNLOAD_DRIFT} />,
            placement: "centered",
            title: completed
                ? words.linkedTitle
                : legacy
                  ? words.linkComputerTitle
                  : phoneApp
                    ? words.linkPhoneTitle
                    : words.getAppTitle,
        };
    }

    return {
        ...frame,
        action: { label: t().common.action.continue, onSelect: props.onContinue },
        scene: "confetti-ball",
        ...(step.online
            ? {}
            : {
                  status: {
                      label: step.message ?? words.offline,
                  },
              }),
        title: words.linkedTitle,
    };
}
