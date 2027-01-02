import { useContext, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
    COMPOSER_QUOTE_MAX_LENGTH,
    composerCarriedMessageIs,
    composerHasContent,
    composerQuoteOf,
    messageReplyingQuoted,
    composerQuoteRefusal,
    type ComposerMentionSubject,
    type HappyAgentArtifactType,
    type ComposerMessageQuote,
    type ComposerSnapshot,
    type HappyAgentAttachmentCompression,
} from "happy-desktop-state";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { commandPickerItems } from "./CommandPicker";
import { ComposerMessageBar } from "./ComposerMessageBar";
import {
    MessageForwardingContext,
    messageQuotedLine,
    type MessageForwarding,
} from "./MessageForwarding";
import {
    messagingConversationReferences,
    messageForwardingFiles,
    messagingForwardedName,
    messagingNameMarked,
} from "./pages/messaging/messagingConversation";
import {
    Composer,
    type ComposerAttachmentsOrigin,
    type ComposerDensity,
    type Mentionable,
} from "./Composer";
import type { ComposerStickers } from "./StickerPicker";
import type { IconName } from "./Icon";
import type { ComposerAttachmentPreview } from "./ComposerAttachmentPreviews";
import { Lightbox } from "./Lightbox";
import type { ImageViewerLoadedImage } from "./ImageViewer";
import { ModalOverlay } from "./ModalOverlay";
import { surfaceTypeIcon, surfaceTypeLabel } from "./pages/surfaces/surfacePresentation";
import { reviewCommentPlace } from "./ReviewComment";
import { QuoteReplyPopover } from "./QuoteReplyPopover";
import {
    QUOTE_SELECTION_HIGHLIGHT,
    quoteAnchorOf,
    quoteHighlightLayer,
    QuoteSourcesContext,
    type QuoteEditorRequest,
} from "./quoteSources";
import { WindowOverlay } from "./WindowOverlay";
import { formatBytes, formatPercent, t } from "happy-desktop-i18n";

export type ConversationDockProps = {
    className?: string;
    /** The composer surface snapshot; the draft never lives in this component. */
    composer: ComposerSnapshot;
    /** How far each large draft video has got with being made smaller, by attachment ID. */
    attachmentCompressions?: ReadonlyMap<string, HappyAgentAttachmentCompression>;
    /** Keeps the session configuration visible while making its write end inert. */
    disabled?: boolean;
    /**
     * Why a disabled composer takes nothing, said in a small popover above it
     * when the reader clicks it. The placeholder keeps saying who the message
     * is for; this says what to do first.
     */
    disabledNote?: string;
    /** Keeps the draft editable but disables submission to an unavailable Happy Agent. */
    submitDisabled?: boolean;
    /** Controls rendered inside the composer toolbar, beside the send control. */
    composerControls?: ReactNode;
    /** How much room the composer takes; see `ComposerDensity`. */
    composerDensity?: ComposerDensity;
    /** Agent-authored contribution bar immediately above the composer card. */
    composerAboveControl?: ReactNode;
    /**
     * Lines said directly above the input, one per line, in the transcript's
     * muted service-line voice: workspace errors or why sending is held. These
     * remain visible even when the input is disabled. The input, its placeholder,
     * and its draft are left as they are.
     */
    notice?: readonly string[];
    /** Accessory rendered below the composer card. */
    composerFooterControl?: ReactNode;
    /**
     * Who else is writing here, as one short sentence ("Mia is typing…"),
     * said just above the dock and out of its flow, so it moves nothing.
     */
    typing?: string;
    composerPlaceholder?: string;
    /** Makes this composer the last resort for typing; see `Composer.focusOnType`. */
    composerFocusOnType?: boolean;
    /** What this composer writes into; a change takes the caret. See `Composer.focusKey`. */
    composerFocusKey?: string;
    "data-testid"?: string;
    /**
     * Stops the current run; the send control becomes this while running.
     *
     * Deliberately not folded into `disabled`: a closed composer is not the
     * same claim as a run that cannot be stopped, and a caller that closes
     * typing may still want the reader able to end what is going. Whether
     * stopping is offered is said by giving this or withholding it.
     */
    onAbort?: () => void;
    /**
     * Stops the agents this conversation delegated to, after the reader
     * confirms. Offered by the stop control while `subagentsRunning` and not
     * `running`; withhold it, like `onAbort`, where stopping is not allowed.
     */
    onSubagentsAbort?: () => void;
    onCommandInvoke?: (commandId: string) => void;
    onComposerAttachmentRemove?: (attachmentId: string) => void;
    /**
     * Quotes a passage of the transcript above, with the reader's reply to it,
     * into the draft; without it nothing there can be quoted.
     */
    onComposerQuoteAdd?: (quote: ComposerMessageQuote) => void;
    /** Rewrites the reply to one of the draft's quotes; without it quotes cannot be edited. */
    onComposerQuoteCommentUpdate?: (quoteId: string, comment: string) => void;
    onComposerAttachmentsSelect?: (files: File[], origin: ComposerAttachmentsOrigin) => void;
    onComposerFocusChange?: (focused: boolean) => void;
    onComposerMentionSelect?: (mention: Mentionable) => void;
    /** The caller holds the draft's attachments and send readiness itself. */
    composerHasAttachments?: boolean;
    /**
     * The draft's attachments, from a caller that holds them outside the
     * composer snapshot; drawn inside the input as the snapshot's would be.
     */
    composerAttachmentPreviews?: readonly ComposerAttachmentPreview[];
    /** Tries a failed draft attachment again. */
    onComposerAttachmentRetry?: (attachmentId: string) => void;
    /** The stickers the composer offers; see `Composer.stickers`. */
    composerStickers?: ComposerStickers;
    onComposerSend: () => void;
    onComposerValueChange: (value: string) => void;
    running?: boolean;
    /** Agents this conversation delegated to are still working. */
    subagentsRunning?: boolean;
    style?: CSSProperties;
};

const PEOPLE_NONE: MessageForwarding["people"] = new Map();

/** Projects draft payloads into presentation-only square previews. */
function attachmentPreviewsOf(
    composer: ComposerSnapshot,
    compressions: ReadonlyMap<string, HappyAgentAttachmentCompression> | undefined,
): ComposerAttachmentPreview[] {
    // Quotes are not previewed: they are drawn as rows of their own, and a
    // message being forwarded in a bar over the input.
    return composer.attachments.flatMap((attachment) => {
        if (attachment.kind === "messageQuote" || composerCarriedMessageIs(attachment)) return [];
        // Notes have no bytes and nothing to look at: what the reader needs to
        // see is that they are still going with this message, and how many.
        if (attachment.kind === "reviewComments")
            return {
                id: attachment.id,
                kind: "comments" as const,
                name: t().conversation.dock.comments({ count: attachment.comments.length }),
                notes: attachment.comments.map((comment, index) => ({
                    id: `${comment.path}:${String(comment.lineNumber)}:${String(index)}`,
                    path: comment.path,
                    place: reviewCommentPlace(comment.lineNumber, comment.side),
                    text: comment.text,
                    ...(comment.stale ? { stale: true } : {}),
                })),
            };
        const mediaType = attachment.mediaType;
        const kind = mediaType.startsWith("image/")
            ? "image"
            : mediaType.startsWith("video/")
              ? "video"
              : "file";
        // A large video shows how far it has got with being made smaller,
        // then the size it will be sent at.
        const compression = compressions?.get(attachment.id);
        return {
            id: attachment.id,
            kind,
            name: attachment.name,
            ...(compression?.status === "running"
                ? {
                      detail: t().conversation.dock.compressing({
                          percent: formatPercent(compression.progress),
                      }),
                      progress: compression.progress,
                  }
                : compression?.status === "failed"
                  ? { detail: compression.message, failed: true }
                  : {
                        detail: attachmentSizeFormat(
                            compression?.status === "ready" ? compression.size : attachment.size,
                        ),
                    }),
            ...(attachment.previewUrl ? { url: attachment.previewUrl } : {}),
        };
    });
}

function attachmentSizeFormat(bytes: number): string {
    return formatBytes(bytes, {
        base: 1024,
        maximumFractionDigits: bytes < 1024 * 1024 ? 0 : 1,
    });
}

/** The house glyph nearest an artifact's type, as its own glyph in the catalog reads. */
function artifactTypeIcon(type: HappyAgentArtifactType): IconName {
    switch (type) {
        case "html":
            return "globe";
        case "image":
        case "image_series":
        case "video":
            return "image";
        case "model":
            return "model";
        case "todo":
            return "tasks";
        case "calendar":
            return "calendar";
        case "unknown":
            return "package";
        default:
            return "doc";
    }
}

/** The glyph and the words beside a candidate's name, for what it names. */
function mentionSubjectOf(subject: ComposerMentionSubject): {
    icon?: IconName;
    description?: string;
    brand?: true;
} {
    switch (subject.kind) {
        case "file":
            return { icon: "files" };
        case "surface":
            return {
                icon: surfaceTypeIcon(subject.type),
                description: surfaceTypeLabel(subject.type),
            };
        case "vault":
            return {
                icon: surfaceTypeIcon({ kind: "vault" }),
                description: surfaceTypeLabel({ kind: "vault" }),
            };
        case "everyone":
            return { icon: "users" };
        case "channel":
            return { icon: "hash" };
        case "artifact":
            return {
                icon: artifactTypeIcon(subject.type),
                description: t().conversation.dock.artifact,
            };
        case "space":
            return { icon: "space", description: t().conversation.dock.space };
        case "computer":
            return { icon: "computer", description: t().conversation.dock.computer };
        case "repository":
            return { icon: "repository", description: t().conversation.dock.repository };
        case "project":
            // Its own picture, or the mark its row wears without one.
            return { description: t().shell.teamProject.label };
        case "person":
            // A person wears their photo, or their initials, as everywhere else.
            return { description: t().conversation.dock.teammate };
        case "agent":
            switch (subject.owner) {
                case "bot":
                    return { icon: "agents", description: t().conversation.dock.bot };
                case "task":
                    return { icon: "tasks", description: t().conversation.dock.task };
                case "conversation":
                    return { icon: "chat" };
                case "channel":
                    // The reader's own Happy wears the Happy mark, as its messages do.
                    return { brand: true };
            }
    }
}

function mentionsOf(composer: ComposerSnapshot): Mentionable[] {
    return composer.mentionCandidates.map((candidate) => {
        const subject = mentionSubjectOf(candidate.subject);
        const description = candidate.detail ?? subject.description;
        return {
            id: candidate.id,
            name: candidate.label,
            initials: candidate.label.slice(0, 1).toUpperCase(),
            ...(subject.icon ? { icon: subject.icon } : {}),
            ...(subject.brand ? { brand: true } : {}),
            ...(candidate.subject.kind === "person"
                ? {
                      person: true,
                      ...(candidate.subject.imageUrl === undefined
                          ? {}
                          : { imageUrl: candidate.subject.imageUrl }),
                  }
                : {}),
            ...(candidate.subject.kind === "project"
                ? {
                      project: {
                          ...(candidate.subject.imageUrl === undefined
                              ? {}
                              : { imageUrl: candidate.subject.imageUrl }),
                          ...(candidate.subject.imageTile === undefined
                              ? {}
                              : { imageTile: candidate.subject.imageTile }),
                      },
                  }
                : {}),
            insertion: candidate.insertion,
            ...(description ? { description } : {}),
        };
    });
}

/**
 * The write end of a conversation: the failed-submission banner and the
 * `Composer` itself, stacked in one measure-width column.
 *
 * It is its own component because a conversation is not the only place one is
 * written from. The expanded workspace panel floats the same dock over whatever
 * it is showing, and it must be the identical control — same draft bindings, same
 * command picker, same attachment chips — rather than a second composer that
 * drifts.
 */
export function ConversationDock(props: ConversationDockProps) {
    const composer = props.composer;
    const [preview, setPreview] = useState<{
        readonly id: string;
        readonly loadedImage?: ImageViewerLoadedImage;
    } | null>(null);
    const previewAttachmentId = preview?.id;
    const quoteSources = useContext(QuoteSourcesContext);
    // The one reply editor of this conversation, for a passage being quoted or
    // a quote waiting in the draft, and where its passage was when it opened
    // if out of view. A reply typed into it holds it open.
    const [quoteEditor, setQuoteEditor] = useState<
        (QuoteEditorRequest & { readonly away?: "above" | "below" }) | null
    >(null);
    const quoteEditorDirty = useRef(false);
    const quoteField = useRef<HTMLTextAreaElement | null>(null);
    // The quote row the keyboard opened the editor from, given focus back when it closes.
    const quoteOpener = useRef<HTMLElement | null>(null);
    // The quote whose editor the press now under way closed, until the next press or key.
    const quotePressClosed = useRef<string | undefined>(undefined);
    const dockRoot = useRef<HTMLDivElement | null>(null);
    // Open from a click on the disabled composer until the pointer leaves the dock.
    const [noteOpen, setNoteOpen] = useState(false);
    const disabledNote = props.disabled ? props.disabledNote : undefined;
    /*
     * The draft is the query: the store hands over a command query only while the
     * whole draft is one command word that something still matches, so the list
     * below is either the commands being chosen between or empty.
     */
    const commandItems =
        composer.commandQuery === undefined || props.onCommandInvoke === undefined
            ? []
            : commandPickerItems(composer.capabilities.commands).filter((item) =>
                  item.slash
                      .slice(1)
                      .toLowerCase()
                      .startsWith(composer.commandQuery!.toLowerCase()),
              );
    const sendEnabled = composerHasContent(composer) || props.composerHasAttachments === true;
    const attachmentPreviews =
        props.composerAttachmentPreviews ??
        attachmentPreviewsOf(composer, props.attachmentCompressions);
    const previewMedia = attachmentPreviews.filter(
        (
            item,
        ): item is ComposerAttachmentPreview & {
            kind: "image" | "video";
            url: string;
        } => (item.kind === "image" || item.kind === "video") && item.url !== undefined,
    );
    const previewIndex = previewMedia.findIndex((item) => item.id === previewAttachmentId);
    const previewAttachment = previewIndex >= 0 ? previewMedia[previewIndex] : undefined;
    const previousAttachment =
        previewMedia[(previewIndex - 1 + previewMedia.length) % previewMedia.length];
    const nextAttachment = previewMedia[(previewIndex + 1) % previewMedia.length];
    const previewStep = (direction: 1 | -1) => {
        if (previewIndex < 0 || previewMedia.length < 2) return;
        const index = (previewIndex + direction + previewMedia.length) % previewMedia.length;
        const next = previewMedia[index];
        setPreview(next ? { id: next.id } : null);
    };
    const attachmentRemove = (attachmentId: string) => {
        if (attachmentId === previewAttachmentId) {
            const remaining = previewMedia.filter((item) => item.id !== attachmentId);
            const next = remaining[previewIndex % remaining.length];
            setPreview(next ? { id: next.id } : null);
        }
        props.onComposerAttachmentRemove?.(attachmentId);
    };
    const composerSend = () => {
        // A reply being written to a quote is not left behind by a send.
        if (quoteEditorHeld()) return;
        setPreview(null);
        props.onComposerSend();
    };
    const commandSelect = (commandId: string) => {
        const command = composer.capabilities.commands.find(
            (candidate) => candidate.id === commandId,
        );
        if (command?.kind === "skill") {
            const slash = command.label.startsWith("/") ? command.label : `/${command.id}`;
            props.onComposerValueChange(`${slash} `);
            return;
        }
        props.onCommandInvoke?.(commandId);
    };
    const attachmentRemoveEnabled =
        !props.disabled && props.onComposerAttachmentRemove !== undefined;
    const quotes = composer.attachments.filter((attachment) => attachment.kind === "messageQuote");
    /** The one message the draft carries: what it forwards, or what it answers. */
    const carried = composer.attachments.find(composerCarriedMessageIs);
    const naming = useContext(MessageForwardingContext);
    const carriedClose =
        carried && attachmentRemoveEnabled && composer.submission.status !== "pending"
            ? () => attachmentRemove(carried.id)
            : undefined;
    const references = messagingConversationReferences(
        naming?.people ?? PEOPLE_NONE,
        naming?.viewerId,
    );
    const quoteRefusal = composerQuoteRefusal(composer);
    // A draft being sent is not edited under it, so its editor closes too, as
    // it does once its quote is removed or sent.
    const quoteEditEnabled =
        !props.disabled &&
        composer.submission.status !== "pending" &&
        props.onComposerQuoteCommentUpdate !== undefined;
    const editedQuote =
        quoteEditEnabled && quoteEditor?.kind === "edit"
            ? quotes.find((quote) => quote.id === quoteEditor.quoteId)
            : undefined;
    const quoteAdding =
        quoteEditor?.kind === "add" && !props.disabled && props.onComposerQuoteAdd !== undefined
            ? quoteEditor
            : undefined;
    /** Whether an unsaved reply holds the editor, which then takes the caret back. */
    const quoteEditorHeld = (): boolean => {
        if (!quoteEditorDirty.current || (!editedQuote && !quoteAdding)) return false;
        quoteField.current?.focus();
        return true;
    };
    const quoteEditorOpen = (asked: QuoteEditorRequest) => {
        if (quoteEditorHeld()) return;
        // The press of this very click closed this quote's editor: a second
        // click on a quote puts its editor away rather than opening it again.
        const pressClosed = quotePressClosed.current;
        quotePressClosed.current = undefined;
        if (asked.kind === "edit" && asked.quoteId === pressClosed) return;
        // A passage quoted already opens its waiting reply rather than a second one.
        const waiting =
            asked.kind === "add"
                ? composerQuoteOf(composer.attachments, asked.capture.source)
                : undefined;
        const request: QuoteEditorRequest = waiting
            ? { kind: "edit", quoteId: waiting.id, anchor: asked.anchor, side: "below" }
            : asked;
        // Only a quote row reached with the keyboard is given focus back. After
        // a passage or a click the draft takes it: selecting words focuses the
        // message they are in, and handing focus back there would ring it.
        const active = document.activeElement;
        quoteOpener.current =
            asked.kind === "edit" &&
            asked.side === "above" &&
            active instanceof HTMLElement &&
            active.matches(":focus-visible")
                ? active
                : null;
        quoteEditorDirty.current = false;
        const where = request.kind === "edit" ? quoteSources?.where(request.quoteId) : undefined;
        setQuoteEditor(
            where === "above" || where === "below" ? { ...request, away: where } : request,
        );
    };
    // A press elsewhere leaves the caret where it went; any other close hands
    // it to the quote row the keyboard came from, or to the draft.
    const quoteEditorClose = (refocus: boolean) => {
        quoteEditorDirty.current = false;
        setQuoteEditor(null);
        if (!refocus) return;
        const opener = quoteOpener.current?.isConnected ? quoteOpener.current : undefined;
        (
            opener ??
            dockRoot.current?.querySelector<HTMLElement>(
                '[data-happy-desktop-ui="composer-textarea"]',
            )
        )?.focus();
    };
    /** A press outside a waiting quote's editor closes it, and is remembered as having done so. */
    const quoteEditorPressClose = (quoteId: string) => {
        quoteEditorClose(false);
        quotePressClosed.current = quoteId;
        const listening = new AbortController();
        for (const type of ["pointerdown", "keydown"])
            document.addEventListener(
                type,
                () => {
                    listening.abort();
                    quotePressClosed.current = undefined;
                },
                { capture: true, signal: listening.signal },
            );
    };
    const quoteRemove = (quoteId: string) => {
        if (!quoteEditorHeld()) attachmentRemove(quoteId);
    };
    const mediaOverlay = previewAttachment ? (
        <ModalOverlay onDismiss={() => setPreview(null)} placement="fill">
            <Lightbox
                adjacentImages={{
                    previous:
                        previousAttachment?.kind === "image" ? previousAttachment.url : undefined,
                    next: nextAttachment?.kind === "image" ? nextAttachment.url : undefined,
                }}
                actions={
                    attachmentRemoveEnabled ? (
                        <Button
                            aria-label={t().conversation.dock.removeFromDraft({
                                name: previewAttachment.name,
                            })}
                            icon="trash"
                            iconOnly
                            onClick={() => attachmentRemove(previewAttachment.id)}
                            size="small"
                            variant="ghost"
                        />
                    ) : undefined
                }
                alt={previewAttachment.name}
                caption={previewAttachment.name}
                detail={previewAttachment.detail}
                loadedImage={preview?.loadedImage}
                navigationLabel={t().conversation.dock.attachment}
                imageThumbnail={
                    previewAttachment.kind === "image" ? { url: previewAttachment.url } : undefined
                }
                onClose={() => setPreview(null)}
                {...(previewMedia.length > 1
                    ? {
                          onNext: () => previewStep(1),
                          onPrevious: () => previewStep(-1),
                          position: {
                              index: previewIndex,
                              total: previewMedia.length,
                          },
                      }
                    : {})}
                {...(previewAttachment.kind === "video"
                    ? { videoUrl: previewAttachment.url }
                    : { imageUrl: previewAttachment.url })}
            />
        </ModalOverlay>
    ) : null;
    return (
        <div
            className={["happy-conversation__dock", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="conversation-dock"
            data-testid={props["data-testid"]}
            ref={dockRoot}
            // Ahead of the input, whose own Escape stops the run.
            onKeyDownCapture={(event) => {
                if (event.key !== "Escape" || carriedClose === undefined) return;
                if ((event.target as HTMLElement).closest("[data-escape-own]")) return;
                event.preventDefault();
                event.stopPropagation();
                carriedClose();
            }}
            style={props.style}
        >
            {composer.submission.status === "failed" ? (
                <Banner
                    action={
                        props.disabled || props.submitDisabled || !sendEnabled
                            ? undefined
                            : { label: t().conversation.dock.retry, onClick: composerSend }
                    }
                    data-testid="conversation-submission-error"
                    tone="danger"
                    title={t().conversation.dock.notSent}
                >
                    {composer.submission.error.message}
                </Banner>
            ) : null}
            <div
                className="happy-conversation__dock-inner"
                {...(disabledNote
                    ? {
                          "data-disabled-note": "",
                          onPointerDown: () => setNoteOpen(true),
                          onPointerLeave: () => setNoteOpen(false),
                      }
                    : {})}
            >
                {disabledNote && noteOpen ? (
                    <span
                        className="happy-conversation__disabled-note"
                        data-happy-desktop-ui="conversation-dock-disabled-note"
                        role="status"
                    >
                        {disabledNote}
                    </span>
                ) : null}
                {props.typing === undefined ? null : (
                    <div
                        aria-live="polite"
                        className="happy-conversation__typing"
                        data-happy-desktop-ui="conversation-dock-typing"
                        role="status"
                    >
                        <span className="happy-conversation__typing-text">{props.typing}</span>
                    </div>
                )}
                {props.composerAboveControl}
                {props.notice === undefined || props.notice.length === 0 ? null : (
                    <div
                        className="happy-conversation__dock-notice"
                        data-happy-desktop-ui="conversation-dock-notice"
                        role="status"
                    >
                        {props.notice.map((line) => (
                            <span className="happy-system-notice__text" key={line}>
                                {line}
                            </span>
                        ))}
                    </div>
                )}
                {carried?.kind === "messageForward" ? (
                    <ComposerMessageBar
                        closeLabel={t().surfaces.channelReplies.cancelForward}
                        kind="forward"
                        label={t().surfaces.channelReplies.forwardingFrom({
                            name: messagingNameMarked(
                                messagingForwardedName(
                                    carried.forwarding.from,
                                    naming?.people ?? PEOPLE_NONE,
                                ),
                                carried.forwarding.from,
                            ),
                        })}
                        message={carried.forwarding.message}
                        onClose={carriedClose}
                        references={references}
                        source={messageForwardingFiles(carried.forwarding.source, naming?.sourceOf)}
                    />
                ) : carried ? (
                    <ComposerMessageBar
                        closeLabel={t().surfaces.channelReplies.cancelReply}
                        kind="reply"
                        label={t().surfaces.channelReplies.replyingTo({
                            name: messageQuotedLine(messageReplyingQuoted(carried.replying), naming)
                                .author,
                        })}
                        message={messageReplyingQuoted(carried.replying).message}
                        onClose={carriedClose}
                        references={references}
                        source={(digest) => carried.replying.source.files.get(digest)}
                    />
                ) : null}
                <Composer
                    attachmentMultiple
                    attachmentPreviews={attachmentPreviews}
                    commands={commandItems}
                    disabled={props.disabled}
                    // One text control per draft, so the window's undo history
                    // never carries one conversation's typing into another's.
                    draftId={composer.scopeId}
                    focusOnType={props.composerFocusOnType}
                    {...(props.composerFocusKey === undefined
                        ? {}
                        : {
                              // A message brought here to be forwarded or answered takes
                              // the caret too, and so does putting it away.
                              focusKey: carried
                                  ? `${props.composerFocusKey}:${carried.id}`
                                  : props.composerFocusKey,
                          })}
                    hint={t().conversation.dock.hint}
                    {...(composer.capabilities.mentions
                        ? {
                              mentions: mentionsOf(composer),
                              ...(composer.mentionQuery === undefined
                                  ? {}
                                  : { mentionQuery: composer.mentionQuery }),
                          }
                        : {})}
                    {...(props.composerDensity === undefined
                        ? {}
                        : { density: props.composerDensity })}
                    footerControl={props.composerFooterControl}
                    modelControl={props.composerControls}
                    onAttachmentPreviewOpen={(id, loadedImage) => setPreview({ id, loadedImage })}
                    onAttachmentsSelect={props.onComposerAttachmentsSelect}
                    {...(props.onComposerAttachmentRetry
                        ? { onAttachmentRetry: props.onComposerAttachmentRetry }
                        : {})}
                    onCommandSelect={commandSelect}
                    onContextRemove={attachmentRemoveEnabled ? attachmentRemove : undefined}
                    onFocusChange={props.onComposerFocusChange}
                    onMentionSelect={props.onComposerMentionSelect}
                    onSend={composerSend}
                    onStop={props.onAbort}
                    onSubagentsStop={props.onSubagentsAbort}
                    onValueChange={props.onComposerValueChange}
                    quotes={quotes}
                    {...(quoteEditEnabled
                        ? {
                              onQuoteEdit: (quoteId: string, anchor: DOMRect) =>
                                  quoteEditorOpen({ kind: "edit", quoteId, anchor, side: "above" }),
                          }
                        : {})}
                    {...(attachmentRemoveEnabled ? { onQuoteRemove: quoteRemove } : {})}
                    pending={composer.submission.status === "pending"}
                    placeholder={props.composerPlaceholder ?? t().conversation.dock.placeholder}
                    running={props.running}
                    subagentsRunning={props.subagentsRunning}
                    {...(props.composerStickers
                        ? {
                              // A sticker goes with no forward: emoji only while one waits.
                              stickers:
                                  carried?.kind !== "messageForward"
                                      ? props.composerStickers
                                      : { ...props.composerStickers, onSend: undefined },
                          }
                        : {})}
                    sendEnabled={sendEnabled}
                    submitDisabled={props.submitDisabled === true}
                    value={composer.text}
                />
                {/* The passages of the quotes waiting here stay marked in the
                    transcript until they are sent or removed, and the
                    transcript opens this dock's one reply editor. */}
                <span
                    hidden
                    ref={() =>
                        quoteSources?.dockAttach({
                            quotes,
                            refusal: quoteRefusal,
                            editing: quoteEditor !== null,
                            // A dock that cannot take a quote, as a channel's,
                            // offers nothing to quote.
                            ...(props.disabled || props.onComposerQuoteAdd === undefined
                                ? {}
                                : { open: quoteEditorOpen }),
                            scrolled: (byReader) => {
                                if (quoteEditor?.kind !== "add" && quoteEditor?.side !== "below")
                                    return;
                                // The reader takes it away only while nothing is
                                // typed into it; otherwise it goes with its passage.
                                if (byReader) {
                                    if (!quoteEditorDirty.current) quoteEditorClose(false);
                                    return;
                                }
                                setQuoteEditor((open) => {
                                    const anchor =
                                        open?.kind === "add"
                                            ? quoteAnchorOf(open.range)
                                            : open && quoteSources?.anchorOf(open.quoteId);
                                    return open &&
                                        anchor &&
                                        (anchor.top !== open.anchor.top ||
                                            anchor.left !== open.anchor.left)
                                        ? { ...open, anchor }
                                        : open;
                                });
                            },
                        })
                    }
                />
                {/* Inside the column, so where there is no overlay lane to hang
                    it on its fixed box is not stretched as the column's rows are. */}
                {quoteAdding ? (
                    <>
                        <span
                            hidden
                            ref={() => {
                                const layer = quoteHighlightLayer(QUOTE_SELECTION_HIGHLIGHT);
                                layer?.add(quoteAdding.range);
                                return () => void layer?.delete(quoteAdding.range);
                            }}
                        />
                        <QuoteReplyPopover
                            anchor={quoteAdding.anchor}
                            fieldRef={(field) => {
                                quoteField.current = field;
                            }}
                            mode="add"
                            {...((notice) => (notice ? { notice } : {}))(
                                quoteRefusal ??
                                    (quoteAdding.capture.clipped
                                        ? t().conversation.dock.quoteClipped({
                                              count: COMPOSER_QUOTE_MAX_LENGTH,
                                          })
                                        : undefined),
                            )}
                            onCancel={() => quoteEditorClose(true)}
                            onDirtyChange={(dirty) => {
                                quoteEditorDirty.current = dirty;
                            }}
                            onOutside={() => quoteEditorClose(false)}
                            onSubmit={(comment) => {
                                // The notice says why the draft takes nothing now.
                                if (quoteRefusal !== undefined) return;
                                const { clipped: _clipped, ...capture } = quoteAdding.capture;
                                props.onComposerQuoteAdd?.({
                                    id: `quote:${crypto.randomUUID()}`,
                                    ...capture,
                                    ...(comment.trim().length > 0 ? { comment } : {}),
                                });
                                document.getSelection()?.removeAllRanges();
                                quoteEditorClose(true);
                            }}
                            side="below"
                        />
                    </>
                ) : null}
                {editedQuote && quoteEditor?.kind === "edit" ? (
                    <>
                        <span
                            hidden
                            ref={() => {
                                quoteSources?.focus("editor", editedQuote.id);
                                return () => quoteSources?.focus("editor", undefined);
                            }}
                        />
                        <QuoteReplyPopover
                            anchor={quoteEditor.anchor}
                            excerpt={editedQuote.text}
                            fieldRef={(field) => {
                                quoteField.current = field;
                            }}
                            initialComment={editedQuote.comment ?? ""}
                            // A different quote is a different editor, never this one refilled.
                            key={editedQuote.id}
                            mode="edit"
                            onCancel={() => quoteEditorClose(true)}
                            onDelete={() => {
                                attachmentRemove(editedQuote.id);
                                quoteEditorClose(true);
                            }}
                            onDirtyChange={(dirty) => {
                                quoteEditorDirty.current = dirty;
                            }}
                            onOutside={() => quoteEditorPressClose(editedQuote.id)}
                            onSubmit={(comment) => {
                                props.onComposerQuoteCommentUpdate?.(editedQuote.id, comment);
                                quoteEditorClose(true);
                            }}
                            {...(quoteEditor.away
                                ? {
                                      onReveal: () => {
                                          quoteSources?.reveal(editedQuote.id);
                                          const { away: _away, ...shown } = quoteEditor;
                                          setQuoteEditor(shown);
                                      },
                                      revealSide: quoteEditor.away,
                                  }
                                : {})}
                            side={quoteEditor.side}
                        />
                    </>
                ) : null}
            </div>
            {mediaOverlay ? <WindowOverlay>{mediaOverlay}</WindowOverlay> : null}
        </div>
    );
}

export type ComposerFooterBarProps = {
    className?: string;
    "data-testid"?: string;
    /** Sits at the start of the row: the session's own controls. */
    leading?: ReactNode;
    /**
     * One quiet sentence at the end of the row, for what sending here does when
     * that is not the obvious thing — a send that also makes the bot it is
     * addressed to. Kept to a few words: it is read in the moment before Enter.
     */
    note?: string;
    style?: CSSProperties;
    /** Sits at the end of the row: what the message is being written into. */
    trailing?: ReactNode;
};

/**
 * Splits the composer's footer accessory row in two. The controls that shape the
 * message lead; the control that names where it is going trails, at the far edge,
 * because it answers a different question and must not be mistaken for one more
 * setting in the run.
 */
export function ComposerFooterBar(props: ComposerFooterBarProps) {
    return (
        <div
            className={["happy-composer-footer-bar", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="composer-footer-bar"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <div className="happy-composer-footer-bar__group">{props.leading}</div>
            <div className="happy-composer-footer-bar__group">
                {props.note ? (
                    <span
                        className="happy-composer-footer-bar__note"
                        data-happy-desktop-ui="composer-footer-bar-note"
                    >
                        {props.note}
                    </span>
                ) : null}
                {props.trailing}
            </div>
        </div>
    );
}
