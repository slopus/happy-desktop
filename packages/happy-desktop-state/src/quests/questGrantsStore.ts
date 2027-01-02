import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import { questRefusal, questWrite } from "./questEdits.js";
import { questFollowCreate, questSubscribers, type QuestFollow } from "./questFollow.js";
import {
    questGrantsPageRead,
    questMembersPageRead,
    type QuestHint,
    type QuestPageHidden,
} from "./questNodeRead.js";
import { questReadTurn, type QuestGrantSight } from "./questGrantSight.js";
import type { QuestNodeStore } from "./questNodeStore.js";
import type {
    QuestAgent,
    QuestGrant,
    QuestGrants,
    QuestNodeDetail,
    QuestNodeName,
} from "./questNodeTypes.js";
import {
    QUEST_UNCONFIRMED,
    questJudged,
    questMomentNow,
    questTurnedAway,
    questWriteLate,
    questWriteLateWatch,
} from "./questSameWrite.js";

/** The most one request answers. */
const PAGE = 200;
/** The most pages read of one list: far past what a quest holds, and short of never ending. */
const PAGES_MOST = 50;

/** Whether this server's tokens may name a quest at all; nothing of grants is shown without it. */
export const questGrantsHere = (sync: HappyAgentSync): boolean =>
    happyAgentHealthCapability(sync.health(), "questGrants");

/** A list of a quest that is read whole, however many pages it takes. */
interface QuestWhole<T> {
    readonly items: readonly T[];
    readonly hidden: number;
}

/** Follows one whole list of a quest. An answer older than what `touched` told of is dropped. */
function questWholeCreate<T>(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly access: QuestAccess;
    readonly questId: () => string;
    readonly path: string;
    readonly parts: readonly string[];
    readonly read: (answer: unknown) => QuestPageHidden<T> | undefined;
    readonly connected?: (connected: boolean) => void;
    /** Null once it is not the reader's to see, or not there; `began` is when the read did. */
    readonly adopted: (list: QuestWhole<T> | null, began: number) => void;
    readonly failed: (error: UserError) => void;
}): { readonly follow: QuestFollow; touched(): void } {
    let clock = 0;
    const follow = questFollowCreate({
        sync: deps.sync,
        ...(deps.connected ? { connected: deps.connected } : {}),
        concerns: (hint: QuestHint) =>
            (hint.questId === null || hint.questId === deps.questId()) &&
            (hint.parts === null || deps.parts.some((part) => hint.parts?.has(part))),
        async read(signal) {
            const began = questReadTurn();
            // It came with the update of a server that has none: there is nothing to ask for.
            if (!questGrantsHere(deps.sync)) {
                deps.adopted(null, began);
                return "done";
            }
            const at = clock;
            const mark = deps.access.mark();
            const questId = deps.questId();
            const items: T[] = [];
            let hidden = 0;
            let before: string | null = null;
            try {
                for (let pages = 0; pages < PAGES_MOST; pages += 1) {
                    const query = new URLSearchParams({
                        limit: String(PAGE),
                        ...(before === null ? {} : { before }),
                    });
                    const page = deps.read(
                        await deps.request(
                            "GET",
                            `v0/quests/${encodeURIComponent(questId)}/${deps.path}?${query.toString()}`,
                            undefined,
                            undefined,
                            signal,
                        ),
                    );
                    if (!page) throw new UserError(t().quests.unreadable);
                    items.push(...page.items);
                    hidden += page.hidden;
                    before = page.next;
                    if (before === null) break;
                }
            } catch (error) {
                if (signal.aborted) return "done";
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    deps.adopted(null, began);
                    deps.access.check(questId);
                    return "done";
                }
                deps.failed(happyAgentUserError(error));
                return "retry";
            }
            if (signal.aborted || !deps.access.adopts(questId, mark)) return "done";
            if (clock !== at) {
                follow.readSoon();
                return "done";
            }
            deps.adopted({ items, hidden }, began);
            return "done";
        },
    });
    return {
        follow,
        touched() {
            clock += 1;
        },
    };
}

/** Who a grant is for: all that names them. */
export type QuestGrantAgent = Pick<QuestAgent, "agentId" | "title">;

/** One a grant may be given to. */
export interface QuestGrantCandidate extends QuestGrantAgent {
    /** A direct subtask of the quest's agent, which is no member of the quest. */
    readonly subtask: boolean;
}

/**
 * What the connection holds of agents. A renamed task is told of as a task, never
 * as a change of its quest, so a name in a list read before is only right with this.
 */
export interface QuestAgentsHeld {
    /** The direct subtasks of a quest's agent; undefined while its task is not held. */
    subtasks(questId: string): readonly QuestGrantAgent[] | undefined;
    /** The names now of those of these agents whose tasks are held. */
    titles(agentIds: ReadonlySet<string>): ReadonlyMap<string, string>;
    subscribe(listener: () => void): () => void;
}

export interface QuestGrantAgentsSnapshot {
    /** Null until they are read. The quest's own agent is not among them: it needs none. */
    readonly agents: readonly QuestGrantCandidate[] | null;
    /** All there are, so one that is not among them is not the reader's to give to, or to name. */
    readonly whole: boolean;
    readonly error: UserError | null;
}

/** Whom the reader may give a grant in a quest, by their names now, read while something needs them. */
export interface QuestGrantAgentsStore {
    get(): QuestGrantAgentsSnapshot;
    subscribe(listener: () => void): () => void;
    /** One by its name now: null when the server does not name it to the reader, undefined while nobody knows. */
    agentOf(agentId: string): QuestGrantCandidate | null | undefined;
    [Symbol.dispose](): void;
}

export function questGrantAgentsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly access: QuestAccess;
    readonly questId: () => string;
    readonly agentsHeld?: QuestAgentsHeld;
    readonly sight: QuestGrantSight;
}): QuestGrantAgentsStore {
    const { sight } = deps;
    let members: readonly QuestAgent[] | null = null;
    /** Which list named each agent last: one it leaves out since is not the reader's to name. */
    const named = new Map<string, "member" | "subtask">();
    let snapshot: QuestGrantAgentsSnapshot = { agents: null, whole: false, error: null };
    const derive = (error = snapshot.error): void => {
        const questId = deps.questId();
        const below = deps.agentsHeld ? deps.agentsHeld.subtasks(questId) : [];
        const titles = deps.agentsHeld?.titles(new Set(members?.map(({ agentId }) => agentId)));
        const agents = new Map<string, QuestGrantCandidate>();
        for (const { agentId, title } of below ?? [])
            if (!sight.lost(agentId)) agents.set(agentId, { agentId, title, subtask: true });
        for (const { agentId, title } of members ?? [])
            if (agentId !== questId)
                agents.set(agentId, {
                    agentId,
                    title: titles?.get(agentId) ?? title,
                    subtask: false,
                });
        for (const { agentId, subtask } of agents.values())
            named.set(agentId, subtask ? "subtask" : "member");
        const next: QuestGrantAgentsSnapshot = {
            agents: members && [...agents.values()].sort((a, b) => +a.subtask - +b.subtask),
            whole: members !== null && below !== undefined,
            error,
        };
        if (deepEqual(next, snapshot)) return;
        snapshot = next;
        subscribers.notify();
    };
    const held = questWholeCreate<QuestAgent>({
        ...deps,
        path: "members",
        parts: ["members", "access"],
        read: questMembersPageRead,
        failed: derive,
        adopted(list, began) {
            if (list) sight.membersRead(new Set(list.items.map(({ agentId }) => agentId)), began);
            members = list?.items ?? null;
            lostCut();
            derive(null);
        },
    });
    /** Lets go of those a newer list leaves out, and asks again: they may be there still. */
    const lostCut = (): void => {
        const left = members?.filter(({ agentId }) => !sight.lost(agentId));
        if (!members || !left || left.length === members.length) return;
        members = left;
        held.touched();
        held.follow.readNow();
    };
    const sightStop = sight.subscribe(() => {
        lostCut();
        derive();
    });
    let heldStop: (() => void) | undefined;
    const subscribers = questSubscribers(
        {
            start() {
                heldStop = deps.agentsHeld?.subscribe(() => derive());
                derive();
                held.follow.start();
            },
            stop() {
                heldStop?.();
                heldStop = undefined;
                held.follow.stop();
            },
        },
        deps.access,
    );
    const holdStop = deps.access.hold({
        questId: deps.questId,
        followed: subscribers.active,
        forget() {
            held.touched();
            members = null;
            derive(null);
        },
    });
    return {
        get: () => snapshot,
        subscribe: subscribers.subscribe,
        agentOf(agentId) {
            const { agents, whole } = snapshot;
            const found = agents?.find((one) => one.agentId === agentId);
            if (found) return found;
            if (sight.lost(agentId)) return null;
            const read =
                named.get(agentId) === "member"
                    ? members !== null
                    : named.get(agentId) === "subtask" &&
                      deps.agentsHeld?.subtasks(deps.questId()) !== undefined;
            return whole || (read && agents !== null) ? null : undefined;
        },
        [Symbol.dispose]() {
            sightStop();
            holdStop();
            subscribers.dispose();
        },
    };
}

/** A grant the reader is giving or taking back, which the server has not confirmed. */
export interface QuestGrantChange {
    readonly id: string;
    readonly kind: "give" | "take";
    /** By its name now; null once it is not the reader's to name. */
    readonly agent: QuestGrantAgent | null;
    readonly node: QuestNodeName;
    /** Why it was refused, or that nobody can say; null while it is on its way. */
    readonly error: UserError | null;
    /** The server may have done it: what is read next decides. */
    readonly unconfirmed: boolean;
    /**
     * The very same may be asked for again: it still is what the reader said yes to, and not so
     * long ago that it could undo what was done about it since.
     */
    readonly retry: boolean;
}

export interface QuestGrantsSnapshot {
    /** Every grant in the quest, of whichever node; null until they are read. */
    readonly grants: QuestGrants | null;
    readonly error: UserError | null;
    readonly offline: boolean;
    readonly changes: readonly QuestGrantChange[];
}

/** Why what is asked for cannot be given now; `reading` while nobody knows yet. */
export type QuestGrantStop = "reading" | "gone" | "archived" | "given";

/** One question whether to let an agent prove a node, as things are now. */
export interface QuestGrantAskSnapshot {
    /** Null once it is not one a grant may be given to. */
    readonly agent: QuestGrantAgent | null;
    readonly node: QuestNodeName;
    /** What is above the node, which the grant is for too; the quest first. */
    readonly above: readonly QuestNodeName[];
    readonly stop: QuestGrantStop | null;
    /** Something in it is not as the reader last saw it, so they have to look again. */
    readonly changed: boolean;
    /** Answered, closed, or no longer the reader's to decide: it never comes back. */
    readonly ended: boolean;
}

/**
 * The one way to give a grant. It is only ever given as the reader sees it:
 * whatever of it changes has to be seen first.
 */
export interface QuestGrantAsk {
    get(): QuestGrantAskSnapshot;
    subscribe(listener: () => void): () => void;
    /** The reader looked at what changed: `shown` is what they looked at, which may be older than what is known. */
    changeSeen(shown: QuestGrantAskSnapshot): void;
    allow(reason: string): void;
    close(): void;
}

/**
 * Which agents may prove a quest, or something in it, to outside services.
 * What is shown as given is only ever what the server listed: an answer to one
 * change says nothing of what was done after it, so it is read again instead.
 */
export interface QuestGrantsStore {
    get(): QuestGrantsSnapshot;
    subscribe(listener: () => void): () => void;
    grantsRetry(): void;
    /** Asks the owner, with what the grant means; `detail` and `agent` as they are shown to them. */
    grantAsk(detail: QuestGrantPlace, agent: QuestGrantAgent): QuestGrantAsk;
    grantTakeBack(grant: QuestGrant): void;
    /** Asks for the very same again. */
    changeRetry(id: string): void;
    changeDismiss(id: string): void;
    [Symbol.dispose](): void;
}

/** What a grant is for: a node, and what is above it. */
export type QuestGrantPlace = Pick<QuestNodeDetail, "node" | "path">;

interface GrantPair {
    readonly agentId: string;
    readonly nodeId: string;
}
const grantOf =
    ({ agentId, nodeId }: GrantPair) =>
    (grant: QuestGrant): boolean =>
        grant.agent.agentId === agentId && grant.node.id === nodeId;

/** All of a grant that the reader is shown, and so says yes to. */
const grantSaid = (
    { title }: QuestGrantAgent,
    node: QuestNodeName,
    above: readonly QuestNodeName[],
): string => JSON.stringify([title, node.title, above.map((one) => [one.id, one.title])]);

type GrantNodes = (nodeId: string) => Pick<QuestNodeStore, "get" | "subscribe">;
type Followed = Pick<QuestNodeStore, "subscribe">;

/** Whether nothing in a place can be granted, as it or what it stands in was put away. */
const placeArchived = (nodes: GrantNodes, { node, path }: QuestGrantPlace): boolean =>
    node.archived || path.some(({ id }) => nodes(id).get().detail?.node.archived === true);

/** Subscribes `listener` to just the stores last asked for, by key. */
function followsCreate(listener: () => void): (wanted: ReadonlyMap<string, Followed>) => void {
    const followed = new Map<string, () => void>();
    let wanted: ReadonlyMap<string, Followed> = new Map();
    let turning = false;
    return (next) => {
        wanted = next;
        // Starting or leaving one may tell of a change, which asks for others.
        if (turning) return;
        turning = true;
        for (let round: typeof wanted | undefined; round !== wanted; ) {
            round = wanted;
            for (const [key, stop] of followed)
                if (!round.has(key)) {
                    followed.delete(key);
                    stop();
                }
            for (const [key, store] of round)
                if (!followed.has(key)) followed.set(key, store.subscribe(listener));
        }
        turning = false;
    };
}
/** The stores that say how a node stands, and what it stands in. */
const placeFollows = (
    nodes: GrantNodes,
    nodeId: string,
): readonly (readonly [string, Followed])[] =>
    [nodeId, ...(nodes(nodeId).get().detail?.path ?? []).map(({ id }) => id)].map(
        (id) => [id, nodes(id)] as const,
    );

/** One change, from when the reader asked for it until the server lists what came of it. */
interface GrantJob extends GrantPair {
    readonly id: string;
    readonly kind: "give" | "take";
    readonly node: QuestNodeName;
    /** The agent's name as last known; null once it is not the reader's to know. */
    title: string | null;
    /** What the reader said yes to, for one being given. */
    readonly said: string | null;
    /** Ends its sending. */
    readonly own: AbortController;
    readonly send: () => Promise<unknown>;
    readonly first: ReturnType<typeof questMomentNow>;
    /** Some try of it may have been done, and nothing has said since. */
    unsure: boolean;
    /** The server did it, and is yet to be read. */
    answered: boolean;
    error: UserError | null;
}

export function questGrantsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly access: QuestAccess;
    readonly idCreate: () => string;
    /** The server's ID of a node, which one made here has another for at first. */
    readonly idOf: (id: string) => string;
    readonly questId: () => string;
    readonly agents: QuestGrantAgentsStore;
    readonly agentsHeld?: QuestAgentsHeld;
    readonly sight: QuestGrantSight;
    readonly node: GrantNodes;
}): QuestGrantsStore {
    const { sight } = deps;
    /** As the server listed them last. */
    let listed: QuestGrants | null = null;
    let listedBegan = 0;
    let jobs: readonly GrantJob[] = [];
    let snapshot: QuestGrantsSnapshot = { grants: null, error: null, offline: false, changes: [] };
    /** What the changes name, followed while they are shown. */
    const follows = followsCreate(() => publish());
    const followsTurn = (): void =>
        follows(
            new Map(
                subscribers.active()
                    ? jobs.flatMap(({ kind, nodeId }) => [
                          ["", deps.agents] as const,
                          ...(kind === "give" ? placeFollows(deps.node, nodeId) : []),
                      ])
                    : [],
            ),
        );
    /** The agent by its name now; null when the server does not name it to the reader, undefined while nobody knows. */
    const agentNow = (job: GrantJob): QuestGrantAgent | null | undefined => {
        const { agentId, kind } = job;
        if (sight.lost(agentId)) {
            job.title = null;
            return null;
        }
        const { grants } = snapshot;
        const granted = grants?.given.find((grant) => grant.agent.agentId === agentId)?.agent;
        const agent = granted ?? deps.agents.agentOf(agentId);
        if (agent) job.title = agent.title;
        // The list that named it does not any more.
        else if (agent === null || (kind === "take" && grants)) {
            job.title = null;
            return null;
        }
        return job.title === null ? undefined : { agentId, title: job.title };
    };
    const changeOf = (job: GrantJob): QuestGrantChange | undefined => {
        const agent = agentNow(job);
        if (agent === undefined) return undefined;
        const { error, id, kind, nodeId, said, unsure } = job;
        const { detail } = deps.node(nodeId).get();
        // One given is only asked for again as the reader said yes to it.
        const same =
            agent !== null &&
            (kind === "take" ||
                (detail !== null &&
                    !placeArchived(deps.node, detail) &&
                    said === grantSaid(agent, detail.node, detail.path)));
        return {
            id,
            kind,
            agent,
            node: job.node,
            error,
            unconfirmed: error !== null && unsure,
            retry: error !== null && same && !questWriteLate(job.first),
        };
    };
    /** What was listed, with each agent by its name now. */
    const grantsNow = (): QuestGrants | null => {
        const held = deps.agentsHeld;
        const seen = listed && sight.seen(listed, listedBegan);
        if (!held || !seen || seen.given.length === 0) return seen;
        const titles = held.titles(new Set(seen.given.map(({ agent }) => agent.agentId)));
        const below = held.subtasks(deps.questId()) ?? [];
        return {
            ...seen,
            given: seen.given.map((grant) => {
                const { agentId, title: was } = grant.agent;
                const title =
                    titles.get(agentId) ??
                    below.find((one) => one.agentId === agentId)?.title ??
                    was;
                return title === was ? grant : { ...grant, agent: { ...grant.agent, title } };
            }),
        };
    };
    const sightTurn = (): void =>
        sight.changesSet(
            jobs.map(({ agentId, kind, nodeId }) => ({ agentId, kind, nodeId: deps.idOf(nodeId) })),
        );
    const publish = (next: Partial<Pick<QuestGrantsSnapshot, "error" | "offline">> = {}): void => {
        sightTurn();
        const before = snapshot;
        const grants = grantsNow();
        snapshot = {
            ...snapshot,
            ...next,
            grants: deepEqual(grants, before.grants) ? before.grants : grants,
        };
        const changes = jobs.flatMap((job) => changeOf(job) ?? []);
        snapshot = {
            ...snapshot,
            changes: deepEqual(changes, before.changes) ? before.changes : changes,
        };
        if (
            (Object.keys(snapshot) as (keyof QuestGrantsSnapshot)[]).every(
                (key) => snapshot[key] === before[key],
            )
        )
            snapshot = before;
        else subscribers.notify();
        followsTurn();
    };
    /** Lets go of these for good: nothing they are answered from here on is heard. */
    const jobsDrop = (which: (job: GrantJob) => boolean): void => {
        const gone = jobs.filter(which);
        if (gone.length === 0) return;
        jobs = jobs.filter((job) => !gone.includes(job));
        for (const job of gone) job.own.abort();
    };
    const held = questWholeCreate<QuestGrant>({
        ...deps,
        path: "grants",
        parts: ["members", "access"],
        read: questGrantsPageRead,
        connected: (connected) => publish({ offline: !connected }),
        failed: (error) => publish({ error }),
        adopted(list, began) {
            if (!list) {
                jobsDrop(() => true);
                listed = null;
                publish({ error: null });
                return;
            }
            const next: QuestGrants = { given: list.items, hidden: list.hidden };
            jobsDrop((job) => {
                // It was read after the answer, so whatever stands in it is newer.
                if (job.answered) return true;
                // What it shows done is done, whatever became of the answer.
                const there = next.given.some(grantOf(job));
                if (job.kind === "give") return there;
                // It may only have gone out of the reader's sight: those are counted, not named.
                return !there && next.hidden === 0;
            });
            listed = next;
            listedBegan = began;
            // One that is over is why its agent is not listed: nothing was hidden by it.
            sightTurn();
            sight.grantsRead("", next, began);
            publish({ error: null });
        },
    });
    const sightStop = sight.subscribe(() => {
        // One it names was left out by another list: only a later read of this one tells.
        if (listed && sight.seen(listed, listedBegan) !== listed) held.follow.readSoon();
        publish();
    });
    let heldStop: (() => void) | undefined;
    const subscribers = questSubscribers(
        {
            start() {
                heldStop = deps.agentsHeld?.subscribe(() => publish());
                held.follow.start();
            },
            stop() {
                heldStop?.();
                heldStop = undefined;
                held.follow.stop();
            },
        },
        deps.access,
    );
    const holdStop = deps.access.hold({
        questId: deps.questId,
        followed: subscribers.active,
        forget(gone) {
            held.touched();
            if (gone) {
                jobsDrop(() => true);
                sight.clear();
            }
            // Access may have changed: they are named again once the server does.
            for (const job of jobs) job.title = null;
            listed = null;
            publish({ error: null });
        },
        ownerLost() {
            jobsDrop(() => true);
            publish();
        },
    });

    const run = (job: GrantJob): void => {
        const { signal } = job.own;
        void questWrite(
            signal,
            async () => {
                try {
                    return await job.send();
                } catch (error) {
                    if (!questTurnedAway(error)) job.unsure = true;
                    throw error;
                }
            },
            job.first,
        ).then(
            () => {
                if (signal.aborted) return;
                // What it did may have been undone since: only a read from here on tells.
                job.answered = true;
                held.touched();
                held.follow.readNow();
            },
            (error: unknown) => {
                if (signal.aborted) return;
                // The server judged it, and still knew the tries before this one.
                if (questJudged(error) && !questWriteLate(job.first)) job.unsure = false;
                job.error = job.unsure
                    ? new UserError(
                          t().quests.grants.unconfirmed({ kind: job.kind }),
                          QUEST_UNCONFIRMED,
                      )
                    : questRefusal(error);
                questWriteLateWatch(job.first, signal, publish);
                publish();
                held.touched();
                held.follow.readNow();
            },
        );
    };
    const begin = (
        what: Pick<GrantJob, "kind" | "agentId" | "nodeId" | "node" | "title" | "said">,
        send: (path: string, mutationId: string, signal: AbortSignal) => Promise<unknown>,
    ): void => {
        const { agentId, nodeId } = what;
        const known = jobs.find((job) => job.agentId === agentId && job.nodeId === nodeId);
        // The one on its way decides first.
        if (known && known.error === null) return;
        const id = deps.idCreate();
        const path = `v0/quests/${encodeURIComponent(deps.questId())}/grants/${encodeURIComponent(agentId)}/${encodeURIComponent(deps.idOf(nodeId))}`;
        const own = new AbortController();
        const job: GrantJob = {
            ...what,
            id,
            own,
            send: () => send(path, id, own.signal),
            first: questMomentNow(),
            unsure: false,
            answered: false,
            error: null,
        };
        jobsDrop((other) => other === known);
        jobs = [...jobs, job];
        publish();
        run(job);
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            const stop = subscribers.subscribe(listener);
            publish();
            return () => {
                stop();
                followsTurn();
            };
        },
        grantsRetry() {
            publish({ error: null });
            held.follow.readNow();
        },
        grantAsk: (place, agent) =>
            questGrantAskCreate({
                place,
                agent,
                agents: deps.agents,
                nodes: deps.node,
                grants: {
                    subscribe: subscribers.subscribe,
                    given: (pair, own) =>
                        (snapshot.grants ?? own).given.some(grantOf(pair)) ||
                        jobs.some(
                            (job) =>
                                job.agentId === pair.agentId &&
                                job.nodeId === pair.nodeId &&
                                job.error === null,
                        ),
                },
                allowed({ agentId, title }, now, reason) {
                    const { id, kind, title: name } = now.node;
                    begin(
                        {
                            kind: "give",
                            agentId,
                            title,
                            nodeId: id,
                            node: { id, kind, title: name },
                            said: grantSaid({ agentId, title }, now.node, now.path),
                        },
                        (path, mutationId, signal) =>
                            deps.request(
                                "PUT",
                                path,
                                { ...(reason === "" ? {} : { reason }), mutationId },
                                undefined,
                                signal,
                            ),
                    );
                },
            }),
        grantTakeBack({ agent: { agentId, title }, node }) {
            begin(
                { kind: "take", agentId, title, nodeId: node.id, node, said: null },
                (path, mutationId, signal) =>
                    deps.request(
                        "DELETE",
                        `${path}?mutationId=${encodeURIComponent(mutationId)}`,
                        undefined,
                        undefined,
                        signal,
                    ),
            );
        },
        changeRetry(id) {
            const job = jobs.find((one) => one.id === id);
            if (!job || job.error === null) return;
            if (!changeOf(job)?.retry) {
                // It may have been offered until now: what the server has decides.
                publish();
                held.touched();
                held.follow.readNow();
                return;
            }
            job.error = null;
            publish();
            run(job);
        },
        changeDismiss(id) {
            jobsDrop((job) => job.id === id && job.error !== null);
            publish();
        },
        [Symbol.dispose]() {
            jobsDrop(() => true);
            sightStop();
            holdStop();
            subscribers.dispose();
            followsTurn();
        },
    };
}

function questGrantAskCreate(deps: {
    readonly place: QuestGrantPlace;
    readonly agent: QuestGrantAgent;
    readonly agents: QuestGrantAgentsStore;
    readonly nodes: GrantNodes;
    readonly grants: Followed & {
        /** Whether it has one, or is being given it; `own` are those the node says it has. */
        given(pair: GrantPair, own: QuestGrants): boolean;
    };
    readonly allowed: (agent: QuestGrantAgent, place: QuestGrantPlace, reason: string) => void;
}): QuestGrantAsk {
    const { agentId } = deps.agent;
    const nodeId = deps.place.node.id;
    const listeners = new Set<() => void>();
    const nameOf = ({ id, kind, title }: QuestNodeName): QuestNodeName => ({ id, kind, title });
    let place = deps.place;
    let snapshot: QuestGrantAskSnapshot = {
        agent: deps.agent,
        node: nameOf(place.node),
        above: place.path,
        stop: null,
        changed: false,
        ended: false,
    };
    const saidOf = ({ above, agent, node }: QuestGrantAskSnapshot): string | null =>
        agent && grantSaid(agent, node, above);
    /** What the reader last saw, or null when it could not be given in between. */
    let seen = saidOf(snapshot);
    const publish = (next: Partial<QuestGrantAskSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (deepEqual(merged, snapshot)) return;
        snapshot = merged;
        for (const listener of [...listeners]) listener();
    };
    const derive = (): void => {
        if (!snapshot.ended) judge();
        follows(
            new Map<string, Followed>(
                listeners.size === 0 || snapshot.ended
                    ? []
                    : [
                          ["agents", deps.agents],
                          ["grants", deps.grants],
                          ...placeFollows(deps.nodes, nodeId),
                      ],
            ),
        );
    };
    const follows = followsCreate(derive);
    // Nothing it names is kept.
    const end = (): void => {
        publish({ agent: null, ended: true });
        derive();
    };
    const judge = (): void => {
        const { detail } = deps.nodes(nodeId).get();
        if (!detail || detail.grants === null || !detail.canGrant) {
            publish({ agent: null, ended: true });
            return;
        }
        place = detail;
        const found = deps.agents.agentOf(agentId);
        const agent = found
            ? // They may prove the quest without being let to.
              found.subtask && detail.node.kind === "quest"
                ? null
                : { agentId, title: found.title }
            : found === null
              ? null
              : snapshot.agent;
        const stop: QuestGrantStop | null = placeArchived(deps.nodes, detail)
            ? "archived"
            : agent === null
              ? "gone"
              : deps.grants.given({ agentId, nodeId: detail.node.id }, detail.grants)
                ? "given"
                : found
                  ? null
                  : "reading";
        if (stop !== null && stop !== "reading") seen = null;
        const next = { agent, node: nameOf(detail.node), above: detail.path, stop };
        publish({
            ...next,
            changed: stop === null && seen !== saidOf({ ...snapshot, ...next }),
        });
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            const own = () => listener();
            listeners.add(own);
            derive();
            return () => {
                listeners.delete(own);
                derive();
            };
        },
        changeSeen(shown) {
            if (shown.stop !== null || shown.ended) return;
            seen = saidOf(shown);
            derive();
        },
        allow(reason) {
            derive();
            const { agent, changed, ended, stop } = snapshot;
            if (ended || changed || stop !== null || !agent) return;
            const now = place;
            end();
            deps.allowed(agent, now, reason.trim());
        },
        close: end,
    };
}
