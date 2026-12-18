import type { CSSProperties } from "react";
import { Icon } from "./Icon";

export type PrivateToggleProps = {
    /** Whether what it stands for is private. */
    checked: boolean;
    onChange?: (checked: boolean) => void;
    disabled?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-410 PrivateToggle — a lock-style switch labelled "Private", for making the
 * thing being started readable by its owner alone. Off it is a quiet outline
 * at the corner of its page; on it fills, so the choice reads from across the
 * window. The lock and the word stay where they are either way.
 */
export function PrivateToggle(props: PrivateToggleProps) {
    return (
        <button
            aria-pressed={props.checked}
            className={["happy-private-toggle", props.className].filter(Boolean).join(" ")}
            data-checked={props.checked ? "" : undefined}
            data-happy-desktop-ui="private-toggle"
            data-testid={props["data-testid"]}
            disabled={props.disabled}
            onClick={() => props.onChange?.(!props.checked)}
            style={props.style}
            title={props.checked ? "Only you can read it" : "Make it readable by you alone"}
            type="button"
        >
            <Icon name="lock" size={14} />
            <span className="happy-private-toggle__label">Private</span>
        </button>
    );
}
