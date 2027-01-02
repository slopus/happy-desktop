import { useState } from "react";
import { composerQuoteTextClip } from "happy-desktop-state";
import { escapeLayerRegister } from "./escapeLayers";
import { commandModifierHeld, commandShortcut } from "./keyboardShortcut";
import { messageListKeyDirection } from "./Message";
import { quoteOverlayPlace } from "./quoteOverlayPlacement";
import {
    QUOTE_SOURCE_ATTRIBUTE,
    quoteAnchorOf,
    PROJECT_CHIP_SELECTOR,
    quoteRangeAt,
    quoteTextKey,
    quoteTextUnnamed,
    type QuoteCapture,
    type QuoteEditorRequest,
    type QuoteSources,
} from "./quoteSources";
import { Octicon } from "./vectorIcons/VectorIcon";
import { WindowOverlay } from "./WindowOverlay";
import { t } from "happy-desktop-i18n";

/**
 * Quotes the selected passage straight into its reply editor: Command-Shift-.
 * on macOS, Control-Shift-. elsewhere.
 */
export const MESSAGE_QUOTE_SHORTCUT = commandShortcut(".", { shift: true });

/** Shift turns the period into another character on most layouts, so the physical key counts. */
function quoteShortcutMatches(event: KeyboardEvent): boolean {
    if (event.defaultPrevented || event.isComposing || event.repeat) return false;
    if (!commandModifierHeld(event) || !event.shiftKey || event.altKey) return false;
    return event.code === "Period" || event.key === "." || event.key === ">";
}

/**
 * Set on the transcript while the pointer is over a passage waiting in the
 * draft: a highlight cannot say what the pointer looks like, so this does.
 */
const PASSAGE_HOVER_ATTRIBUTE = "data-happy-quote-passage-hover";

/**
 * How long after the reader's wheel, touch or scroll key a scroll is still
 * theirs: a wheel notch or a key animates over several frames.
 */
const READER_SCROLL_MS = 400;

/**
 * How long a selection rests before the Quote control comes up over it, so a
 * double-click on its way to being a triple-click, or one made in passing,
 * does not flash it.
 */
const QUOTE_CONTROL_DELAY_MS = 400;

/** Controls in a message keep their own click, even on a quoted passage. */
const INTERACTIVE =
    "a, button, input, select, textarea, summary, [contenteditable], [role='button']";

type Staged = Extract<QuoteEditorRequest, { kind: "add" }> & {
    /** Why the draft takes no quote, asked when the selection was staged. */
    readonly refusal?: string;
};

function elementOf(node: Node): Element | null {
    return node instanceof Element ? node : node.parentElement;
}

function quoteSourceOf(node: Node): Element | null {
    return elementOf(node)?.closest(`[${QUOTE_SOURCE_ATTRIBUTE}]`) ?? null;
}

/** The last words in a body a reader can select, past the times beside them. */
function selectableTextLast(body: Element): Text | undefined {
    const view = body.ownerDocument.defaultView;
    const walker = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    let last: Text | undefined;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (
            node instanceof Text &&
            quoteTextKey(node.data).length > 0 &&
            parent &&
            view?.getComputedStyle(parent).userSelect !== "none"
        )
            last = node;
    }
    return last;
}

/** Where `count` characters of `text` that are not whitespace or glyphs end. */
function keyedLength(text: string, count: number): number {
    let seen = 0;
    for (let index = 0; index < text.length; index += 1) {
        if (seen === count) return index;
        if (quoteTextKey(text[index]!).length > 0) seen += 1;
    }
    return text.length;
}

/**
 * What the reader has selected, when it can be quoted: a non-empty passage
 * that starts and ends inside one message body. A selection reaching across
 * messages, into a tool call, or outside the transcript is not a quote.
 */
function selectionStage(root: HTMLElement): Staged | undefined {
    const selection = root.ownerDocument.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return undefined;
    const selected = selection.getRangeAt(0).cloneRange();
    const body = quoteSourceOf(selected.startContainer);
    const messageId = body?.getAttribute(QUOTE_SOURCE_ATTRIBUTE);
    if (!body || !messageId) return undefined;
    // A triple-click on a body's last paragraph ends the selection at the
    // start of whatever follows the body. Past its end it takes no words,
    // so it ends with the body's last selectable words; one that takes words
    // there is not a quote.
    if (!body.contains(selected.endContainer)) {
        const past = selected.cloneRange();
        past.setStart(body, body.childNodes.length);
        const last = selectableTextLast(body);
        if (!last || quoteTextKey(past.toString()).length > 0) return undefined;
        selected.setEnd(last, last.data.length);
    }
    if (!root.contains(body)) return undefined;
    // A project's chip is taken whole, and quoted as the one word its link holds.
    const chipAt = (node: Node) => elementOf(node)?.closest(PROJECT_CHIP_SELECTOR);
    const first = chipAt(selected.startContainer);
    const last = chipAt(selected.endContainer);
    if (first) selected.setStartBefore(first);
    if (last) selected.setEndAfter(last);
    if (first || last) {
        selection.removeAllRanges();
        selection.addRange(selected.cloneRange());
    }
    const text = quoteTextUnnamed(selected, selection.toString());
    if (text.trim().length === 0) return undefined;
    const pre = elementOf(selected.startContainer)?.closest("pre");
    const codeBlock = !!pre && body.contains(pre) && pre.contains(selected.endContainer);
    const language = codeBlock ? pre.dataset.language : undefined;
    // Where the passage sits in its body's text, so it is found again once
    // the message is drawn anew. A passage past the longest quote is marked
    // only as far as the quote keeps it.
    const before = root.ownerDocument.createRange();
    before.setStart(body, 0);
    before.setEnd(selected.startContainer, selected.startOffset);
    const start = before.toString().length;
    const words = selected.toString();
    const clip = composerQuoteTextClip(text, codeBlock);
    const clipped = quoteTextKey(clip) !== quoteTextKey(text);
    const end =
        start + (clipped ? keyedLength(words, quoteTextKey(clip).length - 1) : words.length);
    const range = clipped ? quoteRangeAt(body, start, end) : selected.cloneRange();
    if (!range) return undefined;
    const capture: QuoteCapture = {
        text,
        ...(codeBlock ? { codeBlock } : {}),
        ...(language ? { language } : {}),
        source: { messageId, start, end },
        clipped,
    };
    return { kind: "add", anchor: quoteAnchorOf(range), capture, range };
}

/**
 * Lets the reader quote a passage out of a transcript: select words inside a
 * message body, take the floating Quote control over them, and write an
 * optional reply in the editor its dock opens under the passage.
 *
 * It listens to the section it is drawn in and draws only the Quote control;
 * nothing in the transcript's DOM is changed. A passage already waiting in the
 * draft brightens under the pointer, lights its row in the composer, and a
 * click on it, one that selects nothing, opens its quote's editor under it.
 *
 * The Quote control comes up once a selection has rested a moment, and a new
 * press takes it away.
 *
 * Until something is quoted, being quoted, or the Quote control is up, it
 * hears only the press and release of a selection and the shortcut: the
 * transcript's pointer moves, scrolling and clicks are not watched at all.
 */
export function MessageQuoteSelection(props: { readonly sources: QuoteSources }) {
    const [staged, setStaged] = useState<Staged | null>(null);
    const sources = props.sources;
    /** Shows or hides the Quote control; the transcript is watched while it is up. */
    const stagedSet = (next: Staged | null) => {
        setStaged(next);
        sources.controlSet(next !== null);
    };

    const listenRef = (mark: HTMLSpanElement | null) => {
        const root = mark?.parentElement;
        if (!root) return undefined;
        const document = root.ownerDocument;
        const window = document.defaultView;
        const listening = new AbortController();
        const options = { signal: listening.signal };
        const away = (event: Event) =>
            event.target instanceof Element &&
            event.target.closest(
                '[data-happy-quote-overlay], [data-happy-desktop-ui="conversation-dock"]',
            ) !== null;

        // The pointer, scrolling and clicks are watched only while there is
        // something to watch them for, and let go of the moment there is not.
        let watching: AbortController | undefined;
        let pointer: { readonly x: number; readonly y: number } | undefined;
        let frame = 0;
        let carry = 0;
        let readerUntil = 0;
        let pressed = false;
        const unwatch = () => {
            watching?.abort();
            watching = undefined;
            if (frame !== 0) window?.cancelAnimationFrame(frame);
            if (carry !== 0) window?.cancelAnimationFrame(carry);
            frame = carry = readerUntil = 0;
            pointer = undefined;
            pressed = false;
            root.removeAttribute(PASSAGE_HOVER_ATTRIBUTE);
            sources.focus("passage", undefined);
        };
        const watch = () => {
            const wanted = sources.active();
            if (wanted === (watching !== undefined)) return;
            if (!wanted) {
                unwatch();
                return;
            }
            watching = new AbortController();
            watchListen(watching.signal);
        };

        let resting: ReturnType<typeof setTimeout> | undefined;
        const restCancel = () => {
            clearTimeout(resting);
            resting = undefined;
        };
        /** What is selected now, staged under the Quote control. */
        const stage = () => {
            const dock = sources.dock();
            const next = dock?.open ? selectionStage(root) : undefined;
            // Nothing staged and nothing shown: a plain click costs nothing more.
            if (!next && !sources.controlShown()) return;
            stagedSet(
                next ? { ...next, ...(dock?.refusal ? { refusal: dock.refusal } : {}) } : null,
            );
        };
        /** Stages the selection once it has rested; whatever changes it starts the wait again. */
        const stageRested = (event: Event) => {
            if (away(event)) return;
            restCancel();
            if (document.getSelection()?.isCollapsed !== false) {
                if (sources.controlShown()) stagedSet(null);
                return;
            }
            resting = setTimeout(() => {
                resting = undefined;
                stage();
            }, QUOTE_CONTROL_DELAY_MS);
        };
        // A press may be starting another selection, or growing this one.
        root.addEventListener(
            "pointerdown",
            (event) => {
                if (away(event)) return;
                restCancel();
                if (sources.controlShown()) stagedSet(null);
            },
            options,
        );
        root.addEventListener("pointerup", stageRested, options);
        root.addEventListener(
            "keyup",
            (event) => {
                if (event.shiftKey || event.key === "Shift" || event.key.startsWith("Arrow"))
                    stageRested(event);
            },
            options,
        );
        // The chord skips the Quote control. It answers only a selection inside
        // one of this transcript's message bodies; anywhere else the keys are
        // left alone.
        document.addEventListener(
            "keydown",
            (event) => {
                if (!quoteShortcutMatches(event) || away(event)) return;
                const dock = sources.dock();
                const next = dock?.open ? selectionStage(root) : undefined;
                if (!next) return;
                event.preventDefault();
                restCancel();
                // A draft that takes no quote now says why, on the control.
                if (dock?.refusal !== undefined) {
                    stage();
                    return;
                }
                stagedSet(null);
                dock?.open?.(next);
            },
            options,
        );

        const watchListen = (signal: AbortSignal) => {
            const on = { signal };
            document.addEventListener(
                "selectionchange",
                () => {
                    if (sources.controlShown() && document.getSelection()?.isCollapsed !== false)
                        stagedSet(null);
                },
                on,
            );
            // The passage under the pointer is found once a frame at most, from
            // the last place the pointer was; a press, which may be starting a
            // new selection, points at none.
            const hoverLater = () => {
                if (frame !== 0 || !window) return;
                frame = window.requestAnimationFrame(() => {
                    frame = 0;
                    const quoteId = pointer ? sources.at(pointer.x, pointer.y) : undefined;
                    root.toggleAttribute(PASSAGE_HOVER_ATTRIBUTE, quoteId !== undefined);
                    sources.focus("passage", quoteId);
                });
            };
            root.addEventListener(
                "pointermove",
                (event) => {
                    pointer =
                        event.buttons === 0 && !away(event)
                            ? { x: event.clientX, y: event.clientY }
                            : undefined;
                    hoverLater();
                },
                on,
            );
            root.addEventListener(
                "pointerleave",
                () => {
                    pointer = undefined;
                    hoverLater();
                },
                on,
            );
            // The reader scrolling takes the Quote control away at once, and an
            // editor anchored to the transcript while nothing is typed into it. A
            // scroll the reader did not ask for, as a streaming reply following
            // its newest words makes, carries them along with their passage.
            const reader = () => {
                readerUntil = performance.now() + READER_SCROLL_MS;
            };
            const readerOptions = { passive: true, signal };
            root.addEventListener("wheel", (event) => away(event) || reader(), readerOptions);
            root.addEventListener("touchmove", (event) => away(event) || reader(), readerOptions);
            // A press held on the transcript, its scrollbar included, drags it.
            root.addEventListener("pointerdown", (event) => (pressed = !away(event)), on);
            for (const type of ["pointerup", "pointercancel"])
                window?.addEventListener(type, () => (pressed = false), {
                    capture: true,
                    signal,
                });
            document.addEventListener(
                "keydown",
                (event) => {
                    const editing =
                        event.target instanceof Element &&
                        event.target.closest("input, textarea, select, [contenteditable]") !== null;
                    // Shift and an arrow grow the selection rather than scroll.
                    const selecting = event.shiftKey && event.key.startsWith("Arrow");
                    if (!editing && !selecting && messageListKeyDirection(event) !== 0) reader();
                },
                on,
            );
            const carryLater = () => {
                if (carry !== 0 || !window) return;
                carry = window.requestAnimationFrame(() => {
                    carry = 0;
                    if (sources.controlShown())
                        setStaged((current) => {
                            if (!current) return current;
                            const anchor = quoteAnchorOf(current.range);
                            return anchor.top === current.anchor.top &&
                                anchor.left === current.anchor.left
                                ? current
                                : { ...current, anchor };
                        });
                    sources.dock()?.scrolled(false);
                });
            };
            root.addEventListener(
                "scroll",
                (event) => {
                    if (away(event)) return;
                    if (pressed || performance.now() < readerUntil) {
                        if (sources.controlShown()) stagedSet(null);
                        sources.dock()?.scrolled(true);
                    } else carryLater();
                    hoverLater();
                },
                { capture: true, signal },
            );
            // Only a click that leaves nothing selected opens the editor: a drag
            // across the passage is a new selection, and takes the Quote control.
            root.addEventListener(
                "click",
                (event) => {
                    if (event.button !== 0 || event.defaultPrevented || away(event)) return;
                    if (document.getSelection()?.isCollapsed !== true) return;
                    if (event.target instanceof Element && event.target.closest(INTERACTIVE))
                        return;
                    const quoteId = sources.at(event.clientX, event.clientY);
                    const anchor = quoteId === undefined ? undefined : sources.anchorOf(quoteId);
                    if (quoteId && anchor)
                        sources.dock()?.open?.({ kind: "edit", quoteId, anchor, side: "below" });
                },
                on,
            );
        };

        const rootDetach = sources.rootAttach(root);
        const activeUnwatch = sources.activeWatch(watch);
        watch();
        return () => {
            listening.abort();
            restCancel();
            activeUnwatch();
            rootDetach();
            unwatch();
            sources.controlSet(false);
        };
    };

    const listener = <span hidden ref={listenRef} />;
    if (staged === null) return listener;
    const refusal = staged.refusal;
    return (
        <>
            {listener}
            <WindowOverlay>
                <button
                    aria-disabled={refusal ? "true" : undefined}
                    aria-keyshortcuts={refusal ? undefined : MESSAGE_QUOTE_SHORTCUT.aria}
                    className="happy-quote-pill"
                    data-happy-desktop-ui="quote-pill"
                    data-happy-quote-overlay=""
                    onClick={() => {
                        if (refusal) return;
                        stagedSet(null);
                        sources.dock()?.open?.(staged);
                    }}
                    // Pressing must not take focus, which would clear the
                    // selection it is about to quote.
                    onPointerDown={(event) => event.preventDefault()}
                    ref={(node) => {
                        if (!node) return;
                        quoteOverlayPlace(node, staged.anchor, "above");
                        return escapeLayerRegister(node, "menu", () => stagedSet(null));
                    }}
                    title={
                        refusal ??
                        t().conversation.quoteSelection.quoteAndReply({
                            shortcut: MESSAGE_QUOTE_SHORTCUT.caps,
                        })
                    }
                    type="button"
                >
                    <Octicon name="quote" size={14} />
                    <span className="happy-quote-pill__label">
                        {t().conversation.quoteSelection.quote}
                    </span>
                </button>
            </WindowOverlay>
        </>
    );
}
