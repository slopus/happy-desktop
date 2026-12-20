import { t } from "happy-desktop-i18n";
import { type CSSProperties, type KeyboardEvent } from "react";

/** One half of the toggle: its words, and a tag such as "Beta" astride the track's top edge. */
export interface WelcomeWay {
    readonly id: string;
    readonly label: string;
    readonly tag?: string;
}

export interface WelcomeWayToggleProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    /** What the halves choose between, for anyone who cannot see the track. */
    readonly "aria-label": string;
    /** Two, as on the phones; the first sits on the left. */
    readonly ways: readonly WelcomeWay[];
    /** The id of the way under the thumb. */
    readonly chosen: string;
    onChoose(id: string): void;
}

/**
 * C-373 WelcomeWayToggle — the welcome's choice of where Happy runs, as the
 * phones' first screen draws it: a pill track as wide as the action under it,
 * split into equal halves, the chosen one under a thumb of the sky's ink with
 * its words in the action's label colour. A half's tag hangs astride the
 * track's top edge, toward the half's end, the way "Last used" hangs on a
 * sign-in pill, so the words keep the whole half.
 *
 * A press only chooses: the thumb glides to its half once and the caller
 * changes what the action under it says. Nothing else moves. The halves are a
 * radio group, one tab stop, Left and Right move the choice.
 */
export function WelcomeWayToggle(props: WelcomeWayToggleProps) {
    const chosenIndex = Math.max(
        0,
        props.ways.findIndex((way) => way.id === props.chosen),
    );
    const step = (event: KeyboardEvent<HTMLButtonElement>, by: number) => {
        event.preventDefault();
        const next = props.ways[(chosenIndex + by + props.ways.length) % props.ways.length];
        if (!next) return;
        props.onChoose(next.id);
        event.currentTarget.parentElement
            ?.querySelector<HTMLButtonElement>(`[data-way="${next.id}"]`)
            ?.focus();
    };
    return (
        <div
            aria-label={props["aria-label"]}
            className={["happy-welcome-way-toggle", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="welcome-way-toggle"
            data-testid={props["data-testid"]}
            role="radiogroup"
            style={
                {
                    ...props.style,
                    "--happy-welcome-way-count": props.ways.length,
                    "--happy-welcome-way-chosen": chosenIndex,
                } as CSSProperties
            }
        >
            <span
                aria-hidden="true"
                className="happy-welcome-way-toggle__thumb"
                data-happy-desktop-ui="welcome-way-toggle-thumb"
            />
            {props.ways.map((way, index) => {
                const chosen = index === chosenIndex;
                return (
                    <button
                        key={way.id}
                        aria-checked={chosen}
                        aria-label={
                            way.tag
                                ? t().onboarding.welcome.wayLabel({
                                      label: way.label,
                                      tag: way.tag,
                                  })
                                : way.label
                        }
                        className="happy-welcome-way-toggle__way"
                        data-chosen={chosen ? "" : undefined}
                        data-happy-desktop-ui="welcome-way-toggle-way"
                        data-way={way.id}
                        onClick={() => props.onChoose(way.id)}
                        onKeyDown={(event) => {
                            if (event.key === "ArrowRight" || event.key === "ArrowDown")
                                step(event, 1);
                            else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
                                step(event, -1);
                        }}
                        role="radio"
                        tabIndex={chosen ? 0 : -1}
                        type="button"
                    >
                        <span className="happy-welcome-way-toggle__label">{way.label}</span>
                        {way.tag ? (
                            <span
                                aria-hidden="true"
                                className="happy-welcome-way-toggle__tag"
                                data-happy-desktop-ui="welcome-way-toggle-tag"
                            >
                                {way.tag}
                            </span>
                        ) : null}
                    </button>
                );
            })}
        </div>
    );
}
