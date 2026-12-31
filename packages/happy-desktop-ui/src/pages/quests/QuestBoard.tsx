import type {
    QuestBoardSnapshot,
    QuestBoardStore,
    QuestNodeDetail,
    QuestNodeName,
    QuestPost,
    QuestPostsFilter,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useId } from "react";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { SegmentedControl } from "../../SegmentedControl";
import {
    QuestAuthorLine,
    QuestNeedsBadge,
    questNeedsMe,
    QuestNodeLink,
    QuestTime,
} from "./QuestContent";
import { QuestOlder } from "./QuestFeed";
import { QuestPane } from "./QuestNodeView";
import type { QuestHost } from "./questPresentation";
import { QuestSendingNotice } from "./QuestSendingNotice";
import { QuestAskControl, QuestWriter } from "./QuestWriter";
import { useCaretAtEnd } from "./useCaretAtEnd";

/** What the board does to its store; the store itself fits. */
export type QuestBoardActions = Omit<QuestBoardStore, "get" | "subscribe" | symbol>;

const FILTERS: readonly QuestPostsFilter[] = ["all", "needs_me", "needs_human", "unanswered"];

function filterLabel(filter: QuestPostsFilter): string {
    const words = t().quests.board;
    switch (filter) {
        case "all":
            return words.all;
        case "needs_me":
            return words.needsMe;
        case "needs_human":
            return words.needsHuman;
        case "unanswered":
            return words.unanswered;
    }
}

/**
 * QuestBoard — the questions and discussions of a node and of what is in it,
 * the latest active first. Questions for the reader stand out of the rest.
 */
export function QuestBoard(props: {
    host: QuestHost;
    detail: QuestNodeDetail;
    board: QuestBoardSnapshot;
    actions: QuestBoardActions;
    onPostOpen: (postId: string) => void;
    onNodeOpen: (node: QuestNodeName) => void;
}) {
    const { actions, board, detail, host } = props;
    const words = t().quests.board;
    const openerId = useId();
    const none = board.items.length === 0 && board.sending.length === 0;
    return (
        <QuestPane
            data-testid="quest-board"
            header={
                <>
                    <SegmentedControl
                        aria-label={words.filter}
                        onChange={(value) => {
                            const filter = FILTERS.find((one) => one === value);
                            if (filter) actions.filterUpdate(filter);
                        }}
                        segments={FILTERS.map((value) => ({ value, label: filterLabel(value) }))}
                        size="small"
                        value={board.filter}
                    />
                    <span className="happy-quest-pane__add">
                        <Button
                            disabled={board.composing}
                            icon="plus"
                            id={openerId}
                            onClick={actions.composeOpen}
                            size="small"
                            variant="secondary"
                        >
                            {words.new}
                        </Button>
                    </span>
                </>
            }
        >
            {board.composing ? (
                <QuestPostWriter actions={actions} board={board} host={host} openerId={openerId} />
            ) : null}
            {/* Newest first as the board, so each already stands where it will once posted. */}
            {[...board.sending].reverse().map((sent) => (
                <article className="happy-quest-post-row" data-sending="" key={sent.id}>
                    <h3 className="happy-quest-post-row__title">{sent.draft.title}</h3>
                    <QuestSendingNotice actions={actions} sent={sent} />
                </article>
            ))}
            {none ? (
                board.error ? (
                    <EmptyState
                        action={{ label: t().common.action.tryAgain, onClick: actions.boardRetry }}
                        description={board.error.message}
                        icon="alert"
                        size="inline"
                        title={words.unreadable}
                    />
                ) : board.composing ? null : (
                    <EmptyState
                        {...(board.loading
                            ? {}
                            : {
                                  description:
                                      board.filter === "all"
                                          ? words.emptyDescription
                                          : words.emptyFilteredDescription,
                              })}
                        icon="chat"
                        size="inline"
                        title={
                            board.loading
                                ? t().common.state.loading
                                : board.filter === "all"
                                  ? words.empty
                                  : words.emptyFiltered
                        }
                    />
                )
            ) : (
                <ol className="happy-quest-posts">
                    {board.items.map((post) => (
                        <QuestPostRow
                            here={post.node.id === detail.node.id}
                            host={host}
                            key={post.id}
                            onNodeOpen={props.onNodeOpen}
                            onOpen={() => props.onPostOpen(post.id)}
                            post={post}
                        />
                    ))}
                </ol>
            )}
            <QuestOlder list={board} onLoad={actions.olderLoad} />
        </QuestPane>
    );
}

function QuestPostRow(props: {
    host: QuestHost;
    post: QuestPost;
    here: boolean;
    onOpen: () => void;
    onNodeOpen: (node: QuestNodeName) => void;
}) {
    const { host, post } = props;
    const words = t().quests.board;
    const mine = post.needs !== null && post.resolvedAt === null && questNeedsMe(host, post.needs);
    return (
        <li data-mine={mine ? "" : undefined}>
            <article className="happy-quest-post-row" data-mine={mine ? "" : undefined}>
                <h3
                    className="happy-quest-post-row__title"
                    data-deleted={post.deleted ? "" : undefined}
                >
                    <button
                        className="happy-quest-post-row__open"
                        onClick={props.onOpen}
                        type="button"
                    >
                        {post.deleted ? words.deletedPost : post.title.trim() || words.untitled}
                    </button>
                    <QuestNeedsBadge
                        host={host}
                        needs={post.needs}
                        resolvedAt={post.resolvedAt}
                        resolvedBy={post.resolvedBy}
                    />
                </h3>
                <p className="happy-quest-post-row__line">
                    {post.deleted ? null : <QuestAuthorLine author={post.by} host={host} />}
                    <QuestTime at={post.createdAt} host={host} />
                    {props.here ? null : (
                        <QuestNodeLink node={post.node} onOpen={props.onNodeOpen} />
                    )}
                    <span className="happy-quest-line-part">
                        {post.commentCount === 0
                            ? words.noComments
                            : words.comments({ count: post.commentCount })}
                    </span>
                </p>
            </article>
        </li>
    );
}

function QuestPostWriter(props: {
    host: QuestHost;
    board: QuestBoardSnapshot;
    actions: QuestBoardActions;
    openerId: string;
}) {
    const { actions, board, host } = props;
    const { draft } = board;
    const caret = useCaretAtEnd();
    const words = t().quests.board;
    return (
        <QuestWriter
            cancelLabel={words.close}
            data-testid="quest-post-writer"
            files={draft.files}
            host={host}
            label={words.text}
            leading={
                <input
                    aria-label={words.title}
                    className="happy-quest-writer__title"
                    onChange={(event) => actions.draftTitleUpdate(event.currentTarget.value)}
                    placeholder={words.title}
                    ref={caret}
                    type="text"
                    value={draft.title}
                />
            }
            onCancel={actions.composeClose}
            onFileRemove={actions.draftFileRemove}
            onFileRetry={actions.draftFileRetry}
            onFilesAdd={actions.draftFilesAdd}
            onSubmit={actions.draftSubmit}
            onTextChange={actions.draftTextUpdate}
            openerId={props.openerId}
            placeholder={words.text}
            sendable={board.sendable}
            submitLabel={words.post}
            text={draft.text}
            tools={
                <QuestAskControl
                    host={host}
                    needs={draft.needs}
                    onChange={actions.draftNeedsUpdate}
                />
            }
        />
    );
}
