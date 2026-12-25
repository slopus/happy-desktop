import {
    type CSSProperties,
    memo,
    type ReactNode,
    use,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import type { FileLinkOpenHandler, FileOpenHandler } from "./fileReference";
import {
    MarkdownLayoutCacheContext,
    type LinkOpenHandler,
    type LinkOpenPlacement,
} from "./MessageMarkdown";
import type { MessageReferences } from "./messageReferences";
import { conversationGenUi } from "./conversationGenUi";
import { conversationWidget, type ConversationWidgets } from "./conversationWidget";
import type { GenUiMessageHost } from "./genUi/GenUiMessage";
import {
    entryKey,
    entryTrace,
    type ConversationAuthor,
    type ConversationEntry,
    type ConversationFailure,
    type ConversationErrorAssistance,
    type ConversationErrorAssistanceEntry,
    type ConversationRequestSubmission,
    type ConversationRetrying,
    type ConversationToolCall,
    type HappyAgentTraceViewer,
    type LinkPreview,
    type LinkPreviewImageDigest,
    type LinkPreviewsSnapshot,
} from "happy-desktop-state";
import { messageLinkPreviewUrl } from "./messageLinkPreviewUrl";
import { messageLinkCard } from "./messageArtifactLinkPreview";
import { messageCardLink } from "./messageReferences";
import { linkPreviewSignature } from "./linkPreviewLayout";
import { type ActivityMotion, type ActivityTreatment } from "./AgentActivityRow";
import { ToolCallsGroupedContext } from "./AgentToolSection";
import {
    AgentWorkingStatus,
    type AgentWaitStatus,
    type AgentWorkingPhase,
} from "./AgentWorkingStatus";
import type { MessageReceiptState } from "./Message";
import { MessageQuoteSelection } from "./MessageQuoteSelection";
import { QuoteSourcesContext, quoteSourcesCreate } from "./quoteSources";
import {
    authorAvatar,
    ConversationEntryView,
    type ConversationEntryFailureProps,
    type ConversationEntryViewProps,
} from "./ConversationEntryView";
import { composerModelListedAccounts, useComposerModelUsage } from "./ComposerModelControl";
import { CreditTopUpDialog, type CreditTopUpProps } from "./CreditTopUpDialog";
import {
    conversationFailureCreditsSpent,
    conversationFailureTargetKey,
    conversationFailureTargetLabel,
    conversationRetryingLabel,
    type ConversationFailureClock,
    type ConversationFailureCredit,
} from "./conversationFailureText";
import {
    conversationSwitchFailedProvider,
    conversationSwitchTargetPreferred,
    conversationSwitchTargets,
    type ConversationSwitchSource,
    type ConversationSwitchTarget,
} from "./conversationSwitchTargets";
import {
    conversationAgentRowStartsGroup,
    conversationEntryPrecedesActivity,
    conversationEntryResumesAfterActivity,
    conversationMessageClosedByStatus,
    conversationMessageGrouped,
    conversationOwnRun,
    conversationOwnRunContinues,
    conversationTurnStatusAfterActivity,
    conversationTurnStatusStartsGroup,
    conversationWorkingStatusStartsGroup,
    type ConversationPeople,
} from "./conversationMessageGrouped";
import {
    agentContentWidth,
    contentWidth,
    conversationMessagePeople,
    conversationReferencesSignature,
    conversationRowHeight,
    conversationWorkingStatusHeight,
    conversationRowHeightCached,
    conversationRowHeightPrepare,
    conversationRowHeightCacheCreate,
    conversationRowHeightCachePrune,
    type ConversationFailureRowContext,
    type ConversationRequestFailureRowContext,
    type ConversationRowContext,
    type ConversationRowHeightCache,
} from "./conversationRowHeight";
import {
    conversationInlinePage,
    type ConversationInlinePageLocal,
    type ConversationInlinePages,
} from "./conversationInlinePages";
import { EmptyState } from "./EmptyState";
import {
    DayDivider,
    Message,
    MessageList,
    type MessageListLegacyScrollPosition,
    type MessageListScrollPosition,
} from "./Message";
import {
    messageTextLayoutFontGenerationGet,
    messageTextLayoutFontGenerationSubscribe,
} from "./messageTextLayout";
import type { HappyAgentUserInputAnswerMap } from "./HappyAgentUserInputPrompt";
import { ScrollArea } from "./Scrollbar";
import { toolCallStillGlyph } from "./toolCallStillGlyph";
import { RetainedViewUnreadyContext } from "./RetainedViews";
import { MessageListRevealHoldMark } from "./messageListRevealHold";
import { WindowOverlay } from "./WindowOverlay";
import { conversationMediaRunRows, conversationMediaRuns } from "./conversationMediaRuns";
import { conversationInlineLayouts } from "./conversationInlineLayouts";
import type { MessageArrival } from "./messageArrival";
import {
    conversationToolSectionEntryKeys,
    conversationToolSections,
    conversationToolSectionsNone,
    conversationTurnsOpened,
    type ConversationToolSection,
    type ConversationToolSectionMemory,
} from "./conversationToolSections";
import {
    mediaVideoFramesSignature,
    mediaVideoFramesSubscribe,
    mediaVideoFramesVersion,
} from "./mediaVideoFrames";
import { t } from "happy-desktop-i18n";

/** The transcript's first row: what it shows, and how tall it is at a row width. */
/** How a conversation draws its agent's messages. */
export type ConversationAgentMessages = "prose" | "bubbles";

export type ConversationLeadingHeader = {
    readonly content: ReactNode;
    /** Computed from the block's own data, like every row's height; never measured. */
    readonly height: (width: number) => number;
    /**
     * Where the first entry lands, from the block's top: the line the list
     * rests at `LEADING_HEADER_REST_TOP` down the viewport, so the first send
     * takes the place of what the block offered there.
     */
    readonly lift: (width: number) => number;
};

/** The ticks of the reader's own messages, as `ConversationView` draws them. */
export type ConversationReceipts = {
    /** Each own message's state the owner knows, by message ID. */
    readonly states: ReadonlyMap<string, Exclude<MessageReceiptState, "sending">>;
    /** What hovering a message's ticks says, while known. */
    readonly labelOf: (messageId: string) => string | undefined;
    /** Told a message's ticks are drawn; the function it returns, that they went. */
    readonly onShown: (messageId: string) => () => void;
    /** Told a message's ticks were pointed at. */
    readonly onOpen: (messageId: string) => void;
};

export type ConversationViewProps = {
    /** True while the agent is working; drives the live activity line. */
    running?: boolean;
    /** The message this client most recently sent during a running turn. */
    steeringSendId?: string;
    /** An idle send that should lift once while the reader follows the end. */
    liftSendId?: string;
    /** Reports whether the newest entry is on screen. */
    onBottomVisibleChange?: (visible: boolean) => void;
    /**
     * True while the addressed conversation is hydrating its transcript. Its
     * place shows the reading snail after a quiet moment, so a transcript that
     * arrives quickly never flashes it; never the empty state, which would say
     * a transcript not read yet holds nothing.
     */
    loading?: boolean;
    /** Elapsed run time in ms, supplied by the owner (no timers live in the UI). */
    elapsedMs?: number;
    /** Current reader-facing phase of the active turn. */
    workingPhase?: AgentWorkingPhase;
    /** Humanized activity text from the agent, preferred over the phase word. */
    workingLabel?: string;
    /** The scheduled wait the turn is inside, counted down by the owner's clock. */
    workingWait?: AgentWaitStatus;
    /**
     * The automatic recovery the turn is running. It names itself on the
     * working line in place of `workingLabel`, with the usual Stop.
     */
    retrying?: ConversationRetrying;
    /**
     * What the latest failure card can do. Each handler is told which failure
     * row it acts on; a missing one leaves its button off the card.
     */
    failureActions?: ConversationFailureHandlers;
    /**
     * What the latest failure card can switch to: the conversation's own model
     * picker props, so the card lists the accounts, models, and live usage the
     * picker does. Absent offers no switch, whatever `failureActions` holds.
     */
    failureSwitch?: ConversationSwitchSource;
    /**
     * Pins the clock failure cards tell reset times on, for a blueprint or
     * test. Otherwise they use `now` in the viewer's own time zone.
     */
    failureClock?: ConversationFailureClock;
    /**
     * The team's Happy credits, for a failure that says they ran out. Absent
     * where the server sells none: the card then offers what any does.
     */
    failureCredits?: ConversationFailureCredits;
    /**
     * Transient states of the current failure card, rendered directly so a
     * blueprint or test can show them without a pointer. Each only seeds local
     * state: the picked target, and the switch list open with a row hovered.
     */
    failurePreview?: {
        readonly target?: string;
        readonly menu?: { readonly active?: string };
        /** Seeds a failure card's Details open. */
        readonly details?: boolean;
    };
    /**
     * How many agents this conversation delegated to are still working. A turn
     * can hand work to a child and end before the child does, and the reader is
     * then watching a conversation that looks finished while it is not: this is
     * what keeps the status line saying so.
     */
    delegatedAgents?: number;
    /**
     * How long those agents have been going, when the owner knows. Absent leaves
     * the dedicated status without a clock rather than inventing one.
     */
    delegatedElapsedMs?: number;
    /**
     * Motion profile for live activity rows and the working-status footer.
     * Defaults to the historical typewriter behavior.
     */
    motion?: ActivityMotion;
    /** Activity-row content/chrome policy, independent of animation. */
    activityTreatment?: ActivityTreatment;
    /**
     * How the agent's messages are drawn: as prose on the surface, or as
     * bubbles like a person's, as an automaton's replies are. Prose by default.
     */
    agentMessages?: ConversationAgentMessages;
    /**
     * The global switch for a caret at the end of a still-streaming reply.
     * Off by default, preserving the historical no-caret text stream.
     */
    streamingCaret?: boolean;
    entries: readonly ConversationEntry[];
    /**
     * When each message that came in live or was sent here arrived, by its
     * row key, on the monotonic clock; history is not in it.
     */
    messageArrivals?: ReadonlyMap<string, MessageArrival>;
    errorAssistance?: readonly ConversationErrorAssistanceEntry[];
    errorAssistanceUnavailable?: string;
    onErrorAssistanceRequest?: (entryId: string) => void;
    /** Reports a message this build could not show, by its ID and what was wrong with it. */
    onInvalidMessageReport?: (messageId: string, errors: readonly string[]) => void;
    /** Custom introduction for a loaded conversation with no transcript entries. */
    emptyContent?: ReactNode;
    /**
     * A fixed block that opens the transcript as its first row, such as a
     * conversation's own header. With one, an empty conversation is
     * this row alone rather than `emptyContent`: it rests with its lift line
     * at `LEADING_HEADER_REST_TOP` down the viewport, and the first message
     * lands on that line without anything above it moving.
     */
    leadingHeader?: ConversationLeadingHeader;
    /** Agent identity shown when a tool/activity row opens a turn before prose exists. */
    agentAuthor?: ConversationAuthor;
    /** Identity id of the reader, so their own messages take the own treatment. */
    viewerId?: string;
    /**
     * The conversation is among people, with no agent in it: a channel or a
     * direct message. Their messages are then drawn as a messenger draws them;
     * see `ConversationPeople`. Absent, every row keeps the agent
     * conversation's look.
     */
    people?: ConversationPeople;
    /**
     * Which conversation these entries belong to. It is the transcript's
     * lifetime boundary: switching conversations mounts a new list, so one
     * conversation's reading position is never applied to another's.
     */
    conversationId?: string;
    /**
     * Where this conversation was last being read, restored on mount. Absent
     * means the newest content, which is where a conversation opens.
     */
    scrollPosition?: MessageListScrollPosition | MessageListLegacyScrollPosition;
    /**
     * Counts the times the reader was taken to a message here: a new count
     * lays the transcript out again at `scrollPosition`.
     */
    revealKey?: number;
    /** The row the reader was just taken to, which glows a moment. */
    revealEntryKey?: string;
    /** Reports the reading position, including the final one before unmount. */
    onScrollPositionChange?: (position: MessageListScrollPosition) => void;
    /**
     * The oldest loaded entry is on screen and older ones are wanted: the
     * reader scrolled to the top of the transcript, or the whole loaded
     * transcript fits on screen and they have nothing left to scroll.
     */
    onStartReached?: () => void;
    /**
     * A modal-class surface (settings dialog, picker) hosted above this one.
     * The owner decides whether it is open; this surface only says where it
     * belongs in the product. It is rendered in the window's own overlay lane,
     * so it stacks over the whole window rather than over the conversation's
     * corner of it.
     */
    overlay?: ReactNode;
    /**
     * Something to say about this conversation that is not part of it, held
     * above every message rather than mixed in among them.
     *
     * It is a fixed row between the header and the body, so it stays put while
     * the transcript scrolls and reads as a fact about the place the
     * conversation is happening in — a checkout still being prepared, above all
     * — rather than as something that was said in it. The transcript underneath
     * behaves exactly as it otherwise would, empty or full.
     */
    notice?: ReactNode;
    /** Replaces the conversation body while an owner-selected panel is open. */
    panel?: ReactNode;
    /**
     * The write end under the transcript, usually a `ConversationDock`. Absent,
     * the conversation is only read here.
     *
     * A slot rather than the draft and its handlers: the draft changes a
     * keystroke at a time, and the owner hands this view an element whose own
     * subscription to the draft re-renders only the dock. The transcript and
     * header above it are drawn from the conversation and stay as they are
     * while the reader types.
     */
    dock?: ReactNode;
    /** Shows or hides the intermediate entries of a finished turn. */
    onTraceToggle?: (turnId: string) => void;
    /** Finished turns currently listing their intermediate entries. */
    expandedTurnIds?: ReadonlySet<string>;
    expandedMessageIds?: ReadonlySet<string>;
    onMessageExpandedChange?: (messageId: string, expanded: boolean) => void;
    /**
     * Told which turns left open because the reader watched them finish this
     * view has on screen. The owner folds one once no view shows any of it, so
     * nothing the reader sees moves.
     */
    onTracesSeen?: (viewer: HappyAgentTraceViewer, turnIds: ReadonlySet<string>) => void;
    /**
     * Told which transcript entries are on screen, partly or wholly, by their
     * `entryKey`, each time that range or the number of rows changes. The
     * viewer says whether that list is still on screen at all: unmounted or
     * hidden behind another surface, it is not.
     */
    onEntriesSeen?: (viewer: HappyAgentTraceViewer, entryIds: ReadonlySet<string>) => void;
    /** Opens one transcript image full size; the owner hosts the viewer in `overlay`. */
    onImageOpen?: (messageId: string, attachmentId: string) => void;
    /**
     * What is known of the links in people's messages, by link, from the
     * owner's one subscription to its link previews. A person's message whose
     * first link has a preview here closes its bubble with that card.
     */
    linkPreviews?: LinkPreviewsSnapshot;
    /** Where a link preview's picture is fetched from, by its digest. */
    linkPreviewImageSource?: (digest: LinkPreviewImageDigest) => string | undefined;
    /**
     * Told the first link of each person's message on screen, so the owner
     * can ask for its preview; asking again for one it knows is harmless.
     */
    onLinkPreviewRequest?: (url: string) => void;
    /** Opens a picture link's preview full size; the owner hosts the viewer in `overlay`. */
    onLinkPreviewImageOpen?: (preview: LinkPreview) => void;
    /** Opens or downloads one linked transcript attachment. */
    onAttachmentOpen?: ConversationEntryViewProps["onAttachmentOpen"];
    onMessageAction?: ConversationEntryViewProps["onMessageAction"];
    /** Takes the reader to the message a message answers; see `ConversationEntryViewProps.onReplyToOpen`. */
    onReplyToOpen?: ConversationEntryViewProps["onReplyToOpen"];
    /** Takes the reader to where a forwarded message was written. */
    onForwardedFromOpen?: ConversationEntryViewProps["onForwardedFromOpen"];
    onMessageLinkCopy?: ConversationEntryViewProps["onMessageLinkCopy"];
    onMessageShare?: ConversationEntryViewProps["onMessageShare"];
    messageForward?: ConversationEntryViewProps["messageForward"];
    /** Answers a message of an agent's conversation; see `ConversationEntryViewProps.messageReply`. */
    messageReply?: ConversationEntryViewProps["messageReply"];
    /** Lets the reader react to messages; see `ConversationEntryViewProps.onReactionSet`. */
    onReactionSet?: ConversationEntryViewProps["onReactionSet"];
    /** The conversation's pinned messages, by message ID; each wears a mark on its first row. */
    pinnedMessageIds?: ReadonlySet<string>;
    /** Lets the reader pin messages; see `ConversationEntryViewProps.onPinSet`. */
    onPinSet?: ConversationEntryViewProps["onPinSet"];
    /** Shows a sticker's pack; see `ConversationEntryViewProps.onStickerPackOpen`. */
    onStickerPackOpen?: ConversationEntryViewProps["onStickerPackOpen"];
    /**
     * The ticks after the time of the reader's own messages: each one's state
     * by message ID (one the owner has no state for reads `sent`), what its
     * hover says, and who is told it is drawn and pointed at.
     */
    receipts?: ConversationReceipts;

    /** Opens a person's profile from their name, face, or service line, by user ID. */
    onPersonOpen?: ConversationEntryViewProps["onPersonOpen"];
    /** Opens one tool entry in the workspace's replaceable Preview tab. */
    onToolSelect?: (entryId: string, tool: ConversationToolCall) => void;
    /** Opens one file a tool call presented: a picture full size, a file in its preview. */
    onToolMediaOpen?: ConversationEntryViewProps["onToolMediaOpen"];
    /** Opens a child session from an inline delegated-agent row. */
    onDelegationSelect?: ConversationEntryViewProps["onDelegationSelect"];
    /** Reference epoch millis used by delegated-agent timers. */
    now?: number;
    /**
     * Opens a workspace file the transcript names — the file a tool call worked
     * on, or one a message links to — in the product's own file viewer. Absent
     * leaves those affordances out entirely, because a transcript with no
     * workspace behind it has nothing to open.
     */
    onFileOpen?: FileOpenHandler;
    /**
     * Opens a file a `happy://` or `happy-file://` file link in a message names in another agent's
     * or workspace's folder, beside this transcript. Absent leaves such links
     * inert.
     */
    onFileLinkOpen?: FileLinkOpenHandler;
    /**
     * Opens a web link a message carries where the reader chose from the
     * link's context menu: the machine's browser or the side panel. Absent
     * offers no menu, and a click goes where the host sends every link.
     */
    onLinkOpen?: LinkOpenHandler;
    /** Which of the two places a plain click on a link goes, marked in its menu. */
    linkOpenDefault?: LinkOpenPlacement;
    /**
     * What the Happy references agents name read as right now, and where
     * opening one goes. Supplied by the owner of the live stores behind them;
     * a new value re-renders the references and re-sizes the rows naming them.
     */
    references?: MessageReferences;
    /**
     * The artifacts and web pages tool calls show inline, and the engines that
     * draw them. Absent, every such call keeps its card.
     */
    inlinePages?: ConversationInlinePages;
    /** Safe actions for direct Gen UI message content; rendering needs no artifact host. */
    genUi?: GenUiMessageHost;
    /**
     * The server's widgets, which `widget_present` calls draw live. Absent,
     * such a call draws the card as it was presented.
     */
    widgets?: ConversationWidgets;
    onRequestAnswer?: (requestId: string, answers: HappyAgentUserInputAnswerMap) => void;
    /** Request-id-scoped local answer submission lifecycles. */
    requestSubmissions?: readonly ConversationRequestSubmission[];
    /**
     * Options ticked into each pending question but not yet submitted, by
     * request id. The owner keeps them across view changes until the card's
     * Submit action sends them.
     */
    requestSelections?: ReadonlyMap<string, Readonly<Record<string, readonly string[]>>>;
    /** Reports each tick to the owner that keeps the selections. */
    onRequestSelectionChange?: (requestId: string, answers: HappyAgentUserInputAnswerMap) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** Rows either side of the screen whose links are asked about ahead of being seen. */
const LINK_PREVIEW_READ_AHEAD = 20;

/** How many recently opened conversations keep their prepared row layout. */
const ROW_HEIGHT_CACHE_LIMIT = 4;
/*
 * One row-layout cache per recently opened conversation. The owner remounts
 * this view for every conversation it opens, so the registry belongs to the
 * module rather than to one view's lifetime: returning to a conversation reuses
 * its prepared text layout instead of laying its whole history out again.
 * These are memo caches, not product state — retaining a calculation never
 * drives a render — and Map insertion order is the bounded LRU.
 */
const rowHeightCaches = new Map<string, ConversationRowHeightCache>();
function conversationRowHeightCacheGet(key: string): ConversationRowHeightCache {
    const cache = rowHeightCaches.get(key) ?? conversationRowHeightCacheCreate();
    // The conversation being read is touched last and so survives the evictions below.
    rowHeightCaches.delete(key);
    rowHeightCaches.set(key, cache);
    while (rowHeightCaches.size > ROW_HEIGHT_CACHE_LIMIT) {
        const oldest = rowHeightCaches.keys().next().value as string | undefined;
        if (oldest === undefined || oldest === key) break;
        rowHeightCaches.delete(oldest);
    }
    return cache;
}

/** How many inline pages keep their last height. */
const INLINE_PAGE_MEMORY_LIMIT = 2_000;
/*
 * The height each inline page last reported, by conversation and row. Like the
 * row-layout caches it belongs to the module: a row scrolled out of the
 * virtualized list, or a conversation opened again, keeps its page's height
 * instead of jumping. Map insertion order is the bounded LRU.
 */
const inlinePageHeights = new Map<string, number>();
function inlinePageHeightRemember(key: string, height: number): void {
    inlinePageHeights.delete(key);
    inlinePageHeights.set(key, height);
    while (inlinePageHeights.size > INLINE_PAGE_MEMORY_LIMIT) {
        const oldest = inlinePageHeights.keys().next().value as string | undefined;
        if (oldest === undefined) break;
        inlinePageHeights.delete(oldest);
    }
}

/** Where each turn left open because the reader watched it finish lies, by row. */
type ConversationTraceSpans = ReadonlyMap<
    string,
    { readonly first: number; readonly last: number }
>;

/**
 * The rows of every turn left open because the reader watched it finish, from
 * the one its control opens on to the footer that closes it. Read once per
 * transcript, so reporting what is on screen costs only the open turns.
 */
function conversationTraceSpans(transcript: readonly ConversationEntry[]): ConversationTraceSpans {
    const spans = new Map<string, { first: number; last: number }>();
    for (let index = 0; index < transcript.length; index += 1) {
        const trace = entryTrace(transcript[index]!);
        if (!trace?.quiet) continue;
        const span = spans.get(trace.turnId);
        if (span) span.last = index;
        else spans.set(trace.turnId, { first: index, last: index });
    }
    return spans;
}

/** The watched turns any of whose rows is among `first`–`last`. */
function conversationTracesOnScreen(
    spans: ConversationTraceSpans,
    first: number,
    last: number,
): ReadonlySet<string> {
    const seen = new Set<string>();
    for (const [turnId, span] of spans)
        if (span.last >= first && span.first <= last) seen.add(turnId);
    return seen;
}

/**
 * The keys of the entries among rows `first`–`last`: each row's own, and every
 * call of a tool section the row draws.
 */
function conversationEntriesOnScreen(
    rows: readonly ConversationEntry[],
    sections: ReadonlyMap<string, ConversationToolSection>,
    first: number,
    last: number,
): ReadonlySet<string> {
    return new Set(
        rows
            .slice(first, last + 1)
            .flatMap((entry) => conversationToolSectionEntryKeys(entry, sections)),
    );
}

/** A row's classes, with the glow of the message the reader was taken to. */
function conversationRowClassNameRevealed(
    className: string | undefined,
    revealed: boolean,
): string | undefined {
    if (!revealed) return className;
    return className === undefined
        ? "happy-conversation__revealed"
        : `${className} happy-conversation__revealed`;
}

/** Whether the turn this row carries the trace control for is currently open. */
function conversationEntryTraceOpen(
    entry: ConversationEntry,
    expandedTurnIds: ReadonlySet<string> | undefined,
): boolean {
    const trace = entryTrace(entry);
    return trace !== undefined && expandedTurnIds?.has(trace.turnId) === true;
}

/**
 * Boundary classes a transcript row takes from its neighbours, or `undefined`
 * when it takes none.
 */
function conversationRowClassName(
    entries: readonly ConversationEntry[],
    index: number,
    liveStatus: boolean,
    viewerId: string | undefined,
): string | undefined {
    const classNames: string[] = [];
    if (
        entries[index]?.kind === "turnStatus" &&
        conversationTurnStatusAfterActivity(entries, index)
    )
        classNames.push("happy-turn-status--after-trace");
    if (conversationEntryResumesAfterActivity(entries, index))
        classNames.push("happy-conversation__resumed");
    if (conversationEntryPrecedesActivity(entries, index))
        classNames.push("happy-conversation__continues");
    if (conversationMessageClosedByStatus(entries, index, liveStatus))
        classNames.push("happy-conversation__closing");
    if (conversationOwnRunContinues(entries, index, viewerId))
        classNames.push("happy-conversation__own-run-continues");
    return classNames.length === 0 ? undefined : classNames.join(" ");
}

/** A queued message's row carries its own class beside the row's others. */
function conversationRowClassNameQueued(
    className: string | undefined,
    queued: boolean,
): string | undefined {
    if (!queued) return className;
    return className === undefined
        ? "happy-conversation__queued"
        : `${className} happy-conversation__queued`;
}

/**
 * Splits off the queued steering waiting at the end of the transcript.
 *
 * Steering is the one thing in a conversation that has not happened yet: the
 * reader typed it while the agent was working and it will be handed over at the
 * next boundary. Ordered among the rows above the live status, it reads as
 * something already said and answers the wrong question — the reader looks at
 * their own words sitting above "Thinking" and cannot tell whether the turn has
 * seen them. Below that line it reads as what it is, next in the queue.
 *
 * Only a run of them at the very tail moves. Steering that was already applied
 * is ordinary history and stays where it happened.
 */
function conversationPendingSteering(entries: readonly ConversationEntry[]): {
    readonly transcript: readonly ConversationEntry[];
    readonly queued: readonly ConversationEntry[];
} {
    let start = entries.length;
    while (start > 0) {
        const entry = entries[start - 1];
        if (entry?.kind !== "message" || entry.delivery !== "pending_steering") break;
        start -= 1;
    }
    return start === entries.length
        ? { transcript: entries, queued: [] }
        : { transcript: entries.slice(0, start), queued: entries.slice(start) };
}

/**
 * Whether the running turn is only sitting out a scheduled wait: at least one
 * wait call is in flight and nothing else in the transcript is still running.
 */
function conversationScheduledWait(transcript: readonly ConversationEntry[]): boolean {
    let waiting = false;
    for (const entry of transcript) {
        if (entry.kind !== "agentActivity") continue;
        const activity = entry.activity;
        if (activity.kind === "tool") {
            if (activity.tool.status !== "running") continue;
            if (toolCallStillGlyph(activity.tool.toolName) !== "clock") return false;
            waiting = true;
        } else if (
            (activity.kind === "shell" && activity.running) ||
            (activity.kind === "labeled" && activity.status === "running") ||
            (activity.kind === "reasoning" && activity.streaming)
        )
            return false;
    }
    return waiting;
}

/**
 * ConversationView — the assembled conversation surface: the virtualized shared
 * `MessageList` of `ConversationEntry` rows; an optional owner panel that takes
 * the body; and the owner's `dock` under them, usually a `ConversationDock`
 * holding the shared `Composer`. A running turn keeps one minimal `AgentWorkingStatus` in the
 * message list footer — elapsed clock and current phase — alongside any active
 * external-work summary, all of which scrolls with the transcript rather than
 * floating over it.
 *
 * Every value comes from props. The draft is not one of them: it belongs to the
 * dock, so a keystroke never re-renders the transcript.
 */
/** What a conversation can do about its latest failure, told which failure row it acts on. */
export interface ConversationFailureHandlers {
    readonly onRetry?: (entryId: string) => void;
    readonly onNewChat?: (entryId: string) => void;
    readonly onSwitch?: (entryId: string, target: ConversationSwitchTarget) => void;
}

/** What a transcript knows of the team's Happy credits, for the failures of a turn they did not cover. */
export interface ConversationFailureCredits {
    /** Whether the reader may pay for the team; `unknown` where the server has not said and is not being asked. */
    readonly access: "loading" | "allowed" | "denied" | "unknown";
    /** When the server last added credit, on the clock failures are dated by. */
    readonly addedAt?: number;
    /**
     * What the team's account says, once read since the current failure:
     * `capped` when its monthly spending cap has nothing left, whatever the
     * balance, and `available` when it has credit it may spend. Absent when it
     * has no credit, or is not known.
     */
    readonly account?: "capped" | "available";
    /** Opens where the spending cap is raised. */
    readonly onCapRaise?: () => void;
    /** Buying credit, in a dialog over the conversation. */
    readonly topUp: CreditTopUpProps;
}

/**
 * The failure the conversation ends on, which is the only one still offering
 * its actions. A failure followed by anything but the turn's closing status
 * has been moved past.
 */
function conversationCurrentFailure(transcript: readonly ConversationEntry[]): string | undefined {
    for (let index = transcript.length - 1; index >= 0; index -= 1) {
        const entry = transcript[index]!;
        if (entry.kind === "turnStatus") continue;
        return entry.kind === "notice" &&
            entry.variant !== "compute" &&
            entry.failure !== undefined &&
            entry.failure.resolution === undefined
            ? entry.id
            : undefined;
    }
    return undefined;
}

/** What the card of a turn the team's Happy credits did not cover offers this reader. */
function failureCredit(
    failure: ConversationFailure,
    occurredAt: number | undefined,
    current: boolean,
    credits: ConversationFailureCredits | undefined,
): ConversationFailureCredit | undefined {
    if (credits === undefined || !conversationFailureCreditsSpent(failure)) return undefined;
    // The cap first: credit bought under a cap already reached cannot be spent.
    if (current && credits.account === "capped") {
        if (credits.access === "allowed") return "capped";
        if (credits.access === "denied") return "cappedAsk";
    }
    // Whom to ask is said on every such card, so its words hold once it is history.
    if (credits.access === "denied") return "ask";
    if (!current || credits.access === "unknown") return undefined;
    if (credits.access === "loading") return "loading";
    if (occurredAt !== undefined && credits.addedAt !== undefined && credits.addedAt > occurredAt)
        return "added";
    return credits.account === "available" ? "available" : "add";
}

/** The geometry-relevant part of a failure row's props, for the row-height model. */
function failureRowContext(failure: ConversationEntryFailureProps): ConversationFailureRowContext {
    return {
        current: failure.current,
        actions: {
            retry: failure.onRetry !== undefined,
            newChat: failure.onNewChat !== undefined,
            switch: failure.onSwitch !== undefined,
        },
        ...(failure.credit === undefined ? {} : { credit: failure.credit }),
        ...(failure.switchTargets === undefined ? {} : { switchTargets: failure.switchTargets }),
        ...(failure.target === undefined ? {} : { target: failure.target }),
        ...(failure.clock === undefined ? {} : { clock: failure.clock }),
    };
}

export function ConversationView(props: ConversationViewProps) {
    // The passages quoted out of this transcript into its dock's draft.
    const [quoteSources] = useState(quoteSourcesCreate);
    /* The switch target picked on each failure card. Picking only changes the
       target; it is this view's own UI state, keyed like row expansion so it
       never leaks into another conversation. */
    const [failureTargets, setFailureTargets] = useState(() => new Map<string, string>());
    /* The failure Add credit was pressed on. Its dialog goes with the need for
       it: once the server has added credit, or the conversation moved on. */
    const [topUpFor, setTopUpFor] = useState<string | undefined>(undefined);
    const failurePreview = props.failurePreview;
    const errorAssistanceByEntry = new Map(
        props.errorAssistance?.map((entry) => [entry.entryId, entry.assistance]),
    );
    const errorAssistanceFor = (
        entry: ConversationEntry | undefined,
    ): ConversationErrorAssistance | undefined => {
        if (entry?.kind !== "notice") return undefined;
        const assistance = errorAssistanceByEntry.get(entry.id);
        if (!assistance) return undefined;
        return props.errorAssistanceUnavailable === undefined || assistance.status === "pending"
            ? assistance
            : { status: "unavailable", reason: props.errorAssistanceUnavailable };
    };
    const textLayoutGeneration = useSyncExternalStore(
        messageTextLayoutFontGenerationSubscribe,
        messageTextLayoutFontGenerationGet,
        messageTextLayoutFontGenerationGet,
    );
    /* A recording that stated no size changes its row's height once its
       metadata reports one; the rows that hold such a recording are asked again. */
    const framesAt = useSyncExternalStore(
        mediaVideoFramesSubscribe,
        mediaVideoFramesVersion,
        mediaVideoFramesVersion,
    );
    const conversationCacheKey =
        props.conversationId === undefined ? "anonymous" : `conversation:${props.conversationId}`;
    const [rowExpansion, setRowExpansion] = useState(() => new Map<string, boolean>());
    const rowExpansionKey = (entry: ConversationEntry) =>
        `${conversationCacheKey}:${entryKey(entry)}`;
    const rowExpanded = (entry: ConversationEntry) =>
        rowExpansion.get(rowExpansionKey(entry)) ??
        ((entry.kind === "agentActivity" && entry.activity.kind === "shell") ||
            (entry.kind === "notice" &&
                "failure" in entry &&
                entry.failure !== undefined &&
                props.failurePreview?.details === true));
    const rowExpandedChange = (entry: ConversationEntry, expanded: boolean) => {
        const key = rowExpansionKey(entry);
        setRowExpansion((current) => {
            if (current.get(key) === expanded) return current;
            const next = new Map(current);
            next.set(key, expanded);
            return next;
        });
    };
    const messageExpanded = (entry: Extract<ConversationEntry, { kind: "message" }>) =>
        props.expandedMessageIds?.has(entry.message.id) ?? rowExpanded(entry);
    // Read out of `props` so the handler below, which every memoized row
    // receives, depends on this one callback rather than on the props object.
    const onMessageExpandedChange = props.onMessageExpandedChange;
    const messageExpandedChange = (entry: ConversationEntry, expanded: boolean) => {
        if (entry.kind === "message" && onMessageExpandedChange)
            onMessageExpandedChange(entry.message.id, expanded);
        else rowExpandedChange(entry, expanded);
    };
    const entryExpandedChange = (entry: ConversationEntry, expanded: boolean) =>
        entry.kind === "message"
            ? messageExpandedChange(entry, expanded)
            : rowExpandedChange(entry, expanded);
    /* Which runs of tool calls this view has seen end. It changes what an
       ended section shows, never the rows or their heights. Like the caches
       here it is written while rendering and never drives a render itself. */
    const [toolSectionMemory] = useState<ConversationToolSectionMemory>(() => new Set());
    const rowHeightCache = conversationRowHeightCacheGet(conversationCacheKey);
    conversationRowHeightCachePrune(rowHeightCache, props.entries);
    /* With no turn running, a send waiting on the daemon is next to nothing:
       it keeps the row it will have once accepted. */
    const steering =
        props.running === true
            ? conversationPendingSteering(props.entries)
            : { transcript: props.entries, queued: [] };
    const queued = steering.queued;
    /* Under Group tool calls, runs of one-line tool calls are one row each:
       live, the row shows the run's latest call; ended, it sums the run up on
       the same line. `transcript` is the rows; `steering.transcript` is every
       entry, for what reads the calls a section stands for. A transcript still
       hydrating settles nothing about which runs have ended. A turn the reader
       opened with "View traces" shows every call again, all its sections at
       once. Without Group tool calls every call is its own row, and there are
       no sections. */
    const toolCallsGrouped = use(ToolCallsGroupedContext);
    const toolSections = toolCallsGrouped
        ? conversationToolSections(
              steering.transcript,
              props.running === true,
              props.loading ? new Set() : toolSectionMemory,
              conversationTurnsOpened(steering.transcript, props.expandedTurnIds),
          )
        : conversationToolSectionsNone(steering.transcript);
    const transcript = toolSections.rows;
    // A queued message keeps its entity key and virtual row when Stop ends
    // the turn and when the daemon accepts it into the next one.
    const listEntries = queued.length === 0 ? transcript : [...transcript, ...queued];
    const traceSpans = conversationTraceSpans(transcript);
    /* This view, as the chat's owner counts the views holding a turn open:
       one whose list has left the document holds nothing. */
    const traceList = useRef<HTMLElement | undefined>(undefined);
    const [traceViewer] = useState(() => ({
        live: () => traceList.current?.isConnected === true,
    }));
    const [entriesViewer] = useState(() => ({
        live: () => {
            const list = traceList.current;
            return list?.isConnected === true && list.checkVisibility();
        },
    }));
    /* Every change to an inline page's height is one generation, which
       re-sizes the rows; the values themselves live in module memory. */
    const [inlinePageGeneration, setInlinePageGeneration] = useState(0);
    const inlinePageLocal: ConversationInlinePageLocal = {
        height: (key) => inlinePageHeights.get(key),
        heightSet: (key, height) => {
            if (inlinePageHeights.get(key) === height) return;
            inlinePageHeightRemember(key, height);
            setInlinePageGeneration((generation) => generation + 1);
        },
    };
    const inlineLayouts = conversationInlineLayouts(steering.transcript, framesAt);
    const mediaRuns = conversationMediaRuns(steering.transcript, inlineLayouts.hidden);
    /* The first row of each pinned message, which wears its mark. */
    const pinMarks = new Set<string>();
    if (props.pinnedMessageIds !== undefined && props.pinnedMessageIds.size > 0) {
        const marked = new Set<string>();
        for (const entry of steering.transcript) {
            if (entry.kind !== "message") continue;
            const messageId = entry.messageId ?? entry.message.id;
            if (!props.pinnedMessageIds.has(messageId) || marked.has(messageId)) continue;
            marked.add(messageId);
            pinMarks.add(entryKey(entry));
        }
    }
    /* The reader's own committed messages wear ticks; a message still being
       sent has no ID the server knows, so only its clock is drawn. Each row is
       handed plain values and the owner's own functions, so a row whose ticks
       did not change is not drawn again. */
    const receipts = props.receipts;
    const receiptOf = (
        entry: ConversationEntry,
    ): Pick<
        ConversationEntryViewProps,
        "receiptState" | "receiptLabel" | "onReceiptShown" | "onReceiptOpen"
    > => {
        if (
            receipts === undefined ||
            entry.kind !== "message" ||
            entry.message.sender === undefined ||
            entry.message.sender.id !== props.viewerId ||
            entry.delivery === "sending" ||
            entry.delivery === "failed"
        )
            return {};
        const messageId = entry.messageId ?? entry.message.id;
        const label = receipts.labelOf(messageId);
        return {
            receiptState: receipts.states.get(messageId) ?? "sent",
            ...(label === undefined ? {} : { receiptLabel: label }),
            onReceiptShown: receipts.onShown,
            onReceiptOpen: receipts.onOpen,
        };
    };
    /* What a row draws because of a reply's layouts: the pictures a call gave
       up to one, or the layouts a reply draws. */
    const placedOf = (entry: ConversationEntry | undefined) => {
        if (entry === undefined) return {};
        if (entry.kind === "message") {
            const layouts = inlineLayouts.messages.get(entry.message.id);
            return layouts ? { messageLayouts: layouts } : {};
        }
        const placed = inlineLayouts.hidden.get(entryKey(entry));
        return placed ? { mediaPlaced: placed } : {};
    };
    /* The link a person's message previews: its first web link. Only what
       people write gets a card; an agent's links stay links. */
    const linkPreviewUrlOf = (entry: ConversationEntry | undefined) =>
        entry?.kind === "message" &&
        entry.message.sender?.kind === "human" &&
        entry.message.deleted !== true
            ? messageLinkPreviewUrl(entry.message.text)
            : undefined;
    /* A link whose preview is not read yet; one the reads carried is drawn at its size at once. */
    const linkPreviewPending = (entry: ConversationEntry) => {
        const url = props.linkPreviews === undefined ? undefined : linkPreviewUrlOf(entry);
        if (url === undefined || artifactPreviewOf(entry) !== undefined) return false;
        const state = props.linkPreviews?.get(url);
        return state === undefined || state.status === "loading";
    };
    const linkPreviewOf = (entry: ConversationEntry | undefined) => {
        const url = props.linkPreviews === undefined ? undefined : linkPreviewUrlOf(entry);
        const state = url === undefined ? undefined : props.linkPreviews?.get(url);
        return state?.status === "ready" ? state.preview : undefined;
    };
    /* An artifact, or anything else on this server, a person's message links
       to closes its bubble with its own small card, ahead of any web link's.
       An agent's links stay links. */
    const artifactPreviewOf = (entry: ConversationEntry | undefined) =>
        entry?.kind === "message" &&
        entry.message.sender?.kind === "human" &&
        entry.message.deleted !== true
            ? messageLinkCard(entry.message.text, props.references, props.linkPreviews)
            : undefined;
    /** The link into this server a person's message closes with a card for, as written. */
    const happyCardUrlOf = (entry: ConversationEntry | undefined) =>
        entry?.kind === "message" &&
        entry.message.sender?.kind === "human" &&
        entry.message.deleted !== true
            ? messageCardLink(entry.message.text, props.references)?.written
            : undefined;
    const cardContentOf = (entry: ConversationEntry | undefined) =>
        artifactPreviewOf(entry)?.preview ?? linkPreviewOf(entry);
    const inlinePages = props.inlinePages;
    const inlinePageOf = (entry: ConversationEntry | undefined) => {
        if (entry === undefined) return undefined;
        const direct =
            conversationWidget(
                entry,
                rowExpansionKey(entry),
                inlinePageLocal,
                props.widgets,
                props.genUi,
            ) ?? conversationGenUi(entry, rowExpansionKey(entry), inlinePageLocal, props.genUi);
        return (
            direct ??
            (inlinePages === undefined
                ? undefined
                : conversationInlinePage(
                      entry,
                      rowExpansionKey(entry),
                      inlinePages,
                      inlinePageLocal,
                  ))
        );
    };
    const currentFailureId =
        props.running === true ? undefined : conversationCurrentFailure(transcript);
    /* The switch reads the picker's own catalog and usage, live, the way the
       picker reads them: the usage its owner already holds on the first frame,
       so the account the card names is right as the conversation opens. Usage
       is followed only while the current failure offers a switch, through one
       subscription that sizes the card's row and fills its list alike. */
    const switchSource =
        currentFailureId !== undefined && props.failureActions?.onSwitch !== undefined
            ? props.failureSwitch
            : undefined;
    const switchUsage = useComposerModelUsage(switchSource?.usageWatch);
    const switchTargets = switchSource
        ? conversationSwitchTargets(
              switchSource,
              switchUsage,
              conversationSwitchFailedProvider(transcript, currentFailureId),
          )
        : undefined;
    const switchPreferred = switchTargets
        ? conversationSwitchTargetPreferred(switchTargets, switchSource?.selection?.service)
        : undefined;
    /** Opening the switch list asks for the usage of every account the picker lists. */
    const switchOpen = () =>
        switchSource?.usageWatch?.refresh(
            composerModelListedAccounts(switchSource.services, switchSource.selection),
        );
    const submissionFor = (entry: ConversationEntry | undefined) =>
        entry?.kind === "request"
            ? props.requestSubmissions?.find(
                  (candidate) => candidate.requestId === entry.request.requestId,
              )
            : undefined;
    /* A failed answer's banner is part of its question's row until it is sent again. */
    const requestFailureFor = (
        entry: ConversationEntry | undefined,
    ): ConversationRequestFailureRowContext | undefined => {
        const submission = submissionFor(entry);
        return submission?.status === "failed"
            ? { message: submission.error.message, retry: props.onRequestAnswer !== undefined }
            : undefined;
    };
    const failureFor = (
        entry: ConversationEntry | undefined,
    ): ConversationEntryFailureProps | undefined => {
        if (entry?.kind !== "notice" || entry.variant === "compute" || entry.failure === undefined)
            return undefined;
        const current = entry.id === currentFailureId;
        const key = rowExpansionKey(entry);
        const actions = props.failureActions;
        const picked = failureTargets.get(key) ?? (current ? failurePreview?.target : undefined);
        const offered = current ? switchTargets : undefined;
        // A pick the live list no longer offers gives way to its best account.
        const target =
            offered === undefined ||
            offered.some((candidate) => conversationFailureTargetKey(candidate) === picked)
                ? picked
                : switchPreferred && conversationFailureTargetKey(switchPreferred);
        return {
            current,
            ...(offered === undefined
                ? {}
                : {
                      switchTargets: offered,
                      onSwitchOpen: switchOpen,
                      ...(switchUsage === undefined ? {} : { usageNow: switchUsage.now }),
                  }),
            ...(current && failurePreview?.menu ? { previewMenu: failurePreview.menu } : {}),
            ...(target === undefined ? {} : { target }),
            ...((clock) => (clock ? { clock } : {}))(
                props.failureClock ?? (props.now === undefined ? undefined : { now: props.now }),
            ),
            ...(current && actions?.onRetry ? { onRetry: () => actions.onRetry!(entry.id) } : {}),
            ...(current && actions?.onNewChat
                ? { onNewChat: () => actions.onNewChat!(entry.id) }
                : {}),
            ...(current && actions?.onSwitch
                ? {
                      onSwitch: (switchTarget: ConversationSwitchTarget) =>
                          actions.onSwitch!(entry.id, switchTarget),
                  }
                : {}),
            ...((credit) =>
                credit === undefined
                    ? {}
                    : {
                          credit,
                          ...(credit === "add" ? { onAddCredit: () => setTopUpFor(key) } : {}),
                          ...(credit === "capped" && props.failureCredits?.onCapRaise
                              ? { onCapRaise: props.failureCredits.onCapRaise }
                              : {}),
                      })(
                failureCredit(entry.failure, entry.occurredAt, current, props.failureCredits),
            ),
            onTargetChange: (choice: string) =>
                setFailureTargets((targets) => {
                    if (targets.get(key) === choice) return targets;
                    const next = new Map(targets);
                    next.set(key, choice);
                    return next;
                }),
        };
    };
    const topUpEntry =
        topUpFor === undefined
            ? undefined
            : transcript.find((entry) => rowExpansionKey(entry) === topUpFor);
    const topUpOpen = failureFor(topUpEntry)?.credit === "add";
    const awaitingInput = transcript.some(
        (entry) =>
            entry.kind === "request" &&
            entry.request.kind === "userInput" &&
            entry.request.status !== "answered",
    );
    /* The reader's message is on its way and nothing has answered it yet. The
       status line arrives with the message, in the same commit, rather than a
       beat later when the run is reported started. */
    const sendPending = props.entries.some(
        (entry) =>
            entry.kind === "message" &&
            entry.sentHere === true &&
            (entry.delivery === "sending" || entry.delivery === "pending_steering"),
    );
    const awaitingReply = props.running !== true && sendPending;
    /* The newest row is a person's message, from this window or any other
       device: whatever the footer shows next is the start of its reply. */
    const newest = props.entries.at(-1);
    const replyNext = newest?.kind === "message" && newest.message.sender?.kind === "human";
    /* The person retried a failed turn or switched it to another model, and
       nothing has come of it but the switch's own configuration notices: the
       footer shows the start of the reply they asked for, as after a send. */
    let resumedIndex = props.entries.length - 1;
    while (resumedIndex >= 0) {
        const entry = props.entries[resumedIndex]!;
        if (entry.kind !== "notice" || entry.variant !== "configuration") break;
        resumedIndex -= 1;
    }
    const resumed = props.entries[resumedIndex];
    const resumedAction =
        resumed?.kind === "notice" && resumed.variant !== "compute"
            ? resumed.failure?.resolution?.action
            : undefined;
    const resumeNext = resumedAction === "retried" || resumedAction === "switched";
    /* A send made mid-turn waits under the streaming reply, and a reader near
       the bottom follows it into view. A send made while the agent is idle
       moves nothing: a reader following the bottom keeps following it, and
       one scrolled into history stays put. A send already present when the
       view opens is history. */
    /*
     * The turn ended and the agents it delegated to did not. That is a state of
     * its own rather than a continuation of the turn: the conversation is still
     * working, but nothing of the parent's is running, so the line takes the
     * loader and the children's clock instead of the finished turn's phase,
     * label, and wait — and it never claims the identity header, because the
     * work it reports was set going by the turn above it.
     */
    const delegating =
        props.running !== true &&
        !awaitingInput &&
        !awaitingReply &&
        (props.delegatedAgents ?? 0) > 0;
    /* A wait whose end the owner did not supply still is not work: the footer
       takes a still clock rather than the loader. */
    const scheduledWait =
        props.running === true &&
        !awaitingInput &&
        props.workingWait === undefined &&
        conversationScheduledWait(steering.transcript);
    /*
     * An unanswered question keeps the footer after the run that asked it
     * stops. The turn is not over — it is waiting on the reader — and the one
     * line that reports what this conversation is doing is the place that says
     * so, rather than leaving the transcript looking finished.
     */
    const statusVisible = props.running === true || awaitingInput || delegating || awaitingReply;
    const workingStatusStartsGroup =
        statusVisible &&
        !delegating &&
        props.agentAuthor !== undefined &&
        conversationWorkingStatusStartsGroup(transcript);
    const workingStatusClosesMessage =
        statusVisible && conversationMessageClosedByStatus(transcript, transcript.length - 1, true);
    const workingStatus = (
        <AgentWorkingStatus
            active={statusVisible}
            awaitingInput={awaitingInput}
            className={[
                "happy-conversation-turn-status",
                workingStatusClosesMessage
                    ? "happy-conversation-turn-status--after-message"
                    : undefined,
            ]
                .filter(Boolean)
                .join(" ")}
            elapsedMs={delegating ? props.delegatedElapsedMs : awaitingReply ? 0 : props.elapsedMs}
            label={
                delegating
                    ? undefined
                    : props.retrying
                      ? conversationRetryingLabel(props.retrying)
                      : props.workingLabel
            }
            /* The phase word is the one label whose changes are the whole
               point of the row, so it retypes wherever the rows above it
               retype verbs. */
            motion={
                props.motion === undefined ||
                props.motion === "typewriter" ||
                props.motion === "verb-typed"
                    ? "typewriter"
                    : "calm"
            }
            phase={delegating ? "delegating" : awaitingReply ? "waiting" : props.workingPhase}
            wait={delegating ? undefined : props.workingWait}
            waiting={scheduledWait}
        />
    );
    const workingStatusLine = (
        <div
            className="happy-conversation__status-line"
            data-active-turn={statusVisible ? "" : undefined}
            data-happy-desktop-ui="conversation-status-line"
        >
            {workingStatus}
        </div>
    );
    const workingStatusRow =
        workingStatusStartsGroup && props.agentAuthor ? (
            <Message
                agent
                author={props.agentAuthor.displayName}
                body=""
                className="happy-message--activity-lead happy-message--working-lead"
                initials={initialsOf(props.agentAuthor.displayName)}
                {...authorAvatar(props.agentAuthor)}
            >
                {workingStatusLine}
            </Message>
        ) : (
            workingStatusLine
        );
    const rowContext = (index: number, width: number): ConversationRowContext => {
        const entry = listEntries[index];
        const inlinePage = inlinePageOf(entry);
        return {
            activityTreatment: props.activityTreatment,
            ...(props.agentMessages === undefined ? {} : { agentMessages: props.agentMessages }),
            errorAssistance: errorAssistanceFor(entry),
            ...((failure) => (failure ? { failure: failureRowContext(failure) } : {}))(
                failureFor(entry),
            ),
            ...((failure) => (failure ? { requestFailure: failure } : {}))(
                requestFailureFor(entry),
            ),
            expanded: entry === undefined ? false : rowExpanded(entry),
            messageExpanded:
                entry?.kind === "message" && entry.message.sender?.kind === "human"
                    ? messageExpanded(entry)
                    : undefined,
            surface: "conversation",
            liveStatus: index < transcript.length && statusVisible,
            ...(props.references ? { references: props.references } : {}),
            ...(inlinePage ? { inlinePage: inlinePage.geometry } : {}),
            ...((run) => (run ? { mediaRun: run } : {}))(
                entry === undefined ? undefined : mediaRuns.get(entryKey(entry)),
            ),
            ...placedOf(entry),
            ...((preview) => (preview ? { linkPreview: preview } : {}))(cardContentOf(entry)),
            ...(entry !== undefined && toolSections.sections.has(entryKey(entry))
                ? { toolSection: true }
                : {}),
            people: props.people ?? "agent",
            ...(index === transcript.length && index > 0 ? { underStatus: true } : {}),
            viewerId: props.viewerId,
            ...(props.onReactionSet ? { reactionAdd: true } : {}),
            width,
        };
    };
    /*
     * The rows a row reads its neighbours from. A transcript row ends at the
     * live status, so queueing never restyles the row above it. Queued steering
     * reads back across the status as it will once the turn takes it: it
     * groups with the reader's message before it exactly as it will then, so
     * taking up the queue changes none of its spacing.
     */
    const conversationRowSource = (index: number) =>
        index < transcript.length ? transcript : listEntries;
    const rowGeometry = (index: number, width: number) =>
        [conversationRowSource(index), index, rowContext(index, width), rowHeightCache] as const;
    const workingStatusHeight = conversationWorkingStatusHeight({
        visible: statusVisible,
        startsGroup: workingStatusStartsGroup,
        closesMessage: workingStatusClosesMessage,
    });
    /* Sends waiting to be taken up have a turn coming whose status will show
       under them, whether they wait under a running turn or, once it is
       stopped, at the end of the transcript. */
    const queuedStatusHeight =
        queued.length === 0 &&
        (props.running === true || conversationPendingSteering(props.entries).queued.length === 0)
            ? 0
            : conversationWorkingStatusHeight({
                  visible: true,
                  startsGroup: props.agentAuthor !== undefined,
                  closesMessage: false,
              });
    return (
        <section
            className={["happy-conversation", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="conversation-view"
            data-people={props.people ?? "agent"}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.notice ? (
                <div
                    className="happy-conversation__notice"
                    data-happy-desktop-ui="conversation-notice"
                >
                    {props.notice}
                </div>
            ) : null}

            {props.panel ? (
                <ScrollArea
                    axes="both"
                    className="happy-conversation__panel"
                    data-happy-desktop-ui="conversation-panel"
                    viewportClassName="happy-conversation__panel-viewport"
                >
                    {props.panel}
                </ScrollArea>
            ) : props.loading ? (
                <ScrollArea
                    axes="both"
                    className="happy-conversation__empty"
                    data-happy-desktop-ui="conversation-loading"
                    viewportClassName="happy-conversation__empty-viewport"
                >
                    <EmptyState
                        animation="snail"
                        // Shown by a switch with nothing else to show, the snail
                        // comes in at once; see `RetainedViewUnreadyContext`.
                        className={
                            use(RetainedViewUnreadyContext)
                                ? undefined
                                : "happy-conversation__loading-delayed"
                        }
                        description={t().conversation.conversationView.loadingDescription}
                        icon="chat"
                        size="panel"
                        title={t().conversation.conversationView.loading}
                    />
                </ScrollArea>
            ) : props.entries.length === 0 && props.leadingHeader === undefined ? (
                <ScrollArea
                    axes="both"
                    className="happy-conversation__empty"
                    data-happy-desktop-ui="conversation-empty"
                    viewportClassName="happy-conversation__empty-viewport"
                >
                    {props.emptyContent ?? (
                        <EmptyState
                            // A conversation with nothing in it is something small
                            // about to come out, so that is what it looks like.
                            animation="hatching-chick"
                            description={t().conversation.conversationView.emptyDescription}
                            icon="chat"
                            size="panel"
                            title={t().conversation.conversationView.empty}
                        />
                    )}
                </ScrollArea>
            ) : (
                <MarkdownLayoutCacheContext.Provider value={rowHeightCache.text}>
                    <MessageList
                        /* Inputs every row's estimate may read. The live status is
                       not one: only the final row reads it, as its successor,
                       and the list asks that row again with the footer. */
                        estimateDependencies={[
                            props.errorAssistance,
                            props.errorAssistanceUnavailable,
                            // Which actions a card offers sizes it; their identity does not.
                            props.failureActions?.onRetry === undefined,
                            props.failureActions?.onNewChat === undefined,
                            props.failureActions?.onSwitch === undefined,
                            props.failureCredits?.access,
                            props.failureCredits?.addedAt,
                            props.failureCredits?.account,
                            props.failureClock,
                            failureTargets,
                            currentFailureId,
                            // The labels the switch can show and which one it shows now.
                            switchTargets?.map(conversationFailureTargetLabel).join("\n"),
                            switchPreferred && conversationFailureTargetKey(switchPreferred),
                            props.viewerId,
                            props.people,
                            props.activityTreatment,
                            props.agentMessages,
                            rowExpansion,
                            conversationReferencesSignature(steering.transcript, props.references),
                            inlinePageGeneration,
                            inlinePages?.artifacts,
                            inlinePages?.spaceOpen !== undefined,
                            props.widgets?.items,
                            props.widgets?.removed,
                        ]}
                        estimateRowSize={(index, width) =>
                            conversationRowHeight(...rowGeometry(index, width))
                        }
                        cachedRowSize={(index, width) =>
                            conversationRowHeightCached(...rowGeometry(index, width))
                        }
                        prepareRowSize={(index, width) =>
                            conversationRowHeightPrepare(...rowGeometry(index, width))
                        }
                        estimateRows={conversationMediaRunRows(listEntries, mediaRuns, (entry) => {
                            if (entry.kind === "message") {
                                const fold =
                                    entry.message.sender?.kind === "human"
                                        ? messageExpanded(entry)
                                            ? "message-open"
                                            : "message-closed"
                                        : "";
                                const card = linkPreviewSignature(cardContentOf(entry));
                                const layouts = inlineLayouts.messages.get(entry.message.id);
                                if (layouts === undefined)
                                    return card === "" ? fold : `${fold}|${card}`;
                                let frames = "";
                                for (const layout of layouts.layouts.values())
                                    frames += mediaVideoFramesSignature(
                                        layout.members.map((member) => member.item),
                                        framesAt,
                                    );
                                return `${fold}|${layouts.signature}|${frames}|${card}`;
                            }
                            /* A section's row is one line whatever it holds. */
                            if (toolSections.sections.has(entryKey(entry))) return "section";
                            const placed = [
                                ...(inlineLayouts.hidden.get(entryKey(entry)) ?? []),
                            ].join(",");
                            const failure = requestFailureFor(entry);
                            if (failure)
                                return `${placed}|${failure.retry ? "retry" : "failed"}:${failure.message}`;
                            const presentation =
                                entry.kind === "agentActivity" && entry.activity.kind === "tool"
                                    ? entry.activity.tool.presentation
                                    : undefined;
                            const frames =
                                presentation?.type === "media"
                                    ? mediaVideoFramesSignature(presentation.items, framesAt)
                                    : "";
                            return frames === "" ? placed : `${placed}|${frames}`;
                        })}
                        estimateRowWidth={props.people ? contentWidth : agentContentWidth}
                        estimateVersion={textLayoutGeneration}
                        footer={workingStatusRow}
                        footerBefore={transcript.length}
                        /* The status and any queued message arrive with a
                           send, whoever made it, or with a retry or switch of a
                           failed turn; a reader at the bottom sees where the
                           reply will start rather than having it held below
                           the composer. */
                        footerFollowed={sendPending || replyNext || resumeNext}
                        footerReserveHeight={queuedStatusHeight}
                        followKey={props.steeringSendId}
                        liftKey={props.liftSendId}
                        {...(props.leadingHeader
                            ? {
                                  header: props.leadingHeader.content,
                                  headerHeight: props.leadingHeader.height,
                                  headerLift: props.leadingHeader.lift,
                              }
                            : {})}
                        footerHeight={workingStatusHeight}
                        initialScrollPosition={props.scrollPosition}
                        rowFallbackKey={(index) => listEntries[index]?.traceFoldTargetId}
                        rowAnchorKey={(index) => listEntries[index]?.traceFoldAnchorId}
                        // The conversation is this list's lifetime: switching to
                        // another one mounts its own list, which is what lets each
                        // restore its own position instead of inheriting one.
                        // Being taken to a message lays it out again there.
                        key={`${props.conversationId ?? ""}:${String(props.revealKey ?? 0)}`}
                        onScrollPositionChange={props.onScrollPositionChange}
                        onStartReached={props.onStartReached}
                        {...(props.onTracesSeen ||
                        props.onEntriesSeen ||
                        props.onBottomVisibleChange ||
                        props.onLinkPreviewRequest
                            ? {
                                  onVisibleRowsChange: (
                                      first: number,
                                      last: number,
                                      element: HTMLElement,
                                  ) => {
                                      traceList.current = element;
                                      props.onBottomVisibleChange?.(last >= listEntries.length - 1);
                                      const linkPreviewRequest = props.onLinkPreviewRequest;
                                      /* A screen's worth either side as well, so a card
                                         is usually there before its row scrolls in. */
                                      if (linkPreviewRequest)
                                          for (const entry of listEntries.slice(
                                              Math.max(0, first - LINK_PREVIEW_READ_AHEAD),
                                              last + 1 + LINK_PREVIEW_READ_AHEAD,
                                          )) {
                                              const url = linkPreviewUrlOf(entry);
                                              if (url !== undefined) linkPreviewRequest(url);
                                              // A link into this server is asked about as it was written.
                                              const own = happyCardUrlOf(entry);
                                              if (own !== undefined && own !== url)
                                                  linkPreviewRequest(own);
                                          }
                                      props.onTracesSeen?.(
                                          traceViewer,
                                          conversationTracesOnScreen(traceSpans, first, last),
                                      );
                                      props.onEntriesSeen?.(
                                          entriesViewer,
                                          conversationEntriesOnScreen(
                                              listEntries,
                                              toolSections.sections,
                                              first,
                                              last,
                                          ),
                                      );
                                  },
                              }
                            : {})}
                        jumpToEnd
                        /* Shimmers exactly while the status line spins: not on
                           a question or a wait, and on through delegation. */
                        jumpToEndWorking={
                            statusVisible &&
                            !awaitingInput &&
                            !scheduledWait &&
                            (delegating || props.workingWait === undefined)
                        }
                        /* A row among people keeps its whole gap above it and none
                           below, so the list makes up the difference: the newest
                           bubble stands the same 40px above the composer in a
                           channel as an agent's row does in its conversation. */
                        paddingEnd={props.people ? 40 : 24}
                        {...(props.people
                            ? {
                                  sections: listEntries.flatMap((entry, index) =>
                                      entry.kind === "notice" && entry.variant === "divider"
                                          ? [
                                                {
                                                    index,
                                                    key: entry.id,
                                                    head: <DayDivider label={entry.text} pill />,
                                                },
                                            ]
                                          : [],
                                  ),
                              }
                            : {})}
                        virtualize
                    >
                        {listEntries.map((entry, index) => {
                            const source = conversationRowSource(index);
                            const submission = submissionFor(entry);
                            const inlinePage = inlinePageOf(entry);
                            return (
                                <ConversationRow
                                    /* The key leads the spread props below so React
                                   takes its direct element path for each of the
                                   transcript's rows instead of copying props. */
                                    key={entry.kind === "message" ? entry.message.id : entry.id}
                                    {...((arrival) => (arrival === undefined ? {} : { arrival }))(
                                        entry.kind === "message"
                                            ? props.messageArrivals?.get(entry.message.id)
                                            : undefined,
                                    )}
                                    {...(inlinePage ? { inlinePage: inlinePage.props } : {})}
                                    {...(linkPreviewPending(entry) ? { revealHeld: true } : {})}
                                    errorAssistance={errorAssistanceFor(entry)}
                                    failure={failureFor(entry)}
                                    onErrorAssistanceRequest={props.onErrorAssistanceRequest}
                                    onInvalidMessageReport={props.onInvalidMessageReport}
                                    activityMotion={props.motion}
                                    activityTreatment={props.activityTreatment}
                                    {...(props.agentMessages === undefined
                                        ? {}
                                        : { agentMessages: props.agentMessages })}
                                    {...(props.streamingCaret === undefined
                                        ? {}
                                        : { streamingCaret: props.streamingCaret })}
                                    {...(entry.kind === "message" && entry.contextNote !== undefined
                                        ? { contextNote: entry.contextNote }
                                        : {})}
                                    activityAuthor={
                                        props.agentAuthor &&
                                        (conversationAgentRowStartsGroup(source, index) ||
                                            conversationTurnStatusStartsGroup(source, index))
                                            ? props.agentAuthor
                                            : undefined
                                    }
                                    className={conversationRowClassNameRevealed(
                                        conversationRowClassNameQueued(
                                            conversationRowClassName(
                                                source,
                                                index,
                                                index < transcript.length && statusVisible,
                                                props.viewerId,
                                            ),
                                            index >= transcript.length,
                                        ),
                                        props.revealEntryKey !== undefined &&
                                            entryKey(entry) === props.revealEntryKey,
                                    )}
                                    {...((people) => (people ? { people } : {}))(
                                        conversationMessagePeople(source, index, {
                                            people: props.people ?? "agent",
                                            ...(index === transcript.length && index > 0
                                                ? { underStatus: true }
                                                : {}),
                                            viewerId: props.viewerId,
                                        }),
                                    )}
                                    textLayoutGeneration={textLayoutGeneration}
                                    {...(props.people ? { separators: "pill" as const } : {})}
                                    entry={entry}
                                    grouped={
                                        entry.kind === "message"
                                            ? conversationMessageGrouped(source, index)
                                            : undefined
                                    }
                                    {...((run) =>
                                        run
                                            ? {
                                                  ownRunText: run.text,
                                                  ownRunMessageCount: run.count,
                                              }
                                            : {})(
                                        conversationOwnRun(
                                            source,
                                            index,
                                            props.viewerId,
                                            index < transcript.length ? 0 : transcript.length,
                                        ),
                                    )}
                                    onImageOpen={props.onImageOpen}
                                    {...((artifact) =>
                                        artifact ? { artifactPreview: artifact } : {})(
                                        artifactPreviewOf(entry),
                                    )}
                                    {...((preview) =>
                                        preview
                                            ? {
                                                  linkPreview: preview,
                                                  linkPreviewImageSource:
                                                      props.linkPreviewImageSource,
                                                  onLinkPreviewImageOpen:
                                                      props.onLinkPreviewImageOpen,
                                              }
                                            : {})(linkPreviewOf(entry))}
                                    onAttachmentOpen={props.onAttachmentOpen}
                                    onMessageAction={props.onMessageAction}
                                    {...(props.onForwardedFromOpen
                                        ? { onForwardedFromOpen: props.onForwardedFromOpen }
                                        : {})}
                                    {...(props.onReplyToOpen
                                        ? { onReplyToOpen: props.onReplyToOpen }
                                        : {})}
                                    {...(props.onReactionSet
                                        ? { onReactionSet: props.onReactionSet }
                                        : {})}
                                    {...(props.onPinSet ? { onPinSet: props.onPinSet } : {})}
                                    {...(props.onStickerPackOpen
                                        ? { onStickerPackOpen: props.onStickerPackOpen }
                                        : {})}
                                    {...(entry.kind === "message" &&
                                    props.pinnedMessageIds?.has(entry.messageId ?? entry.message.id)
                                        ? { pinned: true, pinMarked: pinMarks.has(entryKey(entry)) }
                                        : {})}
                                    {...receiptOf(entry)}
                                    {...(props.onMessageShare
                                        ? { onMessageShare: props.onMessageShare }
                                        : {})}
                                    {...(props.messageForward
                                        ? { messageForward: props.messageForward }
                                        : {})}
                                    {...(props.messageReply
                                        ? { messageReply: props.messageReply }
                                        : {})}
                                    {...(props.onMessageLinkCopy
                                        ? { onMessageLinkCopy: props.onMessageLinkCopy }
                                        : {})}
                                    onPersonOpen={props.onPersonOpen}
                                    onRequestAnswer={props.onRequestAnswer}
                                    onRequestSelectionChange={props.onRequestSelectionChange}
                                    onEntryExpandedChange={entryExpandedChange}
                                    messageExpanded={
                                        entry.kind === "message" &&
                                        entry.message.sender?.kind === "human"
                                            ? messageExpanded(entry)
                                            : undefined
                                    }
                                    requestSelection={
                                        entry.kind === "request"
                                            ? props.requestSelections?.get(entry.request.requestId)
                                            : undefined
                                    }
                                    onToolSelect={props.onToolSelect}
                                    quoteSources={quoteSources}
                                    {...(props.onToolMediaOpen
                                        ? { onToolMediaOpen: props.onToolMediaOpen }
                                        : {})}
                                    {...((run) => (run ? { mediaRun: run } : {}))(
                                        mediaRuns.get(entryKey(entry)),
                                    )}
                                    {...placedOf(entry)}
                                    {...((section) => (section ? { toolSection: section } : {}))(
                                        toolSections.sections.get(entryKey(entry)),
                                    )}
                                    onDelegationSelect={props.onDelegationSelect}
                                    now={
                                        conversationEntryReadsNow(entry) ||
                                        toolSections.sections.get(entryKey(entry))?.live
                                            ? props.now
                                            : undefined
                                    }
                                    {...(props.onFileOpen ? { onFileOpen: props.onFileOpen } : {})}
                                    {...(props.onFileLinkOpen
                                        ? { onFileLinkOpen: props.onFileLinkOpen }
                                        : {})}
                                    {...(props.onLinkOpen ? { onLinkOpen: props.onLinkOpen } : {})}
                                    {...(props.references ? { references: props.references } : {})}
                                    {...(props.linkOpenDefault
                                        ? { linkOpenDefault: props.linkOpenDefault }
                                        : {})}
                                    onTraceToggle={props.onTraceToggle}
                                    /* Either kind of row can be the one a turn hung
                                   its control on: the answer when the turn is
                                   folded up, the row its work starts on when it
                                   is open. */
                                    traceOpen={conversationEntryTraceOpen(
                                        entry,
                                        props.expandedTurnIds,
                                    )}
                                    requestError={
                                        submission?.status === "failed"
                                            ? submission.error
                                            : undefined
                                    }
                                    requestRetryAnswers={
                                        submission?.status === "failed"
                                            ? submission.answers
                                            : undefined
                                    }
                                    requestPending={submission?.status === "pending"}
                                    rowExpanded={rowExpanded(entry)}
                                    viewerId={props.viewerId}
                                />
                            );
                        })}
                    </MessageList>
                </MarkdownLayoutCacheContext.Provider>
            )}

            <QuoteSourcesContext.Provider value={quoteSources}>
                {props.dock}
            </QuoteSourcesContext.Provider>

            {topUpOpen && props.failureCredits ? (
                <CreditTopUpDialog
                    {...props.failureCredits.topUp}
                    onClose={() => setTopUpFor(undefined)}
                />
            ) : null}
            {props.overlay ? <WindowOverlay>{props.overlay}</WindowOverlay> : null}
            <MessageQuoteSelection sources={quoteSources} />
        </section>
    );
}

/**
 * One transcript row, memoized: a streamed delta, a status change, or the
 * clock's tick re-renders the rows whose props changed rather than every row
 * on screen (measured: about twenty rows and their Markdown on each delta
 * without it). The contract is that every prop a row receives is its own
 * entry, a value derived from that entry, or a value that stays the same
 * across renders — so the row's expansion handler takes the entry, and the
 * clock reaches only the rows that read it.
 */
const ConversationRow = memo(function ConversationRow(
    props: Omit<ConversationEntryViewProps, "onRowExpandedChange"> & {
        readonly onEntryExpandedChange: (entry: ConversationEntry, expanded: boolean) => void;
        /** Its size waits on something still being read: the list is not shown before it. */
        readonly revealHeld?: boolean;
    },
) {
    const { onEntryExpandedChange, revealHeld, ...entryProps } = props;
    return (
        <>
            <ConversationEntryView
                {...entryProps}
                onRowExpandedChange={(expanded) => onEntryExpandedChange(props.entry, expanded)}
            />
            {revealHeld ? <MessageListRevealHoldMark /> : null}
        </>
    );
});

/** Delegated agents draw their clock from the current time. */
function conversationEntryReadsNow(entry: ConversationEntry): boolean {
    return entry.kind === "delegation";
}

function initialsOf(displayName: string): string {
    return displayName
        .split(/\s+/u)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");
}
