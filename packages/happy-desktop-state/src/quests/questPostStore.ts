import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { questNeedsAsk } from "./questBoardStore.js";
import { questRefusal, questWrite } from "./questEdits.js";
import { questPartConcerns } from "./questFeedStore.js";
import { questFollowCreate, questSubscribers } from "./questFollow.js";
import {
    questCommentRead,
    questPostPageRead,
    questPostRead,
    questWireOf,
} from "./questNodeRead.js";
import type { QuestComment, QuestNeeds, QuestPost } from "./questNodeTypes.js";
import { questOutboxCreate, type QuestSending } from "./questOutbox.js";
import {
    questDraftAttachments,
    questDraftFilesCreate,
    questDraftFilesReady,
    type QuestDraftFile,
    type QuestDraftFiles,
} from "./questUploads.js";

/** A reply being written, under the comment it answers or under the post itself. */
export interface QuestReplyDraft {
    readonly text: string;
    readonly needs: QuestNeeds | null;
    readonly files: readonly QuestDraftFile[];
    readonly sendable: boolean;
}

export interface QuestReplySent extends Omit<QuestReplyDraft, "sendable"> {
    /** The comment it answers; null for the post. */
    readonly parentId: string | null;
}

/** A post or a comment being rewritten. */
export interface QuestPostEditing {
    /** A comment's ID; null for the post. */
    readonly commentId: string | null;
    /** The post's title; empty for a comment. */
    readonly title: string;
    readonly text: string;
}

export interface QuestPostSnapshot {
    readonly phase: "loading" | "ready" | "gone";
    readonly post: QuestPost | null;
    /** Oldest first. */
    readonly comments: readonly QuestComment[];
    readonly error: UserError | null;
    readonly offline: boolean;
    readonly collapsed: ReadonlySet<string>;
    /** Replies open for writing, by the comment they answer; the post's own is always open. */
    readonly replies: ReadonlyMap<string, QuestReplyDraft>;
    readonly reply: QuestReplyDraft;
    readonly sending: readonly QuestSending<QuestReplySent>[];
    readonly editing: QuestPostEditing | null;
    /** Why the last change was undone. */
    readonly failure: UserError | null;
}

/** One post with its tree of comments. Subscribing reads and follows it. */
export interface QuestPostStore {
    get(): QuestPostSnapshot;
    subscribe(listener: () => void): () => void;
    postRetry(): void;
    commentCollapseToggle(commentId: string): void;
    replyOpen(commentId: string): void;
    /** Closes it and keeps what was written, for the next time it is opened. */
    replyClose(commentId: string): void;
    replyTextUpdate(commentId: string | null, text: string): void;
    replyNeedsUpdate(commentId: string | null, needs: QuestNeeds | null): void;
    replyFilesAdd(commentId: string | null, files: readonly File[]): void;
    replyFileRetry(commentId: string | null, id: string): void;
    replyFileRemove(commentId: string | null, id: string): void;
    replySubmit(commentId: string | null): void;
    sendingRetry(id: string): void;
    sendingRestore(id: string): void;
    sendingDiscard(id: string): void;
    /** Marks a question answered, or asks it again; `null` for the post's own. */
    resolvedUpdate(commentId: string | null, resolved: boolean): void;
    /** Takes the question back: the words stay and ask nobody. */
    needsClear(commentId: string | null): void;
    editOpen(commentId: string | null): void;
    editTitleUpdate(title: string): void;
    editTextUpdate(text: string): void;
    editSubmit(): void;
    editClose(): void;
    postDelete(): void;
    commentDelete(commentId: string): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

/** What one change on its way makes of a post or a comment. */
type Overlay = Partial<
    Pick<QuestPost, "title" | "text" | "needs" | "resolvedAt" | "deleted" | "editedAt">
>;

interface Reply {
    text: string;
    needs: QuestNeeds | null;
    readonly files: QuestDraftFiles;
    open: boolean;
}

/** The post's own reply, among those of its comments. */
const POST = "";

export function questPostStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    readonly postId: string;
}): QuestPostStore {
    const path = `v0/quest-posts/${encodeURIComponent(deps.postId)}`;
    const targetPath = (commentId: string | null): string =>
        commentId === null ? path : `v0/quest-comments/${encodeURIComponent(commentId)}`;
    const life = new AbortController();
    let post: QuestPost | null = null;
    let comments: readonly QuestComment[] = [];
    let clock = 0;
    let state: Pick<
        QuestPostSnapshot,
        "phase" | "error" | "offline" | "collapsed" | "editing" | "failure"
    > = {
        phase: "loading",
        error: null,
        offline: false,
        collapsed: new Set(),
        editing: null,
        failure: null,
    };
    /** Changes on their way, oldest first, by what they change. */
    let overlays: readonly { readonly target: string; readonly change: Overlay }[] = [];
    const replies = new Map<string, Reply>();
    let snapshot: QuestPostSnapshot | undefined;
    let shownPost: QuestPost | null = null;
    let shownComments: readonly QuestComment[] = [];

    const changed = (): void => {
        snapshot = undefined;
        subscribers.notify();
    };
    const set = (next: Partial<typeof state>): void => {
        if ((Object.keys(next) as (keyof typeof state)[]).every((key) => next[key] === state[key]))
            return;
        state = { ...state, ...next };
        changed();
    };
    const replyOf = (key: string): Reply => {
        let reply = replies.get(key);
        if (!reply) {
            reply = {
                text: "",
                needs: null,
                files: questDraftFilesCreate({
                    request: deps.request,
                    idCreate: deps.idCreate,
                    changed,
                }),
                open: key === POST,
            };
            replies.set(key, reply);
        }
        return reply;
    };
    const replyShown = (reply: Reply): QuestReplyDraft => {
        const files = reply.files.get();
        return {
            text: reply.text,
            needs: reply.needs,
            files,
            sendable: questDraftFilesReady(files) && (reply.text.trim() !== "" || files.length > 0),
        };
    };
    const outbox = questOutboxCreate<QuestReplySent>({ idCreate: deps.idCreate, changed });
    const overlaid = <T extends QuestPost | QuestComment>(item: T, key: string): T =>
        overlays.reduce<T>(
            (held, overlay) => (overlay.target === key ? { ...held, ...overlay.change } : held),
            item,
        );
    const keep = <T>(before: T | undefined, after: T): T =>
        before !== undefined && deepEqual(before, after) ? before : after;

    const follow = questFollowCreate({
        sync: deps.sync,
        concerns: questPartConcerns("board", () => null),
        connected: (connected) => set({ offline: !connected }),
        async read(signal) {
            const at = clock;
            let answer: unknown;
            try {
                answer = await deps.request("GET", path, undefined, undefined, signal);
            } catch (error) {
                if (signal.aborted) return "done";
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    set({ phase: "gone", error: null });
                    return "done";
                }
                set({ error: happyAgentUserError(error) });
                return "retry";
            }
            if (signal.aborted) return "done";
            const page = questPostPageRead(answer);
            if (!page) {
                set({ error: new UserError(t().quests.unreadable) });
                return "retry";
            }
            if (clock !== at) {
                follow.readSoon();
                return "done";
            }
            post = page.post;
            comments = page.comments;
            state = { ...state, phase: "ready", error: null };
            changed();
            return "done";
        },
    });
    const subscribers = questSubscribers(follow);

    /** Sends one change of the post or a comment, shown at once and undone if refused. */
    const change = (
        commentId: string | null,
        overlay: Overlay,
        send: (mutationId: string) => Promise<unknown>,
        refused?: () => void,
    ): void => {
        const mutationId = deps.idCreate();
        const own = { target: commentId ?? POST, change: overlay };
        overlays = [...overlays, own];
        state = { ...state, failure: null };
        changed();
        void questWrite(life.signal, () => send(mutationId)).then(
            (answer) => {
                if (life.signal.aborted) return;
                clock += 1;
                const wire = questWireOf(answer);
                const answeredPost = commentId === null ? questPostRead(wire?.post) : undefined;
                const answered = commentId === null ? undefined : questCommentRead(wire?.comment);
                if (answeredPost) post = answeredPost;
                else if (commentId === null && post) post = { ...post, ...overlay };
                comments = comments.map((comment) =>
                    comment.id === commentId ? (answered ?? { ...comment, ...overlay }) : comment,
                );
                overlays = overlays.filter((other) => other !== own);
                changed();
                follow.readSoon();
            },
            (error: unknown) => {
                if (life.signal.aborted) return;
                overlays = overlays.filter((other) => other !== own);
                state = { ...state, failure: questRefusal(error) };
                refused?.();
                changed();
            },
        );
    };
    const patch = (
        commentId: string | null,
        body: Readonly<Record<string, unknown>>,
        overlay: Overlay,
        refused?: () => void,
    ): void =>
        change(
            commentId,
            overlay,
            (mutationId) => deps.request("PATCH", targetPath(commentId), { ...body, mutationId }),
            refused,
        );
    const remove = (commentId: string | null): void =>
        change(commentId, { deleted: true }, (mutationId) =>
            deps.request(
                "DELETE",
                `${targetPath(commentId)}?mutationId=${encodeURIComponent(mutationId)}`,
            ),
        );

    return {
        get() {
            if (snapshot) return snapshot;
            shownPost = post && keep(shownPost ?? undefined, overlaid(post, POST));
            const before = new Map(shownComments.map((comment) => [comment.id, comment]));
            const next = comments.map((comment) =>
                keep(before.get(comment.id), overlaid(comment, comment.id)),
            );
            shownComments =
                next.length === shownComments.length &&
                next.every((comment, index) => comment === shownComments[index])
                    ? shownComments
                    : next;
            snapshot = {
                ...state,
                post: shownPost,
                comments: shownComments,
                replies: new Map(
                    [...replies].flatMap(([key, reply]) =>
                        key !== POST && reply.open ? [[key, replyShown(reply)] as const] : [],
                    ),
                ),
                reply: replyShown(replyOf(POST)),
                sending: outbox.get(),
            };
            return snapshot;
        },
        subscribe: subscribers.subscribe,
        postRetry() {
            set({ error: null });
            follow.readNow();
        },
        commentCollapseToggle(commentId) {
            const collapsed = new Set(state.collapsed);
            if (!collapsed.delete(commentId)) collapsed.add(commentId);
            set({ collapsed });
        },
        replyOpen(commentId) {
            replyOf(commentId).open = true;
            changed();
        },
        replyClose(commentId) {
            replyOf(commentId).open = false;
            changed();
        },
        replyTextUpdate(commentId, text) {
            replyOf(commentId ?? POST).text = text;
            changed();
        },
        replyNeedsUpdate(commentId, needs) {
            replyOf(commentId ?? POST).needs = needs;
            changed();
        },
        replyFilesAdd: (commentId, files) => replyOf(commentId ?? POST).files.add(files),
        replyFileRetry: (commentId, id) => replyOf(commentId ?? POST).files.retry(id),
        replyFileRemove: (commentId, id) => replyOf(commentId ?? POST).files.remove(id),
        replySubmit(commentId) {
            const reply = replyOf(commentId ?? POST);
            if (!replyShown(reply).sendable) return;
            const sent: QuestReplySent = {
                parentId: commentId,
                text: reply.text.trim(),
                needs: questNeedsAsk(reply.needs),
                files: reply.files.take(),
            };
            reply.text = "";
            reply.needs = null;
            reply.open = commentId === null;
            outbox.add(sent, (mutationId, signal) =>
                questWrite(signal, async () => {
                    const answer = questWireOf(
                        await deps.request("POST", `${path}/comments`, {
                            ...(sent.parentId === null ? {} : { parentId: sent.parentId }),
                            text: sent.text,
                            ...(sent.files.length === 0
                                ? {}
                                : {
                                      attachmentIds: questDraftAttachments(sent.files).map(
                                          (file) => file.id,
                                      ),
                                  }),
                            ...(sent.needs === null ? {} : { needs: sent.needs }),
                            mutationId,
                        }),
                    );
                    const comment = questCommentRead(answer?.comment);
                    if (!comment) throw new UserError(t().quests.unreadable);
                    const resolved = new Set(
                        Array.isArray(answer?.resolved) ? (answer.resolved as unknown[]) : [],
                    );
                    const answeredNow = { resolvedAt: comment.createdAt, resolvedBy: comment.by };
                    clock += 1;
                    if (post && resolved.has(post.id)) post = { ...post, ...answeredNow };
                    comments = [
                        ...comments
                            .filter((held) => held.id !== comment.id)
                            .map((held) =>
                                resolved.has(held.id) ? { ...held, ...answeredNow } : held,
                            ),
                        comment,
                    ];
                    follow.readSoon();
                }),
            );
        },
        sendingRetry: outbox.retry,
        sendingRestore(id) {
            const taken = outbox.take(id);
            if (!taken) return;
            const reply = replyOf(taken.parentId ?? POST);
            reply.text = [taken.text, reply.text].filter(Boolean).join("\n\n");
            reply.needs ??= taken.needs;
            reply.open = true;
            reply.files.restore(taken.files);
            changed();
        },
        sendingDiscard: (id) => void outbox.take(id),
        resolvedUpdate: (commentId, resolved) =>
            patch(commentId, { resolved }, { resolvedAt: resolved ? Date.now() : null }),
        needsClear: (commentId) => patch(commentId, { needs: null }, { needs: null }),
        editOpen(commentId) {
            const target =
                commentId === null ? post : comments.find((comment) => comment.id === commentId);
            if (!target) return;
            set({
                editing: {
                    commentId,
                    title: "title" in target ? target.title : "",
                    text: target.text,
                },
            });
        },
        editTitleUpdate(title) {
            if (state.editing) set({ editing: { ...state.editing, title } });
        },
        editTextUpdate(text) {
            if (state.editing) set({ editing: { ...state.editing, text } });
        },
        editSubmit() {
            const editing = state.editing;
            if (!editing) return;
            const title = editing.title.trim();
            const text = editing.text.trim();
            if (editing.commentId === null ? title === "" : text === "") return;
            const words = editing.commentId === null ? { title, text } : { text };
            set({ editing: null });
            // Refused, what was written comes back, unless something else is being rewritten.
            patch(editing.commentId, words, { ...words, editedAt: Date.now() }, () => {
                state = { ...state, editing: state.editing ?? editing };
            });
        },
        editClose: () => set({ editing: null }),
        postDelete: () => remove(null),
        commentDelete: (commentId) => remove(commentId),
        failureDismiss: () => set({ failure: null }),
        [Symbol.dispose]() {
            life.abort();
            for (const reply of replies.values()) reply.files[Symbol.dispose]();
            outbox[Symbol.dispose]();
            subscribers.dispose();
        },
    };
}
