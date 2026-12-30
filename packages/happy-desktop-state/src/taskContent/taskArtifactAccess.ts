import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { questFollowCreate } from "../quests/questFollow.js";
import { questWireOf } from "../quests/questNodeRead.js";
import type { HappyAgentViewersActivity } from "../viewers/viewersStore.js";

/** The most artifacts one request asks about. */
const ASKED_MOST = 100;
/** How long what is on screen and in no quest may go unasked. */
const LOOSE_MS = 5_000;
/** How long what just came on screen waits for the rest of it. */
const SETTLE_MS = 250;
/** The most artifacts remembered as gone, by their IDs alone. */
const LOST_MOST = 200;

/** By agent ID, what a task's artifact is called now, or null for one the reader may not read. */
export type TaskArtifactVerdicts = ReadonlyMap<string, string | null>;

/** One store that holds names of artifacts that tasks hold. */
export interface TaskArtifactHolder {
    /** The agents of the artifacts it holds. */
    held?(): Iterable<string>;
    /**
     * Agents it holds the names of without knowing what their tasks hold. Each
     * is asked about once, together with the rest that came with it, and is
     * held like the others from then on when it is an artifact.
     */
    named?(): Iterable<string>;
    /** Those held that are on screen and that no news of a quest may tell of. */
    loose?(): Iterable<string>;
    /** Told of everything asked about, its own or not. Nothing of what is null may stay. */
    judged(verdicts: TaskArtifactVerdicts): void;
    /** Some that had gone are the reader's to read again. */
    returned?(agentIds: ReadonlySet<string>): void;
}

/**
 * Whether the reader may still read the artifacts of tasks whose names this
 * connection holds. A task can stop being theirs to read while the quest that
 * names it, or the page it is on, stays. Every store that holds such a name
 * holds it here, and all of them let go of it in the same moment.
 *
 * All of them are asked about together, in one request for up to a hundred:
 * when a quest's news says access may have changed, and after a gap in the
 * news. What is on screen without any quest naming it has no news: that alone
 * is asked about when it comes on screen, when the reader returns to the
 * window, and every few seconds while it stays. A request that failed says
 * nothing, and lets go of nothing.
 */
export interface TaskArtifactAccess {
    /** Follows the connection from the first store shown until the end. */
    start(): void;
    hold(holder: TaskArtifactHolder): () => void;
    /** What a holder has on screen, or what it names, may have changed. */
    changed(): void;
    /** Asks about these now, and answers those that are gone. Rejects without an answer. */
    check(agentIds: Iterable<string>): Promise<ReadonlySet<string>>;
    /** The task of these agents is not the reader's any more: every holder lets go, whatever the task was. */
    lost(agentIds: readonly string[]): void;
    /** Now, for `goneSince` once the answer to a request that starts now is here. */
    mark(): number;
    /** Which of the artifacts an answer names went while it was on its way. */
    goneSince(mark: number, agentIds: Iterable<string>): ReadonlySet<string>;
    [Symbol.dispose](): void;
}

/** The names a server gives, by agent; undefined when it gives no list. */
function titlesRead(answer: unknown): ReadonlyMap<string, string> | undefined {
    const listed = questWireOf(answer)?.taskArtifacts;
    if (!Array.isArray(listed)) return undefined;
    const titles = new Map<string, string>();
    for (const item of listed) {
        const wire = questWireOf(item);
        const agentId = questWireOf(wire?.taskArtifact)?.agentId;
        if (typeof agentId === "string")
            titles.set(agentId, typeof wire?.title === "string" ? wire.title : "");
    }
    return titles;
}

export function taskArtifactAccessCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** Whether the reader is at this window; always, when nothing says. */
    readonly activity?: HappyAgentViewersActivity;
}): TaskArtifactAccess {
    const life = new AbortController();
    const holders = new Set<TaskArtifactHolder>();
    /** When each that is gone was let go of. */
    const lostAt = new Map<string, number>();
    let clock = 0;
    /** When something last said that access may have changed. */
    let doubtedAt = 0;
    /** Nothing held has been asked about since. */
    let doubted = false;
    /** A server that does not answer this, until the connection starts over. */
    let unsupported = false;
    let connected = true;
    let bootstrapped = false;
    /** Of the agents merely named, whether each one's task is an artifact. */
    const kinds = new Map<string, boolean>();

    const union = (part: "held" | "named" | "loose"): Set<string> => {
        const ids = new Set<string>();
        for (const holder of holders) for (const id of holder[part]?.() ?? []) ids.add(id);
        return ids;
    };
    const returned = (ids: ReadonlySet<string>): void => {
        for (const holder of [...holders]) holder.returned?.(ids);
    };
    const adopt = (
        asked: readonly string[],
        titles: ReadonlyMap<string, string>,
        sure: ReadonlySet<string>,
    ): ReadonlySet<string> => {
        const verdicts = new Map<string, string | null>();
        const back = new Set<string>();
        const gone = new Set<string>();
        for (const id of asked) {
            const title = titles.get(id);
            if (title !== undefined) {
                kinds.set(id, true);
                verdicts.set(id, title);
                if (lostAt.delete(id)) back.add(id);
            } else if (sure.has(id) || kinds.get(id) === true) {
                verdicts.set(id, null);
                gone.add(id);
                if (!lostAt.has(id)) lostAt.set(id, (clock += 1));
            } else kinds.set(id, false);
        }
        for (const id of lostAt.keys()) {
            if (lostAt.size <= LOST_MOST) break;
            lostAt.delete(id);
        }
        for (const holder of [...holders]) holder.judged(verdicts);
        if (back.size > 0) returned(back);
        return gone;
    };
    /** Those named that are artifacts, or are yet to be asked about. */
    const named = (): Set<string> =>
        new Set([...union("named")].filter((id) => kinds.get(id) !== false));
    const unasked = (): Set<string> => new Set([...union("named")].filter((id) => !kinds.has(id)));
    /** `sure` are known to be artifacts, so one left out of the answer is gone. */
    const ask = async (
        ids: ReadonlySet<string>,
        sure: ReadonlySet<string>,
    ): Promise<ReadonlySet<string>> => {
        const all = [...ids];
        const gone = new Set<string>();
        for (let from = 0; from < all.length; from += ASKED_MOST) {
            const asked = all.slice(from, from + ASKED_MOST);
            const titles = titlesRead(
                await deps.request(
                    "GET",
                    `v0/task-artifacts?agentIds=${asked.map(encodeURIComponent).join(",")}`,
                    undefined,
                    undefined,
                    life.signal,
                ),
            );
            life.signal.throwIfAborted();
            if (!titles) throw new Error("The server named no artifacts.");
            for (const id of adopt(asked, titles, sure)) gone.add(id);
        }
        return gone;
    };
    const unknownRoute = (error: unknown): boolean =>
        error instanceof HappyCloudRequestRefusal && [404, 405, 501].includes(error.status);

    const doubt = (): void => {
        doubtedAt = clock += 1;
        doubted = true;
    };
    const follow = questFollowCreate({
        sync: deps.sync,
        reset() {
            // Nothing was missed before the first of them.
            if (bootstrapped) doubt();
            bootstrapped = true;
            unsupported = false;
            changed();
        },
        connected(now) {
            connected = now;
        },
        concerns(hint) {
            if (hint.parts !== null && !hint.parts.has("access")) return false;
            doubt();
            return true;
        },
        async read() {
            if (unsupported || !doubted) return "done";
            doubted = false;
            const sure = union("held");
            // Those gone are asked about too, as access may have been given back.
            for (const id of lostAt.keys()) sure.add(id);
            try {
                await ask(new Set([...sure, ...named()]), sure);
                return "done";
            } catch (error) {
                unsupported = unknownRoute(error);
                doubted = !unsupported;
                return unsupported ? "done" : "retry";
            }
        },
    });

    /* ---- What no news tells of -------------------------------------------- */

    const present = (): boolean => deps.activity?.active() ?? true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let due = 0;
    let asking = false;
    let asked: ReadonlySet<string> = new Set();
    let activityStop: (() => void) | undefined;
    const looseIn = (ms: number): void => {
        if (life.signal.aborted || asking || (timer !== undefined && due <= Date.now() + ms))
            return;
        clearTimeout(timer);
        due = Date.now() + ms;
        timer = setTimeout(looseAsk, ms);
    };
    const looseAsk = (): void => {
        timer = undefined;
        // The reader's return starts what is on screen again, and so does the next thing shown.
        const loose = present() ? union("loose") : new Set<string>();
        const ids = new Set([...loose, ...unasked()]);
        if (ids.size === 0 || unsupported) return;
        if (!connected) {
            looseIn(LOOSE_MS);
            return;
        }
        asked = loose;
        asking = true;
        let failed = false;
        void ask(ids, loose)
            .catch((error: unknown) => {
                unsupported = unknownRoute(error);
                failed = true;
            })
            .finally(() => {
                asking = false;
                if (failed && unasked().size > 0) looseIn(LOOSE_MS);
                else changed();
            });
    };
    const changed = (): void => {
        if (life.signal.aborted || unsupported || asking) return;
        const loose = present() ? union("loose") : new Set<string>();
        const fresh = unasked().size > 0 || [...loose].some((id) => !asked.has(id));
        if (!fresh && loose.size === 0) return;
        start();
        looseIn(fresh ? SETTLE_MS : LOOSE_MS);
    };
    const start = (): void => {
        if (life.signal.aborted) return;
        follow.start();
        activityStop ??= deps.activity?.subscribe(() => {
            if (!present()) return;
            asked = new Set();
            changed();
        });
    };

    return {
        start,
        hold(holder) {
            holders.add(holder);
            return () => holders.delete(holder);
        },
        changed,
        async check(agentIds) {
            const ids = new Set(agentIds);
            if (ids.size === 0 || unsupported) return new Set();
            try {
                return await ask(ids, ids);
            } catch (error) {
                unsupported = unknownRoute(error);
                throw error;
            }
        },
        lost(agentIds) {
            if (life.signal.aborted || agentIds.length === 0) return;
            adopt(agentIds, new Map(), new Set(agentIds));
        },
        mark: () => clock,
        goneSince(mark, agentIds) {
            const gone = new Set<string>();
            const back = new Set<string>();
            for (const id of agentIds) {
                const at = lostAt.get(id);
                if (at !== undefined && at > mark) gone.add(id);
                else {
                    // Asked for since it went, and answered: the reader may read it again.
                    if (lostAt.delete(id)) back.add(id);
                    // Asked for before access changed, and in nobody's hands when that was looked into.
                    if (mark < doubtedAt) {
                        doubted = true;
                        follow.readSoon();
                    }
                }
            }
            if (back.size > 0) queueMicrotask(() => life.signal.aborted || returned(back));
            return gone;
        },
        [Symbol.dispose]() {
            life.abort();
            clearTimeout(timer);
            follow.stop();
            activityStop?.();
            holders.clear();
        },
    };
}

/**
 * For a store that reads names one by one: which went after a read of them
 * started, so its answer, written before that, does not bring one back.
 */
export function taskArtifactLossesCreate(): {
    /** Now, for `since` once the answer to a read that starts now is here. */
    mark(): number;
    lost(agentId: string): void;
    since(mark: number, agentId: string): boolean;
} {
    let clock = 0;
    const lostAt = new Map<string, number>();
    return {
        mark: () => clock,
        lost(agentId) {
            lostAt.delete(agentId);
            lostAt.set(agentId, (clock += 1));
            for (const id of lostAt.keys()) {
                if (lostAt.size <= LOST_MOST) break;
                lostAt.delete(id);
            }
        },
        since: (mark, agentId) => (lostAt.get(agentId) ?? 0) > mark,
    };
}

/** Which of these the server's answer says are gone. */
export const taskArtifactsGone = (verdicts: TaskArtifactVerdicts): readonly string[] =>
    [...verdicts].flatMap(([agentId, title]) => (title === null ? [agentId] : []));

/**
 * A list of named artifacts as the server's answer leaves it: without those
 * gone, and each of the rest by its current name. The very same list when
 * nothing about it changed.
 */
export function taskArtifactsJudged<
    T extends {
        readonly kind: "catalog" | "task";
        readonly artifactId: string;
        readonly title: string;
    },
>(list: readonly T[], verdicts: TaskArtifactVerdicts): readonly T[] {
    let changed = false;
    const kept = list.flatMap((one) => {
        const title = one.kind === "task" ? verdicts.get(one.artifactId) : undefined;
        if (title === undefined || title === "" || title === one.title) return [one];
        changed = true;
        return title === null ? [] : [{ ...one, title }];
    });
    return changed ? kept : list;
}

/** The agents of those that are tasks' artifacts. */
export const taskArtifactAgents = (
    list: readonly { readonly kind: "catalog" | "task"; readonly artifactId: string }[],
): readonly string[] => list.flatMap((one) => (one.kind === "task" ? [one.artifactId] : []));
