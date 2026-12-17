import type {
    HappyAgentCanvasAnchor,
    HappyAgentCanvasArrowShape,
    HappyAgentCanvasRect,
    HappyAgentCanvasSide,
} from "happy-desktop-state";
import { CANVAS_GRID_UNIT } from "../../canvasGrid";

/** A point in canvas pixels at 100%. */
export interface CanvasPoint {
    readonly x: number;
    readonly y: number;
}

/** The outward direction of each side, along which an arrow leaves or arrives. */
const NORMALS: Readonly<Record<HappyAgentCanvasSide, CanvasPoint>> = {
    top: { x: 0, y: -1 },
    right: { x: 1, y: 0 },
    bottom: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
};

/** How far an elbow runs straight out of a side before it turns. */
const ELBOW_STUB = CANVAS_GRID_UNIT;

/**
 * Where an anchor stands, in canvas pixels: `index` units along its side
 * from the widget's top-left corner, on the card's edge.
 */
export function canvasAnchorPoint(rect: HappyAgentCanvasRect, anchor: HappyAgentCanvasAnchor) {
    const unit = CANVAS_GRID_UNIT;
    switch (anchor.side) {
        case "top":
            return { x: (rect.x + anchor.index) * unit, y: rect.y * unit };
        case "bottom":
            return { x: (rect.x + anchor.index) * unit, y: (rect.y + rect.h) * unit };
        case "left":
            return { x: rect.x * unit, y: (rect.y + anchor.index) * unit };
        case "right":
            return { x: (rect.x + rect.w) * unit, y: (rect.y + anchor.index) * unit };
    }
}

/** An arrow's route: its SVG path and the point its label sits on. */
export interface CanvasArrowRoute {
    readonly d: string;
    readonly middle: CanvasPoint;
}

const fmt = (value: number): string => String(Math.round(value * 100) / 100);
const at = (point: CanvasPoint): string => `${fmt(point.x)} ${fmt(point.y)}`;

/** The point halfway along a polyline, by length. */
function polylineMiddle(points: readonly CanvasPoint[]): CanvasPoint {
    const lengths = points
        .slice(1)
        .map((point, index) => Math.hypot(point.x - points[index]!.x, point.y - points[index]!.y));
    let rest = lengths.reduce((sum, length) => sum + length, 0) / 2;
    for (let index = 0; index < lengths.length; index += 1) {
        const length = lengths[index]!;
        if (rest <= length && length > 0) {
            const from = points[index]!;
            const to = points[index + 1]!;
            const t = rest / length;
            return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
        }
        rest -= length;
    }
    return points[points.length - 1]!;
}

/**
 * An orthogonal route that leaves `from` and arrives at `to` perpendicular
 * to their sides. It always has the same five points, so a route that moves
 * glides between them rather than jumping.
 */
function elbowPoints(
    from: CanvasPoint,
    fromSide: HappyAgentCanvasSide,
    to: CanvasPoint,
    toSide: HappyAgentCanvasSide,
): CanvasPoint[] {
    const out = NORMALS[fromSide];
    const into = NORMALS[toSide];
    const a = { x: from.x + out.x * ELBOW_STUB, y: from.y + out.y * ELBOW_STUB };
    const b = { x: to.x + into.x * ELBOW_STUB, y: to.y + into.y * ELBOW_STUB };
    const horizontalOut = out.x !== 0;
    const horizontalIn = into.x !== 0;
    let corners: [CanvasPoint, CanvasPoint];
    if (horizontalOut && horizontalIn) {
        const mx = (a.x + b.x) / 2;
        corners = [
            { x: mx, y: a.y },
            { x: mx, y: b.y },
        ];
    } else if (!horizontalOut && !horizontalIn) {
        const my = (a.y + b.y) / 2;
        corners = [
            { x: a.x, y: my },
            { x: b.x, y: my },
        ];
    } else if (horizontalOut) {
        const corner = { x: b.x, y: a.y };
        corners = [corner, corner];
    } else {
        const corner = { x: a.x, y: b.y };
        corners = [corner, corner];
    }
    return [from, a, ...corners, b, to];
}

/** The route of an arrow between two anchors, by its shape. */
export function canvasArrowRoute(
    shape: HappyAgentCanvasArrowShape,
    from: CanvasPoint,
    fromSide: HappyAgentCanvasSide,
    to: CanvasPoint,
    toSide: HappyAgentCanvasSide,
): CanvasArrowRoute {
    if (shape === "straight")
        return {
            d: `M ${at(from)} L ${at(to)}`,
            middle: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
        };
    if (shape === "curved") {
        const distance = Math.hypot(to.x - from.x, to.y - from.y);
        const reach = Math.min(Math.max(distance * 0.4, CANVAS_GRID_UNIT), CANVAS_GRID_UNIT * 8);
        const out = NORMALS[fromSide];
        const into = NORMALS[toSide];
        const c1 = { x: from.x + out.x * reach, y: from.y + out.y * reach };
        const c2 = { x: to.x + into.x * reach, y: to.y + into.y * reach };
        // A cubic's point at t = ½.
        const middle = {
            x: (from.x + 3 * c1.x + 3 * c2.x + to.x) / 8,
            y: (from.y + 3 * c1.y + 3 * c2.y + to.y) / 8,
        };
        return { d: `M ${at(from)} C ${at(c1)} ${at(c2)} ${at(to)}`, middle };
    }
    const points = elbowPoints(from, fromSide, to, toSide);
    return {
        d: `M ${points.map(at).join(" L ")}`,
        middle: polylineMiddle(points),
    };
}
