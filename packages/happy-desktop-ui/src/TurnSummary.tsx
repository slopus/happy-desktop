import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { partitionComponentProps } from "./componentProps";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";
import { t } from "happy-desktop-i18n";

export interface TurnSummaryProps {
    /** Final assistant text copied by the trailing action. */
    readonly copyText?: string;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly durationMs?: number;
    /** Tokens consumed by this run. */
    readonly usedTokens?: number;
    /** Conversation context size measured when this run settled. */
    readonly finalContextTokens?: number;
    readonly reason?: "completed" | "steering" | "compaction" | "abort" | "error";
    readonly status: "complete" | "failed" | "steered";
    readonly style?: CSSProperties;
    /** A control that follows the label on the same line, such as "Hide traces". */
    readonly accessory?: ReactNode;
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

/** Exact token detail kept behind the settled row rather than in its resting layout. */
function tokenDetail(usedTokens?: number, finalContextTokens?: number): string | undefined {
    const parts: string[] = [];
    const words = t().conversation.turnSummary;
    if (usedTokens !== undefined && Number.isFinite(usedTokens))
        parts.push(words.usedTokens({ count: Math.max(0, Math.round(usedTokens)) }));
    if (finalContextTokens !== undefined && Number.isFinite(finalContextTokens))
        parts.push(words.finalContext({ count: Math.max(0, Math.round(finalContextTokens)) }));
    return parts.length === 0 ? undefined : parts.join(" · ");
}

/** Neutral settled footer for one turn, including duration and final-message copy action. */
export function TurnSummary(props: TurnSummaryProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "copyText",
        "data-testid",
        "durationMs",
        "usedTokens",
        "finalContextTokens",
        "reason",
        "status",
        "style",
        "accessory",
    ]);
    const [copied, setCopied] = useState(false);
    const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const reason = local.reason ?? (local.status === "steered" ? "steering" : undefined);
    const ending =
        reason === "steering" || reason === "compaction" || reason === "abort"
            ? reason
            : reason === "error" || local.status === "failed"
              ? "error"
              : "complete";
    const words = t().conversation.turnSummary;
    const label =
        local.durationMs === undefined
            ? words.verb({ reason: ending })
            : words.verbDuration({ reason: ending, duration: durationFormat(local.durationMs) });
    const detail = tokenDetail(local.usedTokens, local.finalContextTokens);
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
            <Tooltip className="happy-turn-summary__detail" label={detail} placement="top">
                <span
                    className="happy-turn-summary__label"
                    data-happy-desktop-ui="turn-summary-label"
                >
                    {label}
                </span>
            </Tooltip>
            {local.accessory}
        </div>
    );
}
