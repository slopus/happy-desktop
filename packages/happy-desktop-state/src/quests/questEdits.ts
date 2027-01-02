import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { UserError } from "../types.js";
import { requestRetriable } from "../utils/requestRetriable.js";
import {
    questNodeChangeMerge,
    questNodeChangeNames,
    questNodeChangeWire,
    questNodeChangeWithout,
    questNodeChanged,
    questNodeOrder,
    type QuestNodeChange,
} from "./questNodeChanges.js";
import { questNodeRead, questTreePageRead, questWireOf, type QuestHint } from "./questNodeRead.js";
import type { QuestNode } from "./questNodeTypes.js";
import { questRequestSilent } from "./questRequest.js";
import {
    QUEST_UNCONFIRMED,
    questJudged,
    questMomentNow,
    questTurnedAway,
    questWriteLate,
    questWriteLateWatch,
    type QuestMoment,
} from "./questSameWrite.js";

/** How often one edit is sent before it is given up; the waits between double from a second. */
const ATTEMPTS = 5;
/** How often one is sent that gets no answer at all, each time given longer to come. */
const ATTEMPTS_SILENT = 3;
const RETRY_LAST_MS = 8_000;
const READ_LAST_MS = 30_000;

/** One edit the reader made that the server has not answered yet. */
export type QuestEdit =
    | {
          readonly kind: "change";
          readonly questId: string;
          readonly nodeId: string;
          readonly change: QuestNodeChange;
      }
    | {
          readonly kind: "create";
          /** The new nodes under IDs made here, in order; a quest's own ID for a new quest. */
          readonly questId: string;
          readonly nodes: readonly QuestNode[];
          readonly after?: string | null;
          /** Tells what stood in its place before it was made, by either ID. */
          readonly known: QuestNodesKnown;
          /** It was sent, so the server may have made it. */
          readonly started?: true;
          /** What the server made of it, once an event said so before the answer came. */
          readonly committed?: ReadonlySet<string>;
      };

/** The nodes there were at one moment: a map or a set of them by ID. */
export interface QuestNodesKnown {
    has(id: string): boolean;
}

/**
 * A change of the reader's the server refused, which is undone already, or one
 * it never answered. That one shows until the server is read, and as the
 * server has it after.
 */
export interface QuestWriteFailure {
    readonly error: UserError;
    /**
     * The server may have done it. `retry` is false while it is being sent again, and for good
     * once it is too old for that: the reader can only let go of it, and make another.
     */
    readonly unconfirmed?: { readonly retry: boolean };
}

export interface QuestEditFailure extends QuestWriteFailure {
    readonly id: string;
    /** What it was about, as it was called then. */
    readonly title: string;
    readonly questId: string;
}

export interface QuestEditsListener {
    /**
     * The edits on their way changed, or a failure did. `undone` are the nodes one
     * was about that was refused, which are now as if it had never been made.
     */
    changed(undone?: readonly string[]): void;
    /** The reader changed a node itself, not with an update. */
    nodeChanged?(nodeId: string, change: QuestNodeChange): void;
    /** One was answered with these nodes, and is no longer on its way. */
    settled(edit: QuestEdit, nodes: readonly QuestNode[]): void;
    /** Nobody can say what came of a create in this quest, or of a quest for null: read again. */
    doubted?(questId: string | null): void;
}

interface Job {
    id: string;
    edit: QuestEdit;
    readonly title: string;
    started: boolean;
    /** Ends its sending, once the reader lost its quest. */
    readonly own: AbortController;
    /**
     * Makes its request once, as its turn comes: what it answers sends that same
     * one, however often it is tried.
     */
    readonly begin: (
        mutationId: string,
        edit: QuestEdit,
        signal: AbortSignal,
    ) => () => Promise<readonly QuestNode[]>;
    /** Takes a failure itself, such as a composer that gives the words back. */
    readonly failed?: (error: UserError) => void;
    /** Its one request, made as its turn first came. */
    request?: () => Promise<readonly QuestNode[]>;
    tries: QuestTries;
    /** An event said that the server did it. */
    committed?: true;
    /** Its tries ran out in doubt: it is set aside, and those after it go on. */
    aside?: true;
    /** The server was read since, so what it has is shown and not the edit. */
    read?: true;
    /** Ends the read that tells what the server has. */
    reading?: AbortController;
}

/** Whether nothing is left of a change to ask for: the server has the node just so. */
function changeStands(
    nodes: readonly QuestNode[],
    node: QuestNode,
    { after, ...own }: QuestNodeChange,
    idOf: (id: string) => string,
): boolean {
    const asked = own.missionId === undefined ? own : { ...own, missionId: idOf(own.missionId) };
    if (!deepEqual(questNodeChanged(node, asked), node)) return false;
    if (after === undefined) return true;
    // A quest's place among the others is not told with it.
    if (node.kind === "quest") return false;
    const siblings = nodes
        .filter((other) => other.kind === node.kind && other.missionId === node.missionId)
        .sort(questNodeOrder);
    const before = siblings[siblings.findIndex((other) => other.id === node.id) - 1];
    return (before?.id ?? null) === (after === null ? null : idOf(after));
}

/** What the reader may do to a connection's quests; every surface shows it at once. */
export interface QuestEdits {
    /** Those on their way, oldest first. */
    pending(): readonly QuestEdit[];
    failures(): readonly QuestEditFailure[];
    listen(listener: QuestEditsListener): () => void;
    nodeChange(node: QuestNode, change: QuestNodeChange): void;
    /** Changes a node through another request, such as an update that carries words too. */
    nodeChangeThrough(
        node: QuestNode,
        change: QuestNodeChange,
        send: (signal: AbortSignal) => Promise<readonly QuestNode[]>,
        failed: (error: UserError) => void,
    ): void;
    /** `known` are the quests there are, and the nodes in the quest for the other two. */
    questCreate(node: QuestNode, known: QuestNodesKnown): void;
    missionCreate(node: QuestNode, known: QuestNodesKnown): void;
    tasksCreate(nodes: readonly QuestNode[], known: QuestNodesKnown): void;
    /** An event, which may be about a create still waiting for its answer. */
    heard(hint: QuestHint): void;
    /** The reader lost a quest: what they changed there goes with it. */
    questForget(questId: string): void;
    /** Sends one that was never answered again, as the same request, unless it is too old by now. */
    failureRetry(id: string): void;
    failureDismiss(id: string): void;
    /** The server's ID of a node made here, once it has one. */
    idOf(id: string): string;
    /** Whether a node of the server's is known to be one made here. */
    madeHere(id: string): boolean;
    /** What a node made here was first keyed by, so its row stays the same row. */
    keyOf(id: string): string;
    [Symbol.dispose](): void;
}

/** Why an edit was refused, in words that say what to do. */
export function questRefusal(error: unknown): UserError {
    if (error instanceof HappyCloudRequestRefusal) {
        const words = t().quests.refusal;
        if (error.code === "status_unknown")
            return new UserError(words.statusUnknown, error.code, error);
        if (error.code === "status_in_use") {
            const count = questWireOf(error.body)?.count;
            return new UserError(
                words.statusInUse({ count: typeof count === "number" ? count : 1 }),
                error.code,
                error,
            );
        }
        if (error.code === "stale") return new UserError(words.stale, error.code, error);
        if (error.status === 404) return new UserError(words.gone, "not_found", error);
    }
    return happyAgentUserError(error);
}

/** Whether sending the same request again may be answered. */
function retriable(error: unknown): boolean {
    if (error instanceof HappyCloudRequestRefusal) return requestRetriable(error.status);
    if (error instanceof UserError) return error.code === "offline" || error.code === "timed_out";
    return true;
}

/**
 * Sends one write until it is answered, under one mutation ID, and gives up
 * after a while. A refusal ends it at once. One given up may have been carried
 * out, unless every try was turned away: its sender says so. Dropping it by
 * `signal` ends it at once, also in the middle of a try.
 *
 * `first` is when it was first sent, if that was before now: one too old is
 * never sent again. `send` is given what to call once a part of it is done for
 * good, as with a file: what is left counts anew.
 */
export async function questWrite<T>(
    signal: AbortSignal,
    send: (moved: () => void) => Promise<T>,
    first: QuestMoment = questMomentNow(),
): Promise<T> {
    let failures = 0;
    let silences = 0;
    let drop!: () => void;
    const dropped = new Promise<never>((_, reject) => {
        drop = () => reject(signal.reason);
    });
    // Nobody may be waiting for it at the moment.
    dropped.catch(() => undefined);
    const moved = (): void => {
        failures = 0;
        silences = 0;
        first = questMomentNow();
    };
    signal.throwIfAborted();
    if (questWriteLate(first)) throw questUnconfirmed();
    signal.addEventListener("abort", drop, { once: true });
    try {
        for (;;) {
            let wait = 1_000;
            try {
                return await Promise.race([send(moved), dropped]);
            } catch (error) {
                if (questRequestSilent(error)) silences += 1;
                else {
                    failures += 1;
                    wait = Math.min(1_000 * 2 ** (failures - 1), RETRY_LAST_MS);
                }
                if (
                    signal.aborted ||
                    failures >= ATTEMPTS ||
                    silences >= ATTEMPTS_SILENT ||
                    !retriable(error)
                )
                    throw error;
                await Promise.race([new Promise((resolve) => setTimeout(resolve, wait)), dropped]);
                if (questWriteLate(first)) throw error;
            }
        }
    } finally {
        signal.removeEventListener("abort", drop);
    }
}

/** A change nobody can say the outcome of. */
export const questUnconfirmed = (cause?: unknown): UserError =>
    new UserError(t().quests.refusal.changeUnconfirmed, QUEST_UNCONFIRMED, cause);

/** Whether a change was given up without anybody knowing what came of it. */
export const questWriteDoubted = (error: unknown): boolean =>
    error instanceof UserError && error.code === QUEST_UNCONFIRMED;

/** What is known of one change over every time it is sent, also when the reader sends it again. */
export interface QuestTries {
    first?: QuestMoment;
    /** Some try of it may have been carried out. */
    unsure?: boolean;
}

/** Whether one is too old to be sent again, however it is asked for. */
export const questTriesLate = ({ first }: QuestTries): boolean =>
    first !== undefined && questWriteLate(first);

/**
 * Sends one change of the reader's as `questWrite` does; `send` makes the very
 * same request each time. It rejects as unconfirmed when some try may have been
 * carried out and nothing the server said since tells. `tries` is the change's
 * own, kept for as long as it may be sent again.
 */
export async function questChangeWrite<T>(
    signal: AbortSignal,
    send: () => Promise<T>,
    tries: QuestTries,
): Promise<T> {
    const first = (tries.first ??= questMomentNow());
    try {
        return await questWrite(
            signal,
            async () => {
                try {
                    return await send();
                } catch (error) {
                    if (!questTurnedAway(error)) tries.unsure = true;
                    throw error;
                }
            },
            first,
        );
    } catch (error) {
        const gone = error instanceof HappyCloudRequestRefusal && error.status === 404;
        // The server may have forgotten one that old, and says nothing of it then.
        const told = gone || (questJudged(error) && !questWriteLate(first));
        if (signal.aborted || !tries.unsure || told) throw error;
        throw questUnconfirmed(error);
    }
}

/** Reads until there is an answer or a refusal that `settles`, less often each time, or until it is dropped. */
export async function questReadUntil<T>(
    signal: AbortSignal,
    read: () => Promise<T>,
    settles: (error: unknown) => boolean = (error) => !retriable(error),
): Promise<T> {
    for (let wait = 1_000; ; wait = Math.min(wait * 2, READ_LAST_MS)) {
        try {
            return await read();
        } catch (error) {
            if (signal.aborted || settles(error)) throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, wait));
        signal.throwIfAborted();
    }
}

/**
 * The reader's own edits of a connection's quests. Each shows at once wherever
 * the node is shown, and is sent in the order it was made; one still waiting
 * takes the next change of the same node with it. One refused is undone, and
 * says why until dismissed.
 *
 * One whose tries ran out in doubt is set aside, and those after it go on, but
 * for what needs a node it was to make. An event of it or a read of the server
 * then says what became of it, and the reader may send it again.
 */
export function questEditsCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly endpoint: string;
    readonly idCreate: () => string;
}): QuestEdits {
    const life = new AbortController();
    const listeners = new Set<QuestEditsListener>();
    const serverIds = new Map<string, string>();
    const madeIds = new Map<string, string>();
    let jobs: readonly Job[] = [];
    let pending: readonly QuestEdit[] = [];
    let failures: readonly QuestEditFailure[] = [];
    let sending = false;

    const idOf = (id: string): string => serverIds.get(id) ?? id;
    const pendingSet = (next: readonly Job[]): void => {
        jobs = next;
        // What stands in a node that is not shown is not shown either.
        const hidden = new Set<string>();
        pending = next.flatMap(({ edit, read }) => {
            if (!read && !needs(edit, hidden)) return [edit];
            madeAdd(edit, hidden);
            return [];
        });
    };
    const changed = (undone?: readonly string[]): void => {
        for (const listener of listeners) listener.changed(undone);
    };
    /** Whether an edit is about one of these nodes, or puts something in one or after one. */
    const needs = (edit: QuestEdit, ids: ReadonlySet<string>): boolean => {
        if (ids.size === 0) return false;
        if (ids.has(edit.questId)) return true;
        if (edit.kind === "create")
            return edit.nodes.some((node) => node.missionId !== null && ids.has(node.missionId));
        const { missionId, after } = edit.change;
        return [edit.nodeId, missionId, after].some((id) => typeof id === "string" && ids.has(id));
    };
    const madeAdd = (edit: QuestEdit, into: Set<string>): void => {
        if (edit.kind === "create") for (const node of edit.nodes) into.add(node.id);
    };
    const failureDrop = (id: string): void => {
        failures = failures.filter((failure) => failure.id !== id);
    };
    /** Says one, in the place it is said in already. */
    const failurePut = (next: QuestEditFailure): void => {
        failures = failures.some(({ id }) => id === next.id)
            ? failures.map((failure) => (failure.id === next.id ? next : failure))
            : [...failures, next];
    };
    /** Takes a job out with all that needs what it was to make, and answers the nodes they are about. */
    const drop = (job: Job, why: UserError): readonly string[] => {
        const missing = new Set<string>();
        madeAdd(job.edit, missing);
        const gone = [job];
        for (const other of jobs.slice(jobs.indexOf(job) + 1))
            if (needs(other.edit, missing)) {
                madeAdd(other.edit, missing);
                gone.push(other);
            }
        pendingSet(jobs.filter((other) => !gone.includes(other)));
        for (const other of gone) {
            other.reading?.abort();
            failureDrop(other.id);
            if (other !== job) other.failed?.(why);
        }
        return gone.flatMap(({ edit }) =>
            edit.kind === "create" ? edit.nodes.map((node) => node.id) : [edit.nodeId],
        );
    };
    /** One is done: the server answered it with these nodes, or has them so. */
    const settle = (job: Job, nodes: readonly QuestNode[]): void => {
        if (job.edit.kind === "create")
            job.edit.nodes.forEach((made, index) => {
                const node = nodes[index];
                if (!node) return;
                serverIds.set(made.id, node.id);
                // One that was read meanwhile has a row by its own ID, which stays that row.
                madeIds.set(node.id, job.read ? node.id : made.id);
            });
        job.reading?.abort();
        failureDrop(job.id);
        pendingSet(jobs.filter((other) => other !== job));
        for (const listener of listeners) listener.settled(job.edit, nodes);
    };
    /** Its answer never came, but the event did: it was made. */
    const settleMade = (job: Job, edit: QuestEdit & { readonly kind: "create" }): void => {
        const [first] = edit.nodes;
        const [only, ...more] = edit.committed ?? [];
        if (first && only !== undefined && more.length === 0) {
            serverIds.set(first.id, only);
            madeIds.set(only, job.read ? only : first.id);
        } else for (const id of edit.committed ?? []) madeIds.set(id, id);
        settle(job, []);
    };
    /**
     * Takes out of those set aside what a newer change of the reader's decides.
     * The rest is another request, which goes only once it is read what came of
     * the first.
     */
    const overtake = (nodeId: string, change: QuestNodeChange): void => {
        const names = new Set(questNodeChangeNames(change));
        // A place is one thing, whichever part of it a change names.
        if (names.has("after") || names.has("missionId")) names.add("after").add("missionId");
        for (const job of jobs) {
            const { edit, id } = job;
            if (!job.aside || edit.kind !== "change" || idOf(edit.nodeId) !== idOf(nodeId))
                continue;
            const left = questNodeChangeWithout(edit.change, names);
            const count = questNodeChangeNames(left).size;
            if (count === questNodeChangeNames(edit.change).size) continue;
            if (count === 0) {
                job.reading?.abort();
                failureDrop(id);
                pendingSet(jobs.filter((other) => other !== job));
                continue;
            }
            job.id = deps.idCreate();
            job.edit = { ...edit, change: left };
            delete job.request;
            // It is as old as what it is left of: others may have changed the same since.
            job.tries = job.tries.first ? { first: job.tries.first } : {};
            const retry = job.read === true && !questTriesLate(job.tries);
            failures = failures.map((failure) =>
                failure.id === id ? { ...failure, id: job.id, unconfirmed: { retry } } : failure,
            );
            pendingSet(jobs);
        }
    };
    /** Reads what the server has, which decides what is shown of one set aside. */
    const truthRead = (job: Job): void => {
        job.reading?.abort();
        const reading = (job.reading = new AbortController());
        const signal = AbortSignal.any([life.signal, job.own.signal, reading.signal]);
        const { edit } = job;
        const newQuest = edit.kind === "create" && edit.nodes[0]?.kind === "quest";
        const query = new URLSearchParams({
            questId: idOf(edit.questId),
            includeArchived: "true",
        });
        // A quest that may not be there cannot be asked about: any answer says the server is.
        const path = newQuest ? "v0/quest-settings" : `v0/quests/tree?${query.toString()}`;
        void questReadUntil(
            signal,
            () => deps.request("GET", path, undefined, undefined, signal),
            // Any other refusal says nothing of the change, which stays as it is said to be.
            (error) => error instanceof HappyCloudRequestRefusal && error.status === 404,
        ).then(
            (answer) => {
                if (signal.aborted || !jobs.includes(job)) return;
                job.read = true;
                const now = job.edit;
                if (now.kind === "create") {
                    pendingSet(jobs);
                    for (const listener of listeners)
                        listener.doubted?.(newQuest ? null : now.questId);
                    changed(now.nodes.map((node) => node.id));
                    return;
                }
                const page = questTreePageRead(deps.endpoint, answer);
                const nodes = page ? [...page.quests, ...page.missions, ...page.tasks] : [];
                const node = nodes.find((other) => other.id === idOf(now.nodeId));
                failures = failures.map((failure) =>
                    failure.id === job.id
                        ? { ...failure, unconfirmed: { retry: !questTriesLate(job.tries) } }
                        : failure,
                );
                pendingSet(jobs);
                // Its row goes to where the server has it, which moves nothing else.
                changed([now.nodeId]);
                if (job.committed || (node && changeStands(nodes, node, now.change, idOf)))
                    settle(job, node ? [node] : []);
                else if (node) for (const listener of listeners) listener.settled(now, [node]);
            },
            (error: unknown) => {
                // The quest is gone, or is not the reader's to see: its holders hear of it too.
                if (!signal.aborted && jobs.includes(job)) changed(drop(job, questRefusal(error)));
            },
        );
    };
    /** One set aside is too old to be sent again: it is not offered any more. */
    const lateSay = (job: Job): void => {
        const failure = failures.find((other) => other.id === job.id);
        if (!job.aside || !failure?.unconfirmed?.retry) return;
        failurePut({ ...failure, unconfirmed: { retry: false } });
        changed();
    };
    /** The oldest that is not set aside, and needs nothing the server may not have. */
    const nextOf = (): Job | undefined => {
        const missing = new Set<string>();
        return jobs.find(({ edit, aside }) => {
            if (!aside && !needs(edit, missing)) return true;
            madeAdd(edit, missing);
            return false;
        });
    };

    const pump = (): void => {
        const job = sending ? undefined : nextOf();
        if (!job || life.signal.aborted) return;
        sending = true;
        job.started = true;
        if (job.edit.kind === "create") {
            job.edit = { ...job.edit, started: true };
            pendingSet(jobs);
        }
        const signal = AbortSignal.any([life.signal, job.own.signal]);
        const send = () => (job.request ??= job.begin(job.id, job.edit, signal))();
        // What an update carries is its composer's to say, which holds the words.
        void (job.failed ? questWrite(signal, send) : questChangeWrite(signal, send, job.tries))
            .then(
                (nodes) => {
                    if (!life.signal.aborted && jobs.includes(job)) settle(job, nodes);
                },
                (error: unknown) => {
                    if (life.signal.aborted || !jobs.includes(job)) return;
                    const { edit } = job;
                    if (edit.kind === "create" && edit.committed) {
                        settleMade(job, edit);
                        return;
                    }
                    const refused = questRefusal(error);
                    // Making a quest asks nothing of another: only quests being off refuses it so.
                    const refusal =
                        refused.code === "not_found" &&
                        edit.kind === "create" &&
                        edit.nodes[0]?.kind === "quest"
                            ? new UserError(t().app.quests.offDescription, refused.code, error)
                            : refused;
                    const aside = !job.failed && questWriteDoubted(error);
                    const undone = aside ? undefined : drop(job, refusal);
                    // Its composer says that nobody knows; what the server has is read.
                    if (job.failed && !questTurnedAway(error))
                        for (const listener of listeners) listener.doubted?.(edit.questId);
                    if (job.failed) job.failed(refusal);
                    else if (!job.committed)
                        failurePut({
                            id: job.id,
                            title: job.title,
                            error: refusal,
                            questId: idOf(edit.questId),
                            ...(aside
                                ? { unconfirmed: { retry: !questTriesLate(job.tries) } }
                                : {}),
                        });
                    if (aside) {
                        job.aside = true;
                        for (const later of jobs.slice(jobs.indexOf(job) + 1))
                            if (later.edit.kind === "change")
                                overtake(later.edit.nodeId, later.edit.change);
                        if (jobs.includes(job)) {
                            truthRead(job);
                            if (job.tries.first)
                                questWriteLateWatch(job.tries.first, signal, () => lateSay(job));
                        }
                    }
                    changed(undone);
                },
            )
            .finally(() => {
                sending = false;
                pump();
            });
    };
    const add = (job: Omit<Job, "id" | "started" | "own" | "tries">): void => {
        if (life.signal.aborted) return;
        const edit = job.edit;
        if (edit.kind === "change") overtake(edit.nodeId, edit.change);
        const last = jobs.at(-1);
        if (
            last &&
            !last.started &&
            !last.failed &&
            !job.failed &&
            last.edit.kind === "change" &&
            edit.kind === "change" &&
            last.edit.nodeId === edit.nodeId
        ) {
            last.edit = {
                ...last.edit,
                change: questNodeChangeMerge(last.edit.change, edit.change),
            };
            pendingSet(jobs);
        } else
            pendingSet([
                ...jobs,
                {
                    ...job,
                    id: deps.idCreate(),
                    started: false,
                    own: new AbortController(),
                    tries: {},
                },
            ]);
        changed();
        pump();
    };
    const nodeOf = (value: unknown): QuestNode => {
        const node = questNodeRead(deps.endpoint, value);
        if (!node) throw new UserError(t().quests.unreadable);
        return node;
    };
    const changeBegin: Job["begin"] = (mutationId, edit, signal) => {
        if (edit.kind !== "change") return () => Promise.resolve([]);
        const path = `v0/quest-nodes/${encodeURIComponent(idOf(edit.nodeId))}`;
        const body = { ...questNodeChangeWire(edit.change, idOf), mutationId };
        return async () => {
            const answer = await deps.request("PATCH", path, body, undefined, signal);
            return [nodeOf(questWireOf(answer)?.node)];
        };
    };

    return {
        pending: () => pending,
        failures: () => failures,
        listen(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        nodeChange(node, change) {
            // Said first: nothing older may go after it.
            for (const listener of listeners) listener.nodeChanged?.(node.id, change);
            add({
                edit: { kind: "change", questId: node.questId, nodeId: node.id, change },
                title: node.title,
                begin: changeBegin,
            });
        },
        nodeChangeThrough(node, change, send, failed) {
            add({
                edit: { kind: "change", questId: node.questId, nodeId: node.id, change },
                title: node.title,
                begin: (_mutationId, _edit, signal) => () => send(signal),
                failed,
            });
        },
        questCreate(node, known) {
            add({
                edit: { kind: "create", questId: node.id, nodes: [node], after: null, known },
                title: node.title,
                begin: (mutationId, _edit, signal) => async () => {
                    const answer = await deps.request(
                        "POST",
                        "v0/quests",
                        { title: node.title, mutationId },
                        undefined,
                        signal,
                    );
                    return [nodeOf(questWireOf(answer)?.node)];
                },
            });
        },
        missionCreate(node, known) {
            add({
                edit: { kind: "create", questId: node.questId, nodes: [node], known },
                title: node.title,
                begin(mutationId, _edit, signal) {
                    const path = `v0/quests/${encodeURIComponent(idOf(node.questId))}/missions`;
                    const body = { title: node.title, mutationId };
                    return async () => {
                        const answer = await deps.request("POST", path, body, undefined, signal);
                        return [nodeOf(questWireOf(answer)?.node)];
                    };
                },
            });
        },
        tasksCreate(nodes, known) {
            const first = nodes[0];
            if (!first || first.missionId === null) return;
            const missionId = first.missionId;
            add({
                edit: { kind: "create", questId: first.questId, nodes, known },
                title: first.title,
                begin(mutationId, _edit, signal) {
                    const path = `v0/quest-nodes/${encodeURIComponent(idOf(missionId))}/tasks`;
                    const body = {
                        tasks: nodes.map((node) => ({ title: node.title })),
                        mutationId,
                    };
                    return async () => {
                        const answer = await deps.request("POST", path, body, undefined, signal);
                        const tasks = questWireOf(answer)?.tasks;
                        if (!Array.isArray(tasks)) throw new UserError(t().quests.unreadable);
                        return tasks.map(nodeOf);
                    };
                },
            });
        },
        heard(hint) {
            const job =
                hint.mutationId === null
                    ? undefined
                    : jobs.find((other) => other.id === hint.mutationId);
            if (job?.edit.kind === "change" && !job.committed) {
                job.committed = true;
                if (job.aside) truthRead(job);
            }
            if (job?.edit.kind !== "create" || job.edit.committed) return;
            const { edit } = job;
            const ids =
                edit.nodes[0]?.kind === "quest"
                    ? hint.questId === null
                        ? []
                        : [hint.questId]
                    : (hint.nodeIds ?? []).filter(
                          (id) => id !== hint.questId && !edit.known.has(id),
                      );
            if (ids.length === 0) return;
            const made = { ...edit, committed: new Set(ids) };
            job.edit = made;
            if (job.aside) {
                settleMade(job, made);
                pump();
                return;
            }
            pendingSet(jobs);
            changed();
        },
        questForget(questId) {
            const gone = jobs.filter((job) => idOf(job.edit.questId) === questId);
            pendingSet(jobs.filter((job) => !gone.includes(job)));
            for (const job of gone) job.own.abort();
            failures = failures.filter((failure) => idOf(failure.questId) !== questId);
            changed();
        },
        failureRetry(id) {
            const job = jobs.find((other) => other.id === id);
            const failure = failures.find((other) => other.id === id);
            if (!job?.aside || !failure?.unconfirmed?.retry) return;
            if (questTriesLate(job.tries)) {
                // What the server has is all there is to say of it now.
                lateSay(job);
                truthRead(job);
                return;
            }
            job.reading?.abort();
            delete job.aside;
            if (job.edit.kind === "create" && job.read)
                // It may be listed by now, and one row is enough: what is said of it stays instead.
                failurePut({ ...failure, unconfirmed: { retry: false } });
            else {
                delete job.read;
                failureDrop(id);
            }
            pendingSet(jobs);
            changed();
            pump();
        },
        failureDismiss(id) {
            if (!failures.some((failure) => failure.id === id)) return;
            failureDrop(id);
            const job = jobs.find((other) => other.id === id);
            // What the server has is read all the same, and shown.
            if (job?.aside && job.edit.kind === "change" && !job.read) job.committed = true;
            changed(job?.aside && !job.committed ? drop(job, questRefusal(undefined)) : undefined);
        },
        idOf,
        madeHere: (id) => madeIds.has(id),
        keyOf: (id) => madeIds.get(id) ?? id,
        [Symbol.dispose]() {
            life.abort();
            listeners.clear();
        },
    };
}
