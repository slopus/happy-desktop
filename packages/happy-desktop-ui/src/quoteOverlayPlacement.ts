/** A box in viewport pixels that a quote overlay floats beside. */
export interface QuoteAnchor {
    readonly top: number;
    readonly bottom: number;
    readonly left: number;
    readonly right: number;
}

export type QuoteOverlaySide = "above" | "below";

/** How close to the window's edge an overlay may sit before it is pushed back in. */
const VIEWPORT_MARGIN = 8;
/** The space between the passage and the overlay beside it. */
const ANCHOR_GAP = 8;

/**
 * Places a fixed overlay centred over or under its anchor and inside the
 * viewport, and says which side it took. A `locked` side is kept even when the
 * overlay no longer fits there: an editor that grows as it is typed into stays
 * on the side it opened on rather than leaping across the passage.
 *
 * A transformed or contained ancestor makes itself the containing block of a
 * fixed box, so the box is first put at the block's origin to learn where that
 * origin lands, as `ContextMenu` does.
 */
export function quoteOverlayPlace(
    node: HTMLElement,
    anchor: QuoteAnchor,
    side: QuoteOverlaySide,
    locked = false,
): QuoteOverlaySide {
    node.style.left = "0px";
    node.style.top = "0px";
    const origin = node.getBoundingClientRect();
    const viewport = node.ownerDocument.defaultView;
    const viewportWidth = viewport?.visualViewport?.width ?? viewport?.innerWidth ?? 0;
    const viewportHeight = viewport?.visualViewport?.height ?? viewport?.innerHeight ?? 0;
    const fitsBelow =
        anchor.bottom + ANCHOR_GAP + origin.height <= viewportHeight - VIEWPORT_MARGIN;
    const fitsAbove = anchor.top - ANCHOR_GAP - origin.height >= VIEWPORT_MARGIN;
    const chosen: QuoteOverlaySide = locked
        ? side
        : side === "below"
          ? fitsBelow || !fitsAbove
              ? "below"
              : "above"
          : fitsAbove || !fitsBelow
            ? "above"
            : "below";
    const top = Math.max(
        VIEWPORT_MARGIN,
        Math.min(
            chosen === "below"
                ? anchor.bottom + ANCHOR_GAP
                : anchor.top - ANCHOR_GAP - origin.height,
            viewportHeight - VIEWPORT_MARGIN - origin.height,
        ),
    );
    const left = Math.max(
        VIEWPORT_MARGIN,
        Math.min(
            (anchor.left + anchor.right) / 2 - origin.width / 2,
            viewportWidth - VIEWPORT_MARGIN - origin.width,
        ),
    );
    node.style.left = `${String(left - origin.left)}px`;
    node.style.top = `${String(top - origin.top)}px`;
    return chosen;
}
