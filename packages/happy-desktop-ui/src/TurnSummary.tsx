import type { CSSProperties, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { Tooltip } from "./Tooltip";
import { t } from "happy-desktop-i18n";

export interface TurnSummaryProps {
    /** What the reader can do with the turn's answer, as icons. */
    readonly actions?: ReactNode;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly status: "complete" | "failed" | "steered";
    readonly style?: CSSProperties;
}

export interface TurnDurationProps {
    readonly durationMs: number;
    /** Tokens consumed by the turn. */
    readonly usedTokens?: number;
    /** Conversation context size measured when the turn settled. */
    readonly finalContextTokens?: number;
}

/** Formats a final turn duration without allowing its units to split across lines. */
function durationFormat(durationMs: number): string {
    const words = t().conversation.turnSummary;
    const total = Math.max(0, Math.floor(durationMs / 1_000));
    if (total < 60) return words.seconds({ seconds: total });
    const minutes = Math.floor(total / 60);
    if (minutes < 60) return words.minutesSeconds({ minutes, seconds: total % 60 });
    return words.hoursMinutes({ hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}

/** Exact token detail kept behind the duration rather than beside it. */
function tokenDetail(usedTokens?: number, finalContextTokens?: number): string | undefined {
    const parts: string[] = [];
    const words = t().conversation.turnSummary;
    if (usedTokens !== undefined && Number.isFinite(usedTokens))
        parts.push(words.usedTokens({ count: Math.max(0, Math.round(usedTokens)) }));
    if (finalContextTokens !== undefined && Number.isFinite(finalContextTokens))
        parts.push(words.finalContext({ count: Math.max(0, Math.round(finalContextTokens)) }));
    return parts.length === 0 ? undefined : parts.join(" · ");
}

/** How long a settled turn took, for the hover line of the row that opens it. */
export function TurnDuration(props: TurnDurationProps) {
    return (
        <Tooltip
            className="happy-turn-duration"
            label={tokenDetail(props.usedTokens, props.finalContextTokens)}
            placement="top"
        >
            <span className="happy-turn-duration__label" data-happy-desktop-ui="turn-duration">
                {t().conversation.turnSummary.worked({
                    duration: durationFormat(props.durationMs),
                })}
            </span>
        </Tooltip>
    );
}

/**
 * The line that closes a settled turn: the actions of its answer, dimmed until the
 * line is hovered. It says nothing of how the turn ended, and keeps its height with
 * no answer, so the live status it replaces leaves without moving the transcript.
 */
export function TurnSummary(props: TurnSummaryProps) {
    return (
        <div
            className={["happy-turn-summary", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="turn-summary"
            data-status={props.status}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.actions}
        </div>
    );
}

/** One icon on the line closing a turn. */
export function TurnSummaryAction(props: {
    readonly icon: IconName;
    readonly label: string;
    readonly onClick: () => void;
}) {
    return (
        <button
            aria-label={props.label}
            className="happy-turn-summary__action"
            data-happy-desktop-ui="turn-summary-action"
            onClick={props.onClick}
            title={props.label}
            type="button"
        >
            <Icon name={props.icon} size={14} />
        </button>
    );
}
