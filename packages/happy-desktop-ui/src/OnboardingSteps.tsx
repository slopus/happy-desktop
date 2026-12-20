import { t } from "happy-desktop-i18n";
import { SegmentedProgress, type SegmentedProgressSegment } from "./SegmentedProgress";

/**
 * Setup, end to end, as one flat sequence. Mobile is one ordinary step rather
 * than a branch: getting the app and linking it share one page, and a
 * sequence that nests inside itself has to be read twice to answer where you
 * are.
 */
export type OnboardingStage = "setup" | "subscriptions" | "sandbox" | "get-app";
/** The same two mobile steps, on their own, for Settings rather than first run. */
export type MobileOnboardingStage = "get-app" | "connect-phone" | "complete";

export type OnboardingStepsProps =
    | {
          readonly scope: "desktop";
          readonly stage: OnboardingStage;
          /** The current subscription setup milestone, from choosing to verifying. */
          readonly subscriptionProgress?: number;
          /** Native readiness decides whether this Windows-only step is in the flow. */
          readonly sandbox?: boolean;
          /**
           * The furthest step setup actually reached. After going back, the
           * steps between here and there stay faint like any step ahead: the
           * bar shows where you are, and `selectable` says where you can go.
           */
          readonly reached?: OnboardingStage;
          readonly failed?: boolean;
          /**
           * The steps the flow can send you to from here, behind or ahead.
           * Absent, every finished step before the current one.
           */
          readonly selectable?: readonly OnboardingStage[];
          /** Goes to a step the bar offers. */
          onStageSelect?(stage: OnboardingStage): void;
      }
    | {
          readonly scope: "mobile";
          readonly stage: MobileOnboardingStage;
          readonly failed?: boolean;
      };

function desktopStages() {
    const words = t().onboarding.onboardingSteps;
    return [
        { id: "setup", label: words.setup },
        { id: "subscriptions", label: words.subscriptions },
        { id: "sandbox", label: words.sandbox },
        { id: "get-app", label: words.getMobileApp },
    ] as const satisfies readonly {
        readonly id: OnboardingStage;
        readonly label: string;
    }[];
}
function mobileStages() {
    const words = t().onboarding.onboardingSteps;
    return [
        { id: "get-app", label: words.getMobileApp },
        { id: "connect-phone", label: words.linkMobileApp },
    ] as const;
}

function segments(
    stages: readonly { readonly id: string; readonly label: string }[],
    current: string,
    complete: boolean,
    failed: boolean,
    selectable?: readonly string[],
    onStageSelect?: (stage: string) => void,
    subscriptionProgress?: number,
): readonly SegmentedProgressSegment[] {
    const currentIndex = stages.findIndex((stage) => stage.id === current);
    return stages.map((stage, index) => {
        // The bar says where you are. A step ahead of this one is drawn ahead
        // even when it was reached before someone stepped back: drawing it
        // finished would put the strongest ink on a step you are not on.
        const state = complete
            ? ("done" as const)
            : index === currentIndex
              ? failed
                  ? ("failed" as const)
                  : ("running" as const)
              : index < currentIndex
                ? ("done" as const)
                : ("pending" as const);
        const offered =
            index !== currentIndex &&
            (selectable
                ? selectable.includes(stage.id)
                : // Native sandbox setup is completed once, not a revisitable form.
                  stage.id !== "sandbox" && index < currentIndex);
        return {
            ...stage,
            state,
            ...(state === "running"
                ? { fraction: stage.id === "subscriptions" ? (subscriptionProgress ?? 0.25) : 1 }
                : {}),
            // Only where the flow says it has somewhere to send you.
            ...(onStageSelect && offered ? { onSelect: () => onStageSelect(stage.id) } : {}),
        };
    });
}

/** One flat sequence of named steps; earlier ones are clickable when re-entrant. */
export function OnboardingSteps(props: OnboardingStepsProps) {
    const complete = props.scope === "mobile" && props.stage === "complete";
    const primary =
        props.scope === "desktop"
            ? segments(
                  desktopStages().filter(
                      (stage) =>
                          stage.id !== "sandbox" || props.sandbox || props.stage === "sandbox",
                  ),
                  props.stage,
                  false,
                  props.failed === true,
                  props.selectable,
                  props.onStageSelect as ((stage: string) => void) | undefined,
                  props.subscriptionProgress,
              )
            : segments(mobileStages(), props.stage, complete, props.failed === true);
    return (
        <div className="happy-onboarding-steps" data-happy-desktop-ui="onboarding-steps">
            <SegmentedProgress
                label={
                    props.scope === "desktop"
                        ? t().onboarding.onboardingSteps.desktopLabel
                        : t().onboarding.onboardingSteps.mobileLabel
                }
                mode="steps"
                tone="inverse"
                segments={primary}
            />
        </div>
    );
}
