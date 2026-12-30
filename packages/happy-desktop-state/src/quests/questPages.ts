import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { questFollowCreate, type QuestFollow } from "./questFollow.js";
import type { QuestHint, QuestPage } from "./questNodeRead.js";

const PAGE = 50;
/** The most pages one reread reads to cover what is held. */
const REREAD_PAGES = 20;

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
}

/**
 * One paged list, kept current while followed. A reread covers as many pages
 * as are held, so something changed or removed further down shows so too, and
 * an answer older than one of the reader's own writes is dropped.
 */
export function questPagesCreate<T>(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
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
            const want = Math.max(state.items.length, 1);
            const items: T[] = [];
            const seen = new Set<string>();
            let before: string | null = null;
            try {
                for (let page = 0; page < REREAD_PAGES; page += 1) {
                    const answer: QuestPage<T> = await pageGet(before, signal);
                    for (const item of answer.items) {
                        if (seen.has(deps.keyOf(item))) continue;
                        seen.add(deps.keyOf(item));
                        items.push(item);
                    }
                    before = answer.next;
                    if (before === null || items.length >= want) break;
                }
            } catch (error) {
                if (signal.aborted) return "done";
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    set({ loading: false, gone: true, error: null });
                    return "done";
                }
                set({ loading: false, error: happyAgentUserError(error) });
                return "retry";
            }
            if (signal.aborted) return "done";
            if (clock !== at) {
                follow.readSoon();
                return "done";
            }
            clock += 1;
            next = before;
            set({
                loading: false,
                items: kept(items),
                hasMore: next !== null,
                loadingMore: false,
                error: null,
                gone: false,
            });
            return "done";
        },
    });
    let older: AbortController | undefined;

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
        put(item) {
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
