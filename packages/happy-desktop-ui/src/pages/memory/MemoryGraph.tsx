import { useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Icon } from "../../Icon";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import {
    memoryGraphBounds,
    memoryGraphLayout,
    type MemoryGraphLayoutInput,
    type MemoryGraphPoint,
} from "./memoryGraphLayout";
import type { MemoryTone } from "./memoryPresentation";

export interface MemoryGraphNode {
    readonly id: string;
    readonly label: string;
    readonly tone: MemoryTone;
    /** What it is drawn near: its class. */
    readonly group: string | null;
    /** Muted, as a disabled entity is. */
    readonly muted?: boolean;
}

export interface MemoryGraphLink {
    readonly id: string;
    readonly from: string;
    readonly to: string;
    readonly label: string;
}

export interface MemoryGraphProps {
    readonly nodes: readonly MemoryGraphNode[];
    readonly links: readonly MemoryGraphLink[];
    readonly selectedId: string | null;
    /** The nodes the reader is looking for; the rest recede. `null` looks for none. */
    readonly focusIds: ReadonlySet<string> | null;
    /** Selects a node; a click on the empty canvas selects none. */
    readonly onNodeSelect: (id: string | null) => void;
    readonly labels: {
        readonly graph: string;
        readonly zoomIn: string;
        readonly zoomOut: string;
        readonly fit: string;
    };
    readonly className?: string;
    readonly style?: CSSProperties;
}

/** Where the drawing stands on screen: screen = world × k + (x, y). */
interface MemoryGraphView {
    readonly x: number;
    readonly y: number;
    readonly k: number;
}

interface MemoryGraphCamera {
    readonly width: number;
    readonly height: number;
    /** `null` until the canvas is first measured. */
    readonly view: MemoryGraphView | null;
}

const ZOOM_MIN = 0.15;
const ZOOM_MAX = 3;
/** Room around the drawing when it is fitted: wider across, for the labels' width. */
const FIT_PADDING_X = 96;
const FIT_PADDING_Y = 48;
/** A node fewer than this many pixels inside the canvas is brought into view when selected. */
const VIEW_MARGIN = 48;
/** At this zoom and closer every node is labelled; further out, only hubs and what is lit. */
const LABEL_ALL_ZOOM = 0.8;
/** How many links make a node a hub, labelled at any zoom past the far one. */
const HUB_DEGREE = 3;
const LABEL_LENGTH = 28;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function fitted(
    points: ReadonlyMap<string, MemoryGraphPoint>,
    width: number,
    height: number,
): MemoryGraphView {
    const box = memoryGraphBounds(points.values());
    const spanX = Math.max(box.maxX - box.minX, 1);
    const spanY = Math.max(box.maxY - box.minY, 1);
    const k = clamp(
        Math.min((width - FIT_PADDING_X * 2) / spanX, (height - FIT_PADDING_Y * 2) / spanY),
        ZOOM_MIN,
        1.25,
    );
    return {
        k,
        x: Math.round(width / 2 - ((box.minX + box.maxX) / 2) * k),
        // The labels hang under the nodes: the drawing sits a little high.
        y: Math.round(height / 2 - ((box.minY + box.maxY) / 2) * k - 6),
    };
}

function zoomed(view: MemoryGraphView, factor: number, px: number, py: number): MemoryGraphView {
    const k = clamp(view.k * factor, ZOOM_MIN, ZOOM_MAX);
    const ratio = k / view.k;
    return { k, x: px - (px - view.x) * ratio, y: py - (py - view.y) * ratio };
}

function shortened(label: string): string {
    return label.length > LABEL_LENGTH ? `${label.slice(0, LABEL_LENGTH - 1).trimEnd()}…` : label;
}

/** A key that changes exactly when the layout's input does. */
function layoutKeyOf(input: MemoryGraphLayoutInput): string {
    return `${input.nodes.map((node) => `${node.id}\u0001${node.group ?? ""}`).join("\u0002")}\u0003${input.edges.map((edge) => `${edge.from}\u0001${edge.to}`).join("\u0002")}`;
}

/**
 * MemoryGraph — the team's memory as a calm force-directed drawing: each
 * entity a ring in its class's hue, labelled; each link a quiet line with an
 * arrowhead, named while either end is hovered or selected. Scroll or drag to
 * pan, pinch or ⌘-scroll to zoom. A graph that changes keeps every node it
 * already drew where it was: only new nodes find a place.
 */
export function MemoryGraph(props: MemoryGraphProps) {
    const markerId = useId();
    const input: MemoryGraphLayoutInput = {
        nodes: props.nodes.map((node) => ({ id: node.id, group: node.group })),
        edges: props.links,
    };
    const key = layoutKeyOf(input);
    const [layout, layoutSet] = useState(() => ({
        key,
        points: memoryGraphLayout(input, null),
    }));
    let points = layout.points;
    if (layout.key !== key) {
        // A changed graph: the nodes already drawn hold their places.
        points = memoryGraphLayout(input, layout.points);
        layoutSet({ key, points });
    }

    const [camera, cameraSet] = useState<MemoryGraphCamera>({ width: 0, height: 0, view: null });
    const [hovered, hoveredSet] = useState<string | null>(null);
    const [hoveredLink, hoveredLinkSet] = useState<string | null>(null);
    /** A glide to a selected node out of view: how far it starts from its rest, and which run it is. */
    const [glide, glideSet] = useState<{ dx: number; dy: number; run: number } | null>(null);
    const [seenSelected, seenSelectedSet] = useState(props.selectedId);
    const drag = useRef<{
        readonly pointerId: number;
        readonly startX: number;
        readonly startY: number;
        readonly view: MemoryGraphView;
        /** The node the press began on, which a click selects. */
        readonly node: string | null;
        moved: boolean;
    } | null>(null);

    const view = camera.view;
    if (seenSelected !== props.selectedId) {
        seenSelectedSet(props.selectedId);
        const point = props.selectedId === null ? undefined : points.get(props.selectedId);
        if (point && view) {
            const sx = point.x * view.k + view.x;
            const sy = point.y * view.k + view.y;
            const outside =
                sx < VIEW_MARGIN ||
                sy < VIEW_MARGIN ||
                sx > camera.width - VIEW_MARGIN ||
                sy > camera.height - VIEW_MARGIN;
            if (outside) {
                const next = {
                    k: view.k,
                    x: Math.round(camera.width / 2 - point.x * view.k),
                    y: Math.round(camera.height / 2 - point.y * view.k),
                };
                cameraSet({ ...camera, view: next });
                glideSet({ dx: view.x - next.x, dy: view.y - next.y, run: (glide?.run ?? 0) + 1 });
            }
        }
    }

    /** Measures the canvas; its first size fits the drawing to it. */
    const hostRef = (host: HTMLDivElement | null) => {
        if (!host) return;
        const observer = new ResizeObserver(() => {
            const width = host.clientWidth;
            const height = host.clientHeight;
            if (width === 0 || height === 0) return;
            cameraSet((current) => {
                if (current.width === width && current.height === height && current.view)
                    return current;
                // The drawing holds still while the canvas resizes, as when the
                // entity panel opens beside it: only the canvas's edge moves.
                return { width, height, view: current.view ?? fitted(points, width, height) };
            });
        });
        observer.observe(host);
        // Scroll pans, as a map does; a pinch or ⌘/Ctrl-scroll zooms about the pointer.
        const wheel = (event: WheelEvent) => {
            event.preventDefault();
            const rect = host.getBoundingClientRect();
            const px = event.clientX - rect.left;
            const py = event.clientY - rect.top;
            const pixels = event.deltaMode === 1 ? 16 : 1;
            glideSet(null);
            cameraSet((current) => {
                if (!current.view) return current;
                if (event.ctrlKey || event.metaKey)
                    return {
                        ...current,
                        view: zoomed(current.view, Math.exp(-event.deltaY * pixels * 0.01), px, py),
                    };
                return {
                    ...current,
                    view: {
                        ...current.view,
                        x: current.view.x - event.deltaX * pixels,
                        y: current.view.y - event.deltaY * pixels,
                    },
                };
            });
        };
        host.addEventListener("wheel", wheel, { passive: false });
        return () => {
            observer.disconnect();
            host.removeEventListener("wheel", wheel);
        };
    };

    const zoomBy = (factor: number) => {
        glideSet(null);
        cameraSet((current) =>
            current.view
                ? {
                      ...current,
                      view: zoomed(current.view, factor, current.width / 2, current.height / 2),
                  }
                : current,
        );
    };
    const fit = () => {
        glideSet(null);
        cameraSet((current) =>
            current.width > 0
                ? { ...current, view: fitted(points, current.width, current.height) }
                : current,
        );
    };

    const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
        if (event.button !== 0 || !view) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            view,
            node:
                (event.target as Element)
                    .closest("[data-memory-node]")
                    ?.getAttribute("data-memory-node") ?? null,
            moved: false,
        };
    };
    const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
        const held = drag.current;
        if (!held || held.pointerId !== event.pointerId) return;
        const dx = event.clientX - held.startX;
        const dy = event.clientY - held.startY;
        if (!held.moved && Math.hypot(dx, dy) < 3) return;
        held.moved = true;
        glideSet(null);
        cameraSet((current) => ({
            ...current,
            view: { k: held.view.k, x: held.view.x + dx, y: held.view.y + dy },
        }));
    };
    const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
        const held = drag.current;
        if (!held || held.pointerId !== event.pointerId) return;
        drag.current = null;
        if (held.moved) return;
        // A click, not a drag: on a node it selects the node, on the canvas nothing.
        props.onNodeSelect(held.node);
    };

    // What is lit: the hovered node, else the selected one, with everything linked to it.
    const degree = new Map<string, number>();
    const linked = new Map<string, Set<string>>();
    for (const link of props.links) {
        degree.set(link.from, (degree.get(link.from) ?? 0) + 1);
        degree.set(link.to, (degree.get(link.to) ?? 0) + 1);
        for (const [a, b] of [
            [link.from, link.to],
            [link.to, link.from],
        ] as const) {
            const set = linked.get(a);
            if (set) set.add(b);
            else linked.set(a, new Set([b]));
        }
    }
    const active = hovered ?? props.selectedId;
    const lit = active === null ? null : new Set([active, ...(linked.get(active) ?? [])]);

    // Links between one pair bow apart so each stays visible.
    const pairs = new Map<string, string[]>();
    for (const link of props.links) {
        const pair =
            link.from < link.to ? `${link.from}\u0001${link.to}` : `${link.to}\u0001${link.from}`;
        const list = pairs.get(pair);
        if (list) list.push(link.id);
        else pairs.set(pair, [link.id]);
    }

    const k = view?.k ?? 1;
    const scale = clamp(Math.sqrt(k), 0.6, 1.4);
    const radiusOf = (id: string) =>
        (5 + Math.min(7, Math.sqrt(degree.get(id) ?? 0) * 1.8)) * scale;
    const screen = (point: MemoryGraphPoint) =>
        view ? { x: point.x * view.k + view.x, y: point.y * view.k + view.y } : point;
    const labelAll = k >= LABEL_ALL_ZOOM;

    return (
        <div
            className={["happy-memory-graph", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="memory-graph"
            ref={hostRef}
            style={props.style}
        >
            <svg
                aria-label={props.labels.graph}
                className="happy-memory-graph__canvas"
                onPointerCancel={() => {
                    drag.current = null;
                }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                role="group"
            >
                <defs>
                    {(["rest", "lit"] as const).map((kind) => (
                        <marker
                            className={`happy-memory-graph__arrow happy-memory-graph__arrow--${kind}`}
                            id={`${markerId}-${kind}`}
                            key={kind}
                            markerHeight="6"
                            markerUnits="userSpaceOnUse"
                            markerWidth="6"
                            orient="auto"
                            refX="6"
                            refY="3"
                            viewBox="0 0 6 6"
                        >
                            <path d="M 0 0 L 6 3 L 0 6 z" />
                        </marker>
                    ))}
                </defs>
                {view ? (
                    <g
                        className="happy-memory-graph__world"
                        data-glide={glide ? String(glide.run % 2) : undefined}
                        onAnimationEnd={() => glideSet(null)}
                        style={
                            glide
                                ? ({
                                      "--happy-memory-glide-x": `${String(glide.dx)}px`,
                                      "--happy-memory-glide-y": `${String(glide.dy)}px`,
                                  } as CSSProperties)
                                : undefined
                        }
                    >
                        <g className="happy-memory-graph__links">
                            {props.links.map((link) => {
                                const from = points.get(link.from);
                                const to = points.get(link.to);
                                if (!from || !to) return null;
                                const a = screen(from);
                                const b = screen(to);
                                const dx = b.x - a.x;
                                const dy = b.y - a.y;
                                const length = Math.hypot(dx, dy);
                                if (length < 1) return null;
                                const ux = dx / length;
                                const uy = dy / length;
                                const pair =
                                    link.from < link.to
                                        ? `${link.from}\u0001${link.to}`
                                        : `${link.to}\u0001${link.from}`;
                                const siblings = pairs.get(pair) ?? [link.id];
                                const sign = link.from < link.to ? 1 : -1;
                                const bow =
                                    (siblings.indexOf(link.id) - (siblings.length - 1) / 2) *
                                    44 *
                                    sign;
                                const startR = radiusOf(link.from) + 2;
                                const endR = radiusOf(link.to) + 3;
                                const sx = a.x + ux * startR;
                                const sy = a.y + uy * startR;
                                const ex = b.x - ux * endR;
                                const ey = b.y - uy * endR;
                                const cx = (sx + ex) / 2 - uy * bow;
                                const cy = (sy + ey) / 2 + ux * bow;
                                const on =
                                    hoveredLink === link.id ||
                                    (active !== null &&
                                        (link.from === active || link.to === active));
                                const receded =
                                    !on &&
                                    ((lit !== null && hoveredLink === null) ||
                                        (props.focusIds !== null &&
                                            !(
                                                props.focusIds.has(link.from) &&
                                                props.focusIds.has(link.to)
                                            )));
                                const d =
                                    bow === 0
                                        ? `M ${String(sx)} ${String(sy)} L ${String(ex)} ${String(ey)}`
                                        : `M ${String(sx)} ${String(sy)} Q ${String(cx)} ${String(cy)} ${String(ex)} ${String(ey)}`;
                                // The label sits on the curve's middle: a quadratic's midpoint.
                                const mx = bow === 0 ? (sx + ex) / 2 : (sx + 2 * cx + ex) / 4;
                                const my = bow === 0 ? (sy + ey) / 2 : (sy + 2 * cy + ey) / 4;
                                return (
                                    <g
                                        className="happy-memory-graph__link"
                                        data-lit={on ? "" : undefined}
                                        data-receded={receded ? "" : undefined}
                                        key={link.id}
                                        onPointerEnter={() => hoveredLinkSet(link.id)}
                                        onPointerLeave={() =>
                                            hoveredLinkSet((current) =>
                                                current === link.id ? null : current,
                                            )
                                        }
                                    >
                                        <path className="happy-memory-graph__link-hit" d={d} />
                                        <path
                                            className="happy-memory-graph__link-line"
                                            d={d}
                                            markerEnd={`url(#${markerId}-${on ? "lit" : "rest"})`}
                                        />
                                        {on ? (
                                            <text
                                                className="happy-memory-graph__link-label"
                                                x={mx}
                                                y={my}
                                            >
                                                {shortened(link.label)}
                                            </text>
                                        ) : null}
                                    </g>
                                );
                            })}
                        </g>
                        <g className="happy-memory-graph__nodes">
                            {props.nodes.map((node) => {
                                const point = points.get(node.id);
                                if (!point) return null;
                                const at = screen(point);
                                const radius = radiusOf(node.id);
                                const selected = node.id === props.selectedId;
                                const isLit = lit?.has(node.id) ?? false;
                                const receded =
                                    (lit !== null && !isLit) ||
                                    (props.focusIds !== null && !props.focusIds.has(node.id));
                                const labelled =
                                    labelAll ||
                                    isLit ||
                                    ((degree.get(node.id) ?? 0) >= HUB_DEGREE && k >= 0.4) ||
                                    (props.focusIds?.has(node.id) ?? false);
                                return (
                                    <g
                                        aria-label={node.label}
                                        aria-pressed={selected}
                                        className="happy-memory-graph__node"
                                        data-lit={isLit ? "" : undefined}
                                        data-memory-node={node.id}
                                        data-muted={node.muted ? "" : undefined}
                                        data-receded={receded ? "" : undefined}
                                        data-selected={selected ? "" : undefined}
                                        data-tone={node.tone}
                                        key={node.id}
                                        onKeyDown={(event) => {
                                            if (event.key !== "Enter" && event.key !== " ") return;
                                            event.preventDefault();
                                            props.onNodeSelect(node.id);
                                        }}
                                        onPointerEnter={() => hoveredSet(node.id)}
                                        onPointerLeave={() =>
                                            hoveredSet((current) =>
                                                current === node.id ? null : current,
                                            )
                                        }
                                        role="button"
                                        tabIndex={0}
                                        transform={`translate(${String(at.x)} ${String(at.y)})`}
                                    >
                                        {selected ? (
                                            <circle
                                                className="happy-memory-graph__halo"
                                                r={radius + 5}
                                            />
                                        ) : null}
                                        <circle className="happy-memory-graph__dot" r={radius} />
                                        {labelled ? (
                                            <text
                                                className="happy-memory-graph__label"
                                                y={radius + 13}
                                            >
                                                {shortened(node.label)}
                                            </text>
                                        ) : null}
                                    </g>
                                );
                            })}
                        </g>
                    </g>
                ) : null}
            </svg>
            <div className="happy-memory-graph__controls" role="toolbar">
                <button
                    aria-label={props.labels.zoomIn}
                    className="happy-memory-graph__control"
                    onClick={() => zoomBy(1.25)}
                    title={props.labels.zoomIn}
                    type="button"
                >
                    <Icon name="plus" size={14} />
                </button>
                <button
                    aria-label={props.labels.zoomOut}
                    className="happy-memory-graph__control"
                    onClick={() => zoomBy(0.8)}
                    title={props.labels.zoomOut}
                    type="button"
                >
                    <Ionicon name="remove-outline" size={14} />
                </button>
                <button
                    aria-label={props.labels.fit}
                    className="happy-memory-graph__control"
                    onClick={fit}
                    title={props.labels.fit}
                    type="button"
                >
                    <Ionicon name="scan-outline" size={14} />
                </button>
            </div>
        </div>
    );
}
