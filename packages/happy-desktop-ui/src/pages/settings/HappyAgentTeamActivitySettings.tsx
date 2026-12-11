import { useState, type ReactNode } from "react";
import { Avatar } from "../../Avatar";
import { EmptyState } from "../../EmptyState";
import { UsageActivityGrid, type UsageActivityDay } from "../../UsageActivityGrid";

/** One local day a person was active and how many messages they sent agents that day. */
export interface HappyAgentTeamActivityDay {
    /** The local day, `YYYY-MM-DD`. */
    readonly date: string;
    readonly count: number;
}

/** One person on the server and what they did over the year the page shows. */
export interface HappyAgentTeamActivityMember {
    readonly id: string;
    readonly name: string;
    readonly imageUrl?: string;
    /** Only the days they sent anything, oldest first; a day not listed had nothing. */
    readonly daily: readonly HappyAgentTeamActivityDay[];
    /** Over the same year as `daily`. */
    readonly totals: {
        readonly messages: number;
        readonly chats: number;
    };
}

export interface HappyAgentTeamActivitySettingsProps {
    /** Everyone on the server, in the order their filters read. */
    readonly members: readonly HappyAgentTeamActivityMember[];
    /** The local day the year ends on, `YYYY-MM-DD`. */
    readonly today: string;
    /** True before the first reading arrives, so "no activity" is not claimed early. */
    readonly loading?: boolean;
    /** The person shown first; absent, the whole team. */
    readonly defaultMemberId?: string;
}

const UNIT = { one: "message", other: "messages" } as const;
/** The year grid's days back from today. */
const YEAR_DAYS = 364;

const NUMBER = new Intl.NumberFormat("en-US");
const DAY_IN_YEAR = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
});
const DAY_WITH_YEAR = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
});

/**
 * Settings › Usage: how the team works with agents, as one GitHub-style year
 * of days. The people above it filter it: the whole team, or one person, with
 * four plain numbers for whoever is shown.
 *
 * The filter row, the numbers and the year keep their places whoever is
 * picked; only what they say changes. Choosing a person is this page's own
 * state and is forgotten when it closes.
 *
 * It renders exactly what it is handed and reads nothing itself.
 */
export function HappyAgentTeamActivitySettings(props: HappyAgentTeamActivitySettingsProps) {
    const [selectedId, setSelectedId] = useState(props.defaultMemberId);
    const members = props.members;
    const selected = members.find((member) => member.id === selectedId);
    const anyActivity = members.some((member) => member.daily.some((day) => day.count > 0));
    if (!anyActivity)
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
    const from = dateAdd(today, -YEAR_DAYS);
    const shown = selected ? [selected] : members;
    const year = yearDays(shown, from, today);
    const messages = shown.reduce((sum, member) => sum + member.totals.messages, 0);
    const chats = shown.reduce((sum, member) => sum + member.totals.chats, 0);
    const monday = dateAdd(today, -weekdayOf(today));
    const week = year.filter((day) => day.date >= monday);
    const stats = [
        { label: "Active days", value: NUMBER.format(year.filter((day) => day.count > 0).length) },
        { label: "Current streak", value: daysText(streakOf(year)) },
        { label: "This week", value: NUMBER.format(week.reduce((sum, day) => sum + day.count, 0)) },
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
            <div className="happy-team-activity__year">
                <p className="happy-team-activity__caption">
                    {`${NUMBER.format(messages)} ${messages === 1 ? UNIT.one : UNIT.other} in ${NUMBER.format(chats)} ${chats === 1 ? "chat" : "chats"} in the last year`}
                </p>
                <UsageActivityGrid
                    aria-label={
                        selected
                            ? `Messages ${selected.name} sent each day`
                            : "Messages the team sent each day"
                    }
                    days={year}
                    legend
                    unit={UNIT}
                />
            </div>
        </div>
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

/** Every day from `from` to `today`, each the sum of the people shown; a day nobody listed had nothing. */
function yearDays(
    members: readonly HappyAgentTeamActivityMember[],
    from: string,
    today: string,
): UsageActivityDay[] {
    const counts = new Map<string, number>();
    for (const member of members)
        for (const day of member.daily)
            counts.set(day.date, (counts.get(day.date) ?? 0) + day.count);
    const days: UsageActivityDay[] = [];
    for (let date = from; date <= today; date = dateAdd(date, 1))
        days.push({ date, count: counts.get(date) ?? 0 });
    return days;
}

/** Days in a row with anything, back from today; a quiet today does not break it yet. */
function streakOf(days: readonly UsageActivityDay[]): number {
    let index = days.length - 1;
    if (days[index]?.count === 0) index -= 1;
    let streak = 0;
    while (index >= 0 && days[index]!.count > 0) {
        streak += 1;
        index -= 1;
    }
    return streak;
}

function daysText(days: number): string {
    return `${NUMBER.format(days)} ${days === 1 ? "day" : "days"}`;
}

function lastActiveText(member: HappyAgentTeamActivityMember, today: string): string {
    const last = member.daily.filter((day) => day.count > 0).at(-1)?.date;
    if (last === undefined) return "Not yet";
    if (last === today) return "Today";
    if (last === dateAdd(today, -1)) return "Yesterday";
    const day = new Date(`${last}T00:00:00Z`);
    return last.slice(0, 4) === today.slice(0, 4)
        ? DAY_IN_YEAR.format(day)
        : DAY_WITH_YEAR.format(day);
}

function dateAdd(date: string, days: number): string {
    const day = new Date(`${date}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
}

/** Monday is 0, as the grid's rows are. */
function weekdayOf(date: string): number {
    return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}
