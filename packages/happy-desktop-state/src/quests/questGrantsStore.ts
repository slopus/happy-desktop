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
    questGrantRead,
    questGrantsPageRead,
    questMembersPageRead,
    questWireOf,
    type QuestHint,
    type QuestPageHidden,
} from "./questNodeRead.js";
import type { QuestAgent, QuestGrant, QuestGrants, QuestNodeName } from "./questNodeTypes.js";
import { QUEST_UNCONFIRMED, questTurnedAway } from "./questSameWrite.js";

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
    /** Null once it is not the reader's to see, or not there. */
    readonly adopted: (list: QuestWhole<T> | null) => void;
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
            // It came with the update of a server that has none: there is nothing to ask for.
            if (!questGrantsHere(deps.sync)) {
                deps.adopted(null);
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
                    deps.adopted(null);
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
            deps.adopted({ items, hidden });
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

/** A grant the reader is giving or taking back, which the server has not confirmed. */
export interface QuestGrantChange {
    readonly id: string;
    readonly kind: "give" | "take";
    readonly agent: Pick<QuestAgent, "agentId" | "title">;
    readonly node: QuestNodeName;
    /** Why it was refused, or that nobody can say; null while it is on its way. */
    readonly error: UserError | null;
    /** No answer came, so the server may have done it: what is read next decides. */
    readonly unconfirmed: boolean;
}

export interface QuestGrantsSnapshot {
    /** Every grant in the quest, of whichever node; null until they are read. */
    readonly grants: QuestGrants | null;
    readonly error: UserError | null;
    readonly offline: boolean;
    readonly changes: readonly QuestGrantChange[];
}

/**
 * Which agents may prove a quest, or something in it, to outside services.
 * Nothing here is shown before the server says it is so: one being given is a
 * change on its way, never a grant.
 */
export interface QuestGrantsStore {
    get(): QuestGrantsSnapshot;
    subscribe(listener: () => void): () => void;
    grantsRetry(): void;
    /** Only for what the owner said in the dialog that says what it means. */
    grantGive(
        node: QuestNodeName,
        agent: Pick<QuestAgent, "agentId" | "title">,
        reason: string,
    ): void;
    grantTakeBack(grant: QuestGrant): void;
    /** Asks for the very same again. */
    changeRetry(id: string): void;
    changeDismiss(id: string): void;
    [Symbol.dispose](): void;
}

const grantIs = (
    grant: Pick<QuestGrant, "node"> & { readonly agent: Pick<QuestAgent, "agentId"> },
    other: Pick<QuestGrant, "node"> & { readonly agent: Pick<QuestAgent, "agentId"> },
): boolean => grant.agent.agentId === other.agent.agentId && grant.node.id === other.node.id;

export function questGrantsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly access: QuestAccess;
    readonly idCreate: () => string;
    /** The server's ID of a node, which one made here has another for at first. */
    readonly idOf: (id: string) => string;
    readonly questId: () => string;
}): QuestGrantsStore {
    /** Holds the writes on their way; another one once the reader lost the quest. */
    let writes = new AbortController();
    /** What sends each change, the same request however often. */
    const sends = new Map<string, () => Promise<unknown>>();
    let snapshot: QuestGrantsSnapshot = { grants: null, error: null, offline: false, changes: [] };
    const publish = (next: Partial<QuestGrantsSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            (Object.keys(merged) as (keyof QuestGrantsSnapshot)[]).every(
                (key) => merged[key] === snapshot[key],
            )
        )
            return;
        snapshot = merged;
        subscribers.notify();
    };
    const changesWithout = (id: string): readonly QuestGrantChange[] => {
        sends.delete(id);
        return snapshot.changes.filter((change) => change.id !== id);
    };
    const held = questWholeCreate<QuestGrant>({
        ...deps,
        path: "grants",
        parts: ["members", "access"],
        read: questGrantsPageRead,
        connected: (connected) => publish({ offline: !connected }),
        failed: (error) => publish({ error }),
        adopted(list) {
            if (!list) {
                publish({ grants: null, error: null });
                return;
            }
            const next: QuestGrants = { given: list.items, hidden: list.hidden };
            const { grants, changes } = snapshot;
            // What the list shows done is done, whatever became of the answer.
            const left = changes.filter((change) => {
                const there = next.given.some((grant) => grantIs(grant, change));
                if (there !== (change.kind === "give")) return true;
                // It may only have gone out of the reader's sight: those are counted, not named.
                if (!there && next.hidden > 0) return true;
                sends.delete(change.id);
                return false;
            });
            publish({
                grants: grants && deepEqual(grants, next) ? grants : next,
                error: null,
                ...(left.length === changes.length ? {} : { changes: left }),
            });
        },
    });
    const subscribers = questSubscribers(held.follow, deps.access);
    const holdStop = deps.access.hold({
        questId: deps.questId,
        followed: subscribers.active,
        forget(gone) {
            held.touched();
            if (gone) {
                writes.abort();
                writes = new AbortController();
                sends.clear();
            }
            publish({ grants: null, error: null, ...(gone ? { changes: [] } : {}) });
        },
    });

    const run = (change: QuestGrantChange): void => {
        const send = sends.get(change.id);
        if (!send) return;
        const { signal } = writes;
        void questWrite(signal, send).then(
            (answer) => {
                if (signal.aborted) return;
                const { grants } = snapshot;
                const { kind } = change;
                const given = kind === "give" ? questGrantRead(questWireOf(answer)?.grant) : null;
                const others = grants?.given.filter((grant) => !grantIs(grant, change));
                held.touched();
                publish({
                    changes: changesWithout(change.id),
                    // Without one, it was given to a try before and ended since: the read tells.
                    ...(grants && others && given !== undefined
                        ? {
                              grants: {
                                  ...grants,
                                  given: given
                                      ? [...others, given].sort((a, b) => a.at - b.at)
                                      : others,
                              },
                          }
                        : {}),
                });
                held.follow.readSoon();
            },
            (error: unknown) => {
                if (signal.aborted) return;
                const unconfirmed = !questTurnedAway(error);
                publish({
                    changes: snapshot.changes.map((one) =>
                        one.id === change.id
                            ? {
                                  ...one,
                                  unconfirmed,
                                  error: unconfirmed
                                      ? new UserError(
                                            t().quests.grants.unconfirmed({ kind: change.kind }),
                                            QUEST_UNCONFIRMED,
                                        )
                                      : questRefusal(error),
                              }
                            : one,
                    ),
                });
                // Only what is asked for from here on can say whether it was done.
                held.touched();
                held.follow.readNow();
            },
        );
    };
    const begin = (
        change: Pick<QuestGrantChange, "kind" | "agent" | "node">,
        send: (path: string, mutationId: string, signal: AbortSignal) => Promise<unknown>,
    ): void => {
        const known = snapshot.changes.find((one) => grantIs(one, change));
        // The one on its way decides first.
        if (known && known.error === null) return;
        const id = deps.idCreate();
        const path = `v0/quests/${encodeURIComponent(deps.questId())}/grants/${encodeURIComponent(change.agent.agentId)}/${encodeURIComponent(deps.idOf(change.node.id))}`;
        const { signal } = writes;
        const one: QuestGrantChange = { ...change, id, error: null, unconfirmed: false };
        const changes = known ? changesWithout(known.id) : snapshot.changes;
        sends.set(id, () => send(path, id, signal));
        publish({ changes: [...changes, one] });
        run(one);
    };

    return {
        get: () => snapshot,
        subscribe: subscribers.subscribe,
        grantsRetry() {
            publish({ error: null });
            held.follow.readNow();
        },
        grantGive(node, { agentId, title }, reason) {
            const said = reason.trim();
            begin({ kind: "give", agent: { agentId, title }, node }, (path, mutationId, signal) =>
                deps.request(
                    "PUT",
                    path,
                    { ...(said === "" ? {} : { reason: said }), mutationId },
                    undefined,
                    signal,
                ),
            );
        },
        grantTakeBack({ agent: { agentId, title }, node }) {
            begin({ kind: "take", agent: { agentId, title }, node }, (path, mutationId, signal) =>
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
            const change = snapshot.changes.find((one) => one.id === id);
            if (!change || change.error === null) return;
            publish({
                changes: snapshot.changes.map((one) =>
                    one === change ? { ...one, error: null, unconfirmed: false } : one,
                ),
            });
            run(change);
        },
        changeDismiss(id) {
            const change = snapshot.changes.find((one) => one.id === id);
            if (change?.error) publish({ changes: changesWithout(id) });
        },
        [Symbol.dispose]() {
            writes.abort();
            holdStop();
            subscribers.dispose();
        },
    };
}

export interface QuestMembersSnapshot {
    /** The agent tasks in the quest, its own first; null until they are read. */
    readonly members: readonly QuestAgent[] | null;
    readonly error: UserError | null;
}

/** The agent tasks in a quest, read while something lets the reader pick one. */
export interface QuestMembersStore {
    get(): QuestMembersSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

export function questMembersStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly access: QuestAccess;
    readonly questId: () => string;
}): QuestMembersStore {
    let snapshot: QuestMembersSnapshot = { members: null, error: null };
    const publish = (next: QuestMembersSnapshot): void => {
        if (next.members === snapshot.members && next.error === snapshot.error) return;
        snapshot = next;
        subscribers.notify();
    };
    const held = questWholeCreate<QuestAgent>({
        ...deps,
        path: "members",
        parts: ["members", "access"],
        read: questMembersPageRead,
        failed: (error) => publish({ ...snapshot, error }),
        adopted: (list) =>
            publish({
                members:
                    list && snapshot.members && deepEqual(snapshot.members, list.items)
                        ? snapshot.members
                        : (list?.items ?? null),
                error: null,
            }),
    });
    const subscribers = questSubscribers(held.follow, deps.access);
    const holdStop = deps.access.hold({
        questId: deps.questId,
        followed: subscribers.active,
        forget() {
            held.touched();
            publish({ members: null, error: null });
        },
    });
    return {
        get: () => snapshot,
        subscribe: subscribers.subscribe,
        [Symbol.dispose]() {
            holdStop();
            subscribers.dispose();
        },
    };
}
