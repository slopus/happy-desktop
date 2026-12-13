import type { ReactNode } from "react";
import {
    OnboardingSteps,
    type MobileOnboardingStage,
    type OnboardingStage,
} from "./OnboardingSteps";
import { MobileLegacyGetApp, MobileLegacyLinkCodes } from "./MobileLegacyLinkCodes";
import { MobileLinkCodes } from "./MobileLinkCodes";
import { PairingResult } from "./MobilePairingParts";
import { SetupDrift } from "./SetupDrift";
import type { SetupPageProps } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";

export type DesktopMobileSetupStep =
    /**
     * The legacy flow's first step: "I have Happy mobile app already" leads
     * straight to `link`; "Download Happy mobile app" shows the download code
     * (`downloading`), and its Continue leads to `link`.
     */
    | { readonly kind: "get-app"; readonly downloading?: boolean }
    /** The one code that gets the app and pairs it; its own panel shows how far it got. */
    | { readonly kind: "link" }
    | { readonly kind: "connected"; readonly online: boolean; readonly message?: string };

/**
 * How the link step draws its codes. `one-code` is the code the phone's camera
 * and Happy's scanner both open. `legacy-two-codes` is for a pairing code only
 * Happy's scanner reads (`happy://direct?…`): the download code beside it, as
 * two numbered steps (MobileLegacyLinkCodes). The host chooses, and gives the
 * pairing code in the matching form; nothing here reads it.
 */
export type DesktopMobileLinkCodes = "one-code" | "legacy-two-codes";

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
     * How the link step draws its codes; `one-code` by default. With
     * `legacy-two-codes` the flow starts at `get-app`, then `link` shows the
     * pairing code alone.
     */
    readonly linkCodes?: DesktopMobileLinkCodes;
    /** On `get-app`: "I have Happy mobile app already", straight to `link`. */
    onHaveApp?(): void;
    /** On `get-app`: "Download Happy mobile app", to the download code. */
    onDownload?(): void;
    /** On `get-app` with the download code: Continue, to `link`. */
    onGetAppContinue?(): void;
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
    const skip = { label: "Skip mobile setup", onSelect: props.onSkip };

    // The legacy flow's first step: does the phone have Happy yet?
    if (step.kind === "get-app")
        return {
            ...frame,
            ...(step.downloading
                ? {
                      action: {
                          label: "Continue",
                          onSelect: () => props.onGetAppContinue?.(),
                      },
                  }
                : {}),
            secondary: skip,
            children: (
                <MobileLegacyGetApp
                    {...(step.downloading ? { downloading: true } : {})}
                    onDownload={() => props.onDownload?.()}
                    onHaveApp={() => props.onHaveApp?.()}
                />
            ),
            className: "happy-desktop-mobile-setup happy-desktop-mobile-setup--codes",
            copy: <MobileEncryptionCopy onExternalOpen={props.onExternalOpen} />,
            decoration: <SetupDrift scenes={DOWNLOAD_DRIFT} />,
            placement: "centered",
            title: "Get Happy Mobile App",
        };

    // One screen gets the app and links it: one code, straight on the
    // backdrop, with the same scenes drifting round it. Pairing replaces only
    // what stands in the code's place.
    if (step.kind === "link") {
        const { completed } = props.pairingOptions;
        // Once a phone has scanned, both forms show the legacy flow's emoji
        // check, Link This Computer, exactly; only the code before differs.
        const legacy =
            props.linkCodes === "legacy-two-codes" ||
            (props.pairingOptions.verifying && !completed);
        const result = completed ? (
            <PairingResult
                detail="Your phone can now reach this computer directly."
                icon="checkmark-circle"
                title="Mobile App Linked"
                tone="success"
            />
        ) : undefined;
        return {
            ...frame,
            ...(completed
                ? { action: { label: "Continue", onSelect: props.onContinue } }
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
                    {...(result ? { result } : {})}
                />
            ),
            className: "happy-desktop-mobile-setup happy-desktop-mobile-setup--codes",
            copy: legacy ? (
                props.pairingOptions.verifying ? (
                    desktopMobilePairingOptionsCopy(props.pairingOptions)
                ) : (
                    "In Happy, tap Connect › Local Happy, then scan this code."
                )
            ) : (
                <MobileEncryptionCopy onExternalOpen={props.onExternalOpen} />
            ),
            decoration: <SetupDrift scenes={DOWNLOAD_DRIFT} />,
            placement: "centered",
            title: completed
                ? "Mobile App Linked"
                : legacy
                  ? "Link This Computer"
                  : "Get Mobile App",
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
