import { createContext, type Context, type ReactNode } from "react";

/** How long a view waits, out of sight, for the place it is moving to. */
const MOVABLE_VIEW_WAIT_MS = 5_000;

/** Marks the box a movable view is drawn in. */
export const MOVABLE_VIEW_ATTRIBUTE = "data-movable-view";

/** One view that can be moved: its box, and what is drawn in it. */
export interface MovableViewEntry {
    readonly key: number;
    /** The view's own box. It goes from place to place, and nothing in it is drawn anew. */
    readonly container: HTMLDivElement;
    get(): MovableViewDrawn;
    subscribe(listener: () => void): () => void;
}

export interface MovableViewDrawn {
    readonly content: ReactNode;
    /** What the place it is shown in provides, one value for each of the host's contexts. */
    readonly values: readonly unknown[];
    /** Whether a place on screen shows it. Out of sight it is frozen, as a retained view is. */
    readonly shown: boolean;
}

interface Entry extends MovableViewEntry {
    id: string;
    drawn: MovableViewDrawn;
    slot: HTMLElement | undefined;
    /** On its way: kept without a place, or in one that has nothing to draw yet. */
    moving: boolean;
    /** What had the focus in it when it began to move. */
    focused: HTMLElement | undefined;
    timer: ReturnType<typeof setTimeout> | undefined;
    watch: MutationObserver | undefined;
    readonly listeners: Set<() => void>;
}

/**
 * The views of one window that can go from one place in it to another as they
 * are, such as what a peek shows becoming a tab. A place names a view by ID and
 * holds a slot for it; the view is drawn once, in a box of its own, and it is
 * the box that goes to the slot. So nothing in it mounts again: not a
 * transcript, an editor or a frame, nor where any of them was scrolled to.
 */
export class MovableViews {
    private readonly entries = new Map<string, Entry>();
    private readonly listeners = new Set<() => void>();
    private list: readonly MovableViewEntry[] = [];
    private keyNext = 0;
    /** Where a box waits between two places. */
    private parking: HTMLElement | null = null;

    constructor(readonly contexts: readonly Context<unknown>[]) {}

    readonly get = (): readonly MovableViewEntry[] => this.list;
    readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };
    readonly parkingApply = (parking: HTMLElement | null): void => {
        this.parking = parking;
    };

    /** Whether the view named `id` came, or is coming, from another place. */
    held(id: string): boolean {
        return this.entries.has(id);
    }

    /** Whether the view named `id` is on its way there, or waits there for something to draw. */
    arriving(id: string): boolean {
        return this.entries.get(id)?.moving === true;
    }

    /**
     * Names the view `from` as `to`, whose place shows it next: called in the
     * gesture that moves it, before either place is drawn. A view already
     * named `to` ends.
     */
    move(from: string, to: string): void {
        const entry = this.entries.get(from);
        if (!entry || from === to) return;
        const replaced = this.entries.get(to);
        if (replaced) this.end(replaced);
        this.entries.delete(from);
        entry.id = to;
        this.entries.set(to, entry);
        entry.focused = focusedIn(entry.container);
        this.moving(entry);
        this.listReport();
    }

    /** `slot` shows the view named `id`, which begins there where `begins` says so. */
    slotShow(id: string, slot: HTMLElement, begins: boolean): void {
        let entry = this.entries.get(id);
        if (!entry) {
            if (!begins) return;
            const container = slot.ownerDocument.createElement("div");
            container.className = "happy-movable-view";
            container.setAttribute(MOVABLE_VIEW_ATTRIBUTE, "");
            entry = this.create(id, container);
        }
        entry.watch?.disconnect();
        entry.watch = undefined;
        entry.slot = slot;
        if (entry.container.parentNode !== slot) {
            containerMove(entry.container, slot, true);
            if (entry.focused?.isConnected) entry.focused.focus({ preventScroll: true });
            entry.focused = undefined;
            movedReport(entry.container);
        }
        this.draw(entry, { ...entry.drawn, shown: true });
    }

    /**
     * Draws `content` in the view, with what its place provides. Without any,
     * the place has nothing to draw yet, and the view stays as it was.
     */
    slotDraw(
        id: string,
        slot: HTMLElement,
        content: ReactNode | undefined,
        values: readonly unknown[],
    ): void {
        const entry = this.entries.get(id);
        if (!entry || entry.slot !== slot) return;
        if (content === undefined) {
            // The place that has something to draw may be another one.
            if (!entry.moving && entry.drawn.content !== undefined) this.moving(entry);
            return;
        }
        if (entry.moving) this.arrived(entry);
        this.draw(entry, { ...entry.drawn, content, values });
    }

    /** The slot is hidden, or going: which of the two is only known once React is done. */
    slotLeave(slot: HTMLElement): void {
        const entry = [...this.entries.values()].find((candidate) => candidate.slot === slot);
        if (!entry) return;
        entry.slot = undefined;
        // One on its way leaves before its slot takes it out of the document.
        if (entry.moving && this.parking) {
            entry.focused ??= focusedIn(entry.container);
            containerMove(entry.container, this.parking, false);
        }
        queueMicrotask(() => {
            if (entry.slot !== undefined || this.entries.get(entry.id) !== entry) return;
            if (entry.moving) return;
            if (!slot.isConnected) {
                this.end(entry);
                return;
            }
            // Kept out of sight with the place it is in. React says nothing when
            // that place goes for good; the slot leaves the document with it.
            this.draw(entry, { ...entry.drawn, shown: false });
            const watch = new MutationObserver(() => {
                if (!slot.isConnected) this.end(entry);
            });
            for (let node = slot.parentNode; node; node = node.parentNode)
                watch.observe(node, { childList: true });
            entry.watch = watch;
        });
    }

    private moving(entry: Entry): void {
        entry.moving = true;
        clearTimeout(entry.timer);
        entry.timer = setTimeout(() => this.arrived(entry), MOVABLE_VIEW_WAIT_MS);
    }

    /** The view is no longer on its way; one that found no place ends. */
    private arrived(entry: Entry): void {
        clearTimeout(entry.timer);
        entry.timer = undefined;
        entry.moving = false;
        if (entry.slot === undefined) this.end(entry);
    }

    private create(id: string, container: HTMLDivElement): Entry {
        const listeners = new Set<() => void>();
        const entry: Entry = {
            key: this.keyNext++,
            id,
            container,
            drawn: { content: undefined, values: [], shown: true },
            slot: undefined,
            moving: false,
            focused: undefined,
            timer: undefined,
            watch: undefined,
            listeners,
            get: () => entry.drawn,
            subscribe: (listener) => {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
        };
        this.entries.set(id, entry);
        this.listReport();
        return entry;
    }

    private draw(entry: Entry, drawn: MovableViewDrawn): void {
        const before = entry.drawn;
        if (
            before.content === drawn.content &&
            before.shown === drawn.shown &&
            before.values.length === drawn.values.length &&
            before.values.every((value, index) => Object.is(value, drawn.values[index]))
        )
            return;
        entry.drawn = drawn;
        for (const listener of [...entry.listeners]) listener();
    }

    private end(entry: Entry): void {
        clearTimeout(entry.timer);
        entry.watch?.disconnect();
        entry.slot = undefined;
        if (this.entries.get(entry.id) === entry) this.entries.delete(entry.id);
        this.listReport();
        // Its content unmounts from the box first; the slot may be there still.
        queueMicrotask(() => entry.container.remove());
    }

    private listReport(): void {
        this.list = [...this.entries.values()].sort((left, right) => left.key - right.key);
        for (const listener of [...this.listeners]) listener();
    }
}

/** The views of the window a place is in; absent, every view stays where it is written. */
export const MovableViewsContext = createContext<MovableViews | undefined>(undefined);

/** Whether a view is drawn in a box that can go to another place, which a page's engine must not. */
export const MovableViewInsideContext = createContext(false);

const movedListeners = new Set<(container: HTMLElement) => void>();

function movedReport(container: HTMLElement): void {
    for (const listener of [...movedListeners]) listener(container);
}

/** Calls `moved` whenever a view that holds `node` goes to another place. */
export function movableViewFollow(node: Node, moved: () => void): () => void {
    const listener = (container: HTMLElement) => {
        if (container.contains(node)) moved();
    };
    movedListeners.add(listener);
    return () => movedListeners.delete(listener);
}

/** Whether an event's target is in a movable view, whose events React sends to its host alone. */
export function movableViewHolds(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest(`[${MOVABLE_VIEW_ATTRIBUTE}]`) !== null;
}

function focusedIn(container: HTMLElement): HTMLElement | undefined {
    const active = container.ownerDocument.activeElement;
    return active instanceof HTMLElement && container.contains(active) ? active : undefined;
}

/** Moves the box as it is: its frames, its focus, and where it was scrolled to. */
function containerMove(container: HTMLElement, parent: HTMLElement, shown: boolean): void {
    const places = scrollPlacesRead(container);
    if (container.isConnected && parent.isConnected && "moveBefore" in parent)
        parent.moveBefore(container, null);
    else parent.append(container);
    // Out of sight nothing scrolls: the places are kept for the next move.
    if (shown) scrollPlacesRestore(places);
    else scrollPlacesKept.set(container, places);
}

interface ScrollPlace {
    readonly port: Element;
    readonly top: number;
    readonly left: number;
    /** What stood at the port's top edge, and how far from it, to find again at another width. */
    readonly anchor?: { readonly element: Element; readonly offset: number };
}

/** Where a box out of sight was scrolled to before it left. */
const scrollPlacesKept = new WeakMap<HTMLElement, readonly ScrollPlace[]>();

function scrollPlacesRead(container: HTMLElement): readonly ScrollPlace[] {
    const kept = scrollPlacesKept.get(container);
    scrollPlacesKept.delete(container);
    if (kept) return kept;
    const places: ScrollPlace[] = [];
    for (const port of container.querySelectorAll("*")) {
        const { scrollTop: top, scrollLeft: left } = port;
        if (top === 0 && left === 0) continue;
        // One that places its own rows, as a transcript does, finds its reader itself.
        const own = getComputedStyle(port).overflowAnchor === "none";
        const anchor = own ? undefined : scrollAnchorOf(port);
        places.push({ port, top, left, ...(anchor ? { anchor } : {}) });
    }
    return places;
}

/** The innermost element at the port's top edge. */
function scrollAnchorOf(port: Element): ScrollPlace["anchor"] {
    const edge = port.getBoundingClientRect().top;
    let anchor: ScrollPlace["anchor"];
    for (let parent = port; ; ) {
        const child = [...parent.children].find((candidate) => {
            const rect = candidate.getBoundingClientRect();
            return rect.height > 0 && rect.bottom > edge + 1;
        });
        if (!child) return anchor;
        anchor = { element: child, offset: child.getBoundingClientRect().top - edge };
        parent = child;
    }
}

function scrollPlacesRestore(places: readonly ScrollPlace[]): void {
    for (const { port, top, left, anchor } of places) {
        port.scrollTop = top;
        port.scrollLeft = left;
        if (!anchor?.element.isConnected) continue;
        const offset =
            anchor.element.getBoundingClientRect().top - port.getBoundingClientRect().top;
        port.scrollTop += offset - anchor.offset;
    }
}
