/** How many holders keep each element inert. */
const holds = new WeakMap<Element, number>();

/**
 * Keeps `elements` inert, out of reach of the pointer, Tab and assistive
 * technology, until the returned release is called. Holds on one element
 * count, so it comes back only when the last holder lets go.
 */
export function inertHold(elements: readonly Element[]): () => void {
    for (const element of elements) {
        holds.set(element, (holds.get(element) ?? 0) + 1);
        element.setAttribute("inert", "");
    }
    return () => {
        for (const element of elements) {
            const left = (holds.get(element) ?? 1) - 1;
            holds.set(element, left);
            if (left === 0) element.removeAttribute("inert");
        }
    };
}
