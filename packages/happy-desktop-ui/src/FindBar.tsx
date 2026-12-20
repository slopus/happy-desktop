import { t } from "happy-desktop-i18n";
import type { ReactElement, Ref } from "react";
import { Button } from "./Button";
import { escapeLayerRef } from "./escapeLayers";
import { Icon } from "./Icon";

export interface FindBarProps {
    query: string;
    /** How many matches the query has on screen. */
    matchCount: number;
    /** The search stopped at its limit, so there are more than `matchCount`. */
    matchCountLimited?: boolean;
    /** The zero-based match being shown, or undefined before one is. */
    matchIndex: number | undefined;
    inputRef?: Ref<HTMLInputElement>;
    onQueryUpdate: (query: string) => void;
    onNext: () => void;
    onPrevious: () => void;
    onClose: () => void;
}

/**
 * The find bar, the browser's kind: a field, how many it found, step up, step
 * down, close. Enter steps forward, Shift-Enter back, Escape closes.
 */
export function FindBar({ inputRef, ...props }: FindBarProps): ReactElement {
    const empty = props.matchCount === 0;
    return (
        <div
            className="happy-find-bar"
            data-happy-desktop-ui="find-bar"
            ref={escapeLayerRef("bar", props.onClose, "focus")}
            role="search"
        >
            <input
                aria-label={t().shell.findBar.findInPage}
                autoFocus
                className="happy-find-bar__input"
                onChange={(event) => props.onQueryUpdate(event.currentTarget.value)}
                onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        if (event.shiftKey) props.onPrevious();
                        else props.onNext();
                    }
                }}
                placeholder={t().shell.findBar.findInPage}
                ref={inputRef}
                spellCheck={false}
                type="text"
                value={props.query}
            />
            <span
                className="happy-find-bar__count"
                data-empty={props.query !== "" && empty ? "" : undefined}
            >
                {props.query === ""
                    ? ""
                    : `${empty || props.matchIndex === undefined ? 0 : props.matchIndex + 1}/${props.matchCount}${props.matchCountLimited ? "+" : ""}`}
            </span>
            <Button
                aria-label={t().shell.findBar.previous}
                disabled={empty}
                iconOnly
                onClick={props.onPrevious}
                size="small"
                variant="ghost"
            >
                <Icon name="chevron-up" size={14} />
            </Button>
            <Button
                aria-label={t().shell.findBar.next}
                disabled={empty}
                iconOnly
                onClick={props.onNext}
                size="small"
                variant="ghost"
            >
                <Icon name="chevron-down" size={14} />
            </Button>
            <Button
                aria-label={t().shell.findBar.close}
                iconOnly
                onClick={props.onClose}
                size="small"
                variant="ghost"
            >
                <Icon name="close" size={14} />
            </Button>
        </div>
    );
}
