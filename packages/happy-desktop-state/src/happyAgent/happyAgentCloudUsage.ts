import { t } from "happy-desktop-i18n";
import { UserError } from "../types.js";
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

/** One banked reset of an account's limits, given by its vendor and used once. */
export interface HappyAgentCloudUsageResetCredit {
    readonly id: string;
    /** The vendor's name for it, when it has one. */
    readonly title: string | null;
    readonly grantedAt: number | null;
    /** When it is lost unused; null where the vendor did not say. */
    readonly expiresAt: number | null;
}

/** The resets an account has banked, as its vendor last reported them. */
export interface HappyAgentCloudUsageResets {
    /** How many may be used now; may exceed the credits listed. */
    readonly available: number;
    /** Soonest to expire first. */
    readonly credits: readonly HappyAgentCloudUsageResetCredit[];
    readonly checkedAt: number | null;
}

/** What using a reset came to. */
export type HappyAgentCloudUsageResetOutcome =
    | "reset"
    | "nothing_to_reset"
    | "no_credit"
    | "already_redeemed";

/** One credential of a connection, as the vendor last reported it. */
export interface HappyAgentCloudUsageAccount {
    /** The credential's ID, as `/v0/cloud/providers` lists it. */
    readonly id: string;
    readonly label: string;
    /** The account's address at its vendor; null where unknown, or the server does not say. */
    readonly email: string | null;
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
    /** Null where the vendor has none, they were never read, or the server does not say. */
    readonly resets: HappyAgentCloudUsageResets | null;
    /** Whether this reader may use one of its resets now. */
    readonly canReset: boolean;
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

/** One press of "Use reset": the same `requestId` on every retry, so it spends at most one. */
export interface HappyAgentCloudUsageResetInput {
    readonly vendor: string;
    readonly credentialId: string;
    readonly requestId: string;
    /** The credit to use; the vendor's choice when absent. */
    readonly creditId?: string;
}

/** What using a reset came to, and the connection's summary after it. */
export interface HappyAgentCloudUsageResetAnswer {
    readonly outcome: HappyAgentCloudUsageResetOutcome;
    readonly usage: HappyAgentCloudUsage;
}

/** Happy Cloud's account usage route for one connection. */
export interface HappyAgentCloudUsageApi {
    usageRead(connectionId: string): Promise<HappyAgentCloudUsage>;
    /**
     * Has the server read every subscription account of the connection from
     * its vendor again, and answers the summary that follows.
     */
    usageRefresh(connectionId: string): Promise<HappyAgentCloudUsage>;
    /** Uses one of an account's banked resets, which cannot be taken back. */
    usageReset(
        connectionId: string,
        input: HappyAgentCloudUsageResetInput,
    ): Promise<HappyAgentCloudUsageResetAnswer>;
}

const WINDOWS: ReadonlySet<string> = new Set(["fiveHour", "weekly", "monthly", "fableWeekly"]);
const RESET_OUTCOMES: ReadonlySet<string> = new Set([
    "reset",
    "nothing_to_reset",
    "no_credit",
    "already_redeemed",
]);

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

function resetCreditRead(value: unknown): HappyAgentCloudUsageResetCredit | undefined {
    const entry = recordOf(value);
    if (!entry || typeof entry.id !== "string") return undefined;
    return {
        id: entry.id,
        title: typeof entry.title === "string" && entry.title !== "" ? entry.title : null,
        grantedAt: numberOrNull(entry.grantedAt),
        expiresAt: numberOrNull(entry.expiresAt),
    };
}

function resetsRead(value: unknown): HappyAgentCloudUsageResets | null {
    const entry = recordOf(value);
    const available = numberOf(entry?.available);
    if (!entry || available === undefined) return null;
    return {
        available,
        credits: listOf(entry.credits, resetCreditRead),
        checkedAt: numberOrNull(entry.checkedAt),
    };
}

function accountRead(value: unknown): HappyAgentCloudUsageAccount | undefined {
    const entry = recordOf(value);
    if (!entry || typeof entry.id !== "string") return undefined;
    return {
        id: entry.id,
        label: typeof entry.label === "string" ? entry.label : entry.id,
        email: typeof entry.email === "string" && entry.email !== "" ? entry.email : null,
        vendor: typeof entry.vendor === "string" ? entry.vendor : "",
        plan: typeof entry.plan === "string" && entry.plan !== "" ? entry.plan : null,
        active: entry.active === true,
        metered: entry.metered === true,
        utilization: numberOrNull(entry.utilization),
        windows: listOf(entry.windows, windowRead),
        sampledAt: numberOrNull(entry.sampledAt),
        resets: resetsRead(entry.resets),
        canReset: entry.canReset === true,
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

function resetAnswerRead(value: unknown): HappyAgentCloudUsageResetAnswer {
    const answer = recordOf(value);
    const outcome = answer?.outcome;
    // An answer this client cannot read says nothing about whether a reset was spent.
    if (
        typeof outcome !== "string" ||
        !RESET_OUTCOMES.has(outcome) ||
        typeof recordOf(answer?.usage)?.providerId !== "string"
    )
        throw new UserError(t().desktop.cloudProviders.resetUnconfirmed);
    return {
        outcome: outcome as HappyAgentCloudUsageResetOutcome,
        usage: happyAgentCloudUsageRead(answer?.usage),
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
        usageReset: async (connectionId, { vendor, credentialId, requestId, creditId }) =>
            resetAnswerRead(
                await request(
                    "POST",
                    `v0/account-usage/${encodeURIComponent(connectionId)}/accounts/${encodeURIComponent(vendor)}/${encodeURIComponent(credentialId)}/reset`,
                    { requestId, ...(creditId === undefined ? {} : { creditId }) },
                ),
            ),
    };
}
