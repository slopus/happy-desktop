import type { ReactNode } from "react";
import {
    OnboardingSteps,
    type MobileOnboardingStage,
    type OnboardingStage,
} from "./OnboardingSteps";
import { Button } from "./Button";
import { MobileLinkCodes } from "./MobileLinkCodes";
import { PairingCodePlaceholder, PairingNote, PairingResult } from "./MobilePairingParts";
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
    /** The direct pairing finished: the page offers Continue instead of Skip. */
    readonly completed: boolean;
    /** Only the phone confirms the emoji (`MobileDirectPairingPanel`'s `phoneConfirmsAlone`). */
    readonly phoneConfirmsAlone?: boolean;
}

/** The subtitle over the code, or over the emoji step once a phone connects. */
export function desktopMobilePairingOptionsCopy(options: DesktopMobilePairingOptions): string {
    if (options.completed) return "Your phone can now reach this computer directly.";
    if (options.verifying)
        return options.phoneConfirmsAlone === true
            ? "Confirm on your phone that the emoji match."
            : "Check the emoji on this computer and on your phone.";
    return "Scan with Happy on your phone to connect straight to this computer.";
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
     * This computer's Happy Agent is still being set up, so there is no code
     * to show yet: the code's place is held, saying how far setup got.
     */
    readonly preparing?: DesktopMobileSetupPreparing;
    /**
     * Something the person has to do before there can be a code. It stands in
     * the code's place with its one action, and wins over `preparing`.
     */
    readonly prerequisite?: DesktopMobileSetupPrerequisite;
}

/** What the code's place says while this computer is set up. */
export interface DesktopMobileSetupPreparing {
    readonly label: string;
    /** 0 to 1 of a measured wait, such as the download; absent while unmeasured. */
    readonly fraction?: number;
}

export interface DesktopMobileSetupPrerequisite {
    readonly title: string;
    readonly detail: string;
    readonly actionLabel: string;
    onSelect(): void;
}

/** The code's edge where a stylesheet does not set one; setup's stylesheet does. */
const CODE_SIZE = 224;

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
            Download the end-to-end encrypted mobile app.{" "}
            <EncryptionLink onExternalOpen={props.onExternalOpen} />
        </>
    );
}

/** What the codes lead with on setup: how the app keeps your work private. */
export function MobileEncryptionCopy(props: { onExternalOpen?(url: string): void }) {
    return (
        <>
            End-to-end encrypted. <EncryptionLink onExternalOpen={props.onExternalOpen} />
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
            How it works
        </a>
    );
}

/**
 * Optional desktop-to-phone setup, as the props of the one retained `SetupPage`
 * a flow draws every step with, so its sky and step bar stay put between steps.
 * All operations and progress arrive through props.
 */
export function desktopMobileSetupPage(props: DesktopMobileSetupProps): SetupPageProps {
    const { step } = props;
    // One screen gets the app and links it; Settings' own bar still names both.
    const mobile: MobileOnboardingStage = step.kind === "link" ? "get-app" : "complete";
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
    // In first-run setup the phone is optional: the way past it says what it
    // keeps, Happy on this computer, rather than what it leaves out.
    const skip = {
        label: props.onboarding ? "Continue on this desktop only" : "Skip mobile setup",
        onSelect: props.onSkip,
    };

    // One screen gets the app and links it: one code, straight on the
    // backdrop, with the same scenes drifting round it. Pairing replaces only
    // what stands in the code's place.
    if (step.kind === "link") {
        // Nothing is linked while there is no code to scan.
        const completed = props.pairingOptions.completed && !props.preparing && !props.prerequisite;
        const code = props.prerequisite ? (
            <PairingNote detail={props.prerequisite.detail} title={props.prerequisite.title}>
                <Button
                    data-testid="mobile-setup-prerequisite"
                    onClick={props.prerequisite.onSelect}
                    size="small"
                    variant="primary"
                >
                    {props.prerequisite.actionLabel}
                </Button>
            </PairingNote>
        ) : props.preparing ? (
            <PairingCodePlaceholder
                label={props.preparing.label}
                size={CODE_SIZE}
                {...(props.preparing.fraction === undefined
                    ? {}
                    : { fraction: props.preparing.fraction })}
            />
        ) : (
            props.pairingOptions.view
        );
        return {
            ...frame,
            ...(completed
                ? { action: { label: "Continue", onSelect: props.onContinue } }
                : { secondary: skip }),
            children: (
                <MobileLinkCodes
                    code={code}
                    {...(completed
                        ? {
                              result: (
                                  <PairingResult
                                      detail="Your phone can now reach this computer directly."
                                      icon="checkmark-circle"
                                      title="Mobile App Linked"
                                      tone="success"
                                  />
                              ),
                          }
                        : {})}
                />
            ),
            className: "happy-desktop-mobile-setup happy-desktop-mobile-setup--codes",
            copy: <MobileEncryptionCopy onExternalOpen={props.onExternalOpen} />,
            decoration: <SetupDrift scenes={DOWNLOAD_DRIFT} />,
            placement: "centered",
            title: completed ? "Mobile App Linked" : "Get Mobile App",
        };
    }

    return {
        ...frame,
        action: { label: "Continue", onSelect: props.onContinue },
        scene: "confetti-ball",
        ...(step.online
            ? {}
            : {
                  status: {
                      label: step.message ?? "Remote control resumes when your computer is online.",
                  },
              }),
        title: "Mobile App Linked",
    };
}
