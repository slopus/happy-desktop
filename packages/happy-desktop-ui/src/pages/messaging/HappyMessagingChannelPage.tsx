import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
    HAPPY_MESSAGING_AGENT_CANDIDATE,
    HAPPY_MESSAGING_CHANNEL_CANDIDATE,
    HAPPY_MESSAGING_AGENT_NAME,
    happyMessagingAuthorName,
    happyMessagingChannelTitle,
    type HappyCall,
    type HappyCallId,
    type HappyCallRecordingState,
    type ComposerSnapshot,
    type ConversationMessageEntry,
    type HappyMessagingAgentWorking,
    type HappyMessagingChannelId,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingFile,
    type HappyMessagingMessageId,
    type LinkPreview,
    type LinkPreviewImageDigest,
    type LinkPreviewsSnapshot,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import type { ComposerStickers } from "../../StickerPicker";
import { ConversationDock } from "../../ConversationDock";
import {
    ConversationMediaLightbox,
    type ConversationMediaLightboxItem,
} from "../../ConversationMediaLightbox";
import { ConversationView, type ConversationViewProps } from "../../ConversationView";
import type { ConversationInlinePages } from "../../conversationInlinePages";
import { EmptyState } from "../../EmptyState";
import { HappyCallRowActionsContext, type HappyCallRowActions } from "../../HappyCallRow";
import { ConversationFileActionsContext, type ConversationFileActions } from "../../FileMenu";
import { ComposerMessageBar, type ComposerMessageBarProps } from "../../ComposerMessageBar";
import type { MessageListScrollPosition } from "../../Message";
import type { LinkOpenHandler, LinkOpenPlacement } from "../../MessageMarkdown";
import { messageReferencesPlainText, type MessageReferences } from "../../messageReferences";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import {
    happyMessagingDraftPreviews,
    type HappyMessagingMediaSource,
} from "./HappyMessagingAttachments";
import {
    messagingCallEntries,
    messagingConversationEntries,
    messagingConversationReferences,
    messageForwardingFiles,
    messagingForwardedName,
    messagingNameMarked,
} from "./messagingConversation";
import { formatDate, t } from "happy-desktop-i18n";

/** The day a channel or direct message was made: "Dec 3, 2026". */
function createdDate(at: number): string {
    return formatDate(at, { dateStyle: "medium" });
}

/** A channel's voice calls, as its page shows them. */
export interface HappyMessagingChannelCalls {
    /** Its calls, the newest first, as its history holds them. */
    readonly calls: readonly HappyCall[];
    readonly recordings: ReadonlyMap<HappyCallId, HappyCallRecordingState>;
    /** Every call the channel has had is held, the oldest included. */
    readonly all: boolean;
    readonly actions: HappyCallRowActions;
    /** A call in progress here, over the composer. */
    readonly banner?: ReactNode;
}

export interface HappyMessagingChannelPageProps {
    /** The channel as its store holds it, with this window's own changes applied. */
    channel: HappyMessagingChannelSnapshot;
    onDraftChange: (text: string) => void;
    onDraftSubmit: () => void;
    onAttachmentsAdd: (files: readonly File[]) => void;
    onAttachmentRemove: (id: string) => void;
    onAttachmentRetry: (id: string) => void;
    onAttachmentDownload: (file: HappyMessagingFile) => Promise<void>;
    /** Puts an open picture on the clipboard, as an agent conversation's viewer does. */
    onImageCopy?: (url: string) => Promise<void>;
    attachmentMediaSource?: HappyMessagingMediaSource;
    /**
     * What links to the server's things, such as artifacts, read as and open,
     * beside the channel's own people; absent, they are not named here.
     */
    references?: MessageReferences;
    /** What is known of the links in the channel's messages, from the server's one link preview cache. */
    linkPreviews?: LinkPreviewsSnapshot;
    /** Where a link preview's picture is fetched from, by its digest. */
    linkPreviewImageSource?: (digest: LinkPreviewImageDigest) => string | undefined;
    /** Asks for the preview of a link a message on screen carries. */
    onLinkPreviewRequest?: (url: string) => void;
    /**
     * Opens a web link where the reader chose from its own menu: the side
     * pane beside the channel, or their browser. Absent, a link offers no
     * choice and opens wherever the window sends every link.
     */
    onLinkOpen?: LinkOpenHandler;
    /** Which of the two places a plain click on a link goes, marked in its menu. */
    linkOpenDefault?: LinkOpenPlacement;
    onMentionSelect: (userId: string) => void;
    /** The reader picked `@channel` from the mention candidates. */
    onChannelMentionSelect: () => void;
    /** The oldest message held is on screen, and there is history before it. */
    onOlderLoad: () => void;
    /** Whether the newest row is on screen, which is when the reader has read it. */
    onBottomVisibleChange: (visible: boolean) => void;
    initialScrollPosition?: MessageListScrollPosition;
    /** Offers "Copy link" on each message, putting a link to it on the clipboard. */
    onMessageLinkCopy?: (messageId: string) => void;
    /** Offers Share on each message, opening the Share dialog for its link. */
    onMessageShare?: (messageId: string, text: string) => void;
    /** Lets the reader react to messages, putting their own reaction with an emoji on or off. */
    onReactionSet?: (messageId: HappyMessagingMessageId, emoji: string, on: boolean) => void;
    /** The stickers the composer offers, sent at a tap; see `Composer.stickers`. */
    stickers?: ComposerStickers;
    /** Shows the pack a sticker in the channel is from. */
    onStickerPackOpen?: (packId: string) => void;
    /** The channel's pinned messages, each marked on its row. */
    pinnedMessageIds?: ReadonlySet<string>;
    /** The ticks of the reader's own messages; see `ConversationViewProps.receipts`. */
    receipts?: ConversationViewProps["receipts"];
    /** Who else is writing here, as one sentence over the composer; see `ConversationDock`. */
    typing?: string;
    /**
     * Where the artifacts and Spaces the members' @happy agents post are
     * shown and opened from; absent, they are left out of the transcript.
     */
    inlinePages?: ConversationInlinePages;
    /**
     * Opens the conversation of the reader's own @happy agent here, offered
     * on that agent's messages; absent, it is not offered.
     */
    onAgentOpen?: (agentId: string) => void;
    /** Takes the reader to a message, as the line naming the one a reply answers does. */
    onMessageReveal?: (messageId: HappyMessagingMessageId) => void;
    /** Lets the reader pin a message for the channel, or unpin it. */
    onPinSet?: (messageId: HappyMessagingMessageId, pinned: boolean) => void;
    /** Something said over the composer besides the channel's own, such as a pin that failed. */
    notice?: ReactNode;
    onScrollPositionChange?: (position: MessageListScrollPosition) => void;
    /** Makes the draft an answer to a message; absent, no message offers it. */
    onMessageReplyStart?: (messageId: HappyMessagingMessageId) => void;
    onMessageReplyCancel?: () => void;
    /** Lets go of the message attached to the draft to be forwarded. */
    onMessageForwardCancel?: () => void;
    /** Reads another chat's files, for a message forwarded from there. */
    forwardedMediaSource?: (channelId: HappyMessagingChannelId) => HappyMessagingMediaSource;
    /** Asks where to forward a message; absent, no message offers it. */
    onMessageForward?: (messageId: HappyMessagingMessageId) => void;
    /** The names of the channels the reader knows, for where messages were forwarded from. */
    channelNames?: ReadonlyMap<HappyMessagingChannelId, string>;
    /** Opens where a forwarded message was written. */
    onForwardedFromOpen?: (
        channelId: HappyMessagingChannelId,
        messageId: HappyMessagingMessageId,
    ) => void;
    onMessageEditStart: (messageId: HappyMessagingMessageId) => void;
    onMessageEditTextChange: (text: string) => void;
    onMessageEditCommit: () => void;
    onMessageEditCancel: () => void;
    onMessageDelete: (messageId: HappyMessagingMessageId) => void;
    /** Marks this message and everything after it unread. */
    onMessageUnreadMark: (messageId: HappyMessagingMessageId) => void;
    /**
     * Opens someone's profile: from their name or face on a message, a
     * mention of them, or the line saying they joined or left.
     */
    onPersonOpen?: (userId: string) => void;
    onFailureDismiss: () => void;
    /** Sends a refused message again, or puts it away. */
    /** Joins a public channel the reader is looking at from outside. */
    onJoin: () => void;
    /**
     * Why nothing can be posted right now, such as the server being
     * unreachable. Writing stays open; sending waits.
     */
    unavailable?: string;
    /** Makes the composer the window's place to type. */
    focusOnType?: boolean;
    /** The channel's voice calls, among its messages; absent on a server without calls. */
    calls?: HappyMessagingChannelCalls;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyMessagingChannelPage — one channel or direct message among the people
 * on a server, with no agent in it.
 *
 * The page is only the conversation and its composer, as an agent's is: it
 * draws no header of its own. Its name is the tab's and the sidebar row's, and
 * its topic, members, and settings are reached from the strip above it
 * (`HappyMessagingChannelAbout`) and from those two menus.
 *
 * Messages read as a messenger's: the reader's own on the right, everyone
 * else's on the left, a run from one person opening on their name inside the
 * first bubble and closing beside their face. A direct message with one other
 * person shows neither. "New messages" stands where the unread ones began when
 * the reader came in. A short channel rests on the composer and grows upward,
 * and a message sent lands at the bottom: nobody replies in the room an
 * agent's answer would take, so none is held. Scrolling to the top reads the
 * history before it. Any message can be marked unread from; the reader's own
 * can be edited, in the composer, or deleted. One can be answered, which a bar
 * over the composer says until it is sent or put away, or forwarded: the chat
 * it goes to holds it in the same bar until it is sent. `@` in the composer names the
 * people in it. What the server posts itself, such as someone joining, is a
 * quiet centered line between the bubbles, which only the channel's admins
 * may remove.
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
    /* The picture open full size, by its attachment: one of every picture the
       transcript holds, which the viewer steps through as an agent's does. */
    const [opened, openPhoto] = useState<string>();
    /* A picture link opened full size from its card, on its own. */
    const [openedLink, openLink] = useState<LinkPreview>();
    const openedLinkUrl =
        openedLink?.image && props.linkPreviewImageSource
            ? props.linkPreviewImageSource(openedLink.image.digest)
            : undefined;
    const viewerId = snapshot.viewerId;
    const { channelId, messages, sending, people, unreadFromSeq, membership, reactions } = snapshot;
    const { referenced } = snapshot;
    const { channelNames } = props;
    const replyOffered = props.onMessageReplyStart !== undefined && membership !== null;
    const forwardOffered = props.onMessageForward !== undefined;
    const mediaSource = props.attachmentMediaSource;
    const sourceOf = props.forwardedMediaSource;
    const callsHeld = props.calls?.calls;
    const recordings = props.calls?.recordings;
    const callsAll = props.calls?.all ?? false;
    const references = useMemo(
        () =>
            messagingConversationReferences(people, viewerId, props.references, props.onPersonOpen),
        [people, viewerId, props.references, props.onPersonOpen],
    );
    const callEntries = useMemo(
        () =>
            callsHeld && recordings
                ? messagingCallEntries(callsHeld, recordings, people)
                : undefined,
        [callsHeld, recordings, people],
    );
    // Keep the virtualizer's semantic row inputs while a keystroke or upload only changes the dock.
    const history = useMemo(
        () =>
            messagingConversationEntries(
                {
                    channelId,
                    messages,
                    sending: [],
                    people,
                    viewerId,
                    unreadFromSeq,
                    membership,
                    reactions,
                    references,
                    replyOffered,
                    forwardOffered,
                    ...(referenced ? { referenced } : {}),
                    ...(channelNames ? { channelNames } : {}),
                    ...(callEntries
                        ? { calls: callEntries, callsAll: callsAll && snapshot.older === "none" }
                        : {}),
                },
                mediaSource,
            ),
        [
            channelId,
            messages,
            people,
            viewerId,
            unreadFromSeq,
            membership,
            reactions,
            references,
            replyOffered,
            forwardOffered,
            referenced,
            channelNames,
            mediaSource,
            callEntries,
            callsAll,
            snapshot.older,
        ],
    );
    const entries = useMemo(
        () =>
            sending.length === 0
                ? history
                : [
                      ...history,
                      ...messagingConversationEntries(
                          {
                              channelId,
                              messages: [],
                              held: messages,
                              sending,
                              people,
                              viewerId,
                              references,
                              ...(referenced ? { referenced } : {}),
                              ...(channelNames ? { channelNames } : {}),
                              ...(sourceOf ? { sourceOf } : {}),
                          },
                          mediaSource,
                          undefined,
                          messages.at(-1)?.createdAt,
                      ),
                  ],
        [
            history,
            channelId,
            messages,
            sending,
            people,
            viewerId,
            mediaSource,
            references,
            referenced,
            channelNames,
            sourceOf,
        ],
    );
    const photoIdOf = (messageId: string, attachmentId: string) => `${messageId}:${attachmentId}`;
    const photos = [...messages, ...sending].flatMap((message) =>
        message.attachments.flatMap((file, index) => {
            const url = file.kind === "photo" ? mediaSource?.(file.digest) : undefined;
            // A sticker is not a picture to open.
            if (file.kind !== "photo" || url === undefined || file.sticker) return [];
            const preview = file.photo.preview ? mediaSource?.(file.digest, "preview") : undefined;
            const thumbhash = file.photo.preview?.thumbhash ?? file.photo.thumbhash;
            return [
                {
                    // Named by its message too: one picture sent twice is two photos.
                    id: photoIdOf(message.id, `${file.digest}:${String(index)}`),
                    messageId: message.id,
                    file,
                    url,
                    thumbnail: {
                        ...(preview ? { url: preview } : {}),
                        ...(thumbhash ? { thumbhash } : {}),
                        width: file.photo.width,
                        height: file.photo.height,
                    },
                },
            ];
        }),
    );
    const openIndex = opened === undefined ? -1 : photos.findIndex((photo) => photo.id === opened);
    const openFile = photos[openIndex]?.file;
    /* The message the open photo is in, once it is posted. */
    const openPosted = messages.find((message) => message.id === photos[openIndex]?.messageId);
    const openMedia: ConversationMediaLightboxItem | undefined =
        openIndex < 0
            ? undefined
            : {
                  kind: "image",
                  alt: photos[openIndex]!.file.name,
                  name: photos[openIndex]!.file.name,
                  url: photos[openIndex]!.url,
                  thumbnail: photos[openIndex]!.thumbnail,
                  previousUrl: photos[openIndex - 1]?.url,
                  nextUrl: photos[openIndex + 1]?.url,
                  index: openIndex,
                  total: photos.length,
              };
    const dm = channel?.kind === "dm";
    /* With one other person there is nobody to tell apart: no names, no faces. */
    const direct = dm && (channel.dmUserIds?.filter((id) => id !== viewerId).length ?? 0) <= 1;
    const title =
        channel === undefined ? "" : happyMessagingChannelTitle(channel, snapshot.people, viewerId);
    const words = t().surfaces.messaging.channel;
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
    // Who is typing, then which members' agents are thinking, in one line over the composer.
    const thinking = agentsThinkingSentence(channel?.agentsWorking ?? [], people);
    const typing =
        props.typing === undefined
            ? thinking
            : thinking === undefined
              ? props.typing
              : `${props.typing} ${thinking}`;
    const pendingAttachments = draftAttachments.some((attachment) => attachment.status !== "ready");
    const callBanner = props.calls?.banner;
    const { replyingToId } = snapshot;
    // An edit takes the composer over; the answer waits under it with its draft.
    const replyingTo =
        replyingToId === undefined || editing !== undefined
            ? undefined
            : (messages.find((message) => message.id === replyingToId) ??
              referenced?.get(replyingToId));
    const forwarding = editing === undefined ? snapshot.forwarding : undefined;
    const barWords = t().surfaces.channelReplies;
    /** The one message the draft carries: what it answers, or what is forwarded after it. */
    const carried: ComposerMessageBarProps | undefined = replyingTo
        ? {
              kind: "reply",
              label: barWords.replyingTo({
                  name: messagingNameMarked(
                      happyMessagingAuthorName(replyingTo, people),
                      replyingTo,
                  ),
              }),
              message: replyingTo,
              closeLabel: barWords.cancelReply,
              onClose: props.onMessageReplyCancel,
              references,
              source: mediaSource,
          }
        : forwarding
          ? {
                kind: "forward",
                label: barWords.forwardingFrom({
                    name: messagingNameMarked(
                        messagingForwardedName(forwarding.from, people),
                        forwarding.from,
                    ),
                }),
                message: forwarding.message,
                closeLabel: barWords.cancelForward,
                onClose: props.onMessageForwardCancel,
                references,
                source: messageForwardingFiles(forwarding.source, sourceOf),
            }
          : undefined;
    const aboveComposer =
        snapshot.failure === undefined &&
        snapshot.refused === undefined &&
        editing === undefined &&
        carried === undefined &&
        callBanner === undefined &&
        props.notice === undefined &&
        props.unavailable === undefined ? undefined : (
            <div className="happy-messaging-channel__above-composer">
                {callBanner ?? null}
                {props.notice ?? null}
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
                {carried === undefined ? null : <ComposerMessageBar {...carried} />}
                {editing === undefined ? null : (
                    <div
                        className="happy-messaging-channel__editing"
                        data-happy-desktop-ui="messaging-channel-editing"
                        data-testid="happy-messaging-editing"
                    >
                        <span className="happy-messaging-channel__editing-label">
                            {words.editing}
                        </span>
                        <Button onClick={props.onMessageEditCancel} size="small" variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                    </div>
                )}
            </div>
        );
    const joinable =
        snapshot.status === "ready" && snapshot.membership === null && channel !== undefined;
    const unavailableChannel = snapshot.status === "missing";
    // Who made it and when, after the line saying this is its start.
    const created =
        channel === undefined || channel.createdAt === 0
            ? undefined
            : channel.createdBy === viewerId
              ? words.createdByYou({ date: createdDate(channel.createdAt) })
              : words.created({
                    name:
                        snapshot.people.get(channel.createdBy)?.name ??
                        t().surfaces.messaging.someone,
                    date: createdDate(channel.createdAt),
                });
    const start = dm
        ? words.startDm({ title })
        : words.startChannel({ channel: channel?.name ?? "" });
    const emptyContent = unavailableChannel ? (
        <EmptyState
            description={words.missingDescription}
            icon="hash"
            size="panel"
            title={words.missingTitle}
        />
    ) : (
        <EmptyState
            description={created === undefined ? start : `${start} ${created}`}
            icon={dm ? "users" : "hash"}
            size="panel"
            title={words.emptyTitle}
        />
    );
    // A file in the channel is saved the way its card saves it; a picture is
    // copied from the address the transcript reads it at.
    const fileOf = (attachment: { readonly source: string; readonly name: string }) =>
        [...messages, ...sending]
            .flatMap((entry) => entry.attachments)
            .find((entry) => entry.digest === attachment.source && entry.name === attachment.name);
    const imageCopy = props.onImageCopy;
    const fileActions: ConversationFileActions | undefined =
        imageCopy === undefined
            ? undefined
            : {
                  imageCopy,
                  mediaSave: () => Promise.reject(new Error("A channel presents no tool media.")),
                  attachmentSave: (attachment) => {
                      const file = fileOf(attachment);
                      return file
                          ? props.onAttachmentDownload(file)
                          : Promise.reject(new Error(words.fileGone));
                  },
              };
    return (
        <div
            className={["happy-messaging-channel happy-chat-wallpaper", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="messaging-channel"
            data-testid={props["data-testid"]}
            onKeyDown={(event) => {
                if (event.key !== "Escape" || event.defaultPrevented) return;
                if (editing === undefined && carried === undefined) return;
                event.preventDefault();
                if (editing === undefined) carried?.onClose?.();
                else props.onMessageEditCancel();
            }}
            style={props.style}
        >
            <HappyCallRowActionsContext value={props.calls?.actions}>
                <ConversationFileActionsContext value={fileActions}>
                    <ConversationView
                        conversationId={`messaging:${channelId}`}
                        entries={entries}
                        messageArrivals={snapshot.arrivals}
                        emptyContent={emptyContent}
                        loading={snapshot.status === "loading" && entries.length === 0}
                        people={direct ? "direct" : "group"}
                        // Members' @happy agents answer in bubbles, as a person does.
                        agentMessages="bubbles"
                        {...(props.inlinePages ? { inlinePages: props.inlinePages } : {})}
                        {...(props.onMessageReveal
                            ? {
                                  onReplyToOpen: (messageId: string) => {
                                      const message = messages.find(
                                          (held) => held.id === messageId,
                                      );
                                      props.onMessageReveal?.(
                                          message?.id ?? (messageId as HappyMessagingMessageId),
                                      );
                                  },
                              }
                            : {})}
                        {...(props.onForwardedFromOpen
                            ? {
                                  onForwardedFromOpen: (origin: {
                                      channelId: string;
                                      messageId: string;
                                  }) =>
                                      props.onForwardedFromOpen?.(
                                          origin.channelId as HappyMessagingChannelId,
                                          origin.messageId as HappyMessagingMessageId,
                                      ),
                              }
                            : {})}
                        viewerId={viewerId}
                        references={references}
                        scrollPosition={props.initialScrollPosition}
                        {...(snapshot.reveal === undefined
                            ? {}
                            : {
                                  revealKey: snapshot.reveal.key,
                                  ...(snapshot.reveal.marked
                                      ? { revealEntryKey: snapshot.reveal.messageId }
                                      : {}),
                              })}
                        {...(props.onMessageShare
                            ? {
                                  onMessageShare: (entry: ConversationMessageEntry) =>
                                      props.onMessageShare?.(entry.message.id, entry.message.text),
                              }
                            : {})}
                        {...(props.onMessageLinkCopy
                            ? {
                                  onMessageLinkCopy: (entry: ConversationMessageEntry) =>
                                      props.onMessageLinkCopy?.(entry.message.id),
                              }
                            : {})}
                        {...(props.receipts ? { receipts: props.receipts } : {})}
                        {...(props.pinnedMessageIds
                            ? { pinnedMessageIds: props.pinnedMessageIds }
                            : {})}
                        {...(props.onStickerPackOpen
                            ? { onStickerPackOpen: props.onStickerPackOpen }
                            : {})}
                        {...(props.onPinSet
                            ? {
                                  onPinSet: (entry: ConversationMessageEntry, pinned: boolean) => {
                                      const message = messages.find(
                                          (held) => held.id === entry.message.id,
                                      );
                                      if (message) props.onPinSet?.(message.id, pinned);
                                  },
                              }
                            : {})}
                        {...(props.onReactionSet
                            ? {
                                  onReactionSet: (
                                      entry: ConversationMessageEntry,
                                      emoji: string,
                                      on: boolean,
                                  ) => {
                                      const message = messages.find(
                                          (held) => held.id === entry.message.id,
                                      );
                                      if (message) props.onReactionSet?.(message.id, emoji, on);
                                  },
                              }
                            : {})}
                        onScrollPositionChange={props.onScrollPositionChange}
                        onStartReached={snapshot.older === "more" ? props.onOlderLoad : undefined}
                        onBottomVisibleChange={props.onBottomVisibleChange}
                        {...(props.onPersonOpen ? { onPersonOpen: props.onPersonOpen } : {})}
                        onMessageAction={(id, action) => {
                            const message = messages.find((entry) => entry.id === id);
                            if (!message) return;
                            if (action === "reply") props.onMessageReplyStart?.(message.id);
                            else if (action === "forward") props.onMessageForward?.(message.id);
                            else if (action === "markUnread") props.onMessageUnreadMark(message.id);
                            else if (action === "agentOpen") {
                                if (message.agent) props.onAgentOpen?.(message.agent.agentId);
                            } else if (action === "edit") props.onMessageEditStart(message.id);
                            else setDeleting(message.id);
                        }}
                        onImageOpen={(messageId, attachmentId) => {
                            const id = photoIdOf(messageId, attachmentId);
                            if (photos.some((photo) => photo.id === id)) openPhoto(id);
                        }}
                        {...(props.linkPreviews ? { linkPreviews: props.linkPreviews } : {})}
                        {...(props.linkPreviewImageSource
                            ? {
                                  linkPreviewImageSource: props.linkPreviewImageSource,
                                  onLinkPreviewImageOpen: openLink,
                              }
                            : {})}
                        {...(props.onLinkPreviewRequest
                            ? { onLinkPreviewRequest: props.onLinkPreviewRequest }
                            : {})}
                        {...(props.onLinkOpen ? { onLinkOpen: props.onLinkOpen } : {})}
                        {...(props.linkOpenDefault
                            ? { linkOpenDefault: props.linkOpenDefault }
                            : {})}
                        overlay={
                            openedLink?.image && openedLinkUrl ? (
                                <ConversationMediaLightbox
                                    media={{
                                        kind: "image",
                                        alt: openedLink.title ?? "",
                                        name: linkPreviewImageName(openedLink),
                                        url: openedLinkUrl,
                                        thumbnail: {
                                            thumbhash: openedLink.image.thumbhash,
                                            width: openedLink.image.width,
                                            height: openedLink.image.height,
                                        },
                                        index: 0,
                                        total: 1,
                                    }}
                                    onClose={() => openLink(undefined)}
                                    onCopy={props.onImageCopy}
                                    onDownload={() =>
                                        linkPreviewImageDownload(
                                            openedLinkUrl,
                                            linkPreviewImageName(openedLink),
                                        )
                                    }
                                    onNext={() => undefined}
                                    onPrevious={() => undefined}
                                />
                            ) : openMedia && openFile ? (
                                <ConversationMediaLightbox
                                    media={openMedia}
                                    onClose={() => openPhoto(undefined)}
                                    onCopy={props.onImageCopy}
                                    onDownload={() => props.onAttachmentDownload(openFile)}
                                    onForward={
                                        forwardOffered && openPosted
                                            ? () => props.onMessageForward?.(openPosted.id)
                                            : undefined
                                    }
                                    onNext={() => openPhoto(photos[openIndex + 1]?.id ?? opened)}
                                    onPrevious={() =>
                                        openPhoto(photos[openIndex - 1]?.id ?? opened)
                                    }
                                />
                            ) : undefined
                        }
                        onAttachmentOpen={(attachment) => {
                            const file = fileOf(attachment);
                            if (file) void props.onAttachmentDownload(file).catch(() => undefined);
                        }}
                        dock={
                            joinable ? (
                                <div
                                    className="happy-messaging-channel__join"
                                    data-happy-desktop-ui="messaging-channel-join"
                                >
                                    <span className="happy-messaging-channel__join-text">
                                        {words.reading({ channel: channel.name ?? "" })}
                                    </span>
                                    <Button onClick={props.onJoin}>{words.join}</Button>
                                </div>
                            ) : (
                                <ConversationDock
                                    composer={composer}
                                    composerAboveControl={aboveComposer}
                                    composerFocusKey={
                                        editing !== undefined
                                            ? `edit:${editing.messageId}`
                                            : replyingTo !== undefined
                                              ? `reply:${replyingTo.id}`
                                              : forwarding !== undefined
                                                ? `forward:${forwarding.source.messageId}`
                                                : snapshot.channelId
                                    }
                                    composerFocusOnType={props.focusOnType}
                                    composerPlaceholder={
                                        channel === undefined
                                            ? words.placeholder
                                            : dm
                                              ? words.placeholderDm({ title })
                                              : words.placeholderChannel({
                                                    channel: channel.name ?? "",
                                                })
                                    }
                                    data-testid="happy-messaging-dock"
                                    {...(typing === undefined ? {} : { typing })}
                                    {...(props.stickers
                                        ? {
                                              composerStickers:
                                                  editing === undefined && forwarding === undefined
                                                      ? props.stickers
                                                      : // An edited message keeps its kind, and a
                                                        // sticker goes with no forward: emoji only.
                                                        { ...props.stickers, onSend: undefined },
                                          }
                                        : {})}
                                    // A message to forward is sendable with nothing typed.
                                    composerHasAttachments={
                                        draftAttachments.length > 0 || forwarding !== undefined
                                    }
                                    composerAttachmentPreviews={happyMessagingDraftPreviews(
                                        draftAttachments,
                                        mediaSource,
                                    )}
                                    onComposerAttachmentRemove={props.onAttachmentRemove}
                                    onComposerAttachmentRetry={props.onAttachmentRetry}
                                    {...(editing === undefined
                                        ? { onComposerAttachmentsSelect: props.onAttachmentsAdd }
                                        : {})}
                                    onComposerMentionSelect={(mention) => {
                                        // Happy is summoned by its words, and names nobody.
                                        if (mention.id === HAPPY_MESSAGING_AGENT_CANDIDATE.id)
                                            return;
                                        if (mention.id === HAPPY_MESSAGING_CHANNEL_CANDIDATE.id)
                                            props.onChannelMentionSelect();
                                        else {
                                            // Only people are mentioned; anything
                                            // else is a plain link.
                                            const subject = snapshot.mentionCandidates.find(
                                                (candidate) => candidate.id === mention.id,
                                            )?.subject;
                                            if (subject?.kind === "person")
                                                props.onMentionSelect(subject.userId);
                                        }
                                    }}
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
                                    submitDisabled={
                                        props.unavailable !== undefined || pendingAttachments
                                    }
                                />
                            )
                        }
                    />
                </ConversationFileActionsContext>
            </HappyCallRowActionsContext>
            {deleting === undefined ? null : (
                <ModalOverlay onDismiss={() => setDeleting(undefined)}>
                    <Modal
                        footer={
                            <>
                                <Button onClick={() => setDeleting(undefined)} variant="ghost">
                                    {t().common.action.cancel}
                                </Button>
                                <Button
                                    data-testid="happy-messaging-delete-confirm"
                                    onClick={() => {
                                        props.onMessageDelete(deleting);
                                        setDeleting(undefined);
                                    }}
                                    variant="danger"
                                >
                                    {t().common.action.delete}
                                </Button>
                            </>
                        }
                        icon="trash"
                        onClose={() => setDeleting(undefined)}
                        size="small"
                        title={words.deleteTitle}
                    >
                        <p className="happy-messaging-channel__confirm">
                            {messages.find((entry) => entry.id === deleting)?.service
                                ? dm
                                    ? words.deleteServiceDm
                                    : words.deleteService({ channel: channel?.name ?? "" })
                                : dm
                                  ? words.deleteDm
                                  : words.deleteChannel({ channel: channel?.name ?? "" })}
                        </p>
                    </Modal>
                </ModalOverlay>
            )}
        </div>
    );
}

/** "Ada", "Ada and Remy", "Ada, Remy and 2 others". */
function namesOf(names: readonly string[]): string {
    if (names.length <= 1) return names[0] ?? "";
    if (names.length === 2) return `${names[0]!} and ${names[1]!}`;
    if (names.length === 3) return `${names[0]!}, ${names[1]!} and ${names[2]!}`;
    return `${names[0]!}, ${names[1]!} and ${String(names.length - 2)} others`;
}

/**
 * "Happy (for Ada) is thinking…": the members whose @happy agents are at work
 * here, each once, in the order they started; `undefined` when none is.
 */
function agentsThinkingSentence(
    working: readonly HappyMessagingAgentWorking[],
    people: HappyMessagingChannelSnapshot["people"],
): string | undefined {
    const owners = [
        ...new Set(
            [...working].sort((a, b) => a.since - b.since).map((agent) => agent.ownerUserId),
        ),
    ];
    if (owners.length === 0) return undefined;
    const names = owners.map((userId) => people.get(userId)?.name ?? "someone");
    return `${HAPPY_MESSAGING_AGENT_NAME} (for ${namesOf(names)}) is thinking…`;
}

/** What a picture link's picture is saved as: the last part of its address. */
function linkPreviewImageName(preview: LinkPreview): string {
    try {
        const name = new URL(preview.url).pathname.split("/").filter(Boolean).at(-1);
        return name ? decodeURIComponent(name) : "image";
    } catch {
        return "image";
    }
}

/** Saves a picture link's picture, fetched from where its card shows it. */
async function linkPreviewImageDownload(url: string, name: string): Promise<void> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(t().surfaces.messaging.channel.pictureDownloadFailed);
    const objectUrl = URL.createObjectURL(await response.blob());
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}
