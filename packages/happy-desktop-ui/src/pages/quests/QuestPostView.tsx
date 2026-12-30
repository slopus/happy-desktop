import type {
    QuestComment,
    QuestNodeDetail,
    QuestNodeName,
    QuestPost,
    QuestPostEditing,
    QuestPostSnapshot,
    QuestPostStore,
    QuestReplySent,
    QuestSending,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import {
    QuestAttachments,
    QuestAuthorFace,
    QuestAuthorLine,
    QuestMarkdown,
    QuestNeedsBadge,
    questNeedsMe,
    QuestNodeLink,
    QuestTime,
} from "./QuestContent";
import { QuestNotice } from "./QuestNoticeStack";
import { QuestPane } from "./QuestNodeView";
import type { QuestHost } from "./questPresentation";
import { QuestSendingNotice } from "./QuestSendingNotice";
import { QuestAskControl, QuestWriter } from "./QuestWriter";
import { QuestUnsentWords } from "./QuestUnsentWords";
import { useCaretAtEnd } from "./useCaretAtEnd";

/** What a post does to its store; the store itself fits. */
export type QuestPostActions = Omit<QuestPostStore, "get" | "subscribe" | symbol>;

/** How deep replies stand further in; past it they keep their place under their line. */
const INDENT_MOST = 8;

/** A comment's Reply button, which a writer under it gives the focus back to. */
const replyButtonId = (commentId: string): string => `quest-reply-${commentId}`;

interface Tree {
    readonly host: QuestHost;
    readonly snapshot: QuestPostSnapshot;
    readonly actions: QuestPostActions;
    readonly children: ReadonlyMap<string | null, readonly QuestComment[]>;
    readonly sending: ReadonlyMap<string | null, readonly QuestSending<QuestReplySent>[]>;
}

const grouped = <T,>(items: readonly T[], keyOf: (item: T) => string | null) => {
    const groups = new Map<string | null, T[]>();
    for (const item of items) {
        const key = keyOf(item);
        const group = groups.get(key);
        if (group) group.push(item);
        else groups.set(key, [item]);
    }
    return groups;
};

/**
 * QuestPostView — one post with its comments as an indented tree that folds.
 * A question says whom it asks until one of them answers. Everything written
 * here waits in its own field until it is sent, whatever others do meanwhile.
 */
export function QuestPostView(props: {
    host: QuestHost;
    detail: QuestNodeDetail;
    post: QuestPostSnapshot;
    actions: QuestPostActions;
    onNodeOpen: (node: QuestNodeName) => void;
    /** Leaves the post for the board. */
    onLeave: () => void;
}) {
    const { actions, detail, host, post: snapshot } = props;
    const words = t().quests.board;
    const { post } = snapshot;
    if (!post || snapshot.phase === "gone")
        return (
            <QuestPane data-testid="quest-post">
                {snapshot.phase === "gone" ? (
                    <>
                        <EmptyState
                            action={{ label: words.back, onClick: props.onLeave }}
                            description={t().quests.modal.goneDescription}
                            icon="chat"
                            size={snapshot.unsent.length === 0 ? "panel" : "inline"}
                            title={words.gone}
                        />
                        <QuestUnsentWords words={snapshot.unsent} />
                    </>
                ) : snapshot.error ? (
                    <EmptyState
                        action={{ label: t().common.action.tryAgain, onClick: actions.postRetry }}
                        description={snapshot.error.message}
                        icon="alert"
                        title={words.unreadable}
                    />
                ) : (
                    <EmptyState icon="chat" title={t().common.state.loading} />
                )}
            </QuestPane>
        );
    // A comment whose parent is not here stands under the post rather than nowhere.
    const known = new Set(snapshot.comments.map((comment) => comment.id));
    const tree: Tree = {
        host,
        snapshot,
        actions,
        children: grouped(snapshot.comments, ({ parentId }) =>
            parentId !== null && known.has(parentId) ? parentId : null,
        ),
        sending: grouped(snapshot.sending, (sent) => sent.draft.parentId),
    };
    const editing = snapshot.editing.get(null);
    return (
        <QuestPane
            data-testid="quest-post"
            notice={
                snapshot.failure ? (
                    <QuestNotice onDismiss={actions.failureDismiss} tone="danger">
                        {words.changeUndone({ reason: snapshot.failure.message })}
                    </QuestNotice>
                ) : null
            }
        >
            <article className="happy-quest-post">
                <header className="happy-quest-post__head">
                    <div className="happy-quest-post__line">
                        <QuestAuthorFace author={post.by} host={host} />
                        <QuestAuthorLine author={post.by} host={host} />
                        <QuestTime at={post.createdAt} host={host} />
                        {post.editedAt === null ? null : (
                            <span className="happy-quest-line-part">{words.edited}</span>
                        )}
                        {post.node.id === detail.node.id ? null : (
                            <QuestNodeLink node={post.node} onOpen={props.onNodeOpen} />
                        )}
                        <span className="happy-quest-post__menu">
                            <QuestEntryMenu
                                actions={actions}
                                commentId={null}
                                entry={post}
                                host={host}
                            />
                        </span>
                    </div>
                    {editing ? null : (
                        <h3
                            className="happy-quest-post__title"
                            data-deleted={post.deleted ? "" : undefined}
                        >
                            {post.deleted ? words.deletedPost : post.title.trim() || words.untitled}
                        </h3>
                    )}
                    <QuestNeedsBadge
                        host={host}
                        needs={post.needs}
                        resolvedAt={post.resolvedAt}
                        resolvedBy={post.resolvedBy}
                    />
                </header>
                {editing ? (
                    <QuestEditWriter actions={actions} editing={editing} host={host} titled />
                ) : (
                    <>
                        <QuestMarkdown host={host} text={post.text} />
                        <QuestAttachments attachments={post.attachments} host={host} />
                    </>
                )}
            </article>
            <section aria-label={words.commentsTitle} className="happy-quest-comments">
                <h4 className="happy-quest-comments__heading">
                    {post.commentCount === 0
                        ? words.noComments
                        : words.comments({ count: post.commentCount })}
                </h4>
                <QuestReplyWriter commentId={null} tree={tree} />
                <QuestCommentList depth={0} parentId={null} tree={tree} />
            </section>
        </QuestPane>
    );
}

/** The comments under one, oldest first, and the reader's own on their way after them. */
function QuestCommentList(props: { tree: Tree; parentId: string | null; depth: number }) {
    const { depth, parentId, tree } = props;
    const comments = tree.children.get(parentId) ?? [];
    const sending = tree.sending.get(parentId) ?? [];
    if (comments.length === 0 && sending.length === 0) return null;
    return (
        <ol
            className="happy-quest-comments__list"
            data-indent={depth > 0 && depth <= INDENT_MOST ? "" : undefined}
        >
            {comments.map((comment) => (
                <QuestCommentItem comment={comment} depth={depth} key={comment.id} tree={tree} />
            ))}
            {sending.map((sent) => (
                <li className="happy-quest-comment" data-sending="" key={sent.id}>
                    <QuestSendingNotice actions={tree.actions} sent={sent} />
                    <QuestMarkdown host={tree.host} text={sent.draft.text} />
                </li>
            ))}
        </ol>
    );
}

/** Everything under a comment, for the count a folded one shows. */
function countBelow(tree: Tree, id: string): number {
    let count = 0;
    const waiting = [id];
    for (let next = waiting.pop(); next !== undefined; next = waiting.pop())
        for (const comment of tree.children.get(next) ?? []) {
            count += 1;
            waiting.push(comment.id);
        }
    return count;
}

function QuestCommentItem(props: { tree: Tree; comment: QuestComment; depth: number }) {
    const { comment, depth, tree } = props;
    const { actions, host, snapshot } = tree;
    const words = t().quests.board;
    const collapsed = snapshot.collapsed.has(comment.id);
    const replying = snapshot.replies.has(comment.id);
    const editing = snapshot.editing.get(comment.id);
    const mine =
        comment.needs !== null && comment.resolvedAt === null && questNeedsMe(host, comment.needs);
    const below = collapsed ? countBelow(tree, comment.id) : 0;
    const label = !collapsed
        ? words.collapse
        : below === 0
          ? words.expandComment
          : words.expand({ count: below });
    return (
        <li className="happy-quest-comment" data-mine={mine ? "" : undefined}>
            <div className="happy-quest-post__line">
                <button
                    aria-expanded={!collapsed}
                    aria-label={label}
                    className="happy-quest-comment__fold"
                    onClick={() => actions.commentCollapseToggle(comment.id)}
                    title={label}
                    type="button"
                >
                    <Icon name={collapsed ? "chevron-right" : "chevron-down"} size={12} />
                </button>
                {comment.deleted ? null : (
                    <>
                        <QuestAuthorFace author={comment.by} host={host} />
                        <QuestAuthorLine author={comment.by} host={host} />
                    </>
                )}
                <QuestTime at={comment.createdAt} host={host} />
                {comment.editedAt === null || comment.deleted ? null : (
                    <span className="happy-quest-line-part">{words.edited}</span>
                )}
                <QuestNeedsBadge
                    host={host}
                    needs={comment.needs}
                    resolvedAt={comment.resolvedAt}
                    resolvedBy={comment.resolvedBy}
                />
                {collapsed && below > 0 ? (
                    <span className="happy-quest-line-part">{words.replies({ count: below })}</span>
                ) : null}
            </div>
            {collapsed ? null : (
                <div className="happy-quest-comment__body">
                    {comment.deleted ? (
                        <>
                            <p className="happy-quest-comment__deleted">{words.deletedComment}</p>
                            {editing ? <QuestUnsentWords words={[editing.text]} /> : null}
                        </>
                    ) : editing ? (
                        <QuestEditWriter actions={actions} editing={editing} host={host} />
                    ) : (
                        <>
                            <QuestMarkdown host={host} text={comment.text} />
                            <QuestAttachments attachments={comment.attachments} host={host} />
                        </>
                    )}
                    {editing || comment.deleted ? null : (
                        <div className="happy-quest-comment__acts">
                            <Button
                                aria-expanded={replying}
                                id={replyButtonId(comment.id)}
                                onClick={() =>
                                    replying
                                        ? actions.replyClose(comment.id)
                                        : actions.replyOpen(comment.id)
                                }
                                size="small"
                                variant="ghost"
                            >
                                {words.reply}
                            </Button>
                            <QuestEntryMenu
                                actions={actions}
                                commentId={comment.id}
                                entry={comment}
                                host={host}
                            />
                        </div>
                    )}
                    {replying ? <QuestReplyWriter commentId={comment.id} tree={tree} /> : null}
                    <QuestCommentList depth={depth + 1} parentId={comment.id} tree={tree} />
                </div>
            )}
        </li>
    );
}

function QuestReplyWriter(props: { tree: Tree; commentId: string | null }) {
    const { commentId, tree } = props;
    const { actions, host, snapshot } = tree;
    const words = t().quests.board;
    const reply = commentId === null ? snapshot.reply : snapshot.replies.get(commentId);
    if (!reply) return null;
    const placeholder = commentId === null ? words.commentPlaceholder : words.replyPlaceholder;
    return (
        <QuestWriter
            autoFocus={commentId !== null}
            cancelLabel={words.close}
            data-testid="quest-reply-writer"
            files={reply.files}
            host={host}
            label={placeholder}
            {...(commentId === null ? {} : { onCancel: () => actions.replyClose(commentId) })}
            onFileRemove={(id) => actions.replyFileRemove(commentId, id)}
            onFileRetry={(id) => actions.replyFileRetry(commentId, id)}
            onFilesAdd={(files) => actions.replyFilesAdd(commentId, files)}
            onSubmit={() => actions.replySubmit(commentId)}
            onTextChange={(text) => actions.replyTextUpdate(commentId, text)}
            {...(commentId === null ? {} : { openerId: replyButtonId(commentId) })}
            placeholder={placeholder}
            sendable={reply.sendable}
            submitLabel={commentId === null ? words.comment : words.reply}
            text={reply.text}
            tools={
                <QuestAskControl
                    host={host}
                    needs={reply.needs}
                    onChange={(needs) => actions.replyNeedsUpdate(commentId, needs)}
                />
            }
        />
    );
}

/** A post or a comment rewritten in its own place. */
function QuestEditWriter(props: {
    host: QuestHost;
    editing: QuestPostEditing;
    actions: QuestPostActions;
    titled?: boolean;
}) {
    const { actions, editing, host } = props;
    const caret = useCaretAtEnd();
    const words = t().quests.board;
    return (
        <QuestWriter
            autoFocus={props.titled !== true}
            host={host}
            label={words.text}
            {...(props.titled
                ? {
                      leading: (
                          <input
                              aria-label={words.title}
                              className="happy-quest-writer__title"
                              onChange={(event) =>
                                  actions.editTitleUpdate(event.currentTarget.value)
                              }
                              placeholder={words.title}
                              ref={caret}
                              type="text"
                              value={editing.title}
                          />
                      ),
                  }
                : {})}
            onCancel={() => actions.editClose(editing.commentId)}
            onSubmit={() => actions.editSubmit(editing.commentId)}
            onTextChange={(text) => actions.editTextUpdate(editing.commentId, text)}
            {...(editing.commentId === null ? {} : { openerId: replyButtonId(editing.commentId) })}
            placeholder={words.text}
            sendable={props.titled ? editing.title.trim() !== "" : editing.text.trim() !== ""}
            submitLabel={words.save}
            text={editing.text}
        />
    );
}

/** What the reader may do with a post or a comment; deleting one asks first, in its place. */
function QuestEntryMenu(props: {
    host: QuestHost;
    entry: Pick<QuestPost, "by" | "needs" | "resolvedAt" | "deleted">;
    commentId: string | null;
    actions: QuestPostActions;
}): ReactNode {
    const [confirming, setConfirming] = useState(false);
    const { actions, commentId, entry, host } = props;
    const words = t().quests.board;
    const asks = t().quests.needs;
    if (entry.deleted) return null;
    const own =
        host.viewerId !== null &&
        !entry.by.hidden &&
        (entry.by.id === host.viewerId || entry.by.userId === host.viewerId);
    const { needs, resolvedAt } = entry;
    const items: readonly MenuItem[] = [
        ...(needs && (own || questNeedsMe(host, needs))
            ? [
                  {
                      kind: "item",
                      id: "resolve",
                      label: resolvedAt === null ? asks.markAnswered : asks.askAgain,
                      icon: resolvedAt === null ? "check" : "question",
                  } as const,
              ]
            : []),
        ...(needs && own
            ? [{ kind: "item", id: "unask", label: asks.stopAsking, icon: "close" } as const]
            : []),
        ...(own
            ? [
                  { kind: "item", id: "edit", label: words.edit, icon: "edit" } as const,
                  { kind: "item", id: "delete", label: words.delete, icon: "trash" } as const,
              ]
            : []),
    ];
    if (items.length === 0) return null;
    if (confirming)
        return (
            <span className="happy-quest-confirm" role="group">
                <span className="happy-quest-confirm__question">
                    {words.deleteConfirm({ what: commentId === null ? "post" : "comment" })}{" "}
                    {words.deleteDescription}
                </span>
                <Button autoFocus onClick={() => setConfirming(false)} size="small" variant="ghost">
                    {t().common.action.cancel}
                </Button>
                <Button
                    onClick={() => {
                        setConfirming(false);
                        if (commentId === null) actions.postDelete();
                        else actions.commentDelete(commentId);
                    }}
                    size="small"
                    variant="danger"
                >
                    {words.delete}
                </Button>
            </span>
        );
    return (
        <MenuButton
            align="end"
            icon="more"
            items={items}
            label={words.more}
            onSelect={(id) => {
                if (id === "resolve") actions.resolvedUpdate(commentId, resolvedAt === null);
                else if (id === "unask") actions.needsClear(commentId);
                else if (id === "edit") actions.editOpen(commentId);
                else setConfirming(true);
            }}
            overlay
            size="small"
            variant="ghost"
        />
    );
}
