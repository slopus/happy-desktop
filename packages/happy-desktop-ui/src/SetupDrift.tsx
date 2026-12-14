import { useState, type CSSProperties } from "react";
import { LottieScene, type LottieSceneName } from "./LottieScene";
import { gpuAccelerated } from "./webglAcceleration";

export interface SetupDriftProps {
    /** The scenes to scatter, half down each side of the window. */
    readonly scenes: readonly LottieSceneName[];
}

interface DriftPlacement {
    readonly name: LottieSceneName;
    readonly style: CSSProperties;
    /** When its one play starts, in ms: some time after it has faded in. */
    readonly playDelay: number;
}

/**
 * A scattering that looks random but is the same every time for the same
 * scenes (mulberry32 seeded from their names), so a page drawn again, as
 * when a step changes or the reader comes back, puts every scene where it
 * stood instead of jumping it elsewhere.
 */
function scatter(scenes: readonly LottieSceneName[]): () => number {
    let seed = 0;
    for (const char of scenes.join(" ")) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) | 0;
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Every scene gets its own band of height on its side, so two never land on
 * each other, and somewhere inside it: the side strips stay clear of the
 * centred column at any window width.
 */
function driftPlace(scenes: readonly LottieSceneName[]): DriftPlacement[] {
    const next = scatter(scenes);
    /** A uniform number in [min, max). */
    const between = (min: number, max: number) => min + next() * (max - min);
    const left = Math.ceil(scenes.length / 2);
    return scenes.map((name, index) => {
        const onLeft = index < left;
        const slot = onLeft ? index : index - left;
        const slots = onLeft ? left : scenes.length - left;
        const band = 66 / slots;
        const size = Math.round(between(64, 104));
        const appear = between(0.2, 2.4);
        return {
            name,
            playDelay: Math.round((appear + between(1, 6)) * 1000),
            style: {
                "--happy-setup-drift-x": `${between(onLeft ? 5 : 81, onLeft ? 19 : 95).toFixed(1)}%`,
                "--happy-setup-drift-y": `${(14 + band * slot + between(0.2, 0.8) * band).toFixed(1)}%`,
                "--happy-setup-drift-dx": `${Math.round(between(-36, 36))}px`,
                "--happy-setup-drift-dy": `${Math.round(between(-48, 48))}px`,
                "--happy-setup-drift-delay": `${appear.toFixed(2)}s`,
                "--happy-setup-drift-duration": `${between(16, 28).toFixed(1)}s`,
                width: size,
                height: size,
            } as CSSProperties,
        };
    });
}

/**
 * Ambient scenes down both sides of a setup page: each one fades in after its
 * own short wait, plays once a random while later, and wanders slowly back
 * and forth.
 * Pure decoration behind the page, so it is hidden from assistive technology,
 * never takes a pointer or focus, and holds still under reduced motion.
 *
 * Placement is the same on every mount, so the scenes never jump between steps.
 * Without GPU acceleration the scenes neither wander nor play: they fade in
 * on their resting frame and stay there.
 */
export function SetupDrift(props: SetupDriftProps) {
    const [placements] = useState(() => driftPlace(props.scenes));
    const moving = gpuAccelerated();
    return (
        <div
            aria-hidden
            className="happy-setup-drift"
            data-happy-desktop-ui="setup-drift"
            data-motion={moving ? "full" : "still"}
            inert
        >
            {placements.map((placement) => (
                <span
                    className="happy-setup-drift__item"
                    key={placement.name}
                    style={placement.style}
                >
                    <LottieScene
                        delay={placement.playDelay}
                        name={placement.name}
                        // The layer is inert, so nothing can ask for an
                        // on-demand play: the scene keeps its resting frame.
                        play={moving ? "on-appear" : "on-demand"}
                        replayLabel=""
                        size={Number(placement.style.width)}
                    />
                </span>
            ))}
        </div>
    );
}
