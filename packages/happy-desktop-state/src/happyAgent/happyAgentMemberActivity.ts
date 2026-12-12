/** What a day, a person's whole window, or one provider's part of either came to. */
export interface HappyAgentMemberActivityCounts {
    readonly messages: number;
    readonly tokens: number;
}

/**
 * The provider key the server files messages under when it cannot tell which
 * provider they went to (backfilled history). It counts toward every total and
 * is never a provider of its own.
 */
export const HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR = "unknown";

/** One local day a person did anything, in all and per provider. */
export interface HappyAgentMemberActivityDay extends HappyAgentMemberActivityCounts {
    /** The local day, `YYYY-MM-DD`. */
    readonly date: string;
    /** Provider ID (`claude-code`, `codex`, a custom ID, or `unknown`), then that day's part. */
    readonly byVendor: ReadonlyMap<string, HappyAgentMemberActivityCounts>;
}

/** One person's activity over the window asked for. */
export interface HappyAgentMemberActivity {
    readonly userId: string;
    /**
     * Only the days with anything, oldest first; a day not listed had nothing.
     * A day may have tokens and no messages: an agent kept working on its own.
     */
    readonly daily: readonly HappyAgentMemberActivityDay[];
    readonly totals: HappyAgentMemberActivityCounts & {
        readonly chats: number;
        /** The providers the window used, the only ones it can be filtered by. */
        readonly byVendor: ReadonlyMap<string, HappyAgentMemberActivityCounts>;
    };
    /** Days in the window with at least one message. */
    readonly activeDays: number;
    /** When they last sent a message, in milliseconds; null if they never have. */
    readonly lastActiveAt: number | null;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/u;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function count(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function countsRead(value: unknown): HappyAgentMemberActivityCounts {
    const counts = recordOf(value);
    return { messages: count(counts?.messages), tokens: count(counts?.tokens) };
}

/** `{ providerId: { messages, tokens } }` as a map, leaving out providers with nothing. */
function vendorsRead(value: unknown): ReadonlyMap<string, HappyAgentMemberActivityCounts> {
    const vendors = new Map<string, HappyAgentMemberActivityCounts>();
    for (const [vendorId, counts] of Object.entries(recordOf(value) ?? {})) {
        const read = countsRead(counts);
        if (read.messages > 0 || read.tokens > 0) vendors.set(vendorId, read);
    }
    return vendors;
}

function dayRead(value: unknown): HappyAgentMemberActivityDay | undefined {
    const day = recordOf(value);
    if (!day || typeof day.date !== "string" || !DATE.test(day.date)) return undefined;
    return { date: day.date, ...countsRead(day), byVendor: vendorsRead(day.byVendor) };
}

function memberRead(value: unknown): HappyAgentMemberActivity | undefined {
    const member = recordOf(value);
    if (!member || typeof member.userId !== "string" || member.userId.length === 0)
        return undefined;
    const totals = recordOf(member.totals);
    return {
        userId: member.userId,
        daily: (Array.isArray(member.daily) ? member.daily : [])
            .flatMap((item: unknown) => {
                const day = dayRead(item);
                return day ? [day] : [];
            })
            .sort((left, right) => left.date.localeCompare(right.date)),
        totals: {
            ...countsRead(totals),
            chats: count(totals?.chats),
            byVendor: vendorsRead(totals?.byVendor),
        },
        activeDays: count(member.activeDays),
        lastActiveAt:
            typeof member.lastActiveAt === "number" && Number.isFinite(member.lastActiveAt)
                ? member.lastActiveAt
                : null,
    };
}

/**
 * `GET /v0/usage/members?days=&tz=` as the client models it: `{ members: [{
 * userId, daily: [{ date, messages, tokens, byVendor }], totals: { messages,
 * tokens, chats, byVendor }, activeDays, lastActiveAt }] }`, every `byVendor`
 * a `{ providerId: { messages, tokens } }` record. With `usage.view_server`
 * it lists everyone; without it, only the reader.
 */
export function happyAgentMemberActivityRead(
    answer: unknown,
): readonly HappyAgentMemberActivity[] | undefined {
    const body = recordOf(answer);
    if (!body || !Array.isArray(body.members)) return undefined;
    return body.members.flatMap((item: unknown) => {
        const member = memberRead(item);
        return member ? [member] : [];
    });
}
