import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";

/**
 * How worried to be, as Happy Cloud decides it: from the burn rate for
 * `status` (fine under 75, tight from 75, running out from 90), from when no
 * account can take work for `availability`.
 */
export type HappyAgentCloudUsageStatus = "normal" | "warn" | "bad";

/** The plan windows a subscription reports. */
export type HappyAgentCloudUsageWindowId = "fiveHour" | "weekly" | "monthly" | "fableWeekly";

/**
 * Where an account's multiplier comes from: its plan's seed, a blend of seed
 * and use, measured use, or nothing for a plan the cluster can't place.
 */
export type HappyAgentCloudJuiceSource = "seed" | "blended" | "measured" | "unscoped";

export interface HappyAgentCloudUsageWindow {
    readonly id: HappyAgentCloudUsageWindowId;
    readonly durationMs: number;
    /** Share of the window used, 0–100. */
    readonly utilization: number;
    /** When it starts over; null once that has passed and before the next reading. */
    readonly resetsAt: number | null;
}

/**
 * One credential of a connection, as the worker last worked it out. Every
 * number that hangs on the forecast is null while too little use has been
 * seen to make one: never zero.
 */
export interface HappyAgentCloudUsageAccount {
    /** The credential's ID, as `/v0/cloud/providers` lists it. */
    readonly id: string;
    readonly label: string;
    readonly vendor: string;
    /** The vendor's plan name, such as `pro`, when it reported one. */
    readonly plan: string | null;
    /**
     * The plan the daily job reckons it is on from how fast it spends its
     * week, in `juiceBase`'s names ("Max 20x"), where the vendor named no
     * plan, as for a setup token, or not its size ("Max"); null until it has
     * seen enough use to say.
     */
    readonly planPredicted: string | null;
    /** False while paused or signed out: it is not counted in the pool. */
    readonly active: boolean;
    /** False for an API key, or a subscription never read: everything below is null. */
    readonly metered: boolean;
    /** The highest of its windows' used shares. */
    readonly utilization: number | null;
    /** The forecast's mean over the next 7 days. */
    readonly burn: number | null;
    readonly status: HappyAgentCloudUsageStatus | null;
    readonly peak: number | null;
    readonly peakAt: number | null;
    /** When it fills within the next 7 days. */
    readonly saturatesAt: number | null;
    /**
     * How much one percent of its weekly window buys against its vendor's
     * base plan, named by `juiceBase` ("Pro", "Plus"). Null, as is the base,
     * where its plan is unknown.
     */
    readonly juice: number | null;
    readonly juiceBase: string | null;
    /** Null only before the cluster has a row for it. */
    readonly juiceSource: HappyAgentCloudJuiceSource | null;
    /** What one percent of its weekly window costs of its subscription: plan price / 4.33 / 100, in US dollars. */
    readonly costPerPercent: number | null;
    readonly windows: readonly HappyAgentCloudUsageWindow[];
    /** The last reading the vendor gave. */
    readonly sampledAt: number | null;
}

/** A connection's active, metered accounts as one pool. Shares are 0–100 used. */
export interface HappyAgentCloudUsagePool {
    readonly accounts: number;
    /** Of them, how many could take work now: not full, not cooling. */
    readonly routable: number;
    /** Share of them whose demand is known, 0–1. */
    readonly coverage: number;
    /** Some window's pace is unknown and is held flat. */
    readonly partial: boolean;
    /** The mean of the accounts' utilization now. */
    readonly utilization: number;
    /** The burn rate: the forecast's mean over the next 7 days. The dial's value. */
    readonly burn: number | null;
    /** From `burn`. */
    readonly status: HappyAgentCloudUsageStatus | null;
    readonly peak: number | null;
    readonly peakAt: number | null;
    /**
     * `bad` when no account can take work now or an outage of half an hour
     * or more starts within a day, `warn` when one starts later in the week.
     */
    readonly availability: HappyAgentCloudUsageStatus | null;
    readonly blockedNow: boolean;
    /** The first moment within the next 7 days no account can take work; now when none can already. */
    readonly saturatesAt: number | null;
    /** How long, over the next 7 days, no account can take work. */
    readonly blockedHours: number | null;
}

/** `GET /v0/account-usage/{connectionId}`. */
export interface HappyAgentCloudUsage {
    readonly providerId: string;
    /** The worker run this is from; null before the first, when there is nothing else. */
    readonly computedAt: number | null;
    readonly stepMs: number;
    /** Null without an active account with a reading. */
    readonly pool: HappyAgentCloudUsagePool | null;
    /** In the connection's credential order, which does not change between runs. */
    readonly accounts: readonly HappyAgentCloudUsageAccount[];
}

/** One ten-minute slot: what was used then, and the burn rate worked out then. */
export interface HappyAgentCloudUsageObserved {
    /** The slot's start. */
    readonly at: number;
    readonly utilization: number;
    readonly burn: number | null;
}

export interface HappyAgentCloudUsageForecast {
    readonly at: number;
    readonly utilization: number;
}

/** A window that started over, as a reading confirmed it, or is expected to. */
export interface HappyAgentCloudUsageReset {
    readonly at: number;
    readonly windowId: HappyAgentCloudUsageWindowId;
    readonly predicted: boolean;
    /** How far the account's utilization fell with it; 0 while another window still binds. */
    readonly gained: number;
}

export interface HappyAgentCloudUsageSeries {
    readonly observed: readonly HappyAgentCloudUsageObserved[];
    /** From `computedAt` on, 15 days; empty while demand is unknown. */
    readonly forecast: readonly HappyAgentCloudUsageForecast[];
}

export interface HappyAgentCloudUsageAccountSeries extends HappyAgentCloudUsageSeries {
    readonly resets: readonly HappyAgentCloudUsageReset[];
}

/** `GET /v0/account-usage/{connectionId}/series?from=&to=`. */
export interface HappyAgentCloudUsageHistory {
    readonly providerId: string;
    readonly computedAt: number | null;
    readonly stepMs: number;
    readonly from: number;
    readonly to: number;
    readonly pool: HappyAgentCloudUsageSeries;
    /** By credential ID. */
    readonly accounts: ReadonlyMap<string, HappyAgentCloudUsageAccountSeries>;
}

/** Happy Cloud's account usage routes for one connection. */
export interface HappyAgentCloudUsageApi {
    usageRead(connectionId: string): Promise<HappyAgentCloudUsage>;
    /** At most 21 days. */
    usageSeriesRead(
        connectionId: string,
        from: number,
        to: number,
    ): Promise<HappyAgentCloudUsageHistory>;
}

const STATUSES: ReadonlySet<string> = new Set(["normal", "warn", "bad"]);
const JUICE_SOURCES: ReadonlySet<string> = new Set(["seed", "blended", "measured", "unscoped"]);
const WINDOWS: ReadonlySet<string> = new Set(["fiveHour", "weekly", "monthly", "fableWeekly"]);

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

function numberOf(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function numberOrNull(value: unknown): number | null {
    return numberOf(value) ?? null;
}

function listOf<T>(value: unknown, read: (entry: unknown) => T | undefined): T[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry: unknown) => {
        const parsed = read(entry);
        return parsed === undefined ? [] : [parsed];
    });
}

function statusOrNull(value: unknown): HappyAgentCloudUsageStatus | null {
    return typeof value === "string" && STATUSES.has(value)
        ? (value as HappyAgentCloudUsageStatus)
        : null;
}

function windowIdOf(value: unknown): HappyAgentCloudUsageWindowId | undefined {
    return typeof value === "string" && WINDOWS.has(value)
        ? (value as HappyAgentCloudUsageWindowId)
        : undefined;
}

/** A window of a kind this client does not know is left out rather than guessed at. */
function windowRead(value: unknown): HappyAgentCloudUsageWindow | undefined {
    const entry = recordOf(value);
    const id = windowIdOf(entry?.id);
    const durationMs = numberOf(entry?.durationMs);
    const utilization = numberOf(entry?.utilization);
    if (!entry || id === undefined || durationMs === undefined || utilization === undefined)
        return undefined;
    return { id, durationMs, utilization, resetsAt: numberOrNull(entry.resetsAt) };
}

function accountRead(value: unknown): HappyAgentCloudUsageAccount | undefined {
    const entry = recordOf(value);
    if (!entry || typeof entry.id !== "string") return undefined;
    return {
        id: entry.id,
        label: typeof entry.label === "string" ? entry.label : entry.id,
        vendor: typeof entry.vendor === "string" ? entry.vendor : "",
        plan: typeof entry.plan === "string" && entry.plan !== "" ? entry.plan : null,
        planPredicted:
            typeof entry.planPredicted === "string" && entry.planPredicted !== ""
                ? entry.planPredicted
                : null,
        active: entry.active === true,
        metered: entry.metered === true,
        utilization: numberOrNull(entry.utilization),
        burn: numberOrNull(entry.burn),
        status: statusOrNull(entry.status),
        peak: numberOrNull(entry.peak),
        peakAt: numberOrNull(entry.peakAt),
        saturatesAt: numberOrNull(entry.saturatesAt),
        juice: numberOrNull(entry.juice),
        juiceBase:
            typeof entry.juiceBase === "string" && entry.juiceBase !== "" ? entry.juiceBase : null,
        juiceSource: JUICE_SOURCES.has(entry.juiceSource as string)
            ? (entry.juiceSource as HappyAgentCloudJuiceSource)
            : null,
        costPerPercent: numberOrNull(entry.costPerPercent),
        windows: listOf(entry.windows, windowRead),
        sampledAt: numberOrNull(entry.sampledAt),
    };
}

function poolRead(value: unknown): HappyAgentCloudUsagePool | null {
    const entry = recordOf(value);
    const utilization = numberOf(entry?.utilization);
    if (!entry || utilization === undefined) return null;
    return {
        accounts: numberOf(entry.accounts) ?? 0,
        routable: numberOf(entry.routable) ?? 0,
        coverage: numberOf(entry.coverage) ?? 0,
        partial: entry.partial === true,
        utilization,
        burn: numberOrNull(entry.burn),
        status: statusOrNull(entry.status),
        peak: numberOrNull(entry.peak),
        peakAt: numberOrNull(entry.peakAt),
        availability: statusOrNull(entry.availability),
        blockedNow: entry.blockedNow === true,
        saturatesAt: numberOrNull(entry.saturatesAt),
        blockedHours: numberOrNull(entry.blockedHours),
    };
}

function observedRead(value: unknown): HappyAgentCloudUsageObserved | undefined {
    const entry = recordOf(value);
    const at = numberOf(entry?.at);
    const utilization = numberOf(entry?.utilization);
    if (!entry || at === undefined || utilization === undefined) return undefined;
    return { at, utilization, burn: numberOrNull(entry.burn) };
}

function forecastRead(value: unknown): HappyAgentCloudUsageForecast | undefined {
    const entry = recordOf(value);
    const at = numberOf(entry?.at);
    const utilization = numberOf(entry?.utilization);
    return at === undefined || utilization === undefined ? undefined : { at, utilization };
}

function resetRead(value: unknown): HappyAgentCloudUsageReset | undefined {
    const entry = recordOf(value);
    const windowId = windowIdOf(entry?.windowId);
    const at = numberOf(entry?.at);
    if (!entry || windowId === undefined || at === undefined) return undefined;
    return {
        at,
        windowId,
        predicted: entry.predicted === true,
        gained: numberOf(entry.gained) ?? 0,
    };
}

function seriesRead(value: unknown): HappyAgentCloudUsageSeries {
    const entry = recordOf(value);
    return {
        observed: listOf(entry?.observed, observedRead),
        forecast: listOf(entry?.forecast, forecastRead),
    };
}

/** Reads a summary; one that names no provider is refused. */
export function happyAgentCloudUsageRead(value: unknown): HappyAgentCloudUsage {
    const answer = recordOf(value);
    if (!answer || typeof answer.providerId !== "string")
        throw new Error("Happy Cloud sent account usage without its provider.");
    const computedAt = numberOrNull(answer.computedAt);
    return {
        providerId: answer.providerId,
        computedAt,
        stepMs: numberOf(answer.stepMs) ?? 0,
        // Nothing worked out yet means nothing to show, whatever came with it.
        pool: computedAt === null ? null : poolRead(answer.pool),
        accounts: computedAt === null ? [] : listOf(answer.accounts, accountRead),
    };
}

/** Reads a series; one that names no provider is refused. */
export function happyAgentCloudUsageHistoryRead(value: unknown): HappyAgentCloudUsageHistory {
    const answer = recordOf(value);
    if (!answer || typeof answer.providerId !== "string")
        throw new Error("Happy Cloud sent usage series without its provider.");
    const accounts = new Map<string, HappyAgentCloudUsageAccountSeries>();
    for (const entry of listOf(answer.accounts, recordOf))
        if (typeof entry.id === "string")
            accounts.set(entry.id, {
                ...seriesRead(entry),
                resets: listOf(entry.resets, resetRead),
            });
    return {
        providerId: answer.providerId,
        computedAt: numberOrNull(answer.computedAt),
        stepMs: numberOf(answer.stepMs) ?? 0,
        from: numberOf(answer.from) ?? 0,
        to: numberOf(answer.to) ?? 0,
        pool: seriesRead(answer.pool),
        accounts,
    };
}

export function happyAgentCloudUsageApiCreate(request: HappyCloudRequest): HappyAgentCloudUsageApi {
    const base = (connectionId: string): string =>
        `v0/account-usage/${encodeURIComponent(connectionId)}`;
    return {
        usageRead: async (connectionId) =>
            happyAgentCloudUsageRead(await request("GET", base(connectionId))),
        usageSeriesRead: async (connectionId, from, to) =>
            happyAgentCloudUsageHistoryRead(
                await request(
                    "GET",
                    `${base(connectionId)}/series?from=${String(from)}&to=${String(to)}`,
                ),
            ),
    };
}
