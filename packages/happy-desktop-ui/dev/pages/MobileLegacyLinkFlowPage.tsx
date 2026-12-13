import type { ReactNode } from "react";
import { desktopMobileSetupPage, type DesktopMobileSetupStep } from "../../src/DesktopMobileSetup";
import { OnboardingHelp } from "../../src/OnboardingHelp";
import { SetupPage } from "../../src/SetupPage";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { direct } from "./mobilePairingFixtures";
import { linkPairingOptions, type PairingVariant } from "./mobilePairingSpecimens";

/** The page plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-021b";

const noop = () => undefined;

/** The window Happy opens at, and the smallest one Electron allows. */
const defaultWindow = { width: 1100, height: 760 } as const;
const minimumWindow = { width: 760, height: 670 } as const;

/** Holds a window-fixed dialog inside its own viewport rather than the workbench's. */
function contained(children: ReactNode) {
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
            {children}
        </div>
    );
}

/** First-run setup's link step with the legacy two steps, as Local onboarding draws it. */
function setup(
    pairing: PairingVariant,
    options: { readonly appearance?: ThemeMode; readonly step?: DesktopMobileSetupStep } = {},
) {
    return (
        <SetupPage
            {...desktopMobileSetupPage({
                appearance: options.appearance ?? "dark",
                help: <OnboardingHelp />,
                linkCodes: "legacy-two-codes",
                onboarding: true,
                onContinue: noop,
                onSkip: noop,
                pairingOptions: linkPairingOptions(pairing),
                step: options.step ?? { kind: "link" },
            })}
        />
    );
}

const screens: readonly {
    readonly id: string;
    readonly label: string;
    readonly mode: ThemeMode;
    readonly render: () => ReactNode;
}[] = [
    {
        id: "get-app",
        label: "1 · Get the App, nothing chosen",
        mode: "dark",
        render: () => setup({ direct: direct.loading }, { step: { kind: "get-app" } }),
    },
    {
        id: "get-app-missing",
        label: "1 · Get the App, no app yet: the download code",
        mode: "dark",
        render: () =>
            setup({ direct: direct.loading }, { step: { kind: "get-app", hasApp: false } }),
    },
    {
        id: "get-app-installed",
        label: "1 · Get the App, already installed",
        mode: "dark",
        render: () =>
            setup({ direct: direct.loading }, { step: { kind: "get-app", hasApp: true } }),
    },
    {
        id: "link-code",
        label: "2 · Link This Computer",
        mode: "dark",
        render: () => setup({ direct: direct.waitingLegacy }),
    },
    {
        id: "link-starting",
        label: "2 · Link This Computer, code on its way",
        mode: "dark",
        render: () => setup({ direct: direct.loading }),
    },
    {
        id: "link-emoji",
        label: "2 · Link This Computer, emoji step",
        mode: "dark",
        render: () => setup({ direct: direct.verifying }),
    },
    {
        id: "link-expired",
        label: "2 · Link This Computer, code expired",
        mode: "dark",
        render: () => setup({ direct: direct.expiredBeforeScan }),
    },
    {
        id: "link-completed",
        label: "2 · Linked some other way than this code, Continue",
        mode: "dark",
        render: () => setup({ direct: direct.completed }),
    },
    {
        id: "get-app-missing-light",
        label: "1 · Get the App, no app yet · light appearance",
        mode: "light",
        render: () =>
            setup(
                { direct: direct.loading },
                { appearance: "light", step: { kind: "get-app", hasApp: false } },
            ),
    },
    {
        id: "link-code-light",
        label: "2 · Link This Computer · light appearance",
        mode: "light",
        render: () => setup({ direct: direct.waitingLegacy }, { appearance: "light" }),
    },
];

export function MobileLegacyLinkFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Linking a phone the legacy way, in two setup steps: Get the App asks whether the phone has Happy and shows the download code if not; Link This Computer shows the `happy://direct?` pairing code for the scanner inside Happy. Drawn only where a host asks for `legacy-two-codes`; the one code stays the default. Each viewport is named for `pnpm blueprint:screens`."
            title="Mobile legacy link flow"
        >
            {[defaultWindow, minimumWindow].flatMap((window) =>
                screens.map((screen, index) => {
                    const number = String(index + 1).padStart(2, "0");
                    const size = `${String(window.width)}x${String(window.height)}`;
                    return (
                        <FullScreenSpecimen
                            detail={`${String(window.width)} × ${String(window.height)}`}
                            key={`${size}-${screen.id}`}
                            label={screen.label}
                            number={number}
                            screen={`${number}-${screen.id}-${size}`}
                            window={window}
                        >
                            <ThemeScope mode={screen.mode}>{contained(screen.render())}</ThemeScope>
                        </FullScreenSpecimen>
                    );
                }),
            )}
        </ComponentPage>
    );
}
