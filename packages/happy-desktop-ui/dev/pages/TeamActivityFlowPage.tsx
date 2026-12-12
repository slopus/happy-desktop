import { happyAgentMemberActivityRead } from "happy-desktop-state";
import type { ReactNode } from "react";
import {
    HappyAgentSettingsShell,
    HappyAgentTeamActivitySettings,
    type HappyAgentTeamActivityMember,
    type HappyAgentTeamActivityVendor,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-064";

/** The window Happy opens at, and its smallest. */
const WINDOWS = [
    { width: 1280, height: 792 },
    { width: 760, height: 670 },
] as const;

const noop = () => undefined;

/** Bundled so nothing loads over the network. */
const STEVE_PHOTO = new URL("../assets/user-profile-photo.webp", import.meta.url).href;

/** A Friday, so the week so far has five days in it. */
const TODAY = "2026-12-11";

/** The same numbers on every render: a small linear congruential generator. */
function random(seed: number): () => number {
    let state = seed;
    return () => {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        return state / 2_147_483_648;
    };
}

function dateAdd(date: string, days: number): string {
    const day = new Date(`${date}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
}

/** The providers the server names; the page offers only those someone's totals use. */
const vendors: readonly HappyAgentTeamActivityVendor[] = [
    { id: "claude-code", name: "Claude Code" },
    { id: "codex", name: "Codex" },
    { id: "gemini", name: "Gemini" },
];

/** What `GET /v0/usage/members` answers for its counts, as JSON. */
interface WireCounts {
    messages: number;
    tokens: number;
}

interface WireDay extends WireCounts {
    date: string;
    byVendor: Record<string, WireCounts>;
}

/** Before November the history was backfilled, and which provider it went to is unknown. */
const BACKFILLED_BEFORE = "2026-11-01";

/**
 * A person's year as the server lists it: from `start` days ago to `end` days
 * ago, active on a weekday with chance `weekday` and on a weekend with
 * `weekend`, sending up to `peak` messages on a day. `claude` of each day
 * goes to Claude Code and the rest to Codex; a message spends between 8k and
 * 60k tokens. Now and then a weekend has tokens and no messages: an agent
 * kept working on its own.
 */
function daily(options: {
    readonly seed: number;
    readonly start: number;
    readonly end?: number;
    readonly weekday: number;
    readonly weekend: number;
    readonly peak: number;
    readonly claude: number;
}): WireDay[] {
    const next = random(options.seed);
    const days: WireDay[] = [];
    for (let back = options.start; back >= (options.end ?? 0); back -= 1) {
        const date = dateAdd(TODAY, -back);
        const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
        const weekend = weekday === 0 || weekday === 6;
        const chance = weekend ? options.weekend : options.weekday;
        // Busier the closer to today: the team took to agents over the year.
        const ramp = 0.35 + 0.65 * (1 - back / 364);
        if (next() >= chance * (0.6 + 0.4 * ramp)) {
            if (weekend && next() < 0.25) {
                const tokens = Math.round(20_000 + next() * 200_000);
                const vendor = date < BACKFILLED_BEFORE ? "unknown" : "codex";
                days.push({
                    date,
                    messages: 0,
                    tokens,
                    byVendor: { [vendor]: { messages: 0, tokens } },
                });
            }
            continue;
        }
        const messages = Math.max(1, Math.round(next() * options.peak * ramp));
        const claude = Math.round(messages * options.claude);
        const split: [string, number][] =
            date < BACKFILLED_BEFORE
                ? [["unknown", messages]]
                : [
                      ["claude-code", claude],
                      ["codex", messages - claude],
                  ];
        const byVendor: Record<string, WireCounts> = {};
        for (const [id, count] of split)
            if (count > 0)
                byVendor[id] = {
                    messages: count,
                    tokens: count * Math.round(8_000 + next() * 52_000),
                };
        const tokens = Object.values(byVendor).reduce((sum, counts) => sum + counts.tokens, 0);
        days.push({ date, messages, tokens, byVendor });
    }
    return days;
}

/** One entry of the answer, its totals summed from its days as the server sums them. */
function entry(userId: string, days: readonly WireDay[]) {
    const byVendor: Record<string, WireCounts> = {};
    for (const day of days)
        for (const [id, counts] of Object.entries(day.byVendor)) {
            const total = (byVendor[id] ??= { messages: 0, tokens: 0 });
            total.messages += counts.messages;
            total.tokens += counts.tokens;
        }
    const messages = days.reduce((sum, day) => sum + day.messages, 0);
    const last = days.filter((day) => day.messages > 0).at(-1)?.date;
    return {
        userId,
        daily: days,
        totals: {
            messages,
            tokens: days.reduce((sum, day) => sum + day.tokens, 0),
            chats: Math.round(messages / 7),
            byVendor,
        },
        activeDays: days.filter((day) => day.messages > 0).length,
        lastActiveAt: last === undefined ? null : new Date(`${last}T15:00:00`).getTime(),
    };
}

/** The answer of `GET /v0/usage/members?days=62`, read the way the app reads it. */
function membersRead(answer: unknown): readonly HappyAgentTeamActivityMember[] {
    const people: Readonly<Record<string, { name: string; imageUrl?: string }>> = {
        "u-ana": { name: "Ana Lima" },
        "u-kirill": { name: "Kirill" },
        "u-mia": { name: "Mia Chen" },
        "u-priya": { name: "Priya Shah" },
        "u-steve": { name: "Steve Korshakov", imageUrl: STEVE_PHOTO },
        "u-tom": { name: "Tom Becker" },
    };
    return (happyAgentMemberActivityRead(answer) ?? []).map((activity) => ({
        ...activity,
        ...people[activity.userId]!,
    }));
}

const members = membersRead({
    members: [
        entry(
            "u-ana",
            daily({ seed: 7, start: 150, weekday: 0.7, weekend: 0.05, peak: 30, claude: 0.9 }),
        ),
        entry(
            "u-kirill",
            daily({ seed: 3, start: 364, weekday: 0.9, weekend: 0.5, peak: 60, claude: 0.6 }),
        ),
        entry(
            "u-mia",
            daily({ seed: 11, start: 38, weekday: 0.85, weekend: 0.2, peak: 24, claude: 0.5 }),
        ),
        entry(
            "u-priya",
            daily({ seed: 19, start: 300, weekday: 0.3, weekend: 0.1, peak: 16, claude: 1 }),
        ),
        entry(
            "u-steve",
            daily({ seed: 5, start: 364, weekday: 0.85, weekend: 0.35, peak: 50, claude: 0.3 }),
        ),
        entry(
            "u-tom",
            daily({ seed: 23, start: 240, end: 16, weekday: 0.6, weekend: 0, peak: 20, claude: 0 }),
        ),
    ],
});

/** Nobody has sent anything yet: a new server. */
const quiet = membersRead({
    members: ["u-ana", "u-kirill", "u-mia", "u-priya", "u-steve", "u-tom"].map((userId) =>
        entry(userId, []),
    ),
});

function Screen(props: {
    readonly number: string;
    readonly screen: string;
    readonly detail: string;
    readonly children: ReactNode;
}) {
    return WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={props.detail}
            key={window.width}
            label={`Settings — Usage, ${String(window.width)} × ${String(window.height)}`}
            number={props.number}
            screen={`${props.screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            <HappyAgentSettingsShell
                activeCategoryId="usage"
                categories={HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES}
                description="How the team works with agents"
                onCategorySelect={noop}
                onClose={noop}
                title="Usage"
            >
                {props.children}
            </HappyAgentSettingsShell>
        </FullScreenSpecimen>
    ));
}

export function TeamActivityFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Usage as a calendar of the team's days: last month and this one side by side and centred, weeks from Monday, each day a square with its date and a shade. The week that crosses into this month is drawn once, as this month's first row. Four numbers on top, then the filters: the people, and under them messages or tokens and which provider. A reader who may see only their own gets no people filter. No models, no costs."
            title="Team activity"
            width={WINDOWS[0].width + 96}
        >
            <Screen
                detail="the whole team, last month and this one, with a day's tooltip open"
                number="01"
                screen="01-team"
            >
                <HappyAgentTeamActivitySettings
                    tooltipOpenDate="2026-12-02"
                    members={members}
                    scope="team"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
            <Screen detail="one person picked" number="02" screen="02-person">
                <HappyAgentTeamActivitySettings
                    tooltipOpenDate="2026-12-02"
                    defaultMemberId="u-steve"
                    members={members}
                    scope="team"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
            <Screen detail="counting tokens instead of messages" number="03" screen="03-tokens">
                <HappyAgentTeamActivitySettings
                    tooltipOpenDate="2026-12-02"
                    defaultMetric="tokens"
                    members={members}
                    scope="team"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
            <Screen detail="only what went to Codex" number="04" screen="04-codex">
                <HappyAgentTeamActivitySettings
                    defaultVendorId="codex"
                    members={members}
                    scope="team"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
            <Screen detail="nobody has sent anything yet" number="05" screen="05-empty">
                <HappyAgentTeamActivitySettings
                    members={quiet}
                    scope="team"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
            <Screen
                detail="a reader who may see only their own activity: no people filter"
                number="06"
                screen="06-self"
            >
                <HappyAgentTeamActivitySettings
                    members={members.filter((member) => member.userId === "u-mia")}
                    scope="self"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
            <Screen detail="before the first reading arrives" number="07" screen="07-loading">
                <HappyAgentTeamActivitySettings
                    loading
                    members={[]}
                    scope="team"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
            <Screen
                detail="the server could not be read, and nothing was read before"
                number="08"
                screen="08-error"
            >
                <HappyAgentTeamActivitySettings
                    error="The Happy Cloud server could not be reached."
                    members={[]}
                    scope="team"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
        </ComponentPage>
    );
}
