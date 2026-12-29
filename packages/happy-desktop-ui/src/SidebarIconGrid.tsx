import { t } from "happy-desktop-i18n";
import {
    useLayoutEffect,
    useRef,
    useState,
    type MouseEvent,
    type PointerEvent as ReactPointerEvent,
} from "react";
import { Avatar } from "./Avatar";
import { reducedMotionGet } from "./reducedMotion";
import type { SidebarItem, SidebarReorder } from "./Sidebar";

export interface SidebarIconGridProps {
    /** The pinned entries, drawn as tiles up to four to a row, each row filled, in this order. */
    readonly items: readonly SidebarItem[];
    readonly activeItemId: string;
    readonly onSelect: (id: string) => void;
    readonly onContextMenu?: (item: SidebarItem, event: MouseEvent<HTMLElement>) => void;
    /** Enables dragging tiles into another order, reported once on release. */
    readonly onReorder?: (move: SidebarReorder) => void;
    /**
     * Draws the tiles large, three to a row: each wears its face big, with its
     * name under it, instead of the face alone.
     */
    readonly large?: boolean;
    /** An empty grid's one line, saying how to fill it. */
    readonly emptyLabel?: string;
    /**
     * A tile carried out of the grid, at the pointer's client position: true
     * when the sidebar shows a place outside the grid where it would land.
     */
    readonly onCarry?: (id: string, clientX: number, clientY: number) => boolean;
    /** The carry ended; `commit` lands the tile where `onCarry` last showed. */
    readonly onCarryEnd?: (id: string, commit: boolean) => void;
    /** The tile whose name is being edited in place, under it; Enter keeps it, Escape leaves it. */
    readonly rename?: {
        readonly id: string;
        readonly initialValue: string;
        readonly onSubmit: (name: string) => void;
        readonly onCancel: () => void;
    };
}

/** How far the pointer travels before a press becomes a drag. */
const DRAG_THRESHOLD = 4;

interface GridDrag {
    readonly id: string;
    readonly from: number;
    readonly pointerId: number;
    readonly startX: number;
    readonly startY: number;
    /** Every tile's box when the drag began, by index: the slots tiles move between. */
    readonly slots: readonly DOMRect[];
    moved: boolean;
    /** Over a landing place outside the grid, which `onCarry` showed. */
    out: boolean;
    to: number;
    dx: number;
    dy: number;
}

function slotNearest(slots: readonly DOMRect[], x: number, y: number): number {
    let best = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    slots.forEach((slot, index) => {
        const distance = Math.hypot(slot.x + slot.width / 2 - x, slot.y + slot.height / 2 - y);
        if (distance < bestDistance) {
            bestDistance = distance;
            best = index;
        }
    });
    return best;
}

/** Where tile `index` stands while a drag holds tile `from` over slot `to`. */
function slotOf(index: number, from: number, to: number): number {
    if (index === from) return to;
    if (from < to && index > from && index <= to) return index - 1;
    if (from > to && index >= to && index < from) return index + 1;
    return index;
}

/** A tile's name, edited in place: Enter keeps it, Escape or an unchanged name leaves it. */
function SidebarIconGridRename(props: {
    readonly initialValue: string;
    readonly onSubmit: (name: string) => void;
    readonly onCancel: () => void;
}) {
    const finished = useRef(false);
    // Stable ref identity keeps store renders from selecting the draft again.
    const [labelRef] = useState(() => (node: HTMLSpanElement | null) => {
        if (!node) return;
        finished.current = false;
        node.focus({ preventScroll: true });
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(node);
        selection?.removeAllRanges();
        selection?.addRange(range);
        node.scrollLeft = 0;
    });
    const finish = (name: string | undefined) => {
        if (finished.current) return;
        finished.current = true;
        if (name === undefined || name.trim() === "" || name.trim() === props.initialValue)
            props.onCancel();
        else props.onSubmit(name.trim());
    };
    return (
        <span
            aria-label={t().shell.sidebar.renameNamed({ name: props.initialValue })}
            aria-multiline={false}
            className="happy-sidebar-icon-grid__label happy-sidebar-icon-grid__rename"
            contentEditable="plaintext-only"
            // Escape cancels the rename here, before anything behind it.
            data-escape-own=""
            data-happy-desktop-ui="sidebar-icon-grid-rename"
            onBlur={(event) => finish(event.currentTarget.textContent ?? "")}
            onClick={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
                event.stopPropagation();
                if (event.nativeEvent.isComposing) return;
                if (event.key !== "Enter" && event.key !== "Escape") return;
                event.preventDefault();
                if (event.repeat) return;
                finish(event.key === "Enter" ? (event.currentTarget.textContent ?? "") : undefined);
            }}
            onPaste={(event) => {
                event.preventDefault();
                // insertText preserves the browser's undo history for single-line paste.
                document.execCommand(
                    "insertText",
                    false,
                    event.clipboardData.getData("text/plain").replace(/[\r\n]+/g, " "),
                );
            }}
            onPointerDown={(event) => event.stopPropagation()}
            ref={labelRef}
            role="textbox"
            suppressContentEditableWarning
            tabIndex={0}
        >
            {props.initialValue}
        </span>
    );
}

/**
 * Pinned entries as a grid of icon-only tiles, as Arc pins its favourites:
 * each tile wears the entry's face, says its name in a tooltip, and marks
 * the open one and unread ones. Tiles are dragged into a new order; the
 * others glide aside to make room, and the order the drop shows is the order
 * reported.
 */
export function SidebarIconGrid(props: SidebarIconGridProps) {
    const tileNodes = useRef(new Map<string, HTMLElement>());
    const [drag, setDrag] = useState<GridDrag | undefined>(undefined);
    // The frame a drop lands in draws without transitions, so tiles that made
    // room stay where they stand as the new order arrives in their place.
    const [settling, setSettling] = useState(false);
    const suppressClick = useRef(false);
    // Where each tile stood last frame, so a tile that moves because a row was
    // carried in, or out again, glides to its new cell instead of jumping. Only
    // a change of order glides: a grid that is resized, or laid out for the
    // first time, has its tiles stand where they now are.
    const lastBoxes = useRef(new Map<string, DOMRect>());
    const lastOrder = useRef("");
    /** The tile just let go of, with the lift it had, until it glides home. */
    const landedRef = useRef<{ readonly id: string; readonly boxShadow: string }>(undefined);
    const glides = useRef(new Map<string, Animation>());
    /** The names under gliding tiles, held at the width they end with. */
    const captions = useRef(new Map<string, Animation>());
    /** A tile's box against the grid's own corner, so scrolling the sidebar moves nothing. */
    const boxOf = (node: HTMLElement): DOMRect => {
        const box = node.getBoundingClientRect();
        const grid = node.closest(".happy-sidebar-icon-grid")?.getBoundingClientRect();
        return new DOMRect(
            box.left - (grid?.left ?? 0),
            box.top - (grid?.top ?? 0),
            box.width,
            box.height,
        );
    };
    // eslint-disable-next-line happy-react/no-layout-effect -- a tile pushed to a new cell by another arriving must be measured after layout and animated before paint; the animations end on their own
    useLayoutEffect(() => {
        const order = props.items.map((item) => item.id).join("\n");
        // A drop glides too, the let-go tile from the hand, moved or not.
        const landed = drag ? undefined : landedRef.current;
        if (!drag) landedRef.current = undefined;
        const reordered =
            landed !== undefined || (lastOrder.current !== "" && order !== lastOrder.current);
        lastOrder.current = order;
        const last = lastBoxes.current;
        const next = new Map<string, DOMRect>();
        for (const [id, node] of tileNodes.current) {
            let was = last.get(id);
            let now = boxOf(node);
            const glide = glides.current.get(id);
            if (was && glide?.playState === "running") {
                // Still on its way to where it stood last: that is its place
                // until the order changes, and then it turns from where it is.
                if (!reordered) {
                    next.set(id, was);
                    continue;
                }
                const seen = now;
                glide.cancel();
                captions.current.get(id)?.cancel();
                now = boxOf(node);
                was = new DOMRect(
                    was.left + seen.left - now.left,
                    was.top + seen.top - now.top,
                    seen.width,
                    was.height,
                );
            }
            next.set(id, now);
            if (!was || !reordered || drag || node.hasAttribute("data-held") || reducedMotionGet())
                continue;
            const lift =
                landed?.id === id
                    ? [{ boxShadow: landed.boxShadow, zIndex: 1 }, { zIndex: 1 }]
                    : [{}, {}];
            const dx = was.left - now.left;
            const dy = was.top - now.top;
            if (dx === 0 && dy === 0 && was.width === now.width) continue;
            const glideTiming = { duration: 160, easing: "cubic-bezier(0.3, 0.5, 0.3, 0.95)" };
            // A name wraps for the width it ends with from the first frame, so
            // the grid has its final height at once and no row below it jumps.
            const caption = node.querySelector<HTMLElement>(".happy-sidebar-icon-grid__caption");
            if (caption && was.width !== now.width) {
                const width = `${caption.getBoundingClientRect().width}px`;
                captions.current.set(id, caption.animate([{ width }, { width }], glideTiming));
            }
            // Its width goes with it, for the rows may hold different numbers;
            // its face keeps its size and the tile's middle all the way.
            glides.current.set(
                id,
                node.animate(
                    [
                        {
                            transform: `translate(${dx}px, ${dy}px)`,
                            flex: `0 0 ${was.width}px`,
                            ...lift[0],
                        },
                        {
                            transform: "translate(0, 0)",
                            flex: `0 0 ${now.width}px`,
                            ...lift[1],
                        },
                    ],
                    glideTiming,
                ),
            );
        }
        lastBoxes.current = next;
    });
    const pointerDown = (event: ReactPointerEvent<HTMLElement>, index: number) => {
        if (!props.onReorder || event.button !== 0) return;
        const slots = props.items.map(
            (item) => tileNodes.current.get(item.id)?.getBoundingClientRect() ?? new DOMRect(),
        );
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({
            id: props.items[index]!.id,
            from: index,
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            slots,
            moved: false,
            out: false,
            to: index,
            dx: 0,
            dy: 0,
        });
    };
    const pointerMove = (event: ReactPointerEvent<HTMLElement>) => {
        if (!drag || drag.pointerId !== event.pointerId) return;
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        const origin = drag.slots[drag.from]!;
        // Out over the rows, the other tiles go back to their own slots.
        const out = props.onCarry?.(drag.id, event.clientX, event.clientY) ?? false;
        const to = out
            ? drag.from
            : slotNearest(
                  drag.slots,
                  origin.x + origin.width / 2 + dx,
                  origin.y + origin.height / 2 + dy,
              );
        setDrag({ ...drag, moved: true, out, dx, dy, to });
    };
    const finish = (event: ReactPointerEvent<HTMLElement>, commit: boolean) => {
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
        if (drag.moved) {
            suppressClick.current = true;
            // Tiles still making room glide on from where they are.
            for (const [id, node] of tileNodes.current) lastBoxes.current.set(id, boxOf(node));
            landedRef.current = {
                id: drag.id,
                boxShadow: getComputedStyle(event.currentTarget).boxShadow,
            };
            if (props.onCarryEnd) props.onCarryEnd(drag.id, commit && drag.out);
            if (commit && !drag.out && drag.to !== drag.from) {
                const rest = props.items.filter((item) => item.id !== drag.id);
                props.onReorder?.({
                    id: drag.id,
                    afterId: drag.to === 0 ? null : rest[drag.to - 1]!.id,
                });
            }
            setSettling(true);
            requestAnimationFrame(() => requestAnimationFrame(() => setSettling(false)));
        }
        setDrag(undefined);
    };
    if (props.items.length === 0)
        return props.emptyLabel ? (
            <div
                className="happy-sidebar-icon-grid__empty"
                data-happy-desktop-ui="sidebar-icon-grid-empty"
            >
                {props.emptyLabel}
            </div>
        ) : null;
    return (
        <div
            className="happy-sidebar-icon-grid"
            data-dragging={drag?.moved ? "" : undefined}
            data-happy-desktop-ui="sidebar-icon-grid"
            data-large={props.large ? "" : undefined}
            data-settling={settling ? "" : undefined}
            role="list"
        >
            {props.items.map((item, index) => {
                const held = drag?.moved === true && drag.id === item.id;
                let transform: string | undefined;
                // Every tile has its slot's width for the drag, and one that
                // makes room takes on the width of the slot it goes to.
                let width = drag?.slots[index]?.width;
                if (drag?.moved) {
                    if (held) transform = `translate(${drag.dx}px, ${drag.dy}px)`;
                    else {
                        const own = drag.slots[index];
                        const target = drag.slots[slotOf(index, drag.from, drag.to)];
                        if (own && target && target !== own) {
                            transform = `translate(${target.x - own.x}px, ${target.y - own.y}px)`;
                            width = target.width;
                        }
                    }
                }
                const unread = item.unread === true || (item.badge ?? 0) > 0;
                const renaming = props.rename?.id === item.id ? props.rename : undefined;
                // An editing tile hosts an editable name, so it must not be a native button.
                const Tile = renaming ? "div" : "button";
                return (
                    <div className="happy-sidebar-icon-grid__cell" key={item.id} role="listitem">
                        <Tile
                            aria-current={item.id === props.activeItemId ? "page" : undefined}
                            aria-busy={item.status === "working" ? true : undefined}
                            aria-label={
                                item.status === "working"
                                    ? t().shell.activity.working({ name: item.label })
                                    : item.label
                            }
                            className="happy-sidebar-icon-grid__tile"
                            data-active={item.id === props.activeItemId ? "" : undefined}
                            data-held={held ? "" : undefined}
                            data-happy-desktop-ui="sidebar-icon-grid-tile"
                            data-item-id={item.id}
                            data-kind={item.kind}
                            data-renaming={renaming ? "" : undefined}
                            onClick={() => {
                                if (renaming) return;
                                if (suppressClick.current) {
                                    suppressClick.current = false;
                                    return;
                                }
                                props.onSelect(item.id);
                            }}
                            onContextMenu={(event) => props.onContextMenu?.(item, event)}
                            onPointerCancel={(event) => finish(event, false)}
                            onPointerDown={(event) => {
                                if (!renaming) pointerDown(event, index);
                            }}
                            onPointerMove={pointerMove}
                            onPointerUp={(event) => finish(event, true)}
                            ref={(node: HTMLElement | null) => {
                                if (node) tileNodes.current.set(item.id, node);
                                else tileNodes.current.delete(item.id);
                            }}
                            style={
                                width === undefined ? undefined : { flex: "none", transform, width }
                            }
                            title={props.large || renaming ? undefined : item.label}
                            type={renaming ? undefined : "button"}
                        >
                            <Avatar
                                grayscale={item.grayscale}
                                icon={item.icon}
                                imageTile={item.imageTile}
                                imageUrl={item.imageUrl}
                                initials={item.initials ?? item.label.slice(0, 1).toUpperCase()}
                                placeholderSeed={item.placeholderSeed}
                                size={props.large ? "lg" : "xs"}
                                tint={item.tint}
                                tone={item.tone}
                                type={
                                    item.kind === "agent" ||
                                    item.kind === "project" ||
                                    item.kind === "widget"
                                        ? "agent"
                                        : "human"
                                }
                            />
                            {renaming && !props.large ? (
                                /* A small tile has no room for its name: it is edited under the tile. */
                                <span className="happy-sidebar-icon-grid__rename-float">
                                    <SidebarIconGridRename
                                        initialValue={renaming.initialValue}
                                        onCancel={renaming.onCancel}
                                        onSubmit={renaming.onSubmit}
                                    />
                                </span>
                            ) : null}
                            {props.large ? (
                                <span className="happy-sidebar-icon-grid__caption">
                                    {renaming ? (
                                        <SidebarIconGridRename
                                            initialValue={renaming.initialValue}
                                            onCancel={renaming.onCancel}
                                            onSubmit={renaming.onSubmit}
                                        />
                                    ) : (
                                        <span className="happy-sidebar-icon-grid__label">
                                            {item.label}
                                        </span>
                                    )}
                                </span>
                            ) : item.kind === "widget" ? (
                                /* Widgets share one glyph, so their name tells them apart. */
                                <span aria-hidden="true" className="happy-sidebar-icon-grid__name">
                                    {item.label}
                                </span>
                            ) : null}
                            {item.status === "working" ? (
                                <span
                                    aria-hidden="true"
                                    className="happy-sidebar-icon-grid__sheen"
                                    data-happy-desktop-ui="sidebar-icon-grid-working"
                                />
                            ) : null}
                            {unread ? (
                                <span
                                    aria-hidden="true"
                                    className="happy-sidebar-icon-grid__unread"
                                    data-mention={
                                        item.badgeMention || item.unreadMentioned ? "" : undefined
                                    }
                                />
                            ) : null}
                        </Tile>
                    </div>
                );
            })}
        </div>
    );
}
