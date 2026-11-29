import type { CSSProperties } from "react";

/** The colour a series, or a stretch of one, is drawn in. */
export type UsageHistoryTone = "neutral" | "muted" | "warning" | "critical";

export interface UsageHistoryPoint {
    /** Epoch milliseconds. */
    readonly at: number;
    /** A share, 0–100. */
    readonly value: number;
    /** Recolours the stretch from this point to the next; the series' own tone when absent. */
    readonly tone?: UsageHistoryTone;
}

export interface UsageHistorySeries {
    readonly id: string;
    readonly label: string;
    /**
     * `area` fills under its line; `dashed` is a derived signal rather than a
     * reading; `step` holds each reading until the next, as gathered samples are.
     */
    readonly kind: "area" | "line" | "dashed" | "step";
    readonly tone: UsageHistoryTone;
    /** Oldest first. Points further apart than the chart's `gapMs` are not joined. */
    readonly points: readonly UsageHistoryPoint[];
    /** Fills under a `step` series, as `area` does under a line. */
    readonly filled?: boolean;
    /** A dot on every point, where each one is a reading worth seeing. */
    readonly dots?: boolean;
    /** Said after the label in the legend; nothing when absent. */
    readonly current?: string;
}

/** A moment worth marking across the chart. */
export interface UsageHistoryMarker {
    readonly id: string;
    readonly at: number;
    /**
     * `rule` is something that happened, drawn top to bottom; `predicted` is
     * one expected, dashed; `tick` is a small mark on the baseline, for a
     * chart with many of them.
     */
    readonly kind: "rule" | "predicted" | "tick";
    /** Hung at the top of a rule; a tick has none. */
    readonly label?: string;
}

export interface UsageHistoryChartProps {
    /** The accessible name of the whole chart. */
    readonly label: string;
    /** The span drawn, in epoch milliseconds. */
    readonly from: number;
    readonly to: number;
    /** When `to` lies ahead, now is ruled and labelled, and what follows it is a forecast. */
    readonly now?: number;
    readonly series: readonly UsageHistorySeries[];
    readonly markers?: readonly UsageHistoryMarker[];
    /** Time labels under the plot, already placed and worded. */
    readonly ticks?: readonly { readonly at: number; readonly label: string }[];
    /** Samples further apart than this are not joined. Defaults to 40 minutes. */
    readonly gapMs?: number;
    /** Plot height in CSS pixels. */
    readonly height?: number;
    readonly className?: string;
    readonly style?: CSSProperties;
}

/** The plot's own coordinate space: 1000 across, 100 up, stretched to its box. */
const WIDTH = 1000;
const GAP_MS = 40 * 60 * 1000;
/** A baseline tick's height, as a share of the plot. */
const TICK = 6;
/** About one short label's width, as a share of the plot: closer labels would collide. */
const LABEL_SHARE = 0.14;

/**
 * UsageHistoryChart — shares over time on one 0–100 axis: a reading as a
 * filled area or as held steps with a dot per sample, others as lines, a
 * derived signal dashed, and marks where something started over. Every
 * series shares the axis, so one that is derived from the others can be
 * checked against them by eye.
 *
 * A stretch of a line can be recoloured point by point, so a signal that
 * turns bad says when it did; samples too far apart are left unjoined rather
 * than drawn as if read in between. With `now` before `to`, the span past it
 * is a forecast and now is ruled. The chart is drawn from props alone and
 * stretches to its container's width; its strokes and dots keep their size.
 */
export function UsageHistoryChart(props: UsageHistoryChartProps) {
    const span = Math.max(1, props.to - props.from);
    const gap = props.gapMs ?? GAP_MS;
    const x = (at: number) => ((at - props.from) / span) * WIDTH;
    const y = (value: number) => 100 - Math.min(100, Math.max(0, value));
    const position = (at: number) => `${String(((at - props.from) / span) * 100)}%`;
    const share = (at: number) => (at - props.from) / span;
    const labelled = (props.markers ?? []).filter(
        (marker) => marker.label !== undefined && marker.kind !== "tick",
    );
    // The shaded span past now already says where now is; its word gives way to a closer label.
    const now = props.now;
    const nowLabelled =
        now !== undefined &&
        labelled.every((marker) => Math.abs(share(marker.at) - share(now)) > LABEL_SHARE);
    const markers: UsageHistoryMarker[] = [
        ...(props.markers ?? []),
        ...(props.now !== undefined && props.now < props.to
            ? [
                  {
                      id: "now",
                      at: props.now,
                      kind: "rule" as const,
                      ...(nowLabelled ? { label: "Now" } : {}),
                  },
              ]
            : []),
    ];
    return (
        <figure
            aria-label={props.label}
            className={["happy-usage-history", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="usage-history-chart"
            role="img"
            style={props.style}
        >
            {/* One series needs no key: the chart's label already says what it is. */}
            {props.series.length > 1 ? (
                <figcaption className="happy-usage-history__legend" aria-hidden="true">
                    {props.series.map((series) => (
                        <span className="happy-usage-history__key" key={series.id}>
                            <span
                                className="happy-usage-history__swatch"
                                data-kind={
                                    series.kind === "step" && series.filled ? "area" : series.kind
                                }
                                data-tone={lastTone(series)}
                            />
                            <span className="happy-usage-history__key-label">{series.label}</span>
                            {series.current === undefined ? null : (
                                <span className="happy-usage-history__key-value">
                                    {series.current}
                                </span>
                            )}
                        </span>
                    ))}
                </figcaption>
            ) : null}
            <div className="happy-usage-history__body" aria-hidden="true">
                <div
                    className="happy-usage-history__plot"
                    style={{ height: `${String(props.height ?? 144)}px` }}
                >
                    <svg
                        className="happy-usage-history__svg"
                        preserveAspectRatio="none"
                        viewBox={`0 0 ${String(WIDTH)} 100`}
                    >
                        {props.now !== undefined && props.now < props.to ? (
                            <rect
                                className="happy-usage-history__ahead"
                                height={100}
                                width={WIDTH - x(props.now)}
                                x={x(props.now)}
                                y={0}
                            />
                        ) : null}
                        {[0, 50, 100].map((value) => (
                            <line
                                className="happy-usage-history__grid"
                                key={value}
                                vectorEffect="non-scaling-stroke"
                                x1={0}
                                x2={WIDTH}
                                y1={y(value)}
                                y2={y(value)}
                            />
                        ))}
                        {markers.map((marker) => (
                            <line
                                className="happy-usage-history__marker"
                                data-kind={marker.kind}
                                key={marker.id}
                                vectorEffect="non-scaling-stroke"
                                x1={x(marker.at)}
                                x2={x(marker.at)}
                                y1={marker.kind === "tick" ? 100 - TICK : 0}
                                y2={100}
                            />
                        ))}
                        {props.series.map((series) =>
                            runs(series, gap).map((run, index) => {
                                const step = series.kind === "step";
                                const line = pathOf(run.points, x, y, step);
                                const last = run.points.at(-1)!;
                                const first = run.points[0]!;
                                return (
                                    <g
                                        data-kind={series.kind}
                                        data-series={series.id}
                                        data-tone={run.tone}
                                        key={`${series.id}:${String(index)}`}
                                    >
                                        {series.kind === "area" || (step && series.filled) ? (
                                            <path
                                                className="happy-usage-history__area"
                                                d={`${line} L${String(x(last.at))},100 L${String(x(first.at))},100 Z`}
                                            />
                                        ) : null}
                                        <path
                                            className="happy-usage-history__line"
                                            d={line}
                                            vectorEffect="non-scaling-stroke"
                                        />
                                        {series.dots
                                            ? run.points.map((point) => (
                                                  // A zero-length round-capped stroke: a dot that keeps its size however the plot stretches.
                                                  <line
                                                      className="happy-usage-history__dot"
                                                      key={point.at}
                                                      vectorEffect="non-scaling-stroke"
                                                      x1={x(point.at)}
                                                      x2={x(point.at)}
                                                      y1={y(point.value)}
                                                      y2={y(point.value)}
                                                  />
                                              ))
                                            : null}
                                    </g>
                                );
                            }),
                        )}
                    </svg>
                    {markers.flatMap((marker) =>
                        marker.label === undefined || marker.kind === "tick"
                            ? []
                            : [
                                  <span
                                      className="happy-usage-history__marker-label"
                                      data-align={edgeAlign(share(marker.at))}
                                      key={marker.id}
                                      style={{ left: position(marker.at) }}
                                  >
                                      {marker.label}
                                  </span>,
                              ],
                    )}
                </div>
                <div className="happy-usage-history__scale">
                    <span style={{ top: "0%" }}>100%</span>
                    <span style={{ top: "50%" }}>50%</span>
                    <span style={{ top: "100%" }}>0%</span>
                </div>
            </div>
            {props.ticks && props.ticks.length > 0 ? (
                <div className="happy-usage-history__ticks" aria-hidden="true">
                    {props.ticks.map((tick) => (
                        <span key={tick.at} style={{ left: position(tick.at) }}>
                            {tick.label}
                        </span>
                    ))}
                </div>
            ) : null}
        </figure>
    );
}

interface Run {
    readonly tone: UsageHistoryTone;
    readonly points: readonly UsageHistoryPoint[];
}

/**
 * A series split where its tone changes or its samples break off. A recoloured
 * stretch starts at the last point of the one before, so the line stays whole.
 */
function runs(series: UsageHistorySeries, gap: number): Run[] {
    const result: { tone: UsageHistoryTone; points: UsageHistoryPoint[] }[] = [];
    let previous: UsageHistoryPoint | undefined;
    for (const point of series.points) {
        const tone = point.tone ?? series.tone;
        const current = result.at(-1);
        if (!current || previous === undefined || point.at - previous.at > gap)
            result.push({ tone, points: [point] });
        else if (current.tone !== tone) result.push({ tone, points: [previous, point] });
        else current.points.push(point);
        previous = point;
    }
    return result;
}

/** A polyline through the points, or held steps: level until the next reading, then straight up or down. */
function pathOf(
    points: readonly UsageHistoryPoint[],
    x: (at: number) => number,
    y: (value: number) => number,
    step: boolean,
): string {
    return points
        .map((point, index) => {
            const at = `${String(x(point.at))},${String(y(point.value))}`;
            if (index === 0) return `M${at}`;
            if (!step) return `L${at}`;
            return `L${String(x(point.at))},${String(y(points[index - 1]!.value))} L${at}`;
        })
        .join(" ");
}

/** A label near either edge hangs inward from its moment rather than across the edge. */
function edgeAlign(share: number): "start" | "center" | "end" {
    if (share < 0.12) return "start";
    return share > 0.88 ? "end" : "center";
}

function lastTone(series: UsageHistorySeries): UsageHistoryTone {
    return series.points.at(-1)?.tone ?? series.tone;
}
