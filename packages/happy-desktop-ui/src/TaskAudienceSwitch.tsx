import type { CSSProperties, KeyboardEvent } from "react";
import { Icon, type IconName } from "./Icon";
import { t } from "happy-desktop-i18n";

/** Who can read a task: everyone it is shared with, or its owner alone. */
export type TaskAudience = "shared" | "private";

export type TaskAudienceSwitchProps = {
    value: TaskAudience;
    onChange?: (value: TaskAudience) => void;
    /** Holds both modes, such as while the Happy Agent is away. */
    disabled?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

function modes(): readonly {
    readonly value: TaskAudience;
    readonly label: string;
    readonly icon: IconName;
}[] {
    const words = t().conversation.taskAudience;
    return [
        { value: "shared", label: words.shared, icon: "users" },
        { value: "private", label: words.private, icon: "lock" },
    ];
}

/**
 * C-410 TaskAudienceSwitch — a choice between two named modes for a new
 * thread, "Shared" and "Private", each with its glyph. It is a pair of
 * radios drawn as segments: the chosen mode is announced by its own name,
 * never as something turned on or off. Both segments are one width, the
 * wider label's, so choosing either moves nothing.
 */
export function TaskAudienceSwitch(props: TaskAudienceSwitchProps) {
    const choose = (value: TaskAudience) => {
        if (!props.disabled && value !== props.value) props.onChange?.(value);
    };
    // Arrows move between the two modes, as they do in any radio group.
    const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
        event.preventDefault();
        const next = props.value === "shared" ? "private" : "shared";
        choose(next);
        event.currentTarget.parentElement
            ?.querySelector<HTMLButtonElement>(`[data-value="${next}"]`)
            ?.focus();
    };
    return (
        <div
            aria-label={t().conversation.taskAudience.label}
            className={["happy-task-audience", props.className].filter(Boolean).join(" ")}
            data-disabled={props.disabled ? "" : undefined}
            data-happy-desktop-ui="task-audience-switch"
            data-testid={props["data-testid"]}
            role="radiogroup"
            style={props.style}
        >
            {modes().map((mode) => {
                const chosen = mode.value === props.value;
                return (
                    <button
                        aria-checked={chosen}
                        className="happy-task-audience__mode"
                        data-chosen={chosen ? "" : undefined}
                        data-happy-desktop-ui="task-audience-mode"
                        data-value={mode.value}
                        disabled={props.disabled}
                        key={mode.value}
                        onClick={() => choose(mode.value)}
                        onKeyDown={onKeyDown}
                        role="radio"
                        tabIndex={chosen ? 0 : -1}
                        type="button"
                    >
                        <Icon name={mode.icon} size={14} />
                        <span className="happy-task-audience__label">{mode.label}</span>
                    </button>
                );
            })}
        </div>
    );
}
