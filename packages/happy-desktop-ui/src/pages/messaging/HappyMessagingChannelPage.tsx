import { useState, useSyncExternalStore, type CSSProperties } from "react";
import {
    happyMessagingChannelTitle,
    happyReferencePlaceholder,
    type ComposerSnapshot,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingFile,
    type HappyMessagingMessage,
    type HappyMessagingMessageId,
    type HappyMessagingOutgoingMessage,
    type HappyMessagingPerson,
    type HappyMessagingSettingsView,
} from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { ConversationDock } from "../../ConversationDock";
import {
    CONTENT_MEASURE,
    messageContentMeasure,
    messageRowHeight,
} from "../../conversationRowHeight";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import {
    Message,
    MessageList,
    UNREAD_DIVIDER_HEIGHT,
    UnreadDivider,
    type MessageListScrollPosition,
} from "../../Message";
import type { MessageReferences } from "../../messageReferences";
import {
    messageTextLayoutCacheCreate,
    messageTextLayoutFontGenerationGet,
    messageTextLayoutFontGenerationSubscribe,
} from "../../messageTextLayout";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { PanelHeader } from "../../PanelHeader";
import { initialsOf } from "../surfaces/surfacePresentation";
import { happyMessagingMemberCountText } from "./HappyMessagingDialogs";
import {
    HappyMessagingAttachments,
    HappyMessagingDraftAttachments,
    HappyMessagingPhotoGallery,
    messagingAttachmentsHeight,
    type HappyMessagingMediaSource,
    type HappyMessagingPhotoSelection,
} from "./HappyMessagingAttachments";

/** What a deleted message reads as, in its place in the channel. */
const DELETED_TEXT = "This message was deleted";

const TIME_FORMATTER = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

/** How many faces the header shows before the rest become a count. */
const HEADER_FACES = 3;

export interface HappyMessagingChannelPageProps {
    /** The channel as its store holds it, with this window's own changes applied. */
    channel: HappyMessagingChannelSnapshot;
    onDraftChange: (text: string) => void;
    onDraftSubmit: () => void;
    onAttachmentsAdd: (files: readonly File[]) => void;
    onAttachmentRemove: (id: string) => void;
    onAttachmentRetry: (id: string) => void;
    onAttachmentDownload: (file: HappyMessagingFile) => Promise<void>;
    attachmentMediaSource?: HappyMessagingMediaSource;
    onMentionSelect: (userId: string) => void;
    /** The oldest message held is on screen, and there is history before it. */
    onOlderLoad: () => void;
    /** Whether the newest row is on screen, which is when the reader has read it. */
    onBottomVisibleChange: (visible: boolean) => void;
    initialScrollPosition?: MessageListScrollPosition;
    onScrollPositionChange?: (position: MessageListScrollPosition) => void;
    onMessageEditStart: (messageId: HappyMessagingMessageId) => void;
    onMessageEditTextChange: (text: string) => void;
    onMessageEditCommit: () => void;
    onMessageEditCancel: () => void;
    onMessageDelete: (messageId: HappyMessagingMessageId) => void;
    /** Marks this message and everything after it unread. */
    onMessageUnreadMark: (messageId: HappyMessagingMessageId) => void;
    onFailureDismiss: () => void;
    /** Joins a public channel the reader is looking at from outside. */
    onJoin: () => void;
    /** Opens the channel's settings on one view; a direct message has none. */
    onSettingsOpen: (view: HappyMessagingSettingsView) => void;
    /**
     * Why nothing can be posted right now, such as the server being
     * unreachable. Writing stays open; sending waits.
     */
    unavailable?: string;
    /** Makes the composer the window's place to type. */
    focusOnType?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** One row of the transcript: a message, one still on its way, or where unread begins. */
type Row =
    | { readonly kind: "message"; readonly message: HappyMessagingMessage }
    | { readonly kind: "sending"; readonly message: HappyMessagingOutgoingMessage }
    | { readonly kind: "divider"; readonly seq: number };

function rowsOf(snapshot: HappyMessagingChannelSnapshot): readonly Row[] {
    const rows: Row[] = [];
    const from = snapshot.unreadFromSeq;
    let divided = false;
    for (const message of snapshot.messages) {
        // The divider stands before the first unread message someone else wrote.
        if (
            !divided &&
            from !== undefined &&
            message.seq >= from &&
            message.status === "active" &&
            message.authorUserId !== snapshot.viewerId
        ) {
            rows.push({ kind: "divider", seq: message.seq });
            divided = true;
        }
        rows.push({ kind: "message", message });
    }
    for (const message of snapshot.sending) rows.push({ kind: "sending", message });
    return rows;
}

function rowKey(row: Row): string {
    return row.kind === "divider" ? "unread-divider" : row.message.id;
}

/** The time a message shows, with whether its text was changed after it was posted. */
function rowTime(row: Exclude<Row, { kind: "divider" }>): string {
    const time = TIME_FORMATTER.format(row.message.createdAt);
    return row.kind === "message" &&
        row.message.status === "active" &&
        row.message.editedAt !== null
        ? `${time} · edited`
        : time;
}

/**
 * What the people a message names read as: each as their tag, the reader's
 * own set apart further. A message names nothing else a channel can open.
 */
function referencesOf(
    people: ReadonlyMap<string, HappyMessagingPerson>,
    viewerId: string | undefined,
    mentions: readonly string[],
): MessageReferences {
    return {
        view(reference) {
            if (reference.kind !== "user")
                return { type: "text", label: happyReferencePlaceholder(reference) };
            const person = people.get(reference.id);
            if (person === undefined) return { type: "text", label: "@Someone" };
            if (!mentions.includes(reference.id)) return { type: "text", label: `@${person.name}` };
            return {
                type: "person",
                label: `@${person.name}`,
                name: person.name,
                ...(person.imageUrl === undefined ? {} : { imageUrl: person.imageUrl }),
                self: reference.id === viewerId,
            };
        },
        open: () => undefined,
    };
}

/**
 * HappyMessagingChannelPage — one channel or direct message among the people
 * on a server, with no agent in it.
 *
 * The header names it — `#name` with its topic, or the people in a direct
 * message — and shows who is in it; the faces open its members, the gear its
 * settings. Messages read as in any conversation: the reader's own on the
 * right, everyone else's on the left under their name and face, consecutive
 * ones from one person run together, and "New messages" where the unread ones
 * began when the reader came in. Scrolling to the top reads the history before
 * it. Any message can be marked unread from; the reader's own can be edited,
 * in the composer, or deleted. `@` in the composer names the people in it.
 *
 * It never stands in for the channel with a loader or an error: what is held
 * is shown, a message posted appears at once and is marked as sending until
 * the server has it, and the store carries every change in the background.
 */
export function HappyMessagingChannelPage(props: HappyMessagingChannelPageProps) {
    const snapshot = props.channel;
    const channel = snapshot.channel;
    const editing = snapshot.editing;
    const rows = rowsOf(snapshot);
    const [deleting, setDeleting] = useState<HappyMessagingMessageId>();
    const [gallery, selectGallery] = useState<HappyMessagingPhotoSelection>();
    // Laid-out text is a memo of this page's rows, not product state.
    const [textCache] = useState(messageTextLayoutCacheCreate);
    const textLayoutGeneration = useSyncExternalStore(
        messageTextLayoutFontGenerationSubscribe,
        messageTextLayoutFontGenerationGet,
        messageTextLayoutFontGenerationGet,
    );
    const viewerId = snapshot.viewerId;
    const dm = channel?.kind === "dm";
    const title =
        channel === undefined ? "" : happyMessagingChannelTitle(channel, snapshot.people, viewerId);
    const own = (row: Row) =>
        row.kind === "sending" ||
        (row.kind === "message" && viewerId !== undefined && row.message.authorUserId === viewerId);
    const authorOf = (row: Row): string | undefined =>
        row.kind === "divider"
            ? undefined
            : row.kind === "sending"
              ? viewerId
              : row.message.authorUserId;
    const grouped = (index: number) => {
        const before = rows[index - 1];
        const row = rows[index]!;
        return (
            before !== undefined &&
            before.kind !== "divider" &&
            row.kind !== "divider" &&
            authorOf(before) === authorOf(row)
        );
    };
    const contentWidth = (width: number) => Math.min(width, CONTENT_MEASURE);
    const rowHeight = (index: number, width: number) => {
        const row = rows[index];
        if (row === undefined) return undefined;
        if (row.kind === "divider") return UNREAD_DIVIDER_HEIGHT;
        const deleted = row.kind === "message" && row.message.status === "deleted";
        const body = deleted ? DELETED_TEXT : row.message.text;
        const attachments = deleted ? [] : row.message.attachments;
        const measure = contentWidth(width);
        return (
            messageRowHeight({
                body,
                bodyFormat: "markdown",
                bodyVisible: body !== "",
                grouped: grouped(index),
                references: referencesOf(snapshot.people, viewerId, row.message.mentions),
                surface: "conversation",
                textCache,
                time: rowTime(row),
                trailingExtraWidth: 0,
                treatment: own(row) ? "own" : "incoming",
                width: measure,
            }) +
            (attachments.length > 0
                ? messagingAttachmentsHeight(
                      attachments,
                      Math.max(0, messageContentMeasure(measure, own(row) ? "own" : "incoming")),
                  ) + (body === "" ? 4 : 8)
                : 0)
        );
    };
    const authorView = (userId: string | undefined) => {
        const person = userId === undefined ? undefined : snapshot.people.get(userId);
        const name = person?.name ?? "Someone";
        return {
            author: name,
            initials: initialsOf(name),
            ...(userId === undefined ? {} : { placeholderSeed: userId }),
            ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}),
        };
    };
    const composer: ComposerSnapshot = {
        agentUserIds: [],
        attachments: [],
        capabilities: { commands: [], mentions: true, shellMode: false },
        focused: false,
        mentionCandidates: snapshot.mentionCandidates,
        ...(snapshot.mentionQuery === undefined ? {} : { mentionQuery: snapshot.mentionQuery }),
        revision: 0,
        scopeId: snapshot.channelId,
        submission: { status: "idle" },
        text: editing === undefined ? snapshot.draft : editing.text,
    };
    const draftAttachments = editing === undefined ? snapshot.draftAttachments : [];
    const pendingAttachments = draftAttachments.some((attachment) => attachment.status !== "ready");
    const aboveComposer =
        snapshot.failure === undefined &&
        editing === undefined &&
        props.unavailable === undefined &&
        draftAttachments.length === 0 ? undefined : (
            <div className="happy-messaging-channel__above-composer">
                {props.unavailable === undefined ? null : (
                    <Banner tone="neutral">{props.unavailable}</Banner>
                )}
                {snapshot.failure === undefined ? null : (
                    <Banner
                        data-testid="happy-messaging-failure"
                        onDismiss={props.onFailureDismiss}
                        tone="danger"
                    >
                        {snapshot.failure.message}
                    </Banner>
                )}
                {editing === undefined ? null : (
                    <div
                        className="happy-messaging-channel__editing"
                        data-happy-desktop-ui="messaging-channel-editing"
                        data-testid="happy-messaging-editing"
                    >
                        <span className="happy-messaging-channel__editing-label">
                            Editing message
                        </span>
                        <Button onClick={props.onMessageEditCancel} size="small" variant="ghost">
                            Cancel
                        </Button>
                    </div>
                )}
                {draftAttachments.length > 0 ? (
                    <HappyMessagingDraftAttachments
                        attachments={draftAttachments}
                        onRemove={props.onAttachmentRemove}
                        onRetry={props.onAttachmentRetry}
                    />
                ) : null}
            </div>
        );
    const actions = (message: HappyMessagingMessage, mine: boolean) => (
        <div
            className="happy-messaging-channel__actions"
            data-happy-desktop-ui="messaging-channel-actions"
        >
            <Button
                aria-label="Mark unread from here"
                icon="unread"
                iconOnly
                onClick={() => props.onMessageUnreadMark(message.id)}
                size="small"
                title="Mark unread from here"
                variant="ghost"
            />
            {mine ? (
                <>
                    <Button
                        aria-label="Edit message"
                        icon="edit"
                        iconOnly
                        onClick={() => props.onMessageEditStart(message.id)}
                        size="small"
                        title="Edit message"
                        variant="ghost"
                    />
                    <Button
                        aria-label="Delete message"
                        icon="trash"
                        iconOnly
                        onClick={() => setDeleting(message.id)}
                        size="small"
                        title="Delete message"
                        variant="ghost"
                    />
                </>
            ) : null}
        </div>
    );
    const header = () => {
        const memberIds = snapshot.members.map((member) => member.userId);
        // A direct message is named by the others in it, so their faces lead it.
        const faces = dm ? memberIds.filter((id) => id !== viewerId) : memberIds;
        const shown = faces.slice(0, HEADER_FACES);
        const stack =
            shown.length === 0 ? null : (
                <span
                    aria-hidden="true"
                    className="happy-messaging-header__faces"
                    data-happy-desktop-ui="messaging-header-faces"
                >
                    {shown.map((userId) => {
                        const person = snapshot.people.get(userId);
                        return (
                            <Avatar
                                className="happy-messaging-header__face"
                                initials={initialsOf(person?.name ?? "Someone")}
                                key={userId}
                                placeholderSeed={userId}
                                size="xs"
                                {...(person?.imageUrl ? { imageUrl: person.imageUrl } : {})}
                            />
                        );
                    })}
                </span>
            );
        return (
            <PanelHeader className="happy-messaging-header">
                <div className="happy-messaging-header__lead">
                    {dm ? (
                        stack
                    ) : (
                        <span className="happy-messaging-header__mark">
                            <Icon
                                name={channel?.visibility === "private" ? "lock" : "hash"}
                                size={16}
                            />
                        </span>
                    )}
                    <h1 className="happy-messaging-header__title">
                        {dm || channel === undefined ? title : (channel.name ?? "")}
                    </h1>
                    {channel !== undefined && channel.topic !== "" ? (
                        <>
                            <span aria-hidden="true" className="happy-messaging-header__dot" />
                            <span className="happy-messaging-header__topic" title={channel.topic}>
                                {channel.topic}
                            </span>
                        </>
                    ) : null}
                </div>
                {!dm && channel !== undefined ? (
                    <div className="happy-messaging-header__actions">
                        <Button
                            aria-label={`${happyMessagingMemberCountText(channel.memberCount)}: see who is in it`}
                            className="happy-messaging-header__members"
                            onClick={() => props.onSettingsOpen("members")}
                            size="small"
                            title="Members"
                            variant="ghost"
                        >
                            {stack}
                            <span className="happy-messaging-header__count">
                                {String(channel.memberCount)}
                            </span>
                        </Button>
                        <Button
                            aria-label="Channel settings"
                            icon="settings"
                            iconOnly
                            onClick={() => props.onSettingsOpen("about")}
                            size="small"
                            title="Channel settings"
                            variant="ghost"
                        />
                    </div>
                ) : null}
            </PanelHeader>
        );
    };
    const body = () => {
        if (snapshot.status === "missing")
            return (
                <div className="happy-messaging-channel__empty">
                    <EmptyState
                        description="It may have been archived, or you're no longer in it."
                        icon="hash"
                        size="panel"
                        title="This channel isn't here"
                    />
                </div>
            );
        if (rows.length === 0)
            return (
                <div className="happy-messaging-channel__empty">
                    {snapshot.status === "ready" ? (
                        <EmptyState
                            description={
                                dm
                                    ? `This is the start of your conversation with ${title}.`
                                    : `This is the start of #${channel?.name ?? ""}. Everyone in it reads and writes here.`
                            }
                            icon={dm ? "users" : "hash"}
                            size="panel"
                            title="No messages yet"
                        />
                    ) : null}
                </div>
            );
        return (
            <MessageList
                className="happy-messaging-channel__list"
                estimateDependencies={[viewerId, snapshot.people]}
                estimateRowSize={rowHeight}
                estimateRowWidth={contentWidth}
                estimateRows={rows.map((row) => (row.kind === "divider" ? row.seq : row.message))}
                estimateVersion={textLayoutGeneration}
                initialScrollPosition={props.initialScrollPosition}
                onScrollPositionChange={props.onScrollPositionChange}
                // The channel is the list's lifetime, so one channel's reading
                // position is never applied to another's.
                key={snapshot.channelId}
                onStartReached={snapshot.older === "more" ? props.onOlderLoad : undefined}
                onVisibleRowsChange={(_first, last) =>
                    props.onBottomVisibleChange(last >= rows.length - 1)
                }
                paddingEnd={24}
                virtualize
            >
                {rows.map((row, index) => {
                    if (row.kind === "divider") return <UnreadDivider key={rowKey(row)} />;
                    const mine = own(row);
                    const message = row.message;
                    const deleted = row.kind === "message" && row.message.status === "deleted";
                    return (
                        <div
                            className="happy-messaging-channel__row"
                            data-editing={editing?.messageId === message.id ? "" : undefined}
                            data-happy-desktop-ui="messaging-channel-row"
                            data-message-id={message.id}
                            key={rowKey(row)}
                        >
                            <Message
                                {...authorView(authorOf(row))}
                                body={deleted ? "" : message.text}
                                deliveryState={row.kind === "sending" ? "sending" : "sent"}
                                {...(deleted ? { emptyText: DELETED_TEXT } : {})}
                                grouped={grouped(index)}
                                own={mine}
                                references={referencesOf(
                                    snapshot.people,
                                    viewerId,
                                    message.mentions,
                                )}
                                time={rowTime(row)}
                            >
                                {!deleted && message.attachments.length > 0 ? (
                                    <HappyMessagingAttachments
                                        files={message.attachments}
                                        {...(props.attachmentMediaSource
                                            ? { source: props.attachmentMediaSource }
                                            : {})}
                                        onDownload={props.onAttachmentDownload}
                                        onPhotoOpen={selectGallery}
                                    />
                                ) : null}
                            </Message>
                            {row.kind === "message" && !deleted ? actions(row.message, mine) : null}
                        </div>
                    );
                })}
            </MessageList>
        );
    };
    const joinable =
        snapshot.status === "ready" && snapshot.membership === null && channel !== undefined;
    return (
        <div
            className={["happy-messaging-channel", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="messaging-channel"
            data-testid={props["data-testid"]}
            onKeyDown={(event) => {
                if (event.key !== "Escape" || editing === undefined) return;
                event.preventDefault();
                props.onMessageEditCancel();
            }}
            style={props.style}
        >
            {header()}
            {body()}
            {joinable ? (
                <div
                    className="happy-messaging-channel__join"
                    data-happy-desktop-ui="messaging-channel-join"
                >
                    <span className="happy-messaging-channel__join-text">
                        {`You're reading #${channel.name ?? ""}. Join it to write here.`}
                    </span>
                    <Button onClick={props.onJoin}>Join channel</Button>
                </div>
            ) : (
                <ConversationDock
                    composer={composer}
                    composerAboveControl={aboveComposer}
                    composerFocusKey={
                        editing === undefined ? snapshot.channelId : `edit:${editing.messageId}`
                    }
                    composerFocusOnType={props.focusOnType}
                    composerPlaceholder={
                        channel === undefined
                            ? "Message"
                            : dm
                              ? `Message ${title}`
                              : `Message #${channel.name ?? ""}`
                    }
                    data-testid="happy-messaging-dock"
                    composerHasAttachments={draftAttachments.length > 0}
                    {...(editing === undefined
                        ? { onComposerAttachmentsSelect: props.onAttachmentsAdd }
                        : {})}
                    onComposerMentionSelect={(mention) => props.onMentionSelect(mention.id)}
                    onComposerSend={
                        editing === undefined ? props.onDraftSubmit : props.onMessageEditCommit
                    }
                    onComposerValueChange={
                        editing === undefined ? props.onDraftChange : props.onMessageEditTextChange
                    }
                    submitDisabled={props.unavailable !== undefined || pendingAttachments}
                />
            )}
            {gallery && props.attachmentMediaSource ? (
                <HappyMessagingPhotoGallery
                    selection={gallery}
                    source={props.attachmentMediaSource}
                    onSelect={selectGallery}
                    onClose={() => selectGallery(undefined)}
                    onDownload={props.onAttachmentDownload}
                />
            ) : null}
            {deleting === undefined ? null : (
                <ModalOverlay onDismiss={() => setDeleting(undefined)}>
                    <Modal
                        footer={
                            <>
                                <Button onClick={() => setDeleting(undefined)} variant="ghost">
                                    Cancel
                                </Button>
                                <Button
                                    data-testid="happy-messaging-delete-confirm"
                                    onClick={() => {
                                        props.onMessageDelete(deleting);
                                        setDeleting(undefined);
                                    }}
                                    variant="danger"
                                >
                                    Delete
                                </Button>
                            </>
                        }
                        icon="trash"
                        onClose={() => setDeleting(undefined)}
                        size="small"
                        title="Delete this message?"
                    >
                        <p className="happy-messaging-channel__confirm">
                            {`Everyone in ${dm ? "this conversation" : `#${channel?.name ?? ""}`} will see that it was deleted. This can’t be undone.`}
                        </p>
                    </Modal>
                </ModalOverlay>
            )}
        </div>
    );
}
