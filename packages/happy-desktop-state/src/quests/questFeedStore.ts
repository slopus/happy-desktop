import { t } from "happy-desktop-i18n";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import { questChangeWords, type QuestEdits } from "./questEdits.js";
import { questSubscribers } from "./questFollow.js";
import {
    questNodeChangeMerge,
    questNodeChangeWire,
    type QuestNodeChange,
} from "./questNodeChanges.js";
import {
    questFeedItemRead,
    questFeedPageRead,
    questNodeRead,
    questWireOf,
    type QuestHint,
} from "./questNodeRead.js";
import {
    questArtifactKey,
    type QuestArtifactName,
    type QuestFeedItem,
    type QuestNode,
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

/** Hints about one part of a node: its own, and those that name no part or no node. */
export const questPartConcerns =
    (part: string, questId: () => string | null) =>
    (hint: QuestHint): boolean => {
        const own = questId();
        if (hint.questId !== null && own !== null && hint.questId !== own) return false;
        return hint.parts === null || hint.parts.has(part);
    };

export function questFeedStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly endpoint: string;
    readonly edits: QuestEdits;
    readonly access: QuestAccess;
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
        deps.access.wordsChanged();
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
        changed,
    });
    const subscribers = questSubscribers(pages.follow, deps.access);
    const holdStop = deps.access.hold({
        questId: deps.questId,
        followed: subscribers.active,
        forget: pages.forget,
        words: () =>
            [...outbox.get().map((sending) => sending.draft), draft].flatMap((one) => [
                one.text,
                ...questChangeWords(one.change),
            ]),
    });
    const draftSet = (next: Partial<typeof draft>): void => {
        draft = { ...draft, ...next };
        changed();
    };
    const sendable = (): boolean =>
        questDraftFilesReady(files.get()) &&
        (draft.text.trim() !== "" ||
            Object.keys(draft.change).length > 0 ||
            draft.artifacts.length > 0 ||
            files.get().length > 0);

    return {
        get: () =>
            (snapshot ??= {
                ...pages.get(),
                draft: { ...draft, files: files.get() },
                sendable: sendable(),
                sending: outbox.get(),
            }),
        subscribe: subscribers.subscribe,
        olderLoad: pages.olderLoad,
        feedRetry: pages.retry,
        draftTextUpdate: (text) => draftSet({ text }),
        draftChangeUpdate: (change) => draftSet({ change }),
        draftArtifactAdd(artifact) {
            draftSet({ artifacts: questArtifactsJoin(draft.artifacts, [artifact]) });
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
            const send = async (mutationId: string): Promise<readonly QuestNode[]> => {
                const text = sent.text.trim();
                const answer = questWireOf(
                    await deps.request("POST", `${path()}/updates`, {
                        ...(text === "" ? {} : { text }),
                        ...(Object.keys(sent.change).length === 0
                            ? {}
                            : { changes: questNodeChangeWire(sent.change, deps.edits.idOf) }),
                        ...artifactsWire(sent.artifacts),
                        ...(sent.files.length === 0
                            ? {}
                            : {
                                  attachmentIds: questDraftAttachments(sent.files).map(
                                      (file) => file.id,
                                  ),
                              }),
                        mutationId,
                    }),
                );
                const item = questFeedItemRead(answer?.item);
                const after = questNodeRead(deps.endpoint, answer?.node);
                if (!item || !after) throw new UserError(t().quests.unreadable);
                pages.put(item);
                return [after];
            };
            // Its changes show on the node at once, and go in order with the reader's others.
            outbox.add(
                sent,
                (mutationId) =>
                    new Promise((resolve, reject) => {
                        deps.edits.nodeChangeThrough(
                            node,
                            sent.change,
                            async () => {
                                const nodes = await send(mutationId);
                                resolve();
                                return nodes;
                            },
                            reject,
                        );
                    }),
            );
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
            outbox[Symbol.dispose]();
            files[Symbol.dispose]();
            subscribers.dispose();
        },
    };
}
