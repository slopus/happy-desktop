import { useState } from "react";

/** One local day of activity, as the grid draws it. */
export interface UsageActivityDay {
    /** The local day, `YYYY-MM-DD`. */
    readonly date: string;
    /** How much happened that day, in the grid's `unit`. */
    readonly count: number;
    /** The models that spent the most that day, most first; absent where models are not told. */
    readonly models?: readonly { readonly modelId: string; readonly tokens: number }[];
}

/** What a day's count is, said of one and of many: `token`, `tokens`. */
export interface UsageActivityUnit {
    readonly one: string;
    readonly other: string;
}

export interface UsageActivityGridProps {
    /** Every day from the first one known to today, oldest first, with no gaps. */
    readonly days: readonly UsageActivityDay[];
    /**
     * `year` lays the days out in week columns, Monday at the top, with month
     * and weekday labels, as wide as the box it is given; `strip` puts them in
     * one row of 10px cells with no labels, scrolling where it does not fit.
     */
    readonly variant?: "year" | "strip";
    readonly unit: UsageActivityUnit;
    /** A "Less … More" key of the five shades under the year. */
    readonly legend?: boolean;
    readonly "aria-label": string;
}

const CELL = 10;
const GAP = 2;
const STEP = CELL + GAP;
const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""] as const;
const LEGEND_LEVELS = [0, 1, 2, 3, 4] as const;
/** The share of a year slot left around its cell on each side, as GitHub spaces its days. */
const INSET = 0.1;

const COMPACT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const DAY_TEXT = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
});
const MONTH_TEXT = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

/** A `YYYY-MM-DD` as the UTC midnight that names it, so no time zone moves it a day. */
function dayOf(date: string): Date {
    return new Date(`${date}T00:00:00Z`);
}

/** Monday is 0. */
function weekdayOf(date: string): number {
    return (dayOf(date).getUTCDay() + 6) % 7;
}

/**
 * Five levels: none, then the quartiles of the days that used anything, so one
 * enormous day does not wash every other day out to the palest shade.
 */
function levelsOf(days: readonly UsageActivityDay[]): (tokens: number) => number {
    const used = days
        .map((day) => day.count)
        .filter((count) => count > 0)
        .sort((left, right) => left - right);
    if (used.length === 0) return () => 0;
    const at = (share: number) => used[Math.min(used.length - 1, Math.floor(share * used.length))]!;
    const cuts = [at(0.25), at(0.5), at(0.75)];
    return (count) => {
        if (count <= 0) return 0;
        if (count <= cuts[0]!) return 1;
        if (count <= cuts[1]!) return 2;
        if (count <= cuts[2]!) return 3;
        return 4;
    };
}

/**
 * The strip opens on today: the newest days are at the end. Module-level, so
 * React sees one ref for the grid's whole life and does not scroll it back on
 * a re-render.
 */
function scrollToToday(element: HTMLDivElement | null): void {
    if (element) element.scrollLeft = element.scrollWidth;
}

function countText(count: number, unit: UsageActivityUnit): string {
    return `${COMPACT.format(count)} ${count === 1 ? unit.one : unit.other}`;
}

/**
 * C-342 UsageActivityGrid — a GitHub-style grid of daily activity: one cell a
 * day, its shade the day's count against the other days shown. Only the days
 * handed to it are drawn; nothing is padded before the first.
 *
 * Hovering a cell shows its date, its count and, where they are told, the
 * models that spent most that day, in one bubble laid over the grid, so the
 * grid itself never moves.
 */
export function UsageActivityGrid(props: UsageActivityGridProps) {
    // The bubble is fixed to the viewport, so a strip that scrolls sideways
    // cannot clip it; it is placed from the hovered cell's own box.
    const [hovered, setHovered] = useState<
        { readonly index: number; readonly x: number; readonly y: number } | undefined
    >();
    const variant = props.variant ?? "year";
    const days = props.days;
    const level = levelsOf(days);
    const first = days[0];
    // The year opens on its first day's weekday; the strip has no weekdays.
    const offset = variant === "year" && first ? weekdayOf(first.date) : 0;
    const position = (index: number) =>
        variant === "year"
            ? {
                  column: Math.floor((index + offset) / 7),
                  row: (index + offset) % 7,
              }
            : { column: index, row: 0 };
    const columns = days.length === 0 ? 0 : position(days.length - 1).column + 1;
    const months =
        variant === "year"
            ? days.flatMap((day, index) => {
                  const { column } = position(index);
                  const starts = index === 0 || day.date.endsWith("-01");
                  return starts ? [{ column, label: MONTH_TEXT.format(dayOf(day.date)) }] : [];
              })
            : [];
    // A month label needs four columns of room; the earlier one gives way.
    const monthLabels = months.filter(
        (month, index) =>
            months[index + 1] === undefined || months[index + 1]!.column - month.column >= 4,
    );
    const shown = hovered === undefined ? undefined : days[hovered.index];
    // The year fills its width: each week a column of the box, each day a
    // square slot in it with the cell in its middle. The strip keeps whole
    // pixels and scrolls.
    const place = (index: number) => {
        const { column, row } = position(index);
        return variant === "year"
            ? {
                  left: `${String(((column + INSET) * 100) / columns)}%`,
                  top: `${String(((row + INSET) * 100) / 7)}%`,
                  width: `${String(((1 - 2 * INSET) * 100) / columns)}%`,
                  height: `${String(((1 - 2 * INSET) * 100) / 7)}%`,
              }
            : { left: `${String(column * STEP)}px`, top: "0px" };
    };
    const cells = (
        <div
            aria-label={props["aria-label"]}
            className="happy-usage-activity__cells"
            onPointerLeave={() => setHovered(undefined)}
            role="img"
            style={
                variant === "year"
                    ? { aspectRatio: `${String(columns)} / 7` }
                    : {
                          width: `${String(columns * STEP - GAP)}px`,
                          height: `${String(CELL)}px`,
                      }
            }
        >
            {variant === "year"
                ? monthLabels.map((month) => (
                      <span
                          aria-hidden="true"
                          className="happy-usage-activity__month"
                          key={month.column}
                          style={{ left: `${String((month.column * 100) / columns)}%` }}
                      >
                          {month.label}
                      </span>
                  ))
                : null}
            {variant === "year"
                ? WEEKDAY_LABELS.map((label, row) =>
                      label ? (
                          <span
                              aria-hidden="true"
                              className="happy-usage-activity__weekday"
                              key={row}
                              style={{
                                  top: `${String((row * 100) / 7)}%`,
                                  height: `${String(100 / 7)}%`,
                              }}
                          >
                              {label}
                          </span>
                      ) : null,
                  )
                : null}
            {days.map((day, index) => (
                <span
                    className="happy-usage-activity__cell"
                    data-level={level(day.count)}
                    key={day.date}
                    onPointerEnter={(event) => {
                        const box = event.currentTarget.getBoundingClientRect();
                        setHovered({
                            index,
                            x: box.left + box.width / 2,
                            y: box.top,
                        });
                    }}
                    style={place(index)}
                />
            ))}
            {shown && hovered ? (
                <div
                    className="happy-usage-activity__bubble"
                    data-happy-desktop-ui="usage-activity-bubble"
                    data-side={
                        hovered.x < 160
                            ? "start"
                            : hovered.x > window.innerWidth - 160
                              ? "end"
                              : undefined
                    }
                    style={{
                        left: `${String(hovered.x)}px`,
                        top: `${String(hovered.y)}px`,
                    }}
                >
                    <strong>{DAY_TEXT.format(dayOf(shown.date))}</strong>
                    <span>
                        {shown.count > 0
                            ? countText(shown.count, props.unit)
                            : `No ${props.unit.other}`}
                    </span>
                    {(shown.models ?? []).slice(0, 3).map((model) => (
                        <span className="happy-usage-activity__bubble-model" key={model.modelId}>
                            <span>{model.modelId}</span>
                            <span>{COMPACT.format(model.tokens)}</span>
                        </span>
                    ))}
                </div>
            ) : null}
        </div>
    );
    if (variant === "strip")
        return (
            <div
                className="happy-usage-activity"
                data-happy-desktop-ui="usage-activity-grid"
                data-variant={variant}
                ref={scrollToToday}
            >
                {cells}
            </div>
        );
    return (
        <div
            className="happy-usage-activity"
            data-happy-desktop-ui="usage-activity-grid"
            data-variant={variant}
        >
            <div className="happy-usage-activity__frame">{cells}</div>
            {props.legend ? (
                <div aria-hidden="true" className="happy-usage-activity__legend">
                    <span>Less</span>
                    <span className="happy-usage-activity__legend-cells">
                        {LEGEND_LEVELS.map((value) => (
                            <span
                                className="happy-usage-activity__legend-cell"
                                data-level={value}
                                key={value}
                            />
                        ))}
                    </span>
                    <span>More</span>
                </div>
            ) : null}
        </div>
    );
}
