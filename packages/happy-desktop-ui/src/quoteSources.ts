/**
 * Where each quote waiting in a draft came from in one conversation view's
 * transcript, so its passage stays marked while the quote waits and can be
 * found again from the composer.
 *
 * A quote carries where its passage sits as a small locator: its message and
 * the character range of that message body's text. A body that is drawn,
 * whether the first time or again after scrolling back into view, binds the
 * quotes taken from it to fresh ranges, once those ranges still read as the
 * quoted words. A quote whose range reads otherwise points at its whole
 * message instead; it is not searched for. Nothing in the transcript's DOM is changed: the marks are CSS
 * Custom Highlights, where the engine has them, and only their named layers
 * are shared by every view in the document.
 */

import { createContext } from "react";
import { HAPPY_AGENT_TEAM_PROJECT_LABEL, type ComposerQuoteSource } from "happy-desktop-state";
import { revealRange } from "./findInPage";
import { messageProjectLabelWords } from "./messageReferences";
import type { QuoteAnchor, QuoteOverlaySide } from "./quoteOverlayPlacement";

/** The passage a reply is being written for, before it is quoted. */
export const QUOTE_SELECTION_HIGHLIGHT = "happy-quote-selection";
/** Every passage waiting in a draft, softly tinted. */
const STAGED_HIGHLIGHT = "happy-quote-staged";
/** The one passage the reader points at, or edits the reply to, brighter. */
const FOCUS_HIGHLIGHT = "happy-quote-focus";

/** A quote waiting in the draft, as far as finding its passage goes. */
export type QuoteSourceQuote = {
    readonly id: string;
    readonly text: string;
    readonly source?: ComposerQuoteSource;
};

/** A passage picked out of a message, ready to be quoted. */
export type QuoteCapture = {
    readonly text: string;
    readonly codeBlock?: boolean;
    readonly language?: string;
    readonly source: ComposerQuoteSource;
    /** Its words past the longest quote were left out. */
    readonly clipped: boolean;
};

/** What the transcript asks of the reply editor its dock keeps. */
export type QuoteEditorRequest =
    | {
          readonly kind: "add";
          readonly capture: QuoteCapture;
          /** The words being quoted, marked while the reply is written. */
          readonly range: Range;
          readonly anchor: QuoteAnchor;
      }
    | {
          readonly kind: "edit";
          readonly quoteId: string;
          readonly anchor: QuoteAnchor;
          readonly side: QuoteOverlaySide;
      };

/** The dock holding the draft: its quotes, and the one reply editor of this view. */
export type QuoteSourcesDock = {
    readonly quotes: readonly QuoteSourceQuote[];
    /** Why the draft takes no quote now, such as a full draft or one being sent. */
    readonly refusal: string | undefined;
    /** Opens the editor, unless an unsaved reply holds it; absent, nothing can be quoted. */
    readonly open?: (request: QuoteEditorRequest) => void;
    /**
     * The transcript scrolled under an editor anchored to it: by the reader,
     * away from it, or by itself, carrying the passage somewhere else.
     */
    readonly scrolled: (byReader: boolean) => void;
    /** Whether its reply editor is open over the transcript. */
    readonly editing: boolean;
};

/** The marker a message body carries, naming its message, when its words can be quoted. */
export const QUOTE_SOURCE_ATTRIBUTE = "data-happy-quote-source";

export type QuoteSources = {
    /** Called by a dock as it draws; the cleanup detaches it. */
    dockAttach(dock: QuoteSourcesDock): () => void;
    dock(): QuoteSourcesDock | undefined;
    /** The transcript whose message bodies the quotes are found in; the cleanup lets it go. */
    rootAttach(root: Element): () => void;
    /**
     * Whether anything is quoted or being quoted here: a quote waiting in the
     * draft, the reply editor open, or the Quote control up. Until then nothing watches the
     * transcript's pointer or scrolling.
     */
    active(): boolean;
    /** The Quote control over a selection, shown or hidden; shown, it makes this view active. */
    controlSet(shown: boolean): void;
    controlShown(): boolean;
    /** Called each time `active` changes; the cleanup stops it. */
    activeWatch(listener: (active: boolean) => void): () => void;
    /** A message body drawn, or `null` once it is gone; nothing is done unless it was quoted. */
    bodyDrawn(messageId: string, body: Element | null): void;
    /** A quote's row in the composer, lit while its passage is pointed at. */
    rowAttach(quoteId: string, row: HTMLElement): () => void;
    /** Brightens one passage; the pointer on a row wins over the passage and the editor. */
    focus(by: "row" | "passage" | "editor", quoteId: string | undefined): void;
    /** The waiting passage under a point of the viewport, if any. */
    at(x: number, y: number): string | undefined;
    anchorOf(quoteId: string): QuoteAnchor | undefined;
    /** Where a passage is against what its transcript shows, when it is drawn. */
    where(quoteId: string): "above" | "below" | "visible" | undefined;
    reveal(quoteId: string): void;
};

/** Where a passage now sits in the viewport. */
export function quoteAnchorOf(range: Range): QuoteAnchor {
    const rect = range.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
}

/** The conversation view a dock and its transcript share. */
export const QuoteSourcesContext = createContext<QuoteSources | undefined>(undefined);

/**
 * The text a passage is recognised by: without the whitespace a selection and
 * the DOM lay out differently, or the icon glyphs a selection leaves out.
 */
export function quoteTextKey(value: string): string {
    return value.replace(/[\s\p{Co}]+/gu, "");
}

function quoteTextMatches(drawn: string, quoted: string): boolean {
    const want = quoteTextKey(quoted);
    const have = quoteTextKey(drawn);
    // A clipped quote ends in an ellipsis its passage does not have.
    return have === want || (want.endsWith("…") && have === want.slice(0, -1));
}

/** A project's chip in a message, which shows a name its message never holds. */
export const PROJECT_CHIP_SELECTOR = '[data-happy-desktop-ui="message-project"]';

/**
 * `text`, read from `range`, as a quote may carry it: a project mentioned in it
 * by the one word its link holds, never the name only this reader may see.
 */
export function quoteTextUnnamed(range: Range, text: string): string {
    const within = range.commonAncestorContainer;
    const root = within instanceof Element ? within : within.parentElement;
    let words = text;
    for (const chip of root?.querySelectorAll(PROJECT_CHIP_SELECTOR) ?? []) {
        const name = messageProjectLabelWords(chip.textContent ?? "");
        if (name !== "" && range.intersectsNode(chip))
            words = words.replaceAll(name, HAPPY_AGENT_TEAM_PROJECT_LABEL);
    }
    return words;
}

/** The range of `body`'s text from `start` to `end`, counted in characters of its text nodes. */
export function quoteRangeAt(body: Element, start: number, end: number): Range | undefined {
    const document = body.ownerDocument;
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let at = 0;
    let started = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const next = at + (node as Text).data.length;
        if (!started && start < next) {
            range.setStart(node, start - at);
            started = true;
        }
        if (started && end <= next) {
            range.setEnd(node, end - at);
            return range;
        }
        at = next;
    }
    return undefined;
}

/** A named highlight layer, shared by every view in the document. */
export function quoteHighlightLayer(name: string, priority = 0): Highlight | undefined {
    if (typeof CSS === "undefined" || !("highlights" in CSS)) return undefined;
    const existing = CSS.highlights.get(name);
    if (existing) return existing;
    const layer = new Highlight();
    layer.priority = priority;
    CSS.highlights.set(name, layer);
    return layer;
}

function live(range: Range | undefined): range is Range {
    return (
        range !== undefined &&
        !range.collapsed &&
        range.startContainer.isConnected &&
        range.endContainer.isConnected
    );
}

/** The boxes of the words a range holds, without the empty ends of the blocks it spans. */
function textRects(range: Range): DOMRect[] {
    const root = range.commonAncestorContainer;
    const document = root.ownerDocument;
    if (root.nodeType === Node.TEXT_NODE || !document) return [...range.getClientRects()];
    const rects: DOMRect[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const part = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!range.intersectsNode(node)) continue;
        part.selectNodeContents(node);
        if (node === range.startContainer) part.setStart(node, range.startOffset);
        if (node === range.endContainer) part.setEnd(node, range.endOffset);
        rects.push(...part.getClientRects());
    }
    return rects;
}

function inside(rect: DOMRect, x: number, y: number): boolean {
    return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom;
}

type HighlightsFromPoint = (
    x: number,
    y: number,
) => readonly (Highlight | { readonly highlight: Highlight })[];

/** One conversation view's quote passages; created once per view. */
export function quoteSourcesCreate(): QuoteSources {
    let root: Element | undefined;
    const watchers = new Set<(active: boolean) => void>();
    let wasActive = false;
    let control = false;
    const rows = new Map<string, HTMLElement>();
    const ranges = new Map<string, Range>();
    /**
     * Quotes whose passage their drawn message no longer reads as: they point
     * at the message instead, and are looked for again only once it is drawn
     * anew, never on each paint.
     */
    const missed = new Set<string>();
    let quotes: readonly QuoteSourceQuote[] = [];
    let dock: QuoteSourcesDock | undefined;
    const focused: { row?: string; passage?: string; editor?: string } = {};
    let painted: readonly Range[] = [];
    let paintedFocus: Range | undefined;

    const active = (): boolean => control || quotes.length > 0 || dock?.editing === true;
    const activeNotify = (): void => {
        const now = active();
        if (now === wasActive) return;
        wasActive = now;
        for (const watcher of [...watchers]) watcher(now);
    };

    /**
     * The drawn body of a quoted message. Looked up only for a quote, so a
     * transcript with nothing quoted keeps no record of its bodies at all.
     */
    const bodyOf = (quote: QuoteSourceQuote): Element | undefined =>
        (quote.source &&
            root?.querySelector(
                `[${QUOTE_SOURCE_ATTRIBUTE}="${CSS.escape(quote.source.messageId)}"]`,
            )) ??
        undefined;

    const bind = (quote: QuoteSourceQuote, body = bodyOf(quote)): void => {
        const range = body && quoteRangeAt(body, quote.source!.start, quote.source!.end);
        if (range && quoteTextMatches(quoteTextUnnamed(range, range.toString()), quote.text)) {
            ranges.set(quote.id, range);
            missed.delete(quote.id);
        } else {
            ranges.delete(quote.id);
            if (body) missed.add(quote.id);
        }
    };

    /** The passage's range, bound again when the transcript redrew it. */
    const rangeOf = (quote: QuoteSourceQuote): Range | undefined => {
        const range = ranges.get(quote.id);
        if (live(range) && quoteTextMatches(quoteTextUnnamed(range, range.toString()), quote.text))
            return range;
        if (missed.has(quote.id)) return undefined;
        bind(quote);
        return ranges.get(quote.id);
    };

    /** The whole message a quote came from, while it is drawn. */
    const messageRangeOf = (quote: QuoteSourceQuote): Range | undefined => {
        const body = bodyOf(quote);
        if (!body) return undefined;
        const range = body.ownerDocument.createRange();
        range.selectNodeContents(body);
        return range;
    };

    const paint = (): void => {
        const staged = quoteHighlightLayer(STAGED_HIGHLIGHT);
        const focus = quoteHighlightLayer(FOCUS_HIGHLIGHT, 1);
        for (const range of painted) staged?.delete(range);
        if (paintedFocus) focus?.delete(paintedFocus);
        painted = quotes.flatMap((quote) => rangeOf(quote) ?? []);
        for (const range of painted) staged?.add(range);
        const id = focused.row ?? focused.passage ?? focused.editor;
        const quote = quotes.find((item) => item.id === id);
        // A quote whose passage is gone lights its whole message instead.
        paintedFocus = quote && (ranges.get(quote.id) ?? messageRangeOf(quote));
        if (paintedFocus) focus?.add(paintedFocus);
        for (const [quoteId, row] of rows)
            row.toggleAttribute("data-passage-hover", quoteId === focused.passage);
    };

    const quotesSet = (next: readonly QuoteSourceQuote[]): void => {
        if (next.length === quotes.length && next.every((quote, index) => quote === quotes[index]))
            return;
        quotes = next;
        for (const quoteId of ranges.keys())
            if (!next.some((quote) => quote.id === quoteId)) ranges.delete(quoteId);
        for (const quoteId of missed)
            if (!next.some((quote) => quote.id === quoteId)) missed.delete(quoteId);
        // A quote sent or removed takes its brightening with it.
        for (const by of ["row", "passage", "editor"] as const)
            if (focused[by] !== undefined && !next.some((quote) => quote.id === focused[by]))
                focused[by] = undefined;
        paint();
        activeNotify();
    };

    /** Where a quote points: its passage, or the message it came from once that is gone. */
    const found = (quoteId: string): Range | undefined => {
        const quote = quotes.find((item) => item.id === quoteId);
        return quote && (rangeOf(quote) ?? messageRangeOf(quote));
    };

    return {
        dockAttach(next) {
            dock = next;
            quotesSet(next.quotes);
            activeNotify();
            return () => {
                if (dock !== next) return;
                dock = undefined;
                // A dock drawing again attaches before this runs; one that is
                // gone leaves no passages marked and no editor open. A dock
                // with nothing quoted has nothing to let go.
                if (quotes.length === 0 && !next.editing) return;
                queueMicrotask(() => {
                    if (dock !== undefined) return;
                    quotesSet([]);
                    activeNotify();
                });
            };
        },
        dock: () => dock,
        rootAttach(next) {
            root = next;
            // Quotes kept from before the transcript was drawn find their passages now.
            if (quotes.length > 0) paint();
            return () => {
                if (root === next) root = undefined;
            };
        },
        active,
        controlSet(shown) {
            if (control === shown) return;
            control = shown;
            activeNotify();
        },
        controlShown: () => control,
        activeWatch(listener) {
            watchers.add(listener);
            return () => void watchers.delete(listener);
        },
        bodyDrawn(messageId, body) {
            if (body === null || quotes.length === 0) return;
            const drawn = quotes.filter(
                (quote) => quote.source?.messageId === messageId && !live(ranges.get(quote.id)),
            );
            for (const quote of drawn) missed.delete(quote.id);
            if (drawn.length === 0) return;
            for (const quote of drawn) bind(quote, body);
            paint();
        },
        rowAttach(quoteId, row) {
            rows.set(quoteId, row);
            row.toggleAttribute("data-passage-hover", quoteId === focused.passage);
            return () => {
                if (rows.get(quoteId) === row) rows.delete(quoteId);
            };
        },
        focus(by, quoteId) {
            if (focused[by] === quoteId) return;
            focused[by] = quoteId;
            paint();
        },
        at(x, y) {
            if (ranges.size === 0) return undefined;
            // Where the engine can say which highlights lie under a point, a
            // point over none of them costs nothing more.
            const fromPoint =
                typeof CSS !== "undefined" && "highlights" in CSS
                    ? (CSS.highlights as { highlightsFromPoint?: HighlightsFromPoint })
                          .highlightsFromPoint
                    : undefined;
            if (fromPoint) {
                const staged = CSS.highlights.get(STAGED_HIGHLIGHT);
                const hits = fromPoint.call(CSS.highlights, x, y);
                if (!hits.some((hit) => ("highlight" in hit ? hit.highlight : hit) === staged))
                    return undefined;
            }
            for (const quote of quotes) {
                const range = ranges.get(quote.id);
                if (!live(range) || !inside(range.getBoundingClientRect(), x, y)) continue;
                if (textRects(range).some((rect) => inside(rect, x, y))) return quote.id;
            }
            return undefined;
        },
        anchorOf(quoteId) {
            const range = found(quoteId);
            return range && quoteAnchorOf(range);
        },
        where(quoteId) {
            const range = found(quoteId);
            if (!range) return undefined;
            const rect = range.getBoundingClientRect();
            for (
                let element = range.startContainer.parentElement;
                element !== null;
                element = element.parentElement
            ) {
                const overflow = getComputedStyle(element).overflowY;
                if (!/auto|scroll/.test(overflow) || element.scrollHeight <= element.clientHeight)
                    continue;
                const port = element.getBoundingClientRect();
                if (rect.bottom <= port.top) return "above";
                if (rect.top >= port.bottom) return "below";
            }
            return "visible";
        },
        reveal(quoteId) {
            const range = found(quoteId);
            if (range) revealRange(range);
        },
    };
}
