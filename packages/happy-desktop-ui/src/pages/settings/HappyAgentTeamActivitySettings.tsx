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
    /** Everyone on the server, in the order their rows read. */
    readonly members: readonly HappyAgentTeamActivityMember[];
    /** The local day it is, `YYYY-MM-DD`; its week is the last one shown. */
    readonly today: string;
    /** True before the first reading arrives, so "no activity" is not claimed early. */
    readonly loading?: boolean;
    /** The person shown first; absent, the whole team. */
    readonly defaultMemberId?: string;
}

/** Half a year of weeks, the last one this week so far. */
const WEEKS = 26;

const NUMBER = new Intl.NumberFormat("en-US");
const DAY_TEXT = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
});
const MONTH_TEXT = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

/**
 * Settings › Usage: the team's pulse, week by week.
 *
 * Four numbers for the week, then one bar a week for whoever is shown, then
 * one row a person with a cell a week, its shade what they sent that week
 * against everyone's weeks. The bars and the cells share columns, so a week
 * reads straight down. Picking a row shows that person in the numbers and the
 * bars; "Everyone" shows the team.
 *
 * Nothing moves when someone is picked; only the numbers, the bars' heights
 * and the picked row's fill change. Who is picked is this page's own state and
 * is forgotten when it closes. It renders exactly what it is handed.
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
                        : "Each week the team talks to agents fills in here."
                }
                icon={props.loading ? "clock" : "pulse"}
                title={props.loading ? "Loading activity…" : "No activity yet"}
            />
        );
    const weeks = weekStarts(props.today);
    const rows = members.map((member) => ({ member, weeks: weekly(member.daily, weeks) }));
    const team = weeks.map((_, index) =>
        rows.reduce((sum, row) => sum + (row.weeks[index] ?? 0), 0),
    );
    const selected = rows.find((row) => row.member.id === selectedId);
    const shown = selected?.weeks ?? team;
    // This week is still going, so the average is of the weeks already over.
    const over = shown.slice(0, -1);
    const stats = [
        { label: "This week", value: NUMBER.format(shown.at(-1) ?? 0) },
        { label: "Last week", value: NUMBER.format(shown.at(-2) ?? 0) },
        {
            label: "Weekly average",
            value: NUMBER.format(Math.round(over.reduce((sum, n) => sum + n, 0) / over.length)),
        },
        selected
            ? { label: "Last active", value: lastActiveText(selected.member, props.today) }
            : {
                  label: "Active this week",
                  value: `${NUMBER.format(rows.filter((row) => (row.weeks.at(-1) ?? 0) > 0).length)} of ${NUMBER.format(rows.length)}`,
              },
    ];
    // The tallest bar is the busiest week shown; the scale beside the bars says it.
    const peak = Math.max(1, ...shown);
    const memberLevel = levelsOf(rows.flatMap((row) => row.weeks));
    const teamLevel = levelsOf(team);
    // A month is named over its first week, unless it starts in the last two
    // columns, where its name would run off the end.
    const months = weeks.map((start, index) =>
        index < weeks.length - 2 &&
        (index === 0 || start.slice(5, 7) !== weeks[index - 1]!.slice(5, 7))
            ? MONTH_TEXT.format(dayOf(start))
            : "",
    );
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
            <div className="happy-team-activity__weeks">
                <div className="happy-team-activity__line">
                    <span aria-hidden="true" className="happy-team-activity__scale">
                        <span>{NUMBER.format(peak)}</span>
                        <span>0</span>
                    </span>
                    <div
                        aria-label={
                            selected
                                ? `Messages ${selected.member.name} sent each week`
                                : "Messages the team sent each week"
                        }
                        className="happy-team-activity__bars"
                        role="img"
                    >
                        {shown.map((count, index) => (
                            <span className="happy-team-activity__bar-slot" key={weeks[index]}>
                                <span
                                    className="happy-team-activity__bar"
                                    data-current={index === weeks.length - 1 ? "" : undefined}
                                    style={{
                                        height:
                                            count > 0
                                                ? `max(2px, ${String((count * 100) / peak)}%)`
                                                : "0px",
                                    }}
                                    title={weekTitle(weeks[index]!, count)}
                                />
                            </span>
                        ))}
                    </div>
                </div>
                <div aria-hidden="true" className="happy-team-activity__line">
                    <span className="happy-team-activity__label" />
                    <span className="happy-team-activity__cells">
                        {months.map((month, index) => (
                            <span className="happy-team-activity__month" key={weeks[index]}>
                                {month}
                            </span>
                        ))}
                    </span>
                </div>
                <div
                    aria-label="Show activity for"
                    className="happy-team-activity__rows"
                    role="group"
                >
                    <WeekRow
                        avatar={<Avatar icon="users" initials="" size="xs" />}
                        counts={team}
                        level={teamLevel}
                        name="Everyone"
                        onSelect={() => setSelectedId(undefined)}
                        selected={selected === undefined}
                        weeks={weeks}
                    />
                    {rows.map((row) => (
                        <WeekRow
                            avatar={
                                <Avatar
                                    initials={row.member.name.slice(0, 1).toUpperCase()}
                                    placeholderSeed={row.member.id}
                                    size="xs"
                                    {...(row.member.imageUrl
                                        ? { imageUrl: row.member.imageUrl }
                                        : {})}
                                />
                            }
                            counts={row.weeks}
                            key={row.member.id}
                            level={memberLevel}
                            name={row.member.name}
                            onSelect={() => setSelectedId(row.member.id)}
                            selected={row.member.id === selected?.member.id}
                            weeks={weeks}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

/** One person's half year, a cell a week; the whole row picks them. */
function WeekRow(props: {
    readonly avatar: ReactNode;
    readonly name: string;
    readonly weeks: readonly string[];
    readonly counts: readonly number[];
    readonly level: (count: number) => number;
    readonly selected: boolean;
    readonly onSelect: () => void;
}) {
    return (
        <button
            aria-pressed={props.selected}
            className="happy-team-activity__line happy-team-activity__row"
            data-happy-desktop-ui="happy-agent-team-activity-row"
            onClick={props.onSelect}
            type="button"
        >
            <span className="happy-team-activity__label">
                {props.avatar}
                <span className="happy-team-activity__name">{props.name}</span>
            </span>
            <span className="happy-team-activity__cells">
                {props.counts.map((count, index) => (
                    <span
                        className="happy-team-activity__cell"
                        data-level={props.level(count)}
                        key={props.weeks[index]}
                        title={weekTitle(props.weeks[index]!, count)}
                    />
                ))}
            </span>
        </button>
    );
}

/** The Monday of each week shown, oldest first, the last one this week's. */
function weekStarts(today: string): string[] {
    const monday = dateAdd(today, -((dayOf(today).getUTCDay() + 6) % 7));
    return Array.from({ length: WEEKS }, (_, index) => dateAdd(monday, -7 * (WEEKS - 1 - index)));
}

/** Each week's sum of the days in it; a day before the first week is left out. */
function weekly(days: readonly HappyAgentTeamActivityDay[], weeks: readonly string[]): number[] {
    const counts = weeks.map(() => 0);
    const first = dayOf(weeks[0]!).getTime();
    for (const day of days) {
        const index = Math.floor((dayOf(day.date).getTime() - first) / (7 * 86_400_000));
        if (index >= 0 && index < counts.length) counts[index] = (counts[index] ?? 0) + day.count;
    }
    return counts;
}

/**
 * Five shades: none, then the quartiles of the weeks that had anything, so one
 * enormous week does not wash every other one out to the palest.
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

function weekTitle(start: string, count: number): string {
    return `Week of ${DAY_TEXT.format(dayOf(start))}: ${NUMBER.format(count)} ${count === 1 ? "message" : "messages"}`;
}

function lastActiveText(member: HappyAgentTeamActivityMember, today: string): string {
    const last = member.daily.filter((day) => day.count > 0).at(-1)?.date;
    if (last === undefined) return "Not yet";
    if (last === today) return "Today";
    if (last === dateAdd(today, -1)) return "Yesterday";
    return DAY_TEXT.format(dayOf(last));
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
