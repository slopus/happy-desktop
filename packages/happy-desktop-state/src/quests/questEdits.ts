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
import { questNodeRead, questWireOf } from "./questNodeRead.js";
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
      };

/** An edit the server refused, or that never reached it. It is undone already. */
export interface QuestEditFailure {
    readonly id: string;
    /** What it was about, as it was called then. */
    readonly title: string;
    readonly error: UserError;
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
    questCreate(node: QuestNode): void;
    missionCreate(node: QuestNode): void;
    tasksCreate(nodes: readonly QuestNode[]): void;
    failureDismiss(id: string): void;
    /** The server's ID of a node made here, once it has one. */
    idOf(id: string): string;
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
        void questWrite(life.signal, () => job.send(job.id, job.edit))
            .then(
                (nodes) => {
                    if (life.signal.aborted) return;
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
                    if (life.signal.aborted) return;
                    const refusal = questRefusal(error);
                    let left = jobs.filter((other) => other !== job);
                    if (job.edit.kind === "create") {
                        const made = new Set(job.edit.nodes.map((node) => node.id));
                        left = left.filter((other) => !dependsOn(other.edit, made));
                    }
                    pendingSet(left);
                    if (job.failed) job.failed(refusal);
                    else failures = [...failures, { id: job.id, title: job.title, error: refusal }];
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
        questCreate(node) {
            add({
                edit: { kind: "create", questId: node.id, nodes: [node], after: null },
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
        missionCreate(node) {
            add({
                edit: { kind: "create", questId: node.questId, nodes: [node] },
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
        tasksCreate(nodes) {
            const first = nodes[0];
            if (!first || first.missionId === null) return;
            const missionId = first.missionId;
            add({
                edit: { kind: "create", questId: first.questId, nodes },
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
        failureDismiss(id) {
            const left = failures.filter((failure) => failure.id !== id);
            if (left.length === failures.length) return;
            failures = left;
            changed();
        },
        idOf,
        keyOf: (id) => madeIds.get(id) ?? id,
        [Symbol.dispose]() {
            life.abort();
            listeners.clear();
        },
    };
}
