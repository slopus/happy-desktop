import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import { questFollowCreate, type QuestFollow } from "./questFollow.js";
import type { QuestHint, QuestPage } from "./questNodeRead.js";

const PAGE = 50;
/** The most pages one reread reads; what is held beyond them stays as it was read. */
const REREAD_PAGES = 5;
/** The most it reads to meet what is held, before starting over from what it read. */
const REREAD_MOST = 40;

/** A list the server answers in pages, newest first. */
export interface QuestList<T> {
    /** Until the first page is in. */
    readonly loading: boolean;
    readonly items: readonly T[];
    readonly hasMore: boolean;
    readonly loadingMore: boolean;
    /** Why the last read failed, until one succeeds; what was read stays. */
    readonly error: UserError | null;
    readonly offline: boolean;
    /** What it belongs to is not there for the reader any more. */
    readonly gone: boolean;
}

export const questListEmpty = <T>(): QuestList<T> => ({
    loading: true,
    items: [],
    hasMore: false,
    loadingMore: false,
    error: null,
    offline: false,
    gone: false,
});

export interface QuestPages<T> {
    get(): QuestList<T>;
    readonly follow: QuestFollow;
    olderLoad(): void;
    retry(): void;
    /** Puts what a write answered in its place, first when it is new. */
    put(item: T): void;
    remove(key: string): void;
    /** Drops what was read, for good when it is not the reader's to see any more. */
    forget(gone: boolean): void;
}

/** Pages of a list, and where the next older one starts. */
interface Reread<T> {
    readonly items: readonly T[];
    readonly next: string | null;
}

/** How far into `held` the pages read so far reach, counting what they have behind the last one held. */
function rereadReach<T>(
    held: ReadonlyMap<string, number>,
    items: readonly T[],
    keyOf: (item: T) => string,
): number {
    for (let behind = 1; behind <= items.length; behind += 1) {
        const item = items[items.length - behind];
        const at = item === undefined ? undefined : held.get(keyOf(item));
        if (at !== undefined) return at + behind;
    }
    return 0;
}

/**
 * The newest pages over what was held: those answered, and behind them every
 * older one read before, so news never takes away what the reader loaded.
 */
function rereadOver<T>(
    held: Reread<T>,
    read: Reread<T>,
    reach: number,
    keyOf: (item: T) => string,
): Reread<T> {
    if (read.next === null || reach === 0 || reach >= held.items.length) return read;
    const seen = new Set(read.items.map(keyOf));
    const older = held.items.slice(reach).filter((item) => !seen.has(keyOf(item)));
    return { items: [...read.items, ...older], next: held.next };
}

/**
 * One paged list, kept current while followed. A reread starts at the newest
 * and goes on until it meets what is held, or covers it, so something changed
 * or removed in its first pages shows so too. An answer older than one of the
 * reader's own writes is dropped.
 */
export function questPagesCreate<T>(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly access: QuestAccess;
    /** The quest it belongs to, once known. */
    readonly questId: () => string | null;
    readonly path: () => string;
    readonly query?: Readonly<Record<string, string>>;
    readonly read: (answer: unknown) => QuestPage<T> | undefined;
    readonly keyOf: (item: T) => string;
    readonly concerns: (hint: QuestHint) => boolean;
    readonly changed: () => void;
}): QuestPages<T> {
    let state = questListEmpty<T>();
    let next: string | null = null;
    /** Grows with every write of the reader's and every adopted reread. */
    let clock = 0;

    const set = (change: Partial<QuestList<T>>): void => {
        const merged = { ...state, ...change };
        if (
            (Object.keys(change) as (keyof QuestList<T>)[]).every(
                (key) => merged[key] === state[key],
            )
        )
            return;
        state = merged;
        deps.changed();
    };
    const kept = (items: readonly T[]): readonly T[] => {
        const held = new Map(state.items.map((item) => [deps.keyOf(item), item]));
        const merged = items.map((item) => {
            const before = held.get(deps.keyOf(item));
            return before !== undefined && deepEqual(before, item) ? before : item;
        });
        return merged.length === state.items.length &&
            merged.every((item, index) => item === state.items[index])
            ? state.items
            : merged;
    };
    const pageGet = async (before: string | null, signal: AbortSignal): Promise<QuestPage<T>> => {
        const query = new URLSearchParams({
            ...deps.query,
            limit: String(PAGE),
            ...(before === null ? {} : { before }),
        });
        const page = deps.read(
            await deps.request(
                "GET",
                `${deps.path()}?${query.toString()}`,
                undefined,
                undefined,
                signal,
            ),
        );
        if (!page) throw new UserError(t().quests.unreadable);
        return page;
    };

    const follow = questFollowCreate({
        sync: deps.sync,
        concerns: deps.concerns,
        connected: (connected) => set({ offline: !connected }),
        async read(signal) {
            const at = clock;
            const mark = deps.access.mark();
            const quest = deps.questId();
            const held = new Map(state.items.map((item, index) => [deps.keyOf(item), index]));
            const items: T[] = [];
            const seen = new Set<string>();
            let before: string | null = null;
            let reach = 0;
            try {
                // It goes on until it meets what is held, so no page between is missing.
                for (
                    let page = 0;
                    page < REREAD_PAGES || (reach === 0 && page < REREAD_MOST);
                    page += 1
                ) {
                    const answer: QuestPage<T> = await pageGet(before, signal);
                    for (const item of answer.items) {
                        if (seen.has(deps.keyOf(item))) continue;
                        seen.add(deps.keyOf(item));
                        items.push(item);
                    }
                    before = answer.next;
                    reach = rereadReach(held, items, deps.keyOf);
                    if (before === null || reach >= held.size) break;
                }
            } catch (error) {
                if (signal.aborted) return "done";
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    forget(true);
                    if (quest !== null) deps.access.check(quest);
                    return "done";
                }
                set({ loading: false, error: happyAgentUserError(error) });
                return "retry";
            }
            if (signal.aborted) return "done";
            if (quest !== null && !deps.access.adopts(quest, mark)) return "done";
            if (clock !== at) {
                follow.readSoon();
                return "done";
            }
            clock += 1;
            const reread = rereadOver(
                { items: state.items, next },
                { items, next: before },
                reach,
                deps.keyOf,
            );
            next = reread.next;
            set({
                loading: false,
                items: kept(reread.items),
                hasMore: next !== null,
                loadingMore: false,
                error: null,
                gone: false,
            });
            return "done";
        },
    });
    let older: AbortController | undefined;
    const forget = (gone: boolean): void => {
        clock += 1;
        next = null;
        older?.abort();
        older = undefined;
        set({ ...questListEmpty<T>(), loading: !gone, offline: state.offline, gone });
    };

    return {
        get: () => state,
        follow: {
            ...follow,
            stop() {
                older?.abort();
                older = undefined;
                follow.stop();
                if (state.loadingMore) state = { ...state, loadingMore: false };
            },
        },
        olderLoad() {
            const before = next;
            if (before === null || state.loadingMore || state.loading) return;
            const at = clock;
            const own = new AbortController();
            older = own;
            set({ loadingMore: true });
            void pageGet(before, own.signal)
                .then(
                    (page) => {
                        // A reread adopted meanwhile decides what follows what it holds.
                        if (own.signal.aborted || clock !== at) return;
                        const known = new Set(state.items.map(deps.keyOf));
                        next = page.next;
                        set({
                            items: [
                                ...state.items,
                                ...page.items.filter((item) => !known.has(deps.keyOf(item))),
                            ],
                            hasMore: next !== null,
                        });
                    },
                    (error: unknown) => {
                        if (!own.signal.aborted) set({ error: happyAgentUserError(error) });
                    },
                )
                .finally(() => {
                    if (older !== own) return;
                    older = undefined;
                    set({ loadingMore: false });
                });
        },
        retry() {
            if (state.error === null) return;
            if (state.items.length === 0) set({ loading: true, error: null });
            follow.readNow();
        },
        forget,
        put(item) {
            // Answered after the reader lost it: it is not shown any more.
            if (state.gone) return;
            clock += 1;
            const key = deps.keyOf(item);
            const at = state.items.findIndex((held) => deps.keyOf(held) === key);
            set({
                loading: false,
                items:
                    at < 0
                        ? [item, ...state.items]
                        : state.items.map((held, index) => (index === at ? item : held)),
            });
            follow.readSoon();
        },
        remove(key) {
            clock += 1;
            set({ items: state.items.filter((item) => deps.keyOf(item) !== key) });
            follow.readSoon();
        },
    };
}
