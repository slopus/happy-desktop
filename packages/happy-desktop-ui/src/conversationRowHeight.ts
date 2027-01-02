import {
    entryKey,
    type AgentTurnTraceSummary,
    type ConversationAttachment,
    type ConversationEntry,
    type ConversationErrorAssistance,
    type ConversationMediaItem,
    type ConversationMediaLayout,
    type ConversationRequest,
    type ConversationToolCall,
} from "happy-desktop-state";
import { toolCheckoutFailureLines } from "./toolCheckoutFailures";
import { happyCallEntryCardHeight } from "./happyCallGeometry";
import { MESSAGE_RECEIPT_WIDTH, UNREAD_DIVIDER_HEIGHT } from "./Message";
import { conversationStickerSize, stickerBox, stickersOnly } from "./Sticker";
import { CONVERSATION_VIDEO_WIDTH, conversationVideoAspect } from "./ConversationInlineVideo";
import {
    conversationDeletedMessage,
    conversationMessageReferences,
    conversationMessageText,
    conversationMessageTime,
} from "./conversationMessagePresentation";
import { agentBriefLines } from "./agentBrief";
import {
    conversationAgentRowStartsGroup,
    conversationEntryPrecedesActivity,
    conversationEntryResumesAfterActivity,
    conversationMessageClosedByStatus,
    conversationMessageContinued,
    conversationMessageGrouped,
    conversationPeopleRun,
    type ConversationBubbles,
    type ConversationPeopleRun,
    conversationTurnStatusAfterActivity,
    conversationTurnStatusEmpty,
} from "./conversationMessageGrouped";
import {
    asideTimeWidth,
    controlLabelNaturalWidth,
    errorRichTextHeight,
    errorTextHeight,
    markdownBodyHeight,
    markdownBodyPrepare,
    markdownBodyWidth,
    plainTextBodyWidth,
    plainTextHeight,
    MESSAGE_PLAIN_LINE_HEIGHT,
    messageTextLayoutCacheCreate,
    messageTextLayoutCacheRefresh,
    messageTextLayoutCacheSettledClear,
    monoOutputTextHeight,
    monoTextNaturalWidth,
    noticeTextHeight,
    conversationNoticeTextHeight,
    uiTextHeight,
    uiTextNaturalWidth,
    textLayoutCssSize,
    type MessageTextLayoutCache,
} from "./messageTextLayout";
import {
    messageReferencesNamed,
    messageReferencesPlainText,
    messageReferencesResolve,
    messageReferencesSignature,
    messageNamedKey,
    type MessageNamed,
    type MessageReferences,
} from "./messageReferences";
import {
    messagePlainFoldLabels,
    messageBodyFormat,
    type MessageBodyFormat,
} from "./messagePlainText";
import {
    artifactCardHeight,
    INLINE_PAGE_TITLE_HEIGHT,
    inlinePageHeight,
    type InlinePageGeometry,
} from "./inlinePageFit";
import { SYSTEM_NOTIFICATION_HEIGHT } from "./systemNotification";
import { agentTraceMetaStats, agentTraceMetaTitle } from "./agentTraceMeta";
import { conversationErrorTitle } from "./conversationErrorTitle";
import { conversationErrorAssistanceText } from "./conversationErrorAssistanceText";
import { conversationErrorDetails } from "./conversationErrorDetails";
import {
    conversationFailureCardLayout,
    conversationFailureDetails,
    conversationFailureMessage,
    type ConversationFailureClock,
} from "./conversationFailureText";
import type { ConversationSwitchTarget } from "./conversationSwitchTargets";
import {
    MESSAGE_MEDIA_LIMITS,
    MESSAGE_MEDIA_MAX,
    MESSAGE_MEDIA_MAX_WIDTH,
    conversationMediaPlan,
    mediaColumnsPlan,
    mediaFlowGeometry,
    mediaFlowHeight,
    mediaJustifiedPlan,
    MEDIA_MODEL_TILE_HEIGHT,
    type MediaFlowImage,
} from "./mediaLayout";
import { modelFormatOf } from "./modelViewer/modelFormat";
import { mediaItemsFramed, mediaVideoFramesSignature } from "./mediaVideoFrames";
import { mediaTreeHeight } from "./MediaTree";
import { userInputRuleText } from "./userInputRule";
import { conversationMediaRunSignature, type ConversationMediaRun } from "./conversationMediaRuns";
import {
    conversationMediaVisible,
    messageInlineLayoutKey,
    type MessageInlineLayouts,
} from "./conversationInlineLayouts";
import { AGENT_WORKING_STATUS_ROW_HEIGHT } from "./AgentWorkingStatus";
import {
    linkPreviewBlockHeight,
    linkPreviewCardLayout,
    linkPreviewSignature,
    LINK_PREVIEW_ARTIFACT_MIN_MEASURE,
    LINK_PREVIEW_GAP,
    LINK_PREVIEW_PADDING,
    type LinkPreviewCardLayout,
    type LinkPreviewContent,
} from "./linkPreviewLayout";
import { t } from "happy-desktop-i18n";

/** The same footer geometry for the live row and the room a queued turn will need. */
export function conversationWorkingStatusHeight(input: {
    readonly visible: boolean;
    readonly closesMessage: boolean;
}): number {
    return input.visible ? (input.closesMessage ? 32 : AGENT_WORKING_STATUS_ROW_HEIGHT) : 0;
}

/**
 * Height of one conversation row, computed from the entry and the list's measure
 * alone — no mounted element, no render.
 *
 * The virtualizer needs a size for every row, including the thousands nobody has
 * scrolled to. Estimating them all at one constant makes the scrollbar
 * proportions fiction and turns each newly reached row into a visible
 * correction. Modelling height per entry kind removes that: free text is laid
 * out with Pretext, an activity row is a known constant, and an image box is
 * arithmetic on its intrinsic dimensions.
 *
 * This model is the row's geometry; mounted rows are never observed or measured.
 * A kind that deliberately has no detailed model returns `undefined` and takes
 * the list's fixed fallback height.
 *
 * Every constant mirrors `styles/message.css`, `styles/conversation.css`,
 * `styles/chat-conversation.css`, and `styles/agent-activity-row.css`. They are
 * duplicated deliberately: reading them from the cascade needs the element this
 * module exists to avoid mounting. A change to that CSS must be made here too.
 */
export type ConversationSurface = "conversation" | "chat";
export type ConversationRowContext = {
    /** The scroll port's content width in px. */
    readonly width: number;
    /** Messages with reactions end in a "+" that adds another. */
    readonly reactionAdd?: boolean;
    /** Which surface's row padding applies; the two chrome scales differ. */
    readonly surface: ConversationSurface;
    /** Identity of the reader, so their own messages take the own geometry. */
    readonly viewerId?: string;
    /** Activity-row chrome used by the owning conversation surface. */
    readonly activityTreatment?: "detailed" | "focused";
    /** How the agent's messages are drawn: as prose, or as bubbles (`agentBubble`). */
    readonly agentMessages?: "prose" | "bubbles";
    /** Explicit disclosure state supplied by the UI owner; never inferred from a row. */
    readonly expanded?: boolean;
    /** Explicit per-message reading choice; absent on surfaces without compact sends. */
    readonly messageExpanded?: boolean;
    /** A live status footer follows the final agent message. */
    readonly liveStatus?: boolean;
    readonly errorAssistance?: ConversationErrorAssistance;
    /** What a failure card on this row offers, which sets the buttons it lays out. */
    readonly failure?: ConversationFailureRowContext;
    /** A question's failed answer, drawn as a banner under it until it is sent again. */
    readonly requestFailure?: ConversationRequestFailureRowContext;
    /**
     * What the Happy references in message bodies read as now. A reference is
     * laid out as its live title, the words the reader sees, so the row is
     * sized from the same resolution the body renders.
     */
    readonly references?: MessageReferences;
    /**
     * The page this row's tool call shows inline, as its owner holds it: where
     * it sits, whether it is collapsed, and the height its page last reported.
     */
    readonly inlinePage?: InlinePageGeometry;
    /** This row's part in a run of calls whose pictures form one grid. */
    readonly mediaRun?: ConversationMediaRun;
    /** This call's pictures a reply placed in its own layout, which its row no longer draws. */
    readonly mediaPlaced?: ReadonlySet<number>;
    /** The layouts this reply draws, and its text with each one's placeholder. */
    readonly messageLayouts?: MessageInlineLayouts;
    /** The preview of the link a person's message carries, once there is one to draw. */
    readonly linkPreview?: LinkPreviewContent;
    /**
     * This row opens a run of tool calls and draws it as one section: a
     * single line, live or ended, whatever the run holds.
     */
    readonly toolSection?: boolean;
    /** The transcript is among people; see `ConversationPeople`. */
    readonly people?: ConversationBubbles;
    /**
     * The row is the first under the live status line: queued steering, which
     * the line parts from the transcript above it. Its bubble opens a run
     * there, as it will under the settled status once the turn takes it.
     */
    readonly underStatus?: boolean;
};
export type ConversationFailureRowContext = {
    /** The conversation has not moved past this failure, so its actions are offered. */
    readonly current: boolean;
    readonly actions: {
        readonly retry: boolean;
        readonly newChat: boolean;
        readonly switch: boolean;
        /** Billing, offered only on a failure whose team's Happy credits ran out. */
        readonly billing?: boolean;
    };
    /** Every account the turn can continue on; the switch is offered only with one. */
    readonly switchTargets?: readonly ConversationSwitchTarget[];
    /** The picked switch target's key, which sets the split button's label. */
    readonly target?: string;
    readonly clock?: ConversationFailureClock;
};
export type ConversationRequestFailureRowContext = {
    /** Why the answer was not sent, the banner's message. */
    readonly message: string;
    /** The banner offers Retry. */
    readonly retry: boolean;
};
/** A failure card whose owner offers nothing: its message and nothing else. */
const FAILURE_ROW_INERT: ConversationFailureRowContext = {
    current: false,
    actions: { retry: false, newChat: false, switch: false, billing: false },
};
function smallButtonWidth(label: string, cache: MessageTextLayoutCache | undefined): number {
    return controlLabelNaturalWidth(label, 12, 700, 0.12, cache) + SMALL_BUTTON_CHROME;
}
type CachedRowHeight = { readonly value: number | undefined };
type Dictionary<T> = Record<string, T | undefined>;
type CachedEntryHeights = {
    readonly entry: ConversationEntry;
    readonly variants: Dictionary<CachedRowHeight>;
};
const dictionaryCreate = <T>(): Dictionary<T> => Object.create(null) as Dictionary<T>;
export interface ConversationRowHeightCache {
    /** Font generation of row results, independent of other text-cache consumers. */
    generation: number;
    /** Immutable-entry results at every width this conversation has occupied. */
    rows: Dictionary<CachedEntryHeights>;
    /** How many entries `rows` holds. */
    size: number;
    /** Prepared text and final text-layout results owned by this conversation. */
    readonly text: MessageTextLayoutCache;
}
/** Creates the row-layout cache for one conversation; the view bounds its lifetime. */
export function conversationRowHeightCacheCreate(): ConversationRowHeightCache {
    const text = messageTextLayoutCacheCreate();
    return {
        generation: text.generation,
        rows: dictionaryCreate(),
        size: 0,
        text,
    };
}
/**
 * A transcript lets go of its oldest rows as it keeps growing, but its cache would keep their
 * results for as long as the conversation stays open. Once it holds results for twice the rows
 * the transcript still has, it keeps only theirs and forgets its settled text layout, so what one
 * conversation retains stays proportional to what it shows.
 */
export function conversationRowHeightCachePrune(
    cache: ConversationRowHeightCache,
    entries: readonly ConversationEntry[],
): void {
    if (cache.size <= Math.max(ROW_CACHE_PRUNE_MINIMUM, entries.length * 2)) return;
    const rows = dictionaryCreate<CachedEntryHeights>();
    let size = 0;
    for (const entry of entries) {
        const id = entryKey(entry);
        const kept = cache.rows[id];
        if (kept === undefined || rows[id] !== undefined) continue;
        rows[id] = kept;
        size += 1;
    }
    cache.rows = rows;
    cache.size = size;
    messageTextLayoutCacheSettledClear(cache.text);
}
/** Below this many cached rows a conversation is never pruned. */
const ROW_CACHE_PRUNE_MINIMUM = 600;
/* Set while `conversationRowHeightCached` asks: a miss is recorded, not laid out. */
let cacheProbe: { missed: boolean } | undefined;
function rowHeightCached(
    cache: ConversationRowHeightCache | undefined,
    entry: ConversationEntry,
    key: string,
    calculate: () => number | undefined,
): number | undefined {
    if (!cache) return calculate();
    messageTextLayoutCacheRefresh(cache.text);
    if (cache.generation !== cache.text.generation) {
        cache.rows = dictionaryCreate();
        cache.size = 0;
        cache.generation = cache.text.generation;
    }
    const id = entryKey(entry);
    let cachedEntry = cache.rows[id];
    if (!cachedEntry || cachedEntry.entry !== entry) {
        if (!cachedEntry) cache.size += 1;
        cachedEntry = { entry, variants: dictionaryCreate() };
        cache.rows[id] = cachedEntry;
    }
    const hit = cachedEntry.variants[key];
    if (hit) return hit.value;
    if (cacheProbe) {
        cacheProbe.missed = true;
        return undefined;
    }
    const value = calculate();
    cachedEntry.variants[key] = { value };
    return value;
}
const NO_REFERENCES: readonly MessageNamed[] = [];
/* The references each entry's laid-out body names. An entry is immutable, so
   its parse lives exactly as long as the entry does. */
const entryReferences = new WeakMap<ConversationEntry, readonly MessageNamed[]>();
function conversationEntryReferences(entry: ConversationEntry): readonly MessageNamed[] {
    const text =
        entry.kind === "message"
            ? entry.message.text
            : entry.kind === "agentActivity" &&
                (entry.activity.kind === "reasoning" || entry.activity.kind === "agentMessage")
              ? entry.activity.text
              : entry.kind === "agentActivity" && entry.activity.kind === "tool"
                ? entry.activity.tool.brief?.text
                : undefined;
    if (text === undefined) return NO_REFERENCES;
    let named = entryReferences.get(entry);
    if (!named) {
        named = messageReferencesNamed(text);
        entryReferences.set(entry, named);
    }
    return named;
}
/**
 * What every reference the rows of `entries` are laid out with reads as now,
 * once per distinct reference. Row heights read nothing else from
 * `MessageReferences`, so this changes when one of those titles does, or a
 * reference is named for the first time — not on every new `references`
 * object an owner happens to be handed.
 */
export function conversationReferencesSignature(
    entries: readonly ConversationEntry[],
    references: MessageReferences | undefined,
): string {
    const seen = new Set<string>();
    let signature = "";
    for (const entry of entries)
        for (const reference of conversationEntryReferences(entry)) {
            const key = messageNamedKey(reference);
            if (seen.has(key)) continue;
            seen.add(key);
            signature += `${key}\u0000${messageReferencesSignature([reference], references)}\u0000`;
        }
    return signature;
}
/**
 * `--happy-content-measure`. Every chat centres its scrolling column at this
 * readable measure — `.happy-conversation` in `conversation.css`,
 * `.happy-chat-conversation` in `terminal-panel.css`, and a chat Surface in
 * `happy-agent-surfaces.css` — so a wide window does not widen a row, and
 * neither does its text measure.
 */
export const CONTENT_MEASURE = 960;
/** Vertical chrome around a message body, by author treatment and grouping. */
const MESSAGE_CHROME = {
    conversation: { agent: [57, 4], agentBubble: [63, 24], incoming: [77, 28], own: [52, 28] },
    chat: { agent: [41, 16], agentBubble: [61, 36], incoming: [77, 28], own: [52, 28] },
} as const;
/**
 * `.happy-conversation__resumed` raises an agent row's top padding to 8px when
 * its prose resumes after a tool run, replacing whichever padding grouping had
 * given it. Only the top edge changes.
 */
const RESUMED_PADDING_TOP = 8;
const CONVERSATION_AGENT_PADDING_TOP = { leading: 16, grouped: 2 } as const;
/**
 * `.happy-conversation__continues` gives prose the same 8px on the way into a
 * tool run that `.happy-conversation__resumed` gives it on the way out, and
 * `.happy-conversation__closing` trims an answer's trailing padding to 4px so
 * the status closing it sits a paragraph break away.
 * `.happy-conversation__continued` trims a leading row to the grouped 2px when
 * the same reply goes on in the next row. Only the bottom edge changes.
 */
const CONTINUES_PADDING_BOTTOM = 8;
const CLOSING_PADDING_BOTTOM = 4;
const CONVERSATION_AGENT_PADDING_BOTTOM = { leading: 16, grouped: 2 } as const;
/**
 * `[data-agent-bubble]` keeps a run of the agent's bubbles 4px apart, its first
 * included: the row leading the run trails by the grouped 2px, not 16px.
 */
const CONVERSATION_AGENT_BUBBLE_PADDING_BOTTOM = 2;
/**
 * `--happy-chat-text-end`: the agent's text column ends this far before a
 * row's trailing edge, which with the scrollport's 8px bar lane balances the
 * 59px it starts at on the leading side.
 */
const AGENT_TEXT_END = 51;
/** Horizontal chrome: row padding, then the 76% bubble cap, then bubble padding. */
const AGENT_INSET = 30 + AGENT_TEXT_END;
/** CSS rounds each padding edge separately at native zoom. */
function agentInset(): number {
    return textLayoutCssSize(30) + textLayoutCssSize(AGENT_TEXT_END);
}
/**
 * In an agent's conversation the reader's own bubble ends where the agent's
 * text does, its words on that edge and the bubble standing out by its 11px:
 * its row's 28px trailing inset grows by this much.
 */
const AGENT_OWN_LANE = AGENT_TEXT_END - 11 - 28;
function agentOwnLane(context: Pick<ConversationRowContext, "people" | "surface">, own: boolean) {
    return own &&
        context.surface === "conversation" &&
        (context.people === undefined || context.people === "agent")
        ? AGENT_OWN_LANE
        : 0;
}
const INCOMING_INSET = 50;
const OWN_INSET = 48;
const BUBBLE_CAP = 0.76;
const BUBBLE_PADDING = 24;
/** A bubble's own top and bottom padding, which a row without a body has none of. */
const BUBBLE_PADDING_BLOCK = 20;
/**
 * `.happy-message[data-peer]`: a row among people keeps its whole gap above
 * it, 2px under a neighbour of its own run and 8px where it opens one, so a
 * new message never changes the row before it.
 */
const PEOPLE_PADDING = { opens: 8, within: 2 } as const;
/**
 * `.happy-message[data-peer-leads]`: in an agent's conversation a run of
 * bubbles opens 16px under whatever is not a bubble, the agent's reply or a
 * status line, as a fresh author's row does there. What follows the run keeps
 * its own gap above it, so a row arriving never changes the bubble before it.
 */
const PEOPLE_PADDING_BESIDE_AGENT = 16;
/**
 * `.happy-day-divider[data-pill]` and `.happy-unread-divider[data-pill]`: a
 * 24px pill with 16px above it and 8px below, which the 8px of the run it
 * opens makes 16px too.
 */
export const PEOPLE_SEPARATOR_HEIGHT = 48;
/**
 * Among people someone else's bubble stands 20px from the row's leading edge,
 * as the reader's own does from the trailing one, not an incoming row's 18px.
 */
const PEOPLE_INCOMING_INSET = INCOMING_INSET + 2;
/**
 * `.happy-message[data-peer-lane]`: the lane every bubble keeps clear in a
 * group, on its left for someone else's, where the face closing each run
 * stands, and on its right for the reader's own, so both edges stand the same
 * 48px in: the row's 48px padding in place of the 20px it has without one.
 */
export const PEOPLE_FACE_LANE = 28;
/**
 * `.happy-conversation[data-people="agent"] .happy-message-list__content`: in
 * an agent's conversation every row stands 29px further in, so the face that
 * closes a teammate's run fits on its left, 8px off their bubble, while the
 * agent's words and the bubble's share one start line.
 */
const AGENT_FACE_LANE = 29;
/** `.happy-message__peer-name`: the 18px name line under the 2px that lowers it. */
const PEOPLE_NAME_HEIGHT = 20;
/**
 * `.happy-message[data-peer] .happy-message__body`: a bubble among people
 * pads 6px above and 5px below and 11px at each side, and is never wider than
 * 480px however wide the window.
 */
const PEOPLE_BUBBLE_PADDING_BLOCK = 11;
const PEOPLE_BUBBLE_PADDING = 22;
const PEOPLE_BUBBLE_MAX = 480;
/** `.happy-message[data-peer] .happy-message__hover-meta`: the clear 12px between the last word and the time. */
const PEOPLE_TIME_GAP = 12;
/** `.happy-message__peer-bar`: the name's own bar over a message with no text. */
const PEOPLE_NAME_BAR_HEIGHT = 28;
/** The transparent-until-hover time that shares an own message's bubble line. */
const ASIDE_TIME_GAP = 8;
/** Inline grouped-message metadata: NBSP plus `.happy-message__hover-meta` padding. */
const GROUPED_TRAILING_META_PADDING = 8;
/** Six-pixel flex gaps on both sides of the metadata separator. */
const GROUPED_TRAILING_META_GAPS = 12;
/** Two-pixel dot separating a trace accessory from the timestamp. */
const GROUPED_TRAILING_META_SEPARATOR = 2;
/** Gaps around the optional two-pixel separator inside trace metadata. */
const TRACE_META_GAPS = 12;
const TRACE_META_SEPARATOR = 2;
/** `.happy-message__media` — its top margin under a body, and without one. */
const MEDIA_MARGIN = 8;
const MEDIA_MARGIN_BARE = 4;
/** Linked attachment cards: 64px cards, 4px gaps, and the message slot's top inset. */
const ATTACHMENT_CARD_HEIGHT = 64;
const ATTACHMENT_CARD_GAP = 4;
/** Collapsed `.happy-agent-activity-row` heights, by activity kind. */
const ACTIVITY_HEIGHT = { tool: 32, labeled: 32, reasoning: 40, agentMessage: 32 } as const;
/** `.happy-agent-activity__line`, which a shown Gen UI card's row leaves out. */
const ACTIVITY_LINE_HEIGHT = 20;
/** Expanded reasoning: outer/header/gap chrome around its Markdown body. */
const REASONING_ACTIVITY_CHROME = 44;
/** The same chrome on an agent message, which rests on the tighter tool rhythm. */
const AGENT_MESSAGE_ACTIVITY_CHROME = 36;
/** `.happy-agent-activity__brief`: 4px above it, 13/18 lines, 4px above the open message. */
const BRIEF_GAP = 4;
const BRIEF_LINE_HEIGHT = 18;
/** The brief's inset: the row's 14px glyph and its 6px gap. */
const BRIEF_INSET = 20;
/** Expanded shell row: outer/header/body chrome around pre-wrapped 12/18 output. */
const SHELL_ACTIVITY_CHROME = 60;
const SHELL_ACTIVITY_OUTPUT_INSET = 36;
const ACTIVITY_ROW_INSET = { detailed: 126, focused: 60 } as const;
/**
 * The same inset on the row a tool-first turn opens with, inside the Message
 * that carries the agent's identity line: the message's 30px leading inset,
 * then a detailed row ends on prose's 64px trailing edge while a focused row
 * keeps its own 30px on top of the message's 30px.
 */
const ACTIVITY_LEAD_INSET = { detailed: AGENT_INSET, focused: 90 } as const;
/** Tool-first Message: 16px top inset + 20px identity row, then no lower chrome. */
const ACTIVITY_LEAD_CHROME = 36;
/**
 * A lead row holding a run of activity restores the meta row's margin, because
 * the identity line opens its own boundary onto the run beneath it. Only a lead
 * whose content is an activity row pays it.
 */
const ACTIVITY_LEAD_RUN_SEPARATION = 6;
/** One delegated agent row: 20px call + 20px metadata + 4px vertical inset. */
const DELEGATION_HEIGHT = 44;
/** A summary row's toggle, and each detail line it opens onto. */
const SUMMARY_HEIGHT = 36;
/** `InvalidMessageLine`: its 28px line and 4px above and below. */
const INVALID_MESSAGE_HEIGHT = 36;
/** `ServiceMessageLine`: its one 20px line and 8px above and below. */
const SERVICE_MESSAGE_HEIGHT = 36;
/** A settled GenUI Form's one line (genui-form.css). */
const FORM_RECORD_HEIGHT = 36;
/** `HappyCallRow` outside a transcript among people: its card, 8px above and below. */
const CALL_ROW_PADDING = 16;
const SUMMARY_DETAIL_HEIGHT = 22;
const SUMMARY_DETAILS_PADDING = 6;
/** `.happy-day-divider` — 20px padding around a 20px label that never wraps. */
export const DIVIDER_HEIGHT = 60;
/** Centered `.happy-system-notice`: 16px padding above and below. */
const NOTICE_CHROME_CENTER = 32;
const NOTICE_INSET = 50;
/** Error card: 14px icon and the 8px gap beside the text. */
const ERROR_TEXT_INSET = 22;
/** Error card: 6px vertical padding per side, plus 4px between heading and reason. */
const ERROR_TEXT_CHROME = 16;
/**
 * The shared `--happy-chat-frame-outset`: a frame in a transcript stands out
 * from the text column by this much on either side, and what it holds sits
 * this far inside it.
 */
const CHAT_FRAME_OUTSET = 12;
/**
 * `--happy-chat-frame-text-inset`: a frame's inset above or below a 20px line
 * of 14px text, whose glyphs sit 3px into the line.
 */
const CHAT_FRAME_TEXT_INSET = CHAT_FRAME_OUTSET - 3;
/** Failure card: the row's 6px above and below its frame. */
const FAILURE_CHROME = 2 * 6;
/** Failure card: between the message, the detail under it and the row of buttons. */
const FAILURE_SECTION_GAP = 12;
/** Failure card: between the message line and the record of what was done. */
const FAILURE_RESOLUTION_GAP = 6;
/** `.happy-conversation-failure-card__actions` padding under its buttons. */
const FAILURE_ACTIONS_FOOT = 4;
/** Failure card Details: its line, the gap to its rows, and the gap between them. */
const FAILURE_REQUEST_BAR = 28;
const FAILURE_REQUEST_GAP = 8;
const FAILURE_REQUEST_ROW_GAP = 4;
/** Failure card Details: the label column and its gap to the value. */
const FAILURE_REQUEST_LABEL = 96 + 12;
/** A command box: 5px padding per side, the 2px gap and the 20px copy button. */
const FAILURE_CODE_EXTRA = 32;
/** Small Button: 28px tall, 10px padding and a 1px border per side, 12/700 at 0.01em. */
const SMALL_BUTTON_HEIGHT = 28;
const SMALL_BUTTON_CHROME = 22;
/** Transcript request chrome from happy-agent-chat.css / approval-card.css. */
/* Questions share the agent's 16px/24px prose and column. Options reserve only
   the 18px checkbox and its 12px gap; a free-form reply line has no inner padding. */
const USER_INPUT_HORIZONTAL_MARGIN = AGENT_INSET;
/** `.happy-agent-input[data-variant="card"]`: the row's 6px above and below its frame. */
const USER_INPUT_CHROME = 2 * 6;
/** The prompt's gap after its Markdown context. */
const USER_INPUT_CONTEXT_GAP = 12;
const USER_INPUT_OPTION_HORIZONTAL_CHROME = 30;
/** A 20px label line, followed by 4px before the question's prose. */
const USER_INPUT_QUESTION_LEGEND_CHROME = 24;
/** `.happy-agent-input__eyebrow`: name and rule 8px apart, wrapping 8px below. */
const USER_INPUT_EYEBROW_GAP = 8;
const USER_INPUT_EYEBROW_LINE = 20;
const USER_INPUT_QUESTION_GAP = 20;
const USER_INPUT_CONTENT_INSET = 8;
const USER_INPUT_OPTION_GAP = 4;
/** `.happy-agent-input__answer-label`: one 24px line, ellipsized. */
const USER_INPUT_ANSWER_LINE = 24;
const USER_INPUT_OPTION_VERTICAL_PADDING = 8;
/** 12px parent gap, 4px padding either side of the 28px button. */
const USER_INPUT_FOOTER_HEIGHT = 48;
/** `.happy-agent-input` gap above the failed answer's banner. */
const USER_INPUT_BANNER_GAP = 12;
/** `.happy-banner`: 12px padding and a 1px border per side, 44px at the least. */
const BANNER_VERTICAL_CHROME = 26;
const BANNER_HORIZONTAL_CHROME = 30;
const BANNER_MIN_HEIGHT = 44;
/** `.happy-banner` gap between its text and its action, and between title and message. */
const BANNER_ACTION_GAP = 12;
const BANNER_TITLE_GAP = 4;
const BANNER_LINE = 18;
/** `.happy-agent-input .happy-banner__content`: the room it keeps before Retry wraps below it. */
const USER_INPUT_BANNER_TEXT_BASIS = 120;
/** The title `HappyAgentUserInputPrompt` gives a failed answer's banner. */
function userInputFailureTitle(): string {
    return t().conversation.userInputPrompt.notSent;
}
/* The card's own 153px, less 1px above its chip and plus 3px above and below
   its footer buttons, which the transcript pads by the chat frame outset. */
const APPROVAL_CARD_FIXED_CHROME = 153 - 1 + 2 * 3;
const APPROVAL_CARD_EXPANDED_DETAILS = 98;
const APPROVAL_CARD_MAX_WIDTH = 680;
/** Compute detail flex row: transcript insets, left detail inset, and row/column gaps. */
const COMPUTE_DETAIL_INSET = 146;
const COMPUTE_DETAIL_COLUMN_GAP = 16;
const COMPUTE_DETAIL_ROW_GAP = 4;
const COMPUTE_DETAIL_LABEL_GAP = 6;
const COMPUTE_DETAIL_TOP = 4;

/** The list's content measure, after the shared readable maximum. */
export function contentWidth(width: number): number {
    return Math.min(width, CONTENT_MEASURE);
}
/** The width rows occupy in an agent's conversation, inside its face lane. */
export function agentContentWidth(width: number): number {
    return contentWidth(width) - AGENT_FACE_LANE;
}
/**
 * Painted height of a message's photos: at most four, in justified rows at
 * the width the message's content column gives them, up to the bubble-sized
 * `MESSAGE_MEDIA_MAX_WIDTH` — which is also what `Message` paints.
 */
function mediaHeight(images: readonly MediaFlowImage[], measure: number, hasBody: boolean): number {
    const margin = hasBody ? MEDIA_MARGIN : MEDIA_MARGIN_BARE;
    return (
        margin +
        mediaFlowHeight(
            mediaJustifiedPlan(images.slice(0, MESSAGE_MEDIA_MAX), MESSAGE_MEDIA_LIMITS),
            Math.min(measure, MESSAGE_MEDIA_MAX_WIDTH),
        )
    );
}
/**
 * `.happy-conversation-media`: the blocks a tool call's presented files stack
 * into, the gap between them, and the 8px gap that separates them from the
 * call's own line.
 */
const TOOL_MEDIA_GAP = 8;
/** A failed checkout's line under its call: one 18px line. */
const CHECKOUT_FAILURE_LINE_HEIGHT = 18;
/** A file or document presented by a tool is one 64px `ResultCard`; a 3D model, its live tile. */
const RESULT_CARD_HEIGHT = 64;

/**
 * Painted height of the files one tool call presented, laid out the way
 * `ConversationMedia` lays them out: a tree the agent wrote, measured at this
 * width; otherwise every picture and recording together first, as one flow,
 * then one card per document or file.
 */
export function conversationMediaHeight(
    stated: readonly ConversationMediaItem[],
    measure: number,
    layout?: ConversationMediaLayout,
): number {
    const items = mediaItemsFramed(stated);
    if (layout?.type === "tree") return mediaTreeHeight(layout.root, items, measure);
    const visuals = items.filter((item) => item.kind === "image" || item.kind === "video");
    const blocks: number[] = [];
    if (visuals.length > 0)
        blocks.push(mediaFlowHeight(conversationMediaPlan(visuals, layout), measure));
    for (const item of items)
        if (item.kind !== "image" && item.kind !== "video")
            blocks.push(
                modelFormatOf(item) === undefined ? RESULT_CARD_HEIGHT : MEDIA_MODEL_TILE_HEIGHT,
            );
    if (blocks.length === 0) return 0;
    return blocks.reduce((total, block) => total + block, 0) + (blocks.length - 1) * TOOL_MEDIA_GAP;
}

/**
 * What a tool call's result adds beneath its line, from its presentation
 * alone: presented files, or the card for the artifact it published. Zero for
 * every other call, which stays one line.
 */
function toolResultHeight(
    entry: ConversationEntry,
    measure: number,
    mediaMeasure: number,
    inlinePage: InlinePageGeometry | undefined,
    mediaRun: ConversationMediaRun | undefined,
    mediaPlaced: ReadonlySet<number> | undefined,
    expanded: boolean,
    references: MessageReferences | undefined,
    cache: MessageTextLayoutCache | undefined,
): number {
    if (entry.kind !== "agentActivity" || entry.activity.kind !== "tool") return 0;
    const tool = entry.activity.tool;
    return (
        (tool.brief === undefined || tool.failed
            ? 0
            : agentBriefHeight(
                  tool.brief.summary,
                  tool.brief.text,
                  expanded,
                  measure,
                  references,
                  cache,
              )) +
        toolCheckoutFailureLines(entry.activity.tool).length * CHECKOUT_FAILURE_LINE_HEIGHT +
        toolBodyHeight(entry.activity.tool, mediaMeasure, inlinePage, mediaRun, mediaPlaced)
    );
}

/**
 * What one agent handed another, under its row's line: its short text's lines
 * (its time and toggle overlay the last), and the whole message once it is open.
 */
function agentBriefHeight(
    summary: string,
    text: string,
    expanded: boolean,
    measure: number,
    references: MessageReferences | undefined,
    cache: MessageTextLayoutCache | undefined,
): number {
    const lines = agentBriefLines(summary, references).reduce(
        (total, line) =>
            total + uiTextHeight(line, 13, BRIEF_LINE_HEIGHT, measure - BRIEF_INSET, cache),
        0,
    );
    return (
        BRIEF_GAP +
        lines +
        (expanded
            ? BRIEF_GAP +
              markdownBodyHeight(
                  messageReferencesResolve(text, references, false),
                  measure - BRIEF_INSET,
                  cache,
              )
            : 0)
    );
}

/**
 * The width a call's pictures take in an agent's conversation: the reply's
 * text column and the frame outset on either side, whichever row holds them.
 */
function toolMediaMeasure(width: number): number {
    return width - agentInset() + 2 * CHAT_FRAME_OUTSET;
}

function toolBodyHeight(
    tool: ConversationToolCall,
    measure: number,
    inlinePage: InlinePageGeometry | undefined,
    mediaRun: ConversationMediaRun | undefined,
    mediaPlaced: ReadonlySet<number> | undefined,
): number {
    if (inlinePage !== undefined) return TOOL_MEDIA_GAP + inlinePageHeight(inlinePage);
    const presentation = tool.presentation;
    if (presentation?.type === "media" && presentation.items.length > 0) {
        /* A call in a run draws nothing under its line until the last one,
           which draws the run's whole grid. */
        if (mediaRun?.type === "deferred") return 0;
        if (mediaRun?.type === "end")
            return (
                TOOL_MEDIA_GAP +
                mediaFlowHeight(
                    mediaColumnsPlan(
                        mediaRun.members.map((member) => member.item),
                        mediaRun.columns,
                    ),
                    measure,
                )
            );
        const visible = conversationMediaVisible(
            presentation.items,
            presentation.layout,
            mediaPlaced,
        );
        /* Every picture went to a reply's layout: the call is its line. */
        if (visible.items.length === 0) return 0;
        return TOOL_MEDIA_GAP + conversationMediaHeight(visible.items, measure, visible.layout);
    }
    // Without the transcript's own artifacts, a call's artifact is its card
    // without a picture, and a page is its title.
    if (presentation?.type === "artifact") return TOOL_MEDIA_GAP + artifactCardHeight(false);
    if (presentation?.type === "page") return TOOL_MEDIA_GAP + INLINE_PAGE_TITLE_HEIGHT;
    return 0;
}

/** The learned sizes of a call's recordings that stated none, as part of its row's cache key. */
function activityFramesSignature(entry: ConversationEntry): string {
    if (entry.kind !== "agentActivity" || entry.activity.kind !== "tool") return "";
    const presentation = entry.activity.tool.presentation;
    return presentation?.type === "media" ? mediaVideoFramesSignature(presentation.items) : "";
}

/** The same for the recordings a reply's layouts place. */
function messageLayoutsFramesSignature(layouts: MessageInlineLayouts | undefined): string {
    if (layouts === undefined) return "";
    let signature = "";
    for (const layout of layouts.layouts.values())
        signature += mediaVideoFramesSignature(layout.members.map((member) => member.item));
    return signature;
}

/** Which of a call's pictures went to replies, as part of its row's cache key. */
function mediaPlacedSignature(placed: ReadonlySet<number> | undefined): string {
    return placed === undefined ? "" : [...placed].sort((a, b) => a - b).join(",");
}

/** What of an inline page a row's height reads, as part of its cache key. */
function inlinePageSignature(inlinePage: InlinePageGeometry | undefined): string {
    if (inlinePage === undefined) return "";
    return `${inlinePage.placement}/${inlinePage.preview ? "p" : ""}${inlinePage.alone ? "a" : ""}/${String(inlinePage.height ?? 0)}`;
}

/**
 * Which author treatment a message row takes. `agentBubble` is the agent's
 * message drawn as a bubble (`agentMessages: "bubbles"`): the agent's identity
 * line over an incoming bubble's measure and padding.
 */
export type MessageTreatment = "agent" | "agentBubble" | "incoming" | "own";
/**
 * The text measure a message body wraps at, after its row padding, the 76%
 * bubble cap, the bubble's own padding, and — for an own message — the mono time
 * that shares its bubble line and takes real width from it.
 */
export function messageBodyMeasure(
    width: number,
    treatment: MessageTreatment,
    time: string,
    cache?: MessageTextLayoutCache,
    /** Among people: the bubble's own padding and its width cap, and no time beside it. */
    people = false,
): number {
    if (treatment === "agent") return width - agentInset();
    if (people)
        return (
            Math.min(
                (width - (treatment === "incoming" ? PEOPLE_INCOMING_INSET : OWN_INSET)) *
                    BUBBLE_CAP,
                PEOPLE_BUBBLE_MAX,
            ) - PEOPLE_BUBBLE_PADDING
        );
    if (treatment === "incoming" || treatment === "agentBubble")
        return (width - INCOMING_INSET) * BUBBLE_CAP - BUBBLE_PADDING;
    const column = width - OWN_INSET;
    const aside = asideTimeWidth(time, cache);
    return Math.min(column * BUBBLE_CAP, column - ASIDE_TIME_GAP - aside) - BUBBLE_PADDING;
}
/** Fixed collapsed height of an activity row, or `undefined` for a richer kind. */
export function conversationActivityHeight(kind: string): number | undefined {
    return kind === "tool" || kind === "labeled" || kind === "reasoning" || kind === "agentMessage"
        ? ACTIVITY_HEIGHT[kind]
        : undefined;
}
/** Height of a service line, wrapped at the measure its alignment leaves it. */
export function noticeRowHeight(
    text: string,
    width: number,
    align: "center" | "start",
    cache?: MessageTextLayoutCache,
): number {
    if (align === "start") return SYSTEM_NOTIFICATION_HEIGHT;
    return NOTICE_CHROME_CENTER + noticeTextHeight(text, width - NOTICE_INSET, cache);
}
/**
 * The width a message's content column has, which its photos are laid out in:
 * the row padding alone, before any bubble cap. An agent's body has no bubble,
 * so its column is its body measure.
 */
export function messageContentMeasure(
    width: number,
    treatment: MessageTreatment,
    /** Among people, where someone else's row has the reader's own inset. */
    people = false,
): number {
    if (treatment === "agent") return width - agentInset();
    if (treatment === "agentBubble") return width - INCOMING_INSET;
    return (
        width -
        (treatment === "incoming" ? (people ? PEOPLE_INCOMING_INSET : INCOMING_INSET) : OWN_INSET)
    );
}
/** Height of a message's photos at the measure its treatment leaves them. */
export function messageMediaHeight(
    images: readonly MediaFlowImage[],
    width: number,
    treatment: MessageTreatment,
    hasBody: boolean,
    people = false,
): number {
    return mediaHeight(images, messageContentMeasure(width, treatment, people), hasBody);
}
/**
 * Height of a message row: its chrome for the author treatment and grouping,
 * plus the body wrapped at that treatment's measure. Attachments, media, and
 * reactions are added by the caller, which is what knows how its own surface
 * projects them.
 */
type MessageRowHeightInput = {
    readonly body: string;
    readonly bodyFormat: MessageBodyFormat;
    readonly bodyVisible: boolean;
    readonly bodyExpanded?: boolean;
    readonly grouped: boolean;
    readonly mermaidEnabled?: boolean;
    readonly references?: MessageReferences;
    readonly streaming?: boolean;
    readonly trailingExtraWidth: number;
    readonly surface: ConversationSurface;
    readonly textCache?: MessageTextLayoutCache;
    readonly time: string;
    readonly treatment: MessageTreatment;
    readonly width: number;
    /** The layouts the body's placeholders stand for. */
    readonly layouts?: MessageInlineLayouts;
    /** Among people: where the row stands in its run, and whether it opens on the name. */
    readonly people?: ConversationPeopleRun & {
        readonly named: boolean;
        readonly leads?: boolean;
    };
};
const MESSAGE_PREVIEW_HEIGHT = 10 * MESSAGE_PLAIN_LINE_HEIGHT;
// Existing trace metadata control: 16px plus the plain body's 8px sibling gap.
const MESSAGE_FOLD_CONTROL_HEIGHT = 24;
function messagePlainBodyHeight(input: MessageRowHeightInput): number {
    return plainTextHeight(
        messageReferencesPlainText(input.body, input.references),
        messageBodyMeasure(
            input.width,
            input.treatment,
            input.time,
            input.textCache,
            input.people !== undefined,
        ),
        input.textCache,
        input.trailingExtraWidth,
    );
}
/**
 * The measure a folded plain body wraps at. Its fold control is a no-wrap mono
 * link inside the bubble, so a bubble narrower than the link widens to it, up
 * to the bubble cap, and the text wraps at that width.
 */
function messageFoldedBodyMeasure(input: MessageRowHeightInput): number {
    const measure = messageBodyMeasure(
        input.width,
        input.treatment,
        input.time,
        input.textCache,
        input.people !== undefined,
    );
    if (input.treatment === "agent") return measure;
    const control = Math.max(
        monoTextNaturalWidth(messagePlainFoldLabels().closed, 11, input.textCache),
        monoTextNaturalWidth(messagePlainFoldLabels().open, 11, input.textCache),
    );
    const cap =
        input.people !== undefined
            ? Math.min(
                  messageContentMeasure(input.width, input.treatment, true) * BUBBLE_CAP,
                  PEOPLE_BUBBLE_MAX,
              ) - PEOPLE_BUBBLE_PADDING
            : messageContentMeasure(input.width, input.treatment) * BUBBLE_CAP - BUBBLE_PADDING;
    return Math.max(measure, Math.min(control, cap));
}
export function messageRowHeight(input: MessageRowHeightInput): number {
    const [leading, tight] = MESSAGE_CHROME[input.surface][input.treatment];
    const people = input.people;
    /* Among people the row's padding follows its run, and a bubble that opens
       someone else's run carries their name as its first line. */
    const peopleChrome =
        people === undefined
            ? undefined
            : people.leads
              ? PEOPLE_PADDING_BESIDE_AGENT
              : people.opens
                ? PEOPLE_PADDING.opens
                : PEOPLE_PADDING.within;
    /* The chrome of a human row includes its bubble's padding, and a message
       with no text has no bubble: its pictures and files stand on their own. */
    if (!input.bodyVisible)
        return peopleChrome !== undefined
            ? peopleChrome + (people?.named ? PEOPLE_NAME_BAR_HEIGHT : 0)
            : (input.grouped ? tight : leading) -
                  (input.treatment === "agent" ? 0 : BUBBLE_PADDING_BLOCK);
    const chrome =
        peopleChrome !== undefined
            ? peopleChrome + PEOPLE_BUBBLE_PADDING_BLOCK + (people?.named ? PEOPLE_NAME_HEIGHT : 0)
            : input.grouped
              ? tight
              : leading;
    const measure = messageBodyMeasure(
        input.width,
        input.treatment,
        input.time,
        input.textCache,
        input.people !== undefined,
    );
    if (input.bodyFormat === "plain") {
        const full = messagePlainBodyHeight(input);
        if (input.bodyExpanded === undefined || full <= MESSAGE_PREVIEW_HEIGHT)
            return chrome + full;
        const folded = plainTextHeight(
            messageReferencesPlainText(input.body, input.references),
            messageFoldedBodyMeasure(input),
            input.textCache,
            input.trailingExtraWidth,
        );
        return (
            chrome +
            (input.bodyExpanded ? folded : Math.min(folded, MESSAGE_PREVIEW_HEIGHT)) +
            MESSAGE_FOLD_CONTROL_HEIGHT
        );
    }
    /* Grouped incoming/agent rows glue their hover time to the final word with
       a no-break space. Include it in the text model: at a narrow width it can
       move the final word and timestamp onto the next line. */
    const full = messageMarkdownBodyHeight(input, measure);
    return (
        chrome +
        (input.bodyExpanded !== undefined && full > MESSAGE_PREVIEW_HEIGHT
            ? (input.bodyExpanded ? full : MESSAGE_PREVIEW_HEIGHT) + MESSAGE_FOLD_CONTROL_HEIGHT
            : full)
    );
}

function messageMarkdownBodyHeight(
    input: MessageRowHeightInput,
    measure = messageBodyMeasure(
        input.width,
        input.treatment,
        input.time,
        input.textCache,
        input.people !== undefined,
    ),
): number {
    return markdownBodyHeight(
        /* Rendered from the same resolution `renderMessageMarkdown` makes:
               every reference as the words it reads as, and a tag still
               arriving held back. */
        messageReferencesResolve(input.body, input.references, input.streaming === true),
        measure,
        input.textCache,
        input.trailingExtraWidth,
        input.mermaidEnabled,
        input.streaming,
        messageLayoutsHeight(input.layouts),
        input.people !== undefined,
        /* A reply's tables stand out of its column as its code does. */
        input.treatment === "agent" ? CHAT_FRAME_OUTSET : 0,
    );
}

/**
 * A reply's layout is as tall as its tree laid out at the body's measure: the
 * same off-screen measurement as a presented layout, uncapped. A placeholder
 * naming no layout of this reply is HTML, which draws nothing.
 */
function messageLayoutsHeight(
    layouts: MessageInlineLayouts | undefined,
): ((html: string, measure: number) => number | undefined) | undefined {
    if (layouts === undefined || layouts.layouts.size === 0) return undefined;
    return (html, measure) => {
        const key = messageInlineLayoutKey(html);
        const layout = key === undefined ? undefined : layouts.layouts.get(key);
        if (layout === undefined) return undefined;
        return mediaTreeHeight(
            layout.root,
            mediaItemsFramed(layout.members.map((member) => member.item)),
            measure,
        );
    };
}

function conversationMessageHeightInput(
    entry: Extract<ConversationEntry, { kind: "message" }>,
    grouped: boolean,
    context: ConversationRowContext,
    cache: Pick<ConversationRowHeightCache, "text"> | undefined,
    people: ConversationMessagePeople | undefined,
    /** The bubble's time sits on its artifact card (`conversationMessageTimeOnCard`). */
    timeOnCard = false,
): MessageRowHeightInput {
    const message = entry.message;
    const agent = message.sender?.kind === "agent" && people === undefined;
    const own = message.sender !== undefined && message.sender.id === context.viewerId;
    const trace = message.agentTrace;
    const traceCollapsible =
        trace !== undefined &&
        trace.status !== "pending" &&
        trace.status !== "running" &&
        trace.entryCount > 0;
    const time = conversationMessageTime(message) ?? "";
    const references = conversationMessageReferences(message, context.references);
    const layouts = context.messageLayouts;
    const treatment: MessageTreatment = agent
        ? context.agentMessages === "bubbles"
            ? "agentBubble"
            : "agent"
        : own
          ? "own"
          : "incoming";
    return {
        body: message.deleted
            ? conversationDeletedMessage()
            : (layouts?.text ?? conversationMessageText(message)),
        bodyFormat: message.bodyFormat ?? messageBodyFormat(message.sender),
        ...(message.sender?.kind === "human" && context.messageExpanded !== undefined
            ? { bodyExpanded: context.messageExpanded }
            : {}),
        bodyVisible:
            message.deleted === true ||
            conversationMessageText(message).length > 0 ||
            message.generationStatus !== undefined ||
            traceCollapsible,
        grouped,
        mermaidEnabled: message.generationStatus !== "streaming",
        ...(references ? { references } : {}),
        streaming: message.generationStatus === "streaming",
        surface: context.surface,
        textCache: cache?.text,
        /* Among people no time stands beside a bubble to take width from it:
           every bubble keeps room for its own after its last word. */
        time: people === undefined ? time : "",
        trailingExtraWidth:
            people !== undefined
                ? timeOnCard || message.reactions.length > 0
                    ? 0
                    : peopleTrailingTimeWidth(time, cache?.text, own)
                : grouped && !own && (treatment === "agent" || message.reactions.length === 0)
                  ? groupedTrailingMetaWidth(
                        time,
                        traceCollapsible ? trace : undefined,
                        cache?.text,
                    )
                  : 0,
        treatment,
        width:
            contentWidth(context.width) -
            (people?.lane ? PEOPLE_FACE_LANE : 0) -
            (agent ? 0 : agentOwnLane(context, own)),
        ...(layouts ? { layouts } : {}),
        ...(people ? { people } : {}),
    };
}

/**
 * How a person's message is drawn among people: where it stands in its run,
 * whether it opens on its author's name, and whether its row keeps the face
 * lane. `undefined` for an agent's row and outside such a transcript.
 */
export type ConversationMessagePeople = ConversationPeopleRun & {
    /** The bubble opens on its author's name. */
    readonly named: boolean;
    /** The row keeps the face lane clear: on its left, or on its right when the reader's own. */
    readonly lane: boolean;
    /** Someone else's bubble that closes their run, with their face beside it. */
    readonly face: boolean;
    /** Opens a run under a row that is not a person's bubble, in an agent's conversation. */
    readonly leads: boolean;
};
function humanMessage(entry: ConversationEntry | undefined): boolean {
    return entry?.kind === "message" && entry.message.sender?.kind === "human";
}
export function conversationMessagePeople(
    entries: readonly ConversationEntry[],
    index: number,
    context: Pick<ConversationRowContext, "people" | "viewerId" | "underStatus">,
): ConversationMessagePeople | undefined {
    if (context.people === undefined) return undefined;
    const entry = entries[index];
    /* A call stands as a message of whoever started it, a run of its own. */
    if (entry?.kind === "call") {
        const others = context.people === "group" && entry.startedBy.userId !== context.viewerId;
        return PEOPLE_ROWS[1 | 2 | (others ? 4 | 32 : 0) | (context.people === "group" ? 8 : 0)];
    }
    /* In a conversation among people, an agent there answers as one of them. */
    const stands = conversationPeopleRun(
        entries,
        index,
        context.people === "group" || context.people === "direct",
    );
    if (entry?.kind !== "message" || stands === undefined) return undefined;
    const run = context.underStatus ? { opens: true, closes: stands.closes } : stands;
    const theirs = entry.message.sender?.id !== context.viewerId;
    /* Only in an agent's conversation does a run meet rows that are not bubbles. */
    const beside = context.people === "agent";
    const group = context.people === "group";
    const others = (group || beside) && theirs;
    return PEOPLE_ROWS[
        (run.opens ? 1 : 0) |
            (run.closes ? 2 : 0) |
            (others && run.opens ? 4 : 0) |
            (group ? 8 : 0) |
            (others && run.closes ? 32 : 0) |
            (beside &&
            run.opens &&
            index > 0 &&
            (context.underStatus === true || !humanMessage(entries[index - 1]))
                ? 16
                : 0)
    ];
}
/* Every value a row among people can take, made once: a memoized row is
   handed the same object for the same standing on every render. */
const PEOPLE_ROWS: readonly ConversationMessagePeople[] = Array.from({ length: 64 }, (_, bits) => ({
    opens: (bits & 1) !== 0,
    closes: (bits & 2) !== 0,
    named: (bits & 4) !== 0,
    lane: (bits & 8) !== 0,
    leads: (bits & 16) !== 0,
    face: (bits & 32) !== 0,
}));

/** Whether the transcript draws this attachment among the message's photos. */
function attachmentIsPhoto(attachment: ConversationAttachment): boolean {
    return (
        attachment.kind === "inlineImage" ||
        (attachment.attachmentKind === "image" &&
            attachment.openUrl !== undefined &&
            attachment.sticker === undefined)
    );
}

/**
 * The width of the name bar over a message among people that has no text and
 * opens on its photos or on a recording: the painted width of that first
 * block, which the bar joins. `undefined` when the row carries no such bar, or
 * the bar stands over a file and is only as wide as the name.
 */
/**
 * The width of a bubble among people whose body is plain paragraphs: its
 * widest laid-out line, with the time where it shares the last one, and never
 * less than the name it opens on, plus the bubble's padding. A wrapped bubble
 * then hugs its words instead of filling the cap. `undefined` for a body the
 * model does not lay out line by line, which keeps the width its content takes.
 */
export function conversationMessagePeerBodyWidth(
    entry: Extract<ConversationEntry, { kind: "message" }>,
    grouped: boolean,
    context: ConversationRowContext,
    cache: MessageTextLayoutCache | undefined,
    people: ConversationMessagePeople | undefined,
    /**
     * Which fonts the widths are measured in (`messageTextLayoutFontGenerationGet`).
     * The cache answers for the current ones whatever is passed; a caller that
     * keeps the result names them, so a font arriving asks again.
     */
    _fontGeneration: number | undefined,
): number | undefined {
    const message = entry.message;
    if (people === undefined || message.deleted === true) return undefined;
    const input = conversationMessageHeightInput(
        entry,
        grouped,
        context,
        cache ? { text: cache } : undefined,
        people,
        conversationMessageTimeOnCard(entry, grouped, context, cache, people),
    );
    const words = peerWordsWidth(input, people, message.sender?.displayName ?? "");
    if (words === undefined) return undefined;
    const { measure, width } = words;
    /* A card under the words takes the column its content is laid out at. */
    const card = conversationMessageLinkPreviewLayout(
        entry,
        grouped,
        context,
        cache,
        people,
        _fontGeneration,
    );
    const cardWidth = card === undefined ? 0 : card.width - 2 * LINK_PREVIEW_PADDING;
    const reactions = conversationMessageBubbleReactions(entry, grouped, context, input);
    /* A pixel over the widest line: lines that fit the measure fit this too,
       and no line gains a word, since none fitted at the wider measure. */
    return (
        Math.min(measure, Math.max(Math.ceil(width) + 1, cardWidth, reactions?.width ?? 0)) +
        PEOPLE_BUBBLE_PADDING
    );
}

/**
 * The widest of a bubble's laid-out lines, its time where it shares the last
 * one, and the name it opens on, with the column they are laid out in;
 * `undefined` for a body the model does not lay out line by line.
 */
function peerWordsWidth(
    input: MessageRowHeightInput,
    people: ConversationMessagePeople,
    name: string,
): { readonly measure: number; readonly width: number } | undefined {
    if (!input.bodyVisible || input.streaming) return undefined;
    const measure = messageBodyMeasure(input.width, input.treatment, "", input.textCache, true);
    const text =
        input.bodyFormat === "plain"
            ? plainTextBodyWidth(
                  messageReferencesPlainText(input.body, input.references),
                  measure,
                  input.textCache,
                  input.trailingExtraWidth,
              )
            : markdownBodyWidth(
                  messageReferencesResolve(input.body, input.references, false),
                  measure,
                  input.textCache,
                  input.trailingExtraWidth,
              );
    if (text === undefined) return undefined;
    const named = people.named ? uiTextNaturalWidth(name, 13, input.textCache, 600) : 0;
    return { measure, width: Math.max(text, named) };
}

/**
 * Whether a person's bubble shows its time in its artifact card's lower
 * trailing corner instead of after its last word, so the words keep no room
 * for it and the card closes the bubble with no line of its own for the time.
 * With reactions under the card the time stands beside them instead.
 */
export function conversationMessageTimeOnCard(
    entry: Extract<ConversationEntry, { kind: "message" }>,
    grouped: boolean,
    context: ConversationRowContext,
    cache: MessageTextLayoutCache | undefined,
    people: ConversationMessagePeople | undefined,
): boolean {
    return (
        entry.message.reactions.length === 0 &&
        conversationMessageCardFills(entry, grouped, context, cache, people)
    );
}

/**
 * Whether a person's bubble closes with an artifact card as wide as itself.
 * Only among people, where every bubble shows its time, and only while the
 * card is drawn: not on a long send folded to its first lines.
 */
function conversationMessageCardFills(
    entry: Extract<ConversationEntry, { kind: "message" }>,
    grouped: boolean,
    context: ConversationRowContext,
    cache: MessageTextLayoutCache | undefined,
    people: ConversationMessagePeople | undefined,
): boolean {
    const message = entry.message;
    return (
        people !== undefined &&
        context.linkPreview?.kind === "artifact" &&
        message.sender?.kind === "human" &&
        message.deleted !== true &&
        conversationMessageText(message).length > 0 &&
        conversationMessageCompactLayout(entry, grouped, context, cache, people) === undefined
    );
}

/**
 * The card a person's message closes its bubble with, laid out at its body's
 * measure, which the renderer and the row model share; `undefined` when the
 * row draws none: no preview yet, no bubble, or a long send folded to its
 * first lines.
 */
export function conversationMessageLinkPreviewLayout(
    entry: Extract<ConversationEntry, { kind: "message" }>,
    grouped: boolean,
    context: ConversationRowContext,
    cache: MessageTextLayoutCache | undefined,
    people: ConversationMessagePeople | undefined,
    /** Which fonts the card is laid out in; see `conversationMessagePeerBodyWidth`. */
    _fontGeneration?: number,
): LinkPreviewCardLayout | undefined {
    const preview = context.linkPreview;
    const message = entry.message;
    // An agent's words close with a card only for a link into this server the server previewed.
    if (
        preview === undefined ||
        (message.sender?.kind !== "human" && preview.kind !== "artifact") ||
        message.deleted === true
    )
        return undefined;
    if (conversationMessageCompactLayout(entry, grouped, context, cache, people) !== undefined)
        return undefined;
    const timeOnCard = conversationMessageTimeOnCard(entry, grouped, context, cache, people);
    const input = conversationMessageHeightInput(
        entry,
        grouped,
        context,
        cache ? { text: cache } : undefined,
        people,
        timeOnCard,
    );
    if (!input.bodyVisible) return undefined;
    const measure = messageBodyMeasure(
        input.width,
        input.treatment,
        input.time,
        input.textCache,
        input.people !== undefined,
    );
    if (
        people === undefined ||
        !conversationMessageCardFills(entry, grouped, context, cache, people)
    )
        return linkPreviewCardLayout(preview, measure, input.textCache);
    /* Among people an artifact's card spans the bubble its words and reactions
       make, as wide as their widest line, and keeps the bubble's time in its
       corner unless the reactions carry it. */
    const words = peerWordsWidth(input, people, message.sender?.displayName ?? "");
    const reactions = conversationMessageBubbleReactions(entry, grouped, context, input);
    const column = Math.min(
        measure,
        Math.max(
            LINK_PREVIEW_ARTIFACT_MIN_MEASURE,
            Math.ceil(words?.width ?? measure) + 1,
            reactions?.width ?? 0,
        ),
    );
    return linkPreviewCardLayout(preview, column, input.textCache, undefined, {
        fill: true,
        trailingWidth: timeOnCard
            ? peopleTrailingTimeWidth(
                  conversationMessageTime(message) ?? "",
                  input.textCache,
                  message.sender?.id === context.viewerId,
              )
            : 0,
    });
}

export function conversationMessagePeerBarWidth(
    entry: Extract<ConversationEntry, { kind: "message" }>,
    listWidth: number,
    people: ConversationMessagePeople | undefined,
): number | undefined {
    const message = entry.message;
    if (!people?.named || message.deleted === true || conversationMessageText(message).length > 0)
        return undefined;
    const measure = Math.max(
        0,
        messageContentMeasure(
            contentWidth(listWidth) - (people.lane ? PEOPLE_FACE_LANE : 0),
            "incoming",
            true,
        ),
    );
    const photos: MediaFlowImage[] = [];
    for (const attachment of message.attachments) {
        if (!attachmentIsPhoto(attachment)) continue;
        photos.push({
            width: attachment.width,
            height: attachment.height,
            ...(attachment.kind === "linked" && attachment.thumbhash
                ? { thumbhash: attachment.thumbhash }
                : {}),
        });
    }
    if (photos.length > 0) {
        const geometry = mediaFlowGeometry(
            mediaJustifiedPlan(photos.slice(0, MESSAGE_MEDIA_MAX), MESSAGE_MEDIA_LIMITS),
            Math.min(measure, MESSAGE_MEDIA_MAX_WIDTH),
        );
        let width = 0;
        for (const tile of geometry.tiles) if (tile.y === 0) width = tile.x + tile.width;
        return width > 0 ? width : undefined;
    }
    const first = message.attachments[0];
    return first?.kind === "linked" && first.inlinePlayback && first.openUrl
        ? Math.min(CONVERSATION_VIDEO_WIDTH, measure)
        : undefined;
}

/** The renderer and row model use the same source, references and body measure. */
export function conversationMessageCompactLayout(
    entry: Extract<ConversationEntry, { kind: "message" }>,
    grouped: boolean,
    context: ConversationRowContext,
    cache: MessageTextLayoutCache | undefined,
    people?: ConversationMessagePeople,
): { readonly previewHeight: number; readonly expanded: boolean } | undefined {
    if (entry.message.sender?.kind !== "human" || context.messageExpanded === undefined)
        return undefined;
    const input = conversationMessageHeightInput(
        entry,
        grouped,
        context,
        cache ? { text: cache } : undefined,
        people,
    );
    const full =
        input.bodyFormat === "plain"
            ? messagePlainBodyHeight(input)
            : messageMarkdownBodyHeight(input);
    return full > MESSAGE_PREVIEW_HEIGHT
        ? { previewHeight: MESSAGE_PREVIEW_HEIGHT, expanded: context.messageExpanded }
        : undefined;
}

/** Background-only preparation. The final call writes the authoritative row
 * cache; neither a yield nor a partially warmed body publishes row geometry. */
export function* conversationRowHeightPrepare(
    entries: readonly ConversationEntry[],
    index: number,
    context: ConversationRowContext,
    cache: ConversationRowHeightCache,
): Generator<void> {
    if (conversationRowHeightCached(entries, index, context, cache) !== undefined) return;
    const entry = entries[index];
    if (entry?.kind === "message") {
        const grouped = conversationMessageGrouped(entries, index);
        const people = conversationMessagePeople(entries, index, context);
        const input = conversationMessageHeightInput(
            entry,
            grouped,
            context,
            cache,
            people,
            conversationMessageTimeOnCard(entry, grouped, context, cache.text, people),
        );
        if (input.bodyVisible && input.bodyFormat !== "plain" && !input.streaming)
            yield* markdownBodyPrepare(
                messageReferencesResolve(input.body, input.references, false),
                messageBodyMeasure(
                    input.width,
                    input.treatment,
                    input.time,
                    input.textCache,
                    input.people !== undefined,
                ),
                input.textCache,
                input.trailingExtraWidth,
                input.mermaidEnabled,
                input.people !== undefined,
            );
    }
    conversationRowHeight(entries, index, context, cache);
}

/**
 * Width of the run a bubble among people keeps clear after its last word for
 * its time: `.happy-message__hover-meta` with the time in the UI font, and on
 * the reader's own bubble the room its ticks keep after it.
 */
function peopleTrailingTimeWidth(
    time: string,
    cache: MessageTextLayoutCache | undefined,
    own: boolean,
): number {
    if (!time) return 0;
    return (
        PEOPLE_TIME_GAP + uiTextNaturalWidth(time, 11, cache) + (own ? MESSAGE_RECEIPT_WIDTH : 0)
    );
}

/**
 * What carries the time of a message among people that has no text and no
 * pictures, only recordings and files: the last of them, a recording or a
 * file card. `undefined` for any other message, whose bubble or last picture
 * carries it.
 */
export function conversationMessageAttachmentTime(
    entry: Extract<ConversationEntry, { kind: "message" }>,
): "recording" | "file" | undefined {
    const message = entry.message;
    if (message.deleted === true || conversationMessageText(message).length > 0) return undefined;
    if (message.attachments.some(attachmentIsPhoto)) return undefined;
    const last = message.attachments.at(-1);
    if (last?.kind !== "linked") return undefined;
    // A sticker keeps its time as a recording does, in a pill at its corner.
    return (last.inlinePlayback === true || last.sticker !== undefined) && last.openUrl
        ? "recording"
        : "file";
}

/**
 * The width a bubble among people gives its time beside its reactions, whole
 * pixels, which the renderer sets and the row model wraps the line at.
 */
export function conversationMessagePeerTimeWidth(
    time: string,
    cache: MessageTextLayoutCache | undefined,
    own: boolean,
    /** Which fonts the time is measured in; see `conversationMessagePeerBodyWidth`. */
    _fontGeneration?: number,
): number {
    if (!time) return 0;
    return (
        REACTIONS_BUBBLE_TIME_PADDING +
        Math.ceil(uiTextNaturalWidth(time, 11, cache)) +
        (own ? MESSAGE_RECEIPT_WIDTH : 0)
    );
}

/** Width of the one non-wrapping run Message appends to a grouped reply. */
function groupedTrailingMetaWidth(
    time: string,
    trace: AgentTurnTraceSummary | undefined,
    cache: MessageTextLayoutCache | undefined,
): number {
    if (!time && !trace) return 0;
    return uiTextNaturalWidth("\u00a0", 16, cache) + groupedMetaWidth(time, trace, cache);
}

/** The same run on its own, `.happy-message__hover-meta`, as it stands beside reactions. */
function groupedMetaWidth(
    time: string,
    trace: AgentTurnTraceSummary | undefined,
    cache: MessageTextLayoutCache | undefined,
): number {
    if (!time && !trace) return 0;
    let width = GROUPED_TRAILING_META_PADDING;
    if (trace) {
        width += Math.max(
            monoTextNaturalWidth(agentTraceMetaTitle(false), 11, cache),
            monoTextNaturalWidth(agentTraceMetaTitle(true), 11, cache),
        );
        const stats = agentTraceMetaStats(trace.toolCallCount, trace.totalTokens);
        if (stats)
            width +=
                TRACE_META_GAPS + TRACE_META_SEPARATOR + monoTextNaturalWidth(stats, 11, cache);
    }
    if (time) {
        if (trace) width += GROUPED_TRAILING_META_GAPS + GROUPED_TRAILING_META_SEPARATOR;
        width += asideTimeWidth(time, cache);
    }
    return width;
}

/**
 * What a question's name and rule add beyond their one shared line: a column
 * too narrow for both wraps the rule below the name, and a name or rule wider
 * than the column wraps itself.
 */
function userInputEyebrowWrap(
    header: string,
    rule: string,
    measure: number,
    cache?: MessageTextLayoutCache,
): number {
    const headerWidth = uiTextNaturalWidth(header, 13, cache, 500);
    const ruleWidth = uiTextNaturalWidth(rule, 13, cache);
    if (headerWidth + USER_INPUT_EYEBROW_GAP + ruleWidth <= measure) return 0;
    return (
        (headerWidth <= measure
            ? USER_INPUT_EYEBROW_LINE
            : uiTextHeight(header, 13, 20, measure, cache)) +
        USER_INPUT_EYEBROW_GAP +
        (ruleWidth <= measure
            ? USER_INPUT_EYEBROW_LINE
            : uiTextHeight(rule, 13, 20, measure, cache)) -
        USER_INPUT_EYEBROW_LINE
    );
}

/**
 * Height of the structured question form. Answered, it is the same form
 * frozen at the same height: a free-form question's reply line is held in
 * both states.
 */
function userInputRequestHeight(
    request: Extract<ConversationRequest, { kind: "userInput" }>,
    width: number,
    failure: ConversationRequestFailureRowContext | undefined,
    cache?: MessageTextLayoutCache,
): number {
    const contentWidth = width - USER_INPUT_HORIZONTAL_MARGIN;
    const promptMeasure = contentWidth;
    const optionMeasure = contentWidth - USER_INPUT_OPTION_HORIZONTAL_CHROME;
    /* The shared Markdown context reads above the first question in both
       states, through the same body model as an agent reply. */
    let total = request.context
        ? USER_INPUT_CONTEXT_GAP +
          markdownBodyHeight(
              messageReferencesResolve(request.context, undefined, false),
              promptMeasure,
              cache,
          )
        : 0;
    for (const [questionIndex, question] of request.questions.entries()) {
        if (questionIndex > 0) total += USER_INPUT_QUESTION_GAP;
        total +=
            USER_INPUT_QUESTION_LEGEND_CHROME +
            userInputEyebrowWrap(
                question.header,
                userInputRuleText(question, "card"),
                promptMeasure,
                cache,
            ) +
            uiTextHeight(question.question, 16, 24, promptMeasure, cache);
        if (question.options.length > 0) total += USER_INPUT_CONTENT_INSET;
        for (const [optionIndex, option] of question.options.entries()) {
            if (optionIndex > 0) total += USER_INPUT_OPTION_GAP;
            const contentHeight =
                uiTextHeight(option.label, 16, 24, optionMeasure, cache) +
                (option.description
                    ? 2 + uiTextHeight(option.description, 14, 20, optionMeasure, cache)
                    : 0);
            total += Math.max(32, USER_INPUT_OPTION_VERTICAL_PADDING + contentHeight);
        }
        /* A free-form question holds its one reply line in both states. */
        if (question.options.length === 0)
            total += USER_INPUT_CONTENT_INSET + USER_INPUT_ANSWER_LINE;
    }
    /* A failed answer's banner sits under the questions until it is sent again. */
    if (failure && request.status !== "answered")
        total += USER_INPUT_BANNER_GAP + userInputFailureHeight(failure, contentWidth, cache);
    const submitVisible = request.questions.every((question) => question.options.length > 0);
    return 2 * CHAT_FRAME_TEXT_INSET + total + (submitVisible ? USER_INPUT_FOOTER_HEIGHT : 0);
}

/**
 * The failed answer's danger banner: its title over the message, beside the
 * small Retry button when it offers one, all centered in one row. In a card
 * too narrow for both, Retry wraps onto a row of its own below the text.
 */
function userInputFailureHeight(
    failure: ConversationRequestFailureRowContext,
    width: number,
    cache?: MessageTextLayoutCache,
): number {
    const inner = width - BANNER_HORIZONTAL_CHROME;
    const action = failure.retry
        ? smallButtonWidth(t().conversation.userInputPrompt.retry, cache)
        : 0;
    const wrapped =
        failure.retry && USER_INPUT_BANNER_TEXT_BASIS + BANNER_ACTION_GAP + action > inner;
    const measure = failure.retry && !wrapped ? inner - BANNER_ACTION_GAP - action : inner;
    const text =
        uiTextHeight(userInputFailureTitle(), 13, BANNER_LINE, measure, cache, 600) +
        BANNER_TITLE_GAP +
        uiTextHeight(failure.message, 13, BANNER_LINE, measure, cache);
    if (wrapped) return BANNER_VERTICAL_CHROME + text + BANNER_ACTION_GAP + SMALL_BUTTON_HEIGHT;
    return Math.max(
        BANNER_MIN_HEIGHT,
        BANNER_VERTICAL_CHROME + Math.max(text, failure.retry ? SMALL_BUTTON_HEIGHT : 0),
    );
}

/** Pending permission gate in its default collapsed transcript state. */
function permissionRequestHeight(
    request: Exclude<ConversationRequest, { kind: "userInput" }>,
    width: number,
    expanded: boolean,
    cache?: MessageTextLayoutCache,
): number {
    /* The frame stands out from the text column by the chat frame outset and
       caps at the card's maximum; its text keeps the outset inside it. */
    const measure =
        Math.min(width - AGENT_INSET + 2 * CHAT_FRAME_OUTSET, APPROVAL_CARD_MAX_WIDTH) -
        2 * CHAT_FRAME_OUTSET;
    return (
        APPROVAL_CARD_FIXED_CHROME +
        (expanded ? APPROVAL_CARD_EXPANDED_DETAILS : 0) +
        uiTextHeight(request.review.action, 15, 20, measure, cache) +
        uiTextHeight(request.review.reason, 13, 18, measure, cache)
    );
}
function computeElapsedLabel(elapsedMs: number): string {
    const seconds = Math.round(elapsedMs / 1_000);
    const words = t().conversation.duration;
    if (seconds < 60) return words.seconds({ seconds });
    const minutes = Math.floor(seconds / 60);
    return words.minutesSeconds({ minutes, seconds: seconds % 60 });
}
function computeNoticeHeight(
    entry: Extract<ConversationEntry, { kind: "notice"; variant: "compute" }>,
    width: number,
    expanded: boolean,
    cache?: MessageTextLayoutCache,
): number {
    if (!expanded) return 32;
    const details = [
        { label: t().conversation.computeEvent.provider, value: entry.provider },
        { label: t().conversation.computeEvent.phase, value: entry.phase },
        { label: t().conversation.computeEvent.instance, value: entry.instanceId },
        ...(entry.elapsedMs === undefined
            ? []
            : [
                  {
                      label: t().conversation.computeEvent.elapsed,
                      value: computeElapsedLabel(entry.elapsedMs),
                  },
              ]),
    ];
    const available = Math.max(1, width - COMPUTE_DETAIL_INSET);
    const rows: { height: number; width: number }[] = [];
    for (const detail of details) {
        const labelWidth = uiTextNaturalWidth(detail.label, 12, cache, 500);
        const naturalWidth =
            labelWidth + COMPUTE_DETAIL_LABEL_GAP + monoTextNaturalWidth(detail.value, 12, cache);
        const previous = rows.at(-1);
        if (previous && previous.width + COMPUTE_DETAIL_COLUMN_GAP + naturalWidth <= available) {
            previous.width += COMPUTE_DETAIL_COLUMN_GAP + naturalWidth;
            continue;
        }
        const valueMeasure = available - labelWidth - COMPUTE_DETAIL_LABEL_GAP;
        rows.push({
            height: Math.max(18, monoOutputTextHeight(detail.value, valueMeasure, cache)),
            width: naturalWidth,
        });
    }
    return (
        32 +
        COMPUTE_DETAIL_TOP +
        rows.reduce((total, row) => total + row.height, 0) +
        Math.max(0, rows.length - 1) * COMPUTE_DETAIL_ROW_GAP
    );
}
/**
 * Height of one row, or `undefined` when a future entry kind has no explicit
 * model yet and should take MessageList's fixed fallback.
 */
/**
 * The row's height only when `cache` already holds it for this exact context,
 * without laying anything out; `undefined` when it would have to. A list
 * returning to a width it has already laid out reads every row back this way.
 */
export function conversationRowHeightCached(
    entries: readonly ConversationEntry[],
    index: number,
    context: ConversationRowContext,
    cache: ConversationRowHeightCache,
): number | undefined {
    const probe = { missed: false };
    cacheProbe = probe;
    try {
        const height = conversationRowHeight(entries, index, context, cache);
        return probe.missed ? undefined : height;
    } finally {
        cacheProbe = undefined;
    }
}
export function conversationRowHeight(
    entries: readonly ConversationEntry[],
    index: number,
    context: ConversationRowContext,
    cache?: ConversationRowHeightCache,
): number | undefined {
    const entry = entries[index];
    if (!entry) return undefined;
    const width = contentWidth(context.width);
    if (entry.kind === "agentActivity") {
        const startsGroup =
            context.surface === "conversation" && conversationAgentRowStartsGroup(entries, index);
        const expanded = context.expanded ?? entry.activity.kind === "shell";
        /* A section is the one line a tool row takes, and reads nothing of
           its calls: one arriving, finishing, or failing, and the run ending,
           all leave it where it is. */
        if (context.toolSection)
            return rowHeightCached(
                cache,
                entry,
                `tool-section:${startsGroup ? "lead" : "plain"}`,
                () =>
                    (startsGroup ? ACTIVITY_LEAD_CHROME + ACTIVITY_LEAD_RUN_SEPARATION : 0) +
                    ACTIVITY_HEIGHT.tool,
            );
        const activityInset = (startsGroup ? ACTIVITY_LEAD_INSET : ACTIVITY_ROW_INSET)[
            context.activityTreatment ?? "detailed"
        ];
        /* The output and body are laid out only on a miss: on a hit, the entry
           and everything its height reads are already in the key. */
        return rowHeightCached(
            cache,
            entry,
            `activity:${context.surface}:${context.activityTreatment ?? "detailed"}:${String(width)}:${expanded ? "expanded" : "collapsed"}:${startsGroup ? "lead" : "plain"}:${inlinePageSignature(context.inlinePage)}:${conversationMediaRunSignature(context.mediaRun)}:${mediaPlacedSignature(context.mediaPlaced)}:${activityFramesSignature(entry)}:${messageReferencesSignature(
                conversationEntryReferences(entry),
                context.references,
            )}`,
            () => {
                const activityHeight =
                    entry.activity.kind === "shell"
                        ? expanded && entry.activity.output.trim().length > 0
                            ? SHELL_ACTIVITY_CHROME +
                              monoOutputTextHeight(
                                  entry.activity.output,
                                  width - activityInset - SHELL_ACTIVITY_OUTPUT_INSET,
                                  cache?.text,
                                  entry.activity.running,
                              )
                            : ACTIVITY_HEIGHT.reasoning
                        : entry.activity.kind === "reasoning" && expanded
                          ? REASONING_ACTIVITY_CHROME +
                            markdownBodyHeight(
                                messageReferencesResolve(
                                    entry.activity.text,
                                    context.references,
                                    false,
                                ),
                                width - activityInset - 16,
                                cache?.text,
                                0,
                                true,
                                entry.activity.streaming,
                            )
                          : entry.activity.kind === "agentMessage" &&
                              entry.activity.textShort !== undefined &&
                              entry.activity.text.trim().length > 0
                            ? ACTIVITY_HEIGHT.agentMessage +
                              agentBriefHeight(
                                  entry.activity.textShort,
                                  entry.activity.text,
                                  expanded,
                                  width - activityInset,
                                  context.references,
                                  cache?.text,
                              )
                            : entry.activity.kind === "agentMessage" && expanded
                              ? AGENT_MESSAGE_ACTIVITY_CHROME +
                                markdownBodyHeight(
                                    messageReferencesResolve(
                                        entry.activity.text,
                                        context.references,
                                        false,
                                    ),
                                    width - activityInset - 16,
                                    cache?.text,
                                )
                              : entry.activity.kind === "tool" &&
                                  entry.activity.tool.presentation?.type === "media" &&
                                  stickersOnly(entry.activity.tool.presentation.items)
                                ? ACTIVITY_HEIGHT.tool -
                                  ACTIVITY_LINE_HEIGHT +
                                  entry.activity.tool.presentation.items.reduce(
                                      (total, item) =>
                                          total +
                                          TOOL_MEDIA_GAP +
                                          stickerBox(conversationStickerSize(item)).height,
                                      0,
                                  )
                                : entry.activity.kind === "tool" &&
                                    ((entry.activity.tool.presentation?.type === "gen_ui" &&
                                        context.inlinePage !== undefined) ||
                                        context.inlinePage?.alone === true)
                                  ? ACTIVITY_HEIGHT.tool -
                                    ACTIVITY_LINE_HEIGHT +
                                    inlinePageHeight(context.inlinePage)
                                  : entry.activity.kind === "tool"
                                    ? ACTIVITY_HEIGHT.tool +
                                      toolResultHeight(
                                          entry,
                                          width - activityInset,
                                          context.surface === "conversation"
                                              ? toolMediaMeasure(width)
                                              : width - activityInset,
                                          context.inlinePage,
                                          context.mediaRun,
                                          context.mediaPlaced,
                                          expanded,
                                          context.references,
                                          cache?.text,
                                      )
                                    : conversationActivityHeight(entry.activity.kind);
                if (activityHeight === undefined) return undefined;
                return startsGroup
                    ? ACTIVITY_LEAD_CHROME + ACTIVITY_LEAD_RUN_SEPARATION + activityHeight
                    : activityHeight;
            },
        );
    }
    /* A settled footer owns the clearance above it unless prose does. */
    if (entry.kind === "turnStatus") {
        if (conversationTurnStatusEmpty(entries, index, context.liveStatus)) return 0;
        const afterActivity = conversationTurnStatusAfterActivity(entries, index);
        return rowHeightCached(
            cache,
            entry,
            `turn-status:${afterActivity ? "after-activity" : "plain"}`,
            () => (afterActivity ? 36 : 32),
        );
    }
    if (entry.kind === "delegation") {
        const startsGroup =
            context.surface === "conversation" && conversationAgentRowStartsGroup(entries, index);
        return rowHeightCached(
            cache,
            entry,
            `delegation:${startsGroup ? "lead" : "plain"}`,
            () => DELEGATION_HEIGHT + (startsGroup ? ACTIVITY_LEAD_CHROME : 0),
        );
    }
    if (entry.kind === "notice") {
        if (entry.variant === "compute")
            return rowHeightCached(
                cache,
                entry,
                `notice:compute:${String(width)}:${context.expanded ? "expanded" : "collapsed"}`,
                () => computeNoticeHeight(entry, width, context.expanded ?? false, cache?.text),
            );
        if (entry.variant === "divider")
            return context.people === undefined || context.people === "agent"
                ? rowHeightCached(cache, entry, "notice:divider", () => DIVIDER_HEIGHT)
                : PEOPLE_SEPARATOR_HEIGHT;
        /* A notice that opens its turn wears the same identity header a
           tool-first row does, and therefore the same chrome above it, with
           the same 6px a run of tool rows opens under it. */
        const lead =
            context.surface === "conversation" && conversationAgentRowStartsGroup(entries, index)
                ? ACTIVITY_LEAD_CHROME + ACTIVITY_LEAD_RUN_SEPARATION
                : 0;
        if (entry.failure !== undefined) {
            const failure = entry.failure;
            /* Led or not, the card's content keeps the agent's text column. */
            const measure = width - AGENT_INSET - ERROR_TEXT_INSET;
            const options = context.failure ?? FAILURE_ROW_INERT;
            const layout = conversationFailureCardLayout(failure, {
                current: options.current,
                actions: options.actions,
                ...(options.switchTargets ? { targets: options.switchTargets } : {}),
                ...(context.errorAssistance ? { assistance: context.errorAssistance } : {}),
            });
            const segments = conversationFailureMessage(failure, options.clock ?? {});
            const details = conversationFailureDetails(failure);
            const detailsOpen = details !== undefined && context.expanded === true;
            return rowHeightCached(
                cache,
                entry,
                [
                    "failure",
                    String(width),
                    String(lead),
                    segments.map((segment) => `${segment.kind}:${segment.text}`).join("\u0000"),
                    layout.lineAction || layout.switchTargets || layout.billing || layout.assistance
                        ? "actions"
                        : "",
                    layout.assistance?.detail ?? "",
                    layout.resolution ?? "",
                    details === undefined
                        ? ""
                        : `${detailsOpen ? "open" : "shut"}:${details.map((detail) => detail.value).join("\u0000")}`,
                ].join(":"),
                () => {
                    let height =
                        lead +
                        FAILURE_CHROME +
                        2 * CHAT_FRAME_TEXT_INSET +
                        errorRichTextHeight(
                            segments.map((segment) =>
                                segment.kind === "code"
                                    ? { code: segment.text, extraWidth: FAILURE_CODE_EXTRA }
                                    : { text: segment.text },
                            ),
                            measure,
                            cache?.text,
                        );
                    if (details !== undefined) {
                        height += FAILURE_SECTION_GAP + FAILURE_REQUEST_BAR;
                        if (detailsOpen)
                            height +=
                                FAILURE_REQUEST_GAP +
                                (details.length - 1) * FAILURE_REQUEST_ROW_GAP +
                                details.reduce(
                                    (total, detail) =>
                                        total +
                                        monoOutputTextHeight(
                                            detail.value,
                                            measure - FAILURE_REQUEST_LABEL,
                                            cache?.text,
                                        ),
                                    0,
                                );
                    }
                    if (layout.resolution !== undefined)
                        return (
                            height +
                            FAILURE_RESOLUTION_GAP +
                            errorTextHeight(layout.resolution, measure, cache?.text)
                        );
                    if (layout.assistance?.detail)
                        height +=
                            FAILURE_SECTION_GAP +
                            errorTextHeight(layout.assistance.detail, measure, cache?.text);
                    /* The buttons never wrap: the switch gives way instead. */
                    if (layout.lineAction || layout.switchTargets || layout.assistance)
                        height += FAILURE_SECTION_GAP + SMALL_BUTTON_HEIGHT + FAILURE_ACTIONS_FOOT;
                    return height;
                },
            );
        }
        if (entry.level === "error" || entry.retry !== undefined) {
            const measure = width - (lead > 0 ? AGENT_INSET : 126) - ERROR_TEXT_INSET;
            const assistance =
                context.errorAssistance &&
                (!entry.error || entry.error.recovery.actions.includes("ask_chief"))
                    ? conversationErrorAssistanceText(context.errorAssistance)
                    : undefined;
            return rowHeightCached(
                cache,
                entry,
                `error:${String(width)}:${String(lead)}:${assistance?.label ?? ""}:${assistance?.detail ?? ""}`,
                () =>
                    lead +
                    ERROR_TEXT_CHROME +
                    errorTextHeight(conversationErrorTitle(entry), measure, cache?.text, true) +
                    errorTextHeight(entry.text, measure, cache?.text) +
                    [
                        ...conversationErrorDetails(entry.error),
                        ...(entry.error?.recovery.steps ?? []),
                    ].reduce(
                        (height, text) => height + 4 + errorTextHeight(text, measure, cache?.text),
                        0,
                    ) +
                    (entry.error?.recovery.commands ?? []).reduce(
                        (height, command) =>
                            height +
                            4 +
                            errorTextHeight(command.label, measure, cache?.text) +
                            4 +
                            36,
                        0,
                    ) +
                    (assistance
                        ? 4 +
                          errorTextHeight(assistance.label, measure, cache?.text) +
                          (assistance.detail
                              ? 4 + errorTextHeight(assistance.detail, measure, cache?.text)
                              : 0)
                        : 0),
            );
        }
        if (entry.variant === "ownerRequest")
            return rowHeightCached(
                cache,
                entry,
                `reader-notice:${String(width)}:${String(lead)}`,
                () =>
                    lead +
                    SYSTEM_NOTIFICATION_HEIGHT -
                    20 +
                    conversationNoticeTextHeight(
                        entry.text,
                        width - (lead > 0 ? agentInset() : 126) - 22,
                        cache?.text,
                    ),
            );
        return rowHeightCached(
            cache,
            entry,
            `notice:${entry.level}:${String(width)}:${String(lead)}`,
            () => lead + SYSTEM_NOTIFICATION_HEIGHT,
        );
    }
    if (entry.kind === "request") {
        /* An answered question that opens its turn carries the identity line. */
        const lead =
            entry.request.kind === "userInput" &&
            context.surface === "conversation" &&
            conversationAgentRowStartsGroup(entries, index);
        return rowHeightCached(
            cache,
            entry,
            `request:${String(width)}:${context.expanded ? "expanded" : "collapsed"}:${lead ? "lead" : "plain"}:${context.requestFailure ? `${context.requestFailure.retry ? "retry" : "failed"}:${context.requestFailure.message}` : ""}`,
            () =>
                entry.request.kind === "userInput"
                    ? /* Opening its turn, the frame sits the 6px under the
                         identity line that a run of tool rows does. */
                      (lead ? ACTIVITY_LEAD_CHROME + ACTIVITY_LEAD_RUN_SEPARATION : 0) +
                      USER_INPUT_CHROME +
                      userInputRequestHeight(
                          entry.request,
                          width,
                          context.requestFailure,
                          cache?.text,
                      )
                    : permissionRequestHeight(
                          entry.request,
                          width,
                          context.expanded ?? false,
                          cache?.text,
                      ),
        );
    }
    if (entry.kind === "summary")
        return rowHeightCached(
            cache,
            entry,
            `summary:${context.expanded ? "expanded" : "collapsed"}`,
            () =>
                SUMMARY_HEIGHT +
                (context.expanded && entry.details.length > 0
                    ? entry.details.length * SUMMARY_DETAIL_HEIGHT + SUMMARY_DETAILS_PADDING
                    : 0),
        );
    if (entry.kind === "invalidMessage") return INVALID_MESSAGE_HEIGHT;
    if (entry.kind === "serviceMessage") return SERVICE_MESSAGE_HEIGHT;
    if (entry.kind === "formRecord") return FORM_RECORD_HEIGHT;
    if (entry.kind === "call") {
        const people = conversationMessagePeople(entries, index, context);
        const card = happyCallEntryCardHeight(entry);
        /* Among people a call stands as a message with no text does: its
           run's padding, its starter's name bar, then its card 4px under. */
        return people === undefined
            ? CALL_ROW_PADDING + card
            : (people.opens ? PEOPLE_PADDING.opens : PEOPLE_PADDING.within) +
                  (people.named ? PEOPLE_NAME_BAR_HEIGHT : 0) +
                  MEDIA_MARGIN_BARE +
                  card;
    }
    if (entry.kind === "historyGap") return UNREAD_DIVIDER_HEIGHT;
    if (entry.kind === "unreadDivider")
        return context.people === undefined || context.people === "agent"
            ? UNREAD_DIVIDER_HEIGHT
            : PEOPLE_SEPARATOR_HEIGHT;
    const message = entry.message;
    const people = conversationMessagePeople(entries, index, context);
    /* Among people an agent answers in a person's bubble (`conversationPeopleRun`). */
    const agent = message.sender?.kind === "agent" && people === undefined;
    const own = message.sender !== undefined && message.sender.id === context.viewerId;
    const grouped = conversationMessageGrouped(entries, index);
    const treatment: MessageTreatment = agent
        ? context.agentMessages === "bubbles"
            ? "agentBubble"
            : "agent"
        : own
          ? "own"
          : "incoming";
    const trace = message.agentTrace;
    /* A running turn keeps its live readout on the message-list footer, so the
       message row itself only gains the compact "View traces" accessory once the
       turn has settled. */
    const traceCollapsible =
        trace !== undefined &&
        trace.status !== "pending" &&
        trace.status !== "running" &&
        trace.entryCount > 0;
    const hasBody = conversationMessageText(message).length > 0;
    const resumesAfterActivity =
        agent &&
        context.surface === "conversation" &&
        conversationEntryResumesAfterActivity(entries, index);
    const precedesActivity =
        agent &&
        context.surface === "conversation" &&
        conversationEntryPrecedesActivity(entries, index);
    const closedByStatus =
        context.surface === "conversation" &&
        conversationMessageClosedByStatus(entries, index, context.liveStatus);
    const continued =
        agent && context.surface === "conversation" && conversationMessageContinued(entries, index);
    /* A fact about someone else's message stands over the bubble opening their run. */
    const contextNoted =
        !own &&
        entry.contextNote !== undefined &&
        /* A named run carries the note on its name's line (`.happy-message__peer-note`). */
        (people ? people.opens && !people.named : !grouped);
    /* The message it answers takes a card over its words, on every row that answers one. */
    const replyLined = entry.replyTo !== undefined && message.deleted !== true;
    const forwardLined = entry.forwardedFrom !== undefined && message.deleted !== true;
    /* The column the row's pictures and files are laid out in. */
    const mediaWidth =
        width - (people?.lane ? PEOPLE_FACE_LANE : 0) - (agent ? 0 : agentOwnLane(context, own));
    const cacheKey = [
        "message",
        String(width),
        context.surface,
        treatment,
        grouped ? "grouped" : "leading",
        context.messageExpanded === undefined
            ? "uncapped"
            : context.messageExpanded
              ? "expanded"
              : "compact",
        traceCollapsible ? "trace" : "plain",
        resumesAfterActivity ? "resumed" : "continuous",
        precedesActivity
            ? "continues"
            : closedByStatus
              ? "closing"
              : continued
                ? "continued"
                : "open",
        // What the body's references read as: a title changing re-sizes the row.
        messageReferencesSignature(
            conversationEntryReferences(entry),
            conversationMessageReferences(message, context.references),
        ),
        context.messageLayouts?.signature ?? "",
        messageLayoutsFramesSignature(context.messageLayouts),
        people === undefined
            ? ""
            : `people:${people.opens ? "o" : ""}${people.closes ? "c" : ""}${people.named ? "n" : ""}${people.lane ? "l" : ""}${people.leads ? "L" : ""}`,
        contextNoted ? "note" : "",
        replyLined ? "reply" : "",
        forwardLined ? "forwarded" : "",
        linkPreviewSignature(context.linkPreview),
        message.reactions
            .map((reaction) => `${reaction.emoji ?? reaction.key}${String(reaction.count)}`)
            .join(",") + (context.reactionAdd ? "+" : ""),
    ].join(":");
    return rowHeightCached(cache, entry, cacheKey, () => {
        const input = conversationMessageHeightInput(
            entry,
            grouped,
            context,
            cache,
            people,
            conversationMessageTimeOnCard(entry, grouped, context, cache?.text, people),
        );
        let height = messageRowHeight(input);
        const card = conversationMessageLinkPreviewLayout(
            entry,
            grouped,
            context,
            cache?.text,
            people,
        );
        if (card) height += linkPreviewBlockHeight(card, people !== undefined);
        if (resumesAfterActivity)
            height +=
                RESUMED_PADDING_TOP -
                (grouped
                    ? CONVERSATION_AGENT_PADDING_TOP.grouped
                    : CONVERSATION_AGENT_PADDING_TOP.leading);
        if (precedesActivity || closedByStatus || continued)
            height +=
                (precedesActivity
                    ? CONTINUES_PADDING_BOTTOM
                    : closedByStatus
                      ? CLOSING_PADDING_BOTTOM
                      : CONVERSATION_AGENT_PADDING_BOTTOM.grouped) -
                (grouped
                    ? CONVERSATION_AGENT_PADDING_BOTTOM.grouped
                    : treatment === "agentBubble"
                      ? CONVERSATION_AGENT_BUBBLE_PADDING_BOTTOM
                      : CONVERSATION_AGENT_PADDING_BOTTOM.leading);
        const images: MediaFlowImage[] = [];
        let cards = 0;
        let videos = 0;
        /* A name bar over a picture or a recording joins it, with no gap. */
        if (
            people?.named &&
            conversationMessagePeerBarWidth(entry, context.width, people) !== undefined
        )
            height -= MEDIA_MARGIN_BARE;
        for (const attachment of message.attachments) {
            if (attachment.kind === "inlineImage") {
                images.push({ width: attachment.width, height: attachment.height });
            } else if (attachmentIsPhoto(attachment)) {
                images.push({
                    width: attachment.width,
                    height: attachment.height,
                    ...(attachment.thumbhash ? { thumbhash: attachment.thumbhash } : {}),
                });
            } else {
                cards += 1;
                if (attachment.sticker && attachment.openUrl)
                    videos +=
                        stickerBox(conversationStickerSize(attachment)).height -
                        ATTACHMENT_CARD_HEIGHT;
                else if (attachment.inlinePlayback && attachment.openUrl) {
                    videos +=
                        Math.min(
                            CONVERSATION_VIDEO_WIDTH,
                            Math.max(
                                0,
                                messageContentMeasure(mediaWidth, treatment, people !== undefined),
                            ),
                        ) /
                            conversationVideoAspect(attachment) -
                        ATTACHMENT_CARD_HEIGHT;
                }
            }
        }
        if (images.length > 0)
            height += messageMediaHeight(
                images,
                mediaWidth,
                treatment,
                hasBody,
                people !== undefined,
            );
        if (cards > 0)
            height +=
                (hasBody ? MEDIA_MARGIN : MEDIA_MARGIN_BARE) +
                cards * ATTACHMENT_CARD_HEIGHT +
                (cards - 1) * ATTACHMENT_CARD_GAP +
                videos;
        if (contextNoted) height += 21;
        if (replyLined) height += MESSAGE_REPLY_TO_HEIGHT;
        if (forwardLined) height += MESSAGE_FORWARDED_HEIGHT;
        const reactions = conversationMessageBubbleReactions(entry, grouped, context, input);
        if (reactions) {
            height += reactions.height;
            /* Under a card, the lower padding the card takes when it closes the bubble. */
            if (card)
                height +=
                    LINK_PREVIEW_GAP +
                    card.height -
                    linkPreviewBlockHeight(card, people !== undefined);
        } else if (message.reactions.length > 0)
            height += messageReactionsHeight(
                message.reactions.map((reaction) => reaction.count),
                context.reactionAdd === true,
                messageContentMeasure(mediaWidth, treatment, people !== undefined),
            );
        return height;
    });
}

/** `.happy-message__reply-to`: its 44px card and the 4px under it. */
const MESSAGE_REPLY_TO_HEIGHT = 48;

/** `.happy-message__forwarded`: its 16px line and the 5px under it, as the context note's. */
const MESSAGE_FORWARDED_HEIGHT = 21;

/** `.happy-message__reactions`: its top margin, and the gap between chips and between lines. */
const REACTIONS_MARGIN_TOP = 6;
const REACTIONS_GAP = 6;
/** `.happy-reaction-chip`: its height, its width besides its count, and each digit's set width. */
const REACTION_CHIP_HEIGHT = 24;
const REACTION_CHIP_CHROME = 41;
const REACTION_COUNT_DIGIT = 7;
const REACTION_ADD_WIDTH = 32;
/** `.happy-reaction-chip[data-bubble]`: the same of a chip in a bubble. */
const REACTION_BUBBLE_CHROME = 35;
const REACTION_BUBBLE_COUNT_DIGIT = 8;
/** `.happy-message__body > .happy-message__reactions`: the gap, and the room under the chips. */
const REACTIONS_BUBBLE_GAP = 4;
const REACTIONS_BUBBLE_MARGIN_BOTTOM = { people: 6, other: 2 } as const;
/** `.happy-message__reactions > .happy-message__peer-time`: its padding, and a line of its own. */
const REACTIONS_BUBBLE_TIME_PADDING = 8;
const REACTIONS_BUBBLE_TIME_HEIGHT = 16;

/** Where boxes of these widths break into lines at `measure`: each line's width. */
function reactionLines(widths: readonly number[], gap: number, measure: number): number[] {
    const lines: number[] = [];
    for (const width of widths) {
        const used = lines.at(-1);
        if (used === undefined || used + gap + width > measure) lines.push(width);
        else lines[lines.length - 1] = used + gap + width;
    }
    return lines;
}

/** Height of a message's reaction chips under it, wrapped at the message's measure. */
export function messageReactionsHeight(
    counts: readonly number[],
    add: boolean,
    measure: number,
): number {
    const widths = counts.map(
        (count) => REACTION_CHIP_CHROME + String(count).length * REACTION_COUNT_DIGIT,
    );
    if (add) widths.push(REACTION_ADD_WIDTH);
    const lines = reactionLines(widths, REACTIONS_GAP, measure).length;
    return REACTIONS_MARGIN_TOP + lines * REACTION_CHIP_HEIGHT + (lines - 1) * REACTIONS_GAP;
}

/**
 * The reactions a bubble closes with: the widest of their lines, and what they
 * add to the bubble's height. The time, or a grouped agent bubble's run of
 * trace control and time, ends their last line, or stands on one of its own.
 * `undefined` where the message has none, or no bubble to hold them, which
 * keeps them under it (`messageReactionsHeight`).
 */
function conversationMessageBubbleReactions(
    entry: Extract<ConversationEntry, { kind: "message" }>,
    grouped: boolean,
    context: ConversationRowContext,
    input: MessageRowHeightInput,
): { readonly width: number; readonly height: number } | undefined {
    const message = entry.message;
    if (message.reactions.length === 0 || !input.bodyVisible || input.treatment === "agent")
        return undefined;
    const people = input.people !== undefined;
    const own = input.treatment === "own";
    const time = conversationMessageTime(message) ?? "";
    const trace = message.agentTrace;
    const foot = people
        ? conversationMessagePeerTimeWidth(time, input.textCache, own)
        : grouped && !own
          ? groupedMetaWidth(
                time,
                trace !== undefined &&
                    trace.status !== "pending" &&
                    trace.status !== "running" &&
                    trace.entryCount > 0 &&
                    trace.quiet !== true
                    ? trace
                    : undefined,
                input.textCache,
            )
          : 0;
    const chips = message.reactions.map(
        (reaction) =>
            REACTION_BUBBLE_CHROME + String(reaction.count).length * REACTION_BUBBLE_COUNT_DIGIT,
    );
    if (context.reactionAdd === true) chips.push(REACTION_ADD_WIDTH);
    const measure = messageBodyMeasure(
        input.width,
        input.treatment,
        input.time,
        input.textCache,
        people,
    );
    const chipLines = reactionLines(chips, REACTIONS_BUBBLE_GAP, measure).length;
    const lines = reactionLines(foot > 0 ? [...chips, foot] : chips, REACTIONS_BUBBLE_GAP, measure);
    return {
        width: Math.max(...lines),
        height:
            REACTIONS_MARGIN_TOP +
            chipLines * REACTION_CHIP_HEIGHT +
            (lines.length - chipLines) * REACTIONS_BUBBLE_TIME_HEIGHT +
            (lines.length - 1) * REACTIONS_BUBBLE_GAP +
            REACTIONS_BUBBLE_MARGIN_BOTTOM[people ? "people" : "other"],
    };
}
