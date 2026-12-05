import { useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Button } from "../../Button";

/** Where a node sits on the canvas, in canvas units. A higher `z` is drawn on top. */
export interface SpaceCanvasLayout {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly z: number;
}

/** One node the canvas lays out: its place, and what its frame holds. */
export interface SpaceCanvasItem {
    readonly id: string;
    readonly layout: SpaceCanvasLayout;
    /** The reader may drag it by its header and resize it from its corner. */
    readonly movable: boolean;
    /** What the node is, for its frame's look: an agent's frame is marked as one. */
    readonly kind: "genui" | "agent" | "unsupported";
    /** The header row, which is also what the node is dragged by. */
    readonly header: ReactNode;
    readonly body: ReactNode;
    /** Its history is open beside the canvas. */
    readonly selected?: boolean;
    readonly "aria-label": string;
}

/** The part of the canvas on screen: canvas units are scaled by `zoom` and shifted by `x`, `y`. */
interface Viewport {
    readonly x: number;
    readonly y: number;
    readonly zoom: number;
}

/** The pointer holding a node, a corner, or the canvas itself. */
type Gesture =
    | {
          readonly kind: "move" | "resize";
          readonly id: string;
          readonly pointerId: number;
          readonly startX: number;
          readonly startY: number;
          readonly start: SpaceCanvasLayout;
          readonly layout: SpaceCanvasLayout;
          /** Past the click slop: a release puts the node down rather than just pressing it. */
          readonly moved: boolean;
      }
    | {
          readonly kind: "pan";
          readonly pointerId: number;
          readonly startX: number;
          readonly startY: number;
          readonly start: Viewport;
      };

export interface SpaceCanvasProps {
    readonly items: readonly SpaceCanvasItem[];
    /** Called as a node is dragged or resized, for the other viewers' live copy. */
    readonly onItemMoving?: (id: string, layout: SpaceCanvasLayout) => void;
    /** Called once where a drag or resize let a node go. */
    readonly onItemLayout?: (id: string, layout: SpaceCanvasLayout) => void;
    /** Shown on the empty canvas when there are no nodes. */
    readonly empty?: ReactNode;
}

const ZOOM_MIN = 0.1;
const ZOOM_MAX = 4;
/** One press of a zoom control. */
const ZOOM_STEP = 1.25;
/** How far a press can wander before it is a drag. */
const CLICK_SLOP = 3;
/** The room kept around the nodes when the view is fitted to them. */
const FIT_PADDING = 48;
/** The smallest a node can be resized to, in canvas units. */
const NODE_MIN_WIDTH = 160;
const NODE_MIN_HEIGHT = 96;

const clampZoom = (zoom: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));

/** The viewport that shows every item whole, centred, at no more than 100%. */
function viewportFit(
    items: readonly SpaceCanvasItem[],
    width: number,
    height: number,
): Viewport | undefined {
    if (items.length === 0 || width <= 0 || height <= 0) return undefined;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const { layout } of items) {
        left = Math.min(left, layout.x);
        top = Math.min(top, layout.y);
        right = Math.max(right, layout.x + layout.width);
        bottom = Math.max(bottom, layout.y + layout.height);
    }
    const zoom = clampZoom(
        Math.min(
            1,
            (width - FIT_PADDING * 2) / Math.max(1, right - left),
            (height - FIT_PADDING * 2) / Math.max(1, bottom - top),
        ),
    );
    return {
        zoom,
        x: width / 2 - ((left + right) / 2) * zoom,
        y: height / 2 - ((top + bottom) / 2) * zoom,
    };
}

/** The viewport zoomed to `zoom` about a point on screen, which stays where it is. */
function viewportZoom(viewport: Viewport, zoom: number, atX: number, atY: number): Viewport {
    const next = clampZoom(zoom);
    const scale = next / viewport.zoom;
    return {
        zoom: next,
        x: atX - (atX - viewport.x) * scale,
        y: atY - (atY - viewport.y) * scale,
    };
}

/**
 * Whether a wheel turn belongs to a scrolling node body under the pointer
 * rather than to the canvas: a body that can still scroll that way keeps it.
 */
function wheelScrollsNode(event: WheelEvent, canvas: HTMLElement): boolean {
    let element = event.target instanceof Element ? event.target : null;
    while (element && element !== canvas) {
        if (element instanceof HTMLElement && element.dataset.spaceNodeScroll !== undefined) {
            const { scrollTop, scrollHeight, clientHeight, scrollLeft, scrollWidth, clientWidth } =
                element;
            if (event.deltaY < 0 && scrollTop > 0) return true;
            if (event.deltaY > 0 && scrollTop + clientHeight < scrollHeight - 1) return true;
            if (event.deltaX < 0 && scrollLeft > 0) return true;
            if (event.deltaX > 0 && scrollLeft + clientWidth < scrollWidth - 1) return true;
            return false;
        }
        element = element.parentElement;
    }
    return false;
}

/**
 * SpaceCanvas — an infinite canvas of node frames. The view pans with a
 * trackpad's scroll, the wheel, or a drag on empty canvas, and zooms with a
 * pinch, ⌘/Ctrl and the wheel, or its controls; Fit shows every node. A
 * movable node is dragged by its header and resized from its corner: it follows
 * the pointer, and where it is let go is where it stays. Nodes nobody here is
 * holding glide to new places, never jump.
 *
 * The view itself is local and transient; the nodes' places are the caller's.
 */
export function SpaceCanvas(props: SpaceCanvasProps) {
    const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });
    const [size, setSize] = useState<{ readonly width: number; readonly height: number }>();
    const [gesture, setGesture] = useState<Gesture>();
    /** Whether the view was fitted to the nodes once they were first there to see. */
    const [fitted, setFitted] = useState(false);

    // The first time there are nodes and room to show them, the view fits them.
    if (!fitted && size && props.items.length > 0) {
        const fit = viewportFit(props.items, size.width, size.height);
        setFitted(true);
        if (fit) setViewport(fit);
    }

    const canvasRef = (node: HTMLDivElement | null) => {
        if (!node) return;
        const observer = new ResizeObserver(() => {
            const rect = node.getBoundingClientRect();
            setSize((current) =>
                current?.width === rect.width && current.height === rect.height
                    ? current
                    : { width: rect.width, height: rect.height },
            );
        });
        observer.observe(node);
        // React's wheel listener is passive, and the canvas must keep the
        // page from scrolling or zooming as it pans and zooms itself.
        const wheel = (event: WheelEvent) => {
            if (wheelScrollsNode(event, node) && !event.ctrlKey && !event.metaKey) return;
            event.preventDefault();
            const rect = node.getBoundingClientRect();
            const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1;
            const deltaX = event.deltaX * unit;
            const deltaY = event.deltaY * unit;
            if (event.ctrlKey || event.metaKey) {
                // A pinch arrives as small steps with Ctrl held; a wheel notch as a large one.
                const step = Math.max(-40, Math.min(40, deltaY));
                setViewport((current) =>
                    viewportZoom(
                        current,
                        current.zoom * Math.exp(-step * 0.01),
                        event.clientX - rect.left,
                        event.clientY - rect.top,
                    ),
                );
                return;
            }
            setViewport((current) => ({
                ...current,
                x: current.x - (event.shiftKey && deltaX === 0 ? deltaY : deltaX),
                y: current.y - (event.shiftKey && deltaX === 0 ? 0 : deltaY),
            }));
        };
        node.addEventListener("wheel", wheel, { passive: false });
        return () => {
            observer.disconnect();
            node.removeEventListener("wheel", wheel);
        };
    };

    const zoomBy = (factor: number) => {
        if (!size) return;
        setViewport((current) =>
            viewportZoom(current, current.zoom * factor, size.width / 2, size.height / 2),
        );
    };
    const fit = () => {
        if (!size) return;
        const next = viewportFit(props.items, size.width, size.height);
        if (next) setViewport(next);
    };

    /** The `z` that puts a node above every other one: its own when it already is. */
    const liftedZ = (item: SpaceCanvasItem): number => {
        let others = -Infinity;
        for (const other of props.items)
            if (other.id !== item.id) others = Math.max(others, other.layout.z);
        return item.layout.z > others ? item.layout.z : others + 1;
    };

    const nodePointerDown = (
        event: ReactPointerEvent<HTMLElement>,
        item: SpaceCanvasItem,
        kind: "move" | "resize",
    ) => {
        if (!item.movable || event.button !== 0 || gesture) return;
        // A header's own controls press; they never pick the node up.
        if (kind === "move" && (event.target as Element).closest("button, a, input, select"))
            return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        setGesture({
            kind,
            id: item.id,
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            start: item.layout,
            layout: { ...item.layout, z: liftedZ(item) },
            moved: false,
        });
    };

    const pointerMove = (event: ReactPointerEvent<HTMLElement>) => {
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        const dx = event.clientX - gesture.startX;
        const dy = event.clientY - gesture.startY;
        if (gesture.kind === "pan") {
            setViewport({ ...gesture.start, x: gesture.start.x + dx, y: gesture.start.y + dy });
            return;
        }
        const moved = gesture.moved || Math.hypot(dx, dy) > CLICK_SLOP;
        if (!moved) return;
        const start = gesture.start;
        const layout: SpaceCanvasLayout =
            gesture.kind === "move"
                ? {
                      ...gesture.layout,
                      x: Math.round(start.x + dx / viewport.zoom),
                      y: Math.round(start.y + dy / viewport.zoom),
                  }
                : {
                      ...gesture.layout,
                      width: Math.round(Math.max(NODE_MIN_WIDTH, start.width + dx / viewport.zoom)),
                      height: Math.round(
                          Math.max(NODE_MIN_HEIGHT, start.height + dy / viewport.zoom),
                      ),
                  };
        setGesture({ ...gesture, layout, moved: true });
        props.onItemMoving?.(gesture.id, layout);
    };

    const pointerUp = (event: ReactPointerEvent<HTMLElement>) => {
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        // The node is put down where it is in the same commit the gesture ends,
        // so it never shows its old place in between.
        if (gesture.kind !== "pan" && gesture.moved)
            props.onItemLayout?.(gesture.id, gesture.layout);
        setGesture(undefined);
    };

    const canvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        // Only empty canvas pans; a node's body keeps its own pointer.
        if (gesture || (event.button !== 0 && event.button !== 1)) return;
        const target = event.target as Element;
        if (target !== event.currentTarget && !target.matches("[data-space-canvas-world]")) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setGesture({
            kind: "pan",
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            start: viewport,
        });
    };

    const held = gesture && gesture.kind !== "pan" ? gesture : undefined;
    return (
        <div
            className="happy-space-canvas"
            data-happy-desktop-ui="space-canvas"
            data-panning={gesture?.kind === "pan" ? "" : undefined}
            onLostPointerCapture={() => setGesture(undefined)}
            onPointerDown={canvasPointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            ref={canvasRef}
            style={{
                backgroundPosition: `${String(viewport.x)}px ${String(viewport.y)}px`,
                backgroundSize: `${String(24 * viewport.zoom)}px ${String(24 * viewport.zoom)}px`,
            }}
        >
            <div
                className="happy-space-canvas__world"
                // Drawn once the canvas knows its size, so the first frame is already fitted.
                data-measured={size ? "" : undefined}
                data-space-canvas-world=""
                style={{
                    transform: `translate(${String(viewport.x)}px, ${String(viewport.y)}px) scale(${String(viewport.zoom)})`,
                }}
            >
                {props.items.map((item) => {
                    const holding = held?.id === item.id ? held : undefined;
                    const layout = holding?.layout ?? item.layout;
                    return (
                        <section
                            aria-label={item["aria-label"]}
                            className="happy-space-node"
                            data-happy-desktop-ui="space-node"
                            data-held={holding ? "" : undefined}
                            data-kind={item.kind}
                            data-movable={item.movable ? "" : undefined}
                            data-selected={item.selected ? "" : undefined}
                            key={item.id}
                            style={{
                                transform: `translate(${String(layout.x)}px, ${String(layout.y)}px)`,
                                width: `${String(layout.width)}px`,
                                height: `${String(layout.height)}px`,
                                zIndex: layout.z,
                            }}
                        >
                            <header
                                className="happy-space-node__header"
                                onPointerDown={(event) => nodePointerDown(event, item, "move")}
                            >
                                {item.header}
                            </header>
                            <div className="happy-space-node__body" data-space-node-scroll="">
                                {item.body}
                            </div>
                            {item.movable ? (
                                <div
                                    aria-hidden="true"
                                    className="happy-space-node__resize"
                                    onPointerDown={(event) =>
                                        nodePointerDown(event, item, "resize")
                                    }
                                />
                            ) : null}
                        </section>
                    );
                })}
            </div>
            {props.items.length === 0 && props.empty ? (
                <div className="happy-space-canvas__empty">{props.empty}</div>
            ) : null}
            <div
                className="happy-space-canvas__controls"
                data-happy-desktop-ui="space-canvas-controls"
            >
                <Button
                    aria-label="Zoom out"
                    icon="minus"
                    iconOnly
                    onClick={() => zoomBy(1 / ZOOM_STEP)}
                    size="small"
                    variant="ghost"
                />
                <button
                    aria-label="Zoom to 100%"
                    className="happy-space-canvas__zoom"
                    onClick={() => {
                        if (size)
                            setViewport((current) =>
                                viewportZoom(current, 1, size.width / 2, size.height / 2),
                            );
                    }}
                    type="button"
                >
                    {`${String(Math.round(viewport.zoom * 100))}%`}
                </button>
                <Button
                    aria-label="Zoom in"
                    icon="plus"
                    iconOnly
                    onClick={() => zoomBy(ZOOM_STEP)}
                    size="small"
                    variant="ghost"
                />
                <Button
                    aria-label="Fit to content"
                    disabled={props.items.length === 0}
                    icon="fit"
                    iconOnly
                    onClick={fit}
                    size="small"
                    variant="ghost"
                />
            </div>
        </div>
    );
}
