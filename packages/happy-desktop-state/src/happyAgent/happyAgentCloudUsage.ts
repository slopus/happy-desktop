import type { HappyAgentCloudCredentialState } from "./happyAgentCloudProviders.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";

/**
 * How a pool's burn is going, as Happy Cloud sums it: holding for the
 * horizon, getting low within it, or running dry before a reset refills it.
 */
export type HappyAgentCloudUsageStatus = "normal" | "warn" | "bad";

/** The plan windows a subscription reports, short to long. */
export type HappyAgentCloudUsageWindowId = "fiveHour" | "weekly" | "monthly" | "fableWeekly";

export interface HappyAgentCloudUsageWindow {
    readonly id: HappyAgentCloudUsageWindowId;
    /** Share of the window left, 0–100. */
    readonly remaining: number;
    /** When it starts over; null once that has passed and it reads 100 until the next reading. */
    readonly resetsAt: number | null;
}

/** One credential of a connection, as its plan windows last read. */
export interface HappyAgentCloudUsageAccount {
    /** The credential's ID, as `/v0/cloud/providers` lists it. */
    readonly id: string;
    readonly label: string;
    readonly vendor: string;
    /** The vendor's plan name, such as `pro`, when it reported one. */
    readonly plan: string | null;
    readonly state: HappyAgentCloudCredentialState;
    /** False for an API key, or a subscription never read: it has no share and is left out of the pool. */
    readonly metered: boolean;
    /** The lowest of its windows; null when not metered. */
    readonly remaining: number | null;
    readonly windows: readonly HappyAgentCloudUsageWindow[];
    /** When the binding window starts over. */
    readonly resetsAt: number | null;
    /** The last reading the vendor gave. */
    readonly sampledAt: number | null;
    /** `warn` under 20% left, `bad` at 1% or less or while cooling, `unknown` when not metered. */
    readonly status: HappyAgentCloudUsageStatus | "unknown";
}

/** A connection's metered accounts summed as one pool. Shares are 0–100 of the whole pool. */
export interface HappyAgentCloudUsagePool {
    readonly accounts: number;
    /** What the pool could spend right now. */
    readonly capacity: number;
    /** Share of the pool spent an hour, smoothed; resets never count. */
    readonly burnPerHour: number;
    /** Share the resets due within the horizon give back. */
    readonly regen: number;
    /** `capacity + regen − burnPerHour × horizon`, held to 0–100. */
    readonly projected: number;
    readonly status: HappyAgentCloudUsageStatus;
    /** When the projection empties the pool, within a day. */
    readonly emptyAt: number | null;
    /** The first reset by which resets give back at least a tenth of the pool, and how much by then. */
    readonly nextResetAt: number | null;
    readonly nextResetRegen: number | null;
}

/** `GET /v0/cloud/providers/{id}/usage`. */
export interface HappyAgentCloudUsage {
    readonly providerId: string;
    /** The server's clock when it answered. */
    readonly now: number;
    /** How far ahead `projected` looks. */
    readonly horizonMs: number;
    /** Null while no metered account has a reading. */
    readonly pool: HappyAgentCloudUsagePool | null;
    /** In the connection's credential order, which does not change between readings. */
    readonly accounts: readonly HappyAgentCloudUsageAccount[];
}

export interface HappyAgentCloudUsagePoolPoint {
    readonly at: number;
    readonly capacity: number;
    readonly burnPerHour: number;
    readonly regen: number;
    readonly projected: number;
    readonly status: HappyAgentCloudUsageStatus;
}

/** One reading of one account, as the server gathered it. */
export interface HappyAgentCloudUsageSample {
    readonly at: number;
    readonly remaining: number;
}

/** A window that started over and gave its account something back. */
export interface HappyAgentCloudUsageReset {
    readonly accountId: string;
    readonly windowId: HappyAgentCloudUsageWindowId;
    readonly at: number;
    /** How far the account's effective share rose, in points of that account. */
    readonly gained: number;
}

/** `GET /v0/cloud/providers/{id}/usage/history`. */
export interface HappyAgentCloudUsageHistory {
    readonly providerId: string;
    readonly now: number;
    readonly since: number;
    readonly stepMs: number;
    /** One point per step, oldest first. */
    readonly pool: readonly HappyAgentCloudUsagePoolPoint[];
    /** Each account's readings, oldest first; only what was gathered. */
    readonly accounts: ReadonlyMap<string, readonly HappyAgentCloudUsageSample[]>;
    /** Oldest first, within `since`…`now`. */
    readonly resets: readonly HappyAgentCloudUsageReset[];
}

/** Happy Cloud's account usage routes for one connection. */
export interface HappyAgentCloudUsageApi {
    usageRead(connectionId: string): Promise<HappyAgentCloudUsage>;
    usageHistoryRead(connectionId: string, hours: number): Promise<HappyAgentCloudUsageHistory>;
}

const STATES: ReadonlySet<string> = new Set(["ready", "cooling", "invalid", "disabled"]);
const STATUSES: ReadonlySet<string> = new Set(["normal", "warn", "bad"]);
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

function statusOf(value: unknown): HappyAgentCloudUsageStatus | undefined {
    return typeof value === "string" && STATUSES.has(value)
        ? (value as HappyAgentCloudUsageStatus)
        : undefined;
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
    const remaining = numberOf(entry?.remaining);
    if (!entry || id === undefined || remaining === undefined) return undefined;
    return { id, remaining, resetsAt: numberOrNull(entry.resetsAt) };
}

function accountRead(value: unknown): HappyAgentCloudUsageAccount | undefined {
    const entry = recordOf(value);
    if (
        !entry ||
        typeof entry.id !== "string" ||
        typeof entry.state !== "string" ||
        !STATES.has(entry.state)
    )
        return undefined;
    const status = entry.status === "unknown" ? "unknown" : statusOf(entry.status);
    return {
        id: entry.id,
        label: typeof entry.label === "string" ? entry.label : entry.id,
        vendor: typeof entry.vendor === "string" ? entry.vendor : "",
        plan: typeof entry.plan === "string" && entry.plan !== "" ? entry.plan : null,
        state: entry.state as HappyAgentCloudCredentialState,
        metered: entry.metered === true,
        remaining: numberOrNull(entry.remaining),
        windows: listOf(entry.windows, windowRead),
        resetsAt: numberOrNull(entry.resetsAt),
        sampledAt: numberOrNull(entry.sampledAt),
        status: status ?? "unknown",
    };
}

function poolRead(value: unknown): HappyAgentCloudUsagePool | null {
    const entry = recordOf(value);
    const status = statusOf(entry?.status);
    const capacity = numberOf(entry?.capacity);
    const projected = numberOf(entry?.projected);
    if (!entry || status === undefined || capacity === undefined || projected === undefined)
        return null;
    return {
        accounts: numberOf(entry.accounts) ?? 0,
        capacity,
        burnPerHour: numberOf(entry.burnPerHour) ?? 0,
        regen: numberOf(entry.regen) ?? 0,
        projected,
        status,
        emptyAt: numberOrNull(entry.emptyAt),
        nextResetAt: numberOrNull(entry.nextResetAt),
        nextResetRegen: numberOrNull(entry.nextResetRegen),
    };
}

function poolPointRead(value: unknown): HappyAgentCloudUsagePoolPoint | undefined {
    const entry = recordOf(value);
    const at = numberOf(entry?.at);
    const capacity = numberOf(entry?.capacity);
    const projected = numberOf(entry?.projected);
    const status = statusOf(entry?.status);
    if (
        !entry ||
        at === undefined ||
        capacity === undefined ||
        projected === undefined ||
        status === undefined
    )
        return undefined;
    return {
        at,
        capacity,
        burnPerHour: numberOf(entry.burnPerHour) ?? 0,
        regen: numberOf(entry.regen) ?? 0,
        projected,
        status,
    };
}

function sampleRead(value: unknown): HappyAgentCloudUsageSample | undefined {
    const entry = recordOf(value);
    const at = numberOf(entry?.at);
    const remaining = numberOf(entry?.remaining);
    return at === undefined || remaining === undefined ? undefined : { at, remaining };
}

function resetRead(value: unknown): HappyAgentCloudUsageReset | undefined {
    const entry = recordOf(value);
    const windowId = windowIdOf(entry?.windowId);
    const at = numberOf(entry?.at);
    if (!entry || typeof entry.accountId !== "string" || windowId === undefined || at === undefined)
        return undefined;
    return { accountId: entry.accountId, windowId, at, gained: numberOf(entry.gained) ?? 0 };
}

/** Reads a `/usage` answer; one that names no connection is refused. */
export function happyAgentCloudUsageRead(value: unknown): HappyAgentCloudUsage {
    const answer = recordOf(value);
    if (!answer || typeof answer.providerId !== "string")
        throw new Error("Happy Cloud sent account usage without its provider.");
    return {
        providerId: answer.providerId,
        now: numberOf(answer.now) ?? 0,
        horizonMs: numberOf(answer.horizonMs) ?? 0,
        pool: poolRead(answer.pool),
        accounts: listOf(answer.accounts, accountRead),
    };
}

/** Reads a `/usage/history` answer; one that names no connection is refused. */
export function happyAgentCloudUsageHistoryRead(value: unknown): HappyAgentCloudUsageHistory {
    const answer = recordOf(value);
    if (!answer || typeof answer.providerId !== "string")
        throw new Error("Happy Cloud sent usage history without its provider.");
    const accounts = new Map<string, readonly HappyAgentCloudUsageSample[]>();
    for (const entry of listOf(answer.accounts, recordOf))
        if (typeof entry.id === "string") accounts.set(entry.id, listOf(entry.samples, sampleRead));
    return {
        providerId: answer.providerId,
        now: numberOf(answer.now) ?? 0,
        since: numberOf(answer.since) ?? 0,
        stepMs: numberOf(answer.stepMs) ?? 0,
        pool: listOf(answer.pool, poolPointRead),
        accounts,
        resets: listOf(answer.resets, resetRead),
    };
}

export function happyAgentCloudUsageApiCreate(request: HappyCloudRequest): HappyAgentCloudUsageApi {
    const base = (connectionId: string): string =>
        `v0/cloud/providers/${encodeURIComponent(connectionId)}/usage`;
    return {
        usageRead: async (connectionId) =>
            happyAgentCloudUsageRead(await request("GET", base(connectionId))),
        usageHistoryRead: async (connectionId, hours) =>
            happyAgentCloudUsageHistoryRead(
                await request("GET", `${base(connectionId)}/history?hours=${String(hours)}`),
            ),
    };
}
