import { type CSSProperties } from "react";
import { t } from "happy-desktop-i18n";
import { Tooltip } from "./Tooltip";
import { Ionicon } from "./vectorIcons/VectorIcon";

export interface ComposerThisComputerProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    /** The computer's name as the server knows it, shown under the bubble's sentence. */
    readonly name?: string;
    /** Holds the bubble open, so a blueprint fixture or test can render it. */
    readonly open?: boolean;
    readonly style?: CSSProperties;
}

/**
 * C-417 This computer — a quiet mark in the composer's footer row saying that
 * the conversation's agent works on the reader's own computer: its commands
 * run here, and can read and change what is on it. The owner shows it only
 * when the agent's computer is this one; it carries no state of its own.
 */
export function ComposerThisComputer(props: ComposerThisComputerProps) {
    const words = t().conversation.composer;
    return (
        <Tooltip
            align="end"
            {...(props.name === undefined ? {} : { detail: props.name })}
            label={words.thisComputerDescription}
            {...(props.open ? { open: true } : {})}
        >
            <span
                className={["happy-composer-this-computer", props.className]
                    .filter(Boolean)
                    .join(" ")}
                data-happy-desktop-ui="composer-this-computer"
                data-testid={props["data-testid"]}
                style={props.style}
            >
                <Ionicon name="laptop-outline" size={14} />
                <span className="happy-composer-this-computer__label">{words.thisComputer}</span>
            </span>
        </Tooltip>
    );
}
