import { type CSSProperties } from "react";
import { t } from "happy-desktop-i18n";

export type AudienceValue = "people" | "agents";
export type AudienceToggleProps = {
    className?: string;
    "data-testid"?: string;
    disabled?: boolean;
    onChange?: (value: AudienceValue) => void;
    style?: CSSProperties;
    value: AudienceValue;
};
/**
 * C-065 AudienceToggle — a compact current-destination text control. It keeps
 * the composer quiet beneath the input while click and Shift+Tab switch the
 * host-owned audience.
 */
export function AudienceToggle(props: AudienceToggleProps) {
    const words = t().conversation.audienceToggle;
    return (
        <button
            aria-label={props.value === "people" ? words.switchToAgents : words.switchToPeople}
            aria-pressed={props.value === "people"}
            className={["happy-audience-toggle", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="audience-toggle"
            data-testid={props["data-testid"]}
            data-value={props.value}
            disabled={props.disabled}
            onClick={() => props.onChange?.(props.value === "people" ? "agents" : "people")}
            style={props.style}
            title={props.value === "people" ? words.shortcutToAgents : words.shortcutToPeople}
            type="button"
        >
            <span>{props.value === "people" ? words.talkToPeople : words.talkToAgents}</span>
        </button>
    );
}
