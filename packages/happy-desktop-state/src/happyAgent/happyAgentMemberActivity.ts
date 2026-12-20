import { createStore } from "zustand/vanilla";
import type { UserError } from "../types.js";
import { happyAgentCloudTeamUsageAllowed } from "./happyAgentCloudTeamUsage.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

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

/**
 * How many days back Settings › Usage asks for: last month and this one, and
 * the days of the week last month starts in.
 */
export const HAPPY_AGENT_MEMBER_ACTIVITY_DAYS = 70;

export interface HappyAgentMemberActivitySnapshot {
    /** True until the first answer, so "no activity" is never claimed early. */
    readonly loading: boolean;
    /**
     * `team` when the reader holds `usage.view_server` and `members` is
     * everyone with activity; `self` when it is only the reader.
     */
    readonly scope: "team" | "self";
    /** Everyone with activity in the window, as the server listed them. */
    readonly members: readonly HappyAgentMemberActivity[];
    /** Why the last read failed; what was read before stays. */
    readonly error?: UserError;
}

/**
 * Settings › Usage on a Happy Cloud server that says `memberActivity`: what
 * each person did with agents, per day. It has no realtime channel, so it is
 * read when first followed and again every few seconds while followed, and
 * not at all otherwise.
 */
export interface HappyAgentMemberActivityStore {
    get(): HappyAgentMemberActivitySnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

const POLL_INTERVAL_MS = 10_000;

const LOADING: HappyAgentMemberActivitySnapshot = { loading: true, scope: "self", members: [] };

export function happyAgentMemberActivityStoreCreate(deps: {
    readonly request: HappyCloudRequest;
}): HappyAgentMemberActivityStore {
    const store = createStore<HappyAgentMemberActivitySnapshot>()(() => LOADING);
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = (): void => {
        if (disposed || listeners.size === 0 || timer !== undefined) return;
        timer = setTimeout(() => {
            timer = undefined;
            load();
        }, POLL_INTERVAL_MS);
    };

    const read = async (): Promise<HappyAgentMemberActivitySnapshot> => {
        // eslint-disable-next-line happy-i18n/no-fixed-locale -- reads the machine's time zone; nothing is formatted.
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const [answer, team] = await Promise.all([
            deps.request(
                "GET",
                `v0/usage/members?days=${String(HAPPY_AGENT_MEMBER_ACTIVITY_DAYS)}&tz=${encodeURIComponent(tz)}`,
            ),
            happyAgentCloudTeamUsageAllowed(deps.request),
        ]);
        const members = happyAgentMemberActivityRead(answer);
        if (members === undefined) throw new Error("The server's usage answer could not be read.");
        return { loading: false, scope: team ? "team" : "self", members };
    };

    function load(): void {
        if (disposed || reading || listeners.size === 0) return;
        reading = true;
        void read().then(
            (snapshot) => {
                reading = false;
                if (disposed) return;
                store.setState(snapshot, true);
                schedule();
            },
            (error: unknown) => {
                reading = false;
                if (disposed) return;
                store.setState({ loading: false, error: happyAgentUserError(error) });
                schedule();
            },
        );
    }

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            // Subscribing during React's commit never publishes synchronously.
            if (listeners.size === 1) queueMicrotask(load);
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0 && timer !== undefined) {
                    clearTimeout(timer);
                    timer = undefined;
                }
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            if (timer !== undefined) clearTimeout(timer);
            timer = undefined;
            listeners.clear();
        },
    };
}

/** Where member activity cannot be read: it shows nothing and never changes. */
export const happyAgentMemberActivityStoreNoop: HappyAgentMemberActivityStore = {
    get: () => LOADING,
    subscribe: () => () => undefined,
    [Symbol.dispose]: () => undefined,
};
