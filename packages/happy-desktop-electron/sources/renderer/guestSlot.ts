import { movableViewFollow } from "happy-desktop-ui";

/** Where a native guest's box stands, within the host that holds it. */
export interface GuestSlotBounds {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** Calls `changed` whenever what a slot stands in may have moved, resized or hidden it. */
export function guestSlotFollow(
    slot: HTMLElement,
    host: HTMLElement,
    changed: () => void,
): () => void {
    const resize = new ResizeObserver(changed);
    resize.observe(slot);
    resize.observe(host);
    const mutation = new MutationObserver(changed);
    const ancestorsObserve = () => {
        mutation.disconnect();
        for (let ancestor: HTMLElement | null = slot; ancestor; ancestor = ancestor.parentElement)
            mutation.observe(ancestor, {
                attributes: true,
                attributeFilter: ["class", "style", "hidden", "inert"],
            });
    };
    ancestorsObserve();
    // The view the slot is in went to another place, and stands in that now.
    const moveEnd = movableViewFollow(slot, () => {
        ancestorsObserve();
        changed();
    });
    const window = slot.ownerDocument.defaultView!;
    window.addEventListener("resize", changed);
    // Only what the slot stands in can move it: not the sidebar, nor a chat
    // beside it.
    const scrolled = (event: Event) => {
        if (event.target instanceof Node && event.target.contains(slot)) changed();
    };
    window.addEventListener("scroll", scrolled, true);
    return () => {
        moveEnd();
        resize.disconnect();
        mutation.disconnect();
        window.removeEventListener("resize", changed);
        window.removeEventListener("scroll", scrolled, true);
    };
}

/** The slot's place within `host`, or undefined while it is not on screen. */
export function guestSlotBounds(
    slot: HTMLElement | undefined,
    host: HTMLElement,
): GuestSlotBounds | undefined {
    if (!slot?.isConnected || slot.closest("[hidden], [inert]")) return undefined;
    if (slot.getClientRects().length === 0) return undefined;
    const rect = slot.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return undefined;
    // ConnectionSurface establishes the containing block and stacking
    // context. Keeping guests inside it lets its modal lane cover them.
    const origin = host === slot.ownerDocument.body ? { x: 0, y: 0 } : host.getBoundingClientRect();
    return { x: rect.x - origin.x, y: rect.y - origin.y, width: rect.width, height: rect.height };
}

/** Takes focus out of a guest's box as it leaves the screen. */
export function guestFocusRelease(container: HTMLElement): void {
    const focused = container.ownerDocument.activeElement;
    if (focused instanceof HTMLElement && container.contains(focused)) focused.blur();
}
