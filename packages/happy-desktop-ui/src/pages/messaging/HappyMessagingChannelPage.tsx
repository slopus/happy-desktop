import { useMemo, useState, type CSSProperties } from "react";
import {
    happyMessagingChannelTitle,
    type ComposerSnapshot,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingFile,
    type HappyMessagingMessageId,
    type HappyMessagingSettingsView,
} from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { ConversationDock } from "../../ConversationDock";
import { ConversationView } from "../../ConversationView";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import type { MessageListScrollPosition } from "../../Message";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { PanelHeader } from "../../PanelHeader";
import { initialsOf } from "../surfaces/surfacePresentation";
import { happyMessagingMemberCountText } from "./HappyMessagingDialogs";
import {
    HappyMessagingDraftAttachments,
    HappyMessagingPhotoGallery,
    type HappyMessagingMediaSource,
    type HappyMessagingPhotoSelection,
} from "./HappyMessagingAttachments";
import {
    messagingConversationEntries,
    messagingConversationReferences,
} from "./messagingConversation";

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
    const [deleting, setDeleting] = useState<HappyMessagingMessageId>();
    const [gallery, selectGallery] = useState<HappyMessagingPhotoSelection>();
    const viewerId = snapshot.viewerId;
    const { channelId, messages, sending, people, unreadFromSeq } = snapshot;
    const mediaSource = props.attachmentMediaSource;
    // Keep the virtualizer's semantic row inputs while a keystroke or upload only changes the dock.
    const history = useMemo(
        () =>
            messagingConversationEntries(
                { channelId, messages, sending: [], people, viewerId, unreadFromSeq },
                mediaSource,
            ),
        [channelId, messages, people, viewerId, unreadFromSeq, mediaSource],
    );
    const entries = useMemo(
        () =>
            sending.length === 0
                ? history
                : [
                      ...history,
                      ...messagingConversationEntries(
                          { channelId, messages: [], sending, people, viewerId },
                          mediaSource,
                      ),
                  ],
        [history, channelId, sending, people, viewerId, mediaSource],
    );
    const references = useMemo(
        () => messagingConversationReferences(people, viewerId),
        [people, viewerId],
    );
    const latestSend = sending.at(-1)?.id;
    const [initialSend] = useState(latestSend);
    const dm = channel?.kind === "dm";
    const title =
        channel === undefined ? "" : happyMessagingChannelTitle(channel, snapshot.people, viewerId);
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
    const joinable =
        snapshot.status === "ready" && snapshot.membership === null && channel !== undefined;
    const unavailableChannel = snapshot.status === "missing";
    const emptyContent = unavailableChannel ? (
        <EmptyState
            description="It may have been archived, or you're no longer in it."
            icon="hash"
            size="panel"
            title="This channel isn't here"
        />
    ) : (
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
    );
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
            <ConversationView
                conversationId={`messaging:${channelId}`}
                entries={entries}
                emptyContent={emptyContent}
                loading={snapshot.status === "loading" && entries.length === 0}
                liftSendId={latestSend !== initialSend ? latestSend : undefined}
                viewerId={viewerId}
                references={references}
                scrollPosition={props.initialScrollPosition}
                onScrollPositionChange={props.onScrollPositionChange}
                onStartReached={snapshot.older === "more" ? props.onOlderLoad : undefined}
                onBottomVisibleChange={props.onBottomVisibleChange}
                onMessageAction={(id, action) => {
                    const message = messages.find((entry) => entry.id === id);
                    if (!message) return;
                    if (action === "markUnread") props.onMessageUnreadMark(message.id);
                    else if (action === "edit") props.onMessageEditStart(message.id);
                    else setDeleting(message.id);
                }}
                onImageOpen={(messageId, attachmentId) => {
                    const files = (
                        messages.find((entry) => entry.id === messageId) ??
                        sending.find((entry) => entry.id === messageId)
                    )?.attachments;
                    if (!files) return;
                    const target = files.findIndex(
                        (file, index) => `${file.digest}:${index}` === attachmentId,
                    );
                    if (target < 0 || files[target]?.kind !== "photo") return;
                    const photos = files.filter((file) => file.kind === "photo");
                    selectGallery({
                        photos,
                        index: files.slice(0, target).filter((file) => file.kind === "photo")
                            .length,
                    });
                }}
                onAttachmentOpen={(attachment) => {
                    const file = [...messages, ...sending]
                        .flatMap((entry) => entry.attachments)
                        .find(
                            (entry) =>
                                entry.digest === attachment.source &&
                                entry.name === attachment.name,
                        );
                    if (file) void props.onAttachmentDownload(file).catch(() => undefined);
                }}
                dock={
                    joinable ? (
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
                                editing === undefined
                                    ? snapshot.channelId
                                    : `edit:${editing.messageId}`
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
                                editing === undefined
                                    ? props.onDraftSubmit
                                    : props.onMessageEditCommit
                            }
                            onComposerValueChange={
                                editing === undefined
                                    ? props.onDraftChange
                                    : props.onMessageEditTextChange
                            }
                            submitDisabled={props.unavailable !== undefined || pendingAttachments}
                        />
                    )
                }
            />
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
