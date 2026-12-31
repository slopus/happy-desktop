import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    taskArtifactAgents,
    taskArtifactRouteMissing,
    taskArtifactsJudged,
    taskArtifactsShown,
    taskArtifactsWithheld,
    type TaskArtifactAccess,
    type TaskArtifactVerdicts,
    type TaskArtifactWithheld,
} from "../taskContent/taskArtifactAccess.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import type { QuestEdits } from "./questEdits.js";
import { questSubscribers } from "./questFollow.js";
import {
    questNodeChangeMerge,
    questNodeChangeWire,
    type QuestNodeChange,
} from "./questNodeChanges.js";
import {
    AUTHOR_HIDDEN,
    questFeedItemRead,
    questFeedPageRead,
    questNodeRead,
    questWireOf,
    type QuestHint,
} from "./questNodeRead.js";
import {
    questArtifactKey,
    type QuestArtifactName,
    type QuestAuthor,
    type QuestFeedItem,
    type QuestNode,
    type QuestWorker,
} from "./questNodeTypes.js";
import { questOutboxCreate, type QuestSending } from "./questOutbox.js";
import { questPagesCreate, type QuestList } from "./questPages.js";
import {
    questDraftAttachments,
    questDraftFilesCreate,
    questDraftFilesReady,
    type QuestDraftFile,
} from "./questUploads.js";

/** An artifact chosen to be linked, and what it is called. */
export interface QuestArtifactChoice extends QuestArtifactName {
    readonly title: string;
    /** Its name is hidden until the server confirms it, for this reason: `title` says nothing of it. */
    readonly withheld?: TaskArtifactWithheld;
}

/** What the reader is writing: words, field changes, artifacts and files, any of them. */
export interface QuestUpdateDraft {
    readonly text: string;
    readonly change: QuestNodeChange;
    readonly artifacts: readonly QuestArtifactChoice[];
    readonly files: readonly QuestDraftFile[];
}

export interface QuestFeedSnapshot extends QuestList<QuestFeedItem> {
    readonly draft: QuestUpdateDraft;
    /** Something is in the draft and all its files are there. */
    readonly sendable: boolean;
    readonly sending: readonly QuestSending<QuestUpdateDraft>[];
}

/** What happened in one node and below it, and the update being written for it. */
export interface QuestFeedStore {
    get(): QuestFeedSnapshot;
    subscribe(listener: () => void): () => void;
    olderLoad(): void;
    feedRetry(): void;
    draftTextUpdate(text: string): void;
    /** What the update changes, whole. */
    draftChangeUpdate(change: QuestNodeChange): void;
    draftArtifactAdd(artifact: QuestArtifactChoice): void;
    draftArtifactRemove(artifact: QuestArtifactName): void;
    draftFilesAdd(files: readonly File[]): void;
    draftFileRetry(id: string): void;
    draftFileRemove(id: string): void;
    /** Posts the draft about `node`, as it stands now. */
    draftSubmit(node: QuestNode): void;
    sendingRetry(id: string): void;
    /** Puts a refused update back in the composer, before what is there. */
    sendingRestore(id: string): void;
    sendingDiscard(id: string): void;
    [Symbol.dispose](): void;
}

const CHANGE_NONE: QuestNodeChange = {};
const DRAFT_NONE: Omit<QuestUpdateDraft, "files"> = {
    text: "",
    change: CHANGE_NONE,
    artifacts: [],
};

/** Nothing is said in it. */
const updateEmpty = (update: QuestUpdateDraft): boolean =>
    update.text.trim() === "" &&
    Object.keys(update.change).length === 0 &&
    update.artifacts.length === 0 &&
    update.files.length === 0;

/** The update as its writer sees it: without artifacts that may not show at all now. */
function updateShown(update: QuestUpdateDraft): QuestUpdateDraft {
    const artifacts = taskArtifactsShown(update.artifacts);
    return artifacts === update.artifacts ? update : { ...update, artifacts };
}

/** Both, each artifact once. */
const questArtifactsJoin = (
    first: readonly QuestArtifactChoice[],
    second: readonly QuestArtifactChoice[],
): readonly QuestArtifactChoice[] => {
    const known = new Set(first.map(questArtifactKey));
    return [...first, ...second.filter((one) => !known.has(questArtifactKey(one)))];
};

/** The two lists an update names its artifacts in. */
function artifactsWire(artifacts: readonly QuestArtifactChoice[]): Record<string, unknown> {
    const ids = (kind: QuestArtifactName["kind"]): readonly string[] =>
        artifacts.flatMap((one) => (one.kind === kind ? [one.artifactId] : []));
    const catalog = ids("catalog");
    const tasks = ids("task");
    return {
        ...(catalog.length === 0 ? {} : { artifactIds: catalog }),
        ...(tasks.length === 0 ? {} : { taskArtifactIds: tasks }),
    };
}

/** An author as the reader may see them: an agent whose task is not theirs to read is hidden. */
export const questAuthorJudged = (
    author: QuestAuthor,
    verdicts: TaskArtifactVerdicts,
): QuestAuthor =>
    author.kind === "agent" && !author.hidden && verdicts.get(author.id) === null
        ? AUTHOR_HIDDEN
        : author;

const workerJudged = (worker: QuestWorker, verdicts: TaskArtifactVerdicts): QuestWorker =>
    worker.kind === "agent" && verdicts.get(worker.agentId) === null
        ? { kind: "hidden", count: 1 }
        : worker;

/**
 * An entry without what the reader may not read any more, or null when it said
 * nothing else, as the server leaves it out then.
 */
function feedItemJudged(item: QuestFeedItem, verdicts: TaskArtifactVerdicts): QuestFeedItem | null {
    const artifacts = taskArtifactsJudged(item.artifacts, verdicts);
    if (
        artifacts.length === 0 &&
        item.artifacts.length > 0 &&
        item.text === "" &&
        item.changes.length === 0 &&
        item.attachments.length === 0
    )
        return null;
    const by = questAuthorJudged(item.by, verdicts);
    const work = item.work && workerJudged(item.work.agent, verdicts);
    const member = item.member && workerJudged(item.member.agent, verdicts);
    if (
        artifacts === item.artifacts &&
        by === item.by &&
        work === (item.work && item.work.agent) &&
        member === (item.member && item.member.agent)
    )
        return item;
    return {
        ...item,
        artifacts,
        by,
        work: item.work && work ? { ...item.work, agent: work } : null,
        member: item.member && member ? { ...item.member, agent: member } : null,
    };
}

/**
 * Hints about these parts of a node: its own, and those that name no part or
 * no node. `access` is said when some artifact there may not be the reader's
 * to read any more, or is again.
 */
export const questPartConcerns =
    (parts: string | readonly string[], questId: () => string | null) =>
    (hint: QuestHint): boolean => {
        const own = questId();
        if (hint.questId !== null && own !== null && hint.questId !== own) return false;
        const { parts: told } = hint;
        return told === null || [parts].flat().some((part) => told.has(part));
    };

/** Whether a hint may be about anything a list holds, on whichever page. */
export const questAccessConcerns = (hint: QuestHint): boolean => hint.parts?.has("access") ?? true;

export function questFeedStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly endpoint: string;
    readonly edits: QuestEdits;
    readonly access: QuestAccess;
    readonly taskArtifacts: TaskArtifactAccess;
    readonly idCreate: () => string;
    readonly nodeId: string;
    readonly questId: () => string | null;
}): QuestFeedStore {
    const path = (): string => `v0/quest-nodes/${encodeURIComponent(deps.edits.idOf(deps.nodeId))}`;
    let draft = DRAFT_NONE;
    let snapshot: QuestFeedSnapshot | undefined;
    const changed = (): void => {
        snapshot = undefined;
        subscribers.notify();
    };
    const files = questDraftFilesCreate({
        request: deps.request,
        idCreate: deps.idCreate,
        changed,
    });
    const outbox = questOutboxCreate<QuestUpdateDraft>({
        idCreate: deps.idCreate,
        changed,
        done: (sent) => files.release(sent.files),
    });
    const pages = questPagesCreate<QuestFeedItem>({
        request: deps.request,
        sync: deps.sync,
        access: deps.access,
        questId: deps.questId,
        path: () => `${path()}/feed`,
        read: questFeedPageRead,
        keyOf: (item) => item.id,
        concerns: questPartConcerns("feed", deps.questId),
        artifacts: {
            access: deps.taskArtifacts,
            of: (item) => taskArtifactAgents(item.artifacts),
            judged: feedItemJudged,
        },
        changed,
    });
    const subscribers = questSubscribers(pages.follow, deps.access);
    /** Named by nothing but what the reader is writing or has sent. */
    const unsent = (): readonly string[] =>
        [draft, ...outbox.get().map((one) => one.draft)].flatMap((one) =>
            taskArtifactAgents(one.artifacts),
        );
    const unsentChange = (
        change: (artifacts: readonly QuestArtifactChoice[]) => readonly QuestArtifactChoice[],
    ): void => {
        const artifacts = change(draft.artifacts);
        if (artifacts !== draft.artifacts) draftSet({ artifacts });
        // What they wrote with it stays; one that only linked it has nothing left to send.
        outbox.draftsChange((sent) => {
            const left = change(sent.artifacts);
            if (left === sent.artifacts) return sent;
            const next = { ...sent, artifacts: left };
            return updateEmpty(next) ? null : next;
        });
    };
    const artifactsStop = deps.taskArtifacts.hold({
        held: () => [...pages.artifacts(), ...unsent()],
        loose: () => (subscribers.active() ? unsent() : []),
        judged(verdicts) {
            pages.judged(verdicts);
            unsentChange((artifacts) => taskArtifactsJudged(artifacts, verdicts));
        },
        withheld(agentIds, why) {
            pages.withheld(agentIds);
            unsentChange((artifacts) => taskArtifactsWithheld(artifacts, agentIds, why));
        },
        returned: pages.returned,
    });
    const holdStop = deps.access.hold({
        questId: deps.questId,
        judges: true,
        followed: subscribers.active,
        nodeId: () => deps.edits.idOf(deps.nodeId),
        forget(gone) {
            if (gone) {
                draft = DRAFT_NONE;
                files.clear();
                outbox.clear();
            }
            pages.forget(gone);
        },
    });
    const draftSet = (next: Partial<typeof draft>): void => {
        draft = { ...draft, ...next };
        changed();
    };
    const sendable = (): boolean =>
        questDraftFilesReady(files.get()) &&
        !updateEmpty(updateShown({ ...draft, files: files.get() }));

    return {
        get: () =>
            (snapshot ??= {
                ...pages.get(),
                draft: updateShown({ ...draft, files: files.get() }),
                sendable: sendable(),
                sending: outbox.get().flatMap((one) => {
                    const shown = updateShown(one.draft);
                    if (shown === one.draft) return [one];
                    return updateEmpty(shown) ? [] : [{ ...one, draft: shown }];
                }),
            }),
        subscribe(listener) {
            const stop = subscribers.subscribe(listener);
            deps.taskArtifacts.changed();
            return stop;
        },
        olderLoad: pages.olderLoad,
        feedRetry: pages.retry,
        draftTextUpdate: (text) => draftSet({ text }),
        draftChangeUpdate: (change) => draftSet({ change }),
        draftArtifactAdd(artifact) {
            draftSet({ artifacts: questArtifactsJoin(draft.artifacts, [artifact]) });
            deps.taskArtifacts.changed();
        },
        draftArtifactRemove: (artifact) =>
            draftSet({
                artifacts: draft.artifacts.filter(
                    (held) => questArtifactKey(held) !== questArtifactKey(artifact),
                ),
            }),
        draftFilesAdd: files.add,
        draftFileRetry: files.retry,
        draftFileRemove: files.remove,
        draftSubmit(node) {
            if (!sendable()) return;
            const sent: QuestUpdateDraft = { ...draft, files: files.take() };
            draft = DRAFT_NONE;
            const send = async (
                mutationId: string,
                current: () => QuestUpdateDraft | undefined,
            ): Promise<readonly QuestNode[]> => {
                // Whatever of it is not the reader's to link any more is left out of it.
                const linked = (): readonly string[] =>
                    taskArtifactAgents(current()?.artifacts ?? []);
                let unchecked: unknown;
                await deps.taskArtifacts.check(linked()).catch((error: unknown) => {
                    unchecked = error;
                });
                const left = current();
                // It linked that alone, so nothing is left to say.
                if (!left) return [];
                const now = updateShown(left);
                // Nothing is sent that names what nobody can say about, nor nothing at all.
                if (
                    unchecked !== undefined &&
                    (updateEmpty(now) || now.artifacts.some((one) => one.withheld))
                )
                    throw taskArtifactRouteMissing(unchecked)
                        ? new UserError(t().quests.refusal.artifactUnchecked)
                        : unchecked;
                const text = now.text.trim();
                const mark = deps.taskArtifacts.mark();
                let answered: unknown;
                try {
                    answered = await deps.request("POST", `${path()}/updates`, {
                        ...(text === "" ? {} : { text }),
                        ...(Object.keys(now.change).length === 0
                            ? {}
                            : { changes: questNodeChangeWire(now.change, deps.edits.idOf) }),
                        ...artifactsWire(now.artifacts),
                        ...(now.files.length === 0
                            ? {}
                            : {
                                  attachmentIds: questDraftAttachments(now.files).map(
                                      (file) => file.id,
                                  ),
                              }),
                        mutationId,
                    });
                } catch (error) {
                    // Access can go between the two; nothing of a refused update is done.
                    if (error instanceof HappyCloudRequestRefusal && error.status === 400) {
                        const gone = await deps.taskArtifacts
                            .check(linked())
                            .catch(() => new Set<string>());
                        if (gone.size > 0) return send(mutationId, current);
                    }
                    throw error;
                }
                const answer = questWireOf(answered);
                const item = questFeedItemRead(answer?.item);
                const after = questNodeRead(deps.endpoint, answer?.node);
                if (!item || !after) throw new UserError(t().quests.unreadable);
                pages.put(item, mark);
                return [after];
            };
            // Its changes show on the node at once, and go in order with the reader's others.
            outbox.add(
                sent,
                (mutationId, _signal, current) =>
                    new Promise((resolve, reject) => {
                        deps.edits.nodeChangeThrough(
                            node,
                            sent.change,
                            async () => {
                                const nodes = await send(mutationId, current);
                                resolve();
                                return nodes;
                            },
                            reject,
                        );
                    }),
            );
            deps.taskArtifacts.changed();
        },
        sendingRetry: outbox.retry,
        sendingRestore(id) {
            const taken = outbox.take(id);
            if (!taken) return;
            draft = {
                text: [taken.text, draft.text].filter(Boolean).join("\n\n"),
                change: questNodeChangeMerge(taken.change, draft.change),
                artifacts: questArtifactsJoin(taken.artifacts, draft.artifacts),
            };
            files.restore(taken.files);
            changed();
        },
        sendingDiscard: outbox.discard,
        [Symbol.dispose]() {
            holdStop();
            artifactsStop();
            outbox[Symbol.dispose]();
            files[Symbol.dispose]();
            subscribers.dispose();
        },
    };
}
