import type { HappyAgentPerpetual } from "happy-desktop-state";
import { formatNumber, t } from "happy-desktop-i18n";

/** How a perpetual thread stands while it does no round. */
export type PerpetualRest = "asleep" | "retrying" | "paused" | "gaveUp";

export function perpetualRest(
    perpetual: Pick<HappyAgentPerpetual, "failures" | "pausedBy" | "state">,
): PerpetualRest {
    if (perpetual.state === "paused")
        return perpetual.pausedBy === "failures" ? "gaveUp" : "paused";
    return perpetual.failures > 0 ? "retrying" : "asleep";
}

/** A span to come in its one largest unit, "3h": undefined when it is less than a minute. */
function spanAhead(ms: number): string | undefined {
    const words = t().shell.duration;
    const minutes = Math.round(ms / 60_000);
    if (minutes < 1) return undefined;
    return minutes < 60
        ? words.minutes({ count: minutes })
        : words.hours({ count: Math.round(minutes / 60) });
}

/** How one stands between its rounds, in a few words: when the next comes, or why none does. */
export function perpetualRestText(
    perpetual: Pick<HappyAgentPerpetual, "failures" | "nextAt" | "pausedBy" | "state">,
    now: number,
): string {
    const words = t().shell.perpetual;
    const rest = perpetualRest(perpetual);
    if (rest === "paused") return words.paused;
    if (rest === "gaveUp") return words.gaveUp({ count: perpetual.failures });
    const time = perpetual.nextAt === null ? undefined : spanAhead(perpetual.nextAt - now);
    if (rest === "retrying") return time === undefined ? words.retrySoon : words.retry({ time });
    return time === undefined ? words.soon : words.next({ time });
}

/** A whole span in words, "3 hours", in its largest unit that divides it. */
export function perpetualSpanText(ms: number): string {
    const minutes = Math.max(1, Math.round(ms / 60_000));
    const [value, unit] =
        minutes % 60 === 0 ? ([minutes / 60, "hour"] as const) : ([minutes, "minute"] as const);
    return formatNumber(value, { style: "unit", unit, unitDisplay: "long" });
}
