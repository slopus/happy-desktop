import type { IconTileProps } from "../../src/IconTile";
import type {
    HappyAgentCloudAccount,
    HappyAgentCloudAccountAuth,
    HappyAgentCloudAccountWindow,
    HappyAgentCloudPool,
    HappyAgentCloudPoolWindow,
    HappyAgentCloudWindowId,
} from "../../src/pages/settings/HappyAgentCloudAccounts";

/**
 * Pooled Happy Cloud accounts for the Blueprint, as the cluster reports them:
 * each account's windows as the vendor last read them, and the pool as the
 * plain mean of its active, metered accounts, every account counted the same.
 */

/** Wednesday 25 November 2026, 2:40 PM in Los Angeles. */
export const NOW = Date.UTC(2026, 10, 25, 22, 40);
export const ZONE = { locale: "en-US", timeZone: "America/Los_Angeles" } as const;

const HOUR = 3_600_000;
const DURATIONS: Record<HappyAgentCloudWindowId, number> = {
    fiveHour: 5 * HOUR,
    weekly: 7 * 24 * HOUR,
    monthly: 30 * 24 * HOUR,
    fableWeekly: 7 * 24 * HOUR,
};

interface WindowSpec {
    readonly id: HappyAgentCloudWindowId;
    readonly used: number;
    /** Hours from now until it starts over; null once that has passed and before the next reading. */
    readonly resetsIn: number | null;
}

export interface AccountSpec {
    readonly id: string;
    readonly label: string;
    /** Its address at the vendor, where its label is another name. */
    readonly email?: string;
    /** Banked resets, and the days until the first expires; absent from an older server. */
    readonly resets?: { readonly available: number; readonly expiresIn: number | null };
    /** Only for an account whose vendor differs from its provider's. */
    readonly tile?: IconTileProps;
    /** The vendor's plan, where it says one. */
    readonly plan?: string;
    /** A sign-in where absent. */
    readonly auth?: HappyAgentCloudAccountAuth;
    readonly disabled?: boolean;
    readonly invalid?: boolean;
    /** Absent for an API key: it reports no windows. */
    readonly windows?: readonly WindowSpec[];
}

export interface Scenario {
    readonly now: number;
    readonly pool: HappyAgentCloudPool | null;
    readonly accounts: readonly HappyAgentCloudAccount[];
}

function mean(values: readonly number[]): number {
    return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function round(value: number): number {
    return Math.round(value * 10) / 10;
}

function accountOf(spec: AccountSpec, now: number): HappyAgentCloudAccount {
    const windows: HappyAgentCloudAccountWindow[] = (spec.windows ?? []).map((window) => ({
        id: window.id,
        durationMs: DURATIONS[window.id],
        utilization: window.used,
        resetsAt: window.resetsIn === null ? null : now + window.resetsIn * HOUR,
    }));
    const metered = windows.length > 0;
    const utilization = metered ? Math.max(...windows.map((window) => window.utilization)) : null;
    const binding = windows.find((window) => window.utilization === utilization);
    const spent = utilization !== null && utilization >= 100;
    return {
        id: spec.id,
        label: spec.label,
        ...(spec.email ? { email: spec.email } : {}),
        ...(spec.resets
            ? {
                  resets: {
                      available: spec.resets.available,
                      expiresAt:
                          spec.resets.expiresIn === null
                              ? null
                              : now + spec.resets.expiresIn * 24 * HOUR,
                  },
                  canReset: spec.resets.available > 0,
              }
            : {}),
        ...(spec.tile ? { tile: spec.tile } : {}),
        ...(spec.plan ? { plan: spec.plan } : {}),
        auth: spec.auth ?? "signIn",
        state: spec.invalid ? "invalid" : spec.disabled ? "disabled" : spent ? "cooling" : "ready",
        enabled: !spec.disabled,
        ...(spent && binding?.resetsAt ? { coolingUntil: binding.resetsAt } : {}),
        metered,
        utilization,
        windows,
    };
}

/** The accounts as read, and the pool as the plain mean of the active, metered ones. */
export function scenarioOf(specs: readonly AccountSpec[], now: number = NOW): Scenario {
    const accounts = specs.map((spec) => accountOf(spec, now));
    const counted = accounts.filter(
        (account) => account.metered && account.enabled && account.state !== "invalid",
    );
    const ids = [...new Set(counted.flatMap((account) => account.windows.map((w) => w.id)))];
    const windows: HappyAgentCloudPoolWindow[] = ids.map((id) => ({
        id,
        durationMs: DURATIONS[id],
        utilization: round(
            mean(
                counted.flatMap((account) =>
                    account.windows.filter((w) => w.id === id).map((w) => w.utilization),
                ),
            ),
        ),
    }));
    return {
        now,
        pool:
            counted.length === 0
                ? null
                : {
                      accounts: counted.length,
                      utilization: round(mean(counted.map((account) => account.utilization ?? 0))),
                      windows,
                  },
        accounts,
    };
}

export const CODEX: IconTileProps = { mark: "openai", tone: "green" };
export const CLAUDE: IconTileProps = { mark: "claude", tone: "orange" };

/** A five-hour window and a weekly one, with hours until each starts over. */
function windows(
    fiveHour: number,
    fiveHourResetsIn: number | null,
    weekly: number,
    weeklyResetsIn: number | null,
): readonly WindowSpec[] {
    return [
        { id: "fiveHour", used: fiveHour, resetsIn: fiveHourResetsIn },
        { id: "weekly", used: weekly, resetsIn: weeklyResetsIn },
    ];
}

/** Codex for the team: nine accounts, comfortably used; two are API keys, one off. */
export const codexScenario: readonly AccountSpec[] = [
    {
        id: "codex-maya",
        label: "maya@northwind.dev",
        plan: "Pro",
        windows: windows(22, 3.2, 48, 30),
    },
    { id: "codex-jon", label: "jon@northwind.dev", plan: "Pro", windows: windows(8, 1.5, 61, 75) },
    {
        id: "codex-research",
        label: "research@northwind.dev",
        plan: "Plus",
        windows: windows(35, 4.1, 39, 118),
    },
    {
        id: "codex-ci",
        label: "ci@northwind.dev",
        plan: "Plus",
        windows: windows(100, 0.6, 27, 140),
    },
    {
        id: "codex-design",
        label: "design@northwind.dev",
        plan: "Pro",
        windows: windows(4, null, 52, 160),
    },
    { id: "codex-key", label: "OpenAI API key", auth: "apiKey" },
    { id: "codex-sam", label: "sam@northwind.dev", plan: "Pro", windows: windows(18, 2.4, 70, 52) },
    {
        id: "codex-anna",
        label: "anna@northwind.dev",
        plan: "Pro",
        windows: windows(12, 4.6, 33, 166),
    },
    { id: "codex-backup", label: "Backup API key", auth: "apiKey", disabled: true },
];

/**
 * Codex on a server that reads banked resets: some accounts hold one, one
 * holds three, one's has no expiry said, the rest none; two are named for
 * something other than their address.
 */
export const codexResetsScenario: readonly AccountSpec[] = codexScenario.map((spec) => {
    if (spec.id === "codex-maya") return { ...spec, resets: { available: 1, expiresIn: 48 } };
    if (spec.id === "codex-research")
        return {
            ...spec,
            label: "Codex Research",
            email: "research@northwind.dev",
            resets: { available: 3, expiresIn: 12 },
        };
    if (spec.id === "codex-ci")
        return {
            ...spec,
            label: "CI",
            email: "ci@northwind.dev",
            resets: { available: 1, expiresIn: null },
        };
    return spec.windows ? { ...spec, resets: { available: 0, expiresIn: null } } : spec;
});

/** The same accounts once Maya's one reset is used: its limits start over, and none is left. */
export const codexResetUsedScenario: readonly AccountSpec[] = codexResetsScenario.map((spec) =>
    spec.id === "codex-maya"
        ? { ...spec, windows: windows(0, 5, 0, 168), resets: { available: 0, expiresIn: null } }
        : spec,
);

/** Research, a provider someone named: three Codex accounts spent or nearly so. */
export const researchScenario: readonly AccountSpec[] = [
    {
        id: "research-a",
        label: "eval-a@northwind.dev",
        plan: "Pro",
        windows: windows(88, 1.2, 100, 17),
    },
    {
        id: "research-b",
        label: "eval-b@northwind.dev",
        plan: "Pro",
        windows: windows(95, 2.9, 97, 41),
    },
    {
        id: "research-c",
        label: "eval-c@northwind.dev",
        plan: "Pro",
        windows: windows(72, 4.0, 93, 113),
    },
];

/** A provider someone named, holding a Claude subscription and a Grok key. */
export const evalsScenario: readonly AccountSpec[] = [
    {
        id: "evals-claude",
        label: "evals@northwind.dev",
        tile: CLAUDE,
        plan: "Max",
        windows: windows(15, 2.0, 40, 89),
    },
    {
        id: "evals-grok",
        label: "Grok API key",
        tile: { mark: "grok", tone: "gray" },
        auth: "apiKey",
    },
];

/** One OpenAI key: nothing to pool, so no total. */
export const openaiScenario: readonly AccountSpec[] = [
    { id: "openai-key", label: "OpenAI API key", auth: "apiKey" },
];

/** Weekly, Fable week and session windows, as a Claude setup token reads them. */
function claudeWindows(
    weekly: number,
    fable: number,
    session: number,
    sessionResetsIn: number | null,
): readonly WindowSpec[] {
    return [
        { id: "fiveHour", used: session, resetsIn: sessionResetsIn },
        { id: "weekly", used: weekly, resetsIn: 61 },
        { id: "fableWeekly", used: fable, resetsIn: 61 },
    ];
}

/**
 * Claude Code as Kirill's team holds it: seven setup tokens, named with the
 * provider's own name first. Three read, one not read yet, one signed out,
 * one paused, and one just reset.
 */
export const claudeTokensScenario: readonly AccountSpec[] = [
    {
        id: "kirill-primary",
        label: "Claude Code Kirill Primary",
        auth: "setupToken",
        windows: claudeWindows(38, 21, 12, 3.4),
    },
    {
        id: "kirill-tools",
        label: "Claude Code Kirill (tools_team)",
        auth: "setupToken",
        windows: claudeWindows(81, 64, 47, 1.2),
    },
    {
        id: "steve",
        label: "Claude Code Steve",
        auth: "setupToken",
        windows: claudeWindows(93, 88, 100, 0.4),
    },
    { id: "ci", label: "Claude Code CI", auth: "setupToken" },
    { id: "ops", label: "Claude Code Ops", auth: "setupToken", invalid: true },
    {
        id: "backup",
        label: "Claude Code Backup",
        auth: "setupToken",
        disabled: true,
        windows: claudeWindows(12, 4, 0, 2),
    },
    {
        id: "fresh",
        label: "Claude Code Evals",
        auth: "setupToken",
        windows: claudeWindows(0, 0, 0, null),
    },
];

/** The same seven tokens before the cluster reads any of them. */
export const claudeTokensUnreadScenario: readonly AccountSpec[] = claudeTokensScenario.map(
    ({ windows: _windows, ...spec }) => spec,
);
