import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    taskArtifactsNone,
    type TaskArtifactAccess,
    type TaskArtifactVerdicts,
} from "../taskContent/taskArtifactAccess.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import { questFollowCreate, type QuestFollow } from "./questFollow.js";
import type { QuestHint, QuestPage } from "./questNodeRead.js";

const PAGE = 50;
/** The most it reads to meet what is held, before starting over from what it read. */
const REREAD_MOST = 40;
/**
 * The most one request answers. A reread is one of these, whatever is held:
 * what is held beyond it stays as it was read.
 */
const PAGE_MOST = 200;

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
    /** Reads all that is held again, from now on: what was asked for before does not count. */
    reread(): void;
    /** Puts what a write answered in its place, first when it is new. `mark` is from before it was sent. */
    put(item: T, mark: number): void;
    remove(key: string): void;
    /** Drops what was read, for good when it is not the reader's to see any more. */
    forget(gone: boolean): void;
    /** How many reads have started, to tell whether one started after something else. */
    started(): number;
    /** The agents of the task artifacts in it, on every page. */
    artifacts(): Iterable<string>;
    /** Lets go of the artifacts that are gone, on every page, and names the others as they are now. */
    judged(verdicts: TaskArtifactVerdicts): void;
    /** Takes these out until they are `returned`. */
    withheld(agentIds: ReadonlySet<string>): void;
    /** Reads the whole list again if one of these had been taken out of it. */
    returned(agentIds: ReadonlySet<string>): void;
}

/** Pages of a list, and where the next older one starts. */
interface Reread<T> {
    readonly items: readonly T[];
    readonly next: string | null;
}

/** The task artifacts the items of a list name. */
export interface QuestPagesArtifacts<T> {
    readonly access: TaskArtifactAccess;
    readonly of: (item: T) => readonly string[];
    /** The item without what is gone, the very same one when nothing is, or null when nothing of it is left. */
    readonly judged: (item: T, verdicts: TaskArtifactVerdicts) => T | null;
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
 * and goes on until it meets what is held, so something changed or removed
 * among its newest shows so too. An answer older than one of the
 * reader's own writes is dropped. What of it names an artifact the reader may
 * not read any more goes from every page, without reading them.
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
    /** Whether a hint may be about any page, not only what is new. */
    readonly whole?: (hint: QuestHint) => boolean;
    readonly artifacts?: QuestPagesArtifacts<T>;
    /** One read is adopted, the `started`th. */
    readonly adopted?: (started: number) => void;
    readonly changed: () => void;
}): QuestPages<T> {
    let state = questListEmpty<T>();
    let next: string | null = null;
    /** Grows with every write of the reader's and every adopted reread. */
    let clock = 0;
    let started = 0;
    /** The next read goes through all that is held. */
    let whole = false;
    /** The artifacts taken out of the list, by the agents that hold them. */
    const missing = new Set<string>();
    const { artifacts } = deps;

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
    const itemsJudged = (items: readonly T[], verdicts: TaskArtifactVerdicts): readonly T[] => {
        if (!artifacts) return items;
        let changed = false;
        const left = items.flatMap((item) => {
            const one = artifacts.judged(item, verdicts);
            if (one === item) return [item];
            changed = true;
            for (const id of artifacts.of(item)) if (verdicts.get(id) === null) missing.add(id);
            return one === null ? [] : [one];
        });
        return changed ? left : items;
    };
    /** What an answer holds, less the artifacts that went while it was on its way. */
    const itemsRead = (items: readonly T[], mark: number): readonly T[] => {
        if (!artifacts) return items;
        const gone = artifacts.access.goneSince(mark, items.flatMap(artifacts.of));
        return gone.size === 0 ? items : itemsJudged(items, taskArtifactsNone(gone));
    };
    const artifactsMark = (): number => artifacts?.access.mark() ?? 0;
    const pageGet = async (
        before: string | null,
        signal: AbortSignal,
        limit = PAGE,
    ): Promise<QuestPage<T>> => {
        const query = new URLSearchParams({
            ...deps.query,
            limit: String(limit),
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
        concerns(hint) {
            const concerned = deps.concerns(hint);
            if (concerned && (hint.questId === null || deps.whole?.(hint))) whole = true;
            return concerned;
        },
        connected: (connected) => set({ offline: !connected }),
        async read(signal) {
            const at = clock;
            const mark = deps.access.mark();
            const artifactsAt = artifactsMark();
            const own = (started += 1);
            const quest = deps.questId();
            const held = new Map(state.items.map((item, index) => [deps.keyOf(item), index]));
            const items: T[] = [];
            const seen = new Set<string>();
            const through = whole && held.size > 0;
            whole = false;
            const pageMost = through ? Math.ceil(held.size / PAGE_MOST) + 1 : 1;
            let before: string | null = null;
            let reach = 0;
            try {
                // It goes on until it meets what is held, so no page between is missing.
                for (
                    let page = 0;
                    page < pageMost || (reach === 0 && page < REREAD_MOST);
                    page += 1
                ) {
                    const answer: QuestPage<T> = await pageGet(
                        before,
                        signal,
                        Math.min(PAGE_MOST, Math.max(PAGE, held.size - items.length)),
                    );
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
                whole ||= through;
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
                whole ||= through;
                follow.readSoon();
                return "done";
            }
            clock += 1;
            const read = { items: itemsRead(items, artifactsAt), next: before };
            const reread = through
                ? read
                : rereadOver({ items: state.items, next }, read, reach, deps.keyOf);
            next = reread.next;
            set({
                loading: false,
                items: kept(reread.items),
                hasMore: next !== null,
                loadingMore: false,
                error: null,
                gone: false,
            });
            deps.adopted?.(own);
            return "done";
        },
    });
    let older: AbortController | undefined;
    const forget = (gone: boolean): void => {
        clock += 1;
        next = null;
        whole = false;
        missing.clear();
        older?.abort();
        older = undefined;
        set({ ...questListEmpty<T>(), loading: !gone, offline: state.offline, gone });
    };

    const olderLoad = (): void => {
        const before = next;
        if (before === null || state.loadingMore || state.loading) return;
        const at = clock;
        const artifactsAt = artifactsMark();
        const own = new AbortController();
        let late = false;
        older = own;
        set({ loadingMore: true });
        void pageGet(before, own.signal)
            .then(
                (page) => {
                    if (own.signal.aborted) return;
                    // A reread adopted meanwhile decides what follows what it holds.
                    late = clock !== at;
                    if (late) return;
                    const known = new Set(state.items.map(deps.keyOf));
                    next = page.next;
                    set({
                        items: [
                            ...state.items,
                            ...itemsRead(page.items, artifactsAt).filter(
                                (item) => !known.has(deps.keyOf(item)),
                            ),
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
                if (late) olderLoad();
            });
    };

    const judged = (verdicts: TaskArtifactVerdicts): void => {
        const items = itemsJudged(state.items, verdicts);
        if (items === state.items) return;
        // A read on its way goes by where the others were.
        if (items.length !== state.items.length) clock += 1;
        set({ items });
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
        olderLoad,
        retry() {
            if (state.error === null) return;
            if (state.items.length === 0) set({ loading: true, error: null });
            follow.readNow();
        },
        reread() {
            clock += 1;
            whole = true;
            follow.readNow();
        },
        forget,
        started: () => started,
        artifacts: () => (artifacts ? state.items.flatMap(artifacts.of) : []),
        judged,
        withheld: (agentIds) => judged(taskArtifactsNone(agentIds)),
        returned(agentIds) {
            let some = false;
            for (const id of agentIds) if (missing.delete(id)) some = true;
            if (!some) return;
            whole = true;
            follow.readSoon();
        },
        put(answered, mark) {
            const [item] = itemsRead([answered], mark);
            // Answered after the reader lost it: it is not shown any more.
            if (state.gone || item === undefined) return;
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
