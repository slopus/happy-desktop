import type { CSSProperties } from "react";
import { Tooltip } from "./Tooltip";

/** The colour the burn rate, its dot and its bracket take. */
export type UsageHistoryTone = "neutral" | "warning" | "critical";

export interface UsageHistoryPoint {
    /** Epoch milliseconds. */
    readonly at: number;
    /** A share, 0–100. */
    readonly value: number;
}

/** The span drawn and the moments ruled across it. */
export interface UsageHistoryFrame {
    readonly from: number;
    readonly to: number;
    readonly now: number;
    /** The weeks' first moments, ruled through the plot; a label names the week. */
    readonly weeks: readonly { readonly at: number; readonly label?: string }[];
}

export interface UsageHistoryChartProps {
    /** The accessible name of the whole chart. */
    readonly label: string;
    readonly frame: UsageHistoryFrame;
    /** What was used, up to now. */
    readonly observed: readonly UsageHistoryPoint[];
    /** What the forecast expects to be used, from now on. */
    readonly forecast: readonly UsageHistoryPoint[];
    /** The burn rate as it was worked out at each moment, up to now, ending in its value now. */
    readonly burn?: {
        readonly points: readonly UsageHistoryPoint[];
        readonly value: number;
        /** Said in the right gutter at its height, such as "Burn rate 62%". */
        readonly label: string;
        /** How it is worked out, behind its label. */
        readonly explanation?: string;
    };
    readonly tone: UsageHistoryTone;
    /** One label a day, at the day's middle: "Mon 23" on a wide chart, "M 23" narrower, "M" narrowest. */
    readonly days: readonly {
        readonly at: number;
        readonly long: string;
        readonly medium: string;
        readonly short: string;
    }[];
    /** Readings further apart than this are not joined. Defaults to 25 minutes. */
    readonly gapMs?: number;
    readonly className?: string;
    readonly style?: CSSProperties;
}

/** The plot's own coordinate space: 1000 across, 100 up, stretched to its box. */
const WIDTH = 1000;
const GAP_MS = 25 * 60 * 1000;
/** Where worry starts, and where it is serious: the only guides drawn. */
const GUIDES = [
    { value: 75, tone: "warning" },
    { value: 90, tone: "critical" },
] as const;
/** How much of the plot's width a week's label takes at its narrowest, about two and a half days of 17. */
const LABEL_SHARE = 0.14;
/** How much a week's label takes on a narrow chart, where it gives way to "Now" within this share before it. */
const NARROW_LABEL_SHARE = 0.4;
/** How much "Now" takes. */
const NOW_SHARE = 0.06;
/** How far apart, in points of the axis, the burn rate's label and a guide's must be to both be read. */
const LABEL_CLEARANCE = 12;

/**
 * UsageHistoryChart — what a pool or an account used on one 0–100 axis, and
 * what it is expected to use: the observed share as a solid line over a light
 * area up to now, the forecast as the same line dashed after it. The burn
 * rate runs beside it in its tone up to now, ending in a dot.
 *
 * Weeks are ruled at their first moment and now once, named in a band above
 * the plot so no line runs through the words; the only guides are at 75% and
 * 90%, labelled in the right gutter with the burn rate beside them. Readings
 * too far apart are left unjoined rather than drawn as if read in between.
 * The plot stretches to its container's width; its strokes keep their size.
 */
export function UsageHistoryChart(props: UsageHistoryChartProps) {
    const { frame } = props;
    const span = Math.max(1, frame.to - frame.from);
    const gap = props.gapMs ?? GAP_MS;
    const x = (at: number) => ((at - frame.from) / span) * WIDTH;
    const y = (value: number) => 100 - Math.min(100, Math.max(0, value));
    const position = (at: number) => `${String(((at - frame.from) / span) * 100)}%`;
    const observed = runs(props.observed, gap);
    const burnRuns = props.burn ? runs(props.burn.points, gap) : [];
    /** Labels read rightwards from their rule; a week's would run under "Now" just after it, so it gives way. */
    const covered = (at: number) => frame.now >= at && (frame.now - at) / span < LABEL_SHARE;
    /** "Now" just before a labelled week reads leftwards instead, clear of that week's label. */
    const crowded = frame.weeks.some(
        (week) =>
            week.label !== undefined &&
            week.at > frame.now &&
            (week.at - frame.now) / span < NOW_SHARE,
    );
    return (
        <figure
            aria-label={props.label}
            className={["happy-usage-history", props.className].filter(Boolean).join(" ")}
            data-burn={props.burn ? "" : undefined}
            data-happy-desktop-ui="usage-history-chart"
            role="img"
            style={props.style}
        >
            <div className="happy-usage-history__band" aria-hidden="true">
                <div className="happy-usage-history__band-row">
                    {frame.weeks.flatMap((week) =>
                        week.label === undefined || covered(week.at)
                            ? []
                            : [
                                  <span
                                      className="happy-usage-history__label"
                                      data-narrow-covered={
                                          frame.now >= week.at &&
                                          (frame.now - week.at) / span < NARROW_LABEL_SHARE
                                              ? ""
                                              : undefined
                                      }
                                      data-place="week"
                                      key={week.at}
                                      style={{ left: position(week.at) }}
                                  >
                                      {week.label}
                                  </span>,
                              ],
                    )}
                    <span
                        className="happy-usage-history__label"
                        data-align={crowded ? "end" : undefined}
                        data-place="now"
                        style={{ left: position(frame.now) }}
                    >
                        Now
                    </span>
                </div>
                <div className="happy-usage-history__scale" />
            </div>
            <div className="happy-usage-history__body" aria-hidden="true">
                <div className="happy-usage-history__plot">
                    <svg
                        className="happy-usage-history__svg"
                        preserveAspectRatio="none"
                        viewBox={`0 0 ${String(WIDTH)} 100`}
                    >
                        {GUIDES.map((guide) => (
                            <line
                                className="happy-usage-history__guide"
                                data-tone={guide.tone}
                                key={guide.value}
                                vectorEffect="non-scaling-stroke"
                                x1={0}
                                x2={WIDTH}
                                y1={y(guide.value)}
                                y2={y(guide.value)}
                            />
                        ))}
                        {frame.weeks.map((week) => (
                            <line
                                className="happy-usage-history__week"
                                key={week.at}
                                vectorEffect="non-scaling-stroke"
                                x1={x(week.at)}
                                x2={x(week.at)}
                                y1={0}
                                y2={100}
                            />
                        ))}
                        <line
                            className="happy-usage-history__now"
                            vectorEffect="non-scaling-stroke"
                            x1={x(frame.now)}
                            x2={x(frame.now)}
                            y1={0}
                            y2={100}
                        />
                        {observed.map((run) => (
                            <g data-happy-desktop-ui="usage-history-observed" key={run[0]!.at}>
                                <path
                                    className="happy-usage-history__area"
                                    d={`${pathOf(run, x, y)} L${String(x(run.at(-1)!.at))},100 L${String(x(run[0]!.at))},100 Z`}
                                />
                                <path
                                    className="happy-usage-history__line"
                                    d={pathOf(run, x, y)}
                                    vectorEffect="non-scaling-stroke"
                                />
                            </g>
                        ))}
                        {props.forecast.length > 1 ? (
                            <path
                                className="happy-usage-history__forecast"
                                d={pathOf(props.forecast, x, y)}
                                data-happy-desktop-ui="usage-history-forecast"
                                vectorEffect="non-scaling-stroke"
                            />
                        ) : null}
                        {props.burn ? (
                            <g
                                className="happy-usage-history__burn"
                                data-happy-desktop-ui="usage-history-burn"
                                data-tone={props.tone}
                            >
                                {burnRuns.map((run) => (
                                    <path
                                        d={pathOf(run, x, y)}
                                        key={run[0]!.at}
                                        vectorEffect="non-scaling-stroke"
                                    />
                                ))}
                                {/* A zero-length round-capped stroke: a dot that keeps its size however the plot stretches. */}
                                <line
                                    className="happy-usage-history__dot"
                                    vectorEffect="non-scaling-stroke"
                                    x1={x(frame.now)}
                                    x2={x(frame.now)}
                                    y1={y(props.burn.value)}
                                    y2={y(props.burn.value)}
                                />
                            </g>
                        ) : null}
                    </svg>
                </div>
                <div className="happy-usage-history__scale">
                    {GUIDES.filter(
                        // A guide's label gives way to the burn rate's at nearly its height.
                        (guide) =>
                            !props.burn ||
                            Math.abs(guide.value - props.burn.value) >= LABEL_CLEARANCE,
                    ).map((guide) => (
                        <span
                            data-tone={guide.tone}
                            key={guide.value}
                            style={{ top: `${String(y(guide.value))}%` }}
                        >
                            {`${String(guide.value)}%`}
                        </span>
                    ))}
                    {props.burn ? (
                        <span
                            data-place="burn"
                            data-tone={props.tone}
                            style={{ top: `${String(y(props.burn.value))}%` }}
                        >
                            <Tooltip label={props.burn.explanation} placement="top">
                                <span data-happy-desktop-ui="usage-history-burn-label">
                                    {props.burn.label}
                                </span>
                            </Tooltip>
                        </span>
                    ) : null}
                </div>
            </div>
            <div className="happy-usage-history__days" aria-hidden="true">
                <div className="happy-usage-history__day-row">
                    {props.days.map((day) => (
                        <span key={day.at} style={{ left: position(day.at) }}>
                            <span className="happy-usage-history__day-long">{day.long}</span>
                            <span className="happy-usage-history__day-medium">{day.medium}</span>
                            <span className="happy-usage-history__day-short">{day.short}</span>
                        </span>
                    ))}
                </div>
                <div className="happy-usage-history__scale" />
            </div>
        </figure>
    );
}

export interface UsageHistoryLegendProps {
    /** The burn rate's tone, as its line is drawn; absent where the chart draws no burn rate. */
    readonly burnTone?: UsageHistoryTone;
    /** How the burn rate is worked out, behind its item. */
    readonly burnExplanation?: string;
    readonly className?: string;
}

/**
 * UsageHistoryLegend — what each of the chart's lines is, on one wrapping
 * line under it: a swatch drawn as the series is, then a short name. Used,
 * predicted, the burn rate in its tone, and the two guides.
 */
export function UsageHistoryLegend(props: UsageHistoryLegendProps) {
    return (
        <div
            className={["happy-usage-history-legend", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="usage-history-legend"
        >
            <span className="happy-usage-history-legend__item">
                <span className="happy-usage-history-legend__swatch" data-series="used" />
                Used
            </span>
            <span className="happy-usage-history-legend__item">
                <span className="happy-usage-history-legend__swatch" data-series="predicted" />
                Predicted (usage patterns + resets)
            </span>
            {props.burnTone ? (
                <Tooltip label={props.burnExplanation} placement="top">
                    <span
                        className="happy-usage-history-legend__item"
                        data-happy-desktop-ui="usage-history-legend-burn"
                    >
                        <span
                            className="happy-usage-history-legend__swatch"
                            data-series="burn"
                            data-tone={props.burnTone}
                        />
                        Burn rate (7-day average)
                    </span>
                </Tooltip>
            ) : null}
            <span className="happy-usage-history-legend__item">
                <span className="happy-usage-history-legend__swatch" data-series="warning" />
                <span className="happy-usage-history-legend__swatch" data-series="critical" />
                Warning / Runs out
            </span>
        </div>
    );
}

/** The points split where readings break off. */
function runs(points: readonly UsageHistoryPoint[], gap: number): UsageHistoryPoint[][] {
    const result: UsageHistoryPoint[][] = [];
    let previous: UsageHistoryPoint | undefined;
    for (const point of points) {
        if (previous === undefined || point.at - previous.at > gap) result.push([point]);
        else result.at(-1)!.push(point);
        previous = point;
    }
    return result;
}

/** Straight segments from reading to reading: the data as it is. */
function pathOf(
    points: readonly UsageHistoryPoint[],
    x: (at: number) => number,
    y: (value: number) => number,
): string {
    return points
        .map(
            (point, index) =>
                `${index === 0 ? "M" : "L"}${String(x(point.at))},${String(y(point.value))}`,
        )
        .join(" ");
}
