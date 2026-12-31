import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { UserError } from "../types.js";
import { requestRetriable } from "../utils/requestRetriable.js";
import {
    questNodeChangeMerge,
    questNodeChangeWire,
    type QuestNodeChange,
} from "./questNodeChanges.js";
import { questNodeRead, questWireOf, type QuestHint } from "./questNodeRead.js";
import type { QuestNode } from "./questNodeTypes.js";
import { questRequestSilent } from "./questRequest.js";
import { questMomentNow, questWriteLate } from "./questSameWrite.js";

/** How often one edit is sent before it is undone; the waits between double from a second. */
const ATTEMPTS = 5;
const RETRY_LAST_MS = 8_000;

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

/** An edit the server refused, or that never reached it. It is undone already. */
export interface QuestEditFailure {
    readonly id: string;
    /** What it was about, as it was called then. */
    readonly title: string;
    readonly error: UserError;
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
}

interface Job {
    readonly id: string;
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
 * after a while. A refusal ends it at once. One that got no answer at all may
 * have been carried out, so it is not given up: the same ID has the server
 * answer it without doing it twice, until it is too old for that. Dropping it
 * by `signal` ends it at once, also in the middle of a try.
 */
export async function questWrite<T>(signal: AbortSignal, send: () => Promise<T>): Promise<T> {
    const first = questMomentNow();
    let failures = 0;
    /** Some try got no answer. */
    let unsure = false;
    let drop!: () => void;
    const dropped = new Promise<never>((_, reject) => {
        drop = () => reject(signal.reason);
    });
    // Nobody may be waiting for it at the moment.
    dropped.catch(() => undefined);
    signal.throwIfAborted();
    signal.addEventListener("abort", drop, { once: true });
    try {
        for (;;) {
            let wait = 1_000;
            try {
                return await Promise.race([send(), dropped]);
            } catch (error) {
                if (questRequestSilent(error)) unsure = true;
                else {
                    failures += 1;
                    wait = Math.min(1_000 * 2 ** (failures - 1), RETRY_LAST_MS);
                }
                if (signal.aborted || (failures >= ATTEMPTS && !unsure) || !retriable(error))
                    throw error;
                await Promise.race([new Promise((resolve) => setTimeout(resolve, wait)), dropped]);
                if (questWriteLate(first)) throw error;
            }
        }
    } finally {
        signal.removeEventListener("abort", drop);
    }
}

/**
 * The reader's own edits of a connection's quests. Each shows at once wherever
 * the node is shown, and is sent in the order it was made; one still waiting
 * takes the next change of the same node with it. One refused is undone, and
 * says why until dismissed.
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
        pending = next.map((job) => job.edit);
    };
    const changed = (undone?: readonly string[]): void => {
        for (const listener of listeners) listener.changed(undone);
    };
    /** A node made here that was never made on the server, and all that was done to it since. */
    const dependsOn = (edit: QuestEdit, ids: ReadonlySet<string>): boolean => {
        if (ids.has(edit.questId)) return true;
        if (edit.kind === "create")
            return edit.nodes.some((node) => node.missionId !== null && ids.has(node.missionId));
        return (
            ids.has(edit.nodeId) ||
            (edit.change.missionId !== undefined && ids.has(edit.change.missionId))
        );
    };

    const pump = (): void => {
        const job = jobs[0];
        if (sending || !job || life.signal.aborted) return;
        sending = true;
        job.started = true;
        if (job.edit.kind === "create") {
            job.edit = { ...job.edit, started: true };
            pendingSet(jobs);
        }
        const signal = AbortSignal.any([life.signal, job.own.signal]);
        let send: (() => Promise<readonly QuestNode[]>) | undefined;
        void questWrite(signal, async () => (send ??= job.begin(job.id, job.edit, signal))())
            .then(
                (nodes) => {
                    if (life.signal.aborted || !jobs.includes(job)) return;
                    if (job.edit.kind === "create")
                        job.edit.nodes.forEach((made, index) => {
                            const node = nodes[index];
                            if (!node) return;
                            serverIds.set(made.id, node.id);
                            madeIds.set(node.id, made.id);
                        });
                    pendingSet(jobs.filter((other) => other !== job));
                    for (const listener of listeners) listener.settled(job.edit, nodes);
                },
                (error: unknown) => {
                    if (life.signal.aborted || !jobs.includes(job)) return;
                    const refused = questRefusal(error);
                    // Making a quest asks nothing of another: only quests being off refuses it so.
                    const refusal =
                        refused.code === "not_found" &&
                        job.edit.kind === "create" &&
                        job.edit.nodes[0]?.kind === "quest"
                            ? new UserError(t().app.quests.offDescription, refused.code, error)
                            : refused;
                    let left = jobs.filter((other) => other !== job);
                    if (job.edit.kind === "create" && job.edit.committed) {
                        // Its answer never came, but the event did: it was made.
                        const [first] = job.edit.nodes;
                        const [only, ...more] = job.edit.committed;
                        if (first && only !== undefined && more.length === 0) {
                            serverIds.set(first.id, only);
                            madeIds.set(only, first.id);
                        } else for (const id of job.edit.committed) madeIds.set(id, id);
                        pendingSet(left);
                        for (const listener of listeners) listener.settled(job.edit, []);
                        return;
                    }
                    if (job.edit.kind === "create") {
                        const made = new Set(job.edit.nodes.map((node) => node.id));
                        left = left.filter((other) => !dependsOn(other.edit, made));
                    }
                    const undone = jobs
                        .filter((other) => !left.includes(other))
                        .flatMap(({ edit }) =>
                            edit.kind === "create"
                                ? edit.nodes.map((node) => node.id)
                                : [edit.nodeId],
                        );
                    pendingSet(left);
                    if (job.failed) job.failed(refusal);
                    else
                        failures = [
                            ...failures,
                            {
                                id: job.id,
                                title: job.title,
                                error: refusal,
                                questId: idOf(job.edit.questId),
                            },
                        ];
                    changed(undone);
                },
            )
            .finally(() => {
                sending = false;
                pump();
            });
    };
    const add = (job: Omit<Job, "id" | "started" | "own">): void => {
        if (life.signal.aborted) return;
        const last = jobs.at(-1);
        const edit = job.edit;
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
                { ...job, id: deps.idCreate(), started: false, own: new AbortController() },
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
            job.edit = { ...edit, committed: new Set(ids) };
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
        failureDismiss(id) {
            const left = failures.filter((failure) => failure.id !== id);
            if (left.length === failures.length) return;
            failures = left;
            changed();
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
