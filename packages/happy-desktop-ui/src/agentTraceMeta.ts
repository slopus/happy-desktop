import { formatNumber, t } from "happy-desktop-i18n";

/** Text rendered by the compact trace control attached to message metadata. */
export function agentTraceMetaTitle(open: boolean | undefined): string {
    return open ? t().conversation.agentTrace.hideTraces : t().conversation.agentTrace.viewTraces;
}

function agentTraceTokenCountFormat(value: number): string {
    const words = t().conversation.count;
    const scaledText = (scaled: number) =>
        formatNumber(scaled >= 10 ? Math.round(scaled) : scaled, {
            maximumFractionDigits: 1,
            useGrouping: false,
        });
    if (value >= 1_000_000) return words.millions({ value: scaledText(value / 1_000_000) });
    if (value >= 10_000) return words.thousands({ value: scaledText(value / 1_000) });
    if (value >= 1_000) return words.thousands({ value: scaledText(value / 1_000) });
    return String(value);
}

/** Optional statistics rendered beside the trace-control title. */
export function agentTraceMetaStats(
    toolCallCount?: number,
    totalTokens?: number,
): string | undefined {
    const parts: string[] = [];
    if (toolCallCount !== undefined && toolCallCount > 0)
        parts.push(t().conversation.agentTrace.tools({ count: toolCallCount }));
    if (totalTokens !== undefined && totalTokens > 0)
        parts.push(
            t().conversation.agentTrace.tokens({ count: agentTraceTokenCountFormat(totalTokens) }),
        );
    return parts.length > 0 ? parts.join(" · ") : undefined;
}
