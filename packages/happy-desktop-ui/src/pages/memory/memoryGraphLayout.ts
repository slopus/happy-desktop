import { memoryHash } from "./memoryPresentation";

export interface MemoryGraphPoint {
    readonly x: number;
    readonly y: number;
}

export interface MemoryGraphLayoutInput {
    /** Each node with the group it is drawn near, such as its class; `null` for none. */
    readonly nodes: readonly { readonly id: string; readonly group: string | null }[];
    readonly edges: readonly { readonly from: string; readonly to: string }[];
}

/** How far apart two linked nodes rest: room for a label under each. */
const LINK_LENGTH = 120;
/** Nodes further apart than this do not push each other; also the grid's cell. */
const REACH = 220;
const REPULSION = 9_000;
const SPRING = 0.04;
/** How strongly a node is drawn to the middle of its group, and of the whole drawing. */
const COHESION = 0.01;
const GRAVITY = 0.005;
/**
 * The drawing is pulled in less across than down, so it rests wider than tall,
 * as the canvas it is drawn on is.
 */
const GRAVITY_ACROSS = 0.55;
/** How much nearer a neighbour across counts than one above or below, for the labels' width. */
const LABEL_ASPECT = 0.6;
/** The golden angle, for the sunflower nodes start on. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/**
 * Lays the graph out with a few hundred steps of a force simulation: linked
 * nodes pulled to one length, every node pushing its near neighbours away, each
 * drawn a little to its group and to the middle. Deterministic: the same input
 * always rests in the same place, so a fixture or a screenshot is stable.
 *
 * With `previous`, every node it places keeps its place exactly; only the new
 * ones are simulated, starting beside a placed neighbour or past the drawing's
 * edge. A graph that changes never moves what the reader was looking at.
 */
export function memoryGraphLayout(
    input: MemoryGraphLayoutInput,
    previous: ReadonlyMap<string, MemoryGraphPoint> | null,
): ReadonlyMap<string, MemoryGraphPoint> {
    const count = input.nodes.length;
    const index = new Map(input.nodes.map((node, at) => [node.id, at]));
    const xs = new Float64Array(count);
    const ys = new Float64Array(count);
    const fixed = new Uint8Array(count);
    const placed = new Uint8Array(count);
    const neighbours: number[][] = input.nodes.map(() => []);
    const edges: (readonly [number, number])[] = [];
    for (const edge of input.edges) {
        const from = index.get(edge.from);
        const to = index.get(edge.to);
        if (from === undefined || to === undefined || from === to) continue;
        edges.push([from, to]);
        neighbours[from]?.push(to);
        neighbours[to]?.push(from);
    }

    let free = 0;
    let extent = 0;
    input.nodes.forEach((node, at) => {
        const held = previous?.get(node.id);
        if (held) {
            xs[at] = held.x;
            ys[at] = held.y;
            fixed[at] = 1;
            placed[at] = 1;
            extent = Math.max(extent, Math.hypot(held.x, held.y));
        } else free += 1;
    });
    if (free === 0) return previous ?? new Map();

    // New nodes start beside a placed neighbour, or on a sunflower past the drawing.
    let spiral = previous && previous.size > 0 ? Math.ceil((extent / 34) ** 2) : 0;
    for (let pass = 0; pass < 2; pass += 1)
        input.nodes.forEach((node, at) => {
            if (placed[at]) return;
            const beside = neighbours[at]?.find((other) => placed[other]);
            if (beside === undefined && pass === 0) return;
            const angle = ((memoryHash(node.id) % 360) / 180) * Math.PI;
            if (beside !== undefined) {
                xs[at] = (xs[beside] ?? 0) + Math.cos(angle) * LINK_LENGTH * 0.6;
                ys[at] = (ys[beside] ?? 0) + Math.sin(angle) * LINK_LENGTH * 0.6;
            } else {
                const radius = 34 * Math.sqrt(spiral + 0.5);
                xs[at] = Math.cos(spiral * GOLDEN) * radius * 1.4;
                ys[at] = Math.sin(spiral * GOLDEN) * radius;
                spiral += 1;
            }
            placed[at] = 1;
        });

    const groups = new Map<string, number[]>();
    input.nodes.forEach((node, at) => {
        if (node.group === null) return;
        const members = groups.get(node.group);
        if (members) members.push(at);
        else groups.set(node.group, [at]);
    });

    const steps = previous && previous.size > 0 ? 160 : 320;
    const vx = new Float64Array(count);
    const vy = new Float64Array(count);
    const fx = new Float64Array(count);
    const fy = new Float64Array(count);
    const cells = new Map<string, number[]>();
    const cellOf = (at: number) =>
        `${String(Math.floor((xs[at] ?? 0) / REACH))},${String(Math.floor((ys[at] ?? 0) / REACH))}`;

    for (let step = 0; step < steps; step += 1) {
        const alpha = 1 - step / steps;
        fx.fill(0);
        fy.fill(0);

        // Near neighbours push apart, found through a grid as wide as their reach.
        cells.clear();
        for (let at = 0; at < count; at += 1) {
            const key = cellOf(at);
            const cell = cells.get(key);
            if (cell) cell.push(at);
            else cells.set(key, [at]);
        }
        for (let at = 0; at < count; at += 1) {
            const cx = Math.floor((xs[at] ?? 0) / REACH);
            const cy = Math.floor((ys[at] ?? 0) / REACH);
            for (let dx = -1; dx <= 1; dx += 1)
                for (let dy = -1; dy <= 1; dy += 1) {
                    const cell = cells.get(`${String(cx + dx)},${String(cy + dy)}`);
                    if (!cell) continue;
                    for (const other of cell) {
                        if (other <= at) continue;
                        let ddx = (xs[at] ?? 0) - (xs[other] ?? 0);
                        let ddy = (ys[at] ?? 0) - (ys[other] ?? 0);
                        // Labels are wide: side by side, two nodes are nearer than they look.
                        let distance = Math.hypot(ddx * LABEL_ASPECT, ddy);
                        if (distance >= REACH) continue;
                        if (distance < 0.01) {
                            // Two on one spot part along an angle of their own.
                            const angle = ((at * 7 + other * 13) % 360) * (Math.PI / 180);
                            ddx = Math.cos(angle);
                            ddy = Math.sin(angle);
                            distance = 1;
                        }
                        const force = Math.min(REPULSION / (distance * distance), 12);
                        const ux = ddx / distance;
                        const uy = ddy / distance;
                        fx[at] = (fx[at] ?? 0) + ux * force;
                        fy[at] = (fy[at] ?? 0) + uy * force;
                        fx[other] = (fx[other] ?? 0) - ux * force;
                        fy[other] = (fy[other] ?? 0) - uy * force;
                    }
                }
        }

        for (const [from, to] of edges) {
            const ddx = (xs[to] ?? 0) - (xs[from] ?? 0);
            const ddy = (ys[to] ?? 0) - (ys[from] ?? 0);
            const distance = Math.max(Math.hypot(ddx, ddy), 0.01);
            const force = (distance - LINK_LENGTH) * SPRING;
            const ux = ddx / distance;
            const uy = ddy / distance;
            fx[from] = (fx[from] ?? 0) + ux * force;
            fy[from] = (fy[from] ?? 0) + uy * force;
            fx[to] = (fx[to] ?? 0) - ux * force;
            fy[to] = (fy[to] ?? 0) - uy * force;
        }

        for (const members of groups.values()) {
            if (members.length < 2) continue;
            let mx = 0;
            let my = 0;
            for (const at of members) {
                mx += xs[at] ?? 0;
                my += ys[at] ?? 0;
            }
            mx /= members.length;
            my /= members.length;
            for (const at of members) {
                fx[at] = (fx[at] ?? 0) + (mx - (xs[at] ?? 0)) * COHESION;
                fy[at] = (fy[at] ?? 0) + (my - (ys[at] ?? 0)) * COHESION;
            }
        }

        for (let at = 0; at < count; at += 1) {
            if (fixed[at]) continue;
            fx[at] = (fx[at] ?? 0) - (xs[at] ?? 0) * GRAVITY * GRAVITY_ACROSS;
            fy[at] = (fy[at] ?? 0) - (ys[at] ?? 0) * GRAVITY;
            vx[at] = ((vx[at] ?? 0) + (fx[at] ?? 0)) * 0.6;
            vy[at] = ((vy[at] ?? 0) + (fy[at] ?? 0)) * 0.6;
            const speed = Math.hypot(vx[at] ?? 0, vy[at] ?? 0);
            const limit = 24 * alpha + 0.5;
            const scale = speed > limit ? limit / speed : 1;
            xs[at] = (xs[at] ?? 0) + (vx[at] ?? 0) * scale * alpha;
            ys[at] = (ys[at] ?? 0) + (vy[at] ?? 0) * scale * alpha;
        }
    }

    const out = new Map<string, MemoryGraphPoint>();
    input.nodes.forEach((node, at) => {
        const held = fixed[at] ? previous?.get(node.id) : undefined;
        // Whole pixels, so a node's ring lands on the pixel grid.
        out.set(node.id, held ?? { x: Math.round(xs[at] ?? 0), y: Math.round(ys[at] ?? 0) });
    });
    return out;
}

/** The box the points span, or a unit box around the origin for none. */
export function memoryGraphBounds(points: Iterable<MemoryGraphPoint>): {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
} {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const point of points) {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
    }
    if (minX === Infinity) return { minX: -1, minY: -1, maxX: 1, maxY: 1 };
    return { minX, minY, maxX, maxY };
}
