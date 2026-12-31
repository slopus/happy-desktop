import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import {
    questChangeWrite,
    questRefusal,
    questTriesLate,
    questUnconfirmed,
    questWriteDoubted,
    type QuestEditFailure,
    type QuestEdits,
    type QuestTries,
    type QuestWriteFailure,
} from "./questEdits.js";
import { questFollowCreate, questSubscribers } from "./questFollow.js";
import { questReadTurn, type QuestGrantSight } from "./questGrantSight.js";
import { questWriteLateWatch } from "./questSameWrite.js";
import { questNodeChanged, type QuestNodeChange } from "./questNodeChanges.js";
import { questGrantsHere } from "./questGrantsStore.js";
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
    readonly error: UserError | null;
    readonly offline: boolean;
    readonly failures: readonly QuestEditFailure[];
    /** Its workflow document is being made or taken out of use. */
    readonly workflowChanging: boolean;
    readonly workflowFailure: QuestWriteFailure | null;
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
    /** Sends one that could not be confirmed again. */
    workflowRetry(): void;
    workflowFailureDismiss(): void;
    /** Sends one that could not be confirmed again. */
    failureRetry(id: string): void;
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
    /** Which agents of a quest the reader may see named in its grants. */
    readonly sight: (questId: string) => QuestGrantSight;
}): QuestNodeStore {
    const { access, edits } = deps;
    const id = (): string => edits.idOf(deps.nodeId);
    const path = (): string => `v0/quest-nodes/${encodeURIComponent(id())}`;
    /** Holds the writes on their way; another one once the reader lost what they are about. */
    let writes = new AbortController();
    /** As the server last answered. */
    let held: QuestNodeDetail | null = null;
    let heldBegan = 0;
    let clock = 0;
    let sightStop: (() => void) | undefined;
    /** The change of its workflow nobody knows the outcome of. */
    let workflowDoubted: {
        readonly on: boolean;
        readonly again: () => void;
        readonly tries: QuestTries;
    } | null = null;
    let snapshot: QuestNodeSnapshot = {
        phase: "loading",
        detail: null,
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
        const grants = held.grants && deps.sight(held.node.questId).seen(held.grants, heldBegan);
        const next = { ...held, node, path, grants };
        return snapshot.detail && deepEqual(snapshot.detail, next) ? snapshot.detail : next;
    };
    const derive = (next: Partial<QuestNodeSnapshot> = {}): void =>
        publish({ ...next, detail: edited(), failures: edits.failures() });

    const questId = (): string | null => access.questOf(deps.nodeId);
    /** Lets go of all the server said about it. */
    const forget = (phase: "loading" | "gone"): void => {
        held = null;
        clock += 1;
        if (phase === "gone") {
            writes.abort();
            writes = new AbortController();
        }
        workflowDoubted = null;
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
            const began = questReadTurn();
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
                    else {
                        access.nodeLost(id());
                        if (own !== null) access.check(own);
                    }
                    return "done";
                }
                publish({ error: happyAgentUserError(error) });
                return "retry";
            }
            if (signal.aborted) return "done";
            const detail = questNodeDetailRead(deps.endpoint, answer, questGrantsHere(deps.sync));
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
            if (detail.canGrant === false) access.ownerLost(detail.node.questId);
            // An answer that does not say who may grant leaves it as it was last said.
            held = { ...detail, canGrant: detail.canGrant ?? held?.canGrant ?? false };
            heldBegan = began;
            if (detail.grants) {
                const sight = deps.sight(detail.node.questId);
                sightStop ??= sight.subscribe(sightChanged);
                sight.grantsRead(detail.node.id, detail.grants, began);
            }
            // As the server has it: it was done, whatever became of the answer.
            const done = workflowDoubted?.on === (held.workflowDocumentId !== null);
            if (done) workflowDoubted = null;
            derive({ phase: "ready", error: null, ...(done ? { workflowFailure: null } : {}) });
            return "done";
        },
    });
    const sightChanged = (): void => {
        const grants = held?.grants;
        if (!held || !grants) return;
        // One it names was left out by another list: only a later read of this one tells.
        if (deps.sight(held.node.questId).seen(grants, heldBegan) !== grants) follow.readSoon();
        derive();
    };
    const subscribers = questSubscribers(follow, access);
    const holdStop = access.hold({
        questId,
        nodeId: id,
        followed: subscribers.active,
        forget: (gone) => forget(gone ? "gone" : "loading"),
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
    const workflow = (
        on: boolean,
        send: (path: string, mutationId: string, signal: AbortSignal) => Promise<string | null>,
    ): void => {
        if (snapshot.workflowChanging) return;
        const mutationId = deps.idCreate();
        const { signal } = writes;
        // The same request each time, whatever the node is called by then.
        const own = `${path()}/workflow`;
        workflowRun(on, () => send(own, mutationId, signal), signal);
    };
    const workflowRun = (
        on: boolean,
        send: () => Promise<string | null>,
        signal: AbortSignal,
        tries: QuestTries = {},
    ): void => {
        workflowDoubted = null;
        publish({ workflowChanging: true, workflowFailure: null });
        void questChangeWrite(signal, send, tries).then(
            (workflowDocumentId) => {
                if (signal.aborted) return;
                clock += 1;
                if (held) held = { ...held, workflowDocumentId };
                derive({ workflowChanging: false });
                follow.readSoon();
            },
            (error: unknown) => {
                if (signal.aborted) return;
                const refusal = questRefusal(error);
                if (!questWriteDoubted(error)) {
                    publish({ workflowChanging: false, workflowFailure: { error: refusal } });
                    return;
                }
                const own = { on, again: () => workflowRun(on, send, signal, tries), tries };
                workflowDoubted = own;
                publish({ workflowChanging: false });
                workflowDoubtSay();
                if (tries.first)
                    questWriteLateWatch(tries.first, signal, () => {
                        if (workflowDoubted === own) workflowDoubtSay();
                    });
                // Only a read that begins after this says what came of it.
                clock += 1;
                follow.readNow();
            },
        );
    };
    const workflowDoubtSay = (): void => {
        if (!workflowDoubted) return;
        const retry = !questTriesLate(workflowDoubted.tries);
        publish({ workflowFailure: { error: questUnconfirmed(), unconfirmed: { retry } } });
    };

    return {
        get: () => snapshot,
        subscribe: subscribers.subscribe,
        nodeRetry() {
            publish({ error: null });
            follow.readNow();
        },
        nodeChange(change) {
            // A field left as the node went still says what was in it.
            if (held) edits.nodeChange(edited()?.node ?? held.node, change);
        },
        workflowStart: () =>
            workflow(true, async (own, mutationId, signal) => {
                const answer = questWireOf(
                    await deps.request("PUT", own, { mutationId }, undefined, signal),
                );
                const documentId = answer?.workflowDocumentId;
                if (typeof documentId !== "string") throw new UserError(t().quests.unreadable);
                return documentId;
            }),
        workflowStop: () =>
            workflow(false, async (own, mutationId, signal) => {
                await deps.request(
                    "DELETE",
                    `${own}?mutationId=${encodeURIComponent(mutationId)}`,
                    undefined,
                    undefined,
                    signal,
                );
                return null;
            }),
        workflowRetry() {
            if (!workflowDoubted) return;
            if (!questTriesLate(workflowDoubted.tries)) {
                workflowDoubted.again();
                return;
            }
            workflowDoubtSay();
            clock += 1;
            follow.readNow();
        },
        workflowFailureDismiss() {
            workflowDoubted = null;
            publish({ workflowFailure: null });
        },
        failureRetry: (failureId) => edits.failureRetry(failureId),
        failureDismiss: (failureId) => edits.failureDismiss(failureId),
        [Symbol.dispose]() {
            sightStop?.();
            writes.abort();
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
