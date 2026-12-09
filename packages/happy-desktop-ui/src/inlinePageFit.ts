import type { ReactNode } from "react";

/**
 * What a host's page engine owes a page laid into the conversation inline.
 *
 * Inline means the page's full height in the flow of the transcript: it never
 * scrolls inside itself and is never capped. The transcript sizes its rows from
 * a model rather than from the DOM, so the engine measures the page at the
 * exact width it is drawn at and reports every height it settles on.
 */
export interface InlinePageFit {
    /** The page's content height in CSS pixels at its current width, each time it changes. */
    heightChanged(height: number): void;
    /** The page could not be loaded, in words a reader can act on. */
    failed(message: string): void;
}

/** Draws one page for the inline frame, at the address it was given. */
export type InlinePageRender = (fit: InlinePageFit) => ReactNode;

/** Where an inline page sits in a transcript. */
export type InlinePagePlacement =
    /** Direct message content, measured inline without an artifact title or controls. */
    | "content"
    /** An artifact's card, which opens it beside the conversation. */
    | "card"
    /** As its title only, which opens it beside the conversation. */
    | "title";

/** The geometry an inline page gives its transcript row; `conversationRowHeight` reads it. */
export interface InlinePageGeometry {
    readonly placement: InlinePagePlacement;
    /** The last height its content reported, or absent before the first. */
    readonly height?: number;
    /** Reserves a separate status line so live messages never shift the open controls. */
    readonly statusLine?: boolean;
    /** Whether a card leads with a picture. */
    readonly preview?: boolean;
    /**
     * Drawn alone as the reply's content, without the line naming the call:
     * the call itself is a step of the turn's folded work.
     */
    readonly alone?: boolean;
}

/** The title line an inline page sits under: one control row. */
export const INLINE_PAGE_TITLE_HEIGHT = 28;
export const INLINE_PAGE_STATUS_HEIGHT = 24;
/** What any content may report, so a runaway one cannot make the transcript unusable. */
export const INLINE_PAGE_MAX_HEIGHT = 24_000;

/**
 * An artifact card's picture box: 16:9 at the card's widest, whatever the
 * picture's shape. Mirrored in `artifact-card.css`.
 */
export const ARTIFACT_CARD_COVER_HEIGHT = 270;
/** The 16:9 slot a card without a picture leads with: the Artifacts list's own. */
export const ARTIFACT_CARD_SLOT = { width: 80, height: 45 } as const;
/** A card's title and meta under its picture: 10px, a 20px title, 2px, a 16px meta line, 10px. */
const ARTIFACT_CARD_TEXT_HEIGHT = 58;
/** A card without a picture: the list's row, its slot and 8px above and below. */
const ARTIFACT_CARD_ROW_HEIGHT = ARTIFACT_CARD_SLOT.height + 16;
/** The card's hairline, above and below. */
const ARTIFACT_CARD_BORDER = 1;

/** An artifact card's whole height: fixed by its shape, so it is reserved before its picture arrives. */
export function artifactCardHeight(preview: boolean): number {
    return (
        2 * ARTIFACT_CARD_BORDER +
        (preview
            ? ARTIFACT_CARD_COVER_HEIGHT + ARTIFACT_CARD_TEXT_HEIGHT
            : ARTIFACT_CARD_ROW_HEIGHT)
    );
}

/** The height an inline page adds beneath its call's line, excluding the gap above it. */
export function inlinePageHeight(geometry: InlinePageGeometry): number {
    if (geometry.placement === "content") return geometry.height ?? 0;
    if (geometry.placement === "card") return artifactCardHeight(geometry.preview === true);
    return INLINE_PAGE_TITLE_HEIGHT + (geometry.statusLine ? INLINE_PAGE_STATUS_HEIGHT : 0);
}
