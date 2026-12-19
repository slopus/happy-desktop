import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";

/** The plan windows a subscription reports. */
export type HappyAgentCloudUsageWindowId = "fiveHour" | "weekly" | "monthly" | "fableWeekly";

export interface HappyAgentCloudUsageWindow {
    readonly id: HappyAgentCloudUsageWindowId;
    /** Null where the vendor did not say. */
    readonly durationMs: number | null;
    /** Share of the window used, 0–100. */
    readonly utilization: number;
    /** When it starts over; null once that has passed and before the next reading. */
    readonly resetsAt: number | null;
}

/** One credential of a connection, as the vendor last reported it. */
export interface HappyAgentCloudUsageAccount {
    /** The credential's ID, as `/v0/cloud/providers` lists it. */
    readonly id: string;
    readonly label: string;
    /** The credential's provider, such as `codex` or `claude-code`. */
    readonly vendor: string;
    /** The vendor's plan name, such as `pro`, when it reported one. */
    readonly plan: string | null;
    /** False while paused or signed out: it is not counted in the pool. */
    readonly active: boolean;
    /** False for an API key, or a subscription never read: utilization is null and windows empty. */
    readonly metered: boolean;
    /** The highest of its windows' used shares. */
    readonly utilization: number | null;
    readonly windows: readonly HappyAgentCloudUsageWindow[];
    /** The last reading the vendor gave. */
    readonly sampledAt: number | null;
}

/** One window across the pool: the plain mean of its accounts' used shares. */
export interface HappyAgentCloudUsagePoolWindow {
    readonly id: HappyAgentCloudUsageWindowId;
    /** Null where the vendor did not say. */
    readonly durationMs: number | null;
    readonly utilization: number;
}

/**
 * A connection's active, metered accounts as one pool, every account counted
 * the same. Shares are 0–100 used.
 */
export interface HappyAgentCloudUsagePool {
    readonly accounts: number;
    /** The plain mean of the accounts' utilization. */
    readonly utilization: number;
    readonly windows: readonly HappyAgentCloudUsagePoolWindow[];
}

/** `GET /v0/account-usage/{connectionId}`. */
export interface HappyAgentCloudUsage {
    readonly providerId: string;
    /** The newest reading among the accounts; null before any. */
    readonly sampledAt: number | null;
    /** Null without an active, metered account with a reading. */
    readonly pool: HappyAgentCloudUsagePool | null;
    /** In the connection's credential order. */
    readonly accounts: readonly HappyAgentCloudUsageAccount[];
}

/** Happy Cloud's account usage route for one connection. */
export interface HappyAgentCloudUsageApi {
    usageRead(connectionId: string): Promise<HappyAgentCloudUsage>;
    /**
     * Has the server read every subscription account of the connection from
     * its vendor again, and answers the summary that follows.
     */
    usageRefresh(connectionId: string): Promise<HappyAgentCloudUsage>;
}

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

function windowIdOf(value: unknown): HappyAgentCloudUsageWindowId | undefined {
    return typeof value === "string" && WINDOWS.has(value)
        ? (value as HappyAgentCloudUsageWindowId)
        : undefined;
}

/** A window of a kind this client does not know is left out rather than guessed at. */
function poolWindowRead(value: unknown): HappyAgentCloudUsagePoolWindow | undefined {
    const entry = recordOf(value);
    const id = windowIdOf(entry?.id);
    const utilization = numberOf(entry?.utilization);
    if (!entry || id === undefined || utilization === undefined) return undefined;
    return { id, durationMs: numberOrNull(entry.durationMs), utilization };
}

function windowRead(value: unknown): HappyAgentCloudUsageWindow | undefined {
    const window = poolWindowRead(value);
    return window && { ...window, resetsAt: numberOrNull(recordOf(value)?.resetsAt) };
}

function accountRead(value: unknown): HappyAgentCloudUsageAccount | undefined {
    const entry = recordOf(value);
    if (!entry || typeof entry.id !== "string") return undefined;
    return {
        id: entry.id,
        label: typeof entry.label === "string" ? entry.label : entry.id,
        vendor: typeof entry.vendor === "string" ? entry.vendor : "",
        plan: typeof entry.plan === "string" && entry.plan !== "" ? entry.plan : null,
        active: entry.active === true,
        metered: entry.metered === true,
        utilization: numberOrNull(entry.utilization),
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
        utilization,
        windows: listOf(entry.windows, poolWindowRead),
    };
}

/** Reads a summary; one that names no provider is refused. */
export function happyAgentCloudUsageRead(value: unknown): HappyAgentCloudUsage {
    const answer = recordOf(value);
    if (!answer || typeof answer.providerId !== "string")
        throw new Error("Happy Cloud sent account usage without its provider.");
    return {
        providerId: answer.providerId,
        sampledAt: numberOrNull(answer.sampledAt),
        pool: poolRead(answer.pool),
        accounts: listOf(answer.accounts, accountRead),
    };
}

export function happyAgentCloudUsageApiCreate(request: HappyCloudRequest): HappyAgentCloudUsageApi {
    return {
        usageRead: async (connectionId) =>
            happyAgentCloudUsageRead(
                await request("GET", `v0/account-usage/${encodeURIComponent(connectionId)}`),
            ),
        usageRefresh: async (connectionId) =>
            happyAgentCloudUsageRead(
                await request(
                    "POST",
                    `v0/account-usage/${encodeURIComponent(connectionId)}/refresh`,
                    {},
                ),
            ),
    };
}
