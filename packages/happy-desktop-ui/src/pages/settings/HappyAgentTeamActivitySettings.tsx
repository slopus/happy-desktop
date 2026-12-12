import { useState, type ReactNode } from "react";
import { Avatar } from "../../Avatar";
import { EmptyState } from "../../EmptyState";

/** One local day a person was active and how many messages they sent agents that day. */
export interface HappyAgentTeamActivityDay {
    /** The local day, `YYYY-MM-DD`. */
    readonly date: string;
    readonly count: number;
}

/** One person on the server and the days they were active. */
export interface HappyAgentTeamActivityMember {
    readonly id: string;
    readonly name: string;
    readonly imageUrl?: string;
    /** Only the days they sent anything, oldest first; a day not listed had nothing. */
    readonly daily: readonly HappyAgentTeamActivityDay[];
}

export interface HappyAgentTeamActivitySettingsProps {
    /**
     * `team` when the reader may see everyone's activity: the people filter
     * it. `self` when they may see only their own: `members` is just them,
     * and there is nothing to filter.
     */
    readonly scope: "team" | "self";
    /** Everyone shown, in the order their filters read. */
    readonly members: readonly HappyAgentTeamActivityMember[];
    /** The local day it is, `YYYY-MM-DD`; its month is the last one shown. */
    readonly today: string;
    /** True before the first reading arrives, so "no activity" is not claimed early. */
    readonly loading?: boolean;
    /** The person shown first; absent, the whole team. */
    readonly defaultMemberId?: string;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const NUMBER = new Intl.NumberFormat("en-US");
const DAY_TEXT = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
});
const SHORT_DAY_TEXT = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
});
const MONTH_TEXT = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });

/**
 * Settings › Usage: what the team did with agents, day by day, laid out as a
 * calendar of last month and this one.
 *
 * Four numbers for today and this week, the people who filter it, then the
 * two months, last month above this one: weeks as rows from Monday, each day
 * a square with its date and a shade for the messages sent that day. Today is
 * ringed; the days still to come this month are only outlined. A reader who
 * may see only their own activity gets their calendar alone, with no filter.
 *
 * Nothing moves when someone is picked; only the numbers, the shades and the
 * picked filter change. Who is picked is this page's own state and is
 * forgotten when it closes. It renders exactly what it is handed.
 */
export function HappyAgentTeamActivitySettings(props: HappyAgentTeamActivitySettingsProps) {
    const [selectedId, setSelectedId] = useState(props.defaultMemberId);
    const members = props.members;
    if (!members.some((member) => member.daily.some((day) => day.count > 0)))
        return (
            <EmptyState
                animation={props.loading ? "snail" : undefined}
                description={
                    props.loading
                        ? "Reading what the team has been doing."
                        : "Each day someone on the team talks to an agent fills in here."
                }
                icon={props.loading ? "clock" : "pulse"}
                title={props.loading ? "Loading activity…" : "No activity yet"}
            />
        );
    const today = props.today;
    const selected =
        props.scope === "self" ? members[0] : members.find((member) => member.id === selectedId);
    const counts = countsOf(selected ? [selected] : members);
    const count = (date: string) => counts.get(date) ?? 0;
    const thisMonth = `${today.slice(0, 8)}01`;
    const lastMonth = `${dateAdd(thisMonth, -1).slice(0, 8)}01`;
    const monday = dateAdd(today, -weekdayOf(today));
    const sinceMonday = daysBetween(monday, today);
    const monthSoFar = daysBetween(thisMonth, today);
    const level = levelsOf(daysBetween(lastMonth, today).map(count));
    const stats = [
        { label: "Today", value: NUMBER.format(count(today)) },
        {
            label: "This week",
            value: NUMBER.format(sinceMonday.reduce((sum, date) => sum + count(date), 0)),
        },
        {
            label: "Active days",
            value: `${NUMBER.format(monthSoFar.filter((date) => count(date) > 0).length)} of ${NUMBER.format(monthSoFar.length)}`,
        },
        selected
            ? { label: "Last active", value: lastActiveText(selected, today) }
            : {
                  label: "Active this week",
                  value: `${NUMBER.format(
                      members.filter((member) =>
                          member.daily.some((day) => day.date >= monday && day.count > 0),
                      ).length,
                  )} of ${NUMBER.format(members.length)}`,
              },
    ];
    return (
        <div className="happy-team-activity" data-happy-desktop-ui="happy-agent-team-activity">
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
            {props.scope === "team" ? (
                <div
                    aria-label="Show activity for"
                    className="happy-team-activity__people"
                    role="group"
                >
                    <PersonFilter
                        label="Everyone"
                        onSelect={() => setSelectedId(undefined)}
                        selected={selected === undefined}
                    >
                        <Avatar icon="users" initials="" size="xs" />
                    </PersonFilter>
                    {members.map((member) => (
                        <PersonFilter
                            key={member.id}
                            label={member.name}
                            onSelect={() => setSelectedId(member.id)}
                            selected={member.id === selected?.id}
                        >
                            <Avatar
                                initials={member.name.slice(0, 1).toUpperCase()}
                                placeholderSeed={member.id}
                                size="xs"
                                {...(member.imageUrl ? { imageUrl: member.imageUrl } : {})}
                            />
                        </PersonFilter>
                    ))}
                </div>
            ) : null}
            <div className="happy-team-activity__months">
                {[lastMonth, thisMonth].map((first) => (
                    <Month count={count} first={first} key={first} level={level} today={today} />
                ))}
            </div>
        </div>
    );
}

/** One month as a calendar: a row a week from Monday, a square a day. */
function Month(props: {
    readonly first: string;
    readonly today: string;
    readonly count: (date: string) => number;
    readonly level: (count: number) => number;
}) {
    const first = props.first;
    const month = first.slice(0, 7);
    // The 28th plus four days is always in the next month.
    const next = `${dateAdd(`${month}-28`, 4).slice(0, 8)}01`;
    const days = daysBetween(first, dateAdd(next, -1));
    const total = days.reduce(
        (sum, date) => sum + (date <= props.today ? props.count(date) : 0),
        0,
    );
    // The weeks the month touches, each Monday to Sunday; a day of another
    // month keeps its place in the row and is left blank.
    const weeks: string[][] = [];
    for (let monday = dateAdd(first, -weekdayOf(first)); monday < next; monday = dateAdd(monday, 7))
        weeks.push(Array.from({ length: 7 }, (_, index) => dateAdd(monday, index)));
    const name = MONTH_TEXT.format(dayOf(first));
    return (
        <section
            aria-label={name}
            className="happy-team-activity__month"
            data-happy-desktop-ui="happy-agent-team-activity-month"
        >
            <header className="happy-team-activity__month-header">
                <h3 className="happy-team-activity__month-title">{name}</h3>
                <span className="happy-team-activity__month-total">
                    {`${NUMBER.format(total)} ${total === 1 ? "message" : "messages"}`}
                </span>
            </header>
            <div aria-hidden="true" className="happy-team-activity__week">
                {WEEKDAYS.map((weekday) => (
                    <span className="happy-team-activity__weekday" key={weekday}>
                        {weekday}
                    </span>
                ))}
            </div>
            {weeks.map((week) => (
                <div className="happy-team-activity__week" key={week[0]}>
                    {week.map((date) => {
                        if (date.slice(0, 7) !== month)
                            return (
                                <span
                                    className="happy-team-activity__day"
                                    data-outside=""
                                    key={date}
                                />
                            );
                        const future = date > props.today;
                        const count = future ? 0 : props.count(date);
                        return (
                            <span
                                className="happy-team-activity__day"
                                data-future={future ? "" : undefined}
                                data-level={future ? undefined : props.level(count)}
                                data-today={date === props.today ? "" : undefined}
                                key={date}
                                title={
                                    future
                                        ? DAY_TEXT.format(dayOf(date))
                                        : `${DAY_TEXT.format(dayOf(date))}: ${NUMBER.format(count)} ${count === 1 ? "message" : "messages"}`
                                }
                            >
                                <span className="happy-team-activity__date">
                                    {Number(date.slice(8))}
                                </span>
                            </span>
                        );
                    })}
                </div>
            ))}
        </section>
    );
}

function PersonFilter(props: {
    readonly label: string;
    readonly selected: boolean;
    readonly onSelect: () => void;
    readonly children: ReactNode;
}) {
    return (
        <button
            aria-pressed={props.selected}
            className="happy-team-activity__person"
            data-happy-desktop-ui="happy-agent-team-activity-person"
            onClick={props.onSelect}
            type="button"
        >
            {props.children}
            <span className="happy-team-activity__person-name">{props.label}</span>
        </button>
    );
}

/** Each day's messages, summed over the people shown. */
function countsOf(members: readonly HappyAgentTeamActivityMember[]): ReadonlyMap<string, number> {
    const counts = new Map<string, number>();
    for (const member of members)
        for (const day of member.daily)
            counts.set(day.date, (counts.get(day.date) ?? 0) + day.count);
    return counts;
}

/**
 * Five shades: none, then the quartiles of the days that had anything, so one
 * enormous day does not wash every other one out to the palest.
 */
function levelsOf(counts: readonly number[]): (count: number) => number {
    const used = counts.filter((count) => count > 0).sort((left, right) => left - right);
    if (used.length === 0) return () => 0;
    const at = (share: number) => used[Math.min(used.length - 1, Math.floor(share * used.length))]!;
    const cuts = [at(0.25), at(0.5), at(0.75)] as const;
    return (count) => {
        if (count <= 0) return 0;
        if (count <= cuts[0]) return 1;
        if (count <= cuts[1]) return 2;
        if (count <= cuts[2]) return 3;
        return 4;
    };
}

function lastActiveText(member: HappyAgentTeamActivityMember, today: string): string {
    const last = member.daily.filter((day) => day.count > 0).at(-1)?.date;
    if (last === undefined) return "Not yet";
    if (last === today) return "Today";
    if (last === dateAdd(today, -1)) return "Yesterday";
    return SHORT_DAY_TEXT.format(dayOf(last));
}

/** Every day from `from` to `to`, both included. */
function daysBetween(from: string, to: string): string[] {
    const days: string[] = [];
    for (let date = from; date <= to; date = dateAdd(date, 1)) days.push(date);
    return days;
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
