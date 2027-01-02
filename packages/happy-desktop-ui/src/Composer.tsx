import {
    createContext,
    use,
    useCallback,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
    type ChangeEvent,
    type ClipboardEvent as ReactClipboardEvent,
    type CSSProperties,
    type DragEvent as ReactDragEvent,
    type FormEvent,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
} from "react";
import { AudienceToggle, type AudienceValue } from "./AudienceToggle";
import { CommandPicker, type CommandPickerItem } from "./CommandPicker";
import { happyLogoBlackUrl } from "./assets";
import { Avatar, type ToneName } from "./Avatar";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Spinner } from "./Spinner";
import {
    ComposerAttachmentPreviews,
    type ComposerAttachmentPreview,
    type ComposerAttachmentPreviewsProps,
} from "./ComposerAttachmentPreviews";
import { ComposerQuoteRows, type ComposerQuoteRowsProps } from "./ComposerQuoteRows";
import {
    composerDraftEdit,
    composerDraftLinked,
    composerDraftMarkdown,
    composerDraftParse,
    composerDraftReplace,
    composerMentionLayerText,
    COMPOSER_RECALLING_INPUT,
    COMPOSER_TAG_MEMORY,
    composerTagAfter,
    composerTagBefore,
    composerTagsCovered,
    type ComposerDraft,
    type ComposerLinksHome,
} from "./composerDraft";
import {
    composerEditKindOf,
    composerHistoryChordOf,
    composerHistoryCreate,
    type ComposerEditKind,
    type ComposerHistoryState,
} from "./composerHistory";
import { ComposerMentionLayer } from "./ComposerMentionLayer";
import { ConfirmPopover } from "./ConfirmPopover";
import { type ComposerStickers, EmojiStickerPicker, StickerSuggestions } from "./StickerPicker";
import { stickerEmojiOf, stickersFind } from "./stickerSearch";
import { EmojiPicker, type EmojiItem } from "./EmojiPicker";
import { Icon, type IconName } from "./Icon";
import { commandModifier, commandModifierHeld } from "./keyboardShortcut";
import { focusUnlessWritingElsewhere, useFocusOnType } from "./useFocusOnType";
import { t } from "happy-desktop-i18n";
/* ---- ContextChips ----------------------------------------------------- */
export type ContextKind = "file" | "run";
export type ContextItem = {
    detail?: string;
    id: string;
    kind: ContextKind;
    label: string;
};
export type ContextChipsProps = {
    className?: string;
    "data-testid"?: string;
    items: ContextItem[];
    label?: string;
    onRemove?: (id: string) => void;
    readOnly?: boolean;
    style?: CSSProperties;
};
const kindIcons: Record<ContextKind, IconName> = {
    file: "doc",
    run: "play",
};
/** Attached-context row for the composer: 24px chips with kind icons. */
export function ContextChips(props: ContextChipsProps) {
    return (
        <div
            className={["happy-context-chips", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="context-chips"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.label ? (
                <span
                    className="happy-context-chips__label"
                    data-happy-desktop-ui="context-chips-label"
                >
                    {props.label}
                </span>
            ) : null}
            {props.items.map((item) => (
                <span
                    className="happy-context-chips__chip"
                    key={item.id}
                    data-kind={item.kind}
                    data-happy-desktop-ui="context-chips-chip"
                >
                    <span
                        className="happy-context-chips__icon"
                        data-happy-desktop-ui="context-chips-icon"
                    >
                        <Icon name={kindIcons[item.kind]} size={12} />
                    </span>
                    <span
                        className="happy-context-chips__text"
                        data-happy-desktop-ui="context-chips-text"
                    >
                        {item.label}
                    </span>
                    {item.detail ? (
                        <span
                            className="happy-context-chips__detail"
                            data-happy-desktop-ui="context-chips-detail"
                        >
                            {item.detail}
                        </span>
                    ) : null}
                    {!props.readOnly && props.onRemove ? (
                        <button
                            aria-label={t().conversation.composer.removeNamed({ name: item.label })}
                            className="happy-context-chips__remove"
                            data-happy-desktop-ui="context-chips-remove"
                            onClick={() => props.onRemove?.(item.id)}
                            type="button"
                        >
                            <Icon name="close" size={12} />
                        </button>
                    ) : null}
                </span>
            ))}
        </div>
    );
}
/* ---- MentionPicker ----------------------------------------------------- */
export type Mentionable = {
    description?: string;
    /** A glyph for what it is, in place of the initials. */
    icon?: IconName;
    /** The Happy agent itself: it wears the Happy mark, as its messages do. */
    brand?: boolean;
    id: string;
    /** Their profile photo, for a person who has one. */
    imageUrl?: string;
    initials: string;
    /**
     * The Markdown choosing it stands for, such as `[Name](happy://users/…)`,
     * shown in the draft as `@Name`; `@` and its name when absent.
     */
    insertion?: string;
    name: string;
    /** A person rather than an agent, a chat, or a file: pictured round. */
    person?: boolean;
    status?: "ready" | "working";
    tone?: ToneName;
};
export type MentionPickerProps = {
    /** Optional controlled highlight; defaults to the first filtered mention. */
    activeId?: string;
    className?: string;
    "data-testid"?: string;
    /** Visible heading for the picker (default "Mentions"). */
    label?: string;
    /** Exactly the candidates to show; whoever owns the query decides them. */
    mentions?: Mentionable[];
    onSelect: (mention: Mentionable) => void;
    /** The token these candidates answer, named in the empty state. */
    query: string;
    style?: CSSProperties;
};
function filterMentions(mentions: Mentionable[], query: string) {
    const needle = query.trim().toLowerCase();
    return needle
        ? mentions.filter((mention) => mention.name.toLowerCase().includes(needle))
        : mentions;
}
/**
 * Raised popover listing the mention candidates it is given. It spans the
 * composer it belongs to and wears the command picker's geometry — quiet
 * section headings over one-line 32px rows — so `@` and `/` are one surface.
 */
/** Keeps the highlighted row in view as the arrow keys move it through a scrolled list. */
function activeRowReveal(element: HTMLButtonElement | null): void {
    // Only the list scrolls: `scrollIntoView` would move the transcript too.
    const rows = element?.parentElement;
    if (!element || !rows) return;
    const top = element.offsetTop;
    if (top < rows.scrollTop) rows.scrollTop = top;
    else if (top + element.offsetHeight > rows.scrollTop + rows.clientHeight)
        rows.scrollTop = top + element.offsetHeight - rows.clientHeight;
}

export function MentionPicker(props: MentionPickerProps) {
    const candidates = () => props.mentions ?? [];
    const activeId = () => props.activeId ?? candidates()[0]?.id;
    const row = (mention: Mentionable) => (
        <button
            aria-selected={mention.id === activeId() ? "true" : "false"}
            key={mention.id}
            className="happy-mention-picker__row"
            data-active={mention.id === activeId() ? "" : undefined}
            data-happy-desktop-ui="mention-picker-row"
            data-mention-id={mention.id}
            onClick={() => props.onSelect(mention)}
            ref={mention.id === activeId() ? activeRowReveal : undefined}
            role="option"
            type="button"
        >
            {mention.icon ? (
                <span
                    aria-hidden="true"
                    className="happy-mention-picker__icon"
                    data-happy-desktop-ui="mention-picker-icon"
                >
                    <Icon name={mention.icon} size={16} />
                </span>
            ) : (
                <Avatar
                    imageTheme={mention.brand ? "brand" : undefined}
                    imageUrl={mention.brand ? happyLogoBlackUrl : mention.imageUrl}
                    initials={mention.initials}
                    size="xs"
                    tone={mention.tone}
                    type={mention.person ? "human" : "agent"}
                />
            )}
            <span
                className="happy-mention-picker__meta"
                data-happy-desktop-ui="mention-picker-meta"
            >
                <span
                    className="happy-mention-picker__name"
                    data-happy-desktop-ui="mention-picker-name"
                >
                    {mention.name}
                </span>
                {mention.description ? (
                    <span
                        className="happy-mention-picker__description"
                        data-happy-desktop-ui="mention-picker-description"
                    >
                        {mention.description}
                    </span>
                ) : null}
            </span>
            {mention.status
                ? ((status) => (
                      <Badge
                          className="happy-mention-picker__status"
                          label={status}
                          variant={status === "ready" ? "success" : "warning"}
                      />
                  ))(mention.status)
                : null}
        </button>
    );
    return (
        <div
            aria-label={props.label ?? t().conversation.composer.mentions}
            className={["happy-mention-picker", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="mention-picker"
            data-testid={props["data-testid"]}
            role="listbox"
            style={props.style}
        >
            <div
                className="happy-mention-picker__header"
                data-happy-desktop-ui="mention-picker-header"
            >
                {props.label ?? t().conversation.composer.mentions}
            </div>
            {candidates().length > 0 ? (
                // People, chats, artifacts, Spaces, and Surfaces run longer
                // than the room above a composer: the rows scroll under the
                // header, on the browser's own bar.
                <div
                    className="happy-mention-picker__rows"
                    data-happy-desktop-ui="mention-picker-rows"
                >
                    {candidates().map(row)}
                </div>
            ) : (
                <div
                    className="happy-mention-picker__empty"
                    data-happy-desktop-ui="mention-picker-empty"
                >
                    {t().conversation.composer.noMentions({ query: props.query })}
                </div>
            )}
        </div>
    );
}
/* ---- Composer ----------------------------------------------------------- */
/**
 * How files reached the composer. A paste is told apart because the browser's
 * clipboard can carry fewer files than the system's did, and only the owner's
 * host can go back and ask the system for the rest.
 */
export type ComposerAttachmentsOrigin = "picked" | "pasted" | "dropped";
/**
 * How much room the composer takes. `regular` is the full card: the draft
 * over a toolbar of its own. `compact` is one row, the attachment control,
 * the draft and Send side by side, growing upward as the draft wraps or
 * breaks a line; it leaves out the model picker, the mention and emoji
 * controls and the footer.
 */
export type ComposerDensity = "regular" | "compact";

export type ComposerProps = {
    /** See `ComposerDensity`; `regular` when absent, unless a chat card holds it compact. */
    density?: ComposerDensity;
    /** Native file-picker accept filter, used with `onAttachmentsSelect`. */
    attachmentAccept?: string;
    /** Allows more than one file in the native picker. */
    attachmentMultiple?: boolean;
    /** Draft files rendered as compact square previews above the text. */
    attachmentPreviews?: readonly ComposerAttachmentPreview[];
    /**
     * Current message destination. Supplying it (with `onAudienceChange`)
     * renders the People/Agents toggle and enables Shift+Tab switching.
     */
    audience?: AudienceValue;
    className?: string;
    /** Short companion for `hint`, shown only when the toolbar needs to compact. */
    compactHint?: string;
    /**
     * Native plugin composer contribution triggers. The composer retains this
     * integration point while those controls are temporarily withheld.
     */
    contributions?: ReactNode;
    contextItems?: ContextItem[];
    /**
     * Slash commands offered for the current draft, already filtered by the
     * owner. Supplying them (with `onCommandSelect`) renders the command
     * popover and gives the arrow keys, Enter, and Tab to it.
     */
    commands?: readonly CommandPickerItem[];
    /** Chooses a command from the popover; the owner may invoke it or expand it in the draft. */
    onCommandSelect?: (id: string) => void;
    "data-testid"?: string;
    disabled?: boolean;
    /**
     * Makes this composer the last resort for content the surface has no other
     * home for: a character typed — or a Cmd/Ctrl+V pasted — while no control
     * that wants it has focus moves focus here and lands in the draft, and files
     * dragged anywhere over the window that nothing else answers are attached
     * here rather than opened by the browser. Only the composer the reader is
     * currently writing into may claim any of that, so an owner that mounts more
     * than one composer at a time turns it on for exactly one of them.
     */
    focusOnType?: boolean;
    /**
     * What this composer is currently writing into. Whenever the value changes
     * the caret is put in the draft, so arriving somewhere new — a conversation
     * just opened, a workspace just made — is already somewhere to type.
     *
     * It is the identity of the destination rather than a "focus now" flag,
     * because the same composer stays mounted across the move: what changed is
     * the only thing that can say a move happened at all. An owner that never
     * wants the caret taken leaves it out, and one that mounts two composers
     * gives it to whichever of them is being written into.
     */
    focusKey?: string;
    /**
     * Which draft the text control is editing. Undo and Redo only ever step
     * through the draft being edited: when this changes, the history of the
     * draft before it is gone. Absent, the composer's whole lifetime is one
     * draft, until its text is replaced from outside.
     */
    draftId?: string;
    /** e.g. "Enter to send · @ to hand off to an agent" */
    hint?: string;
    /** Opens a host-owned attachment browser. Takes precedence over the native picker. */
    onAttachFile?: () => void;
    /** Called for toggle clicks and Shift+Tab with the next audience. */
    onAudienceChange?: (audience: AudienceValue) => void;
    /** Receives files picked, pasted into the draft, or dropped onto the composer. */
    onAttachmentsSelect?: (files: File[], origin: ComposerAttachmentsOrigin) => void;
    /** Opens one of the draft's media previews in the full-window viewer. */
    onAttachmentPreviewOpen?: ComposerAttachmentPreviewsProps["onOpen"];
    /** Passages quoted from the transcript, drawn as rows above the draft. */
    quotes?: ComposerQuoteRowsProps["quotes"];
    /** Opens the reply editor for one of the draft's quotes. */
    onQuoteEdit?: ComposerQuoteRowsProps["onEdit"];
    /** Drops one of the draft's quotes. */
    onQuoteRemove?: ComposerQuoteRowsProps["onRemove"];
    onContextRemove?: (id: string) => void;
    /** Tries a draft attachment that failed again. */
    onAttachmentRetry?: (id: string) => void;
    /** Called after an emoji is selected. Unicode emoji are also inserted into the draft. */
    onEmojiSelect?: (emoji: EmojiItem) => void;
    /** Reports browser focus transitions of the editable text control. */
    onFocusChange?: (focused: boolean) => void;
    /** Called when a mention is inserted from the picker. */
    onMentionSelect?: (mention: Mentionable) => void;
    /**
     * Mention candidates. Passing an array — even an empty one — is what makes
     * this composer a mentioning one: the `@` action, the token detection, and
     * the picker all follow the prop being present rather than the list having
     * anything in it, so a list that is still being searched cannot take the
     * affordance away.
     */
    mentions?: Mentionable[];
    /**
     * The active `@` token when the owner detects it and searches for the
     * candidates itself. Supplying it turns off the local name filter: the list
     * already answers this token, and matching it again here would throw away
     * everything the search matched some other way than by substring.
     */
    mentionQuery?: string;
    /** Visible heading above the mention candidates (default "Mentions"). */
    mentionPickerLabel?: string;
    /** Optional controlled model-selection control, rendered in the composer toolbar. */
    modelControl?: ReactNode;
    /** Optional controlled accessory rendered below the composer card. */
    footerControl?: ReactNode;
    onSend: () => unknown;
    /**
     * Ends the agent's current inference. With `running`, it takes over the send
     * control while the draft is empty; typing gives the control back to sending,
     * because a message written during a run steers it rather than stopping it.
     * Escape in the text control calls it too, whatever the draft holds.
     */
    onStop?: () => void;
    /**
     * Stops the agents this conversation delegated to. Offered while
     * `subagentsRunning` and not `running`: the same circle then stays a stop
     * control after the conversation's own turn has ended, and asks before
     * calling this. While `running`, Stop is `onStop` exactly as before.
     */
    onSubagentsStop?: () => void;
    /**
     * The draft as Markdown. In a mentioning composer each mention in it, a
     * `[Name](happy://…)` link, reads `@Name` in the textarea on a tint, and
     * goes back to its link in every value handed out.
     */
    onValueChange: (value: string) => void;
    placeholder?: string;
    /** Keeps the composer geometry stable while the current send is being acknowledged. */
    pending?: boolean;
    /**
     * The draft is on its way and stays here until it was taken. It can be
     * written on, which keeps the focus and the caret where they are, but it is
     * not sent again: the send control turns meanwhile and a press does nothing.
     */
    sending?: boolean;
    /** True while the agent is producing a reply, which is what `onStop` ends. */
    running?: boolean;
    /** True while agents this conversation delegated to are still working. */
    subagentsRunning?: boolean;
    /** Emoji available to the composer's searchable picker. */
    emoji?: EmojiItem[];
    /**
     * The stickers this composer offers beside every emoji, from one panel;
     * it takes the place of `emoji`. Stickers for a draft that is one emoji
     * are offered above it.
     */
    stickers?: ComposerStickers;
    /** Emoji ids rendered in the picker's recent section. */
    recentEmoji?: string[];
    /** Overrides the text-only send check when attached context is sendable. */
    sendEnabled?: boolean;
    /**
     * Keeps the local draft editable while withholding the network submission.
     * This is distinct from `disabled`, which closes the whole composer.
     */
    submitDisabled?: boolean;
    style?: CSSProperties;
    value: string;
};
const LINE_HEIGHT = 22;
const MIN_LINES = 1;

/** A draft with no mentions in it. */
const NO_TAGS: ComposerDraft["tags"] = [];

/**
 * How far an edge fade may reach into the draft. It is a ceiling, never a fixed
 * band: a fade is only ever as tall as the line fragment the scrollport is
 * already cutting, so a line that is entirely visible — with its selection and
 * its caret — is never painted over.
 */
const MAX_FADE = 10;

/**
 * The half-leading between a line box's edge and its glyphs: (22 - 16) / 2 for
 * the draft's 16px text on 22px lines. A cut no deeper than this takes leading
 * only — no glyph is sliced — so it needs no fade. Browsers park the draft
 * exactly there: scrolling the caret into view reveals the caret's own box, not
 * the leading below it, leaving the line a couple of pixels short of aligned.
 * Without this the caret's own line, fully legible, was fed to the bottom fade.
 */
const LINE_LEADING = 3;

/**
 * The fade for one cut line, from how much of it the scrollport hides. It never
 * exceeds the hidden part — softening a cut is proportional to the cut, so a
 * line missing 2px is not covered by a 10px band — nor the visible fragment, so
 * a whole line, its selection, and its caret are never painted over.
 */
function cutLineFade(hidden: number) {
    if (hidden <= LINE_LEADING) return 0;
    return Math.min(LINE_HEIGHT - hidden, hidden, MAX_FADE);
}

/**
 * Points inside the card that already belong to something: a control, a link,
 * an editable area, an attachment chip whose name stays selectable, or a
 * popover that owns its own pointer and keyboard interaction. Everything else
 * in the card is the draft's own dead space.
 */
const SURFACE_CLAIMED_TARGETS =
    '[data-happy-desktop-ui="composer-popover"], [data-happy-desktop-ui="composer-emoji-popover"], [data-happy-desktop-ui="composer-stop-popover"], [data-happy-desktop-ui="context-chips-chip"], button, input, textarea, select, a, [contenteditable], [tabindex], [role="button"], [role="combobox"], [role="listbox"], [role="option"], [role="menu"], [role="menuitem"]';

/**
 * Below the card the composer stops being one input surface. The footer row
 * carries the session's own controls and agent-authored status text, which
 * stays selectable and never hands the caret to the draft.
 */
const FOOTER_TARGETS =
    '[data-happy-desktop-ui="composer-audience"], [data-happy-desktop-ui="composer-footer"]';

/**
 * Whether a drag in flight is carrying files. `types` is the only thing a drag
 * lets anyone read before it is dropped — the items themselves stay sealed until
 * then — so it is what decides whether the composer offers itself as the
 * destination. Dragging a selection of text, including one inside the draft,
 * carries no files and is left entirely to the browser.
 */
function dragCarriesFiles(transfer: DataTransfer | null): boolean {
    return transfer !== null && Array.from(transfer.types).includes("Files");
}

/**
 * Message composer: focus-within surface card with a one-line resting textarea
 * that grows through eight lines, context chips, capability-driven file/mention/emoji actions,
 * a primary send control, and keyboard-accessible picker popovers.
 */
/** How many frames `composerTypingFocusAtEnd` waits for the draft to arrive. */
const DRAFT_ARRIVAL_FRAMES = 60;

/**
 * Puts the caret at the end of the draft in the composer that claims typing —
 * the one the reader is writing into — once that draft ends with `tail`. For a
 * control outside the conversation that has just added text to its draft: the
 * store's write reaches the textarea a frame or more later, so this waits for
 * it rather than placing the caret in the text it is about to replace.
 */
export function composerTypingFocusAtEnd(tail: string): void {
    let frames = 0;
    const settle = () => {
        const control = document.querySelector<HTMLTextAreaElement>("textarea[data-claims-typing]");
        // A draft that already held the text is left as it was, so the last
        // frame takes the caret to the end whatever the draft ends with.
        if (control && (control.value.endsWith(tail) || frames === DRAFT_ARRIVAL_FRAMES - 1)) {
            control.focus();
            control.setSelectionRange(control.value.length, control.value.length);
            return;
        }
        if (++frames < DRAFT_ARRIVAL_FRAMES) requestAnimationFrame(settle);
    };
    settle();
}

/**
 * How a composer is drawn when it is the lower part of a card that owns the
 * frame, rather than a card of its own. Its fill runs to the card's left,
 * right and bottom edges and takes the card's bottom corners; it has no
 * corners or hairline of its own. What would be the footer under it (the
 * session's controls) sits in the action lane instead, between the attachment
 * control and the model picker.
 *
 * It is said from above rather than through props because the owner that
 * decides it (a chat card) holds the composer as an opaque dock. The draft, its
 * commands, mentions typed by hand, and attachments work as they do anywhere.
 */
export type ComposerAttachment = {
    /**
     * One row: the attachment control, the draft and Send, without the model
     * picker, the mention and emoji controls, or the session's controls.
     */
    readonly compact: boolean;
    /** Told after the composer hands a message to `onSend`, so the card can show it. */
    readonly onSent?: () => void;
};

/** How close to the window's edge a popover may sit before it is pushed back in. */
const POPOVER_MARGIN = 8;

/**
 * Pushes a popover that opened past the window's top or side back inside it:
 * over a long draft, in a short window, or from a narrow card at its edge.
 */
function popoverKeepInWindow(node: HTMLElement): void {
    node.style.translate = "";
    const bounds = node.getBoundingClientRect();
    const right = window.innerWidth - POPOVER_MARGIN;
    const x =
        bounds.left < POPOVER_MARGIN
            ? POPOVER_MARGIN - bounds.left
            : Math.max(POPOVER_MARGIN - bounds.left, Math.min(0, right - bounds.right));
    const y = Math.max(0, POPOVER_MARGIN - bounds.top);
    if (x !== 0 || y !== 0) node.style.translate = `${String(x)}px ${String(y)}px`;
}

/**
 * The server the window's drafts are written on. A labelled link to something
 * on it, by its web link or its share link, reads as a mention in every
 * composer, as its `happy://` address does. Without it a composer that offers
 * mentions reads `happy://` links alone, and one that offers none reads none.
 */
export const ComposerLinksHomeContext = createContext<ComposerLinksHome | undefined>(undefined);

export const ComposerAttachmentContext = createContext<ComposerAttachment | undefined>(undefined);

export function Composer(props: ComposerProps) {
    const attachment = use(ComposerAttachmentContext);
    const attached = attachment !== undefined;
    const compact = props.density === "compact" || attachment?.compact === true;
    const composerEl = useRef<HTMLDivElement>(null);
    const fileInputEl = useRef<HTMLInputElement>(null);
    const inputEl = useRef<HTMLDivElement>(null);
    const textareaEl = useRef<HTMLTextAreaElement>(null);
    const textareaAttach = useCallback((element: HTMLTextAreaElement | null) => {
        textareaEl.current = element;
        const targetWindow = element?.ownerDocument.defaultView;
        if (!element || !targetWindow) return;
        // One drawn anew with a draft already in it, as when its chat moves to
        // the side pane, is typed on from the end rather than from the start.
        element.setSelectionRange(element.value.length, element.value.length);
        const blockSize = element.style.getPropertyValue("block-size");
        const blockSizePriority = element.style.getPropertyPriority("block-size");
        const fieldSizing = element.style.getPropertyValue("field-sizing");
        const fieldSizingPriority = element.style.getPropertyPriority("field-sizing");
        let releaseFrame: number | undefined;
        const sizingRelease = () => {
            if (releaseFrame === undefined) return;
            targetWindow.cancelAnimationFrame(releaseFrame);
            releaseFrame = undefined;
            element.style.setProperty("block-size", blockSize, blockSizePriority);
            element.style.setProperty("field-sizing", fieldSizing, fieldSizingPriority);
        };
        const sizingHold = () => {
            /* Chromium's content-sized textarea can move the sibling
             * transcript's native scroll offset while deleting its final
             * character, before `input` and despite unchanged final geometry.
             * Hold the committed box through the native edit; the
             * resulting draft resumes ordinary content sizing before React
             * handles it. No transcript render or scroll correction is needed. */
            element.style.blockSize = targetWindow.getComputedStyle(element).blockSize;
            element.style.setProperty("field-sizing", "fixed");
            if (releaseFrame !== undefined) targetWindow.cancelAnimationFrame(releaseFrame);
            // A canceled beforeinput has no input event to release the hold.
            releaseFrame = targetWindow.requestAnimationFrame(sizingRelease);
        };
        element.addEventListener("beforeinput", sizingHold);
        element.addEventListener("input", sizingRelease);
        return () => {
            element.removeEventListener("beforeinput", sizingHold);
            element.removeEventListener("input", sizingRelease);
            sizingRelease();
            textareaEl.current = null;
        };
    }, []);
    const wasBusy = useRef(Boolean(props.disabled || props.pending));
    const [mentionStart, setMentionStart] = useState<number | null>(null);
    const [typedMentionQuery, setTypedMentionQuery] = useState("");
    /* What opened the token: `@` names people and places, `#` channels. */
    const [mentionTrigger, setMentionTrigger] = useState<"@" | "#">("@");
    const [activeIndex, setActiveIndex] = useState(0);
    /*
     * Which command Enter would run. It is an index rather than an id because
     * the offered list narrows as the draft is typed; the index is clamped into
     * the current list on every read, so a shrinking list moves the highlight
     * instead of losing it.
     */
    const [commandIndex, setCommandIndex] = useState(0);
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [emojiQuery, setEmojiQuery] = useState("");
    /* The one-emoji draft whose stickers were put away with Escape. */
    const [suggestionDismissed, setSuggestionDismissed] = useState<string>();
    /* Whether Stop has asked to stop the subagents and is waiting for an answer. */
    const [stopConfirmOpen, setStopConfirmOpen] = useState(false);
    const stopAnchorEl = useRef<HTMLDivElement>(null);
    /* Whether a file drag this composer will take is currently in flight. */
    const [dropActive, setDropActive] = useState(false);
    const restoreFocusAfterSend = useRef(false);
    const [selection, setSelection] = useState({ start: 0, end: 0 });
    const busy = Boolean(props.disabled || props.pending);
    const linksHome = use(ComposerLinksHomeContext);
    const mentionsSupported = () => props.mentions !== undefined;
    const mentions = () => props.mentions ?? [];
    /* Whether links in the draft read as mentions, offered here or not. */
    const tagged = () => mentionsSupported() || linksHome !== undefined;
    /*
     * The draft as the textarea shows it. A mentioning composer reads each
     * mention link in the Markdown value as `@Name`, and keeps the draft it
     * last handed out, so a mention with no link of its own — a file, written
     * as its path — keeps its tint while it is being written. A value from
     * anywhere else, a send clearing it or a saved draft arriving, is read
     * afresh.
     */
    const [draftHeld, setDraftHeld] = useState<{
        readonly markdown: string;
        readonly draft: ComposerDraft;
    }>({ markdown: "", draft: { text: "", tags: NO_TAGS } });
    const draft: ComposerDraft = !tagged()
        ? { text: props.value, tags: NO_TAGS }
        : draftHeld.markdown === props.value
          ? draftHeld.draft
          : composerDraftParse(props.value, linksHome);
    /* The mentions deleted lately, by the words they read as, so pasting
       those words back brings each back as the mention it was. Newest last. */
    const tagMemory = useRef(new Map<string, string>());
    /* The draft the composer is writing itself through the native editing
       commands, so the input event they raise takes it as it is. */
    const pendingDraft = useRef<ComposerDraft | null>(null);
    const tagRemember = (shown: string, source: string) => {
        const memory = tagMemory.current;
        memory.delete(shown);
        memory.set(shown, source);
        if (memory.size > COMPOSER_TAG_MEMORY) memory.delete(memory.keys().next().value!);
    };
    const tagRecall = () => {
        const recall = new Map(tagMemory.current);
        for (const tag of draft.tags) recall.set(draft.text.slice(tag.start, tag.end), tag.source);
        return recall;
    };
    const draftCommit = (next: ComposerDraft) => {
        const markdown = composerDraftMarkdown(next);
        if (tagged()) setDraftHeld({ markdown, draft: next });
        props.onValueChange(markdown);
    };
    /*
     * Undo and Redo belong to the composer, not to the browser. The browser's
     * history is one per window: it replays a step into whichever element the
     * step was typed in, a draft hidden in another conversation included, and
     * loses its steps whenever a draft is written from script. This one holds
     * whole drafts of the one being edited, so a step brings back the words,
     * their mentions, and the caret where it was.
     */
    const [history] = useState(composerHistoryCreate);
    const historyDraftId = useRef(props.draftId);
    /* Set while the composer edits through a native command it has already recorded. */
    const historyHeld = useRef(false);
    /* Whether the edit now raising `input` was recorded by its `beforeinput`. */
    const historyRecorded = useRef(false);
    const historyOf = () => {
        if (historyDraftId.current !== props.draftId) {
            history.reset();
            historyDraftId.current = props.draftId;
        }
        return history;
    };
    const historyStateOf = (
        el: HTMLTextAreaElement,
        start = el.selectionStart,
        end = el.selectionEnd,
    ): ComposerHistoryState => ({
        draft: draft.text === el.value ? draft : { text: el.value, tags: NO_TAGS },
        start,
        end,
    });
    const historyEdit = (kind: ComposerEditKind, before: ComposerHistoryState) =>
        historyOf().edit(kind, before, performance.now());
    const historySettle = (next: ComposerDraft, start: number, end = start) =>
        historyOf().settle({ draft: next, start, end }, performance.now());
    const mentionQuery = () => props.mentionQuery ?? typedMentionQuery;
    /* Channels are only ever the owner's answer: the local list is people and places. */
    const mentionOwned = () => props.mentionQuery !== undefined;
    const filtered = () =>
        mentionOwned()
            ? mentions()
            : mentionTrigger === "#"
              ? []
              : filterMentions(mentions(), typedMentionQuery);
    const mentionOpen = () =>
        !busy &&
        mentionStart !== null &&
        mentions().length > 0 &&
        (mentionTrigger === "@" || mentionOwned());
    const activeMention = () => {
        const list = filtered();
        if (list.length === 0) return undefined;
        return list[Math.min(activeIndex, list.length - 1)];
    };
    const commands = () => props.commands ?? [];
    const commandOpen = () => !busy && commands().length > 0 && props.onCommandSelect !== undefined;
    const activeCommand = () => {
        const list = commands();
        if (list.length === 0) return undefined;
        return list[Math.min(commandIndex, list.length - 1)];
    };
    const selectCommand = (id: string) => {
        setCommandIndex(0);
        props.onCommandSelect?.(id);
        textareaEl.current?.focus();
    };
    const canSend = () =>
        !busy &&
        !props.sending &&
        !props.submitDisabled &&
        !commandOpen() &&
        (props.sendEnabled ?? props.value.trim().length > 0);
    /*
     * One control, two acts. While the agent is running an empty draft has
     * nothing to send, so that same circle stops the run; the moment there is
     * something to say it returns to sending, and what it sends steers the run
     * already under way.
     *
     * Unless nothing can be sent at all. A draft left in a composer that has
     * since been closed — the checkout went away, or a send is already in
     * flight — cannot steer anything, so keeping the send control there would
     * leave a disabled circle sitting on top of a run the reader still has to
     * be able to end. Whenever sending is impossible, stopping takes the
     * circle back regardless of what is written.
     */
    const subagentsStopOffered = () =>
        !props.running && Boolean(props.subagentsRunning && props.onSubagentsStop);
    const stopShown = () =>
        (Boolean(props.running && props.onStop) || subagentsStopOffered()) &&
        (busy || props.value.trim().length === 0);
    /*
     * The question belongs to the moment it was asked. Once the subagents are
     * done, the conversation's own turn has started, or the circle has gone
     * back to sending, there is nothing left to answer, and a later stretch of
     * subagent work must not find the question already open.
     */
    const stopConfirmAvailable = subagentsStopOffered() && stopShown();
    if (stopConfirmOpen && !stopConfirmAvailable) setStopConfirmOpen(false);
    const stopConfirmClose = (returnFocus: "stop" | "draft" | "none") => {
        setStopConfirmOpen(false);
        if (returnFocus === "stop")
            stopAnchorEl.current?.querySelector<HTMLElement>('[data-action="stop"]')?.focus();
        if (returnFocus === "draft") textareaEl.current?.focus();
    };
    const emoji = () => props.emoji ?? [];
    const emojiOffered = () => props.stickers !== undefined || emoji().length > 0;
    const filteredEmoji = () => {
        const needle = emojiQuery.trim().toLowerCase();
        if (!needle) return emoji();
        return emoji().filter(
            (item) =>
                item.id.toLowerCase().includes(needle) || item.name.toLowerCase().includes(needle),
        );
    };
    const hasAttachmentAction = () => Boolean(props.onAttachFile || props.onAttachmentsSelect);
    const audienceEnabled = () => Boolean(props.audience && props.onAudienceChange);
    const audienceToggle = () => {
        if (!props.audience) return;
        props.onAudienceChange?.(props.audience === "agents" ? "people" : "agents");
    };
    /*
     * Sizes the two edge fades from the scrolled draft itself. Every line box is
     * exactly LINE_HEIGHT tall, so what the scrollport cuts at each end is the
     * remainder of the offset: none of it at a line-aligned position — which is
     * where the draft rests after typing or an arrow key, and where both fades
     * collapse to nothing — and up to a line elsewhere. cutLineFade turns that
     * cut into a band, so a badly cut line is softened rather than erased and a
     * barely cut one is left alone, which is what keeps whole lines, selections,
     * and the caret out of the fades entirely.
     *
     * The measurement is written straight to the wrapper because only the
     * committed textarea knows where its own viewport sits, and a scroll gesture
     * must not re-render the composer on every frame to say so.
     */
    const draftFadeSync = (el: HTMLElement) => {
        const wrapper = inputEl.current;
        if (!wrapper) return;
        // How much of the first visible line the top edge has taken, and how
        // much of the last one the bottom edge is holding back. Either being
        // zero means that end cuts nothing and gets no fade.
        const cutAbove = el.scrollTop % LINE_HEIGHT;
        const cutBelow =
            (LINE_HEIGHT - ((el.scrollTop + el.clientHeight) % LINE_HEIGHT)) % LINE_HEIGHT;
        const hasBelow = el.scrollHeight - el.clientHeight - el.scrollTop > 0.5;
        const top = cutLineFade(cutAbove);
        const bottom = hasBelow ? cutLineFade(cutBelow) : 0;
        wrapper.style.setProperty("--happy-composer-fade-top", `${top}px`);
        wrapper.style.setProperty("--happy-composer-fade-bottom", `${bottom}px`);
    };
    const closeMention = () => {
        setMentionStart(null);
        setTypedMentionQuery("");
        setActiveIndex(0);
    };
    const closeEmoji = () => {
        setEmojiOpen(false);
        setEmojiQuery("");
    };
    const closePopovers = () => {
        closeMention();
        closeEmoji();
    };
    // eslint-disable-next-line happy-react/no-layout-effect -- a completed send returns real keyboard focus to the committed textarea only when this composer initiated the focus handoff
    useLayoutEffect(() => {
        if (wasBusy.current && !busy && restoreFocusAfterSend.current) {
            if (textareaEl.current) focusUnlessWritingElsewhere(textareaEl.current);
            restoreFocusAfterSend.current = false;
        }
        wasBusy.current = busy;
    }, [busy]);
    // Stickers can be withdrawn while their panel is open: it is closed, not only
    // hidden, so it does not open by itself when they come back.
    const emojiAvailable = emojiOffered();
    if (emojiOpen && !emojiAvailable) closeEmoji();
    const emojiShown = useRef(false);
    // eslint-disable-next-line happy-react/no-layout-effect -- a panel withdrawn with the focus inside it returns real keyboard focus to the committed textarea, as closing it does
    useLayoutEffect(() => {
        if (emojiShown.current && !emojiAvailable && textareaEl.current)
            focusUnlessWritingElsewhere(textareaEl.current);
        emojiShown.current = emojiOpen;
    }, [emojiOpen, emojiAvailable]);
    // A composer nobody can type into neither claims typing nor takes the caret.
    useFocusOnType(
        textareaEl,
        props.focusOnType === true && !busy,
        busy ? undefined : props.focusKey,
    );
    // eslint-disable-next-line happy-react/no-layout-effect -- composer popovers require one document-level outside-pointer listener whose lifetime follows the mounted composer and is completely cleaned up
    useLayoutEffect(() => {
        const onPointerDown = (event: PointerEvent) => {
            if (!composerEl.current?.contains(event.target as Node)) closePopovers();
            // The stop question is answered by its own two actions or by
            // pressing anywhere else, the composer's own text included.
            if (stopConfirmOpen && !stopAnchorEl.current?.contains(event.target as Node))
                stopConfirmClose("none");
        };
        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    });
    const rememberSelection = () => {
        const el = textareaEl.current;
        if (!el) return;
        setSelection({
            start: el.selectionStart ?? draft.text.length,
            end: el.selectionEnd ?? draft.text.length,
        });
    };
    const focusAt = (position: number) => {
        const el = textareaEl.current;
        if (!el) return;
        queueMicrotask(() => {
            el.focus();
            el.setSelectionRange(position, position);
            setSelection({ start: position, end: position });
        });
    };
    const replaceSelection = (text: string) => {
        const current = selection;
        const next = composerDraftReplace(draft, current.start, current.end, text);
        historyEdit("single", { draft, start: current.start, end: current.end });
        draftCommit(next);
        historySettle(next, current.start + text.length);
        focusAt(current.start + text.length);
    };
    /*
     * Writes `next` through the textarea's own editing command, the way typing
     * reaches it, as one undo step of its own. Where the command is unavailable
     * the value is replaced after all.
     */
    const draftEditNatively = (
        el: HTMLTextAreaElement,
        next: ComposerDraft,
        command: "insertText" | "delete",
        range: { readonly start: number; readonly end: number },
        insert = "",
    ) => {
        historyEdit("single", historyStateOf(el));
        el.focus();
        el.setSelectionRange(range.start, range.end);
        pendingDraft.current = next;
        historyHeld.current = true;
        const applied =
            command === "insertText"
                ? el.ownerDocument.execCommand("insertText", false, insert)
                : el.ownerDocument.execCommand("delete");
        historyHeld.current = false;
        pendingDraft.current = null;
        if (applied && el.value === next.text) return;
        draftCommit(next);
        historySettle(next, range.start + insert.length);
        focusAt(range.start + insert.length);
    };
    /*
     * Backspace and Delete take a mention whole. A caret at its edge, or a
     * selection cutting into it, deletes all of it, which undo puts back as
     * the mention it was. A selection that cuts into no mention is left to the
     * textarea.
     */
    const tagDelete = (el: HTMLTextAreaElement, backward: boolean): boolean => {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const range =
            start === end
                ? backward
                    ? composerTagBefore(draft, start)
                    : composerTagAfter(draft, start)
                : composerTagsCovered(draft, start, end);
        if (range === undefined || (range.start === start && range.end === end)) return false;
        for (const tag of draft.tags)
            if (tag.start >= range.start && tag.end <= range.end)
                tagRemember(draft.text.slice(tag.start, tag.end), tag.source);
        draftEditNatively(
            el,
            composerDraftReplace(draft, range.start, range.end, ""),
            "delete",
            range,
        );
        return true;
    };
    const detectMention = (el: HTMLTextAreaElement, current: ComposerDraft) => {
        // Tracked whenever this composer mentions at all, not only while it has
        // candidates in hand: the first `@` of a searched list is typed before
        // any result exists, and the token it opened is what the picker needs
        // once the results arrive.
        if (!mentionsSupported()) return;
        const caret = el.selectionStart ?? el.value.length;
        const before = el.value.slice(0, caret);
        // Everything up to the next space belongs to the token, so a path
        // typed into a file mention keeps it open past its first slash.
        const match = /(^|[\s([{])([@#])(\S*)$/.exec(before);
        if (!match) {
            closeMention();
            return;
        }
        const trigger = match[2] === "#" ? "#" : "@";
        const query = match[3] ?? "";
        const start = caret - query.length - 1;
        // A mention already made is not a token to complete.
        if (current.tags.some((tag) => tag.start === start)) {
            closeMention();
            return;
        }
        if (mentionStart !== start || typedMentionQuery !== query) setActiveIndex(0);
        setMentionStart(start);
        setMentionTrigger(trigger);
        setTypedMentionQuery(query);
    };
    const historyStep = (direction: "undo" | "redo") => {
        const el = textareaEl.current;
        if (!el || el.disabled || el.readOnly) return;
        const current = historyStateOf(el);
        const target = direction === "undo" ? historyOf().undo(current) : historyOf().redo(current);
        if (!target) return;
        // Written before the draft is committed, so the controlled value
        // already matches and the selection set here is the one that stays.
        el.value = target.draft.text;
        el.setSelectionRange(target.start, target.end);
        draftCommit(target.draft);
        rememberSelection();
        detectMention(el, target.draft);
    };
    /*
     * Every edit the browser makes is recorded before it happens, from
     * `beforeinput`; one it makes without announcing it is recorded as a step
     * of its own once it has happened. Its own Undo — the Edit menu's — is
     * turned into this history's, and so is its Redo, although the browser
     * offers that only while it has a step of its own to redo, which it never
     * does once its Undo is this history's. One aimed at a draft not being
     * edited, hidden in another conversation, does nothing at all. An IME
     * composition is recorded once, as it starts.
     */
    const historyBeforeInput = useEffectEvent((event: InputEvent) => {
        const el = textareaEl.current;
        if (!el || event.target !== el) return;
        if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
            event.preventDefault();
            if (el.ownerDocument.activeElement === el)
                historyStep(event.inputType === "historyUndo" ? "undo" : "redo");
            return;
        }
        if (historyHeld.current || event.isComposing) return;
        const kind = composerEditKindOf(event.inputType);
        if (!kind) return;
        historyEdit(kind, historyStateOf(el));
        historyRecorded.current = true;
    });
    const historyCompositionStart = useEffectEvent((event: CompositionEvent) => {
        const el = textareaEl.current;
        if (el && event.target === el) historyEdit("compose", historyStateOf(el));
    });
    // eslint-disable-next-line happy-react/no-layout-effect -- the browser announces its edits, its own Undo and Redo included, only through native `beforeinput`, which React does not expose; the listeners live exactly as long as the composer and are removed with it
    useLayoutEffect(() => {
        const root = composerEl.current;
        if (!root) return;
        const beforeInput = (event: InputEvent) => historyBeforeInput(event);
        const compositionStart = (event: CompositionEvent) => historyCompositionStart(event);
        root.addEventListener("beforeinput", beforeInput);
        root.addEventListener("compositionstart", compositionStart);
        return () => {
            root.removeEventListener("beforeinput", beforeInput);
            root.removeEventListener("compositionstart", compositionStart);
        };
    }, []);
    const selectMention = (mention: Mentionable) => {
        const el = textareaEl.current;
        const start = mentionStart;
        if (!el || start === null) return;
        const caret = el.selectionStart ?? el.value.length;
        // A link reads as its `@label`, a channel's as its `#label`; anything
        // else, a file's `@path`, is already the words it shows.
        const source = mention.insertion ?? `@${mention.name}`;
        const linked = composerDraftParse(source, linksHome);
        const shown =
            linked.tags.length === 1 && linked.tags[0]!.end === linked.text.length
                ? linked.text
                : source;
        const insertion = `${shown} `;
        closeMention();
        tagRemember(shown, source);
        draftEditNatively(
            el,
            composerDraftReplace(draft, start, caret, insertion, { length: shown.length, source }),
            "insertText",
            { start, end: caret },
            insertion,
        );
        props.onMentionSelect?.(mention);
    };
    const triggerMention = () => {
        const el = textareaEl.current;
        if (!el || busy || !mentionsSupported()) return;
        closeEmoji();
        el.focus();
        const caret = el.selectionStart ?? draft.text.length;
        const before = draft.text.slice(0, caret);
        const needsSpace = before.length > 0 && !/[\s([{]$/.test(before);
        const insertion = `${needsSpace ? " " : ""}@`;
        const next = composerDraftReplace(draft, caret, el.selectionEnd ?? caret, insertion);
        historyEdit("single", historyStateOf(el));
        draftCommit(next);
        setMentionStart(caret + insertion.length - 1);
        setMentionTrigger("@");
        setTypedMentionQuery("");
        setActiveIndex(0);
        const nextCaret = caret + insertion.length;
        historySettle(next, nextCaret);
        focusAt(nextCaret);
    };
    const triggerEmoji = () => {
        if (busy || !emojiOffered()) return;
        closeMention();
        rememberSelection();
        const open = !emojiOpen;
        setEmojiOpen(open);
        setEmojiQuery("");
        if (!open) {
            textareaEl.current?.focus();
            return;
        }
        queueMicrotask(() => {
            composerEl.current
                ?.querySelector<HTMLInputElement>('[data-happy-desktop-ui="emoji-picker"] input')
                ?.focus();
        });
    };
    const selectEmoji = (id: string) => {
        const item = emoji().find((candidate) => candidate.id === id);
        if (!item) return;
        closeEmoji();
        if (item.char) replaceSelection(item.char);
        else textareaEl.current?.focus();
        props.onEmojiSelect?.(item);
    };
    const triggerAttachment = () => {
        if (busy) return;
        closePopovers();
        if (props.onAttachFile) props.onAttachFile();
        else fileInputEl.current?.click();
    };
    const selectAttachments = (event: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.currentTarget.files ?? []);
        if (files.length > 0) props.onAttachmentsSelect?.(files, "picked");
        event.currentTarget.value = "";
        textareaEl.current?.focus();
    };
    const send = () => {
        if (!canSend()) return;
        closePopovers();
        restoreFocusAfterSend.current = true;
        // What was sent is not the draft's to take back.
        historyOf().reset();
        void props.onSend();
        attachment?.onSent?.();
        queueMicrotask(() => {
            const textarea = textareaEl.current;
            if (!textarea || textarea.disabled || textarea.readOnly) return;
            textarea.focus();
            restoreFocusAfterSend.current = false;
        });
    };
    const laneFooter = attached && !compact && (audienceEnabled() || Boolean(props.footerControl));
    /* Its room is there whether or not it is: stickers come and go while the
     * composer is up, and no other control moves when they do. */
    const emojiSlot = compact ? null : (
        <span className="happy-composer__emoji-slot" data-happy-desktop-ui="composer-emoji-slot">
            {emojiAvailable ? (
                <Button
                    aria-expanded={emojiOpen ? "true" : "false"}
                    aria-haspopup="dialog"
                    aria-label={t().conversation.composer.addEmoji}
                    disabled={busy}
                    icon="smile"
                    iconOnly
                    data-emoji-trigger=""
                    onClick={triggerEmoji}
                    size="small"
                    variant="ghost"
                />
            ) : null}
        </span>
    );
    /* The stickers that stand for the one emoji the draft is, offered over it. */
    const suggestion = (() => {
        const stickers = props.stickers;
        if (!stickers?.onSend || busy || compact) return undefined;
        if (emojiOpen || commandOpen() || mentionOpen()) return undefined;
        const only = stickerEmojiOf(draft.text);
        if (only === undefined || only === suggestionDismissed) return undefined;
        const found = stickersFind(stickers.packs, only);
        return found.length === 0 ? undefined : { emoji: only, found, send: stickers.onSend };
    })();
    if (suggestionDismissed !== undefined && stickerEmojiOf(draft.text) !== suggestionDismissed)
        setSuggestionDismissed(undefined);
    const onKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
        // Every key of an IME composition is the IME's: Enter picks a candidate
        // rather than sending or running a command. 229 is the legacy "processing"
        // keyCode WebKit reports for the Enter that ends a composition, after
        // `isComposing` has already gone false.
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        const historyDirection = composerHistoryChordOf(event.nativeEvent);
        if (historyDirection) {
            // Prevented here, the browser runs neither its own Undo nor the
            // Edit menu's.
            event.preventDefault();
            historyStep(historyDirection);
            return;
        }
        if (event.key === "Tab" && event.shiftKey && audienceEnabled() && !busy) {
            event.preventDefault();
            audienceToggle();
            return;
        }
        if (
            (event.key === "Backspace" || event.key === "Delete") &&
            // Cmd+Backspace takes the whole line, mentions and all.
            !event.metaKey &&
            draft.tags.length > 0 &&
            tagDelete(event.currentTarget, event.key === "Backspace")
        ) {
            event.preventDefault();
            return;
        }
        // The caret steps over a mention whole, as delete takes it whole.
        if (
            (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
            !event.shiftKey &&
            !event.altKey &&
            !event.metaKey &&
            !event.ctrlKey &&
            draft.tags.length > 0
        ) {
            const el = event.currentTarget;
            const caret = el.selectionStart;
            const tag =
                caret !== el.selectionEnd
                    ? undefined
                    : event.key === "ArrowLeft"
                      ? composerTagBefore(draft, caret)
                      : composerTagAfter(draft, caret);
            if (tag !== undefined) {
                event.preventDefault();
                const position = event.key === "ArrowLeft" ? tag.start : tag.end;
                el.setSelectionRange(position, position);
                rememberSelection();
                detectMention(el, draft);
                return;
            }
        }
        if (commandOpen()) {
            const list = commands();
            if (event.key === "ArrowDown") {
                event.preventDefault();
                setCommandIndex((index) => (Math.min(index, list.length - 1) + 1) % list.length);
                return;
            }
            if (event.key === "ArrowUp") {
                event.preventDefault();
                setCommandIndex(
                    (index) => (Math.min(index, list.length - 1) - 1 + list.length) % list.length,
                );
                return;
            }
            if (event.key === "Enter" || (event.key === "Tab" && !event.shiftKey)) {
                event.preventDefault();
                const command = activeCommand();
                if (command) selectCommand(command.id);
                return;
            }
            if (event.key === "Escape") {
                // The whole draft is the command being typed, so dismissing the
                // popover and clearing what opened it are the same act.
                event.preventDefault();
                setCommandIndex(0);
                props.onValueChange("");
                return;
            }
        }
        if (mentionOpen()) {
            const list = filtered();
            if (event.key === "ArrowDown" && list.length > 0) {
                event.preventDefault();
                setActiveIndex((index) => (index + 1) % list.length);
                return;
            }
            if (event.key === "ArrowUp" && list.length > 0) {
                event.preventDefault();
                setActiveIndex((index) => (index - 1 + list.length) % list.length);
                return;
            }
            if (
                (event.key === "Enter" || (event.key === "Tab" && !event.shiftKey)) &&
                list.length > 0
            ) {
                event.preventDefault();
                const mention = activeMention();
                if (mention) selectMention(mention);
                return;
            }
            if (event.key === "Escape") {
                event.preventDefault();
                closeMention();
                return;
            }
        }
        if (suggestion && event.key === "Escape") {
            event.preventDefault();
            setSuggestionDismissed(suggestion.emoji);
            return;
        }
        if (emojiOpen && event.key === "Escape") {
            event.preventDefault();
            closeEmoji();
            textareaEl.current?.focus();
            return;
        }
        /*
         * Escape stops the run, the way it does in the Happy Agent TUI, and it is the
         * last thing Escape can mean here: every popover above has already had
         * its turn and returned. What is half-written stays written — the draft
         * was aimed at the run being called off, not at the next one — and a
         * draft with something in it stops the run just the same, even though
         * the send control has taken the circle back from stop.
         */
        if (event.key === "Escape" && props.running && props.onStop) {
            event.preventDefault();
            props.onStop();
            return;
        }
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            send();
        }
    };
    const onInput = (event: FormEvent<HTMLTextAreaElement>) => {
        // A new query is a new list; start its highlight at the top.
        setCommandIndex(0);
        const el = event.currentTarget;
        const pending = pendingDraft.current;
        let next = pending;
        if (next === null || next.text !== el.value) {
            const native = event.nativeEvent;
            const recalling =
                native instanceof InputEvent && COMPOSER_RECALLING_INPUT.has(native.inputType);
            const edit = composerDraftEdit(draft, el.value, {
                caret: el.selectionEnd,
                ...(recalling && tagged() ? { recall: tagRecall() } : {}),
            });
            for (const tag of edit.dropped)
                tagRemember(draft.text.slice(tag.start, tag.end), tag.source);
            next = edit.draft;
            // A link pasted or typed out is the thing it names from then on.
            if (tagged() && !(native instanceof InputEvent && native.isComposing)) {
                const linked = composerDraftLinked(
                    next,
                    edit.inserted,
                    el.selectionEnd,
                    linksHome ?? {},
                );
                if (linked.draft !== next) {
                    next = linked.draft;
                    // Written before the draft is committed, so the controlled
                    // value already matches and this selection is the one that stays.
                    el.value = next.text;
                    el.setSelectionRange(linked.caret, linked.caret);
                }
            }
        }
        const native = event.nativeEvent;
        const kind = native instanceof InputEvent ? composerEditKindOf(native.inputType) : "single";
        if (!historyRecorded.current && !historyHeld.current && kind && pending === null)
            historyEdit("single", { draft, start: selection.start, end: selection.end });
        historyRecorded.current = false;
        draftCommit(next);
        historySettle(next, el.selectionStart, el.selectionEnd);
        rememberSelection();
        detectMention(el, next);
    };
    const onPaste = (event: ReactClipboardEvent<HTMLTextAreaElement>) => {
        if (event.currentTarget.closest("[inert]")) {
            event.preventDefault();
            return;
        }
        // Anything on the clipboard that arrived as a file is an attachment: a
        // screenshot, a PDF copied in Finder, a log someone dragged in. Text
        // pastes carry no files and fall through to the textarea untouched.
        const files = Array.from(event.clipboardData.files);
        if (files.length === 0 || !props.onAttachmentsSelect) return;
        // Text copied together with the files — a caption under a photo —
        // still lands in the draft through the textarea's own paste. Files
        // copied in Finder carry their names as text too, but Chromium hides
        // that text from the paste, so it reads empty and the names stay out.
        if (event.clipboardData.getData("text/plain") === "") event.preventDefault();
        props.onAttachmentsSelect(files, "pasted");
    };
    /*
     * Dropping files is attaching them, exactly as pasting them is: the same
     * screenshot, the same PDF, arriving by the other gesture. A composer that
     * cannot take attachments at all — or one that is switched off — leaves the
     * drag alone rather than accepting it into nothing.
     */
    const dropAccepted = () => Boolean(props.onAttachmentsSelect) && !props.disabled;
    const dropAvailable = () => dropAccepted() && !composerEl.current?.closest("[inert]");
    const attachDropped = (transfer: DataTransfer | null) => {
        const files = Array.from(transfer?.files ?? []);
        if (files.length > 0) props.onAttachmentsSelect?.(files, "dropped");
    };
    /*
     * Answering `dragover` is what makes the drop possible at all: an
     * unprevented one leaves the browser's own default in charge, which opens
     * the dropped file over the page. It repeats for as long as the pointer is
     * over the card, so it is also what raises the card's drop state.
     */
    const dragOverSurface = (event: ReactDragEvent<HTMLDivElement>) => {
        if (!dropAvailable() || !dragCarriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        if (!dropActive) setDropActive(true);
    };
    const dragLeaveSurface = (event: ReactDragEvent<HTMLDivElement>) => {
        if (!dropActive) return;
        // `dragleave` also fires on every boundary crossed *inside* the card —
        // into the textarea, onto a control — so the pointer's own position is
        // what says whether the drag has really left it. Leaving the window
        // reports a point outside the card too, which is the same answer.
        const bounds = event.currentTarget.getBoundingClientRect();
        const inside =
            event.clientX >= bounds.left &&
            event.clientX <= bounds.right &&
            event.clientY >= bounds.top &&
            event.clientY <= bounds.bottom;
        if (!inside) setDropActive(false);
    };
    const dropOnSurface = (event: ReactDragEvent<HTMLDivElement>) => {
        if (!dropAvailable() || !dragCarriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        setDropActive(false);
        attachDropped(event.dataTransfer);
    };
    /*
     * The same claim the composer makes over unclaimed typing, made over a file
     * nothing else on the surface wants: a screenshot dragged at the transcript,
     * the sidebar, or the gap beside the card is meant for this conversation,
     * and the draft is the only place on the surface that can hold it. Left
     * alone the browser would navigate the whole window onto that file instead.
     *
     * A surface that answers the drag itself has already prevented the event by
     * the time it reaches the window, and so has the card above, which is what
     * keeps one drop from being attached twice.
     */
    // eslint-disable-next-line happy-react/no-layout-effect -- claiming a file drop no surface wants requires window-level drag listeners whose lifetime follows the mounted composer, which no handler on a rendered element can express
    useLayoutEffect(() => {
        if (!props.focusOnType || !dropAccepted()) return;
        // In a split each pane's composer answers for its own pane, and a drop
        // over neither, such as on the sidebar, is the focused pane's.
        const elsewhere = (event: DragEvent): boolean => {
            const pane = textareaEl.current?.closest(".happy-split-panes__pane[data-side]");
            if (!pane) return false;
            const over =
                event.target instanceof Element
                    ? event.target.closest(".happy-split-panes__pane[data-side]")
                    : null;
            return over ? over !== pane : !pane.hasAttribute("data-focused");
        };
        const onDragOver = (event: DragEvent) => {
            if (elsewhere(event)) {
                setDropActive(false);
                return;
            }
            if (!dropAvailable() || event.defaultPrevented || !dragCarriesFiles(event.dataTransfer))
                return;
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
            // Whatever the pointer is over, this composer is where the file will
            // land, so the card says so for the whole flight of the drag.
            setDropActive(true);
        };
        const onDragLeave = (event: DragEvent) => {
            // Only a pointer that has left the window has taken the drag away;
            // every boundary inside the page bubbles the same event here.
            if (
                event.clientX > 0 &&
                event.clientY > 0 &&
                event.clientX < window.innerWidth &&
                event.clientY < window.innerHeight
            )
                return;
            setDropActive(false);
        };
        const onDrop = (event: DragEvent) => {
            setDropActive(false);
            if (elsewhere(event)) return;
            if (!dropAvailable() || event.defaultPrevented || !dragCarriesFiles(event.dataTransfer))
                return;
            event.preventDefault();
            attachDropped(event.dataTransfer);
        };
        window.addEventListener("dragover", onDragOver);
        window.addEventListener("dragleave", onDragLeave);
        window.addEventListener("drop", onDrop);
        return () => {
            window.removeEventListener("dragover", onDragOver);
            window.removeEventListener("dragleave", onDragLeave);
            window.removeEventListener("drop", onDrop);
        };
    });
    /*
     * The composer is one input surface, not a small textarea surrounded by
     * dead padding. Keep native and semantic controls in charge of their own
     * pointer interactions, but direct every other point in the card to the
     * editable control. Popovers are visually adjacent to the card but own
     * their separate keyboard interactions, and the footer row below the card
     * is not part of the input surface at all.
     *
     * It runs on mousedown and suppresses that event's default, which is the
     * whole point: pressing a plain <div> otherwise hands focus to the nearest
     * focusable ancestor — the document body — right after this handler asked
     * for the textarea, so the card looked inert everywhere but the text itself.
     * Only dead space is defaulted away; claimed targets return first and keep
     * their own press behavior, including the text selection that starts inside
     * the textarea and the footer.
     */
    const focusTextareaFromSurface = (event: ReactMouseEvent<HTMLDivElement>) => {
        // Composing is the primary button's job. A secondary or middle press is
        // the platform's — a context menu, a paste — and taking its default
        // away would answer a question that was not asked here.
        if (event.button !== 0) return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        const claimed = target.closest(`${SURFACE_CLAIMED_TARGETS}, ${FOOTER_TARGETS}`);
        if (claimed && event.currentTarget.contains(claimed)) return;
        const textarea = textareaEl.current;
        if (!textarea || textarea.disabled) return;
        event.preventDefault();
        textarea.focus();
    };
    const mentionLayerText = composerMentionLayerText(draft);
    const draftTextarea = (
        <textarea
            className="happy-composer__textarea"
            data-claims-typing={props.focusOnType === true && !busy ? "" : undefined}
            data-happy-desktop-ui="composer-textarea"
            disabled={props.disabled}
            readOnly={props.pending}
            onBlur={() => {
                rememberSelection();
                props.onFocusChange?.(false);
            }}
            onClick={rememberSelection}
            onFocus={() => props.onFocusChange?.(true)}
            onInput={onInput}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onScroll={(event) => draftFadeSync(event.currentTarget)}
            onSelect={rememberSelection}
            placeholder={props.placeholder}
            ref={textareaAttach}
            rows={MIN_LINES}
            value={draft.text}
        />
    );
    return (
        <div
            className={["happy-composer", props.className].filter(Boolean).join(" ")}
            aria-busy={props.pending || props.sending ? "true" : undefined}
            data-audience={audienceEnabled() ? "" : undefined}
            data-agents={audienceEnabled() && props.audience === "agents" ? "" : undefined}
            data-disabled={props.disabled ? "" : undefined}
            data-dropping={dropActive && dropAccepted() ? "" : undefined}
            data-attached={attached ? "" : undefined}
            data-compact={compact ? "" : undefined}
            data-pending={props.pending ? "" : undefined}
            data-sending={props.sending ? "" : undefined}
            data-submit-disabled={props.submitDisabled ? "" : undefined}
            // While one of its own popovers is up, Escape is the composer's to
            // put it away, ahead of anything open around it.
            data-escape-own={
                commandOpen() || mentionOpen() || (emojiOpen && !busy) || suggestion
                    ? ""
                    : undefined
            }
            data-happy-desktop-ui="composer"
            data-testid={props["data-testid"]}
            onDragEnter={dragOverSurface}
            onDragLeave={dragLeaveSurface}
            onDragOver={dragOverSurface}
            onDrop={dropOnSurface}
            onMouseDown={focusTextareaFromSurface}
            onBlur={(event) => {
                const next = event.relatedTarget;
                if (next && !event.currentTarget.contains(next as Node)) closePopovers();
            }}
            style={props.style}
            ref={composerEl}
        >
            <div className="happy-composer__surface" data-happy-desktop-ui="composer-surface">
                {(props.quotes?.length ?? 0) > 0 ? (
                    <div
                        className="happy-composer__attachments"
                        data-happy-desktop-ui="composer-quote-strip"
                    >
                        <ComposerQuoteRows
                            linksHome={linksHome}
                            onEdit={props.onQuoteEdit}
                            onRemove={props.onQuoteRemove}
                            quotes={props.quotes ?? []}
                            readOnly={busy || props.sending === true}
                        />
                    </div>
                ) : null}
                {(props.attachmentPreviews?.length ?? 0) > 0 ? (
                    <div
                        className="happy-composer__attachments"
                        data-happy-desktop-ui="composer-attachment-previews"
                    >
                        <ComposerAttachmentPreviews
                            items={props.attachmentPreviews ?? []}
                            onOpen={props.onAttachmentPreviewOpen}
                            onRemove={props.onContextRemove}
                            onRetry={props.onAttachmentRetry}
                            readOnly={busy || props.sending === true || !props.onContextRemove}
                        />
                    </div>
                ) : null}
                {(props.contextItems?.length ?? 0) > 0 ? (
                    <div
                        className="happy-composer__context"
                        data-happy-desktop-ui="composer-context"
                    >
                        <ContextChips
                            items={props.contextItems ?? []}
                            onRemove={props.onContextRemove}
                            readOnly={!props.onContextRemove}
                        />
                    </div>
                ) : null}
                <div
                    className="happy-composer__input"
                    data-happy-desktop-ui="composer-input"
                    ref={inputEl}
                >
                    <div className="happy-composer__textarea-scroll" data-scrollbar-always="">
                        {!tagged() ? (
                            draftTextarea
                        ) : (
                            <div
                                className="happy-composer__mention-scroller"
                                onScroll={(event) => draftFadeSync(event.currentTarget)}
                            >
                                <ComposerMentionLayer tags={draft.tags} text={mentionLayerText} />
                                {draftTextarea}
                            </div>
                        )}
                    </div>
                    {/* Decorative edge fades: the draft dissolves into the card
                        where it runs past the visible lines, so a clipped line
                        is never cut on a hard edge. */}
                    <div
                        aria-hidden="true"
                        className="happy-composer__fade happy-composer__fade--top"
                        data-happy-desktop-ui="composer-fade-top"
                    />
                    <div
                        aria-hidden="true"
                        className="happy-composer__fade happy-composer__fade--bottom"
                        data-happy-desktop-ui="composer-fade-bottom"
                    />
                </div>
                <div className="happy-composer__toolbar" data-happy-desktop-ui="composer-toolbar">
                    <div
                        className="happy-composer__leading"
                        data-happy-desktop-ui="composer-leading"
                    >
                        {hasAttachmentAction() ? (
                            <Button
                                aria-label={t().conversation.composer.attachFile}
                                disabled={busy}
                                icon="plus"
                                iconOnly
                                onClick={triggerAttachment}
                                size="small"
                                variant="ghost"
                            />
                        ) : null}
                        {mentionsSupported() && !compact ? (
                            <Button
                                aria-label={t().conversation.composer.mention}
                                disabled={busy}
                                icon="at"
                                iconOnly
                                onClick={triggerMention}
                                size="small"
                                variant="ghost"
                            />
                        ) : null}
                        {laneFooter ? null : emojiSlot}
                    </div>
                    {/* Attached, there is no row under the card: what the
                        footer holds sits in the action lane. */}
                    {laneFooter ? (
                        <div
                            className="happy-composer__lane-footer"
                            data-happy-desktop-ui={
                                audienceEnabled() ? "composer-audience" : "composer-footer"
                            }
                        >
                            {audienceEnabled() ? (
                                <AudienceToggle
                                    disabled={busy}
                                    onChange={(value) => props.onAudienceChange?.(value)}
                                    value={props.audience!}
                                />
                            ) : null}
                            {props.footerControl}
                            {emojiSlot}
                        </div>
                    ) : null}
                    <div
                        className="happy-composer__trailing"
                        data-happy-desktop-ui="composer-trailing"
                    >
                        {props.modelControl && !compact ? (
                            <div
                                className="happy-composer__model"
                                data-happy-desktop-ui="composer-model"
                            >
                                {props.modelControl}
                            </div>
                        ) : null}
                        {stopShown() ? (
                            <div
                                className="happy-composer__stop-anchor"
                                data-happy-desktop-ui="composer-stop-anchor"
                                ref={stopAnchorEl}
                            >
                                {props.running ? (
                                    <Button
                                        aria-label={t().conversation.composer.stopAgent}
                                        className="happy-composer__send happy-composer__stop"
                                        data-action="stop"
                                        icon="stop"
                                        iconOnly
                                        onClick={() => props.onStop?.()}
                                        size="small"
                                        variant="primary"
                                    />
                                ) : (
                                    <Button
                                        aria-expanded={stopConfirmOpen}
                                        aria-haspopup="dialog"
                                        aria-label={t().conversation.composer.stopSubagents}
                                        className="happy-composer__send happy-composer__stop"
                                        data-action="stop"
                                        icon="stop"
                                        iconOnly
                                        onClick={() =>
                                            stopConfirmOpen
                                                ? stopConfirmClose("stop")
                                                : setStopConfirmOpen(true)
                                        }
                                        size="small"
                                        variant="primary"
                                    />
                                )}
                                {stopConfirmOpen && stopConfirmAvailable ? (
                                    <div
                                        className="happy-composer__stop-popover"
                                        data-happy-desktop-ui="composer-stop-popover"
                                    >
                                        <ConfirmPopover
                                            confirmLabel={t().conversation.composer.stopSubagents}
                                            message={t().conversation.composer.stopSubagentsMessage}
                                            onCancel={() => stopConfirmClose("stop")}
                                            onConfirm={() => {
                                                stopConfirmClose("draft");
                                                props.onSubagentsStop?.();
                                            }}
                                            title={t().conversation.composer.stopSubagentsTitle}
                                            tone="danger"
                                        />
                                    </div>
                                ) : null}
                            </div>
                        ) : (
                            <span
                                className="happy-composer__send-slot"
                                data-happy-desktop-ui="composer-send-slot"
                            >
                                <Button
                                    aria-label={
                                        props.sending
                                            ? t().conversation.message.receipt.sending
                                            : t().conversation.composer.send
                                    }
                                    className="happy-composer__send"
                                    // On its way it stands as it was: a press does nothing.
                                    disabled={!props.sending && !canSend()}
                                    icon="arrow-up"
                                    iconOnly
                                    onClick={send}
                                    size="small"
                                    variant="primary"
                                />
                                {props.sending ? (
                                    <span
                                        aria-hidden="true"
                                        className="happy-composer__send-spinner"
                                        data-happy-desktop-ui="composer-send-spinner"
                                    >
                                        <Spinner size={16} tone="inverse" variant="circle" />
                                    </span>
                                ) : null}
                            </span>
                        )}
                    </div>
                </div>
                {commandOpen() ? (
                    <div
                        className="happy-composer__popover"
                        data-happy-desktop-ui="composer-popover"
                        onMouseDown={(event) => event.preventDefault()}
                    >
                        <CommandPicker
                            activeId={activeCommand()?.id}
                            items={commands()}
                            onSelect={selectCommand}
                        />
                    </div>
                ) : null}
                {mentionOpen() ? (
                    <div
                        className="happy-composer__popover"
                        data-happy-desktop-ui="composer-popover"
                        onMouseDown={(event) => event.preventDefault()}
                    >
                        <MentionPicker
                            activeId={activeMention()?.id}
                            label={
                                mentionTrigger === "#"
                                    ? t().conversation.composer.channelMentions
                                    : props.mentionPickerLabel
                            }
                            mentions={filtered()}
                            onSelect={selectMention}
                            query={mentionQuery()}
                        />
                    </div>
                ) : null}
                {emojiOpen && !busy ? (
                    <div
                        aria-label={
                            props.stickers
                                ? t().conversation.stickers.choose
                                : t().conversation.composer.chooseEmoji
                        }
                        className="happy-composer__popover happy-composer__popover--emoji"
                        data-happy-desktop-ui="composer-emoji-popover"
                        onKeyDown={(event) => {
                            if (event.key !== "Escape") return;
                            event.preventDefault();
                            closeEmoji();
                            textareaEl.current?.focus();
                        }}
                        // A press anywhere else puts it away, one that takes no
                        // focus included; its own button toggles it.
                        ref={(node) => {
                            if (!node) return;
                            popoverKeepInWindow(node);
                            const pressed = (event: PointerEvent) => {
                                const target = event.target;
                                if (!(target instanceof Element) || node.contains(target)) return;
                                if (target.closest("[data-emoji-trigger]")) return;
                                closeEmoji();
                                // Once the press is over: a control it focused or text
                                // it selected keeps that, and otherwise, a plain region
                                // of the page included, the draft is typed into.
                                document.addEventListener(
                                    "pointerup",
                                    () => {
                                        const focused = document.activeElement;
                                        if (focused instanceof HTMLElement && focused.tabIndex >= 0)
                                            return;
                                        if (document.getSelection()?.isCollapsed === false) return;
                                        textareaEl.current?.focus();
                                    },
                                    { capture: true, once: true },
                                );
                            };
                            document.addEventListener("pointerdown", pressed, true);
                            return () => document.removeEventListener("pointerdown", pressed, true);
                        }}
                        role="dialog"
                    >
                        {props.stickers ? (
                            <EmojiStickerPicker
                                onEmojiSelect={(char) => {
                                    closeEmoji();
                                    replaceSelection(char);
                                }}
                                onSent={() => {
                                    closeEmoji();
                                    textareaEl.current?.focus();
                                }}
                                stickers={props.stickers}
                            />
                        ) : (
                            <EmojiPicker
                                emoji={filteredEmoji()}
                                onQueryChange={setEmojiQuery}
                                onSelect={selectEmoji}
                                query={emojiQuery}
                                recent={props.recentEmoji}
                            />
                        )}
                    </div>
                ) : null}
                {suggestion ? (
                    <div
                        className="happy-composer__popover happy-composer__popover--stickers"
                        data-happy-desktop-ui="composer-popover"
                        onMouseDown={(event) => event.preventDefault()}
                    >
                        <StickerSuggestions
                            emoji={suggestion.emoji}
                            found={suggestion.found}
                            onSelect={(sticker) => {
                                // The sticker says what the emoji was typed to say.
                                props.onValueChange("");
                                suggestion.send(sticker);
                                textareaEl.current?.focus();
                            }}
                        />
                    </div>
                ) : null}
                {props.onAttachmentsSelect && !props.onAttachFile ? (
                    <input
                        accept={props.attachmentAccept}
                        aria-hidden="true"
                        className="happy-composer__file-input"
                        multiple={props.attachmentMultiple}
                        onChange={selectAttachments}
                        ref={fileInputEl}
                        tabIndex={-1}
                        type="file"
                    />
                ) : null}
            </div>
            {(audienceEnabled() || props.footerControl) && !attached && !compact ? (
                <div
                    className="happy-composer__footer"
                    data-happy-desktop-ui={
                        audienceEnabled() ? "composer-audience" : "composer-footer"
                    }
                >
                    {audienceEnabled() ? (
                        <AudienceToggle
                            disabled={busy}
                            onChange={(value) => props.onAudienceChange?.(value)}
                            value={props.audience!}
                        />
                    ) : null}
                    {props.footerControl}
                </div>
            ) : null}
        </div>
    );
}
