import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    taskArtifactAgents,
    taskArtifactsJudged,
    taskArtifactsWithheld,
    type TaskArtifactAccess,
    type TaskArtifactVerdicts,
    type TaskArtifactWithheld,
} from "../taskContent/taskArtifactAccess.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import type { QuestEdits } from "./questEdits.js";
import { questSubscribers } from "./questFollow.js";
import { questGrantsHere } from "./questGrantsStore.js";
import {
    questNodeChangeMerge,
    questNodeChangeNames,
    questNodeChangeWire,
    questNodeChangeWithout,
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
import type { QuestSameWrite } from "./questSameWrite.js";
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
    /** What of its change the reader has changed again since they sent it, by name. */
    readonly overtaken?: ReadonlySet<string>;
}

export interface QuestFeedSnapshot extends QuestList<QuestFeedItem> {
    readonly draft: QuestUpdateDraft;
    /** Something is in the draft and all its files are there. */
    readonly sendable: boolean;
    /** Oldest first, in the order they go. */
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
    /** Sends a refused one again as it stands now. */
    sendingRetry(id: string): void;
    /** Takes the artifacts a waiting one waits for out of it, and sends the rest. */
    sendingArtifactsRemove(id: string): void;
    /** Sends an overtaken one without what was changed again since. */
    sendingChangesRemove(id: string): void;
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

/** It waits until the server says whether its writer may link what is in it. */
const UNCONFIRMED = "artifact_unconfirmed";
/** Something in it is not its writer's to link any more, so they decide what becomes of the rest. */
export const QUEST_UPDATE_CUT = "artifact_gone";

/** The reader changed what it changes again, so it would put an older value over a newer one. */
export const QUEST_UPDATE_OVERTAKEN = "update_overtaken";

/** The update without the tasks' artifacts in it, or null when nothing else is. */
export function questUpdateWithout(update: QuestUpdateDraft): QuestUpdateDraft | null {
    const rest = { ...update, artifacts: update.artifacts.filter((one) => one.kind !== "task") };
    return updateEmpty(rest) ? null : rest;
}

/** The update without what the reader has changed again since, or null when nothing else is in it. */
export function questUpdateWithoutOvertaken(update: QuestUpdateDraft): QuestUpdateDraft | null {
    const { overtaken, ...rest } = update;
    const left = { ...rest, change: questNodeChangeWithout(rest.change, overtaken ?? new Set()) };
    return updateEmpty(left) ? null : left;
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
    const grant = item.grant && workerJudged(item.grant.agent, verdicts);
    if (
        artifacts === item.artifacts &&
        by === item.by &&
        work === (item.work && item.work.agent) &&
        member === (item.member && item.member.agent) &&
        grant === (item.grant && item.grant.agent)
    )
        return item;
    return {
        ...item,
        artifacts,
        by,
        work: item.work && work ? { ...item.work, agent: work } : null,
        member: item.member && member ? { ...item.member, agent: member } : null,
        // The reason is about the agent, and goes with its name.
        grant:
            item.grant && grant
                ? grant === item.grant.agent
                    ? item.grant
                    : { ...item.grant, agent: grant, reason: null }
                : null,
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
        request: deps.request,
        idCreate: deps.idCreate,
        changed,
        waits: (error) => error.code === UNCONFIRMED,
        behind: () => new UserError(t().quests.refusal.updateBehind, "update_behind"),
        stops: (update) =>
            update.overtaken
                ? new UserError(t().quests.refusal.updateOvertaken, QUEST_UPDATE_OVERTAKEN)
                : null,
        // It is asked about until there is an answer, whether anybody looks or not.
        waiting: () => deps.taskArtifacts.changed(),
        done: (sent) => files.release(sent.files),
    });
    const pages = questPagesCreate<QuestFeedItem>({
        request: deps.request,
        sync: deps.sync,
        access: deps.access,
        questId: deps.questId,
        path: () => `${path()}/feed`,
        read(answer) {
            const page = questFeedPageRead(answer);
            return !page || questGrantsHere(deps.sync)
                ? page
                : { ...page, items: page.items.filter((item) => item.kind !== "grant") };
        },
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
    const waiting = (): readonly QuestSending<QuestUpdateDraft>[] =>
        outbox.get().filter((one) => one.waiting);
    /** Changes what is held of the artifacts the reader named: which there are, or only their names. */
    const unsentChange = (
        change: (artifacts: readonly QuestArtifactChoice[]) => readonly QuestArtifactChoice[],
    ): void => {
        const artifacts = change(draft.artifacts);
        if (artifacts !== draft.artifacts) draftSet({ artifacts });
        // What they wrote with it stays; one that only linked it has nothing left to send.
        outbox.draftsChange(
            (sent) => {
                const left = change(sent.artifacts);
                if (left === sent.artifacts) return sent;
                const next = { ...sent, artifacts: left };
                return updateEmpty(next) ? null : next;
            },
            (before, after) =>
                before.artifacts.length === after.artifacts.length
                    ? null
                    : new UserError(t().quests.refusal.artifactGone, QUEST_UPDATE_CUT),
        );
    };
    const artifactsStop = deps.taskArtifacts.hold({
        held: () => [...pages.artifacts(), ...unsent()],
        loose: () =>
            subscribers.active()
                ? unsent()
                : waiting().flatMap((one) => taskArtifactAgents(one.draft.artifacts)),
        judged(verdicts) {
            pages.judged(verdicts);
            unsentChange((artifacts) => taskArtifactsJudged(artifacts, verdicts));
            // It asks about all of them itself before it goes.
            for (const { id, draft: sent } of waiting())
                if (taskArtifactAgents(sent.artifacts).some((agent) => verdicts.has(agent)))
                    outbox.retry(id);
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
    /**
     * A newer change of the node goes ahead of the updates not sent yet. Those
     * that change the same must not undo it later unseen: they stop, and say so.
     */
    const overtake = (change: QuestNodeChange, concerns: (id: string) => boolean): void => {
        const newer = questNodeChangeNames(change);
        outbox.draftsChange((sent, id) => {
            if (!concerns(id)) return sent;
            const both = [...questNodeChangeNames(sent.change)].filter((name) => newer.has(name));
            return both.every((name) => sent.overtaken?.has(name))
                ? sent
                : { ...sent, overtaken: new Set([...(sent.overtaken ?? []), ...both]) };
        });
    };
    const editsStop = deps.edits.listen({
        changed: () => undefined,
        settled: () => undefined,
        nodeChanged(nodeId, change) {
            if (deps.edits.idOf(nodeId) === deps.edits.idOf(deps.nodeId))
                overtake(change, () => true);
        },
    });
    const draftSet = (next: Partial<typeof draft>): void => {
        draft = { ...draft, ...next };
        changed();
    };
    const sendable = (): boolean =>
        questDraftFilesReady(files.get()) && !updateEmpty({ ...draft, files: files.get() });

    return {
        get: () =>
            (snapshot ??= {
                ...pages.get(),
                draft: { ...draft, files: files.get() },
                sendable: sendable(),
                sending: outbox.get(),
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
                id: string,
                write: QuestSameWrite,
                signal: AbortSignal,
                current: () => QuestUpdateDraft | undefined,
            ): Promise<readonly QuestNode[]> => {
                const begun = current();
                if (begun) {
                    // Those before it that are still here were refused, and are older from now on.
                    const all = outbox.get().map((one) => one.id);
                    const older = new Set(all.slice(0, all.indexOf(id)));
                    overtake(begun.change, (one) => older.has(one));
                }
                // It goes just as its writer sent it, or not at all. What is hidden of it
                // is hidden from their eyes alone.
                const confirm = (): Promise<unknown> =>
                    deps.taskArtifacts
                        .check(taskArtifactAgents(current()?.artifacts ?? []))
                        .catch((error: unknown) => {
                            throw new UserError(
                                t().quests.refusal.artifactUnchecked,
                                UNCONFIRMED,
                                error,
                            );
                        });
                // Of one it may have already, the server alone says so.
                if (!write.unsure()) await confirm();
                const now = current();
                // It linked that alone, and that is gone, so nothing is left to say.
                if (!now) return [];
                const text = now.text.trim();
                const mark = deps.taskArtifacts.mark();
                let answered: unknown;
                try {
                    answered = await write.send(signal, () => ({
                        path: `${path()}/updates`,
                        body: {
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
                        },
                    }));
                } catch (error) {
                    // Access can go between the two; nothing of a refused update is done.
                    if (
                        error instanceof HappyCloudRequestRefusal &&
                        error.status === 400 &&
                        !write.unsure()
                    ) {
                        await confirm();
                        if (!current()) return [];
                    }
                    throw error;
                }
                const answer = questWireOf(answered);
                const item = questFeedItemRead(answer?.item);
                const after = questNodeRead(deps.endpoint, answer?.node);
                if (!item || !after) {
                    // It is posted all the same, and shows once the list is read.
                    pages.follow.readSoon();
                    return [];
                }
                pages.put(item, mark);
                return [after];
            };
            // Its changes show on the node at once, and go in order with the reader's others.
            outbox.add(
                sent,
                ({ id, write, signal, current, draft: { change } }) =>
                    new Promise((resolve, reject) => {
                        deps.edits.nodeChangeThrough(
                            node,
                            change,
                            async (own) => {
                                const nodes = await send(
                                    id,
                                    write,
                                    AbortSignal.any([signal, own]),
                                    current,
                                );
                                resolve();
                                return nodes;
                            },
                            reject,
                        );
                    }),
            );
            deps.taskArtifacts.changed();
        },
        sendingRetry(id) {
            outbox.retry(id);
        },
        sendingArtifactsRemove(id) {
            const rest = waiting().find((one) => one.id === id);
            const without = rest && questUpdateWithout(rest.draft);
            if (!without) return;
            outbox.retry(id, without);
        },
        sendingChangesRemove(id) {
            const one = outbox.get().find((sending) => sending.id === id);
            const without = one?.draft.overtaken && questUpdateWithoutOvertaken(one.draft);
            if (!without) return;
            outbox.retry(id, without);
        },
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
            editsStop();
            artifactsStop();
            outbox[Symbol.dispose]();
            files[Symbol.dispose]();
            subscribers.dispose();
        },
    };
}
