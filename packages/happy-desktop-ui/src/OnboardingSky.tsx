import { useContext, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { ThemeAppearanceContext, type ThemeMode } from "./ThemeScope";
import { reducedMotionGet, reducedMotionSubscribe } from "./lottie/dotLottieRuntime";
import { onboardingGrainRenderer } from "./onboardingGrainRenderer";
import { useWindowCaptionTrailing } from "./windowCaption";

const systemDarkGet = () => window.matchMedia("(prefers-color-scheme: dark)").matches;
const systemDarkSubscribe = (listener: () => void) => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
};

/**
 * Whether the onboarding sky is light or dark: the theme scope's, else the
 * one asked for, with midnight drawn dark and system (or a saved theme) following
 * the machine. Pictures that sit on the sky follow it with this too.
 */
export function useOnboardingAppearance(requested: ThemeMode): "light" | "dark" {
    const scopeAppearance = useContext(ThemeAppearanceContext);
    const requestedAppearance =
        scopeAppearance ??
        (requested === "midnight"
            ? "dark"
            : requested.startsWith("custom:")
              ? "system"
              : (requested as "dark" | "light" | "system"));
    const systemDark = useSyncExternalStore(systemDarkSubscribe, systemDarkGet, () => false);
    return requestedAppearance === "system" ? (systemDark ? "dark" : "light") : requestedAppearance;
}

interface OnboardingSkyProps {
    readonly appearance: ThemeMode;
    readonly className?: string;
}

/**
 * The native iOS/Android Grain Gradient behind first-run onboarding.
 * Its palette and procedural grain match native, with corner fields at 70% of
 * native's inward reach. It moves at a third of native's speed; without GPU
 * acceleration no shader runs and the baked frame below is the sky.
 * Where the caption buttons sit top-right, the gradient is mirrored so its
 * dense corners are top-left and bottom-right, clear of them.
 * It draws its first frame before the window first paints, so it never fades
 * in. Every sky in a window shows the same moment of the motion, so one
 * screen's sky gives way to the next's without a seam, and an appearance
 * change does not rewind it. The same frame, baked with its grain, lies underneath for when WebGL is
 * unavailable or lost.
 */
export function OnboardingSky(props: OnboardingSkyProps) {
    const appearance = useOnboardingAppearance(props.appearance);
    const reducedMotion = useSyncExternalStore(
        reducedMotionSubscribe,
        reducedMotionGet,
        () => true,
    );
    const captionTrailing = useWindowCaptionTrailing();
    const canvas = useRef<HTMLCanvasElement>(null);
    // eslint-disable-next-line happy-react/no-layout-effect -- The committed canvas owns a WebGL program, observers and animation clock, all released together.
    useLayoutEffect(() => {
        if (canvas.current === null) return;
        return onboardingGrainRenderer(canvas.current, !reducedMotion);
    }, [appearance, reducedMotion]);
    return (
        <div
            aria-hidden="true"
            className={["happy-onboarding-sky", props.className].filter(Boolean).join(" ")}
            data-appearance={appearance}
            data-happy-desktop-ui="onboarding-sky"
            data-mirrored={captionTrailing ? "" : undefined}
        >
            <canvas
                ref={canvas}
                className="happy-onboarding-sky__canvas"
                data-motion={reducedMotion ? "still" : "full"}
            />
        </div>
    );
}
