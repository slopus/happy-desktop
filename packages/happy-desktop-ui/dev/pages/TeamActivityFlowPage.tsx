import type { ReactNode } from "react";
import {
    HappyAgentSettingsShell,
    HappyAgentTeamActivitySettings,
    type HappyAgentTeamActivityDay,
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

/** The providers the server names; the page offers only those the days use. */
const vendors: readonly HappyAgentTeamActivityVendor[] = [
    { id: "claude-code", name: "Claude Code" },
    { id: "codex", name: "Codex" },
    { id: "gemini", name: "Gemini" },
];

/**
 * A person's year: from `start` days ago to `end` days ago, active on a
 * weekday with chance `weekday` and on a weekend with `weekend`, sending up to
 * `peak` messages on a day. `claude` of each day goes to Claude Code and the
 * rest to Codex; a message spends between 8k and 60k tokens.
 */
function daily(options: {
    readonly seed: number;
    readonly start: number;
    readonly end?: number;
    readonly weekday: number;
    readonly weekend: number;
    readonly peak: number;
    readonly claude: number;
}): HappyAgentTeamActivityDay[] {
    const next = random(options.seed);
    const days: HappyAgentTeamActivityDay[] = [];
    for (let back = options.start; back >= (options.end ?? 0); back -= 1) {
        const date = dateAdd(TODAY, -back);
        const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
        const chance = weekday === 0 || weekday === 6 ? options.weekend : options.weekday;
        // Busier the closer to today: the team took to agents over the year.
        const ramp = 0.35 + 0.65 * (1 - back / 364);
        if (next() >= chance * (0.6 + 0.4 * ramp)) continue;
        const messages = Math.max(1, Math.round(next() * options.peak * ramp));
        const claude = Math.round(messages * options.claude);
        const split = [
            ["claude-code", claude],
            ["codex", messages - claude],
        ] as const;
        const byVendor = new Map(
            split
                .filter(([, count]) => count > 0)
                .map(([id, count]) => [
                    id,
                    { messages: count, tokens: count * Math.round(8_000 + next() * 52_000) },
                ]),
        );
        const tokens = [...byVendor.values()].reduce((sum, counts) => sum + counts.tokens, 0);
        days.push({ date, messages, tokens, byVendor });
    }
    return days;
}

function member(
    id: string,
    name: string,
    days: readonly HappyAgentTeamActivityDay[],
    imageUrl?: string,
): HappyAgentTeamActivityMember {
    return { id, name, ...(imageUrl ? { imageUrl } : {}), daily: days };
}

const members: readonly HappyAgentTeamActivityMember[] = [
    member(
        "a-ana",
        "Ana Lima",
        daily({ seed: 7, start: 150, weekday: 0.7, weekend: 0.05, peak: 30, claude: 0.9 }),
    ),
    member(
        "a-kirill",
        "Kirill",
        daily({ seed: 3, start: 364, weekday: 0.9, weekend: 0.5, peak: 60, claude: 0.6 }),
    ),
    member(
        "a-mia",
        "Mia Chen",
        daily({ seed: 11, start: 38, weekday: 0.85, weekend: 0.2, peak: 24, claude: 0.5 }),
    ),
    member(
        "a-priya",
        "Priya Shah",
        daily({ seed: 19, start: 300, weekday: 0.3, weekend: 0.1, peak: 16, claude: 1 }),
    ),
    member(
        "a-steve",
        "Steve Korshakov",
        daily({ seed: 5, start: 364, weekday: 0.85, weekend: 0.35, peak: 50, claude: 0.3 }),
        STEVE_PHOTO,
    ),
    member(
        "a-tom",
        "Tom Becker",
        daily({ seed: 23, start: 240, end: 16, weekday: 0.6, weekend: 0, peak: 20, claude: 0 }),
    ),
];

/** Nobody has sent anything yet: a new server. */
const quiet: readonly HappyAgentTeamActivityMember[] = members.map((entry) => ({
    ...entry,
    daily: [],
}));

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
            <Screen detail="the whole team, last month and this one" number="01" screen="01-team">
                <HappyAgentTeamActivitySettings
                    members={members}
                    scope="team"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
            <Screen detail="one person picked" number="02" screen="02-person">
                <HappyAgentTeamActivitySettings
                    defaultMemberId="a-steve"
                    members={members}
                    scope="team"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
            <Screen detail="counting tokens instead of messages" number="03" screen="03-tokens">
                <HappyAgentTeamActivitySettings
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
                    members={members.filter((entry) => entry.id === "a-mia")}
                    scope="self"
                    today={TODAY}
                    vendors={vendors}
                />
            </Screen>
        </ComponentPage>
    );
}
