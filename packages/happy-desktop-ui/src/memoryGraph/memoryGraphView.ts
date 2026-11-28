import { reducedMotionGet } from "../reducedMotion";
import {
    memoryGraphLayoutCreate,
    type MemoryGraphLayout,
    type MemoryGraphLayoutLink,
    type MemoryGraphLayoutNode,
} from "./memoryGraphLayout";

/*
 * The imperative half of the memory graph canvas: it owns the frame loop, the
 * camera, and the pointer. React renders one element per node and per edge and
 * hands each to this controller through a ref callback; the controller writes
 * where they are. A frame therefore costs style writes only, never a render,
 * and the loop runs only while something is moving.
 *
 * Nothing here decides what the graph is. `graphSet` receives it whole and the
 * layout applies it as a difference.
 */

export interface MemoryGraphViewGraph {
    readonly nodes: readonly MemoryGraphLayoutNode[];
    readonly links: readonly MemoryGraphLayoutLink[];
    readonly regionCount: number;
    /** The nodes drawn now, which fit-to-view frames. */
    readonly shownIds: ReadonlySet<string>;
    readonly selectedId: string | undefined;
    /** Holds everything on its settled frame: no loop, no glides. */
    readonly still: boolean;
}

export interface MemoryGraphView {
    readonly layout: MemoryGraphLayout;
    /** Ref callback for the stage, the clipped box the person pans inside. */
    stageAttach(stage: HTMLElement | null): (() => void) | undefined;
    /** Ref callback for the world, the transformed layer holding nodes and edges. */
    worldAttach(world: HTMLElement | null): (() => void) | undefined;
    /** Ref callback for the controls laid over the stage's top edge, which a fit keeps clear of. */
    overlayAttach(overlay: HTMLElement | null): (() => void) | undefined;
    nodeAttach(id: string, element: HTMLElement): () => void;
    edgeAttach(
        id: string,
        ends: { readonly sourceId: string; readonly targetId: string; readonly lane: number },
        element: SVGGElement,
    ): () => void;
    graphSet(graph: MemoryGraphViewGraph): void;
    /** Frames every shown node. */
    fit(): void;
    zoomBy(factor: number): void;
}

type Camera = { k: number; x: number; y: number };

type Edge = {
    readonly sourceId: string;
    readonly targetId: string;
    readonly lane: number;
    readonly line: SVGLineElement | null;
    readonly label: SVGTextElement | null;
    /** The room the label needs along its edge. */
    readonly labelLength: number;
    readonly group: SVGGElement;
};

const ZOOM_MIN = 0.2;
const ZOOM_MAX = 2.5;
/** A first view never magnifies a small graph past its drawn size. */
const FIT_ZOOM_MAX = 1;
const FIT_PADDING = 56;
const REVEAL_PADDING = 48;
const DRAG_THRESHOLD = 4;
const GLIDE_MS = 260;
/** Below this zoom edge labels are too small to read and only add noise. */
const LABELS_FROM_ZOOM = 0.55;
/** The clear distance between a node's box and the end of an edge. */
const EDGE_INSET = 4;
/** How far apart the labels of parallel edges sit. */
const LANE_HEIGHT = 11;
/** How far a label's baseline sits off its edge. */
const LABEL_LIFT = 4;
/** A label character's advance in the edge label's mono face, and the clear run beside it. */
const LABEL_CHARACTER_WIDTH = 5.8;
const LABEL_CLEARANCE = 20;
/** A node that moved less than this since it was last drawn is left as it is. */
const WRITE_THRESHOLD = 0.04;

export function memoryGraphViewCreate(layout?: MemoryGraphLayout): MemoryGraphView {
    const simulation = layout ?? memoryGraphLayoutCreate();
    const nodes = new Map<string, HTMLElement>();
    const sizes = new Map<string, { hw: number; hh: number }>();
    const edges = new Map<string, Edge>();
    let stage: HTMLElement | undefined;
    let world: HTMLElement | undefined;
    let overlay: HTMLElement | undefined;
    let width = 0;
    let height = 0;
    const camera: Camera = { k: 1, x: 0, y: 0 };
    let glide: { from: Camera; to: Camera; start: number | undefined } | undefined;
    let frameRequest = 0;
    let graph: MemoryGraphViewGraph | undefined;
    /** A fit asked for before the stage had a size. */
    let fitPending = false;
    let fitted = false;

    const still = (): boolean => graph?.still === true || reducedMotionGet();

    const cameraWrite = (): void => {
        if (world)
            world.style.transform = `translate(${camera.x.toFixed(2)}px, ${camera.y.toFixed(2)}px) scale(${camera.k.toFixed(4)})`;
        if (stage) stage.dataset.zoom = camera.k < LABELS_FROM_ZOOM ? "far" : "near";
    };

    /** Where each node was last written, so a frame touches only what moved. */
    const written = new Map<string, { x: number; y: number }>();
    /** The nodes this frame moved; an edge is redrawn when one of its ends is among them. */
    const moved = new Set<string>();

    const nodeWrite = (id: string, element: HTMLElement, force: boolean): void => {
        const point = simulation.position(id);
        if (!point) return;
        const last = written.get(id);
        if (
            !force &&
            last &&
            Math.abs(last.x - point.x) < WRITE_THRESHOLD &&
            Math.abs(last.y - point.y) < WRITE_THRESHOLD
        )
            return;
        written.set(id, point);
        moved.add(id);
        // The second translate centres the box on its point whatever its size.
        element.style.transform = `translate(${point.x.toFixed(2)}px, ${point.y.toFixed(2)}px) translate(-50%, -50%)`;
    };

    /** Where the segment from `from` toward `to` leaves `from`'s box, as a fraction of it. */
    const boxExit = (id: string, dx: number, dy: number): number => {
        const size = sizes.get(id);
        if (!size) return 0;
        const x = dx === 0 ? Infinity : (size.hw + EDGE_INSET) / Math.abs(dx);
        const y = dy === 0 ? Infinity : (size.hh + EDGE_INSET) / Math.abs(dy);
        return Math.min(x, y);
    };

    const edgeWrite = (edge: Edge): void => {
        const source = simulation.position(edge.sourceId);
        const target = simulation.position(edge.targetId);
        if (!source || !target) return;
        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const start = boxExit(edge.sourceId, dx, dy);
        const end = 1 - boxExit(edge.targetId, dx, dy);
        // Two boxes that touch leave no segment to draw between them.
        const hidden = !(end > start);
        edge.group.style.visibility = hidden ? "hidden" : "";
        if (hidden) return;
        if (edge.line) {
            edge.line.setAttribute("x1", (source.x + dx * start).toFixed(2));
            edge.line.setAttribute("y1", (source.y + dy * start).toFixed(2));
            edge.line.setAttribute("x2", (source.x + dx * end).toFixed(2));
            edge.line.setAttribute("y2", (source.y + dy * end).toFixed(2));
        }
        if (edge.label) {
            const middle = (start + end) / 2;
            const x = source.x + dx * middle;
            const y = source.y + dy * middle;
            // The label lies along its edge, turned whichever way reads left to right.
            let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
            if (angle > 90) angle -= 180;
            else if (angle < -90) angle += 180;
            edge.label.setAttribute("x", x.toFixed(2));
            // Above the line in the label's own turned frame; a parallel edge's goes further out.
            edge.label.setAttribute("y", (y - LABEL_LIFT - edge.lane * LANE_HEIGHT).toFixed(2));
            edge.label.setAttribute(
                "transform",
                `rotate(${angle.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})`,
            );
            // An edge shorter than its label would only have it printed over its nodes.
            const short = Math.hypot(dx, dy) * (end - start) < edge.labelLength;
            if (short !== (edge.group.dataset.short !== undefined)) {
                if (short) edge.group.dataset.short = "";
                else delete edge.group.dataset.short;
            }
        }
    };

    const write = (): void => {
        moved.clear();
        for (const [id, element] of nodes) nodeWrite(id, element, false);
        if (moved.size === 0) return;
        for (const edge of edges.values())
            if (moved.has(edge.sourceId) || moved.has(edge.targetId)) edgeWrite(edge);
    };

    /** Redraws everything, after sizes or the set of elements changed. */
    const writeAll = (): void => {
        for (const [id, element] of nodes) nodeWrite(id, element, true);
        for (const edge of edges.values()) edgeWrite(edge);
    };

    const frame = (time: number): void => {
        frameRequest = 0;
        let more = simulation.tick();
        if (glide) {
            glide.start ??= time;
            const progress = Math.min(1, (time - glide.start) / GLIDE_MS);
            const eased = 1 - (1 - progress) ** 3;
            camera.k = glide.from.k + (glide.to.k - glide.from.k) * eased;
            camera.x = glide.from.x + (glide.to.x - glide.from.x) * eased;
            camera.y = glide.from.y + (glide.to.y - glide.from.y) * eased;
            if (progress >= 1) glide = undefined;
            else more = true;
            cameraWrite();
        }
        write();
        if (more) run();
    };

    function run(): void {
        if (frameRequest !== 0 || !stage) return;
        frameRequest = requestAnimationFrame(frame);
    }

    const cameraMove = (to: Camera, animated: boolean): void => {
        if (!animated || still()) {
            glide = undefined;
            Object.assign(camera, to);
            cameraWrite();
            return;
        }
        glide = { from: { ...camera }, to, start: undefined };
        run();
    };

    const fitCamera = (): Camera | undefined => {
        if (!graph || width === 0 || height === 0) return undefined;
        const bounds = simulation.bounds(graph.shownIds);
        if (!bounds) return undefined;
        const boxWidth = Math.max(1, bounds.right - bounds.left);
        const boxHeight = Math.max(1, bounds.bottom - bounds.top);
        // The controls over the top edge take their height out of the frame.
        const top = overlay ? overlay.offsetTop + overlay.offsetHeight : 0;
        const room = Math.max(1, height - top);
        const k = Math.max(
            ZOOM_MIN,
            Math.min(
                FIT_ZOOM_MAX,
                (width - FIT_PADDING * 2) / boxWidth,
                (room - FIT_PADDING * 2) / boxHeight,
            ),
        );
        return {
            k,
            x: width / 2 - ((bounds.left + bounds.right) / 2) * k,
            y: top + room / 2 - ((bounds.top + bounds.bottom) / 2) * k,
        };
    };

    const fit = (animated: boolean): void => {
        const to = fitCamera();
        if (!to) {
            fitPending = true;
            return;
        }
        fitPending = false;
        fitted = true;
        cameraMove(to, animated);
    };

    /** Glides the least distance that brings a node back inside the stage. */
    const reveal = (id: string): void => {
        const point = simulation.position(id);
        if (!point || width === 0 || height === 0) return;
        const target = glide?.to ?? camera;
        const x = point.x * target.k + target.x;
        const y = point.y * target.k + target.y;
        const padX = Math.min(REVEAL_PADDING + 60, width / 2);
        const padY = Math.min(REVEAL_PADDING, height / 2);
        const shiftX = x < padX ? padX - x : x > width - padX ? width - padX - x : 0;
        const shiftY = y < padY ? padY - y : y > height - padY ? height - padY - y : 0;
        if (shiftX === 0 && shiftY === 0) return;
        cameraMove({ k: target.k, x: target.x + shiftX, y: target.y + shiftY }, true);
    };

    const zoomAt = (factor: number, originX: number, originY: number, animated: boolean): void => {
        const base = glide?.to ?? camera;
        const k = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, base.k * factor));
        const ratio = k / base.k;
        cameraMove(
            {
                k,
                x: originX - (originX - base.x) * ratio,
                y: originY - (originY - base.y) * ratio,
            },
            animated,
        );
    };

    const sizesMeasure = (): void => {
        for (const [id, element] of nodes)
            sizes.set(id, { hw: element.offsetWidth / 2, hh: element.offsetHeight / 2 });
    };

    return {
        layout: simulation,
        stageAttach(element) {
            if (!element) return undefined;
            stage = element;
            const abort = new AbortController();
            const { signal } = abort;
            const sized = (): void => {
                const before = width;
                width = element.clientWidth;
                height = element.clientHeight;
                if (fitPending || (!fitted && graph)) fit(false);
                else if (before !== 0 && graph?.selectedId !== undefined) reveal(graph.selectedId);
            };
            const observer = new ResizeObserver(sized);
            observer.observe(element);
            sized();
            cameraWrite();

            /** Set by a drag or a pan, so the click that ends it selects nothing. */
            let clickSuppressed = false;
            let gesture:
                | { kind: "pan"; pointerId: number; x: number; y: number; moved: boolean }
                | {
                      kind: "node";
                      pointerId: number;
                      id: string;
                      x: number;
                      y: number;
                      grabX: number;
                      grabY: number;
                      dragging: boolean;
                  }
                | undefined;

            const worldPoint = (event: PointerEvent): { x: number; y: number } => {
                const box = element.getBoundingClientRect();
                return {
                    x: (event.clientX - box.left - camera.x) / camera.k,
                    y: (event.clientY - box.top - camera.y) / camera.k,
                };
            };

            element.addEventListener(
                "pointerdown",
                (event) => {
                    if (event.button !== 0 || gesture) return;
                    const target = event.target instanceof Element ? event.target : undefined;
                    if (target?.closest("[data-memory-graph-controls]")) return;
                    const node = target?.closest<HTMLElement>("[data-memory-graph-node]");
                    const id = node?.dataset.memoryGraphNode;
                    clickSuppressed = false;
                    if (id !== undefined) {
                        const point = worldPoint(event);
                        const at = simulation.position(id) ?? point;
                        gesture = {
                            kind: "node",
                            pointerId: event.pointerId,
                            id,
                            x: event.clientX,
                            y: event.clientY,
                            grabX: point.x - at.x,
                            grabY: point.y - at.y,
                            dragging: false,
                        };
                    } else {
                        gesture = {
                            kind: "pan",
                            pointerId: event.pointerId,
                            x: event.clientX,
                            y: event.clientY,
                            moved: false,
                        };
                    }
                },
                { signal },
            );
            element.addEventListener(
                "pointermove",
                (event) => {
                    if (!gesture || event.pointerId !== gesture.pointerId) return;
                    if (gesture.kind === "pan") {
                        const dx = event.clientX - gesture.x;
                        const dy = event.clientY - gesture.y;
                        if (!gesture.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
                        if (!gesture.moved) {
                            gesture.moved = true;
                            clickSuppressed = true;
                            element.setPointerCapture(event.pointerId);
                            element.dataset.panning = "";
                        }
                        gesture.x = event.clientX;
                        gesture.y = event.clientY;
                        cameraMove({ k: camera.k, x: camera.x + dx, y: camera.y + dy }, false);
                        return;
                    }
                    if (!gesture.dragging) {
                        if (
                            Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) <
                            DRAG_THRESHOLD
                        )
                            return;
                        gesture.dragging = true;
                        clickSuppressed = true;
                        element.setPointerCapture(event.pointerId);
                        simulation.dragStart(gesture.id);
                        const held = nodes.get(gesture.id);
                        if (held) held.dataset.dragging = "";
                    }
                    const point = worldPoint(event);
                    simulation.dragMove(
                        gesture.id,
                        point.x - gesture.grabX,
                        point.y - gesture.grabY,
                    );
                    run();
                },
                { signal },
            );
            const release = (event: PointerEvent): void => {
                if (!gesture || event.pointerId !== gesture.pointerId) return;
                if (gesture.kind === "node" && gesture.dragging) {
                    simulation.dragEnd(gesture.id);
                    const held = nodes.get(gesture.id);
                    if (held) {
                        delete held.dataset.dragging;
                        held.dataset.pinned = "";
                    }
                    run();
                }
                delete element.dataset.panning;
                gesture = undefined;
            };
            element.addEventListener("pointerup", release, { signal });
            element.addEventListener("pointercancel", release, { signal });
            element.addEventListener(
                "click",
                (event) => {
                    if (!clickSuppressed) return;
                    clickSuppressed = false;
                    event.stopPropagation();
                    event.preventDefault();
                },
                { capture: true, signal },
            );
            // A node the person pinned goes back to the layout on a double click.
            element.addEventListener(
                "dblclick",
                (event) => {
                    const target = event.target instanceof Element ? event.target : undefined;
                    const node = target?.closest<HTMLElement>("[data-memory-graph-node]");
                    const id = node?.dataset.memoryGraphNode;
                    if (!node || id === undefined || !simulation.pinned(id)) return;
                    simulation.pinRelease(id);
                    delete node.dataset.pinned;
                    run();
                },
                { signal },
            );
            // Not passive: the wheel pans and zooms the canvas, never the page behind it.
            element.addEventListener(
                "wheel",
                (event) => {
                    const target = event.target instanceof Element ? event.target : undefined;
                    if (target?.closest("[data-memory-graph-controls]")) return;
                    event.preventDefault();
                    if (event.ctrlKey || event.metaKey) {
                        const box = element.getBoundingClientRect();
                        zoomAt(
                            Math.exp(-event.deltaY * 0.01),
                            event.clientX - box.left,
                            event.clientY - box.top,
                            false,
                        );
                        return;
                    }
                    cameraMove(
                        { k: camera.k, x: camera.x - event.deltaX, y: camera.y - event.deltaY },
                        false,
                    );
                },
                { passive: false, signal },
            );

            return () => {
                abort.abort();
                observer.disconnect();
                if (frameRequest !== 0) cancelAnimationFrame(frameRequest);
                frameRequest = 0;
                glide = undefined;
                if (stage === element) stage = undefined;
            };
        },
        worldAttach(element) {
            if (!element) return undefined;
            world = element;
            cameraWrite();
            return () => {
                if (world === element) world = undefined;
            };
        },
        overlayAttach(element) {
            if (!element) return undefined;
            overlay = element;
            return () => {
                if (overlay === element) overlay = undefined;
            };
        },
        nodeAttach(id, element) {
            nodes.set(id, element);
            if (simulation.pinned(id)) element.dataset.pinned = "";
            nodeWrite(id, element, true);
            return () => {
                if (nodes.get(id) !== element) return;
                nodes.delete(id);
                sizes.delete(id);
                written.delete(id);
            };
        },
        edgeAttach(id, ends, element) {
            const label = element.querySelector("text");
            const edge: Edge = {
                ...ends,
                group: element,
                line: element.querySelector("line"),
                label,
                labelLength:
                    (label?.textContent?.length ?? 0) * LABEL_CHARACTER_WIDTH + LABEL_CLEARANCE,
            };
            edges.set(id, edge);
            edgeWrite(edge);
            return () => {
                if (edges.get(id) === edge) edges.delete(id);
            };
        },
        graphSet(next) {
            graph = next;
            simulation.graphSet(next.nodes, next.links, next.regionCount);
            sizesMeasure();
            if (still()) simulation.settle();
            if (!fitted) fit(false);
            writeAll();
            if (simulation.active()) run();
        },
        fit: () => fit(true),
        zoomBy: (factor) => zoomAt(factor, width / 2, height / 2, true),
    };
}
