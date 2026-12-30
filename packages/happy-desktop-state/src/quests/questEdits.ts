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

/** How often one edit is sent before it is undone; the waits between double from a second. */
const ATTEMPTS = 5;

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
    /** What of it the reader wrote themself. */
    readonly words: readonly string[];
}

export interface QuestEditsListener {
    /** The edits on their way changed, or a failure did. */
    changed(): void;
    /** One was answered with these nodes, and is no longer on its way. */
    settled(edit: QuestEdit, nodes: readonly QuestNode[]): void;
}

interface Job {
    readonly id: string;
    edit: QuestEdit;
    readonly title: string;
    started: boolean;
    readonly send: (mutationId: string, edit: QuestEdit) => Promise<readonly QuestNode[]>;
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
        send: (mutationId: string) => Promise<readonly QuestNode[]>,
        failed: (error: UserError) => void,
    ): void;
    /** `known` are the quests there are, and the nodes in the quest for the other two. */
    questCreate(node: QuestNode, known: QuestNodesKnown): void;
    missionCreate(node: QuestNode, known: QuestNodesKnown): void;
    tasksCreate(nodes: readonly QuestNode[], known: QuestNodesKnown): void;
    /** An event, which may be about a create still waiting for its answer. */
    heard(hint: QuestHint): void;
    /** The reader lost a quest: what they changed there goes, but for words of their own. */
    questForget(questId: string): void;
    /** Keeps the words of a change that has no node to go to any more. */
    wordsKeep(questId: string, change: QuestNodeChange): void;
    /** The reader's own words about a quest that never reached the server. */
    wordsUnsent(questId: string): readonly string[];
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

/** What a reader wrote in a change, whatever field it was for. */
export function questChangeWords(change: QuestNodeChange): readonly string[] {
    return [
        change.title,
        change.blockedReason,
        ...Object.values(change.fields ?? {}).flat(),
    ].filter((value): value is string => typeof value === "string" && value.trim() !== "");
}

const editWords = (edit: QuestEdit): readonly string[] =>
    edit.kind === "create" ? edit.nodes.map((node) => node.title) : questChangeWords(edit.change);

/** Whether sending the same request again may be answered. */
function retriable(error: unknown): boolean {
    if (error instanceof HappyCloudRequestRefusal) return requestRetriable(error.status);
    if (error instanceof UserError) return error.code === "offline" || error.code === "timed_out";
    return true;
}

/**
 * Sends one write until it is answered, under one mutation ID, and gives up
 * after a while. A refusal ends it at once.
 */
export async function questWrite<T>(signal: AbortSignal, send: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
        try {
            return await send();
        } catch (error) {
            if (signal.aborted || attempt >= ATTEMPTS || !retriable(error)) throw error;
            await new Promise<void>((resolve) => {
                const finish = (): void => {
                    clearTimeout(timer);
                    signal.removeEventListener("abort", finish);
                    resolve();
                };
                const timer = setTimeout(finish, 1_000 * 2 ** (attempt - 1));
                signal.addEventListener("abort", finish, { once: true });
            });
            if (signal.aborted) throw error;
        }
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
    const changed = (): void => {
        for (const listener of listeners) listener.changed();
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
        void questWrite(life.signal, () => job.send(job.id, job.edit))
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
                    const refusal = questRefusal(error);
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
                                words: editWords(job.edit),
                            },
                        ];
                    changed();
                },
            )
            .finally(() => {
                sending = false;
                pump();
            });
    };
    const add = (job: Omit<Job, "id" | "started">): void => {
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
        } else pendingSet([...jobs, { ...job, id: deps.idCreate(), started: false }]);
        changed();
        pump();
    };
    const nodeOf = (value: unknown): QuestNode => {
        const node = questNodeRead(deps.endpoint, value);
        if (!node) throw new UserError(t().quests.unreadable);
        return node;
    };
    const changeSend = async (
        mutationId: string,
        edit: QuestEdit,
    ): Promise<readonly QuestNode[]> => {
        if (edit.kind !== "change") return [];
        const answer = await deps.request(
            "PATCH",
            `v0/quest-nodes/${encodeURIComponent(idOf(edit.nodeId))}`,
            { ...questNodeChangeWire(edit.change, idOf), mutationId },
        );
        return [nodeOf(questWireOf(answer)?.node)];
    };

    return {
        pending: () => pending,
        failures: () => failures,
        listen(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        nodeChange(node, change) {
            add({
                edit: { kind: "change", questId: node.questId, nodeId: node.id, change },
                title: node.title,
                send: changeSend,
            });
        },
        nodeChangeThrough(node, change, send, failed) {
            add({
                edit: { kind: "change", questId: node.questId, nodeId: node.id, change },
                title: node.title,
                send,
                failed,
            });
        },
        questCreate(node, known) {
            add({
                edit: { kind: "create", questId: node.id, nodes: [node], after: null, known },
                title: node.title,
                async send(mutationId) {
                    const answer = await deps.request("POST", "v0/quests", {
                        title: node.title,
                        mutationId,
                    });
                    return [nodeOf(questWireOf(answer)?.node)];
                },
            });
        },
        missionCreate(node, known) {
            add({
                edit: { kind: "create", questId: node.questId, nodes: [node], known },
                title: node.title,
                async send(mutationId) {
                    const answer = await deps.request(
                        "POST",
                        `v0/quests/${encodeURIComponent(idOf(node.questId))}/missions`,
                        { title: node.title, mutationId },
                    );
                    return [nodeOf(questWireOf(answer)?.node)];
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
                async send(mutationId) {
                    const answer = await deps.request(
                        "POST",
                        `v0/quest-nodes/${encodeURIComponent(idOf(missionId))}/tasks`,
                        { tasks: nodes.map((node) => ({ title: node.title })), mutationId },
                    );
                    const tasks = questWireOf(answer)?.tasks;
                    if (!Array.isArray(tasks)) throw new UserError(t().quests.unreadable);
                    return tasks.map(nodeOf);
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
            const own = (id: string): boolean => idOf(id) === questId;
            const error = new UserError(t().quests.refusal.gone, "not_found");
            const gone = jobs.filter((job) => own(job.edit.questId));
            // One sent through a composer is the composer's to answer for.
            pendingSet(jobs.filter((job) => !gone.includes(job) || job.failed !== undefined));
            failures = [
                ...failures,
                ...gone
                    .filter((job) => job.failed === undefined)
                    .map((job) => ({
                        id: job.id,
                        title: job.title,
                        error,
                        questId,
                        words: editWords(job.edit),
                    })),
            ].flatMap((failure) =>
                !own(failure.questId)
                    ? [failure]
                    : failure.words.length === 0
                      ? []
                      : // Named by what the reader wrote, not by what the server called it.
                        [{ ...failure, title: failure.words.join(" · ") }],
            );
            changed();
        },
        wordsKeep(questId, change) {
            const words = questChangeWords(change);
            if (words.length === 0) return;
            failures = [
                ...failures,
                {
                    id: deps.idCreate(),
                    title: words.join(" · "),
                    error: new UserError(t().quests.refusal.gone, "not_found"),
                    questId,
                    words,
                },
            ];
            changed();
        },
        wordsUnsent: (questId) =>
            failures.flatMap((failure) => (failure.questId === questId ? failure.words : [])),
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
