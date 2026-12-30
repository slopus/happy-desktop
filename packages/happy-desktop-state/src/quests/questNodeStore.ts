import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import { questRefusal, questWrite, type QuestEditFailure, type QuestEdits } from "./questEdits.js";
import { questFollowCreate, questSubscribers } from "./questFollow.js";
import { questNodeChanged, type QuestNodeChange } from "./questNodeChanges.js";
import { questNodeDetailRead, questWireOf } from "./questNodeRead.js";
import type { QuestNode, QuestNodeDetail } from "./questNodeTypes.js";

export interface QuestNodeSnapshot {
    /** `gone` once the server says the reader has no such node: deleted, or not theirs to see. */
    readonly phase: "loading" | "ready" | "gone";
    /**
     * Its page with the reader's own edits. What was last read stays through a
     * failure, and goes with the node: nothing of one the reader may not see is kept.
     */
    readonly detail: QuestNodeDetail | null;
    /** The IDs of its documents, which outlast it: what the reader wrote in them may be unsent. */
    readonly documentIds: readonly string[];
    readonly error: UserError | null;
    readonly offline: boolean;
    readonly failures: readonly QuestEditFailure[];
    /** Its workflow document is being made or taken out of use. */
    readonly workflowChanging: boolean;
    readonly workflowFailure: UserError | null;
}

/** One quest's, mission's or task's page. Subscribing reads and follows it. */
export interface QuestNodeStore {
    get(): QuestNodeSnapshot;
    subscribe(listener: () => void): () => void;
    nodeRetry(): void;
    nodeChange(change: QuestNodeChange): void;
    /** Gives it a workflow document, the one it had before if there was one. */
    workflowStart(): void;
    /** Takes its workflow document out of use; its text is kept. */
    workflowStop(): void;
    workflowFailureDismiss(): void;
    failureDismiss(id: string): void;
    [Symbol.dispose](): void;
}

export function questNodeStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly endpoint: string;
    readonly edits: QuestEdits;
    readonly access: QuestAccess;
    readonly idCreate: () => string;
    readonly nodeId: string;
}): QuestNodeStore {
    const { access, edits } = deps;
    const id = (): string => edits.idOf(deps.nodeId);
    const path = (): string => `v0/quest-nodes/${encodeURIComponent(id())}`;
    const life = new AbortController();
    /** As the server last answered. */
    let held: QuestNodeDetail | null = null;
    let clock = 0;
    let snapshot: QuestNodeSnapshot = {
        phase: "loading",
        detail: null,
        documentIds: [],
        error: null,
        offline: false,
        failures: edits.failures(),
        workflowChanging: false,
        workflowFailure: null,
    };
    const publish = (next: Partial<QuestNodeSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            (Object.keys(merged) as (keyof QuestNodeSnapshot)[]).every(
                (key) => merged[key] === snapshot[key],
            )
        )
            return;
        snapshot = merged;
        subscribers.notify();
    };
    const edited = (): QuestNodeDetail | null => {
        if (!held) return null;
        let node: QuestNode = held.node;
        const titles = new Map<string, string>();
        for (const edit of edits.pending()) {
            if (edit.kind !== "change") continue;
            const nodeId = edits.idOf(edit.nodeId);
            if (nodeId === node.id) node = questNodeChanged(node, edit.change);
            else if (edit.change.title !== undefined) titles.set(nodeId, edit.change.title);
        }
        const path = held.path.some((parent) => titles.has(parent.id))
            ? held.path.map((parent) => ({
                  ...parent,
                  title: titles.get(parent.id) ?? parent.title,
              }))
            : held.path;
        const next = { ...held, node, path };
        return snapshot.detail && deepEqual(snapshot.detail, next) ? snapshot.detail : next;
    };
    const derive = (next: Partial<QuestNodeSnapshot> = {}): void =>
        publish({ ...next, detail: edited(), failures: edits.failures() });

    const questId = (): string | null => access.questOf(deps.nodeId);
    /** Lets go of all the server said about it. */
    const forget = (phase: "loading" | "gone"): void => {
        held = null;
        clock += 1;
        publish({
            phase,
            detail: null,
            error: null,
            failures: edits.failures(),
            workflowChanging: false,
            workflowFailure: null,
        });
    };

    const follow = questFollowCreate({
        sync: deps.sync,
        concerns: (hint) =>
            hint.questId === null || questId() === null || hint.questId === questId(),
        connected: (connected) => publish({ offline: !connected }),
        async read(signal) {
            const at = clock;
            const mark = access.mark();
            let answer: unknown;
            try {
                answer = await deps.request("GET", path(), undefined, undefined, signal);
            } catch (error) {
                if (signal.aborted) return "done";
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    forget("gone");
                    const own = questId();
                    if (own === id()) access.lost(own);
                    else if (own !== null) access.check(own);
                    return "done";
                }
                publish({ error: happyAgentUserError(error) });
                return "retry";
            }
            if (signal.aborted) return "done";
            const detail = questNodeDetailRead(deps.endpoint, answer);
            if (!detail) {
                publish({ error: new UserError(t().quests.unreadable) });
                return "retry";
            }
            // Asked for before the quest went: it was already dropped.
            if (!access.adopts(detail.node.questId, mark)) return "done";
            access.nodeKnown(detail.node.id, detail.node.questId);
            if (clock !== at) {
                // The reader's own change was answered meanwhile, and is newer.
                follow.readSoon();
                if (held) return "done";
            }
            held = detail;
            const documentIds = [detail.documentId, detail.workflowDocumentId].filter(
                (documentId) => documentId !== null,
            );
            derive({
                phase: "ready",
                error: null,
                documentIds: deepEqual(documentIds, snapshot.documentIds)
                    ? snapshot.documentIds
                    : documentIds,
            });
            return "done";
        },
    });
    const subscribers = questSubscribers(follow, access);
    const holdStop = access.hold({
        questId,
        followed: subscribers.active,
        forget: (gone) => forget(gone ? "gone" : "loading"),
        documentIds: () => snapshot.documentIds,
    });
    const editsStop = edits.listen({
        changed: () => derive(),
        settled(_edit, nodes) {
            const node = nodes.find((answered) => answered.id === id());
            if (node && held) {
                clock += 1;
                held = { ...held, node: questNodeAnswered(held.node, node) };
                follow.readSoon();
            }
            derive();
        },
    });
    const workflow = (send: (mutationId: string) => Promise<string | null>): void => {
        if (snapshot.workflowChanging) return;
        const mutationId = deps.idCreate();
        publish({ workflowChanging: true, workflowFailure: null });
        void questWrite(life.signal, () => send(mutationId)).then(
            (workflowDocumentId) => {
                if (life.signal.aborted) return;
                clock += 1;
                if (held) held = { ...held, workflowDocumentId };
                derive({ workflowChanging: false });
                follow.readSoon();
            },
            (error: unknown) => {
                if (!life.signal.aborted)
                    publish({ workflowChanging: false, workflowFailure: questRefusal(error) });
            },
        );
    };

    return {
        get: () => snapshot,
        subscribe: subscribers.subscribe,
        nodeRetry() {
            publish({ error: null });
            follow.readNow();
        },
        nodeChange(change) {
            const own = questId();
            if (held) edits.nodeChange(edited()?.node ?? held.node, change);
            // Written in a field that went with the node: its words are kept to be copied.
            else if (own !== null) edits.wordsKeep(own, change);
        },
        workflowStart: () =>
            workflow(async (mutationId) => {
                const answer = questWireOf(
                    await deps.request("PUT", `${path()}/workflow`, { mutationId }),
                );
                const documentId = answer?.workflowDocumentId;
                if (typeof documentId !== "string") throw new UserError(t().quests.unreadable);
                return documentId;
            }),
        workflowStop: () =>
            workflow(async (mutationId) => {
                await deps.request(
                    "DELETE",
                    `${path()}/workflow?mutationId=${encodeURIComponent(mutationId)}`,
                );
                return null;
            }),
        workflowFailureDismiss: () => publish({ workflowFailure: null }),
        failureDismiss: (failureId) => edits.failureDismiss(failureId),
        [Symbol.dispose]() {
            life.abort();
            editsStop();
            holdStop();
            subscribers.dispose();
        },
    };
}

/** A write's answer over the node held; one that names a quest without its task keeps the task. */
export function questNodeAnswered(held: QuestNode, answered: QuestNode): QuestNode {
    return answered.quest && answered.quest.taskId === null && held.quest
        ? { ...answered, quest: held.quest }
        : answered;
}
