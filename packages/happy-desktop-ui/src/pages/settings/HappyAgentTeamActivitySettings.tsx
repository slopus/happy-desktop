import { useState, type ReactNode } from "react";
import {
    HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR,
    type HappyAgentMemberActivity,
    type HappyAgentMemberActivityDay,
} from "happy-desktop-state";
import { formatCompactNumber, formatDate, formatNumber, t } from "happy-desktop-i18n";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { EmptyState } from "../../EmptyState";
import { Tooltip, type TooltipAlign } from "../../Tooltip";

/** One person's activity as the server read it, with who they are. */
export interface HappyAgentTeamActivityMember extends HappyAgentMemberActivity {
    readonly name: string;
    readonly imageUrl?: string;
}

/** A provider the activity can be split by, as its filter names it. */
export interface HappyAgentTeamActivityVendor {
    readonly id: string;
    readonly name: string;
}

export type HappyAgentTeamActivityMetric = "messages" | "tokens";

export interface HappyAgentTeamActivitySettingsProps {
    /**
     * `team` when the reader may see everyone's activity: the people filter
     * it. `self` when they may see only their own: `members` is just them,
     * and there is no one to pick.
     */
    readonly scope: "team" | "self";
    /** Everyone shown, in the order their filters read. */
    readonly members: readonly HappyAgentTeamActivityMember[];
    /**
     * Providers by name, in the order their filters read. Only the providers
     * someone's totals name get a filter; one not listed here is named by its ID.
     */
    readonly vendors: readonly HappyAgentTeamActivityVendor[];
    /** The local day it is, `YYYY-MM-DD`; its month is the last one shown. */
    readonly today: string;
    /** True before the first reading arrives, so "no activity" is not claimed early. */
    readonly loading?: boolean;
    /** Why the last reading failed; what was read before stays on screen under it. */
    readonly error?: string;
    /** The person shown first; absent, the whole team. */
    readonly defaultMemberId?: string;
    /** What the days count first; absent, messages. */
    readonly defaultMetric?: HappyAgentTeamActivityMetric;
    /** The provider shown first; absent, all of them. */
    readonly defaultVendorId?: string;
    /** Holds this day's tooltip open, so a fixture can show it without a pointer. */
    readonly tooltipOpenDate?: string;
}

/** The week's days, Monday first, as the language shortens them; 2024-01-01 was a Monday. */
function weekdays(): readonly string[] {
    return Array.from({ length: 7 }, (_, index) =>
        formatDate(Date.UTC(2024, 0, 1 + index), { weekday: "short", timeZone: "UTC" }),
    );
}

function metrics(): readonly { id: HappyAgentTeamActivityMetric; label: string }[] {
    const words = t().settingsGeneral.teamActivity;
    return [
        { id: "messages", label: words.messages },
        { id: "tokens", label: words.tokens },
    ];
}

function dayText(date: Date): string {
    return formatDate(date, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

function shortDayText(date: Date): string {
    return formatDate(date, { month: "short", day: "numeric", timeZone: "UTC" });
}

function monthText(date: Date): string {
    return formatDate(date, { month: "long", timeZone: "UTC" });
}

/**
 * Settings › Usage: what the team did with agents, day by day, laid out as a
 * calendar of last month and this one, side by side and centred.
 *
 * Four numbers for today and this week, then the filters: the people, in
 * one line that scrolls sideways when it is wider than the months, and under
 * them what is counted (messages or tokens) and which provider. Then
 * the two months: weeks as rows from Monday, each day a square with its date
 * and a shade for what it came to. A week that crosses into this month is
 * drawn once, as this month's first row, its days of last month drawn like
 * any other; this month's last row runs on into next month the same way, so
 * each month is a full rectangle. Today is
 * ringed; the days still to come are only outlined. Hovering a day tells
 * its date and what it came to, split by provider when it went to more than
 * one; under the months, a key of the five shades says what each stands for.
 *
 * Nothing moves when a filter changes; only the numbers, the shades and the
 * picked chips do. The filters are this page's own state and are forgotten
 * when it closes. It renders exactly what it is handed.
 */
export function HappyAgentTeamActivitySettings(props: HappyAgentTeamActivitySettingsProps) {
    const [selectedId, setSelectedId] = useState(props.defaultMemberId);
    const [metric, setMetric] = useState<HappyAgentTeamActivityMetric>(
        props.defaultMetric ?? "messages",
    );
    const [vendorId, setVendorId] = useState(props.defaultVendorId);
    const members = props.members;
    const words = t().settingsGeneral.teamActivity;
    const error = props.error ? (
        <Banner tone="danger" title={words.unavailable}>
            {props.error}
        </Banner>
    ) : null;
    if (!members.some((member) => member.daily.some((day) => day.messages > 0 || day.tokens > 0)))
        return (
            error ?? (
                <EmptyState
                    animation={props.loading ? "snail" : undefined}
                    description={props.loading ? words.loadingDescription : words.emptyDescription}
                    icon={props.loading ? "clock" : "pulse"}
                    title={props.loading ? words.loading : words.empty}
                />
            )
        );
    // What was spent on an unknown provider counts under All and has no filter.
    const used = new Set(
        members.flatMap((member) =>
            [...member.totals.byVendor.keys()].filter(
                (id) => id !== HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR,
            ),
        ),
    );
    const vendors = [
        ...props.vendors.filter((vendor) => used.has(vendor.id)),
        ...[...used]
            .filter((id) => !props.vendors.some((vendor) => vendor.id === id))
            .sort()
            .map((id) => ({ id, name: id })),
    ];
    const vendor = vendors.find((entry) => entry.id === vendorId)?.id;
    const valueOf = (day: HappyAgentMemberActivityDay): number =>
        vendor === undefined ? day[metric] : (day.byVendor.get(vendor)?.[metric] ?? 0);
    const today = props.today;
    const selected =
        props.scope === "self"
            ? members[0]
            : members.find((member) => member.userId === selectedId);
    const shown = selected ? [selected] : members;
    const values = valuesOf(shown, valueOf);
    const value = (date: string) => values.get(date) ?? 0;
    // With every provider shown, each day's split between them, for its tooltip.
    const splits = new Map<string, Map<string, number>>();
    if (vendor === undefined)
        for (const member of shown)
            for (const day of member.daily)
                for (const [id, counts] of day.byVendor) {
                    const split = splits.get(day.date) ?? new Map<string, number>();
                    split.set(id, (split.get(id) ?? 0) + counts[metric]);
                    splits.set(day.date, split);
                }
    const format = (amount: number) =>
        metric === "tokens" ? formatCompactNumber(amount) : formatNumber(amount);
    const unit = (amount: number) =>
        metric === "tokens"
            ? words.tokenCount({ count: amount, amount: format(amount) })
            : words.messageCount({ count: amount, amount: format(amount) });
    const thisMonth = `${today.slice(0, 8)}01`;
    const lastMonth = `${dateAdd(thisMonth, -1).slice(0, 8)}01`;
    const monday = dateAdd(today, -weekdayOf(today));
    const monthSoFar = daysBetween(thisMonth, today);
    const shades = shadesOf(
        daysBetween(mondayOf(lastMonth), today).map(value),
        metric === "messages",
        format,
    );
    const level = shades.level;
    const tip = (date: string): DayTip => {
        const amount = value(date);
        const label = words.dayTip({
            day: dayText(dayOf(date)),
            amount: amount > 0 ? unit(amount) : words.noActivity,
        });
        const parts = [
            ...vendors.map((entry) => ({
                name: entry.name,
                amount: splits.get(date)?.get(entry.id) ?? 0,
            })),
            {
                name: words.other,
                amount: splits.get(date)?.get(HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR) ?? 0,
            },
        ].filter((part) => part.amount > 0);
        return parts.length > 1
            ? {
                  label,
                  detail: parts
                      .map((part) =>
                          words.vendorAmount({ vendor: part.name, amount: format(part.amount) }),
                      )
                      .join(" · "),
              }
            : { label };
    };
    const stats = [
        { label: t().common.word.today, value: format(value(today)) },
        {
            label: words.thisWeek,
            value: format(daysBetween(monday, today).reduce((sum, date) => sum + value(date), 0)),
        },
        {
            label: words.activeDays,
            value: words.ofTotal({
                count: monthSoFar.filter((date) => value(date) > 0).length,
                total: monthSoFar.length,
            }),
        },
        selected
            ? {
                  label: words.lastActive,
                  value: lastActiveText(
                      vendor === undefined
                          ? selected.lastActiveAt === null
                              ? undefined
                              : localDate(selected.lastActiveAt)
                          : selected.daily
                                .filter((day) => (day.byVendor.get(vendor)?.messages ?? 0) > 0)
                                .at(-1)?.date,
                      today,
                  ),
              }
            : {
                  label: words.activeThisWeek,
                  value: words.ofTotal({
                      count: members.filter((member) =>
                          member.daily.some((day) => day.date >= monday && valueOf(day) > 0),
                      ).length,
                      total: members.length,
                  }),
              },
    ];
    return (
        <div className="happy-team-activity" data-happy-desktop-ui="happy-agent-team-activity">
            {error}
            <dl className="happy-team-activity__stats">
                {stats.map((stat, index) => (
                    <div
                        className="happy-team-activity__stat"
                        data-happy-desktop-ui="happy-agent-team-activity-stat"
                        key={index}
                    >
                        <dt className="happy-team-activity__stat-label">{stat.label}</dt>
                        <dd className="happy-team-activity__stat-value">{stat.value}</dd>
                    </div>
                ))}
            </dl>
            <div className="happy-team-activity__filters">
                {props.scope === "team" ? (
                    <div className="happy-team-activity__people">
                        <div
                            aria-label={words.showFor}
                            className="happy-team-activity__chips"
                            data-row="people"
                            role="group"
                        >
                            <Chip
                                label={words.everyone}
                                onSelect={() => setSelectedId(undefined)}
                                selected={selected === undefined}
                            >
                                <Avatar icon="users" initials="" size="xs" />
                            </Chip>
                            {members.map((member) => (
                                <Chip
                                    key={member.userId}
                                    label={member.name}
                                    onSelect={() => setSelectedId(member.userId)}
                                    selected={member.userId === selected?.userId}
                                >
                                    <Avatar
                                        initials={member.name.slice(0, 1).toUpperCase()}
                                        placeholderSeed={member.userId}
                                        size="xs"
                                        {...(member.imageUrl ? { imageUrl: member.imageUrl } : {})}
                                    />
                                </Chip>
                            ))}
                        </div>
                    </div>
                ) : null}
                <div className="happy-team-activity__chip-groups">
                    <div
                        aria-label={words.count}
                        className="happy-team-activity__chips"
                        role="group"
                    >
                        {metrics().map((entry) => (
                            <Chip
                                key={entry.id}
                                label={entry.label}
                                onSelect={() => setMetric(entry.id)}
                                selected={metric === entry.id}
                            />
                        ))}
                    </div>
                    {vendors.length > 1 ? (
                        <div
                            aria-label={words.provider}
                            className="happy-team-activity__chips"
                            role="group"
                        >
                            <Chip
                                label={words.all}
                                onSelect={() => setVendorId(undefined)}
                                selected={vendor === undefined}
                            />
                            {vendors.map((entry) => (
                                <Chip
                                    key={entry.id}
                                    label={entry.name}
                                    onSelect={() => setVendorId(entry.id)}
                                    selected={vendor === entry.id}
                                />
                            ))}
                        </div>
                    ) : null}
                </div>
            </div>
            <div className="happy-team-activity__months">
                <Month
                    first={lastMonth}
                    last={dateAdd(mondayOf(thisMonth), -1)}
                    level={level}
                    tip={tip}
                    today={today}
                    unit={unit}
                    value={value}
                    {...(props.tooltipOpenDate ? { tooltipOpenDate: props.tooltipOpenDate } : {})}
                />
                <Month
                    first={thisMonth}
                    level={level}
                    tip={tip}
                    today={today}
                    unit={unit}
                    value={value}
                    {...(props.tooltipOpenDate ? { tooltipOpenDate: props.tooltipOpenDate } : {})}
                />
            </div>
            {shades.steps.length > 0 ? <Legend steps={shades.steps} /> : null}
        </div>
    );
}

/**
 * One month as a calendar: a row a week from Monday, a square a day. Its first
 * row starts on that week's Monday, and its last row ends on `last` or, absent,
 * on the Sunday after the month ends; a day of another month in either is
 * drawn like any other day, and only the month's total leaves it out.
 */
function Month(props: {
    readonly first: string;
    readonly last?: string;
    readonly today: string;
    readonly value: (date: string) => number;
    readonly level: (value: number) => number;
    readonly unit: (value: number) => string;
    readonly tip: (date: string) => DayTip;
    readonly tooltipOpenDate?: string;
}) {
    const first = props.first;
    const month = first.slice(0, 7);
    // The 28th plus four days is always in the next month.
    const next = `${dateAdd(`${month}-28`, 4).slice(0, 8)}01`;
    const end = props.last ?? dateAdd(mondayOf(dateAdd(next, -1)), 6);
    const total = daysBetween(first, dateAdd(next, -1)).reduce(
        (sum, date) => sum + (date <= props.today ? props.value(date) : 0),
        0,
    );
    const weeks: string[][] = [];
    for (let monday = mondayOf(first); monday <= end; monday = dateAdd(monday, 7))
        weeks.push(Array.from({ length: 7 }, (_, index) => dateAdd(monday, index)));
    const name = monthText(dayOf(first));
    return (
        <section
            aria-label={name}
            className="happy-team-activity__month"
            data-happy-desktop-ui="happy-agent-team-activity-month"
        >
            <header className="happy-team-activity__month-header">
                <h3 className="happy-team-activity__month-title">{name}</h3>
                <span className="happy-team-activity__month-total">{props.unit(total)}</span>
            </header>
            <div aria-hidden="true" className="happy-team-activity__week">
                {weekdays().map((weekday) => (
                    <span className="happy-team-activity__weekday" key={weekday}>
                        {weekday}
                    </span>
                ))}
            </div>
            {weeks.map((week, row) => (
                <div className="happy-team-activity__week" key={week[0]}>
                    {week.map((date, column) => {
                        const future = date > props.today;
                        const value = future ? 0 : props.value(date);
                        const day = (
                            <span
                                className="happy-team-activity__day"
                                data-future={future ? "" : undefined}
                                data-level={future ? undefined : props.level(value)}
                                data-today={date === props.today ? "" : undefined}
                                key={date}
                            >
                                <span className="happy-team-activity__date">
                                    {Number(date.slice(8))}
                                </span>
                            </span>
                        );
                        // A day still to come has nothing to tell, but sits in the
                        // same kind of slot, so every column is the same width.
                        if (future)
                            return (
                                <span className="happy-team-activity__tip" key={date}>
                                    {day}
                                </span>
                            );
                        const tip = props.tip(date);
                        return (
                            <Tooltip
                                align={COLUMN_ALIGN[column]}
                                className="happy-team-activity__tip"
                                key={date}
                                label={tip.label}
                                open={date === props.tooltipOpenDate}
                                // Under the first row, so the month's name stays in view.
                                placement={row === 0 ? "bottom" : "top"}
                                {...(tip.detail === undefined ? {} : { detail: tip.detail })}
                            >
                                {day}
                            </Tooltip>
                        );
                    })}
                </div>
            ))}
        </section>
    );
}

/** The key under the months: each shade the days use, and the amounts it stands for. */
function Legend(props: { readonly steps: readonly ShadeStep[] }) {
    return (
        <div
            aria-hidden="true"
            className="happy-team-activity__legend"
            data-happy-desktop-ui="happy-agent-team-activity-legend"
        >
            {props.steps.map((step) => (
                <span className="happy-team-activity__legend-step" key={step.level}>
                    <span className="happy-team-activity__legend-swatch" data-level={step.level} />
                    <span>{step.label}</span>
                </span>
            ))}
        </div>
    );
}

/** A toggle in a filter row, with an avatar where it stands for someone. */
function Chip(props: {
    readonly label: string;
    readonly selected: boolean;
    readonly onSelect: () => void;
    readonly children?: ReactNode;
}) {
    return (
        <button
            aria-pressed={props.selected}
            className="happy-team-activity__chip"
            data-avatar={props.children === undefined ? undefined : ""}
            data-happy-desktop-ui="happy-agent-team-activity-chip"
            onClick={props.onSelect}
            type="button"
        >
            {props.children}
            <span className="happy-team-activity__chip-label">{props.label}</span>
        </button>
    );
}

/** Each day's value, summed over the people shown. */
function valuesOf(
    members: readonly HappyAgentTeamActivityMember[],
    valueOf: (day: HappyAgentMemberActivityDay) => number,
): ReadonlyMap<string, number> {
    const values = new Map<string, number>();
    for (const member of members)
        for (const day of member.daily)
            values.set(day.date, (values.get(day.date) ?? 0) + valueOf(day));
    return values;
}

/** What a day's tooltip says: its date and amount, then its provider split. */
interface DayTip {
    readonly label: string;
    readonly detail?: string;
}

/** Where a day's tooltip starts, by weekday: the edge columns keep it over the month. */
const COLUMN_ALIGN: readonly TooltipAlign[] = [
    "start",
    "start",
    "center",
    "center",
    "center",
    "end",
    "end",
];

/** One shade in the key: which it is and the amounts it stands for. */
interface ShadeStep {
    readonly level: number;
    readonly label: string;
}

/** How the days shown are shaded, and the key that says so; no steps with nothing shown. */
interface Shades {
    readonly level: (value: number) => number;
    readonly steps: readonly ShadeStep[];
}

/** The shades used for one, two, three or four buckets of days that had anything. */
const BUCKET_LEVELS: readonly (readonly number[])[] = [[4], [2, 4], [2, 3, 4], [1, 2, 3, 4]];

/**
 * Buckets for the days shown, after every filter, as a ladder of round
 * numbers (1, 2, 2.5 or 5 times a power of ten, whole for messages). The top
 * bucket starts at the round number nearest the 90th percentile of the days
 * that had anything; each edge below it is the largest round number at most
 * half the one above, so the buckets roughly halve: 10 · 25 · 50 · 100. At
 * most four buckets, and an edge that would leave a bucket no day falls in is
 * dropped, so a few distinct amounts get fewer shades. A bucket runs from its
 * lower edge up to, not including, the next; the cells are shaded by exactly
 * these and the key says them.
 */
function shadesOf(
    values: readonly number[],
    whole: boolean,
    format: (amount: number) => string,
): Shades {
    const used = values.filter((value) => value > 0).sort((left, right) => left - right);
    if (used.length === 0) return { level: () => 0, steps: [] };
    const least = used[0]!;
    const most = used.at(-1)!;
    const top = roundNearest(
        used[Math.min(used.length - 1, Math.floor(0.9 * used.length))]!,
        whole,
    );
    const ladder = [top];
    while (ladder.length < 3) {
        const below = roundAtMost(ladder[0]! / 2, whole);
        if (below === undefined || below <= least) break;
        ladder.unshift(below);
    }
    const cuts = ladder.filter((cut) => cut > least && cut <= most);
    const levels = BUCKET_LEVELS[cuts.length]!;
    const bucketOf = (value: number) => cuts.filter((cut) => value >= cut).length;
    const label = (index: number): string => {
        const from = index === 0 ? undefined : cuts[index - 1]!;
        const to = cuts[index];
        if (to === undefined) {
            if (from !== undefined) return `${format(from)}+`;
            // One bucket: every day shown came to about the same.
            return least === most ? format(least) : `${format(least)}–${format(most)}`;
        }
        if (!whole) return from === undefined ? `<${format(to)}` : `${format(from)}–${format(to)}`;
        const low = from ?? 1;
        return low === to - 1 ? format(low) : `${format(low)}–${format(to - 1)}`;
    };
    return {
        level: (value) => (value <= 0 ? 0 : levels[bucketOf(value)]!),
        steps: [
            { level: 0, label: "0" },
            ...levels.map((level, index) => ({ level, label: label(index) })),
        ],
    };
}

/** The round numbers around `value`: 1, 2, 2.5 and 5 times its power of ten and the ones beside. */
function roundNumbers(value: number, whole: boolean): number[] {
    const power = 10 ** Math.floor(Math.log10(value));
    return [power / 10, power, power * 10]
        .flatMap((scale) => [1, 2, 2.5, 5].map((step) => step * scale))
        .filter((candidate) => !whole || (Number.isInteger(candidate) && candidate >= 1));
}

/** The round number nearest `value` on a log scale. */
function roundNearest(value: number, whole: boolean): number {
    return roundNumbers(value, whole).reduce((best, candidate) =>
        Math.abs(Math.log(candidate / value)) < Math.abs(Math.log(best / value)) ? candidate : best,
    );
}

/** The largest round number no more than `value`; none below the smallest there is. */
function roundAtMost(value: number, whole: boolean): number | undefined {
    if (whole && value < 1) return undefined;
    return roundNumbers(value, whole)
        .filter((candidate) => candidate <= value)
        .at(-1);
}

/** "Today", "Yesterday", or the day, for the local day someone last sent a message. */
function lastActiveText(last: string | undefined, today: string): string {
    const words = t().settingsGeneral.teamActivity;
    if (last === undefined) return words.notYet;
    if (last === today) return t().common.word.today;
    if (last === dateAdd(today, -1)) return t().common.word.yesterday;
    return shortDayText(dayOf(last));
}

/** The local day a moment falls on, `YYYY-MM-DD`. */
function localDate(ms: number): string {
    const date = new Date(ms);
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Every day from `from` to `to`, both included. */
function daysBetween(from: string, to: string): string[] {
    const days: string[] = [];
    for (let date = from; date <= to; date = dateAdd(date, 1)) days.push(date);
    return days;
}

/** The Monday of the week `date` is in. */
function mondayOf(date: string): string {
    return dateAdd(date, -weekdayOf(date));
}

/** Monday is 0. */
function weekdayOf(date: string): number {
    return (dayOf(date).getUTCDay() + 6) % 7;
}

/** A `YYYY-MM-DD` as the UTC midnight that names it, so no time zone moves it a day. */
function dayOf(date: string): Date {
    return new Date(`${date}T00:00:00Z`);
}

function dateAdd(date: string, days: number): string {
    const day = dayOf(date);
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
}
