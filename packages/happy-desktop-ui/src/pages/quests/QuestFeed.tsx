import {
    QUEST_UPDATE_CUT,
    QUEST_UPDATE_OVERTAKEN,
    questUpdateWithoutOvertaken,
    questNodeChanged,
    questNodeChangeMerge,
    questArtifactKey,
    questUpdateWithout,
    type QuestArtifactChoice,
    type QuestArtifactName,
    type QuestAuthor,
    type QuestFeedItem,
    type QuestFeedSnapshot,
    type QuestFeedStore,
    type QuestFieldView,
    type QuestNodeDetail,
    type QuestNodeName,
    type QuestSending,
    type QuestUpdateDraft,
    type QuestWorker,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useId, useState, type ReactNode } from "react";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { PopoverButton, popoverFocusFirst } from "../../PopoverButton";
import {
    QuestAttachments,
    QuestAuthorFace,
    QuestAuthorLine,
    QuestMarkdown,
    QuestNodeLink,
    QuestTime,
} from "./QuestContent";
import { questChangeHas, questChangeText, questChangeWithout } from "./questChanges";
import {
    QuestChoice,
    QuestChoices,
    QuestFieldControl,
    questFieldEditable,
    QuestFieldEditor,
    questFieldsIn,
    type QuestEntityPick,
} from "./QuestFields";
import { QuestPane } from "./QuestNodeView";
import { questAuthorName, questWorkerName, type QuestHost } from "./questPresentation";
import { QuestSendingNotice } from "./QuestSendingNotice";
import { QuestWriter } from "./QuestWriter";

/** A list of the team's artifacts to pick from, drawn by the window, which alone can read them. */
export interface QuestArtifactPick {
    /** Those there already. */
    readonly chosen: readonly QuestArtifactName[];
    readonly onPick: (artifact: QuestArtifactChoice) => void;
}

/** What the feed does to its store; the store itself fits. */
export type QuestFeedActions = Omit<QuestFeedStore, "get" | "subscribe" | symbol>;

export interface QuestFeedProps {
    readonly host: QuestHost;
    readonly detail: QuestNodeDetail;
    readonly feed: QuestFeedSnapshot;
    readonly actions: QuestFeedActions;
    readonly onNodeOpen: (node: QuestNodeName) => void;
    readonly onPostOpen: (postId: string, node: QuestNodeName) => void;
    readonly artifactPicker?: (pick: QuestArtifactPick) => ReactNode;
    readonly entityPicker?: (pick: QuestEntityPick) => ReactNode;
}

/**
 * QuestFeed — what happened in a node and below it, newest first, under the
 * composer of an update: words, field changes, artifacts and files, any of
 * them, sent as one.
 */
export function QuestFeed(props: QuestFeedProps) {
    const { actions, detail, feed, host } = props;
    const words = t().quests.feed;
    const none = feed.items.length === 0 && feed.sending.length === 0;
    const textId = useId();
    // What it goes back to is there already, and the button pressed is gone: the words take the caret.
    const restore = (id: string): void => {
        actions.sendingRestore(id);
        requestAnimationFrame(() => {
            const field = document.getElementById(textId);
            if (!(field instanceof HTMLTextAreaElement)) return;
            field.focus();
            field.setSelectionRange(field.value.length, field.value.length);
        });
    };
    return (
        <QuestPane data-testid="quest-feed">
            <QuestUpdateWriter {...props} textId={textId} />
            {/* Newest first as the feed, so each already stands where it will once posted. */}
            {[...feed.sending].reverse().map((sent) => (
                <QuestSentUpdate
                    actions={{ ...actions, sendingRestore: restore }}
                    detail={detail}
                    host={host}
                    key={sent.id}
                    sent={sent}
                />
            ))}
            {none ? (
                feed.error ? (
                    <EmptyState
                        action={{ label: t().common.action.tryAgain, onClick: actions.feedRetry }}
                        description={feed.error.message}
                        icon="alert"
                        size="inline"
                        title={words.unreadable}
                    />
                ) : (
                    <EmptyState
                        {...(feed.loading ? {} : { description: words.emptyDescription })}
                        icon="feed"
                        size="inline"
                        title={feed.loading ? t().common.state.loading : words.empty}
                    />
                )
            ) : (
                <ol className="happy-quest-feed">
                    {feed.items.map((item) => (
                        <QuestFeedRow
                            detail={detail}
                            host={host}
                            item={item}
                            key={item.id}
                            onNodeOpen={props.onNodeOpen}
                            onPostOpen={props.onPostOpen}
                        />
                    ))}
                </ol>
            )}
            <QuestOlder list={feed} onLoad={actions.olderLoad} />
        </QuestPane>
    );
}

/** Reads the older end of a list, where there is one. */
export function QuestOlder(props: {
    list: { readonly hasMore: boolean; readonly loadingMore: boolean };
    onLoad: () => void;
}) {
    if (!props.list.hasMore) return null;
    return (
        <div className="happy-quest-older">
            <Button
                loading={props.list.loadingMore}
                onClick={props.onLoad}
                size="small"
                variant="ghost"
            >
                {t().quests.feed.older}
            </Button>
        </div>
    );
}

function QuestUpdateWriter(props: QuestFeedProps & { textId: string }) {
    const { actions, detail, feed, host } = props;
    const { node } = detail;
    const { draft } = feed;
    const view = detail.view[node.kind];
    const words = t().quests.feed;
    // The node as it will be, so a changed field shows and opens with its new value.
    const next = questNodeChanged(node, draft.change);
    const listed = questFieldsIn(view, "detail").filter((field) =>
        questFieldEditable(node, field, props.entityPicker !== undefined),
    );
    // Also one its view has turned off since: it is still sent, unless taken out.
    const changed = view.fields.filter((field) => questChangeHas(draft.change, field));
    const change = (more: Parameters<typeof questNodeChangeMerge>[1]): void =>
        actions.draftChangeUpdate(questNodeChangeMerge(draft.change, more));
    return (
        <QuestWriter
            data-testid="quest-update-writer"
            extras={
                changed.length === 0 && draft.artifacts.length === 0 ? null : (
                    <ul className="happy-quest-writer__extras">
                        {changed.map((field) => (
                            <li className="happy-quest-writer__extra" key={field.predicate}>
                                <span className="happy-quest-writer__extra-label">
                                    {field.label}
                                </span>
                                <QuestFieldControl
                                    entityPicker={props.entityPicker}
                                    field={field}
                                    host={host}
                                    node={next}
                                    onChange={change}
                                    place="detail"
                                    view={view}
                                />
                                <Remove
                                    name={field.label}
                                    onRemove={() =>
                                        actions.draftChangeUpdate(
                                            questChangeWithout(draft.change, field),
                                        )
                                    }
                                />
                            </li>
                        ))}
                        {draft.artifacts.map((artifact) => (
                            <li
                                className="happy-quest-writer__extra"
                                key={questArtifactKey(artifact)}
                            >
                                <Icon name="doc" size={14} />
                                <span className="happy-quest-writer__extra-name">
                                    {artifact.title}
                                </span>
                                <Remove
                                    name={artifact.title}
                                    onRemove={() => actions.draftArtifactRemove(artifact)}
                                />
                            </li>
                        ))}
                    </ul>
                )
            }
            files={draft.files}
            host={host}
            label={words.placeholder}
            onFileRemove={actions.draftFileRemove}
            onFileRetry={actions.draftFileRetry}
            onFilesAdd={actions.draftFilesAdd}
            onSubmit={() => actions.draftSubmit(node)}
            onTextChange={actions.draftTextUpdate}
            placeholder={words.placeholder}
            sendable={feed.sendable}
            submitLabel={words.post}
            text={draft.text}
            textId={props.textId}
            tools={
                <>
                    <PopoverButton
                        label={words.addChange}
                        trigger={(open) => (
                            <Button {...open} icon="edit" size="small" variant="ghost">
                                {words.addChange}
                            </Button>
                        )}
                        width={260}
                    >
                        {(close) => (
                            <QuestChangePicker
                                close={close}
                                entityPicker={props.entityPicker}
                                fields={listed}
                                host={host}
                                node={next}
                                onChange={change}
                                view={view}
                            />
                        )}
                    </PopoverButton>
                    {props.artifactPicker ? (
                        <PopoverButton
                            label={words.addArtifact}
                            trigger={(open) => (
                                <Button {...open} icon="doc" size="small" variant="ghost">
                                    {words.addArtifact}
                                </Button>
                            )}
                            width={320}
                        >
                            {(close) =>
                                props.artifactPicker?.({
                                    chosen: draft.artifacts,
                                    onPick: (artifact) => {
                                        actions.draftArtifactAdd(artifact);
                                        close();
                                    },
                                })
                            }
                        </PopoverButton>
                    ) : null}
                </>
            }
        />
    );
}

function Remove(props: { name: string; onRemove: () => void }) {
    const label = t().quests.feed.remove({ name: props.name });
    return (
        <button
            aria-label={label}
            className="happy-quest-writer__remove"
            onClick={props.onRemove}
            title={label}
            type="button"
        >
            <Icon name="close" size={12} />
        </button>
    );
}

const focusFirst = (card: HTMLElement | null): void => {
    if (card) popoverFocusFirst(card);
};

/** The fields an update may change, then the editor of the one chosen, in the same card. */
function QuestChangePicker(
    props: Omit<Parameters<typeof QuestFieldEditor>[0], "field"> & {
        fields: readonly QuestFieldView[];
    },
) {
    const { fields, ...editing } = props;
    const [picked, setPicked] = useState<QuestFieldView>();
    if (picked)
        return (
            <div
                className="happy-quest-editor"
                key={picked.predicate}
                // The field chosen went with the list it stood in, and took the focus along.
                ref={focusFirst}
            >
                <h3 className="happy-quest-editor__heading">{picked.label}</h3>
                <QuestFieldEditor {...editing} field={picked} />
            </div>
        );
    return (
        <QuestChoices label={t().quests.feed.addChange}>
            {fields.map((field) => (
                <QuestChoice
                    key={field.predicate}
                    label={field.label}
                    onChoose={() => setPicked(field)}
                />
            ))}
        </QuestChoices>
    );
}

/** What of an update can go without what keeps it back; null when nothing can. */
function updateRest(
    { draft, error, id, waiting, behind, unconfirmed }: QuestSending<QuestUpdateDraft>,
    actions: Pick<
        QuestFeedActions,
        "sendingRetry" | "sendingArtifactsRemove" | "sendingChangesRemove"
    >,
): { readonly label: string; readonly onPost: () => void } | null | undefined {
    const words = t().quests.feed;
    // It may be posted already, with all of it.
    if (unconfirmed) return undefined;
    if (behind) return null;
    if (waiting) {
        const count = draft.artifacts.filter((one) => one.kind === "task").length;
        return questUpdateWithout(draft)
            ? {
                  label: words.postWithout({ count }),
                  onPost: () => actions.sendingArtifactsRemove(id),
              }
            : null;
    }
    switch (error?.code) {
        case QUEST_UPDATE_CUT:
            return {
                label: words.postWithout({ count: 1 }),
                onPost: () => actions.sendingRetry(id),
            };
        case QUEST_UPDATE_OVERTAKEN:
            return questUpdateWithoutOvertaken(draft)
                ? {
                      label: words.postWithoutChange,
                      onPost: () => actions.sendingChangesRemove(id),
                  }
                : null;
        default:
            return undefined;
    }
}

/** An update on its way, or refused, with every word of it. */
function QuestSentUpdate(props: {
    host: QuestHost;
    detail: QuestNodeDetail;
    sent: QuestSending<QuestUpdateDraft>;
    actions: Pick<
        QuestFeedActions,
        | "sendingRetry"
        | "sendingArtifactsRemove"
        | "sendingChangesRemove"
        | "sendingRestore"
        | "sendingDiscard"
    >;
}) {
    const { actions, detail, host, sent } = props;
    const { draft } = sent;
    const view = detail.view[detail.node.kind];
    const changed = view.fields.filter((field) => questChangeHas(draft.change, field));
    const without = updateRest(sent, actions);
    return (
        <div className="happy-quest-update" data-sending="">
            <span className="happy-quest-update__face">
                {host.viewerId === null ? null : (
                    <QuestAuthorFace
                        author={{
                            kind: "user",
                            id: host.viewerId,
                            hidden: false,
                            userId: null,
                            title: null,
                        }}
                        host={host}
                    />
                )}
            </span>
            <div className="happy-quest-update__body">
                <QuestSendingNotice actions={actions} sent={sent} without={without} />
                <QuestMarkdown host={host} text={draft.text} />
                {changed.length === 0 ? null : (
                    <p className="happy-quest-update__changes">
                        {changed.map((field) => field.label).join(" · ")}
                    </p>
                )}
                {draft.artifacts.length === 0 && draft.files.length === 0 ? null : (
                    <p className="happy-quest-update__changes">
                        {[
                            ...draft.artifacts.map((one) => one.title),
                            ...draft.files.map((one) => one.name),
                        ].join(" · ")}
                    </p>
                )}
            </div>
        </div>
    );
}

/** What happened, said after the name of who did it. */
function feedVerb(item: QuestFeedItem): string {
    const words = t().quests.feed;
    switch (item.kind) {
        case "created":
            return words.created({ kind: item.node.kind });
        case "post":
            return words.asked;
        case "artifact":
            return words.attached;
        case "work":
            return item.work?.action === "stopped" ? words.stopped : words.started;
        case "member":
            return item.member?.action === "left" ? words.left : words.joined;
        case "grant":
            return item.grant?.action === "given" ? words.grantGiven : words.grantEnded;
        case "update":
            return item.text.trim() === "" && item.changes.length > 0
                ? words.updated
                : words.posted;
    }
}

const grantAuthor = (agent: QuestWorker): QuestAuthor =>
    agent.kind === "hidden"
        ? { kind: "agent", id: "", hidden: true, userId: null, title: null }
        : { kind: "agent", id: agent.agentId, hidden: false, userId: null, title: agent.title };

/** Who gave a grant or took it back, or what ended it, and why it was given. */
function GrantNotes(props: {
    host: QuestHost;
    item: QuestFeedItem;
    grant: NonNullable<QuestFeedItem["grant"]>;
}) {
    const { grant, host, item } = props;
    const { action, cause } = grant;
    const words = t().quests;
    const reason = grant.reason?.trim();
    const name = questAuthorName(host, item.by);
    const what =
        action === "given"
            ? words.grants.by({ name })
            : action === "taken_back"
              ? words.feed.grantTakenBackBy({ name })
              : cause && words.feed.grantCause({ cause });
    return (
        <>
            {what ? <p className="happy-quest-update__note">{what}</p> : null}
            {reason ? (
                <p className="happy-quest-update__note">
                    {action === "given"
                        ? words.feed.grantReason({ reason })
                        : words.feed.grantReasonThen({ reason })}
                </p>
            ) : null}
        </>
    );
}

function QuestFeedRow(props: {
    host: QuestHost;
    detail: QuestNodeDetail;
    item: QuestFeedItem;
    onNodeOpen: (node: QuestNodeName) => void;
    onPostOpen: (postId: string, node: QuestNodeName) => void;
}) {
    const { detail, host, item } = props;
    const { postId, work } = item;
    // Work and joining are the agent's own doing, whoever wrote them down.
    const agent = item.work?.agent ?? item.member?.agent;
    // Of a grant the news is the agent it is about; who did it is said under it.
    const by = item.grant ? grantAuthor(item.grant.agent) : item.by;
    const elsewhere = item.node.id !== detail.node.id && item.kind !== "work";
    return (
        <li className="happy-quest-update" data-kind={item.kind}>
            <span className="happy-quest-update__face">
                <QuestAuthorFace author={by} host={host} />
            </span>
            <div className="happy-quest-update__body">
                <p className="happy-quest-update__line">
                    {agent && item.by.hidden ? (
                        <span className="happy-quest-author" data-hidden="">
                            {questWorkerName(agent)}
                        </span>
                    ) : (
                        <QuestAuthorLine author={by} host={host} />
                    )}
                    <span>{feedVerb(item)}</span>
                    {elsewhere ? (
                        <QuestNodeLink node={item.node} onOpen={props.onNodeOpen} />
                    ) : null}
                    {work?.nodes.map((node) => (
                        <QuestNodeLink key={node.id} node={node} onOpen={props.onNodeOpen} />
                    ))}
                    <QuestTime at={item.at} host={host} />
                </p>
                {work?.note ? <p className="happy-quest-update__note">{work.note}</p> : null}
                {item.grant ? <GrantNotes grant={item.grant} host={host} item={item} /> : null}
                {item.kind === "post" ? (
                    postId === null ? (
                        <p className="happy-quest-update__note">{t().quests.board.deletedPost}</p>
                    ) : (
                        <button
                            className="happy-quest-update__post"
                            onClick={() => props.onPostOpen(postId, item.node)}
                            type="button"
                        >
                            <Icon name="chat" size={14} />
                            {item.text.trim() || t().quests.board.untitled}
                        </button>
                    )
                ) : (
                    <QuestMarkdown host={host} text={item.text} />
                )}
                {item.changes.length === 0 ? null : (
                    <ul className="happy-quest-update__changes">
                        {item.changes.map((change) => (
                            <li key={change.predicate}>
                                {questChangeText(host, change, detail.view[item.node.kind])}
                            </li>
                        ))}
                    </ul>
                )}
                {item.artifacts.length === 0 ? null : (
                    <div className="happy-quest-update__artifacts">
                        {item.artifacts.map((artifact) => (
                            <QuestArtifactChip
                                artifact={artifact}
                                key={questArtifactKey(artifact)}
                                onOpen={host.onArtifactOpen}
                            />
                        ))}
                    </div>
                )}
                <QuestAttachments attachments={item.attachments} host={host} />
            </div>
        </li>
    );
}

/** An artifact by its name, which opens it. */
export function QuestArtifactChip(props: {
    artifact: QuestArtifactChoice;
    onOpen: (artifact: QuestArtifactName) => void;
}) {
    const title = props.artifact.title.trim() || t().quests.artifacts.untitled;
    return (
        <button
            className="happy-quest-artifact-chip"
            onClick={() => props.onOpen(props.artifact)}
            title={title}
            type="button"
        >
            <Icon name="doc" size={14} />
            <span className="happy-quest-artifact-chip__title">{title}</span>
        </button>
    );
}
