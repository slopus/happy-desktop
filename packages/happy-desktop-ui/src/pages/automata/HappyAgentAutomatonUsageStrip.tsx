import type {
    HappyAgentAutomatonSpanUsage,
    HappyAgentAutomatonUsage,
    HappyAgentAutomatonUsageSpan,
} from "happy-desktop-state";
import type { CSSProperties } from "react";
import { Tooltip } from "../../Tooltip";
import { formatCompactNumber, t } from "happy-desktop-i18n";

export interface HappyAgentAutomatonUsageStripProps {
    /** What its tree spent; `null` while not read yet, which shows dashes. */
    usage: HappyAgentAutomatonUsage | null;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

function spans(): readonly {
    readonly span: HappyAgentAutomatonUsageSpan;
    readonly label: string;
    readonly over: (count: number) => string;
}[] {
    const words = t().surfaces.automatonUsage;
    return [
        { span: "hour", label: words.hour, over: (count) => words.tokensHour({ count }) },
        { span: "day", label: words.day, over: (count) => words.tokensDay({ count }) },
        { span: "week", label: words.week, over: (count) => words.tokensWeek({ count }) },
        { span: "total", label: words.total, over: (count) => words.tokensTotal({ count }) },
    ];
}

/** What a span's tokens were spent on: each kind, every model's together. */
function spanDetail(usage: HappyAgentAutomatonSpanUsage): string | undefined {
    if (usage.models.length === 0) return undefined;
    let input = 0;
    let output = 0;
    let cacheRead = 0;
    let cacheWrite = 0;
    for (const model of usage.models) {
        input += model.counts.inputTokens;
        output += model.counts.outputTokens;
        cacheRead += model.counts.cacheReadTokens;
        cacheWrite += model.counts.cacheWriteTokens;
    }
    const words = t().surfaces.automatonUsage;
    const kinds = words.kinds({
        input: formatCompactNumber(input),
        output: formatCompactNumber(output),
        cache: formatCompactNumber(cacheRead + cacheWrite),
    });
    const models =
        usage.models.length === 1
            ? (usage.models[0]?.modelId ?? "")
            : words.models({ count: usage.models.length });
    return `${kinds} · ${models}`;
}

/**
 * HappyAgentAutomatonUsageStrip — the tokens an automaton's whole tree spent
 * over the last hour, day and week, and in all, every provider and model
 * together, at a glance. Each count holds its exact number and what it was
 * spent on behind a tooltip.
 */
export function HappyAgentAutomatonUsageStrip(props: HappyAgentAutomatonUsageStripProps) {
    return (
        <dl
            aria-label={t().surfaces.automatonUsage.label}
            className={["happy-automaton-usage", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-automaton-usage"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {spans().map(({ span, label, over }) => {
                const usage = props.usage?.[span];
                const detail = usage ? spanDetail(usage) : undefined;
                return (
                    <div className="happy-automaton-usage__span" data-span={span} key={span}>
                        <dt className="happy-automaton-usage__label">{label}</dt>
                        <dd className="happy-automaton-usage__value">
                            {usage === undefined ? (
                                "–"
                            ) : (
                                <Tooltip
                                    align={
                                        span === "total"
                                            ? "end"
                                            : span === "hour"
                                              ? "start"
                                              : "center"
                                    }
                                    label={over(usage.totalTokens)}
                                    placement="bottom"
                                    {...(detail === undefined ? {} : { detail })}
                                >
                                    <span>{formatCompactNumber(usage.totalTokens)}</span>
                                </Tooltip>
                            )}
                        </dd>
                    </div>
                );
            })}
        </dl>
    );
}
