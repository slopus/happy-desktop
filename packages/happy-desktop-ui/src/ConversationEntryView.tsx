import type { EntityIconTile } from "./EntityIconImage";
import { ReactionPicker } from "./ReactionPicker";
import type { ConversationAgentMessages } from "./ConversationView";
import { useContext, useState, type CSSProperties, type ReactNode } from "react";
import { HappyCallRow } from "./HappyCallRow";
import { MarkdownLayoutCacheContext } from "./MessageMarkdown";
import {
    conversationMessageCompactLayout,
    conversationMessageLinkPreviewLayout,
    conversationMessageTimeOnCard,
    conversationMessagePeerBarWidth,
    conversationMessagePeerBodyWidth,
    conversationMessagePeerTimeWidth,
    conversationMessageAttachmentTime,
    type ConversationMessagePeople,
} from "./conversationRowHeight";
import { useMessageListRowWidth } from "./messageListRowWidth";
import type { FileLinkOpenHandler, FileOpenHandler } from "./fileReference";
import type { LinkOpenHandler, LinkOpenPlacement } from "./MessageMarkdown";
import type { QuoteSources } from "./quoteSources";
import type { MessageReferences } from "./messageReferences";
import { thumbhashDataUrl } from "./thumbhashDataUrl";
import type {
    AgentTurnTraceSummary,
    ConversationAttachment,
    ConversationAuthor,
    ConversationEntry,
    ConversationMessageAction,
    ConversationMessageEntry,
    ConversationReaction,
    ConversationErrorAssistance,
    ConversationToolCall,
    LinkPreview,
    LinkPreviewImageDigest,
    UserError,
} from "happy-desktop-state";
import type { ConversationBubbles } from "./conversationMessageGrouped";
import { LinkPreviewCard } from "./LinkPreviewCard";
import type { MessageArtifactLinkPreview } from "./messageArtifactLinkPreview";
import { linkPreviewBlockHeight } from "./linkPreviewLayout";
import { messageBodyFormat } from "./messagePlainText";
import {
    AgentActivityRow,
    type ActivityMotion,
    type ActivityTreatment,
    type AgentActivityMediaRun,
} from "./AgentActivityRow";
import { AgentToolSection } from "./AgentToolSection";
import { InvalidMessageLine } from "./InvalidMessageLine";
import { ServiceMessageLine } from "./ServiceMessageLine";
import type { ConversationMediaRun } from "./conversationMediaRuns";
import type { ConversationToolSection } from "./conversationToolSections";
import type { MessageInlineLayouts } from "./conversationInlineLayouts";
import { ConversationMedia } from "./ConversationMedia";
import type { InlinePageProps } from "./InlinePage";
import { ConversationComputeEvent } from "./ConversationComputeEvent";
import { ConversationErrorCard } from "./ConversationErrorCard";
import {
    ConversationFailureCard,
    type ConversationFailureActions,
} from "./ConversationFailureCard";
import type { ConversationFailureClock } from "./conversationFailureText";
import type { ConversationSwitchTarget } from "./conversationSwitchTargets";
import { ConversationSummaryRow } from "./ConversationSummaryRow";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import type { MessageArrival } from "./messageArrival";
import { ConversationInlineVideo } from "./ConversationInlineVideo";
import { conversationErrorTitle } from "./conversationErrorTitle";
import { DelegatedAgentActivity } from "./DelegatedAgentActivity";
import { TurnDuration, TurnSummary, TurnSummaryAction } from "./TurnSummary";
import { AgentTraceRow } from "./AgentTraceRow";
import {
    DayDivider,
    Message,
    SystemNotice,
    UnreadDivider,
    type MessageImage,
    type MessagePeer,
    type MessageReceiptState,
} from "./Message";
import { personNameTone } from "./personHue";
import { shareMenuItem } from "./shareMenu";
import { ContextMenu } from "./ContextMenu";
import type { MenuItem } from "./Menu";
import {
    conversationDeletedMessage,
    conversationMessageReferences,
    conversationMessageText,
    conversationMessageTime,
} from "./conversationMessagePresentation";
import {
    ConversationRequestView,
    type ConversationRequestDecision,
} from "./ConversationRequestView";
import { type HappyAgentUserInputAnswerMap } from "./HappyAgentUserInputPrompt";
import { GenUiFormRecord } from "./GenUiFormTray";
import { FileAttachment, type FileAttachmentKind } from "./FileAttachment";
import {
    ConversationFileActionsContext,
    ConversationMediaMessageContext,
    conversationAttachmentMenu,
    forwardMenuItem,
    replyMenuItem,
    useFileMenu,
    type ConversationFileActions,
    type FileMenuActions,
    type FileMessageActions,
    type MessageForwardAction,
} from "./FileMenu";
import { systemNotificationLabel } from "./systemNotification";
import { happyAgentCloudAccountNoticeText } from "./happyAgentCloudAccountNotice";
import { formatBytes, formatList, formatTime, t } from "happy-desktop-i18n";
import { conversationStickerPicture, Sticker, stickerPackMenuItem } from "./Sticker";

/** A failure card's live state and actions, supplied by the conversation that owns it. */
export type ConversationEntryFailureProps = ConversationFailureActions & {
    /** The conversation has not moved past this failure, so its actions are offered. */
    readonly current: boolean;
    /** Every account the turn can continue on, from the model picker's live catalog and usage. */
    readonly switchTargets?: readonly ConversationSwitchTarget[];
    readonly target?: string;
    readonly onTargetChange?: (key: string) => void;
    /** The switch list was opened, so every account's usage is worth reading again. */
    readonly onSwitchOpen?: () => void;
    readonly usageNow?: number;
    readonly clock?: ConversationFailureClock;
    /** Seeds the switch list open, for a blueprint or test. */
    readonly previewMenu?: { readonly active?: string };
};

/** Answering the messages of an agent's conversation, offered as forwarding them is. */
export interface ConversationMessageReply {
    readonly offered: (messageId: string) => boolean;
    readonly onReply: (messageId: string) => void;
}

/** Forwarding the messages of an agent's conversation; see `ConversationEntryViewProps.messageForward`. */
export interface ConversationMessageForward {
    /** Whether this message can be forwarded right now, asked as its menu opens. */
    readonly offered: (messageId: string) => boolean;
    readonly onForward: (messageId: string) => void;
}

type ConversationLinkedAttachment = Extract<ConversationAttachment, { kind: "linked" }>;

export type ConversationEntryViewProps = {
    entry: ConversationEntry;
    /** When a message row came in live or was sent here (`Message`'s `arrival`). */
    arrival?: MessageArrival;
    errorAssistance?: ConversationErrorAssistance;
    onErrorAssistanceRequest?: (entryId: string) => void;
    /** Reports a message this build could not show, by its ID and what was wrong with it. */
    onInvalidMessageReport?: (messageId: string, errors: readonly string[]) => void;
    /**
     * What a failure card on this row offers and which switch target is
     * picked. Absent, the card shows its message and offers only Ask Chief of
     * Staff.
     */
    failure?: ConversationEntryFailureProps;
    /** Identity heading for the first activity in an agent turn. */
    activityAuthor?: ConversationAuthor;
    /** Identity id of the reader, so their own messages take the own treatment. */
    viewerId?: string;
    /**
     * A short standing fact about this message, printed under the author name:
     * where another person's message stands with respect to the agent's
     * context, for example. The owning surface supplies the finished sentence,
     * since only it knows what the message is and what became of it.
     */
    contextNote?: string;
    /** Consecutive entry from the same author: no avatar/author row. */
    grouped?: boolean;
    /**
     * The transcript is among people, and this is where a person's message
     * stands in it: the same value its row was sized from. See `MessagePeer`.
     */
    people?: ConversationMessagePeople;
    /**
     * Whose bubbles the transcript draws, as its rows are sized with it: the
     * reader's own stand further in in an agent's conversation, so a bubble's
     * width depends on it. Absent, an agent's conversation.
     */
    bubbles?: ConversationBubbles;
    /**
     * How the transcript draws the lines between its days and before what is
     * unread: among people, as pills on the wallpaper.
     */
    separators?: "pill";
    /**
     * Advances when an installed font changes how text breaks. A row among
     * people sizes its bubble from the text layout, so it lays out again.
     */
    textLayoutGeneration?: number;
    /**
     * The text the copy under the reader's own message takes: their whole run
     * of messages, given only to the row that closes the run.
     */
    ownRunText?: string;
    /** How many messages `ownRunText` joins. */
    ownRunMessageCount?: number;
    /** Answers a pending question request entry. */
    onRequestAnswer?: (requestId: string, answers: HappyAgentUserInputAnswerMap) => void;
    /** Options ticked into this question so far, when the owner keeps them. */
    requestSelection?: Readonly<Record<string, readonly string[]>>;
    /** Reports each tick to an owner that keeps the selection. */
    onRequestSelectionChange?: (requestId: string, answers: HappyAgentUserInputAnswerMap) => void;
    /** Approves or denies a pending gate request entry. */
    onRequestDecide?: (requestId: string, decision: ConversationRequestDecision) => void;
    /**
     * Resolves a durable attachment to a fetchable URL. Inline attachments carry
     * their own bytes and never need this.
     */
    attachmentUrl?: (fileId: string) => string;
    /** Opens an attached image full size. */
    onImageOpen?: (messageId: string, attachmentId: string) => void;
    /** The preview of the link this person's message carries, once there is one to draw. */
    linkPreview?: LinkPreview;
    /**
     * The artifact on this server this person's message links to, whose small
     * card closes the bubble ahead of any web link's and opens it here.
     */
    artifactPreview?: MessageArtifactLinkPreview;
    /** Where a link preview's picture is fetched from, by its digest. */
    linkPreviewImageSource?: (digest: LinkPreviewImageDigest) => string | undefined;
    /** Opens a picture link's preview full size; absent, its card opens the link. */
    onLinkPreviewImageOpen?: (preview: LinkPreview) => void;
    /** Opens or downloads one linked attachment through the owning product surface. */
    onAttachmentOpen?: (attachment: ConversationLinkedAttachment) => void;
    onMessageAction?: (id: string, action: ConversationMessageAction) => void;
    /** Takes the reader to the message a message answers, from the line naming it. */
    onReplyToOpen?: (messageId: string) => void;
    /** Takes the reader to where a forwarded message was written, from the line saying so. */
    onForwardedFromOpen?: (origin: { channelId: string; messageId: string }) => void;
    /** Copies the link to one message the server holds, offered on its menu. */
    onMessageLinkCopy?: (entry: ConversationMessageEntry) => void;
    /** Opens the Share sheet for one message the server holds, and so its attachments. */
    onMessageShare?: (entry: ConversationMessageEntry) => void;
    /**
     * Forwards one message of an agent's conversation, by the ID the server
     * knows it by, wherever a row shows a part of it. A channel's message says
     * it can be forwarded in its own `actions` instead.
     */
    messageForward?: ConversationMessageForward;
    /** Answers one message of an agent's conversation, as `messageForward` forwards one. */
    messageReply?: ConversationMessageReply;
    /** On the line closing a turn: the turn's answer, which its actions act on. */
    turnAnswer?: ConversationMessageEntry;
    /**
     * Lets the reader react to a sent message: a chip puts their own reaction
     * with its emoji on or takes it off, and "Add reaction" puts on another.
     */
    onReactionSet?: (entry: ConversationMessageEntry, emoji: string, on: boolean) => void;
    /** Lets the reader pin a sent message for everyone in the conversation, or unpin it. */
    onPinSet?: (entry: ConversationMessageEntry, pinned: boolean) => void;
    /** Shows the pack a sticker is from; offered on one that names its pack. */
    onStickerPackOpen?: (packId: string) => void;
    /** The message is pinned; the first of its rows wears the mark. */
    pinned?: boolean;
    /** This row is the first of its message's, which wears the pin mark. */
    pinMarked?: boolean;
    /** The state the reader's own message's ticks say; see `MessageProps.receipt`. */
    receiptState?: Exclude<MessageReceiptState, "sending">;
    /** What hovering its ticks says. */
    receiptLabel?: string;
    /** Told its ticks are drawn, by message ID; returns what is told they went. */
    onReceiptShown?: (messageId: string) => () => void;
    /** Told its ticks were pointed at, by message ID. */
    onReceiptOpen?: (messageId: string) => void;
    /** Opens a person's profile, by user ID: a human author's name or face, or a service line's subject. */
    onPersonOpen?: ((userId: string) => void) | undefined;
    /** Opens this entry's tool call in an owner-provided preview surface. */
    onToolSelect?: (entryId: string, tool: ConversationToolCall) => void;
    /** The view keeping quoted passages; a message's words can be quoted under it. */
    quoteSources?: QuoteSources;
    /** Opens one file this entry's tool call presented, by its media position. */
    onToolMediaOpen?: (entryId: string, tool: ConversationToolCall, index: number) => void;
    /**
     * This row's part in a run of calls whose pictures form one grid, from
     * `conversationMediaRuns`. Absent, a tool call draws its own pictures.
     */
    mediaRun?: ConversationMediaRun;
    /** This call's pictures a reply placed in its own layout, from `conversationInlineLayouts`. */
    mediaPlaced?: ReadonlySet<number>;
    /**
     * The layouts this reply draws among its text, from
     * `conversationInlineLayouts`; each picture opens as the item of the call
     * that showed it.
     */
    messageLayouts?: MessageInlineLayouts;
    /** Opens one child session represented by a delegated-agent entry. */
    onDelegationSelect?: (sessionId: string) => void;
    /** Reference epoch millis used by live delegated-agent timers. */
    now?: number;
    /** Opens a workspace file named by a tool call or linked from a message. */
    onFileOpen?: FileOpenHandler;
    /** Opens a file a `happy://` or `happy-file://` file link in a message names in another workspace. */
    onFileLinkOpen?: FileLinkOpenHandler;
    /** Opens a web link from a message where its context menu asked for it. */
    onLinkOpen?: LinkOpenHandler;
    /** Which of the two places a plain click on a link goes, marked in its menu. */
    linkOpenDefault?: LinkOpenPlacement;
    /** What the Happy references a message names read as, and where opening one goes. */
    references?: MessageReferences;
    /** The page this row's tool call shows inline, when its owner shows one. */
    inlinePage?: InlinePageProps;
    /**
     * The run of tool calls this row opens, from `conversationToolSections`.
     * The row then draws the whole run as one section instead of its own call.
     */
    toolSection?: ConversationToolSection;
    /** Disables request controls while a prior submission is in flight. */
    requestPending?: boolean;
    /** Last failed submission for this request. */
    requestError?: UserError;
    requestRetryAnswers?: Readonly<Record<string, readonly string[]>>;
    /** Renders rich activity bodies expanded from the first paint (blueprint/tests). */
    activityDefaultExpanded?: boolean;
    /** Controlled disclosure state for this transcript row. */
    rowExpanded?: boolean;
    /** Submitted human text may open below its ten-line preview. */
    messageExpanded?: boolean;
    /** Reports disclosure changes to the owning row-geometry model. */
    onRowExpandedChange?: (expanded: boolean) => void;
    /** Motion profile for live activity rows; see `AgentActivityRow`. */
    activityMotion?: ActivityMotion;
    /** Content/chrome policy for activity rows; independent of motion. */
    activityTreatment?: ActivityTreatment;
    /** How the agent's messages are drawn; see `ConversationView`. */
    agentMessages?: ConversationAgentMessages;
    /** Shows a caret at the end of a still-streaming reply body. */
    streamingCaret?: boolean;
    /** Shows or hides the intermediate entries of this message's finished turn. */
    onTraceToggle?: (turnId: string) => void;
    /** That turn's intermediate entries are currently listed. */
    traceOpen?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

const NOTICE_ICON = { info: "dot", warning: "shield" } as const;
/** A configuration notice records a setting the turn ran with being changed. */
const CONFIGURATION_NOTICE_ICON = "settings" as const;
/** A membership notice records someone leaving the task or joining it again. */
const MEMBERSHIP_NOTICE_ICON = "users" as const;
/** A Happy Cloud account notice records the chat moving between accounts, or staying put. */
const CLOUD_ACCOUNT_NOTICE_ICON = "repeat" as const;

/**
 * Whether a turn has settled into something worth revealing. A running turn
 * lists its steps in the transcript and keeps its live readout on the
 * message-list footer, so no row of its own carries a control while it works.
 */
function traceSettled(trace: AgentTurnTraceSummary | undefined): boolean {
    return (
        trace !== undefined &&
        trace.status !== "pending" &&
        trace.status !== "running" &&
        trace.entryCount > 0
    );
}

/**
 * The compact "View traces" / "Hide traces" control for the row a settled turn
 * anchored it to. Which row that is belongs to product state — the answer when
 * the turn is folded up, its first row when it is open — so this only renders
 * whatever row was handed the summary. Either way it is the turn's first line,
 * so the toggle holds the row above the turn: the control stays where it was
 * clicked even when opening brings the turn's work in before the answer.
 */
function traceControl(
    trace: AgentTurnTraceSummary | undefined,
    open: boolean | undefined,
    onToggle: ((turnId: string) => void) | undefined,
): ReactNode {
    if (!trace || !traceSettled(trace)) return undefined;
    return (
        <AgentTraceRow
            entryCount={trace.entryCount}
            disclosureHold="above"
            foldsAway={trace.foldsAway === true}
            onOpen={onToggle ? () => onToggle(trace.turnId) : undefined}
            open={open}
            status={trace.status === "failed" ? "failed" : "complete"}
            toggles
            toolCallCount={trace.toolCallCount}
            totalTokens={trace.totalTokens}
            variant="meta"
        />
    );
}

/**
 * What the line opening a turn shows on hover beside its time: the trace
 * control, then how long the turn took once it settled.
 */
function turnMeta(entry: ConversationEntry, trace: ReactNode): ReactNode {
    if (entry.turnEnd === undefined) return trace;
    return (
        <>
            {trace}
            {trace ? <span aria-hidden="true" className="happy-message__meta-separator" /> : null}
            <TurnDuration {...entry.turnEnd} />
        </>
    );
}

/**
 * ConversationEntryView — renders one `ConversationEntry` through the shared
 * chat vocabulary: an authored message is a `Message`, agent activity is one
 * glanceable `AgentActivityRow` or, for a run of tool calls, one
 * `AgentToolSection`, a service line is a `SystemNotice`, a section
 * boundary is a `DayDivider`, and something waiting on the reader is its request
 * prompt. Both stacks render their conversations through this one component, so
 * neither grows a second message list.
 *
 * A running turn needs no status row of its own: its steps are listed in the
 * transcript as it works, and the surface keeps one minimal status line in the
 * message-list footer. Once the turn ends the steps fold away behind the
 * compact "View traces" link on the line that opened the turn.
 */
export function ConversationEntryView(props: ConversationEntryViewProps) {
    const rowWidth = useMessageListRowWidth();
    const textCache = useContext(MarkdownLayoutCacheContext);
    const entry = props.entry;
    const [menu, setMenu] = useState<{
        x: number;
        y: number;
        forward?: boolean;
        reply?: boolean;
    }>();
    const [reactionPicker, setReactionPicker] = useState<{ x: number; y: number }>();
    // A file the message carries answers a right-click with its own menu
    // (Copy image, Save as…) rather than the message's.
    const fileActions = useContext(ConversationFileActionsContext);
    const fileMenu = useFileMenu();
    const messageForward = props.messageForward;
    const forwardOf = (messageId: string | undefined): MessageForwardAction | undefined =>
        messageForward && messageId !== undefined
            ? {
                  offered: () => messageForward.offered(messageId),
                  run: () => messageForward.onForward(messageId),
              }
            : undefined;
    const messageReply = props.messageReply;
    const replyOf = (messageId: string | undefined): MessageForwardAction | undefined =>
        messageReply && messageId !== undefined
            ? {
                  offered: () => messageReply.offered(messageId),
                  run: () => messageReply.onReply(messageId),
              }
            : undefined;
    /* What the reader can do with a finished turn's answer, as its own menu offers it. */
    const turnActions = (): ReactNode => {
        const answer = props.turnAnswer;
        if (!answer) return undefined;
        const messageId = answer.messageId ?? answer.message.id;
        const reply = replyOf(messageId);
        const forward = forwardOf(messageId);
        const share = props.onMessageShare;
        const linkCopy = props.onMessageLinkCopy;
        return (
            <>
                <CopyButton
                    className="happy-turn-summary__action"
                    label={t().conversation.entryView.copyMessage}
                    text={answer.message.text}
                />
                {reply ? (
                    <TurnSummaryAction
                        icon="reply"
                        label={messageActions().reply.label}
                        onClick={reply.run}
                    />
                ) : null}
                {forward ? (
                    <TurnSummaryAction
                        icon="forward"
                        label={messageActions().forward.label}
                        onClick={forward.run}
                    />
                ) : null}
                {share ? (
                    <TurnSummaryAction
                        icon="share"
                        label={t().common.action.share}
                        onClick={() => share(answer)}
                    />
                ) : linkCopy ? (
                    <TurnSummaryAction
                        icon="link"
                        label={messageLinkCopy().label}
                        onClick={() => linkCopy(answer)}
                    />
                ) : null}
            </>
        );
    };
    if (entry.kind === "historyGap")
        return (
            <UnreadDivider
                className="happy-unread-divider--gap"
                label={t().conversation.entryView.newerMessages}
            />
        );
    if (entry.kind === "unreadDivider")
        return props.separators === "pill" ? (
            <UnreadDivider label={t().conversation.entryView.unreadMessages} pill />
        ) : (
            <UnreadDivider />
        );
    if (entry.kind === "delegation") {
        /* A delegated child opens its turn the same way a tool call does, so it
           carries the identity header and the trace control when it is the
           first agent-owned row of the turn. */
        /* A quiet control waits for a header to ride: appended below, it
           would grow a row the reader is looking at. */
        const traceRow =
            entry.agentTrace?.quiet && !props.activityAuthor
                ? undefined
                : traceControl(entry.agentTrace, props.traceOpen, props.onTraceToggle);
        const activity = (
            <DelegatedAgentActivity
                child={entry.child}
                data-testid={props["data-testid"]}
                now={props.now}
                onSelect={props.onDelegationSelect}
            />
        );
        return props.activityAuthor ? (
            <Message
                agent
                author={props.activityAuthor.displayName}
                authorHidden={authorHidden(props.activityAuthor)}
                body=""
                className={["happy-message--activity-lead", props.className]
                    .filter(Boolean)
                    .join(" ")}
                initials={initialsOf(props.activityAuthor.displayName)}
                {...authorAvatar(props.activityAuthor)}
                metaAccessory={turnMeta(entry, traceRow)}
                style={props.style}
                time={eventTime(entry.child.createdAt)}
            >
                {activity}
            </Message>
        ) : (
            <div
                className={[
                    "happy-delegated-agent-entry",
                    traceRow ? "happy-delegated-agent-entry--trace" : undefined,
                    props.className,
                ]
                    .filter(Boolean)
                    .join(" ")}
                style={props.style}
            >
                {activity}
                {traceRow}
            </div>
        );
    }
    if (entry.kind === "agentActivity") {
        const time = eventTime(entry.occurredAt);
        /* An expanded turn hangs its "Hide traces" control on the row it began
           with, which is this one when the agent reached for a tool before it
           said anything. The row's identity header is the only meta line it
           has, so the control rides there rather than opening a line of its
           own between the header and the work. */
        const leadTrace = traceControl(entry.agentTrace, props.traceOpen, props.onTraceToggle);
        /* A row that shows a part of a message, such as a card or what another
           agent wrote, answers and forwards the message from its own menu. */
        const forward = props.toolSection ? undefined : forwardOf(entry.messageId);
        const reply = props.toolSection ? undefined : replyOf(entry.messageId);
        const run = props.mediaRun;
        const row = props.toolSection ? (
            <AgentToolSection
                data-testid={props["data-testid"]}
                {...(props.onToolSelect ? { onToolSelect: props.onToolSelect } : {})}
                {...(props.references ? { references: props.references } : {})}
                section={props.toolSection}
                time={eventTime(props.toolSection.members.at(-1)?.occurredAt)}
                {...(props.now === undefined ? {} : { now: props.now })}
            />
        ) : (
            <AgentActivityRow
                activity={entry.activity}
                data-testid={props["data-testid"]}
                defaultExpanded={props.activityDefaultExpanded}
                expanded={props.rowExpanded}
                motion={props.activityMotion}
                onExpandedChange={props.onRowExpandedChange}
                treatment={props.activityTreatment}
                onToolSelect={
                    entry.activity.kind === "tool"
                        ? (tool) => props.onToolSelect?.(entry.id, tool)
                        : undefined
                }
                {...(props.onFileOpen ? { onFileOpen: props.onFileOpen } : {})}
                {...(props.onToolMediaOpen
                    ? {
                          onMediaOpen: (tool: ConversationToolCall, index: number) =>
                              props.onToolMediaOpen?.(entry.id, tool, index),
                      }
                    : {})}
                {...((run) => (run ? { mediaRun: run } : {}))(
                    activityMediaRun(props.mediaRun, props.onToolMediaOpen),
                )}
                {...(props.mediaPlaced ? { mediaPlaced: props.mediaPlaced } : {})}
                {...(props.references ? { references: props.references } : {})}
                {...(props.inlinePage ? { inlinePage: props.inlinePage } : {})}
                {...(props.onStickerPackOpen ? { onStickerPackOpen: props.onStickerPackOpen } : {})}
                singleLine={entry.activity.kind === "tool"}
                time={
                    (entry.activity.kind === "tool" || entry.activity.kind === "agentMessage") &&
                    props.activityTreatment === "focused"
                        ? time
                        : props.activityAuthor
                          ? undefined
                          : time
                }
            />
        );
        const activity =
            messageForward === undefined && messageReply === undefined ? (
                row
            ) : (
                <ConversationMediaMessageContext
                    value={(index) => {
                        const messageId =
                            run?.type === "end" ? run.members[index]?.messageId : entry.messageId;
                        return fileMessageActions(replyOf(messageId), forwardOf(messageId));
                    }}
                >
                    {row}
                </ConversationMediaMessageContext>
            );
        const contextMenu =
            forward || reply
                ? {
                      onContextMenu: (event: React.MouseEvent<HTMLDivElement>) => {
                          if (event.defaultPrevented) return;
                          const forwards = forward?.offered() === true;
                          const replies = reply?.offered() === true;
                          if (!forwards && !replies) return;
                          event.preventDefault();
                          setMenu({
                              x: event.clientX,
                              y: event.clientY,
                              forward: forwards,
                              reply: replies,
                          });
                      },
                  }
                : {};
        const messageMenu =
            menu && (menu.forward || menu.reply) ? (
                <ContextMenu
                    items={[
                        ...(menu.reply ? [messageActions().reply] : []),
                        ...(menu.forward ? [forwardMenuItem()] : []),
                    ]}
                    onClose={() => setMenu(undefined)}
                    onSelect={(id) => {
                        setMenu(undefined);
                        (id === "reply" ? reply : forward)?.run();
                    }}
                    x={menu.x}
                    y={menu.y}
                />
            ) : null;
        return props.activityAuthor ? (
            <>
                <Message
                    agent
                    author={props.activityAuthor.displayName}
                    authorHidden={authorHidden(props.activityAuthor)}
                    body=""
                    className={["happy-message--activity-lead", props.className]
                        .filter(Boolean)
                        .join(" ")}
                    initials={initialsOf(props.activityAuthor.displayName)}
                    {...authorAvatar(props.activityAuthor)}
                    {...contextMenu}
                    metaAccessory={turnMeta(entry, leadTrace)}
                    style={props.style}
                    time={time}
                >
                    {activity}
                </Message>
                {messageMenu}
            </>
        ) : (
            <>
                <div
                    className={props.className}
                    data-own-activity={entry.own ? "" : undefined}
                    {...contextMenu}
                    style={props.style}
                >
                    {activity}
                </div>
                {messageMenu}
            </>
        );
    }
    if (entry.kind === "turnStatus") {
        return (
            <TurnSummary
                className={["happy-conversation-turn-status", props.className]
                    .filter(Boolean)
                    .join(" ")}
                data-testid={props["data-testid"]}
                status={entry.status}
                actions={turnActions()}
                style={props.style}
            />
        );
    }
    if (entry.kind === "notice") {
        /* Compute preparation is the runtime materializing the workspace, not
           the agent working: Happy Agent attributes it to every session running out of
           that directory, including ones with no turn in flight. So it takes no
           agent identity header — it is the session's own machine, reported in
           order among the rows it holds up. */
        if (entry.variant === "compute")
            return (
                <ConversationComputeEvent
                    className={props.className}
                    data-testid={props["data-testid"]}
                    defaultExpanded={props.activityDefaultExpanded}
                    expanded={props.rowExpanded}
                    {...(entry.elapsedMs === undefined ? {} : { elapsedMs: entry.elapsedMs })}
                    instanceId={entry.instanceId}
                    message={entry.message}
                    onExpandedChange={props.onRowExpandedChange}
                    {...(entry.percent === undefined ? {} : { percent: entry.percent })}
                    phase={entry.phase}
                    provider={entry.provider}
                    state={entry.state}
                    style={props.style}
                    text={entry.text}
                />
            );
        if (entry.variant === "divider")
            return (
                <DayDivider
                    className={props.className}
                    label={entry.text}
                    pill={props.separators === "pill"}
                />
            );
        const notice =
            entry.failure !== undefined ? (
                <ConversationFailureCard
                    assistance={props.errorAssistance}
                    className={props.activityAuthor ? undefined : props.className}
                    {...(props.failure?.clock ? { clock: props.failure.clock } : {})}
                    current={props.failure?.current ?? false}
                    data-testid={props["data-testid"]}
                    {...(props.rowExpanded === undefined ? {} : { detailsOpen: props.rowExpanded })}
                    {...(props.onRowExpandedChange
                        ? { onDetailsOpenChange: props.onRowExpandedChange }
                        : {})}
                    failure={entry.failure}
                    onAssistanceRequest={
                        props.onErrorAssistanceRequest
                            ? () => props.onErrorAssistanceRequest!(entry.id)
                            : undefined
                    }
                    onNewChat={props.failure?.onNewChat}
                    onRetry={props.failure?.onRetry}
                    onSwitch={props.failure?.onSwitch}
                    onBilling={props.failure?.onBilling}
                    onSwitchOpen={props.failure?.onSwitchOpen}
                    onTargetChange={props.failure?.onTargetChange}
                    style={props.activityAuthor ? undefined : props.style}
                    switchTargets={props.failure?.switchTargets}
                    target={props.failure?.target}
                    usageNow={props.failure?.usageNow}
                    {...(props.failure?.previewMenu
                        ? { previewMenu: props.failure.previewMenu }
                        : {})}
                />
            ) : entry.level === "error" || entry.retry !== undefined ? (
                <ConversationErrorCard
                    assistance={props.errorAssistance}
                    onAssistanceRequest={
                        props.onErrorAssistanceRequest
                            ? () => props.onErrorAssistanceRequest!(entry.id)
                            : undefined
                    }
                    className={props.activityAuthor ? undefined : props.className}
                    data-testid={props["data-testid"]}
                    reason={entry.text}
                    error={entry.error}
                    style={props.activityAuthor ? undefined : props.style}
                    title={conversationErrorTitle(entry)}
                    tone={entry.retry ? "warning" : "error"}
                />
            ) : (
                // Only notices the server explicitly writes for the reader show their text.
                <SystemNotice
                    align="start"
                    className={props.activityAuthor ? undefined : props.className}
                    icon={
                        entry.variant === "configuration"
                            ? CONFIGURATION_NOTICE_ICON
                            : entry.variant === "membership"
                              ? MEMBERSHIP_NOTICE_ICON
                              : entry.variant === "cloudAccount"
                                ? CLOUD_ACCOUNT_NOTICE_ICON
                                : NOTICE_ICON[entry.level]
                    }
                    style={props.activityAuthor ? undefined : props.style}
                    text={
                        entry.cloudAccount
                            ? happyAgentCloudAccountNoticeText(entry.cloudAccount)
                            : entry.variant === "configuration" ||
                                entry.variant === "ownerRequest" ||
                                entry.variant === "membership" ||
                                entry.variant === "cloudAccount"
                              ? entry.text
                              : systemNotificationLabel()
                    }
                    {...(entry.variant === "ownerRequest" ? { variant: entry.variant } : {})}
                />
            );
        /* A turn can fail before it does anything else, and then these notices
           are the entire turn. They take the same identity header a tool-first
           turn takes, so a run that only failed still reads as the agent's work
           rather than as loose text in the transcript. Opening it, they also
           carry its trace control. */
        return props.activityAuthor ? (
            <Message
                agent
                author={props.activityAuthor.displayName}
                authorHidden={authorHidden(props.activityAuthor)}
                body=""
                className={["happy-message--activity-lead", props.className]
                    .filter(Boolean)
                    .join(" ")}
                initials={initialsOf(props.activityAuthor.displayName)}
                {...authorAvatar(props.activityAuthor)}
                metaAccessory={turnMeta(
                    entry,
                    traceControl(entry.agentTrace, props.traceOpen, props.onTraceToggle),
                )}
                style={props.style}
            >
                {notice}
            </Message>
        ) : (
            notice
        );
    }
    if (entry.kind === "request") {
        const lead = props.activityAuthor !== undefined && entry.request.kind === "userInput";
        /* A question keeps its whole card, waiting or answered: it never
           collapses or changes size. */
        const request = (
            <ConversationRequestView
                className={lead ? undefined : props.className}
                data-testid={props["data-testid"]}
                defaultExpanded={props.activityDefaultExpanded}
                error={props.requestError}
                retryAnswers={props.requestRetryAnswers}
                expanded={props.rowExpanded}
                {...(props.onRequestAnswer ? { onAnswer: props.onRequestAnswer } : {})}
                {...(props.onRequestSelectionChange
                    ? { onSelectionChange: props.onRequestSelectionChange }
                    : {})}
                {...(props.requestSelection ? { selection: props.requestSelection } : {})}
                {...(props.onRequestDecide ? { onDecide: props.onRequestDecide } : {})}
                pending={props.requestPending}
                onExpandedChange={props.onRowExpandedChange}
                request={entry.request}
                {...(lead ? {} : { style: props.style })}
            />
        );
        /* An answered question the turn opens with carries the turn's identity
           and trace control, as a tool-first turn's first call does. */
        return lead && props.activityAuthor ? (
            <Message
                agent
                author={props.activityAuthor.displayName}
                authorHidden={authorHidden(props.activityAuthor)}
                body=""
                className={["happy-message--activity-lead", props.className]
                    .filter(Boolean)
                    .join(" ")}
                initials={initialsOf(props.activityAuthor.displayName)}
                {...authorAvatar(props.activityAuthor)}
                metaAccessory={turnMeta(
                    entry,
                    traceControl(entry.agentTrace, props.traceOpen, props.onTraceToggle),
                )}
                style={props.style}
            >
                {request}
            </Message>
        ) : (
            request
        );
    }
    if (entry.kind === "summary")
        return (
            <div
                className={["happy-conversation-summary-entry", props.className]
                    .filter(Boolean)
                    .join(" ")}
                data-testid={props["data-testid"]}
                style={props.style}
            >
                <ConversationSummaryRow
                    details={entry.details}
                    expanded={props.rowExpanded ?? false}
                    kind="batch"
                    label={entry.label}
                    onExpandedChange={props.onRowExpandedChange}
                />
            </div>
        );
    if (entry.kind === "formRecord")
        return (
            <GenUiFormRecord
                className={props.className}
                data-testid={props["data-testid"]}
                {...(entry.form ? { form: entry.form } : {})}
                formRef={entry.formRef}
                style={props.style}
            />
        );
    if (entry.kind === "serviceMessage") {
        const actions = props.onMessageAction ? entry.actions : undefined;
        const subject = entry.subject;
        const view = subject && props.references?.view({ kind: "user", id: subject.userId });
        return (
            <>
                <ServiceMessageLine
                    className={props.className}
                    data-testid={props["data-testid"]}
                    {...(subject
                        ? {
                              subject: {
                                  href: `happy://users/${subject.userId}`,
                                  person:
                                      view?.type === "person"
                                          ? view
                                          : {
                                                type: "person" as const,
                                                label: `@${subject.name}`,
                                                name: subject.name,
                                                self: subject.userId === props.viewerId,
                                            },
                              },
                          }
                        : {})}
                    style={props.style}
                    text={entry.text}
                    {...(subject && props.onPersonOpen
                        ? { onSubjectOpen: () => props.onPersonOpen?.(subject.userId) }
                        : {})}
                    {...((time) => (time ? { time } : {}))(eventTime(entry.occurredAt))}
                    {...(actions?.length
                        ? {
                              onContextMenu: (event: React.MouseEvent<HTMLDivElement>) => {
                                  if (event.defaultPrevented) return;
                                  event.preventDefault();
                                  const bounds = event.currentTarget.getBoundingClientRect();
                                  setMenu({
                                      x: event.clientX || bounds.left,
                                      y: event.clientY || bounds.top,
                                  });
                              },
                          }
                        : {})}
                />
                {menu && actions?.length ? (
                    <ContextMenu
                        x={menu.x}
                        y={menu.y}
                        items={actions.map((action) => messageActions()[action])}
                        onClose={() => setMenu(undefined)}
                        onSelect={(id) => {
                            setMenu(undefined);
                            const action = actions.find((candidate) => candidate === id);
                            if (action) props.onMessageAction?.(entry.id, action);
                        }}
                    />
                ) : null}
            </>
        );
    }
    if (entry.kind === "call") {
        const actions = props.onMessageAction ? entry.actions : undefined;
        return (
            <>
                <HappyCallRow
                    className={props.className}
                    data-testid={props["data-testid"]}
                    entry={entry}
                    style={props.style}
                    {...(props.people ? { people: props.people } : {})}
                    {...(props.viewerId === undefined ? {} : { viewerId: props.viewerId })}
                    {...((time) => (time ? { time } : {}))(eventTime(entry.occurredAt))}
                    {...(props.onPersonOpen ? { onPersonOpen: props.onPersonOpen } : {})}
                    {...(actions?.length
                        ? {
                              onContextMenu: (event: React.MouseEvent<HTMLElement>) => {
                                  if (event.defaultPrevented) return;
                                  event.preventDefault();
                                  const bounds = event.currentTarget.getBoundingClientRect();
                                  setMenu({
                                      x: event.clientX || bounds.left,
                                      y: event.clientY || bounds.top,
                                  });
                              },
                          }
                        : {})}
                />
                {menu && actions?.length ? (
                    <ContextMenu
                        x={menu.x}
                        y={menu.y}
                        items={actions.map((action) => messageActions()[action])}
                        onClose={() => setMenu(undefined)}
                        onSelect={(id) => {
                            setMenu(undefined);
                            const action = actions.find((candidate) => candidate === id);
                            if (action) props.onMessageAction?.(entry.id, action);
                        }}
                    />
                ) : null}
            </>
        );
    }
    if (entry.kind === "invalidMessage") {
        const report = props.onInvalidMessageReport;
        return (
            <InvalidMessageLine
                className={props.className}
                data-testid={props["data-testid"]}
                onReport={
                    report === undefined ? undefined : () => report(entry.messageId, entry.errors)
                }
                style={props.style}
            />
        );
    }
    const message = entry.message;
    const references = conversationMessageReferences(message, props.references);
    const actions = props.onMessageAction ? entry.actions : undefined;
    const linkCopy = props.onMessageLinkCopy;
    const share = props.onMessageShare;
    const sent =
        entry.source === "server" && entry.pendingSend !== true && entry.delivery === "sent";
    /* A channel's message says itself that it can be forwarded. */
    const forward: MessageForwardAction | undefined = message.deleted
        ? undefined
        : actions?.includes("forward")
          ? {
                offered: () => true,
                run: () => props.onMessageAction?.(message.id, "forward"),
            }
          : sent
            ? forwardOf(entry.messageId ?? message.id)
            : undefined;
    const reply = sent && !message.deleted ? replyOf(entry.messageId ?? message.id) : undefined;
    /* A channel's message says itself that it can be answered, and its own menu
       lists that among its actions; a file in it asks here. */
    const fileReply: MessageForwardAction | undefined =
        !message.deleted && actions?.includes("reply")
            ? {
                  offered: () => true,
                  run: () => props.onMessageAction?.(message.id, "reply"),
              }
            : reply;
    const reactionSet = sent && !message.deleted ? props.onReactionSet : undefined;
    /* Answering and passing on lead the menu; what changes the message follows. */
    const passes = (action: ConversationMessageAction) =>
        action === "reply" || action === "forward";
    const stickerPack = message.deleted
        ? undefined
        : message.attachments
              .map((attachment) =>
                  attachment.kind === "linked" ? attachment.sticker?.packId : undefined,
              )
              .find((packId) => packId !== undefined);
    const menuItems: readonly MenuItem[] = [
        ...(actions ?? [])
            .filter((action) => action === "reply")
            .map((action) => messageActions()[action]),
        ...(menu?.reply ? [messageActions().reply] : []),
        ...(menu?.forward ? [forwardMenuItem()] : []),
        ...(reactionSet ? [messageReactionAdd()] : []),
        ...(stickerPack !== undefined && props.onStickerPackOpen ? [stickerPackMenuItem()] : []),
        ...(sent && !message.deleted && props.onPinSet
            ? [props.pinned === true ? messageUnpin() : messagePin()]
            : []),
        ...(actions ?? [])
            .filter((action) => !passes(action))
            .map((action) => messageActions()[action]),
        // Share holds the link where it is offered.
        ...(linkCopy !== undefined && sent && share === undefined ? [messageLinkCopy()] : []),
        ...(share !== undefined && sent && !message.deleted ? [shareMenuItem("messageShare")] : []),
    ];
    const shared = share !== undefined && sent && !message.deleted;
    /** A file in a sent message is answered, forwarded and shared as that message, from its own menu too. */
    const withMessage = (menu: FileMenuActions | undefined): FileMenuActions | undefined =>
        shared || forward !== undefined || fileReply !== undefined
            ? {
                  ...menu,
                  ...fileMessageActions(fileReply, forward),
                  ...(shared
                      ? {
                            share: () => {
                                share(entry);
                                return Promise.resolve();
                            },
                        }
                      : {}),
              }
            : menu;
    const author = message.sender;
    const own = author !== undefined && author.id === props.viewerId;
    const receiptMessageId = entry.messageId ?? message.id;
    const images = imagesOf(message.attachments);
    const linked = message.attachments.filter(
        (attachment): attachment is ConversationLinkedAttachment =>
            attachment.kind === "linked" &&
            (attachment.attachmentKind !== "image" ||
                attachment.openUrl === undefined ||
                attachment.sticker !== undefined),
    );
    const trace = message.agentTrace;
    const traceCollapsible = traceSettled(trace);
    /* A grouped row has no header to carry a quiet control in. */
    const traceRow =
        trace?.quiet && props.grouped
            ? undefined
            : traceControl(trace, props.traceOpen, props.onTraceToggle);
    const compact =
        rowWidth === undefined
            ? undefined
            : conversationMessageCompactLayout(
                  entry,
                  props.grouped === true,
                  {
                      width: rowWidth,
                      surface: "conversation",
                      people: props.bubbles,
                      viewerId: props.viewerId,
                      references: props.references,
                      messageExpanded: props.messageExpanded,
                  },
                  textCache,
                  props.people,
              );
    const artifactPreview = props.artifactPreview;
    const webPreview = props.linkPreview;
    const linkPreview = artifactPreview?.preview ?? webPreview;
    const cardContext =
        linkPreview === undefined || rowWidth === undefined
            ? undefined
            : {
                  width: rowWidth,
                  surface: "conversation" as const,
                  people: props.bubbles,
                  viewerId: props.viewerId,
                  references: props.references,
                  messageExpanded: props.messageExpanded,
                  reactionAdd: props.onReactionSet !== undefined,
                  linkPreview,
              };
    const card =
        cardContext === undefined
            ? undefined
            : conversationMessageLinkPreviewLayout(
                  entry,
                  props.grouped === true,
                  cardContext,
                  textCache,
                  props.people,
                  props.textLayoutGeneration,
              );
    const timeOnCard =
        card !== undefined &&
        cardContext !== undefined &&
        author?.kind === "human" &&
        conversationMessageTimeOnCard(
            entry,
            props.grouped === true,
            cardContext,
            textCache,
            props.people,
        );
    /* Among people an agent answers in a person's bubble, as the row model
       places it (`conversationPeopleRun`). */
    const people = props.people;
    const agent = author?.kind === "agent" && people === undefined;
    const barWidth =
        people === undefined || rowWidth === undefined
            ? undefined
            : conversationMessagePeerBarWidth(entry, rowWidth, people);
    const bodyWidth =
        people === undefined || rowWidth === undefined || compact !== undefined
            ? undefined
            : conversationMessagePeerBodyWidth(
                  entry,
                  props.grouped === true,
                  {
                      width: rowWidth,
                      surface: "conversation",
                      people: props.bubbles,
                      viewerId: props.viewerId,
                      references: props.references,
                      messageExpanded: props.messageExpanded,
                      reactionAdd: props.onReactionSet !== undefined,
                      ...(linkPreview ? { linkPreview } : {}),
                  },
                  textCache,
                  people,
                  props.textLayoutGeneration,
              );
    const peer: MessagePeer | undefined =
        people === undefined
            ? undefined
            : {
                  opens: people.opens,
                  closes: people.closes,
                  ...(people.named && author !== undefined
                      ? { name: personNameTone(author.userId ?? author.id) }
                      : {}),
                  ...(people.lane ? { lane: true } : {}),
                  ...(people.face ? { face: true } : {}),
                  ...(people.leads ? { leads: true } : {}),
                  ...(barWidth === undefined ? {} : { barWidth }),
                  ...(bodyWidth === undefined ? {} : { bodyWidth }),
                  ...(message.reactions.length === 0
                      ? {}
                      : {
                            timeWidth: conversationMessagePeerTimeWidth(
                                conversationMessageTime(message) ?? "",
                                textCache,
                                own,
                                props.textLayoutGeneration,
                            ),
                        }),
                  ...((attachmentTime) => (attachmentTime ? { attachmentTime } : {}))(
                      conversationMessageAttachmentTime(entry),
                  ),
              };
    return (
        <>
            <Message
                {...(props.pinned === true && props.pinMarked === true ? { pinned: true } : {})}
                {...(props.receiptState === undefined
                    ? {}
                    : {
                          receipt: {
                              state: props.receiptState,
                              ...(props.receiptLabel === undefined
                                  ? {}
                                  : { label: props.receiptLabel }),
                              ...(props.onReceiptShown
                                  ? { onShown: () => props.onReceiptShown!(receiptMessageId) }
                                  : {}),
                              ...(props.onReceiptOpen
                                  ? { onOpen: () => props.onReceiptOpen!(receiptMessageId) }
                                  : {}),
                          },
                      })}
                agent={agent}
                {...(props.quoteSources
                    ? { quoteSource: { sources: props.quoteSources, messageId: receiptMessageId } }
                    : {})}
                agentBubble={agent && props.agentMessages === "bubbles"}
                author={author?.displayName ?? t().conversation.entryView.unknownAuthor}
                authorHidden={agent && props.agentMessages !== "bubbles" && authorHidden(author)}
                {...(author ? authorAvatar(author) : {})}
                {...((userId) =>
                    userId !== undefined && props.onPersonOpen
                        ? { onAuthorSelect: () => props.onPersonOpen?.(userId) }
                        : {})(author?.kind === "human" ? author.userId : undefined)}
                body={props.messageLayouts?.text ?? conversationMessageText(message)}
                bodyFormat={message.bodyFormat ?? messageBodyFormat(author)}
                {...(compact
                    ? {
                          bodyFold: {
                              ...compact,
                              onExpandedChange: (expanded: boolean) =>
                                  props.onRowExpandedChange?.(expanded),
                          },
                      }
                    : {})}
                {...(props.messageLayouts
                    ? {
                          layoutRender: messageLayoutRender(
                              props.messageLayouts,
                              props.onToolMediaOpen,
                              fileMessageActions(fileReply, forward),
                          ),
                      }
                    : {})}
                className={props.className}
                {...(props.contextNote === undefined ? {} : { contextNote: props.contextNote })}
                {...((replyTo) =>
                    replyTo === undefined || message.deleted
                        ? {}
                        : {
                              replyTo: {
                                  author: replyTo.authorName,
                                  excerpt: replyTo.excerpt,
                                  ...(replyTo.thumbnail ? { thumbnail: replyTo.thumbnail } : {}),
                                  ...(replyTo.original ? { original: replyTo.original } : {}),
                                  ...(props.onReplyToOpen && !replyTo.deleted
                                      ? {
                                            onOpen: () => props.onReplyToOpen?.(replyTo.messageId),
                                        }
                                      : {}),
                              },
                          })(entry.replyTo)}
                {...((forwardedFrom) =>
                    forwardedFrom === undefined || message.deleted
                        ? {}
                        : {
                              forwardedFrom: {
                                  text: forwardedFrom.text,
                                  ...(forwardedFrom.viaAgent ? { viaAgent: true as const } : {}),
                                  ...(forwardedFrom.from ? { from: forwardedFrom.from } : {}),
                                  ...((origin) =>
                                      origin && props.onForwardedFromOpen
                                          ? { onOpen: () => props.onForwardedFromOpen?.(origin) }
                                          : {})(forwardedFrom.origin),
                              },
                          })(entry.forwardedFrom)}
                data-testid={props["data-testid"]}
                deliveryState={entry.delivery}
                data-greeting-starter={entry.greetingStarter ? "true" : undefined}
                emptyText={
                    message.deleted
                        ? conversationDeletedMessage()
                        : traceCollapsible &&
                            props.traceOpen !== true &&
                            message.text.trim().length === 0
                          ? t().conversation.entryView.noText
                          : undefined
                }
                // The sibling error card owns failed-turn presentation. Rendering
                // settled text as complete prevents a duplicate red end marker.
                generationStatus={
                    message.generationStatus === "failed" ? "complete" : message.generationStatus
                }
                {...(props.streamingCaret === undefined
                    ? {}
                    : { streamingCaret: props.streamingCaret })}
                grouped={props.grouped}
                initials={initialsOf(author?.displayName)}
                metaAccessory={turnMeta(entry, traceRow)}
                images={images.length > 0 ? [...images] : undefined}
                {...(artifactPreview && card
                    ? {
                          linkPreview: {
                              card: (
                                  <LinkPreviewCard
                                      layout={card}
                                      onOpen={artifactPreview.open}
                                      preview={artifactPreview.preview}
                                  />
                              ),
                              height: linkPreviewBlockHeight(card, people !== undefined),
                              timeOnCard,
                          },
                      }
                    : webPreview && card
                      ? {
                            linkPreview: {
                                card: (
                                    <LinkPreviewCard
                                        layout={card}
                                        linkOpenDefault={props.linkOpenDefault}
                                        onImageOpen={
                                            props.onLinkPreviewImageOpen
                                                ? () => props.onLinkPreviewImageOpen?.(webPreview)
                                                : undefined
                                        }
                                        onLinkOpen={props.onLinkOpen}
                                        preview={{
                                            ...webPreview,
                                            image: webPreview.image && {
                                                width: webPreview.image.width,
                                                height: webPreview.image.height,
                                                thumbhash: webPreview.image.thumbhash,
                                                url: props.linkPreviewImageSource?.(
                                                    webPreview.image.digest,
                                                ),
                                            },
                                        }}
                                    />
                                ),
                                height: linkPreviewBlockHeight(card, people !== undefined),
                            },
                        }
                      : {})}
                onImageOpen={
                    props.onImageOpen
                        ? (imageId: string) => props.onImageOpen?.(message.id, imageId)
                        : undefined
                }
                imageContextMenu={(imageId: string) =>
                    fileMenu.onContextMenu(
                        withMessage(imageMenu(fileActions, message.attachments, imageId)),
                    )
                }
                {...(props.onFileOpen ? { onFileOpen: props.onFileOpen } : {})}
                {...(props.onFileLinkOpen ? { onFileLinkOpen: props.onFileLinkOpen } : {})}
                {...(props.onLinkOpen ? { onLinkOpen: props.onLinkOpen } : {})}
                {...(props.linkOpenDefault ? { linkOpenDefault: props.linkOpenDefault } : {})}
                {...(references ? { references } : {})}
                {...(menuItems.length || forward !== undefined || reply !== undefined
                    ? {
                          tabIndex: 0,
                          onContextMenu: (event: React.MouseEvent<HTMLDivElement>) => {
                              if (event.defaultPrevented) return;
                              const forwards = forward?.offered() === true;
                              const replies = reply?.offered() === true;
                              if (menuItems.length === 0 && !forwards && !replies) return;
                              event.preventDefault();
                              const bounds = event.currentTarget.getBoundingClientRect();
                              setMenu({
                                  x: event.clientX || bounds.left,
                                  y: event.clientY || bounds.top,
                                  forward: forwards,
                                  reply: replies,
                              });
                          },
                      }
                    : {})}
                own={own}
                {...(peer ? { peer } : {})}
                {...(message.reactions.length > 0
                    ? {
                          reactions: message.reactions.map((reaction) => ({
                              emoji: reaction.emoji ?? reaction.key,
                              count: reaction.count,
                              active: reaction.reacted,
                              ...((label) => (label ? { label } : {}))(
                                  reactionReactorsLabel(reaction),
                              ),
                          })),
                      }
                    : {})}
                {...(reactionSet
                    ? {
                          onReactionSelect: (emoji: string) =>
                              reactionSet(
                                  entry,
                                  emoji,
                                  !message.reactions.some(
                                      (held) => held.reacted && (held.emoji ?? held.key) === emoji,
                                  ),
                              ),
                          onReactionAdd: (point: { readonly x: number; readonly y: number }) =>
                              setReactionPicker({ x: point.x, y: point.y }),
                      }
                    : {})}
                ownActions={
                    own && props.ownRunText !== undefined ? (
                        <CopyButton
                            label={
                                (props.ownRunMessageCount ?? 1) > 1
                                    ? t().conversation.entryView.copyMessages
                                    : t().conversation.entryView.copyMessage
                            }
                            text={props.ownRunText}
                        />
                    ) : undefined
                }
                {...(props.arrival === undefined ? {} : { arrival: props.arrival })}
                style={props.style}
                time={conversationMessageTime(message)}
            >
                {linked.map((attachment) =>
                    attachment.sticker && attachment.openUrl ? (
                        <Sticker
                            key={attachment.id}
                            picture={conversationStickerPicture(attachment.sticker, {
                                ...attachment,
                                url: attachment.openUrl,
                            })}
                            playId={`${message.id}:${attachment.sticker.digest}`}
                        />
                    ) : attachment.inlinePlayback && attachment.openUrl ? (
                        <ConversationInlineVideo
                            key={attachment.id}
                            attachment={attachment}
                            {...(props.onImageOpen
                                ? { onOpen: () => props.onImageOpen?.(message.id, attachment.id) }
                                : {})}
                            onContextMenu={fileMenu.onContextMenu(
                                withMessage(conversationAttachmentMenu(fileActions, attachment)),
                            )}
                        />
                    ) : (
                        <FileAttachment
                            aria-label={t().conversation.entryView.openNamed({
                                name: attachment.name,
                            })}
                            key={attachment.id}
                            kind={linkedAttachmentFileKind(attachment.attachmentKind)}
                            name={attachment.name}
                            onOpen={
                                props.onAttachmentOpen
                                    ? () => props.onAttachmentOpen?.(attachment)
                                    : undefined
                            }
                            size={
                                attachment.bytes === undefined
                                    ? attachment.description
                                    : `${fileSizeFormat(attachment.bytes)}${attachment.pages === undefined ? "" : ` · ${attachment.pages} ${attachment.pages === 1 ? "page" : "pages"}`}`
                            }
                            thumbnailPlaceholderUrl={
                                attachment.thumbhash
                                    ? thumbhashDataUrl(attachment.thumbhash)
                                    : undefined
                            }
                            onContextMenu={fileMenu.onContextMenu(
                                withMessage(conversationAttachmentMenu(fileActions, attachment)),
                            )}
                            thumbnailUrl={attachment.thumbnailUrl}
                            variant="chat"
                        />
                    ),
                )}
            </Message>
            {fileMenu.menu}
            {reactionPicker && reactionSet ? (
                <ReactionPicker
                    x={reactionPicker.x}
                    y={reactionPicker.y}
                    onClose={() => setReactionPicker(undefined)}
                    onSelect={(emoji) => {
                        setReactionPicker(undefined);
                        // Picking puts a reaction on; one the reader already has stays.
                        reactionSet(entry, emoji, true);
                    }}
                />
            ) : null}
            {menu && menuItems.length ? (
                <ContextMenu
                    x={menu.x}
                    y={menu.y}
                    items={menuItems}
                    onClose={() => setMenu(undefined)}
                    onSelect={(id) => {
                        setMenu(undefined);
                        if (id === "messageLinkCopy") {
                            linkCopy?.(entry);
                            return;
                        }
                        if (id === "messageShare") {
                            share?.(entry);
                            return;
                        }
                        if (id === "messageReactionAdd") {
                            setReactionPicker(menu);
                            return;
                        }
                        if (id === "stickerPackOpen") {
                            if (stickerPack !== undefined) props.onStickerPackOpen?.(stickerPack);
                            return;
                        }
                        if (id === "messagePin" || id === "messageUnpin") {
                            props.onPinSet?.(entry, id === "messagePin");
                            return;
                        }
                        if (id === "reply" && reply) {
                            reply.run();
                            return;
                        }
                        if (id === "forward") {
                            forward?.run();
                            return;
                        }
                        const action = actions?.find((candidate) => candidate === id);
                        if (action) props.onMessageAction?.(message.id, action);
                    }}
                />
            ) : null}
        </>
    );
}

function fileMessageActions(
    reply: MessageForwardAction | undefined,
    forward: MessageForwardAction | undefined,
): FileMessageActions {
    return { ...(reply ? { reply } : {}), ...(forward ? { forward } : {}) };
}

function messageActions() {
    const words = t().conversation.entryView;
    return {
        reply: replyMenuItem(),
        forward: forwardMenuItem(),
        markUnread: { kind: "item", id: "markUnread", icon: "unread", label: words.markUnread },
        edit: { kind: "item", id: "edit", icon: "edit", label: words.editMessage },
        delete: {
            kind: "item",
            id: "delete",
            icon: "trash",
            label: words.deleteMessage,
            danger: true,
        },
        agentOpen: {
            kind: "item",
            id: "agentOpen",
            icon: "chat",
            label: t().conversation.channelReply.agentOpen,
        },
    } as const satisfies Record<ConversationMessageAction, MenuItem>;
}

/**
 * Who reacted, for the chip's tooltip: "You, Alex and Mia", or with more than
 * are named, "You, Alex, Mia and 4 others".
 */
function reactionReactorsLabel(reaction: ConversationReaction): string | undefined {
    const names = reaction.reactorNames ?? [];
    if (names.length === 0) return undefined;
    const others = Math.max(0, reaction.count - names.length);
    const parts =
        others > 0 ? [...names, t().conversation.entryView.others({ count: others })] : names;
    return formatList(parts);
}

function messageReactionAdd() {
    return {
        kind: "item",
        id: "messageReactionAdd",
        icon: "smile",
        label: t().conversation.entryView.addReaction,
    } as const satisfies MenuItem;
}

function messagePin() {
    return {
        kind: "item",
        id: "messagePin",
        icon: "pushpin",
        label: t().conversation.entryView.pin,
    } as const satisfies MenuItem;
}

function messageUnpin() {
    return {
        kind: "item",
        id: "messageUnpin",
        icon: "pushpin",
        label: t().conversation.entryView.unpin,
    } as const satisfies MenuItem;
}

function messageLinkCopy() {
    return {
        kind: "item",
        id: "messageLinkCopy",
        icon: "link",
        label: t().conversation.entryView.copyLink,
    } as const satisfies MenuItem;
}

/**
 * Projects message attachments into the renderable image list. Inline images
 * carry their bytes, so they become data URLs directly; a durable file needs the
 * owner to resolve a URL and is skipped when it cannot.
 */
function imagesOf(attachments: readonly ConversationAttachment[]): readonly MessageImage[] {
    const images: MessageImage[] = [];
    for (const attachment of attachments) {
        if (attachment.kind === "inlineImage") {
            images.push({
                id: attachment.id,
                url: `data:${attachment.mediaType};base64,${attachment.data}`,
                alt: t().conversation.entryView.attachedImage,
                ...(attachment.width !== undefined ? { width: attachment.width } : {}),
                ...(attachment.height !== undefined ? { height: attachment.height } : {}),
            });
            continue;
        }
        if (attachment.kind === "linked") {
            if (attachment.attachmentKind !== "image" || !attachment.openUrl || attachment.sticker)
                continue;
            images.push({
                id: attachment.id,
                url: attachment.imagePreviewUrl ?? attachment.openUrl,
                alt: attachment.name,
                ...(attachment.thumbhash
                    ? {
                          placeholderUrl: thumbhashDataUrl(attachment.thumbhash),
                          thumbhash: attachment.thumbhash,
                      }
                    : {}),
                ...(attachment.width !== undefined ? { width: attachment.width } : {}),
                ...(attachment.height !== undefined ? { height: attachment.height } : {}),
            });
            continue;
        }
    }
    return images;
}

/**
 * The menu one picture in the message's photo flow opens: a linked picture is
 * the file it names, and a picture pasted into the message can still be copied.
 */
function imageMenu(
    actions: ConversationFileActions | undefined,
    attachments: readonly ConversationAttachment[],
    imageId: string,
): FileMenuActions | undefined {
    if (actions === undefined) return undefined;
    const attachment = attachments.find((candidate) => candidate.id === imageId);
    if (attachment?.kind === "linked") return conversationAttachmentMenu(actions, attachment);
    if (attachment?.kind !== "inlineImage") return undefined;
    const url = `data:${attachment.mediaType};base64,${attachment.data}`;
    return { imageCopy: () => actions.imageCopy(url) };
}

function linkedAttachmentFileKind(
    kind: ConversationLinkedAttachment["attachmentKind"],
): FileAttachmentKind {
    if (kind === "audio" || kind === "video") return kind;
    if (kind === "image") return "photo";
    return "file";
}

function fileSizeFormat(bytes: number): string {
    return formatBytes(bytes, { base: 1024 });
}

/**
 * The clock every transcript row is stamped with: `formatTime`'s cached
 * formatter, so a live turn does not rebuild one per row per frame.
 * `conversationRowHeight` stamps with this same shape, and the two must stay
 * identical or a row is measured against a width it does not print.
 */

function eventTime(value: number | undefined): string | undefined {
    if (value === undefined || !Number.isFinite(value)) return undefined;
    return formatTime(value, { hour: "numeric", minute: "2-digit" });
}

/**
 * An author's picture: its own photo, or the placeholder its thumbhash draws
 * while the photo loads. The conversation's own agent (`agentRole: "default"`)
 * wears the Happy logo when it has neither.
 */
export function authorAvatar(author: ConversationAuthor): {
    readonly imageUrl?: string;
    readonly imageTile?: EntityIconTile;
    readonly placeholderSeed?: string;
    readonly brandAvatar: boolean;
} {
    const imageUrl =
        author.imageUrl ?? (author.avatar ? thumbhashDataUrl(author.avatar.thumbhash) : undefined);
    return {
        ...(imageUrl === undefined ? {} : { imageUrl }),
        ...(author.imageUrl === undefined || author.imageTile === undefined
            ? {}
            : { imageTile: author.imageTile }),
        // An author without a photo wears its own placeholder: a team member
        // the one their user id picks, an agent named as a bot the one its row does.
        ...((author.placeholderSeed ?? author.userId) === undefined
            ? {}
            : { placeholderSeed: author.placeholderSeed ?? author.userId }),
        brandAvatar: author.agentRole === "default",
    };
}

/** The conversation's own agent goes unnamed: every reply in it is that agent's. */
function authorHidden(author: ConversationAuthor | undefined): boolean {
    return author?.agentRole === "default";
}

function initialsOf(displayName: string | undefined): string {
    if (!displayName || displayName.length === 0) return "?";
    const parts = displayName.trim().split(/\s+/);
    const first = parts[0]?.[0] ?? "?";
    const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
    return `${first}${second}`.toUpperCase();
}

/**
 * A row's part in a picture run, as its activity row draws it: the run's
 * pictures, each opening as the item of the call it belongs to, so the viewer
 * steps through the whole transcript from there.
 */
function activityMediaRun(
    run: ConversationMediaRun | undefined,
    open: ConversationEntryViewProps["onToolMediaOpen"],
): AgentActivityMediaRun | undefined {
    if (run === undefined || run.type === "deferred") return run;
    return {
        type: "end",
        columns: run.columns,
        items: run.members.map((member) => member.item),
        ...(open
            ? {
                  onItemOpen: (position: number) => {
                      const member = run.members[position];
                      if (member) open(member.entryId, member.tool, member.index);
                  },
              }
            : {}),
    };
}

/**
 * Draws a reply's layout by its placeholder's key: the tree over the pictures
 * it placed, uncapped, each opening as the item of the call that showed it so
 * the viewer steps through the whole transcript from there.
 */
function messageLayoutRender(
    layouts: MessageInlineLayouts,
    open: ConversationEntryViewProps["onToolMediaOpen"],
    actions: FileMessageActions,
) {
    return function messageLayout(key: string): ReactNode {
        const layout = layouts.layouts.get(key);
        if (layout === undefined) return null;
        return (
            <ConversationMediaMessageContext value={() => actions}>
                <ConversationMedia
                    items={layout.members.map((member) => member.item)}
                    layout={{ type: "tree", root: layout.root }}
                    {...(open
                        ? {
                              onItemOpen: (position: number) => {
                                  const member = layout.members[position];
                                  if (member) open(member.entryId, member.tool, member.index);
                              },
                          }
                        : {})}
                />
            </ConversationMediaMessageContext>
        );
    };
}
