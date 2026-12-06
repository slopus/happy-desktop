import { type CSSProperties, type KeyboardEvent } from "react";
import { Icon, type IconName } from "./Icon";

/** One tile: what it chooses, the word under it, and the glyph over that word. */
export type ChoiceTile<Value extends string> = {
    readonly value: Value;
    readonly label: string;
    readonly icon: IconName;
    readonly disabled?: boolean;
};

export type ChoiceTilesProps<Value extends string> = {
    /** What the tiles choose between, for anyone who cannot see them. */
    "aria-label": string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    tiles: readonly ChoiceTile<Value>[];
    value: Value;
    onChange?: (value: Value) => void;
    disabled?: boolean;
};

/**
 * C-376 ChoiceTiles — a row of equal tiles, an icon over a word, of which one
 * is chosen. It is for a choice that is the point of the screen — what is
 * about to be made — where a segmented control would be too quiet.
 *
 * Every tile keeps its 1px border whether chosen or not, so choosing one
 * changes only its fill and ink, never a box. The group is a radio group:
 * the chosen tile takes Tab, and the arrow keys move the choice along the row.
 */
export function ChoiceTiles<Value extends string>(props: ChoiceTilesProps<Value>) {
    const enabled = props.tiles.filter((tile) => !tile.disabled);
    const step = (event: KeyboardEvent<HTMLButtonElement>, from: Value) => {
        const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
        const back = event.key === "ArrowLeft" || event.key === "ArrowUp";
        if ((!forward && !back) || props.disabled || enabled.length === 0) return;
        event.preventDefault();
        const index = enabled.findIndex((tile) => tile.value === from);
        const next = enabled[(index + (forward ? 1 : -1) + enabled.length) % enabled.length];
        if (next === undefined) return;
        props.onChange?.(next.value);
        const group = event.currentTarget.parentElement;
        group?.querySelector<HTMLButtonElement>(`[data-value="${next.value}"]`)?.focus();
    };
    return (
        <div
            aria-label={props["aria-label"]}
            className={["happy-choice-tiles", props.className].filter(Boolean).join(" ")}
            data-disabled={props.disabled ? "" : undefined}
            data-happy-desktop-ui="choice-tiles"
            data-testid={props["data-testid"]}
            role="radiogroup"
            style={props.style}
        >
            {props.tiles.map((tile) => {
                const chosen = tile.value === props.value;
                return (
                    <button
                        aria-checked={chosen}
                        className="happy-choice-tiles__tile"
                        data-chosen={chosen ? "" : undefined}
                        data-happy-desktop-ui="choice-tiles-tile"
                        data-value={tile.value}
                        disabled={props.disabled || tile.disabled}
                        key={tile.value}
                        onClick={() => props.onChange?.(tile.value)}
                        onKeyDown={(event) => step(event, tile.value)}
                        role="radio"
                        tabIndex={chosen ? 0 : -1}
                        type="button"
                    >
                        <span
                            className="happy-choice-tiles__icon"
                            data-happy-desktop-ui="choice-tiles-icon"
                        >
                            <Icon name={tile.icon} size={24} />
                        </span>
                        <span
                            className="happy-choice-tiles__label"
                            data-happy-desktop-ui="choice-tiles-label"
                        >
                            {tile.label}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
