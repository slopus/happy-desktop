/*
 * The memory graph's layout: a small force simulation written for stability
 * rather than for the prettiest single frame. It has no DOM and no clock; its
 * owner calls `tick` once per frame and reads positions back.
 *
 * What keeps it still:
 *
 * - Every starting position comes from the node's ID, never from randomness,
 *   and the first layout runs a fixed number of ticks. The same graph loaded
 *   twice lays out the same way.
 * - `graphSet` applies a new graph as a difference. Nodes that stay keep their
 *   positions and velocities; the simulation is warmed a little, never
 *   restarted. A change far away barely moves a node: each node's mobility
 *   falls off with its distance, in links, from what changed.
 * - A new node starts beside the nodes it links to, or in its region when it
 *   links to nothing yet, and is the one that does most of the moving.
 * - Removing a node warms the simulation least of all, so its neighbours relax
 *   a few pixels instead of the graph reflowing.
 * - A node the person dragged is pinned where they left it.
 */

export interface MemoryGraphLayoutNode {
    readonly id: string;
    /** Which region an unlinked node gathers in; nodes of one kind share one. */
    readonly region: number;
    /** Half the node's drawn box, for keeping boxes from overlapping. */
    readonly halfWidth: number;
    readonly halfHeight: number;
}

export interface MemoryGraphLayoutLink {
    readonly id: string;
    readonly sourceId: string;
    readonly targetId: string;
    /**
     * How strongly the link pulls its ends together, 1 for a meaningful link.
     * A quiet link (below 1) also rests longer, so what it joins is not drawn
     * into one knot.
     */
    readonly weight: number;
}

export interface MemoryGraphLayoutPoint {
    readonly x: number;
    readonly y: number;
}

export interface MemoryGraphLayoutBounds {
    readonly left: number;
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
}

export interface MemoryGraphLayout {
    /** Applies a graph as a difference from the one laid out now. */
    graphSet(
        nodes: readonly MemoryGraphLayoutNode[],
        links: readonly MemoryGraphLayoutLink[],
        regionCount: number,
    ): void;
    /** Advances one step. Returns whether anything may still move. */
    tick(): boolean;
    /** Runs until nothing moves, at most `maxTicks` steps. */
    settle(maxTicks?: number): void;
    /** Whether another `tick` may move something. */
    active(): boolean;
    position(id: string): MemoryGraphLayoutPoint | undefined;
    /** The box around the given nodes' drawn boxes; undefined when none is laid out. */
    bounds(ids: Iterable<string>): MemoryGraphLayoutBounds | undefined;
    /** Whether the person left this node somewhere. */
    pinned(id: string): boolean;
    /** Takes hold of a node: it follows `dragMove` and its neighbours follow it. */
    dragStart(id: string): void;
    dragMove(id: string, x: number, y: number): void;
    /** Lets go. The node stays pinned where it was left. */
    dragEnd(id: string): void;
    /** Returns a pinned node to the simulation. */
    pinRelease(id: string): void;
}

type Body = {
    readonly id: string;
    region: number;
    hw: number;
    hh: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    pinned: boolean;
    held: boolean;
    degree: number;
    /** How much of its velocity the node actually travels, 0 to 1. */
    mobility: number;
};

type Spring = {
    readonly id: string;
    readonly source: Body;
    readonly target: Body;
    readonly weight: number;
};

const ALPHA_MIN = 0.002;
const ALPHA_DECAY = 0.028;
const VELOCITY_DECAY = 0.58;
/** How warm the simulation gets for each kind of change; a first layout starts at 1. */
const REHEAT_NODE_ADDED = 0.16;
const REHEAT_LINK_CHANGED = 0.1;
const REHEAT_NODE_REMOVED = 0.015;
const REHEAT_DRAG = 0.14;
/**
 * The steps a first layout runs before it is shown: all of them for a graph
 * of a few hundred nodes, which then appears settled. A larger one runs as
 * many as this budget of node-steps allows and finishes on screen.
 */
const FIRST_LAYOUT_TICKS = 420;
const FIRST_LAYOUT_NODE_TICKS = 140_000;

const LINK_REST = 80;
const LINK_REST_QUIET = 1.7;
const REPULSION = 380;
const REPULSION_REACH = 440;
const BOX_GAP = 14;
const BOX_PUSH = 0.7;
const CENTER_PULL = 0.018;
const CENTER_PULL_EASES_BY = 150;
const REGION_PULL_UNLINKED = 0.07;
const REGION_PULL_LINKED = 0.005;
/** How far a region's centre sits from the middle, before the graph's size is added. */
const REGION_RADIUS = 150;
const REGION_RADIUS_PER_ROOT_NODE = 16;

/** How mobile a node is by its distance, in links, from the nearest change. */
const MOBILITY_BY_HOPS = [1, 0.45, 0.25] as const;
const MOBILITY_FAR = 0.08;

/** The grid's cell is as wide as repulsion reaches, so a node's partners are all in adjacent cells. */
const CELL = REPULSION_REACH;

function cellKey(column: number, row: number): number {
    return (column + 0x8000) * 0x10000 + (row + 0x8000);
}

/** FNV-1a, to a fraction in [0, 1): the only "randomness" the layout has. */
function fraction(text: string, salt: number): number {
    let hash = 0x811c9dc5 ^ salt;
    for (let index = 0; index < text.length; index += 1) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193);
    }
    hash ^= hash >>> 15;
    hash = Math.imul(hash, 0x2c1b3c6d);
    hash ^= hash >>> 12;
    return (hash >>> 0) / 0x100000000;
}

export function memoryGraphLayoutCreate(): MemoryGraphLayout {
    /** In a stable order: first layout by ID, later arrivals appended by ID. */
    let bodies: Body[] = [];
    const byId = new Map<string, Body>();
    let springs: Spring[] = [];
    let regionCount = 1;
    let alpha = 0;
    let dragging = 0;

    const regionCenter = (region: number): MemoryGraphLayoutPoint => {
        const radius = REGION_RADIUS + REGION_RADIUS_PER_ROOT_NODE * Math.sqrt(bodies.length);
        // The first region sits at the top, the rest follow clockwise.
        const angle = (region / Math.max(1, regionCount)) * Math.PI * 2 - Math.PI / 2;
        return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
    };

    const neighboursOf = (
        links: readonly Spring[],
    ): Map<Body, { body: Body; weight: number }[]> => {
        const neighbours = new Map<Body, { body: Body; weight: number }[]>();
        const add = (from: Body, to: Body, weight: number): void => {
            const list = neighbours.get(from);
            if (list) list.push({ body: to, weight });
            else neighbours.set(from, [{ body: to, weight }]);
        };
        for (const link of links) {
            add(link.source, link.target, link.weight);
            add(link.target, link.source, link.weight);
        }
        return neighbours;
    };

    /** A scattered start inside the node's region, for a node with nothing placed to sit beside. */
    const regionSeed = (body: Body): void => {
        const center = regionCenter(body.region);
        const angle = fraction(body.id, 1) * Math.PI * 2;
        const distance =
            30 + (100 + 14 * Math.sqrt(bodies.length)) * Math.sqrt(fraction(body.id, 2));
        body.x = center.x + Math.cos(angle) * distance;
        body.y = center.y + Math.sin(angle) * distance;
    };

    /**
     * A start beside the placed nodes this one links to: one rest length out
     * from their weighted middle, on the side facing away from the rest of
     * the graph, turned a little by its ID so siblings do not stack.
     */
    const neighbourSeed = (body: Body, placed: readonly { body: Body; weight: number }[]): void => {
        let x = 0;
        let y = 0;
        let total = 0;
        for (const { body: other, weight } of placed) {
            x += other.x * weight;
            y += other.y * weight;
            total += weight;
        }
        x /= total;
        y /= total;
        // Outward from the middle of everything laid out so far.
        let middleX = 0;
        let middleY = 0;
        let count = 0;
        for (const other of bodies) {
            if (other === body || Number.isNaN(other.x)) continue;
            middleX += other.x;
            middleY += other.y;
            count += 1;
        }
        const outward =
            count > 0 && (x !== middleX / count || y !== middleY / count)
                ? Math.atan2(y - middleY / count, x - middleX / count)
                : fraction(body.id, 3) * Math.PI * 2;
        const angle = outward + (fraction(body.id, 4) - 0.5) * 1.6;
        const distance = placed.length === 1 ? LINK_REST * 0.9 : 36 + 28 * fraction(body.id, 5);
        body.x = x + Math.cos(angle) * distance;
        body.y = y + Math.sin(angle) * distance;
    };

    const cells = new Map<number, number[]>();

    /** Two nodes push each other apart, and harder while their boxes overlap. */
    const pair = (a: Body, b: Body, first: number, second: number): void => {
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        if (dx === 0 && dy === 0) {
            // Two nodes on one point part along a direction their order decides.
            dx = 0.01 * (((first + second) % 3) - 1 || 1);
            dy = 0.01;
        }
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX < REPULSION_REACH && absY < REPULSION_REACH) {
            const squared = Math.max(dx * dx + dy * dy, 400);
            const push = (REPULSION * alpha) / squared;
            a.vx -= dx * push;
            a.vy -= dy * push;
            b.vx += dx * push;
            b.vy += dy * push;
        }
        // Boxes, not circles: a row of wide labels may sit close above one another.
        const overlapX = a.hw + b.hw + BOX_GAP - absX;
        const overlapY = a.hh + b.hh + BOX_GAP - absY;
        if (overlapX > 0 && overlapY > 0) {
            if (overlapX < overlapY) {
                const push = overlapX * BOX_PUSH * (dx < 0 ? -1 : 1);
                a.vx -= push;
                b.vx += push;
            } else {
                const push = overlapY * BOX_PUSH * (dy < 0 ? -1 : 1);
                a.vy -= push;
                b.vy += push;
            }
        }
    };

    const step = (): void => {
        alpha += ((dragging > 0 ? REHEAT_DRAG : 0) - alpha) * ALPHA_DECAY;

        for (const spring of springs) {
            const { source, target } = spring;
            let dx = target.x + target.vx - source.x - source.vx;
            let dy = target.y + target.vy - source.y - source.vy;
            if (dx === 0 && dy === 0) dx = 0.01;
            const length = Math.hypot(dx, dy);
            const rest =
                (LINK_REST + (source.hw + target.hw) * 0.45) *
                (spring.weight < 1 ? LINK_REST_QUIET : 1);
            const strength = spring.weight / Math.min(source.degree, target.degree);
            const pull = ((length - rest) / length) * alpha * strength;
            dx *= pull;
            dy *= pull;
            const bias = source.degree / (source.degree + target.degree);
            target.vx -= dx * bias;
            target.vy -= dy * bias;
            source.vx += dx * (1 - bias);
            source.vy += dy * (1 - bias);
        }

        // Repulsion and box overlap reach only so far, so each node is paired
        // with those in its own and the eight surrounding cells of a grid as
        // wide as that reach, not with every other node.
        cells.clear();
        for (let index = 0; index < bodies.length; index += 1) {
            const body = bodies[index]!;
            const key = cellKey(Math.floor(body.x / CELL), Math.floor(body.y / CELL));
            const cell = cells.get(key);
            if (cell) cell.push(index);
            else cells.set(key, [index]);
        }
        for (let first = 0; first < bodies.length; first += 1) {
            const a = bodies[first]!;
            const column = Math.floor(a.x / CELL);
            const row = Math.floor(a.y / CELL);
            for (let across = -1; across <= 1; across += 1)
                for (let down = -1; down <= 1; down += 1) {
                    const cell = cells.get(cellKey(column + across, row + down));
                    if (!cell) continue;
                    // Each pair once: the later node of the two is the one visited here.
                    for (const second of cell)
                        if (second > first) pair(a, bodies[second]!, first, second);
                }
        }

        // The pull to the middle is per pixel of distance, so it eases as the
        // graph grows; otherwise a large graph is squeezed tighter than its boxes.
        const eased = alpha / (1 + bodies.length / CENTER_PULL_EASES_BY);
        const inward = CENTER_PULL * eased;
        for (const body of bodies) {
            const center = regionCenter(body.region);
            const region =
                body.degree === 0 ? REGION_PULL_UNLINKED * alpha : REGION_PULL_LINKED * eased;
            body.vx += (center.x - body.x) * region - body.x * inward;
            body.vy += (center.y - body.y) * region - body.y * inward;
        }

        for (const body of bodies) {
            if (body.pinned || body.held) {
                body.vx = 0;
                body.vy = 0;
                continue;
            }
            body.vx *= VELOCITY_DECAY;
            body.vy *= VELOCITY_DECAY;
            body.x += body.vx * body.mobility;
            body.y += body.vy * body.mobility;
        }
    };

    const active = (): boolean => alpha >= ALPHA_MIN || dragging > 0;

    /**
     * Sets each node's mobility by its distance, in links, from the nearest
     * changed node. `free` are the changed nodes that move fully: an arrival
     * finding its place, or the node being dragged. A node already placed
     * that only gained or lost a link moves at the first hop's pace.
     */
    const mobilitySpread = (changed: ReadonlySet<Body>, free: ReadonlySet<Body>): void => {
        const neighbours = neighboursOf(springs);
        const hops = new Map<Body, number>();
        let frontier = [...changed];
        for (const body of frontier) hops.set(body, 0);
        for (let hop = 1; hop < MOBILITY_BY_HOPS.length && frontier.length > 0; hop += 1) {
            const next: Body[] = [];
            for (const body of frontier)
                for (const { body: other } of neighbours.get(body) ?? []) {
                    if (hops.has(other)) continue;
                    hops.set(other, hop);
                    next.push(other);
                }
            frontier = next;
        }
        for (const body of bodies) {
            const hop = hops.get(body);
            body.mobility =
                hop === undefined
                    ? MOBILITY_FAR
                    : MOBILITY_BY_HOPS[hop === 0 && !free.has(body) ? 1 : hop]!;
        }
    };

    return {
        graphSet(nodes, links, regions) {
            const first = bodies.length === 0;
            regionCount = regions;
            const wanted = new Map(nodes.map((node) => [node.id, node]));
            const changed = new Set<Body>();
            let removed = false;

            // Whoever links to a node that leaves is where the change is felt.
            const leaving = new Set<Body>();
            for (const body of bodies) if (!wanted.has(body.id)) leaving.add(body);
            if (leaving.size > 0) {
                removed = true;
                for (const spring of springs) {
                    if (leaving.has(spring.source) && !leaving.has(spring.target))
                        changed.add(spring.target);
                    if (leaving.has(spring.target) && !leaving.has(spring.source))
                        changed.add(spring.source);
                }
                bodies = bodies.filter((body) => !leaving.has(body));
                for (const body of leaving) {
                    byId.delete(body.id);
                    if (body.held) dragging -= 1;
                }
            }

            let resized = false;
            for (const body of bodies) {
                const node = wanted.get(body.id)!;
                if (body.hw !== node.halfWidth || body.hh !== node.halfHeight) resized = true;
                body.hw = node.halfWidth;
                body.hh = node.halfHeight;
                body.region = node.region;
            }

            const arrivals: Body[] = [];
            for (const node of nodes) {
                if (byId.has(node.id)) continue;
                const body: Body = {
                    id: node.id,
                    region: node.region,
                    hw: node.halfWidth,
                    hh: node.halfHeight,
                    x: Number.NaN,
                    y: Number.NaN,
                    vx: 0,
                    vy: 0,
                    pinned: false,
                    held: false,
                    degree: 0,
                    mobility: 1,
                };
                byId.set(node.id, body);
                arrivals.push(body);
            }
            arrivals.sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
            bodies.push(...arrivals);

            const before = new Map(springs.map((spring) => [spring.id, spring]));
            const next: Spring[] = [];
            const seen = new Set<string>();
            let linksChanged = false;
            for (const link of links) {
                const source = byId.get(link.sourceId);
                const target = byId.get(link.targetId);
                if (!source || !target || source === target || seen.has(link.id)) continue;
                seen.add(link.id);
                const kept = before.get(link.id);
                if (
                    kept &&
                    kept.source === source &&
                    kept.target === target &&
                    kept.weight === link.weight
                ) {
                    next.push(kept);
                    continue;
                }
                next.push({ id: link.id, source, target, weight: link.weight });
                linksChanged = true;
                changed.add(source);
                changed.add(target);
            }
            for (const spring of springs) {
                if (seen.has(spring.id)) continue;
                if (leaving.has(spring.source) || leaving.has(spring.target)) continue;
                linksChanged = true;
                changed.add(spring.source);
                changed.add(spring.target);
            }
            next.sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
            springs = next;

            for (const body of bodies) body.degree = 0;
            for (const spring of springs) {
                spring.source.degree += 1;
                spring.target.degree += 1;
            }

            // Arrivals that link to something placed start beside it, in waves,
            // so a node linked only to another arrival still starts beside that one.
            // A first layout is seeded the same way: the best-connected node goes
            // in the middle and the rest arrive around what they link to, which
            // starts the simulation close to untangled.
            const neighbours = neighboursOf(springs);
            let waiting = arrivals;
            if (first) {
                waiting = [...arrivals].sort(
                    (left, right) => right.degree - left.degree || (left.id < right.id ? -1 : 1),
                );
                const root = waiting[0];
                if (root && root.degree > 0) {
                    root.x = 0;
                    root.y = 0;
                    waiting = waiting.slice(1);
                }
            }
            while (waiting.length > 0) {
                const later: Body[] = [];
                let seeded = false;
                for (const body of waiting) {
                    const placed = (neighbours.get(body) ?? []).filter(
                        (neighbour) => !Number.isNaN(neighbour.body.x),
                    );
                    // One at a time on a first layout, so each node sees those before it.
                    if (placed.length === 0 || (first && seeded)) later.push(body);
                    else {
                        neighbourSeed(body, placed);
                        seeded = true;
                    }
                }
                if (later.length === waiting.length) {
                    // What is left links to nothing placed: the best-connected of
                    // it starts in its region, and the rest may arrive around that.
                    const [next, ...rest] = later;
                    if (!next || next.degree === 0 || !first) break;
                    regionSeed(next);
                    waiting = rest;
                    continue;
                }
                waiting = later;
            }
            for (const body of waiting) regionSeed(body);
            for (const body of arrivals) changed.add(body);

            if (first) {
                if (bodies.length === 0) return;
                for (const body of bodies) body.mobility = 1;
                alpha = 1;
                const ticks = Math.min(
                    FIRST_LAYOUT_TICKS,
                    Math.floor(FIRST_LAYOUT_NODE_TICKS / bodies.length),
                );
                for (let tick = 0; tick < ticks && active(); tick += 1) step();
                if (ticks === FIRST_LAYOUT_TICKS) alpha = 0;
                return;
            }
            const heat =
                arrivals.length > 0
                    ? REHEAT_NODE_ADDED
                    : linksChanged
                      ? REHEAT_LINK_CHANGED
                      : removed || resized
                        ? REHEAT_NODE_REMOVED
                        : 0;
            if (heat === 0) return;
            mobilitySpread(changed, new Set(arrivals));
            alpha = Math.max(alpha, heat);
        },
        tick() {
            if (!active()) return false;
            step();
            return active();
        },
        settle(maxTicks = 600) {
            for (let tick = 0; tick < maxTicks && active() && dragging === 0; tick += 1) step();
        },
        active,
        position(id) {
            const body = byId.get(id);
            return body ? { x: body.x, y: body.y } : undefined;
        },
        bounds(ids) {
            let left = Infinity;
            let top = Infinity;
            let right = -Infinity;
            let bottom = -Infinity;
            for (const id of ids) {
                const body = byId.get(id);
                if (!body) continue;
                left = Math.min(left, body.x - body.hw);
                right = Math.max(right, body.x + body.hw);
                top = Math.min(top, body.y - body.hh);
                bottom = Math.max(bottom, body.y + body.hh);
            }
            return left === Infinity ? undefined : { left, top, right, bottom };
        },
        pinned: (id) => byId.get(id)?.pinned === true,
        dragStart(id) {
            const body = byId.get(id);
            if (!body || body.held) return;
            body.held = true;
            dragging += 1;
            // What it links to follows it; the far side of the graph barely stirs.
            mobilitySpread(new Set([body]), new Set([body]));
            alpha = Math.max(alpha, REHEAT_DRAG * 0.5);
        },
        dragMove(id, x, y) {
            const body = byId.get(id);
            if (!body?.held) return;
            body.x = x;
            body.y = y;
        },
        dragEnd(id) {
            const body = byId.get(id);
            if (!body?.held) return;
            body.held = false;
            body.pinned = true;
            dragging -= 1;
        },
        pinRelease(id) {
            const body = byId.get(id);
            if (!body?.pinned) return;
            body.pinned = false;
            mobilitySpread(new Set([body]), new Set([body]));
            alpha = Math.max(alpha, REHEAT_LINK_CHANGED);
        },
    };
}
