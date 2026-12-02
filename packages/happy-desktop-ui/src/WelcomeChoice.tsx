import { partitionComponentProps } from "./componentProps";
import { useRef, useState, type CSSProperties, type FocusEvent, type ReactNode } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { LiquidMetalMark } from "./LiquidMetalMark";
import { OnboardingHelp } from "./OnboardingHelp";
import { OnboardingSky, useOnboardingAppearance } from "./OnboardingSky";
import type { HappyAgentAppearanceChoice } from "./pages/settings/HappyAgentGeneralSettings";
import { reducedMotionGet } from "./lottie/dotLottieRuntime";
import { WindowDragRegion } from "./TitleBar";
import { WelcomeAppearanceButton } from "./WelcomeScreen";
import appIconUrl from "./assets/brand/app-icon.webp?url";
import localPictureUrl from "./assets/onboarding/welcome-local.webp?url";
import cloudPictureUrl from "./assets/onboarding/welcome-cloud.webp?url";
import localNightPictureUrl from "./assets/onboarding/welcome-local-dark.webp?url";
import cloudNightPictureUrl from "./assets/onboarding/welcome-cloud-dark.webp?url";

/** One reason to take a way in: a short title and the sentence that says what it changes. */
export interface WelcomeChoicePoint {
    readonly id: string;
    readonly title: string;
    readonly copy: string;
}

/** One of the two ways in, in the app's words; the pictures are the component's own. */
export interface WelcomeChoiceWay {
    readonly title: string;
    readonly subtitle: string;
    /** A short outline tag after the title, such as "Beta". */
    readonly tag?: string;
    /** At least one. The strip shows one at a time. */
    readonly points: readonly WelcomeChoicePoint[];
    readonly actionLabel: string;
    readonly actionDisabled?: boolean;
    onAction(): void;
}

export interface WelcomeChoiceProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    readonly title: string;
    readonly copy: string;
    /** Happy on this computer, by yourself: the left card. */
    readonly local: WelcomeChoiceWay;
    /** Happy Cloud, with a team: the right card. */
    readonly cloud: WelcomeChoiceWay;
    readonly appearance: HappyAgentAppearanceChoice;
    /** Omit to leave the appearance button out of the corner. */
    onAppearanceChange?(appearance: HappyAgentAppearanceChoice): void;
    onExternalOpen?(url: string): void;
    /**
     * A short confirmation at the foot of the window, such as Happy Cloud
     * having just been turned on. It stands outside the column, so showing or
     * hiding it moves nothing.
     */
    readonly notice?: string;
    /**
     * Holds a card's strip up without a pointer, for a fixture that has to show
     * the raised state. The app leaves it out.
     */
    readonly raised?: "local" | "cloud" | "both";
}

/**
 * How long a point stays while the pointer rests on its card: long enough to
 * read the longest one. The cards never turn by themselves.
 */
const TURN_MS = 7000;

/**
 * C-358 WelcomeChoice — the first screen when there are two ways in: Happy on
 * this computer, or Happy Cloud with a team. Two pictures side by side, each
 * with a strip along its foot that holds the way's mark, name and button, on
 * the same onboarding sky as every step after it.
 *
 * Resting, the strips are all there is to read. With the pointer on a card, or
 * the keyboard inside it, that card's strip slides up over the lower part of
 * its picture, whose foot is plain floor drawn to be covered, and shows one
 * point. A card's point changes for three reasons only: the pointer resting on
 * that card (one step every seven seconds), a press on the point, a press on a
 * dot. Away from the cards nothing moves. The button is pinned to the card's
 * corner, so it is in the same place whether the strip is down or up. Both
 * strips rise to the same height, that of the longest point on either card.
 *
 * There are two layouts. Larger: name and button on one row, and a point is
 * its title and its sentence. Smaller, where that row no longer fits: the
 * button on its own row, and a point is its title alone.
 *
 * Each picture comes in day and night: the same room, lit for the sky's
 * light or dark appearance.
 *
 * The theme button and the help button share the window's bottom-right corner,
 * where every setup step keeps its help. A notice, when there is one, sits at
 * the foot's centre on the same line, out of the flow like the corner.
 *
 * Props only: the words are the app's, the pictures and the timing are ours.
 */
export function WelcomeChoice(props: WelcomeChoiceProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "title",
        "copy",
        "local",
        "cloud",
        "appearance",
        "onAppearanceChange",
        "onExternalOpen",
        "notice",
        "raised",
    ]);
    const night = useOnboardingAppearance(local.appearance) === "dark";
    return (
        <div
            className={["happy-welcome-choice", local.className].filter(Boolean).join(" ")}
            data-appearance={local.appearance}
            data-backdrop="sky"
            data-happy-desktop-ui="welcome-choice"
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <WindowDragRegion />
            <OnboardingSky appearance={local.appearance} />
            <div className="happy-welcome-choice__column">
                <div className="happy-welcome-choice__head">
                    <h1 className="happy-welcome-choice__title">{local.title}</h1>
                    <p className="happy-welcome-choice__copy">{local.copy}</p>
                </div>
                <div className="happy-welcome-choice__cards">
                    <WelcomeChoiceCard
                        mark={
                            <img
                                alt=""
                                className="happy-welcome-choice__app-icon"
                                src={appIconUrl}
                            />
                        }
                        picture={night ? localNightPictureUrl : localPictureUrl}
                        raised={local.raised === "local" || local.raised === "both"}
                        side="local"
                        sizers={local.cloud.points}
                        way={local.local}
                    />
                    <WelcomeChoiceCard
                        mark={
                            <LiquidMetalMark
                                className="happy-welcome-choice__cloud-mark"
                                moving={false}
                                size={44}
                            />
                        }
                        picture={night ? cloudNightPictureUrl : cloudPictureUrl}
                        raised={local.raised === "cloud" || local.raised === "both"}
                        side="cloud"
                        sizers={local.local.points}
                        way={local.cloud}
                    />
                </div>
            </div>
            {local.notice ? (
                <p
                    className="happy-welcome-choice__notice"
                    data-happy-desktop-ui="welcome-choice-notice"
                    role="status"
                >
                    {local.notice}
                </p>
            ) : null}
            <div
                className="happy-welcome-choice__corner"
                data-happy-desktop-ui="welcome-choice-corner"
            >
                {local.onAppearanceChange ? (
                    <WelcomeAppearanceButton
                        appearance={local.appearance}
                        onAppearanceChange={local.onAppearanceChange}
                        size="medium"
                    />
                ) : null}
                <OnboardingHelp onExternalOpen={local.onExternalOpen} />
            </div>
        </div>
    );
}

function WelcomeChoiceCard(props: {
    readonly side: "local" | "cloud";
    readonly way: WelcomeChoiceWay;
    /** The other card's points, laid out unseen so both strips rise to one height. */
    readonly sizers: readonly WelcomeChoicePoint[];
    readonly picture: string;
    readonly mark: ReactNode;
    readonly raised: boolean;
}) {
    const points = props.way.points;
    const [index, setIndex] = useState(0);
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    // The wait for the next point runs only while the pointer rests on this card.
    const turn = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const turnStop = () => {
        if (turn.current !== undefined) globalThis.clearTimeout(turn.current);
        turn.current = undefined;
    };
    const turnWait = () => {
        turnStop();
        if (reducedMotionGet() || points.length < 2) return;
        turn.current = globalThis.setTimeout(() => {
            setIndex((current) => (current + 1) % points.length);
            turnWait();
        }, TURN_MS);
    };
    // One identity for the card's whole life, so its cleanup runs when the card
    // goes and not on every render.
    const [cardRef] = useState(() => () => () => {
        if (turn.current !== undefined) globalThis.clearTimeout(turn.current);
        turn.current = undefined;
    });
    // A press restarts the wait, so a point just chosen is not taken away a moment later.
    const choose = (next: number) => {
        setIndex(next);
        if (hovered) turnWait();
    };
    const up = props.raised || hovered || focused;
    const active = index < points.length ? index : 0;
    return (
        <section
            // The screen can leave under a resting pointer (its own button does
            // that), so the wait ends with the card rather than with the pointer.
            ref={cardRef}
            aria-label={props.way.title}
            className="happy-welcome-choice__card"
            data-happy-desktop-ui="welcome-choice-card"
            data-side={props.side}
            data-up={up ? "" : undefined}
            onBlur={(event: FocusEvent<HTMLElement>) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
            }}
            onFocus={(event: FocusEvent<HTMLElement>) => {
                // A press focuses the button too; only the keyboard raises the strip by focus.
                if (event.target.matches(":focus-visible")) setFocused(true);
            }}
            onPointerEnter={() => {
                setHovered(true);
                turnWait();
            }}
            onPointerLeave={() => {
                setHovered(false);
                turnStop();
            }}
        >
            <img alt="" className="happy-welcome-choice__picture" src={props.picture} />
            <div
                className="happy-welcome-choice__strip"
                data-happy-desktop-ui="welcome-choice-strip"
            >
                <div className="happy-welcome-choice__who">
                    {props.mark}
                    <div className="happy-welcome-choice__name">
                        <h2>
                            {props.way.title}
                            {props.way.tag ? (
                                <span aria-hidden="true" className="happy-welcome-tag">
                                    <Badge label={props.way.tag} variant="outline" />
                                </span>
                            ) : null}
                        </h2>
                        <p>{props.way.subtitle}</p>
                    </div>
                </div>
                <div className="happy-welcome-choice__fold">
                    <div className="happy-welcome-choice__fold-content" inert={!up}>
                        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events -- the dots below are the same choice for the keyboard */}
                        <div
                            className="happy-welcome-choice__points"
                            onClick={() => choose((active + 1) % points.length)}
                        >
                            {points.map((point, position) => (
                                <div
                                    key={point.id}
                                    aria-hidden={position === active ? undefined : "true"}
                                    className="happy-welcome-choice__point"
                                    data-active={position === active ? "" : undefined}
                                    data-happy-desktop-ui="welcome-choice-point"
                                >
                                    <h3>{point.title}</h3>
                                    <p>{point.copy}</p>
                                </div>
                            ))}
                            {props.sizers.map((point) => (
                                <div
                                    key={`sizer-${point.id}`}
                                    aria-hidden="true"
                                    className="happy-welcome-choice__point"
                                >
                                    <h3>{point.title}</h3>
                                    <p>{point.copy}</p>
                                </div>
                            ))}
                        </div>
                        {points.length > 1 ? (
                            <div
                                aria-label={`${props.way.title}, what it offers`}
                                className="happy-welcome-choice__dots"
                                role="tablist"
                            >
                                {points.map((point, position) => (
                                    <button
                                        key={point.id}
                                        aria-label={point.title}
                                        aria-selected={position === active ? "true" : "false"}
                                        className="happy-welcome-choice__dot"
                                        data-active={position === active ? "" : undefined}
                                        onClick={() => choose(position)}
                                        role="tab"
                                        type="button"
                                    >
                                        <span className="happy-welcome-choice__dot-mark" />
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
            <Button
                className="happy-welcome-choice__action"
                disabled={props.way.actionDisabled}
                onClick={props.way.onAction}
                size="large"
            >
                {props.way.actionLabel}
            </Button>
        </section>
    );
}
