import type { IconTileProps } from "../../src/IconTile";
import type {
    HappyAgentCloudAccount,
    HappyAgentCloudAccountSeries,
    HappyAgentCloudHistory,
    HappyAgentCloudPool,
    HappyAgentCloudReset,
    HappyAgentCloudStatus,
    HappyAgentCloudWindowId,
} from "../../src/pages/settings/HappyAgentCloudAccounts";

/**
 * Pooled Happy Cloud accounts over three weeks, for the Blueprint, worked out
 * the way the cluster's worker does it every ten minutes. Each account spends
 * its windows with a working-week rhythm and starts over when a window resets.
 * At every step the forecast is simulated forward from the last day's rate,
 * shaped by that rhythm, and the burn is the forecast's mean over the next
 * seven days, so the charts show the worker's numbers rather than a drawing
 * of them.
 */

/** Wednesday 25 November 2026, 2:40 PM in Los Angeles. */
export const NOW = Date.UTC(2026, 10, 25, 22, 40);
/** Monday 30 November 2026, 12:20 AM in Los Angeles: the frame has just moved on a week. */
export const NOW_MONDAY = Date.UTC(2026, 10, 30, 8, 20);
export const ZONE = { locale: "en-US", timeZone: "America/Los_Angeles" } as const;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** The worker's cadence. */
export const STEP_MS = 10 * MINUTE;
/** Los Angeles is eight hours behind UTC all through this stretch. */
const OFFSET = -8 * HOUR;
/** How far the burn looks ahead, and how far the forecast runs. */
const BURN_SPAN = 7 * DAY;
const FORECAST_SPAN = 15 * DAY;
/** The rate is the last day's, recent hours weighing more. */
const RATE_SPAN = DAY;
const RATE_HALF_LIFE = 4 * HOUR;
/** A pool this full has no account left to serve. */
const OUT = 99.5;

interface WindowSpec {
    readonly id: HappyAgentCloudWindowId;
    readonly durationMs: number;
    /** Used share when the simulation starts. */
    readonly used: number;
    /** One moment it resets; it resets every `durationMs` either side of it. */
    readonly resetAt: number;
    /** Share of the window spent per hour at full demand. */
    readonly rate: number;
}

export interface AccountSpec {
    readonly id: string;
    readonly label: string;
    /** Only for an account whose vendor differs from its provider's. */
    readonly tile?: IconTileProps;
    readonly plan?: string;
    /** The plan its use says it is on, where the vendor named none. */
    readonly planPredicted?: string;
    readonly disabled?: boolean;
    readonly invalid?: boolean;
    /** Absent for an API key: it reports no windows. */
    readonly windows?: readonly WindowSpec[];
    /** What one percent of its week buys against its vendor's base plan, and that plan's name. */
    readonly juice?: { readonly times: number; readonly base: string; readonly measured?: boolean };
    /** What one percent of its week costs of its subscription, in US dollars. */
    readonly costPerPercent?: number;
}

export interface ScenarioSpec {
    readonly accounts: readonly AccountSpec[];
    /** How hard the team works at a moment, on top of the rhythm. */
    readonly level: (at: number) => number;
    /** Stretches, as spans before now, when the worker did not run. */
    readonly gaps?: readonly { readonly from: number; readonly to: number }[];
    /** How long before now the worker last came round; just now when absent. */
    readonly computedAgo?: number;
    /** Of the pooled accounts, how many have a known pace; all when absent. */
    readonly known?: number;
}

export interface Scenario {
    readonly now: number;
    readonly pool: HappyAgentCloudPool | null;
    readonly accounts: readonly HappyAgentCloudAccount[];
    readonly history: HappyAgentCloudHistory;
}

/** Monday 00:00 of the week holding `at`, in Los Angeles. */
function weekStart(at: number): number {
    const local = at + OFFSET;
    const midnight = local - (((local % DAY) + DAY) % DAY);
    // 1 January 1970 was a Thursday: three days after a Monday.
    const weekday = (Math.floor(midnight / DAY) + 3) % 7;
    return midnight - weekday * DAY - OFFSET;
}

/** The chart's frame around `now`: the last three days of last week, this week and next. */
function frameOf(now: number): { readonly from: number; readonly to: number } {
    const monday = weekStart(now);
    return { from: monday - 3 * DAY, to: monday + 14 * DAY };
}

/**
 * The team's working rhythm on the Los Angeles clock: one smooth swell a day
 * peaking mid-afternoon, a little left overnight, weekends at a third.
 */
function rhythm(at: number): number {
    const local = at + OFFSET;
    const hour = (((local % DAY) + DAY) % DAY) / HOUR;
    const weekday = (Math.floor(local / DAY) + 3) % 7;
    const day = weekday >= 5 ? 0.3 : 1;
    return day * (0.06 + 0.94 * Math.exp(-(((hour - 14) / 4) ** 2)));
}

/** A small, slow wander in 0.85–1.15, the same on every load: busier hours and quieter ones. */
function jitter(index: number, salt: number): number {
    const hour = (index * STEP_MS) / HOUR;
    return 1 + 0.1 * Math.sin(hour * 0.9 + salt * 1.7) + 0.05 * Math.sin(hour * 2.3 + salt * 4.1);
}

interface WindowRun {
    readonly spec: WindowSpec;
    used: number;
    nextReset: number;
    /** What it spent at each step, for the rate; null where the account was spent and could not. */
    readonly spent: (number | null)[];
}

interface AccountRun {
    readonly spec: AccountSpec;
    readonly windows: WindowRun[];
    readonly counted: boolean;
    readonly observed: { at: number; utilization: number; burn: number }[];
    readonly resets: HappyAgentCloudReset[];
}

function utilizationOf(used: readonly number[]): number {
    return used.length === 0 ? 0 : Math.max(...used);
}

/**
 * Simulates an account forward from its windows as they stand, at the rate
 * the last day ran at, shaped by the rhythm: what the worker's forecast does.
 */
function forecastOf(
    account: AccountRun,
    index: number,
    at: number,
    steps: number,
    resets?: HappyAgentCloudReset[],
): number[] {
    const used = account.windows.map((window) => window.used);
    const next = account.windows.map((window) => window.nextReset);
    // The rate is the last day of time the account could be used, recent hours
    // weighing more: a stretch it sat spent says nothing about how fast it is
    // wanted, so the look back reaches past it, up to a week.
    const rates = account.windows.map((window) => {
        let spent = 0;
        let paced = 0;
        let counted = 0;
        for (let back = 0; back < (7 * DAY) / STEP_MS && counted < RATE_SPAN / STEP_MS; back++) {
            const taken = window.spent[index - back];
            if (taken === undefined) break;
            if (taken === null) continue;
            const weight = 0.5 ** ((counted * STEP_MS) / RATE_HALF_LIFE);
            spent += weight * taken;
            paced += weight * rhythm(at - back * STEP_MS);
            counted++;
        }
        return paced === 0 ? 0 : spent / paced;
    });
    const result: number[] = [];
    for (let step = 1; step <= steps; step++) {
        const moment = at + step * STEP_MS;
        for (let w = 0; w < used.length; w++)
            while (moment >= next[w]!) {
                const prior = utilizationOf(used);
                used[w] = 0;
                resets?.push({
                    at: next[w]!,
                    windowId: account.windows[w]!.spec.id,
                    predicted: true,
                    gained: round(prior - utilizationOf(used)),
                });
                next[w]! += account.windows[w]!.spec.durationMs;
            }
        // A spent window stops the account until it starts over.
        if (utilizationOf(used) < 100)
            for (let w = 0; w < used.length; w++)
                used[w] = Math.min(100, used[w]! + rates[w]! * rhythm(moment));
        result.push(utilizationOf(used));
    }
    return result;
}

function mean(values: readonly number[]): number {
    return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function statusOf(burn: number): HappyAgentCloudStatus {
    if (burn >= 90) return "bad";
    return burn >= 75 ? "warn" : "normal";
}

export function scenarioSimulate(spec: ScenarioSpec, now: number = NOW): Scenario {
    const frame = frameOf(now);
    const start = frame.from - 2 * DAY;
    const steps = Math.round((now - start) / STEP_MS);
    const accounts: AccountRun[] = spec.accounts.map((account) => ({
        spec: account,
        counted: (account.windows?.length ?? 0) > 0 && !account.disabled && !account.invalid,
        windows: (account.windows ?? []).map((window) => {
            let nextReset = window.resetAt;
            while (nextReset - window.durationMs > start) nextReset -= window.durationMs;
            while (nextReset <= start) nextReset += window.durationMs;
            return { spec: window, used: window.used, nextReset, spent: [] };
        }),
        observed: [],
        resets: [],
    }));
    const counted = accounts.filter((account) => account.counted);
    const pool: { at: number; utilization: number; burn: number }[] = [];
    const unread = (at: number) =>
        (spec.gaps ?? []).some((gap) => at > now - gap.from && at < now - gap.to);
    for (let index = 0; index <= steps; index++) {
        const at = start + index * STEP_MS;
        for (const [salt, account] of accounts.entries()) {
            if (account.windows.length === 0) continue;
            const prior = utilizationOf(account.windows.map((window) => window.used));
            let started: WindowRun | undefined;
            for (const window of account.windows)
                while (at >= window.nextReset) {
                    window.used = 0;
                    window.nextReset += window.spec.durationMs;
                    started = window;
                }
            const after = utilizationOf(account.windows.map((window) => window.used));
            if (started && at >= frame.from)
                account.resets.push({
                    at,
                    windowId: started.spec.id,
                    predicted: false,
                    gained: round(prior - after),
                });
            const demand = account.counted ? spec.level(at) * rhythm(at) * jitter(index, salt) : 0;
            const open = after < 100 && index > 0;
            for (const window of account.windows) {
                const spent = open
                    ? Math.min(100 - window.used, (window.spec.rate * demand * STEP_MS) / HOUR)
                    : 0;
                window.used += spent;
                window.spent.push(open ? spent : null);
            }
        }
        if (at < frame.from || unread(at)) continue;
        const forecasts = counted.map((account) =>
            forecastOf(account, index, at, BURN_SPAN / STEP_MS),
        );
        for (const [position, account] of counted.entries())
            account.observed.push({
                at,
                utilization: round(utilizationOf(account.windows.map((window) => window.used))),
                burn: round(mean(forecasts[position]!)),
            });
        pool.push({
            at,
            utilization: round(
                mean(
                    counted.map((account) =>
                        utilizationOf(account.windows.map((window) => window.used)),
                    ),
                ),
            ),
            burn: round(mean(forecasts.map((forecast) => mean(forecast)))),
        });
    }
    const ahead = new Map(
        counted.map((account) => {
            const resets: HappyAgentCloudReset[] = [];
            const values = forecastOf(account, steps, now, FORECAST_SPAN / STEP_MS, resets);
            for (const reset of resets) if (reset.at < frame.to) account.resets.push(reset);
            return [account.spec.id, values] as const;
        }),
    );
    const forecastPoints = (values: readonly number[], from: number) => [
        { at: now, utilization: from },
        ...values.map((value, step) => ({
            at: now + (step + 1) * STEP_MS,
            utilization: round(value),
        })),
    ];
    const poolAhead = Array.from({ length: FORECAST_SPAN / STEP_MS }, (_, step) =>
        mean(counted.map((account) => ahead.get(account.spec.id)![step]!)),
    );
    const last = pool.at(-1);
    // An outage is the whole pool spent: every account waiting for a reset.
    const week = poolAhead.slice(0, BURN_SPAN / STEP_MS);
    const blockedNow = (last?.utilization ?? 0) >= OUT;
    const saturated = blockedNow ? -1 : week.findIndex((value) => value >= OUT);
    const saturatesAt = blockedNow
        ? now
        : saturated === -1
          ? null
          : now + (saturated + 1) * STEP_MS;
    const blockedHours = round((week.filter((value) => value >= OUT).length * STEP_MS) / HOUR);
    const availability: HappyAgentCloudStatus =
        saturatesAt === null ? "normal" : saturatesAt - now <= DAY ? "bad" : "warn";
    const peakOf = (values: readonly number[]) => {
        const week = values.slice(0, BURN_SPAN / STEP_MS);
        const peak = Math.max(...week);
        return { peak: round(peak), peakAt: now + (week.indexOf(peak) + 1) * STEP_MS };
    };
    return {
        now,
        pool:
            last && counted.length > 0
                ? {
                      computedAt: now - (spec.computedAgo ?? 0),
                      accounts: counted.length,
                      coverage: (spec.known ?? counted.length) / counted.length,
                      partial: spec.known !== undefined && spec.known < counted.length,
                      utilization: last.utilization,
                      burn: last.burn,
                      ...peakOf(poolAhead),
                      status: statusOf(last.burn),
                      availability,
                      saturatesAt,
                      blockedHours,
                  }
                : null,
        accounts: accounts.map((account) => accountOf(account, ahead.get(account.spec.id), peakOf)),
        history: {
            pool: {
                observed: pool,
                forecast: last ? forecastPoints(poolAhead, last.utilization) : [],
            },
            accounts: new Map(
                counted.map((account): [string, HappyAgentCloudAccountSeries] => {
                    const seen = account.observed.at(-1);
                    return [
                        account.spec.id,
                        {
                            observed: account.observed,
                            forecast: seen
                                ? forecastPoints(ahead.get(account.spec.id)!, seen.utilization)
                                : [],
                            resets: account.resets,
                        },
                    ];
                }),
            ),
        },
    };
}

function accountOf(
    account: AccountRun,
    ahead: readonly number[] | undefined,
    peakOf: (values: readonly number[]) => { peak: number; peakAt: number },
): HappyAgentCloudAccount {
    const spec = account.spec;
    const windows = account.windows.map((window) => ({
        id: window.spec.id,
        durationMs: window.spec.durationMs,
        utilization: round(window.used),
        resetsAt: window.nextReset,
    }));
    const metered = windows.length > 0;
    const utilization = metered
        ? round(utilizationOf(windows.map((window) => window.utilization)))
        : null;
    const binding = metered
        ? windows.reduce((highest, window) =>
              window.utilization > highest.utilization ? window : highest,
          )
        : undefined;
    const spent = utilization !== null && utilization >= 100;
    const burn = account.observed.at(-1)?.burn ?? null;
    return {
        id: spec.id,
        label: spec.label,
        ...(spec.tile ? { tile: spec.tile } : {}),
        ...(spec.plan ? { plan: spec.plan } : {}),
        ...(spec.planPredicted ? { planPredicted: spec.planPredicted } : {}),
        state: spec.invalid ? "invalid" : spec.disabled ? "disabled" : spent ? "cooling" : "ready",
        enabled: !spec.disabled,
        ...(spent && binding ? { coolingUntil: binding.resetsAt } : {}),
        metered,
        utilization,
        burn,
        peak: ahead && account.counted ? peakOf(ahead).peak : null,
        juice: spec.juice?.times ?? null,
        juiceBase: spec.juice?.base ?? null,
        juiceEstimated: spec.juice?.measured !== true,
        costPerPercent: spec.costPerPercent ?? null,
        windows,
        status: !metered || burn === null ? "unknown" : statusOf(burn),
    };
}

function round(value: number): number {
    return Math.round(value * 10) / 10;
}

export const CODEX: IconTileProps = { mark: "openai", tone: "green" };
export const CLAUDE: IconTileProps = { mark: "claude", tone: "orange" };

/** Monday 23 November 2026, midnight in Los Angeles, plus days and hours. */
const MON_23 = Date.UTC(2026, 10, 23, 8);
const at = (days: number, hours = 0) => MON_23 + days * DAY + hours * HOUR;

/** A five-hour window that starts over every five hours, and a weekly one. */
function windows(
    fiveHour: { readonly rate: number },
    weekly: { readonly used: number; readonly resetAt: number; readonly rate: number },
): readonly WindowSpec[] {
    return [
        { id: "fiveHour", durationMs: 5 * HOUR, used: 0, resetAt: at(0, 7), rate: fiveHour.rate },
        { id: "weekly", durationMs: 7 * DAY, ...weekly },
    ];
}

/**
 * Codex for the team: nine accounts, spent hard into Tuesday and easier
 * since, so the burn drifts down under what is used now. ci@ spends its five
 * hours flat out and starts over several times a day; two are API keys.
 */
export const codexScenario: ScenarioSpec = {
    level: (moment) => (moment < at(1, 18) ? 1.25 : 0.7),
    gaps: [{ from: 4 * DAY + 2 * HOUR, to: 4 * DAY + 30 * MINUTE }],
    accounts: [
        {
            id: "codex-maya",
            juice: { times: 7.6, base: "Plus", measured: true },
            costPerPercent: 0.46,
            label: "maya@northwind.dev",
            plan: "Pro",
            windows: windows({ rate: 1 }, { used: 40, resetAt: at(0, 9), rate: 1.6 }),
        },
        {
            id: "codex-jon",
            juice: { times: 8, base: "Plus" },
            costPerPercent: 0.46,
            label: "jon@northwind.dev",
            plan: "Pro",
            windows: windows({ rate: 1 }, { used: 55, resetAt: at(1, 15), rate: 1.4 }),
        },
        {
            id: "codex-research",
            juice: { times: 1, base: "Plus" },
            costPerPercent: 0.046,
            label: "research@northwind.dev",
            plan: "Plus",
            windows: windows({ rate: 1 }, { used: 30, resetAt: at(3, 11), rate: 1.6 }),
        },
        {
            id: "codex-ci",
            juice: { times: 1.2, base: "Plus", measured: true },
            costPerPercent: 0.046,
            label: "ci@northwind.dev",
            plan: "Plus",
            windows: windows({ rate: 4 }, { used: 20, resetAt: at(4, 8), rate: 1.05 }),
        },
        {
            id: "codex-design",
            // Measured against a typical account: no plan was seeded for it.
            juice: { times: 1.4, base: "typical", measured: true },
            label: "design@northwind.dev",
            plan: "Pro",
            windows: windows({ rate: 1 }, { used: 50, resetAt: at(5, 10), rate: 1.2 }),
        },
        { id: "codex-key", label: "OpenAI API key", plan: "API key" },
        {
            id: "codex-sam",
            juice: { times: 8, base: "Plus" },
            costPerPercent: 0.46,
            label: "sam@northwind.dev",
            plan: "Pro",
            windows: windows({ rate: 1 }, { used: 62, resetAt: at(2, 18), rate: 1.95 }),
        },
        {
            id: "codex-anna",
            juice: { times: 8.4, base: "Plus", measured: true },
            costPerPercent: 0.46,
            label: "anna@northwind.dev",
            plan: "Pro",
            windows: windows({ rate: 1 }, { used: 35, resetAt: at(6, 12), rate: 1.4 }),
        },
        { id: "codex-backup", label: "Backup API key", plan: "API key", disabled: true },
    ],
};

/**
 * Claude Code for the team: six Max accounts worked steadily harder, with
 * their weeks starting over late in the week. The burn climbs past 75%:
 * heading into yellow.
 */
export const claudeScenario: ScenarioSpec = {
    level: (moment) => 1 + Math.max(0, (moment - at(-3)) / DAY) * 0.11,
    accounts: [
        {
            // A setup token: the vendor names neither the account nor its plan.
            id: "claude-ops",
            juice: { times: 18, base: "Pro", measured: true },
            costPerPercent: 0.46,
            label: "Ops setup token",
            plan: "Setup token",
            planPredicted: "Max 20x",
            windows: windows({ rate: 1 }, { used: 60, resetAt: at(7, 9), rate: 2.45 }),
        },
        {
            id: "claude-maya",
            juice: { times: 20, base: "Pro" },
            costPerPercent: 0.46,
            label: "maya@northwind.dev",
            plan: "Max",
            windows: windows({ rate: 1 }, { used: 58, resetAt: at(7, 15), rate: 2.45 }),
        },
        {
            id: "claude-jon",
            juice: { times: 5, base: "Pro" },
            costPerPercent: 0.23,
            label: "jon@northwind.dev",
            plan: "Max",
            windows: windows({ rate: 1 }, { used: 52, resetAt: at(8, 9), rate: 2.1 }),
        },
        {
            id: "claude-research",
            juice: { times: 21, base: "Pro", measured: true },
            costPerPercent: 0.46,
            label: "research@northwind.dev",
            plan: "Max",
            windows: windows({ rate: 1 }, { used: 66, resetAt: at(8, 15), rate: 2.45 }),
        },
        {
            id: "claude-sam",
            juice: { times: 5, base: "Pro" },
            costPerPercent: 0.23,
            label: "sam@northwind.dev",
            plan: "Max",
            windows: windows({ rate: 1 }, { used: 48, resetAt: at(7, 20), rate: 2.1 }),
        },
        {
            id: "claude-anna",
            label: "anna@northwind.dev",
            plan: "Max",
            windows: windows({ rate: 1 }, { used: 55, resetAt: at(8, 20), rate: 2.45 }),
        },
    ],
};

/**
 * Research, a provider someone named: three Codex accounts a new eval
 * workload has run flat out since Tuesday. Each spends a week's allowance in
 * about a day, so they sit spent until their weeks start over: running out.
 */
export const researchScenario: ScenarioSpec = {
    level: (moment) => (moment < at(1, 9) ? 0.5 : 1),
    accounts: [
        {
            id: "research-a",
            juice: { times: 8, base: "Plus" },
            costPerPercent: 0.46,
            label: "eval-a@northwind.dev",
            plan: "Pro",
            windows: windows({ rate: 8 }, { used: 20, resetAt: at(3, 8), rate: 19.25 }),
        },
        {
            id: "research-b",
            juice: { times: 8, base: "Plus" },
            costPerPercent: 0.46,
            label: "eval-b@northwind.dev",
            plan: "Pro",
            windows: windows({ rate: 8 }, { used: 26, resetAt: at(4, 8), rate: 18.4 }),
        },
        {
            id: "research-c",
            juice: { times: 8, base: "Plus" },
            costPerPercent: 0.46,
            label: "eval-c@northwind.dev",
            plan: "Pro",
            windows: windows({ rate: 8 }, { used: 34, resetAt: at(7, 8), rate: 20.1 }),
        },
    ],
};

/** A provider someone named, holding a Claude subscription and a Grok key. */
export const evalsScenario: ScenarioSpec = {
    level: () => 1,
    accounts: [
        {
            id: "evals-claude",
            label: "evals@northwind.dev",
            tile: CLAUDE,
            plan: "Max",
            windows: windows({ rate: 1 }, { used: 40, resetAt: at(3, 9), rate: 1.6 }),
        },
        {
            id: "evals-grok",
            label: "Grok API key",
            tile: { mark: "grok", tone: "gray" },
            plan: "API key",
        },
    ],
};

/** One OpenAI key: nothing to pool, so no dial. */
export const openaiScenario: ScenarioSpec = {
    level: () => 1,
    accounts: [{ id: "openai-key", label: "OpenAI API key", plan: "API key" }],
};
