import { t } from "happy-desktop-i18n";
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
/** The same while the window is not the one in use, and may be in sight all the same. */
const AWAY_MS = 15_000;
/** How long what just came on screen waits for the rest of it. */
const SETTLE_MS = 250;
/** The same once the server has given no answer for `UNSURE_MS`. */
const LOOSE_FAILED_MS = 30_000;
/**
 * How long a name stays once something said that access may have changed, or
 * once a request about it failed, and no answer has come since. After that it
 * is hidden until one does.
 */
const UNSURE_MS = 60_000;
/** The most artifacts remembered as gone, by their IDs alone. */
const LOST_MOST = 200;

/** By agent ID, what a task's artifact is called now, or null for one the reader may not read. */
export type TaskArtifactVerdicts = ReadonlyMap<string, string | null>;

/**
 * Why a name is hidden while it may still be the reader's to read: the server
 * gives no answer, or it has tasks' artifacts turned off and none may show.
 */
export type TaskArtifactWithheld = "unconfirmed" | "off";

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
    /**
     * No name of these may show for now, for `why`. It keeps their IDs, and
     * all the reader wrote, until `judged` names them again or says that they
     * are gone. A holder with a route of its own may ask that instead, and
     * hides only what it does not confirm. It may be told of one twice.
     */
    withheld(agentIds: ReadonlySet<string>, why: TaskArtifactWithheld): void;
    /** Some that had gone are the reader's to read again. */
    returned?(agentIds: ReadonlySet<string>): void;
}

type TaskArtifactRouteState = "on" | "off" | "absent";

/** Whether a server tells which artifacts of tasks the reader may read. */
export interface TaskArtifactRoute {
    /**
     * `absent` on a server made before it: nothing is asked, and nothing is
     * hidden. `off` while the server has tasks' artifacts turned off: none of
     * them shows. Undefined while that is being read: as it was before.
     */
    get(): TaskArtifactRouteState | undefined;
    subscribe(listener: () => void): () => void;
    /** The server answered as if it were not there: `get` may be out of date. */
    check(): void;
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
 * window, and every few seconds while it stays.
 *
 * A request that failed, whatever the reason, says nothing and lets go of
 * nothing. It is made again, later each time, and at once with the next news,
 * a change of the server's config, or a new connection. What no answer has
 * confirmed for a minute is hidden until one does.
 */
export interface TaskArtifactAccess {
    /** Follows the connection from the first store shown until the end. */
    start(): void;
    hold(holder: TaskArtifactHolder): () => void;
    /** What a holder has on screen, or what it names, may have changed. */
    changed(): void;
    /**
     * Asks about these now, and answers those that are gone. Rejects without
     * an answer, and while tasks' artifacts are turned off.
     */
    check(agentIds: Iterable<string>): Promise<ReadonlySet<string>>;
    /** The task of these agents is not the reader's any more: every holder lets go, whatever the task was. */
    lost(agentIds: readonly string[]): void;
    /** Now, for `goneSince` once the answer to a request that starts now is here. */
    mark(): number;
    /**
     * Which of the artifacts an answer names may not show: those that went
     * while it was on its way, and those it is too old to speak for. The
     * latter are asked about, and come back with `returned`.
     */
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

/** Whether a refusal says that the server has no such route now. */
const taskArtifactRouteMissing = (error: unknown): boolean =>
    error instanceof HappyCloudRequestRefusal && [404, 405, 501].includes(error.status);

/** Forgets the oldest losses beyond the most kept, and answers when the last one forgotten was. */
function lossesTrim(lostAt: Map<string, number>, forgottenAt: number): number {
    let last = forgottenAt;
    for (const [id, at] of lostAt) {
        if (lostAt.size <= LOST_MOST) break;
        lostAt.delete(id);
        last = Math.max(last, at);
    }
    return last;
}

/** Runs `end` once `UNSURE_MS` have passed since the first `start` after a `stop`. */
function deadlineCreate(end: () => void): { start(): void; stop(): void } {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = (): void => {
        if (timer !== undefined) return;
        const due = Date.now() + UNSURE_MS;
        timer = setTimeout(() => {
            timer = undefined;
            // The computer slept, and nothing could be asked meanwhile.
            if (Date.now() - due > UNSURE_MS) start();
            else end();
        }, UNSURE_MS);
    };
    return {
        start,
        stop() {
            clearTimeout(timer);
            timer = undefined;
        },
    };
}

export function taskArtifactAccessCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** Whether the server can be asked; always, when nothing says. */
    readonly route?: TaskArtifactRoute;
    /** Whether the reader is at this window; always, when nothing says. */
    readonly activity?: HappyAgentViewersActivity;
}): TaskArtifactAccess {
    const life = new AbortController();
    const holders = new Set<TaskArtifactHolder>();
    /** When each that is gone was let go of. */
    const lostAt = new Map<string, number>();
    /** When the last of those forgotten was let go of: an answer older than this may name one. */
    let forgottenAt = 0;
    /** Those hidden until somebody can say about them. */
    const withheld = new Set<string>();
    let clock = 0;
    /** When something last said that access may have changed. */
    let doubtedAt = 0;
    /** Nothing held has been asked about since. */
    let doubted = false;
    /** Named since then in an answer of any route, each of which names only what the reader may read. */
    const proved = new Set<string>();
    let route: TaskArtifactRouteState = "on";
    /** What the config says next was asked for here. */
    let routeChecking = false;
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
    /** Hides these until the server confirms them. */
    const withhold = (ids: ReadonlySet<string>): void => {
        if (ids.size === 0) return;
        for (const id of ids) withheld.add(id);
        const why = route === "off" ? "off" : "unconfirmed";
        for (const holder of [...holders]) holder.withheld(ids, why);
    };
    const withholdNew = (ids: Iterable<string>): void =>
        withhold(new Set([...ids].filter((id) => !withheld.has(id))));
    /** `mark` is from before they were asked about. */
    const adopt = (
        asked: readonly string[],
        titles: ReadonlyMap<string, string>,
        sure: ReadonlySet<string>,
        mark: number,
    ): { readonly gone: ReadonlySet<string>; readonly unsure: boolean } => {
        let unsure = false;
        const verdicts = new Map<string, string | null>();
        const back = new Set<string>();
        const gone = new Set<string>();
        for (const id of asked) {
            const title = titles.get(id);
            const lost = lostAt.get(id);
            if (title !== undefined) {
                kinds.set(id, true);
                // Written before it went, or before something forgotten did.
                if ((lost ?? 0) > mark || (lost === undefined && mark < forgottenAt)) {
                    if (lost === undefined) unsure = true;
                    else gone.add(id);
                    askAgain();
                    continue;
                }
                if (mark >= doubtedAt) proved.add(id);
                verdicts.set(id, title);
                if (lostAt.delete(id)) back.add(id);
                if (withheld.delete(id)) back.add(id);
            } else if (sure.has(id) || kinds.get(id) === true) {
                verdicts.set(id, null);
                gone.add(id);
                withheld.delete(id);
                if (lost === undefined) lostAt.set(id, (clock += 1));
            } else {
                kinds.set(id, false);
                if (withheld.delete(id)) back.add(id);
            }
        }
        forgottenAt = lossesTrim(lostAt, forgottenAt);
        for (const holder of [...holders]) holder.judged(verdicts);
        if (back.size > 0) returned(back);
        return { gone, unsure };
    };
    /** Those named that are artifacts, or are yet to be asked about. */
    const named = (): Set<string> =>
        new Set([...union("named")].filter((id) => kinds.get(id) !== false));
    const unasked = (): Set<string> => new Set([...union("named")].filter((id) => !kinds.has(id)));
    /**
     * `sure` are known to be artifacts, so one left out of the answer is gone.
     * `unsure` says that the answer is too old to speak for all of them.
     */
    const ask = async (
        ids: ReadonlySet<string>,
        sure: ReadonlySet<string>,
    ): Promise<{ readonly gone: ReadonlySet<string>; readonly unsure: boolean }> => {
        const all = [...ids];
        const gone = new Set<string>();
        let unsure = false;
        for (let from = 0; from < all.length; from += ASKED_MOST) {
            const asked = all.slice(from, from + ASKED_MOST);
            const mark = clock;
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
            // Turned off while it was on its way: it confirms nothing any more.
            routeLook();
            if (route === "off") throw new Error("Tasks' artifacts are turned off.");
            const answer = adopt(asked, titles, sure, mark);
            for (const id of answer.gone) gone.add(id);
            unsure ||= answer.unsure;
        }
        return { gone, unsure };
    };
    /** A failure is never the end of asking: at most it says to look whether the server still has this. */
    const failed = (error: unknown): void => {
        if (taskArtifactRouteMissing(error)) routeCheck();
    };
    const routeCheck = (): void => {
        if (!deps.route) return;
        routeChecking = true;
        deps.route.check();
    };
    /** Nothing has said for too long whether what is held is still the reader's. */
    const heldDue = deadlineCreate(() => {
        const held = union("held");
        for (const id of held) kinds.set(id, true);
        withhold(new Set([...held, ...named()].filter((id) => !proved.has(id))));
    });
    /** The same of what no news tells of. */
    const looseDue = deadlineCreate(() => {
        looseWait = LOOSE_FAILED_MS;
        withholdNew([...union("loose"), ...unasked()]);
    });

    const askAgain = (): void => {
        doubted = true;
        follow.readSoon();
    };
    const doubt = (): void => {
        doubtedAt = clock += 1;
        doubted = true;
        proved.clear();
        if (route === "on") heldDue.start();
    };
    /** Whether the server can be asked, which its config can change at any time. */
    const routeLook = (): void => {
        const now = deps.route?.get() ?? route;
        if (now === route || life.signal.aborted) return;
        route = now;
        if (now === "on") {
            doubt();
            follow.readSoon();
            changed();
            return;
        }
        heldDue.stop();
        looseDue.stop();
        if (now !== "off") return;
        const all = new Set([...union("held"), ...union("loose")]);
        for (const id of all) kinds.set(id, true);
        withhold(all);
    };
    const follow = questFollowCreate({
        sync: deps.sync,
        reset() {
            // Nothing was missed before the first of them.
            if (bootstrapped) {
                doubt();
                // No event may have told of a change to it.
                routeCheck();
            }
            bootstrapped = true;
            routeLook();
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
            routeLook();
            if (route !== "on" || !doubted) return "done";
            doubted = false;
            const sure = union("held");
            // Those gone are asked about too, as access may have been given back.
            for (const id of lostAt.keys()) sure.add(id);
            for (const id of withheld) if (kinds.get(id) === true) sure.add(id);
            try {
                await ask(new Set([...sure, ...named(), ...withheld]), sure);
                heldDue.stop();
                // Something said so again meanwhile.
                if (doubted) heldDue.start();
                return "done";
            } catch (error) {
                doubted = true;
                failed(error);
                return "retry";
            }
        },
    });

    /* ---- What no news tells of -------------------------------------------- */

    const present = (): boolean => deps.activity?.active() ?? true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let due = 0;
    let asking = false;
    /** How long after a failed request the next one follows. */
    let looseWait = LOOSE_MS;
    let asked: ReadonlySet<string> = new Set();
    let activityStop: (() => void) | undefined;
    let routeStop: (() => void) | undefined;
    const looseIn = (ms: number): void => {
        if (life.signal.aborted || asking || (timer !== undefined && due <= Date.now() + ms))
            return;
        clearTimeout(timer);
        due = Date.now() + ms;
        timer = setTimeout(looseAsk, ms);
    };
    const looseAsk = (): void => {
        timer = undefined;
        const loose = union("loose");
        const ids = new Set([...loose, ...unasked()]);
        if (route !== "on") {
            changed();
            return;
        }
        if (ids.size === 0) {
            looseDue.stop();
            return;
        }
        if (!connected) {
            looseIn(LOOSE_MS);
            return;
        }
        asked = loose;
        asking = true;
        void ask(ids, loose).then(
            () => {
                asking = false;
                looseWait = LOOSE_MS;
                looseDue.stop();
                changed();
            },
            (error: unknown) => {
                asking = false;
                if (life.signal.aborted) return;
                if (route !== "on") {
                    changed();
                    return;
                }
                failed(error);
                looseDue.start();
                looseIn(looseWait);
            },
        );
    };
    const changed = (): void => {
        if (life.signal.aborted || route === "absent") return;
        const loose = union("loose");
        // Named again by something that did not hold it when it was hidden.
        const hidden = new Set([...loose].filter((id) => route === "off" || withheld.has(id)));
        withhold(hidden);
        if (route === "off") {
            // What is offered from now on is hidden too, without asking anybody.
            if (loose.size > 0) looseIn(LOOSE_MS);
            return;
        }
        if (asking) return;
        const fresh = unasked().size > 0 || [...loose].some((id) => !asked.has(id));
        if (!fresh && loose.size === 0) return;
        start();
        looseIn(fresh ? SETTLE_MS : present() ? LOOSE_MS : AWAY_MS);
    };
    const start = (): void => {
        if (life.signal.aborted) return;
        routeStop ??= deps.route?.subscribe(() => {
            const own = routeChecking;
            routeChecking = false;
            routeLook();
            // One asked for after a failure says nothing new, and the next try has its time.
            if (doubted && !own) follow.readSoon();
        });
        routeLook();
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
            routeLook();
            if (ids.size === 0 || route === "absent") return new Set();
            if (route === "off") throw new Error("Tasks' artifacts are turned off.");
            try {
                const { gone, unsure } = await ask(ids, ids);
                if (unsure) throw new Error("The answer was too old.");
                return gone;
            } catch (error) {
                failed(error);
                throw error;
            }
        },
        lost(agentIds) {
            if (life.signal.aborted || agentIds.length === 0) return;
            adopt(agentIds, new Map(), new Set(agentIds), clock);
        },
        mark: () => clock,
        goneSince(mark, agentIds) {
            const gone = new Set<string>();
            const back = new Set<string>();
            routeLook();
            for (const id of agentIds) {
                const lost = lostAt.get(id);
                const forgotten = lost === undefined && mark < forgottenAt;
                if (route === "off" || forgotten) {
                    // One that may be among those forgotten waits for an answer of its own.
                    kinds.set(id, true);
                    withheld.add(id);
                    gone.add(id);
                    if (forgotten) askAgain();
                } else if ((lost ?? 0) > mark) gone.add(id);
                else if (mark < doubtedAt) {
                    // Asked for before access changed: it is no proof, and may be in nobody's hands yet.
                    if (lost !== undefined || withheld.has(id)) gone.add(id);
                    askAgain();
                } else {
                    proved.add(id);
                    // Asked for since it went, and answered: the reader may read it again.
                    if (lostAt.delete(id)) back.add(id);
                    if (withheld.delete(id)) back.add(id);
                }
            }
            if (back.size > 0) queueMicrotask(() => life.signal.aborted || returned(back));
            return gone;
        },
        [Symbol.dispose]() {
            life.abort();
            clearTimeout(timer);
            heldDue.stop();
            looseDue.stop();
            routeStop?.();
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
    /** That read started before a loss that is forgotten by now: it has to be made again. */
    outdated(mark: number): boolean;
} {
    let clock = 0;
    let forgottenAt = 0;
    const lostAt = new Map<string, number>();
    return {
        mark: () => clock,
        lost(agentId) {
            lostAt.delete(agentId);
            lostAt.set(agentId, (clock += 1));
            forgottenAt = lossesTrim(lostAt, forgottenAt);
        },
        since: (mark, agentId) => (lostAt.get(agentId) ?? 0) > mark,
        outdated: (mark) => mark < forgottenAt,
    };
}

/** Which of these the server's answer says are gone. */
export const taskArtifactsGone = (verdicts: TaskArtifactVerdicts): readonly string[] =>
    [...verdicts].flatMap(([agentId, title]) => (title === null ? [agentId] : []));

/** A named artifact, of the catalog's or a task's. */
interface TaskArtifactNamed {
    readonly kind: "catalog" | "task";
    readonly artifactId: string;
    readonly title: string;
    /** Why its name is hidden, and not kept, until the server confirms it: `title` says nothing of it. */
    readonly withheld?: TaskArtifactWithheld;
}

/**
 * A list of named artifacts as the server's answer leaves it: without those
 * gone, and each of the rest by its current name. The very same list when
 * nothing about it changed.
 */
export function taskArtifactsJudged<T extends TaskArtifactNamed>(
    list: readonly T[],
    verdicts: TaskArtifactVerdicts,
): readonly T[] {
    let changed = false;
    const kept = list.flatMap((one) => {
        const title = one.kind === "task" ? verdicts.get(one.artifactId) : undefined;
        if (title === undefined || (!one.withheld && (title === "" || title === one.title)))
            return [one];
        changed = true;
        if (title === null) return [];
        const { withheld: _withheld, ...rest } = one;
        return [{ ...rest, title } as T];
    });
    return changed ? kept : list;
}

/** The list with the names of these taken out, and their IDs kept. The same list when it has none. */
export function taskArtifactsWithheld<T extends TaskArtifactNamed>(
    list: readonly T[],
    agentIds: ReadonlySet<string>,
    why: TaskArtifactWithheld,
): readonly T[] {
    const hides = (one: T): boolean =>
        one.kind === "task" && one.withheld !== why && agentIds.has(one.artifactId);
    return list.some(hides)
        ? list.map((one) =>
              hides(one) ? { ...one, title: t().app.attachments.artifact, withheld: why } : one,
          )
        : list;
}

/**
 * Those of a list that show: one whose name is unconfirmed still does, without
 * it, so that the reader can take it away. The same list when all do.
 */
export const taskArtifactsShown = <T extends TaskArtifactNamed>(list: readonly T[]): readonly T[] =>
    list.some((one) => one.withheld === "off")
        ? list.filter((one) => one.withheld !== "off")
        : list;

/** The verdict on artifacts whose names are to go, whatever the reason. */
export const taskArtifactsNone = (agentIds: Iterable<string>): TaskArtifactVerdicts =>
    new Map([...agentIds].map((id) => [id, null]));

/** The agents of those that are tasks' artifacts. */
export const taskArtifactAgents = (
    list: readonly { readonly kind: "catalog" | "task"; readonly artifactId: string }[],
): readonly string[] => list.flatMap((one) => (one.kind === "task" ? [one.artifactId] : []));
