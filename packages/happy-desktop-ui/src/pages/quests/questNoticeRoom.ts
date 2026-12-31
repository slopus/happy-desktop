const PORT = ".happy-quest-tree__viewport, .happy-quest-pane__viewport";

/**
 * Tells what a stack of notices lies over how much room to leave under its
 * scrolled content, `--happy-quest-notices-room`, so that all of it can be
 * scrolled clear of them, however many there are and however they wrap.
 *
 * The room is past the end of the content and moves none of it. Taking it away
 * from a reader who is scrolled into it would pull everything down, so that much
 * stays until they scroll out of it.
 */
export function questNoticeRoom(stack: HTMLElement | null): (() => void) | undefined {
    const whole = stack?.parentElement;
    if (!stack || !whole) return undefined;
    let wanted = 0;
    let room = 0;
    const update = (): void => {
        if (wanted === room) return;
        let next = wanted;
        if (next < room) {
            const port = whole.querySelector<HTMLElement>(PORT);
            const below = port
                ? Math.max(0, port.scrollHeight - port.clientHeight - port.scrollTop)
                : room;
            next = Math.max(wanted, Math.ceil(room - below));
        }
        if (next === room) return;
        room = next;
        whole.style.setProperty("--happy-quest-notices-room", `${String(room)}px`);
    };
    const observer = new ResizeObserver(([entry]) => {
        if (!entry) return;
        // Its own insets stay while there is nothing in it.
        wanted = entry.contentRect.height === 0 ? 0 : Math.ceil(stack.offsetHeight);
        update();
    });
    observer.observe(stack);
    // A scroll does not bubble, and which scrollport it is changes with the part shown.
    whole.addEventListener("scroll", update, { capture: true, passive: true });
    return () => {
        observer.disconnect();
        whole.removeEventListener("scroll", update, { capture: true });
        whole.style.removeProperty("--happy-quest-notices-room");
    };
}
