import type {
    HappyAgentAutomatonSpanUsage,
    HappyAgentAutomatonUsage,
    HappyAgentAutomatonUsageSpan,
} from "happy-desktop-state";
import type { CSSProperties } from "react";
import { Tooltip } from "../../Tooltip";

export interface HappyAgentAutomatonUsageStripProps {
    /** What its tree spent; `null` while not read yet, which shows dashes. */
    usage: HappyAgentAutomatonUsage | null;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

const SPANS: readonly {
    readonly span: HappyAgentAutomatonUsageSpan;
    readonly label: string;
    readonly over: string;
}[] = [
    { span: "hour", label: "Hour", over: "in the last hour" },
    { span: "day", label: "Day", over: "in the last day" },
    { span: "week", label: "Week", over: "in the last week" },
    { span: "total", label: "Total", over: "in all" },
];

const TOKENS = new Intl.NumberFormat("en-US");
const TOKENS_COMPACT = new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
});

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
    const kinds = [
        `In ${TOKENS_COMPACT.format(input)}`,
        `out ${TOKENS_COMPACT.format(output)}`,
        `cache ${TOKENS_COMPACT.format(cacheRead + cacheWrite)}`,
    ].join(" · ");
    const models =
        usage.models.length === 1
            ? (usage.models[0]?.modelId ?? "")
            : `${String(usage.models.length)} models`;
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
            aria-label="Token usage"
            className={["happy-automaton-usage", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-automaton-usage"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {SPANS.map(({ span, label, over }) => {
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
                                    label={`${TOKENS.format(usage.totalTokens)} tokens ${over}`}
                                    placement="bottom"
                                    {...(detail === undefined ? {} : { detail })}
                                >
                                    <span>{TOKENS_COMPACT.format(usage.totalTokens)}</span>
                                </Tooltip>
                            )}
                        </dd>
                    </div>
                );
            })}
        </dl>
    );
}
