import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { OnboardingSteps } from "./OnboardingSteps";
import type { SetupPageProps } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";

export type WindowsSandboxSetupState = "before" | "waiting" | "unfinished";

export interface WindowsSandboxSetupProps {
    readonly appearance: ThemeMode;
    readonly state: WindowsSandboxSetupState;
    /** Onboarding's own step bar, when it is drawn inside the full sequence. */
    readonly steps?: ReactNode;
    /** Pinned bottom-right, the way the rest of setup carries it. */
    readonly help?: ReactNode;
    /** Pinned top-left: whose setup this is. */
    readonly identity?: ReactNode;
    /** Starts explicit setup, or an explicit retry after the previous attempt ended. */
    onContinue(): void;
    /**
     * Goes on without the sandbox, for Full access only, where Windows'
     * administrator permission is not available. Not offered when absent.
     */
    onSkip?(): void;
}

/**
 * The Windows-only step after Subscriptions, as the props of the one retained
 * `SetupPage` a flow draws every step with. Rendering never starts setup.
 */
export function windowsSandboxSetupPage(props: WindowsSandboxSetupProps): SetupPageProps {
    const words = t().onboarding.windowsSandbox;
    const waiting = props.state === "waiting";
    const status = waiting
        ? words.waiting
        : props.state === "unfinished"
          ? words.unfinished
          : words.needsAdmin;
    return {
        action: {
            busy: waiting,
            label: props.state === "unfinished" ? t().common.action.tryAgain : words.setUp,
            onSelect: props.onContinue,
        },
        backdrop: { appearance: props.appearance, kind: "sky" },
        ...(props.onSkip
            ? {
                  secondary: {
                      disabled: waiting,
                      label: words.skip,
                      onSelect: props.onSkip,
                  },
              }
            : {}),
        className: "happy-windows-sandbox",
        copy: words.copy,
        "data-testid": "windows-sandbox-setup",
        ...(props.help ? { help: props.help } : {}),
        ...(props.identity ? { identity: props.identity } : {}),
        scene: "spider-catching-bug",
        status: { label: status },
        steps: props.steps ?? <OnboardingSteps scope="desktop" stage="sandbox" />,
        title: words.title,
        transitionKey: "windows-sandbox",
    };
}
