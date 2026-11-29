import type {
    HappyAgentCloudAccount,
    HappyAgentCloudAccountSample,
    HappyAgentCloudAccountWindow,
    HappyAgentCloudHistory,
    HappyAgentCloudPool,
    HappyAgentCloudPoolPoint,
} from "../../src/pages/settings/HappyAgentCloudAccounts";
import type { IconTileProps } from "../../src/IconTile";

/**
 * Pooled Happy Cloud accounts over a simulated day, for the Blueprint. Each
 * account drains its windows with a working-day demand curve and starts over
 * when a window resets; the pool's capacity, burn, projection and status are
 * then computed point by point with the cluster's formula, so the history
 * chart shows the formula itself rather than a drawing of it.
 */

/** Sunday 29 November 2026, 9:40 AM in Los Angeles. */
export const NOW = Date.UTC(2026, 10, 29, 17, 40);
export const ZONE = { locale: "en-US", timeZone: "America/Los_Angeles" } as const;
export const HORIZON_MS = 5 * 3_600_000;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const STEP = 5 * MINUTE;
/** The EWMA's time constant. */
const TAU = 45 * MINUTE;
/** History shown, and the warm-up before it so the burn has settled. */
const SHOWN = DAY;
const WARMUP = 3 * HOUR;
/** A reset that gives back less than this share of the pool is not worth waiting for. */
const MEANINGFUL = 10;

interface WindowSpec {
    readonly id: HappyAgentCloudAccountWindow["id"];
    readonly durationMs: number;
    /** Share left when the simulation starts. */
    readonly start: number;
    /** The first reset at or after the simulation starts. */
    readonly resetAt: number;
    /** Share spent per hour at full demand. */
    readonly rate: number;
}

export interface AccountSpec {
    readonly id: string;
    readonly label: string;
    /** Only for an account whose vendor differs from its provider's. */
    readonly tile?: IconTileProps;
    readonly plan?: string;
    readonly disabled?: boolean;
    readonly invalid?: boolean;
    /** Absent for an API key: it reports no windows. */
    readonly windows?: readonly WindowSpec[];
    /** A stretch, ending this long before now, when nothing read it. */
    readonly unread?: { readonly from: number; readonly to: number };
}

/** Demand by hour on the Los Angeles clock: a working day, a quieter evening, a little overnight. */
function demand(at: number): number {
    const hour = ((((at - 8 * HOUR) / HOUR) % 24) + 24) % 24;
    if (hour >= 9 && hour < 19) return 1;
    if (hour >= 19) return 0.45;
    if (hour < 7) return 0.12;
    return 0.6;
}

interface WindowState {
    readonly spec: WindowSpec;
    remaining: number;
    resetsAt: number;
}

interface Simulated {
    readonly spec: AccountSpec;
    readonly windows: WindowState[];
    readonly samples: HappyAgentCloudAccountSample[];
    /** The effective share at every step, for the pool. */
    readonly effective: number[];
    /** Window states at every step, for regen. */
    readonly snapshots: { remaining: number; resetsAt: number }[][];
    readonly resets: { at: number; gained: number }[];
}

export interface Scenario {
    readonly pool: HappyAgentCloudPool | null;
    readonly accounts: readonly HappyAgentCloudAccount[];
    readonly history: HappyAgentCloudHistory;
}

export function scenarioSimulate(specs: readonly AccountSpec[]): Scenario {
    const start = NOW - SHOWN - WARMUP;
    const steps = Math.round((NOW - start) / STEP);
    const accounts: Simulated[] = specs.map((spec) => ({
        spec,
        windows: (spec.windows ?? []).map((window) => ({
            spec: window,
            remaining: window.start,
            resetsAt: window.resetAt,
        })),
        samples: [],
        effective: [],
        snapshots: [],
        resets: [],
    }));
    for (let index = 0; index <= steps; index++) {
        const at = start + index * STEP;
        for (const account of accounts) {
            if (account.windows.length === 0) continue;
            const prior = effectiveOf(account.windows);
            for (const window of account.windows)
                while (at >= window.resetsAt) {
                    window.remaining = 100;
                    window.resetsAt += window.spec.durationMs;
                }
            const gained = effectiveOf(account.windows) - prior;
            const reset = gained > 0;
            if (reset && at > NOW - SHOWN) account.resets.push({ at, gained: round(gained) });
            const before = effectiveOf(account.windows);
            const working = !account.spec.disabled && !account.spec.invalid && before > 0;
            if (working && index > 0)
                for (const window of account.windows)
                    window.remaining = Math.max(
                        0,
                        window.remaining - (window.spec.rate * demand(at) * STEP) / HOUR,
                    );
            const effective = effectiveOf(account.windows);
            account.effective.push(effective);
            account.snapshots.push(
                account.windows.map((window) => ({
                    remaining: window.remaining,
                    resetsAt: window.resetsAt,
                })),
            );
            // We read an account when a call goes through it, a quarter hour
            // apart at most, and every half hour while it rests.
            const unread =
                account.spec.unread !== undefined &&
                at > NOW - account.spec.unread.from &&
                at < NOW - account.spec.unread.to;
            if (
                at > NOW - SHOWN &&
                !unread &&
                ((working && demand(at) > 0.3 && index % 3 === 0) || index % 6 === 0 || reset)
            )
                account.samples.push({ at, remaining: round(effective) });
        }
    }
    const counted = accounts.filter(
        (account) => account.windows.length > 0 && !account.spec.disabled && !account.spec.invalid,
    );
    const points: HappyAgentCloudPoolPoint[] = [];
    let burn = 0;
    let last: (HappyAgentCloudPool & { readonly at: number }) | undefined;
    for (let index = 0; index <= steps; index++) {
        const at = start + index * STEP;
        const n = counted.length;
        const capacity = counted.reduce((sum, account) => sum + account.effective[index]!, 0) / n;
        const decrease =
            index === 0
                ? 0
                : counted.reduce(
                      (sum, account) =>
                          sum +
                          Math.max(0, account.effective[index - 1]! - account.effective[index]!),
                      0,
                  ) / n;
        const alpha = 1 - Math.exp(-STEP / TAU);
        burn += alpha * ((decrease * HOUR) / STEP - burn);
        const regenWithin = (span: number) =>
            counted.reduce((sum, account) => {
                const now = account.effective[index]!;
                const later = Math.min(
                    ...account.snapshots[index]!.map((window) =>
                        window.resetsAt <= at + span ? 100 : window.remaining,
                    ),
                );
                return sum + (later - now);
            }, 0) / n;
        const projected = clamp(capacity + regenWithin(HORIZON_MS) - (burn * HORIZON_MS) / HOUR);
        let emptyAt: number | null = null;
        for (let ahead = 0; ahead <= DAY; ahead += STEP)
            if (capacity - (burn * ahead) / HOUR + regenWithin(ahead) <= 1) {
                emptyAt = at + ahead;
                break;
            }
        let nextResetAt: number | null = null;
        let nextResetRegen: number | null = null;
        const resetTimes = [
            ...new Set(
                counted.flatMap((account) =>
                    account.snapshots[index]!.map((window) => window.resetsAt),
                ),
            ),
        ].sort((left, right) => left - right);
        for (const resetAt of resetTimes) {
            const given = regenWithin(resetAt - at);
            if (given >= MEANINGFUL) {
                nextResetAt = resetAt;
                nextResetRegen = given;
                break;
            }
        }
        const bad =
            capacity <= 1 ||
            (emptyAt !== null &&
                emptyAt <= at + HORIZON_MS &&
                (nextResetAt === null || emptyAt < nextResetAt));
        const status: HappyAgentCloudPool["status"] = bad
            ? "bad"
            : projected < 25 || (emptyAt !== null && emptyAt <= at + HORIZON_MS)
              ? "warn"
              : "normal";
        if (at > NOW - SHOWN)
            points.push({
                at,
                capacity: round(capacity),
                burnPerHour: round(burn),
                projected: round(projected),
                status,
            });
        last = {
            at,
            accounts: n,
            capacity: round(capacity),
            burnPerHour: round(burn),
            projected: round(projected),
            status,
            emptyAt,
            nextResetAt,
            nextResetRegen: nextResetRegen === null ? null : round(nextResetRegen),
        };
    }
    const pool: HappyAgentCloudPool | null = last
        ? {
              accounts: last.accounts,
              capacity: last.capacity,
              burnPerHour: last.burnPerHour,
              projected: last.projected,
              status: last.status,
              emptyAt: last.emptyAt,
              nextResetAt: last.nextResetAt,
              nextResetRegen: last.nextResetRegen,
          }
        : null;
    return {
        pool,
        accounts: accounts.map((account) => accountOf(account)),
        history: {
            from: NOW - SHOWN,
            pool: points,
            accounts: new Map(accounts.map((account) => [account.spec.id, account.samples])),
            resets: accounts.flatMap((account) =>
                account.resets.map((reset) => ({ accountId: account.spec.id, ...reset })),
            ),
        },
    };
}

function accountOf(account: Simulated): HappyAgentCloudAccount {
    const spec = account.spec;
    const windows = account.windows.map((window) => ({
        id: window.spec.id,
        remaining: round(window.remaining),
        resetsAt: window.resetsAt,
    }));
    const metered = windows.length > 0;
    const remaining = metered ? round(effectiveOf(account.windows)) : null;
    const binding = metered
        ? windows.reduce((lowest, window) =>
              window.remaining < lowest.remaining ? window : lowest,
          )
        : undefined;
    const cooling = remaining !== null && remaining <= 0;
    return {
        id: spec.id,
        label: spec.label,
        ...(spec.tile ? { tile: spec.tile } : {}),
        ...(spec.plan ? { plan: spec.plan } : {}),
        state: spec.invalid
            ? "invalid"
            : spec.disabled
              ? "disabled"
              : cooling
                ? "cooling"
                : "ready",
        enabled: !spec.disabled,
        ...(cooling ? { coolingUntil: binding?.resetsAt ?? NOW } : {}),
        metered,
        remaining,
        windows,
        resetsAt: binding?.resetsAt ?? null,
        status: !metered
            ? "unknown"
            : cooling || (remaining ?? 0) <= 1 || spec.invalid
              ? "bad"
              : (remaining ?? 0) < 20
                ? "warn"
                : "normal",
    };
}

function effectiveOf(windows: readonly WindowState[]): number {
    return windows.length === 0 ? 0 : Math.min(...windows.map((window) => window.remaining));
}

function clamp(value: number): number {
    return Math.min(100, Math.max(0, value));
}

function round(value: number): number {
    return Math.round(value * 10) / 10;
}

export const CODEX: IconTileProps = { mark: "openai", tone: "green" };
export const CLAUDE: IconTileProps = { mark: "claude", tone: "orange" };
const START = NOW - SHOWN - WARMUP;

/** A five-hour window that started `ago` before the simulation, and a weekly one. */
function windows(
    fiveHour: { readonly startedAgo: number; readonly rate: number; readonly start?: number },
    weekly: { readonly start: number; readonly resetIn: number; readonly rate: number },
): readonly WindowSpec[] {
    return [
        {
            id: "fiveHour",
            durationMs: 5 * HOUR,
            start: fiveHour.start ?? 100,
            resetAt: START + 5 * HOUR - fiveHour.startedAgo,
            rate: fiveHour.rate,
        },
        {
            id: "weekly",
            durationMs: 7 * DAY,
            start: weekly.start,
            resetAt: NOW + weekly.resetIn,
            rate: weekly.rate,
        },
    ];
}

/**
 * Codex for the team: nine accounts, a healthy pool spent hard. One account
 * started its week over forty minutes ago, one is nearly out with days to go,
 * one is resting until its five hours start over, and two are API keys.
 */
export const codexAccounts: readonly AccountSpec[] = [
    {
        id: "codex-maya",
        label: "maya@northwind.dev",
        plan: "Pro",
        windows: windows(
            { startedAgo: 1 * HOUR, rate: 10 },
            // Started its week over 40 minutes ago, after running nearly dry.
            { start: 30, resetIn: -40 * MINUTE, rate: 1.7 },
        ),
    },
    {
        id: "codex-jon",
        label: "jon@northwind.dev",
        plan: "Pro",
        windows: windows(
            { startedAgo: 3 * HOUR, rate: 16 },
            { start: 88, resetIn: 4 * DAY, rate: 1.3 },
        ),
    },
    {
        id: "codex-research",
        label: "research@northwind.dev",
        plan: "Plus",
        windows: windows(
            { startedAgo: 2 * HOUR, rate: 14 },
            { start: 76, resetIn: 2 * DAY + 6 * HOUR, rate: 1.6 },
        ),
    },
    {
        id: "codex-ci",
        label: "ci@northwind.dev",
        plan: "Plus",
        // Spends its five hours flat out and rests until they start over;
        // nothing read it for an hour and a half last night.
        unread: { from: 14 * HOUR, to: 12 * HOUR + 30 * MINUTE },
        windows: windows(
            { startedAgo: 1 * HOUR + 40 * MINUTE, rate: 55 },
            { start: 70, resetIn: 5 * DAY, rate: 1.2 },
        ),
    },
    {
        id: "codex-design",
        label: "design@northwind.dev",
        plan: "Pro",
        windows: windows(
            { startedAgo: 30 * MINUTE, rate: 9 },
            { start: 96, resetIn: 6 * DAY, rate: 1 },
        ),
    },
    {
        id: "codex-key",
        label: "OpenAI API key",
        plan: "API key",
    },
    {
        id: "codex-sam",
        label: "sam@northwind.dev",
        plan: "Pro",
        // Nearly out, and its week has three days left.
        windows: windows(
            { startedAgo: 2 * HOUR + 30 * MINUTE, rate: 6 },
            { start: 14, resetIn: 3 * DAY + 4 * HOUR, rate: 0.7 },
        ),
    },
    {
        id: "codex-anna",
        label: "anna@northwind.dev",
        plan: "Pro",
        windows: windows(
            { startedAgo: 1 * HOUR + 30 * MINUTE, rate: 12 },
            { start: 64, resetIn: 1 * DAY + 20 * HOUR, rate: 1.2 },
        ),
    },
    {
        id: "codex-backup",
        label: "Backup API key",
        plan: "API key",
        disabled: true,
    },
];

/**
 * Claude Code for the team: six Max accounts all near the end of their weeks,
 * with the first week starting over two days out. A modest burn, but nothing
 * comes back before the pool runs dry.
 */
export const claudeAccounts: readonly AccountSpec[] = [
    {
        id: "claude-ops",
        label: "ops@northwind.dev",
        plan: "Max",
        windows: windows(
            { startedAgo: 2 * HOUR, rate: 6 },
            { start: 52, resetIn: 2 * DAY + 3 * HOUR, rate: 2.6 },
        ),
    },
    {
        id: "claude-maya",
        label: "maya@northwind.dev",
        plan: "Max",
        windows: windows(
            { startedAgo: 1 * HOUR, rate: 6 },
            { start: 48, resetIn: 2 * DAY + 18 * HOUR, rate: 2.5 },
        ),
    },
    {
        id: "claude-jon",
        label: "jon@northwind.dev",
        plan: "Max",
        windows: windows(
            { startedAgo: 4 * HOUR, rate: 6 },
            { start: 44, resetIn: 3 * DAY + 2 * HOUR, rate: 2.5 },
        ),
    },
    {
        id: "claude-research",
        label: "research@northwind.dev",
        plan: "Max",
        windows: windows(
            { startedAgo: 3 * HOUR, rate: 6 },
            { start: 38, resetIn: 3 * DAY + 9 * HOUR, rate: 2.2 },
        ),
    },
    {
        id: "claude-sam",
        label: "sam@northwind.dev",
        plan: "Max",
        windows: windows(
            { startedAgo: 2 * HOUR + 30 * MINUTE, rate: 6 },
            { start: 50, resetIn: 4 * DAY, rate: 2.6 },
        ),
    },
    {
        id: "claude-anna",
        label: "anna@northwind.dev",
        plan: "Max",
        windows: windows(
            { startedAgo: 1 * HOUR + 30 * MINUTE, rate: 6 },
            { start: 46, resetIn: 4 * DAY + 6 * HOUR, rate: 2.5 },
        ),
    },
];
