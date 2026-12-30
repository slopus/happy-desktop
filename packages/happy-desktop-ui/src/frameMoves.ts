/**
 * Whether this engine can move a running frame at all: `moveBefore` moves a
 * node without taking it out of the document, so the frames in it keep running.
 */
export const frameMoves = (): boolean => "moveBefore" in Element.prototype;

/** Puts `node` before another, without restarting the frames in it where the engine can. */
export function frameMoveKept(parent: Element, node: Element, before: Node | null): void {
    if (
        frameMoves() &&
        node.isConnected &&
        parent.isConnected &&
        node.getRootNode() === parent.getRootNode()
    )
        parent.moveBefore(node, before);
    else parent.insertBefore(node, before);
}

/**
 * A ref for a container whose keyed children are reordered and may hold
 * frames. React reorders with `insertBefore` and `appendChild`, which take a
 * node out of the document and put it back, and a frame starts over each time.
 * Only a child already here that holds a frame is moved the other way, so
 * every other row is moved exactly as before.
 */
export function frameMovesKeep(container: HTMLElement | null): void {
    if (!container || !frameMoves() || Object.hasOwn(container, "insertBefore")) return;
    const insert = container.insertBefore.bind(container);
    const held = (node: Node): node is Element =>
        node instanceof Element &&
        node.parentNode === container &&
        container.isConnected &&
        node.querySelector("iframe") !== null;
    container.insertBefore = <T extends Node>(node: T, before: Node | null): T => {
        if (!held(node)) return insert(node, before);
        frameMoveKept(container, node, before);
        return node;
    };
    container.appendChild = <T extends Node>(node: T): T => container.insertBefore(node, null);
}
