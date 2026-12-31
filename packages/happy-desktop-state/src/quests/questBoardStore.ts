import { t } from "happy-desktop-i18n";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import { questWrite, type QuestEdits, type QuestWriteAge } from "./questEdits.js";
import { questAccessConcerns, questPartConcerns } from "./questFeedStore.js";
import { questSubscribers } from "./questFollow.js";
import { questPostRead, questPostsPageRead, questWireOf } from "./questNodeRead.js";
import type { QuestNeeds, QuestPost, QuestPostsFilter } from "./questNodeTypes.js";
import { questOutboxCreate, type QuestSending } from "./questOutbox.js";
import { questPagesCreate, type QuestList, type QuestPages } from "./questPages.js";
import {
    questDraftAttachments,
    questDraftFilesCreate,
    questDraftFilesReady,
    type QuestDraftFile,
} from "./questUploads.js";

/** A post being written. */
export interface QuestPostDraft {
    readonly title: string;
    readonly text: string;
    /** Who it asks for an answer; nobody when null. */
    readonly needs: QuestNeeds | null;
    readonly files: readonly QuestDraftFile[];
}

export interface QuestBoardSnapshot extends QuestList<QuestPost> {
    readonly filter: QuestPostsFilter;
    /** The composer for a new post is open. Closed, it keeps what was written. */
    readonly composing: boolean;
    readonly draft: QuestPostDraft;
    readonly sendable: boolean;
    readonly sending: readonly QuestSending<QuestPostDraft>[];
}

/** The board of one node and of everything below it. */
export interface QuestBoardStore {
    get(): QuestBoardSnapshot;
    subscribe(listener: () => void): () => void;
    filterUpdate(filter: QuestPostsFilter): void;
    olderLoad(): void;
    boardRetry(): void;
    composeOpen(): void;
    composeClose(): void;
    draftTitleUpdate(title: string): void;
    draftTextUpdate(text: string): void;
    draftNeedsUpdate(needs: QuestNeeds | null): void;
    draftFilesAdd(files: readonly File[]): void;
    draftFileRetry(id: string): void;
    draftFileRemove(id: string): void;
    draftSubmit(): void;
    sendingRetry(id: string): void;
    sendingRestore(id: string): void;
    sendingDiscard(id: string): void;
    [Symbol.dispose](): void;
}

/** A question that names nobody asks nobody. */
export const questNeedsAsk = (needs: QuestNeeds | null): QuestNeeds | null =>
    needs?.kind === "user" && needs.userIds.length === 0 ? null : needs;

const DRAFT_NONE: Omit<QuestPostDraft, "files"> = { title: "", text: "", needs: null };

export function questBoardStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly edits: QuestEdits;
    readonly access: QuestAccess;
    readonly idCreate: () => string;
    readonly nodeId: string;
    readonly questId: () => string | null;
}): QuestBoardStore {
    const path = (): string =>
        `v0/quest-nodes/${encodeURIComponent(deps.edits.idOf(deps.nodeId))}/posts`;
    let filter: QuestPostsFilter = "all";
    let composing = false;
    let draft = DRAFT_NONE;
    let snapshot: QuestBoardSnapshot | undefined;
    const changed = (): void => {
        snapshot = undefined;
        subscribers.notify();
    };
    const files = questDraftFilesCreate({
        request: deps.request,
        idCreate: deps.idCreate,
        changed,
    });
    const outbox = questOutboxCreate<QuestPostDraft>({
        idCreate: deps.idCreate,
        changed,
        done: (sent) => files.release(sent.files),
    });
    /** One list for each filter, so going back to one shows what it held. */
    const lists = new Map<QuestPostsFilter, QuestPages<QuestPost>>();
    const listOf = (of: QuestPostsFilter): QuestPages<QuestPost> => {
        let list = lists.get(of);
        if (!list) {
            list = questPagesCreate<QuestPost>({
                request: deps.request,
                sync: deps.sync,
                access: deps.access,
                questId: deps.questId,
                path,
                query: { filter: of },
                read: questPostsPageRead,
                keyOf: (post) => post.id,
                concerns: questPartConcerns(["board", "access"], deps.questId),
                // Who wrote one may be hidden from the reader now.
                whole: questAccessConcerns,
                changed: () => {
                    if (of === filter) changed();
                },
            });
            lists.set(of, list);
        }
        return list;
    };
    let following = false;
    const subscribers = questSubscribers(
        {
            start() {
                following = true;
                listOf(filter).follow.start();
            },
            stop() {
                following = false;
                listOf(filter).follow.stop();
            },
        },
        deps.access,
    );
    const holdStop = deps.access.hold({
        questId: deps.questId,
        followed: subscribers.active,
        nodeId: () => deps.edits.idOf(deps.nodeId),
        forget(gone) {
            if (gone) {
                draft = DRAFT_NONE;
                composing = false;
                files.clear();
                outbox.clear();
            }
            for (const list of lists.values()) list.forget(gone);
            changed();
        },
    });
    const draftSet = (next: Partial<typeof draft>): void => {
        draft = { ...draft, ...next };
        changed();
    };
    const sendable = (): boolean => draft.title.trim() !== "" && questDraftFilesReady(files.get());

    return {
        get: () =>
            (snapshot ??= {
                ...listOf(filter).get(),
                filter,
                composing,
                draft: { ...draft, files: files.get() },
                sendable: sendable(),
                sending: outbox.get(),
            }),
        subscribe: subscribers.subscribe,
        filterUpdate(next) {
            if (next === filter) return;
            listOf(filter).follow.stop();
            filter = next;
            if (following) listOf(filter).follow.start();
            changed();
        },
        olderLoad: () => listOf(filter).olderLoad(),
        boardRetry: () => listOf(filter).retry(),
        composeOpen() {
            composing = true;
            changed();
        },
        composeClose() {
            composing = false;
            changed();
        },
        draftTitleUpdate: (title) => draftSet({ title }),
        draftTextUpdate: (text) => draftSet({ text }),
        draftNeedsUpdate: (needs) => draftSet({ needs }),
        draftFilesAdd: files.add,
        draftFileRetry: files.retry,
        draftFileRemove: files.remove,
        draftSubmit() {
            if (!sendable()) return;
            const sent: QuestPostDraft = { ...draft, files: files.take() };
            draft = DRAFT_NONE;
            composing = false;
            const age: QuestWriteAge = {};
            outbox.add(sent, (mutationId, signal) =>
                questWrite(
                    signal,
                    async () => {
                        const text = sent.text.trim();
                        const needs = questNeedsAsk(sent.needs);
                        const answer = questWireOf(
                            await deps.request("POST", path(), {
                                title: sent.title.trim(),
                                ...(text === "" ? {} : { text }),
                                ...(sent.files.length === 0
                                    ? {}
                                    : {
                                          attachmentIds: questDraftAttachments(sent.files).map(
                                              (file) => file.id,
                                          ),
                                      }),
                                ...(needs === null ? {} : { needs }),
                                mutationId,
                            }),
                        );
                        const post = questPostRead(answer?.post);
                        if (!post) throw new UserError(t().quests.unreadable);
                        listOf("all").put(post, 0);
                        if (filter !== "all") listOf(filter).follow.readSoon();
                    },
                    age,
                ),
            );
        },
        sendingRetry: outbox.retry,
        sendingRestore(id) {
            const taken = outbox.take(id);
            if (!taken) return;
            draft = {
                title: draft.title.trim() === "" ? taken.title : draft.title,
                text: [...(draft.title.trim() === "" ? [] : [taken.title]), taken.text, draft.text]
                    .filter(Boolean)
                    .join("\n\n"),
                needs: draft.needs ?? taken.needs,
            };
            composing = true;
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
