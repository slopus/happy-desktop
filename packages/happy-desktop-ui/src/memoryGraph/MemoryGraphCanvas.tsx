import { useCallback, useId, useLayoutEffect, useMemo, type ReactNode } from "react";
import type { IconName } from "../Icon";
import { IconTile, type IconTileTone } from "../IconTile";
import { Ionicon } from "../vectorIcons/VectorIcon";
import type { MemoryGraphLayout } from "./memoryGraphLayout";
import { memoryGraphViewCreate, type MemoryGraphView } from "./memoryGraphView";

/** One node as the canvas draws it. What it stands for is the owner's business. */
export interface MemoryGraphNode {
    readonly id: string;
    readonly label: string;
    readonly icon: IconName;
    readonly tone: IconTileTone;
    /** Nodes of one region gather together when nothing links them elsewhere. */
    readonly region: number;
    /** Drawn dimmed, in place. */
    readonly dimmed: boolean;
    /** A small figure after the label, such as how many fields the node carries. */
    readonly count: number;
    /** Laid out, so nothing moves when it is shown again, but not drawn. */
    readonly hidden: boolean;
}

export interface MemoryGraphEdge {
    readonly id: string;
    readonly sourceId: string;
    readonly targetId: string;
    readonly label: string;
    /** Drawn faintly and pulling weakly, for links that say where a node came from. */
    readonly quiet: boolean;
    /** Laid out but not drawn. */
    readonly hidden: boolean;
}

export interface MemoryGraphCanvasProps {
    readonly nodes: readonly MemoryGraphNode[];
    readonly edges: readonly MemoryGraphEdge[];
    readonly regionCount: number;
    readonly selectedId?: string;
    /** Told the node the person picked, or `undefined` when they clicked empty canvas. */
    readonly onSelect: (id: string | undefined) => void;
    /**
     * The layout to draw. The owner passes one to keep positions, and where
     * the person left nodes, across this canvas being unmounted and shown
     * again; without it the canvas keeps its own.
     */
    readonly layout?: MemoryGraphLayout;
    /** Holds the canvas on its settled frame, for fixtures and screenshots. */
    readonly still?: boolean;
    /**
     * Controls laid over the canvas's top edge, such as a legend. Fit-to-view
     * keeps the graph clear of them. Mark each with `data-memory-graph-controls`
     * so pressing it neither pans the canvas nor clears the selection.
     */
    readonly children?: ReactNode;
    readonly "aria-label": string;
}

const NODE_HEIGHT = 28;
/** What a node's box takes besides its label: padding, the tile, and the gap after it. */
const NODE_CHROME_WIDTH = 46;
const NODE_COUNT_WIDTH = 22;
const LABEL_MAX_CHARACTERS = 26;
const LABEL_CHARACTER_WIDTH = 6.4;
/** How weakly a quiet link pulls, beside a meaningful one. */
const QUIET_WEIGHT = 0.15;

/**
 * The width the layout reserves for a node, from its label's length rather
 * than from the DOM, so a layout does not depend on when a font finished
 * loading. Edges end at the measured box.
 */
function nodeHalfWidth(node: MemoryGraphNode): number {
    return (
        (NODE_CHROME_WIDTH +
            Math.min(node.label.length, LABEL_MAX_CHARACTERS) * LABEL_CHARACTER_WIDTH +
            (node.count > 0 ? NODE_COUNT_WIDTH : 0)) /
        2
    );
}

/**
 * A pannable, zoomable canvas of nodes and labelled edges with a live, stable
 * automatic layout. Nodes and edges are ordinary elements keyed by ID; where
 * they are is written by the view controller, frame by frame, without a
 * render.
 */
export function MemoryGraphCanvas(props: MemoryGraphCanvasProps) {
    const { nodes, edges, regionCount, selectedId, layout } = props;
    const still = props.still === true;
    const markerId = useId();
    // One controller for the canvas's life: it holds the camera and the frame
    // loop, which must survive every render. A different layout is a different canvas.
    const view = useMemo(() => memoryGraphViewCreate(layout), [layout]);
    // These three must keep one identity for the controller's life: a ref
    // callback that changed would detach the stage, and with it the pointer
    // listeners and the frame loop, on every render.
    const stageRef = useCallback(
        (element: HTMLDivElement | null) => view.stageAttach(element),
        [view],
    );
    const worldRef = useCallback(
        (element: HTMLDivElement | null) => view.worldAttach(element),
        [view],
    );
    const overlayRef = useCallback(
        (element: HTMLDivElement | null) => view.overlayAttach(element),
        [view],
    );

    // eslint-disable-next-line happy-react/no-layout-effect -- a new graph must reach the frame loop after its nodes are mounted and before paint, so an arriving node is never drawn at the origin; ref callbacks cannot observe a prop change, and the stage's ref cleanup stops the loop
    useLayoutEffect(() => {
        const shownIds = new Set<string>();
        for (const node of nodes) if (!node.hidden) shownIds.add(node.id);
        view.graphSet({
            nodes: nodes.map((node) => ({
                id: node.id,
                region: node.region,
                halfWidth: nodeHalfWidth(node),
                halfHeight: NODE_HEIGHT / 2,
            })),
            links: edges.map((edge) => ({
                id: edge.id,
                sourceId: edge.sourceId,
                targetId: edge.targetId,
                weight: edge.quiet ? QUIET_WEIGHT : 1,
            })),
            regionCount,
            shownIds,
            selectedId,
            still,
        });
    }, [view, nodes, edges, regionCount, selectedId, still]);

    const hiddenIds = new Set<string>();
    for (const node of nodes) if (node.hidden) hiddenIds.add(node.id);
    const drawnEdges = edges.filter(
        (edge) => !edge.hidden && !hiddenIds.has(edge.sourceId) && !hiddenIds.has(edge.targetId),
    );
    // With a node selected, it and what it links to stand out from the rest.
    const near = new Set<string>();
    if (selectedId !== undefined) {
        near.add(selectedId);
        for (const edge of drawnEdges) {
            if (edge.sourceId === selectedId) near.add(edge.targetId);
            if (edge.targetId === selectedId) near.add(edge.sourceId);
        }
    }
    // Edges between the same two nodes stack their labels instead of overprinting them.
    const lanes = new Map<string, number>();
    const laneOf = (edge: MemoryGraphEdge): number => {
        const pair =
            edge.sourceId < edge.targetId
                ? `${edge.sourceId}\n${edge.targetId}`
                : `${edge.targetId}\n${edge.sourceId}`;
        const lane = lanes.get(pair) ?? 0;
        lanes.set(pair, lane + 1);
        return lane;
    };

    return (
        <div
            aria-label={props["aria-label"]}
            className="happy-memory-graph"
            data-happy-desktop-ui="memory-graph"
            data-selecting={selectedId === undefined ? undefined : ""}
            onClick={(event) => {
                const target = event.target instanceof Element ? event.target : undefined;
                if (target?.closest("[data-memory-graph-node], [data-memory-graph-controls]"))
                    return;
                props.onSelect(undefined);
            }}
            onKeyDown={(event) => {
                // Escape lets go of the selection, as a click on empty canvas does.
                if (event.key === "Escape" && selectedId !== undefined) props.onSelect(undefined);
            }}
            ref={stageRef}
            role="group"
        >
            <div className="happy-memory-graph__world" ref={worldRef}>
                <svg aria-hidden="true" className="happy-memory-graph__edges">
                    <defs>
                        <marker
                            id={markerId}
                            markerHeight="7"
                            markerUnits="userSpaceOnUse"
                            markerWidth="7"
                            orient="auto"
                            refX="6"
                            refY="3.5"
                        >
                            <path d="M0.5 0.5 6.5 3.5 0.5 6.5Z" fill="context-stroke" />
                        </marker>
                    </defs>
                    {drawnEdges.map((edge) => (
                        <MemoryGraphEdgeView
                            edge={edge}
                            key={edge.id}
                            lane={laneOf(edge)}
                            markerId={markerId}
                            near={edge.sourceId === selectedId || edge.targetId === selectedId}
                            view={view}
                        />
                    ))}
                </svg>
                {nodes.map((node) =>
                    node.hidden ? null : (
                        <MemoryGraphNodeView
                            key={node.id}
                            near={near.has(node.id)}
                            node={node}
                            onSelect={props.onSelect}
                            selected={node.id === selectedId}
                            view={view}
                        />
                    ),
                )}
            </div>
            <div className="happy-memory-graph__zoom" data-memory-graph-controls="">
                <button
                    aria-label="Zoom out"
                    className="happy-memory-graph__zoom-button"
                    onClick={() => view.zoomBy(1 / 1.3)}
                    type="button"
                >
                    <Ionicon name="remove-outline" size={16} />
                </button>
                <button
                    aria-label="Zoom in"
                    className="happy-memory-graph__zoom-button"
                    onClick={() => view.zoomBy(1.3)}
                    type="button"
                >
                    <Ionicon name="add-outline" size={16} />
                </button>
                <button
                    aria-label="Fit to view"
                    className="happy-memory-graph__zoom-button"
                    onClick={() => view.fit()}
                    type="button"
                >
                    <Ionicon name="scan-outline" size={16} />
                </button>
            </div>
            <div className="happy-memory-graph__overlay" ref={overlayRef}>
                {props.children}
            </div>
        </div>
    );
}

function MemoryGraphNodeView(props: {
    readonly node: MemoryGraphNode;
    readonly selected: boolean;
    readonly near: boolean;
    readonly onSelect: (id: string) => void;
    readonly view: MemoryGraphView;
}) {
    const { node, view } = props;
    const id = node.id;
    return (
        <button
            aria-pressed={props.selected}
            className="happy-memory-graph__node"
            data-dimmed={node.dimmed ? "" : undefined}
            data-happy-desktop-ui="memory-graph-node"
            data-memory-graph-node={id}
            data-near={props.near ? "" : undefined}
            data-selected={props.selected ? "" : undefined}
            onClick={() => props.onSelect(id)}
            ref={(element) => (element ? view.nodeAttach(id, element) : undefined)}
            type="button"
        >
            <IconTile icon={node.icon} size="small" tone={node.tone} />
            <span className="happy-memory-graph__node-label">{node.label}</span>
            {node.count > 0 ? (
                <span className="happy-memory-graph__node-count">{node.count}</span>
            ) : null}
            <span aria-hidden="true" className="happy-memory-graph__node-pin" />
        </button>
    );
}

function MemoryGraphEdgeView(props: {
    readonly edge: MemoryGraphEdge;
    readonly lane: number;
    readonly near: boolean;
    readonly markerId: string;
    readonly view: MemoryGraphView;
}) {
    const { edge, lane, view } = props;
    const { id, sourceId, targetId } = edge;
    return (
        <g
            className="happy-memory-graph__edge"
            data-near={props.near ? "" : undefined}
            data-quiet={edge.quiet ? "" : undefined}
            ref={(element) =>
                element ? view.edgeAttach(id, { sourceId, targetId, lane }, element) : undefined
            }
        >
            <line markerEnd={`url(#${props.markerId})`} />
            <text textAnchor="middle">{edge.label}</text>
        </g>
    );
}
