import { useRef, useState, type CSSProperties } from "react";
import { partitionComponentProps } from "./componentProps";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";
import { t } from "happy-desktop-i18n";

export interface TurnSummaryProps {
    /** Final assistant text copied by the row's action. */
    readonly copyText?: string;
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
 * The line that closes a settled turn, with the action that copies its answer.
 * It says nothing of how the turn ended, and keeps its height with nothing to
 * copy, so the live status it replaces leaves without moving the transcript.
 */
export function TurnSummary(props: TurnSummaryProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "copyText",
        "data-testid",
        "status",
        "style",
    ]);
    const [copied, setCopied] = useState(false);
    const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const words = t().conversation.turnSummary;
    const copy = async () => {
        try {
            if (local.copyText === undefined) return;
            await navigator.clipboard.writeText(local.copyText);
            setCopied(true);
            if (copiedTimer.current !== undefined) clearTimeout(copiedTimer.current);
            copiedTimer.current = setTimeout(() => {
                copiedTimer.current = undefined;
                setCopied(false);
            }, 1_600);
        } catch {
            // The browser owns clipboard permission; keep the copy affordance retryable.
        }
    };
    return (
        <div
            className={["happy-turn-summary", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="turn-summary"
            data-status={local.status}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            {local.status === "complete" && local.copyText !== undefined ? (
                <button
                    aria-label={copied ? words.copied : words.copy}
                    className="happy-turn-summary__copy"
                    data-copied={copied ? "" : undefined}
                    data-happy-desktop-ui="turn-summary-copy"
                    onClick={() => void copy()}
                    type="button"
                >
                    <Icon name={copied ? "check" : "copy"} size={16} />
                </button>
            ) : null}
        </div>
    );
}
