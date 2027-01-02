import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import { questNeedsAsk } from "./questBoardStore.js";
import {
    questChangeWrite,
    questRefusal,
    questTriesLate,
    questUnconfirmed,
    questWrite,
    questWriteDoubted,
    type QuestTries,
    type QuestWriteFailure,
} from "./questEdits.js";
import { questPartConcerns } from "./questFeedStore.js";
import { questWriteLateWatch } from "./questSameWrite.js";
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
    /** As it was when it was opened. */
    readonly from: { readonly title: string; readonly text: string };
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
    /** What is being rewritten, each on its own, by comment; `null` for the post. */
    readonly editing: ReadonlyMap<string | null, QuestPostEditing>;
    /** Why the last change was undone, or that nobody knows whether one was made. */
    readonly failure: QuestWriteFailure | null;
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
    /** Opens an entry to be rewritten, beside any other that is; `null` for the post. */
    editOpen(commentId: string | null): void;
    /** The post's title. */
    editTitleUpdate(title: string): void;
    editTextUpdate(commentId: string | null, text: string): void;
    editSubmit(commentId: string | null): void;
    /** Leaves the entry as it was, dropping what was written over it. */
    editClose(commentId: string | null): void;
    postDelete(): void;
    commentDelete(commentId: string): void;
    /** Sends the one that could not be confirmed again. */
    failureRetry(): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

/** What one change on its way makes of a post or a comment. */
type Overlay = Partial<
    Pick<QuestPost, "title" | "text" | "needs" | "resolvedAt" | "deleted" | "editedAt">
>;

/** A change of the post or a comment, over every time it is sent. */
interface Change {
    readonly target: string;
    readonly change: Overlay;
    readonly send: () => Promise<unknown>;
    readonly tries: QuestTries;
    /** Gives what was written back, once it is known that it was not kept. */
    readonly refused?: () => void;
    readonly signal: AbortSignal;
}
/** One nobody knows the outcome of. */
interface Doubted {
    readonly own: Change;
    /** The post was read since, so it shows as that has it. */
    readonly read: boolean;
}

/** Whether the server has a post or a comment as a change makes it. */
function overlayStands(
    item: QuestPost | QuestComment,
    { editedAt: _at, resolvedAt, ...change }: Overlay,
): boolean {
    if (resolvedAt !== undefined && (resolvedAt === null) !== (item.resolvedAt === null))
        return false;
    return deepEqual({ ...item, ...change }, item);
}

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
    readonly access: QuestAccess;
    readonly idCreate: () => string;
    readonly postId: string;
}): QuestPostStore {
    const { access } = deps;
    const path = `v0/quest-posts/${encodeURIComponent(deps.postId)}`;
    const targetPath = (commentId: string | null): string =>
        commentId === null ? path : `v0/quest-comments/${encodeURIComponent(commentId)}`;
    /** Holds the writes on their way; another one once the reader lost what they are about. */
    let writes = new AbortController();
    let post: QuestPost | null = null;
    /** The node it is about, which is known on after it went. */
    let nodeId: string | null = null;
    let comments: readonly QuestComment[] = [];
    let clock = 0;
    let state: Pick<QuestPostSnapshot, "phase" | "error" | "offline" | "collapsed" | "editing"> & {
        readonly refusal: UserError | null;
    } = {
        phase: "loading",
        error: null,
        offline: false,
        collapsed: new Set(),
        editing: new Map(),
        refusal: null,
    };
    /** Changes on their way, oldest first. */
    let overlays: readonly Change[] = [];
    /** Oldest first; one is said at a time. */
    let doubted: readonly Doubted[] = [];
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
    const outbox = questOutboxCreate<QuestReplySent>({
        request: deps.request,
        idCreate: deps.idCreate,
        changed,
        done: (sent) => replies.get(sent.parentId ?? POST)?.files.release(sent.files),
    });
    const overlaid = <T extends QuestPost | QuestComment>(item: T, key: string): T =>
        [...doubted.flatMap(({ own, read }) => (read ? [] : [own])), ...overlays].reduce<T>(
            (held, overlay) => (overlay.target === key ? { ...held, ...overlay.change } : held),
            item,
        );
    const keep = <T>(before: T | undefined, after: T): T =>
        before !== undefined && deepEqual(before, after) ? before : after;

    const questId = (): string | null => (nodeId === null ? null : access.questOf(nodeId));
    /** Lets go of all the server said, and of what the reader is writing once it is gone. */
    const forget = (phase: "loading" | "gone"): void => {
        if (phase === "gone") {
            for (const reply of replies.values()) reply.files[Symbol.dispose]();
            replies.clear();
            outbox.clear();
            writes.abort();
            writes = new AbortController();
            doubted = [];
            state = { ...state, editing: new Map(), refusal: null };
        }
        post = null;
        comments = [];
        overlays = [];
        shownPost = null;
        shownComments = [];
        clock += 1;
        state = { ...state, phase, error: null, collapsed: new Set() };
        changed();
    };
    const editingSet = (commentId: string | null, next: QuestPostEditing | null): void => {
        const editing = new Map(state.editing);
        if (next) editing.set(commentId, next);
        else editing.delete(commentId);
        set({ editing });
    };

    const follow = questFollowCreate({
        sync: deps.sync,
        concerns: questPartConcerns(["board", "access"], questId),
        connected: (connected) => set({ offline: !connected }),
        async read(signal) {
            const at = clock;
            const mark = access.mark();
            let answer: unknown;
            try {
                answer = await deps.request("GET", path, undefined, undefined, signal);
            } catch (error) {
                if (signal.aborted) return "done";
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    forget("gone");
                    const own = questId();
                    if (own !== null) access.check(own);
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
            const own = access.questOf(page.post.node.id);
            // Asked for before the quest went: it was already dropped.
            if (own !== null && !access.adopts(own, mark)) return "done";
            nodeId = page.post.node.id;
            if (clock !== at) {
                follow.readSoon();
                return "done";
            }
            post = page.post;
            comments = page.comments;
            // As the server has it: it was done, whatever became of the answer.
            doubted = doubted.flatMap(({ own }) => {
                const item =
                    own.target === POST
                        ? page.post
                        : page.comments.find((comment) => comment.id === own.target);
                return !item || overlayStands(item, own.change) ? [] : [{ own, read: true }];
            });
            state = { ...state, phase: "ready", error: null };
            changed();
            return "done";
        },
    });
    const subscribers = questSubscribers(follow, access);
    const holdStop = access.hold({
        questId,
        nodeId: () => nodeId,
        followed: subscribers.active,
        forget: (gone) => forget(gone ? "gone" : "loading"),
    });

    /** Sends one change of the post or a comment, shown at once and undone if refused. */
    const change = (
        commentId: string | null,
        overlay: Overlay,
        send: (mutationId: string, signal: AbortSignal) => Promise<unknown>,
        refused?: () => void,
    ): void => {
        const mutationId = deps.idCreate();
        const { signal } = writes;
        const target = commentId ?? POST;
        // What is asked of the same now is what counts, whatever became of what was asked before.
        doubted = doubted.filter(
            ({ own }) =>
                own.target !== target ||
                (!overlay.deleted && !Object.keys(overlay).some((key) => key in own.change)),
        );
        run({
            target,
            change: overlay,
            send: () => send(mutationId, signal),
            tries: {},
            ...(refused ? { refused } : {}),
            signal,
        });
    };
    const run = (own: Change): void => {
        const { change: overlay, refused, send, signal, target, tries } = own;
        const commentId = target === POST ? null : target;
        overlays = [...overlays, own];
        state = { ...state, refusal: null };
        changed();
        void questChangeWrite(signal, send, tries).then(
            (answer) => {
                if (signal.aborted || post === null) return;
                clock += 1;
                const wire = questWireOf(answer);
                const answeredPost = commentId === null ? questPostRead(wire?.post) : undefined;
                const answered = commentId === null ? undefined : questCommentRead(wire?.comment);
                if (answeredPost) post = answeredPost;
                else if (commentId === null) post = { ...post, ...overlay };
                comments = comments.map((comment) =>
                    comment.id === commentId ? (answered ?? { ...comment, ...overlay }) : comment,
                );
                overlays = overlays.filter((other) => other !== own);
                changed();
                follow.readSoon();
            },
            (error: unknown) => {
                if (signal.aborted) return;
                overlays = overlays.filter((other) => other !== own);
                // It went with the post.
                if (state.phase === "gone") return;
                if (questWriteDoubted(error)) {
                    doubted = [...doubted, { own, read: false }];
                    if (tries.first) questWriteLateWatch(tries.first, signal, changed);
                    // Only a read that begins after this says what came of it.
                    clock += 1;
                    follow.readNow();
                } else {
                    state = { ...state, refusal: questRefusal(error) };
                    refused?.();
                }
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
            (mutationId, signal) =>
                deps.request(
                    "PATCH",
                    targetPath(commentId),
                    { ...body, mutationId },
                    undefined,
                    signal,
                ),
            refused,
        );
    const remove = (commentId: string | null): void =>
        change(commentId, { deleted: true }, (mutationId, signal) =>
            deps.request(
                "DELETE",
                `${targetPath(commentId)}?mutationId=${encodeURIComponent(mutationId)}`,
                undefined,
                undefined,
                signal,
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
            const { refusal, ...shown } = state;
            snapshot = {
                ...shown,
                failure: refusal
                    ? { error: refusal }
                    : doubted[0]
                      ? {
                            error: questUnconfirmed(),
                            unconfirmed: { retry: !questTriesLate(doubted[0].own.tries) },
                        }
                      : null,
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
            outbox.add(sent, ({ write, signal }) =>
                questWrite(signal, async () => {
                    const answer = questWireOf(
                        await write.send(signal, () => ({
                            path: `${path}/comments`,
                            body: {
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
                            },
                        })),
                    );
                    const comment = questCommentRead(answer?.comment);
                    // Unread, it is posted all the same, and shows once the post is read.
                    follow.readSoon();
                    // Said to someone who may not see it any more.
                    if (post === null || !comment) return;
                    const resolved = new Set(
                        Array.isArray(answer?.resolved) ? (answer.resolved as unknown[]) : [],
                    );
                    const answeredNow = { resolvedAt: comment.createdAt, resolvedBy: comment.by };
                    clock += 1;
                    if (resolved.has(post.id)) post = { ...post, ...answeredNow };
                    comments = [
                        ...comments
                            .filter((held) => held.id !== comment.id)
                            .map((held) =>
                                resolved.has(held.id) ? { ...held, ...answeredNow } : held,
                            ),
                        comment,
                    ];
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
        sendingDiscard: outbox.discard,
        resolvedUpdate: (commentId, resolved) =>
            patch(commentId, { resolved }, { resolvedAt: resolved ? Date.now() : null }),
        needsClear: (commentId) => patch(commentId, { needs: null }, { needs: null }),
        editOpen(commentId) {
            const target =
                commentId === null ? post : comments.find((comment) => comment.id === commentId);
            if (!target || state.editing.has(commentId)) return;
            const from = { title: "title" in target ? target.title : "", text: target.text };
            editingSet(commentId, { commentId, ...from, from });
        },
        editTitleUpdate(title) {
            const editing = state.editing.get(null);
            if (editing) editingSet(null, { ...editing, title });
        },
        editTextUpdate(commentId, text) {
            const editing = state.editing.get(commentId);
            if (editing) editingSet(commentId, { ...editing, text });
        },
        editSubmit(commentId) {
            const editing = state.editing.get(commentId);
            if (!editing) return;
            const title = editing.title.trim();
            const text = editing.text.trim();
            if (commentId === null ? title === "" : text === "") return;
            const words = commentId === null ? { title, text } : { text };
            editingSet(commentId, null);
            // Refused, what was written comes back, unless it was opened again since: that
            // one was opened on these words.
            patch(commentId, words, { ...words, editedAt: Date.now() }, () => {
                if (!state.editing.has(commentId))
                    state = {
                        ...state,
                        editing: new Map(state.editing).set(commentId, editing),
                    };
            });
        },
        editClose: (commentId) => editingSet(commentId, null),
        postDelete: () => remove(null),
        commentDelete: (commentId) => remove(commentId),
        failureRetry() {
            const [first] = doubted;
            if (!first) return;
            if (questTriesLate(first.own.tries)) {
                clock += 1;
                follow.readNow();
                changed();
                return;
            }
            doubted = doubted.slice(1);
            run(first.own);
        },
        failureDismiss() {
            const [first] = doubted;
            if (state.refusal || !first) {
                set({ refusal: null });
                return;
            }
            doubted = doubted.slice(1);
            // The server was read without it: what was written is the reader's again.
            if (first.read) first.own.refused?.();
            changed();
        },
        [Symbol.dispose]() {
            writes.abort();
            holdStop();
            outbox[Symbol.dispose]();
            for (const reply of replies.values()) reply.files[Symbol.dispose]();
            subscribers.dispose();
        },
    };
}
