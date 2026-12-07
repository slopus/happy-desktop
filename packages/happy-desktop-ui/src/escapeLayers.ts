/**
 * The one owner of the Escape key. Whatever Escape closes (a menu, a popover,
 * a find bar, a drag, the peek) registers here as a layer instead of adding
 * its own listener, and one window listener, ahead of every other handler,
 * gives each press to exactly one layer, innermost first:
 *
 *   1. "menu": an open menu, popover, picker or dialog;
 *   2. "bar": a find bar, the Files search, an editor's link bar, a drag;
 *   3. "peek": the peek over the main pane.
 *
 * When no layer takes the press it goes on to the focused control as it
 * always did (the composer stops a running turn). Within one level the layer
 * later in the document wins, so a menu portaled to the end of the body, or a
 * layer nested inside another, answers before the one it sits over.
 *
 * A "window" layer answers wherever focus is; a "focus" layer only while focus
 * is inside it, the way an element's own key handler did. A layer under an
 * `inert` subtree, or not laid out (`display: none`), is not on screen and is
 * passed over.
 *
 * A control that still handles Escape on its own marks its root with
 * `data-escape-own`. While focus is inside it, the dispatcher stands down for
 * every layer outside it, so the control keeps the key; a layer inside it
 * still answers first.
 *
 * An Escape that ends an IME composition belongs to the composition alone.
 */
export type EscapeLayerLevel = "menu" | "bar" | "peek";

/** Whether a layer answers wherever focus is, or only while focus is inside it. */
export type EscapeLayerScope = "window" | "focus";

interface EscapeLayer {
    readonly level: EscapeLayerLevel;
    readonly node: HTMLElement;
    readonly onEscape: () => void;
    readonly scope: EscapeLayerScope;
}

const LEVEL_RANK: Readonly<Record<EscapeLayerLevel, number>> = { menu: 3, bar: 2, peek: 1 };

const layers = new Set<EscapeLayer>();
let listening = false;

/**
 * A ref callback that registers its element as an Escape layer for as long as
 * it is mounted. Attach it only to an element that exists while the layer is
 * open (the menu's popover, the bar itself).
 */
export function escapeLayerRef(
    level: EscapeLayerLevel,
    onEscape: () => void,
    scope: EscapeLayerScope = "window",
): (node: HTMLElement | null) => (() => void) | undefined {
    return (node) => {
        if (node === null) return undefined;
        return escapeLayerRegister(node, level, onEscape, scope);
    };
}

/** Registers `node` as an Escape layer; the returned function removes it. */
export function escapeLayerRegister(
    node: HTMLElement,
    level: EscapeLayerLevel,
    onEscape: () => void,
    scope: EscapeLayerScope = "window",
): () => void {
    const layer: EscapeLayer = { level, node, onEscape, scope };
    layers.add(layer);
    if (!listening && typeof window !== "undefined") {
        listening = true;
        window.addEventListener("keydown", escapeDispatch, true);
    }
    return () => {
        layers.delete(layer);
    };
}

function escapeDispatch(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const layer = escapeLayerChoose(event.target);
    if (layer === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    layer.onEscape();
}

function escapeLayerChoose(target: EventTarget | null): EscapeLayer | undefined {
    const at = target instanceof Node ? target : null;
    let chosen: EscapeLayer | undefined;
    for (const layer of layers) {
        if (!escapeLayerShown(layer.node)) continue;
        if (layer.scope === "focus" && (at === null || !layer.node.contains(at))) continue;
        if (chosen === undefined || escapeLayerAbove(layer, chosen)) chosen = layer;
    }
    if (chosen === undefined) return undefined;
    const element = at instanceof Element ? at : (at?.parentElement ?? null);
    const own = element?.closest("[data-escape-own]");
    if (own && !own.contains(chosen.node)) return undefined;
    return chosen;
}

function escapeLayerShown(node: HTMLElement): boolean {
    return node.isConnected && node.closest("[inert]") === null && node.getClientRects().length > 0;
}

function escapeLayerAbove(layer: EscapeLayer, than: EscapeLayer): boolean {
    const rank = LEVEL_RANK[layer.level] - LEVEL_RANK[than.level];
    if (rank !== 0) return rank > 0;
    return (than.node.compareDocumentPosition(layer.node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}
