import {
    composite,
    contrastRatio,
    contrastRequirement,
    hexFormat,
    levelsFailed,
    luminance,
    SEPARATOR,
    textLarge,
    type ContrastCheck,
    type ContrastLevel,
    type ContrastRequirement,
    type Rgb,
    type Rgba,
} from "./contrast";

/**
 * The contrast audit: every element a screen draws, measured against what it
 * is actually drawn on.
 *
 * The harness collects its elements from the page (`src/app/contrastCollect.ts`)
 * with their computed colours, and renders each screen twice: as it is
 * (`shown`) and with every text and icon hidden (`ground`). The native audit
 * reads its elements from the apps' view and layout dumps and has only the
 * screenshot, so it finds the ink and the ground in the same pixels. The
 * measuring below is the same for both.
 */
export type Rect = {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
};

export type AuditKind = "text" | "icon" | "control" | "indicator" | "panel";

/** One element a screen draws. Rects are in CSS pixels (points, dp) from the screen's corner. */
export type AuditElement = {
    readonly kind: AuditKind | "divider" | "floor";
    /** The words it shows, or what it is ("search button", "menu"). */
    readonly label: string;
    /** Where it sits, readable: `Sidebar › row › title`. */
    readonly path: string;
    readonly box: Rect;
    /** Where its ink is: the text's lines, else the box. */
    readonly rects: readonly Rect[];
    /** Text and icons: the ink's colour with every opacity above it applied. Unknown natively. */
    readonly ink?: Rgba;
    /** Its own fill, when it has one. */
    readonly fill?: Rgba;
    readonly fontSize?: number;
    readonly fontWeight?: number;
    /** The theme roles and app tokens that painted the ink, and the fill. */
    readonly inkPaint: readonly string[];
    readonly fillPaint: readonly string[];
};

/** A screenshot's pixels, RGBA, at `scale` device pixels per CSS pixel. */
export type Raster = {
    readonly width: number;
    readonly height: number;
    readonly data: Uint8Array;
    readonly scale: number;
};

export type AuditResult = {
    readonly kind: AuditKind;
    readonly check: ContrastCheck;
    readonly label: string;
    readonly path: string;
    readonly box: Rect;
    /** Text only: what it says. */
    readonly text?: string;
    readonly large?: boolean;
    /** Text and icons: the ink; panels and controls: their fill. */
    readonly foreground: string;
    /** What it is measured against: the worst pixel under the text, or the surroundings. */
    readonly background: string;
    readonly ratio: number;
    readonly required: ContrastRequirement;
    /** The levels it falls short of. */
    readonly failed: readonly ContrastLevel[];
    /** Panels: a divider or border at 3:1 or more separates it, so it passes however close the colours are. */
    readonly separated?: boolean;
    readonly foregroundPaint: readonly string[];
    readonly backgroundPaint: readonly string[];
};

/** A control under this against its surroundings, with no edge either, draws no boundary at all. */
const BORDERLESS = 1.02;

/** At least this share of the pixels under a text is as bad as its reported ground: the worst case, less stray edges. */
const WORST_SHARE = 0.02;

function pixelAt(raster: Raster, x: number, y: number): Rgb {
    const at = (y * raster.width + x) * 4;
    return [raster.data[at]!, raster.data[at + 1]!, raster.data[at + 2]!];
}

/** Device pixels whose centres fall in any of `rects`, each once. */
function pixelsIn(raster: Raster, rects: readonly Rect[]): [number, number][] {
    const seen = new Set<number>();
    const points: [number, number][] = [];
    for (const rect of rects) {
        const left = Math.max(0, Math.round(rect.x * raster.scale));
        const top = Math.max(0, Math.round(rect.y * raster.scale));
        const right = Math.min(raster.width, Math.round((rect.x + rect.w) * raster.scale));
        const bottom = Math.min(raster.height, Math.round((rect.y + rect.h) * raster.scale));
        for (let y = top; y < bottom; y++)
            for (let x = left; x < right; x++) {
                const key = y * raster.width + x;
                if (seen.has(key)) continue;
                seen.add(key);
                points.push([x, y]);
            }
    }
    return points;
}

/** The most common colour, near-equal colours counted together; its mean. */
function dominant(raster: Raster, points: readonly [number, number][]): Rgb | undefined {
    if (points.length === 0) return undefined;
    const buckets = new Map<number, { count: number; sum: [number, number, number] }>();
    for (const [x, y] of points) {
        const [red, green, blue] = pixelAt(raster, x, y);
        const key = ((red >> 3) << 10) | ((green >> 3) << 5) | (blue >> 3);
        const bucket = buckets.get(key) ?? { count: 0, sum: [0, 0, 0] };
        bucket.count++;
        bucket.sum[0] += red;
        bucket.sum[1] += green;
        bucket.sum[2] += blue;
        buckets.set(key, bucket);
    }
    let best: { count: number; sum: [number, number, number] } | undefined;
    for (const bucket of buckets.values()) if (!best || bucket.count > best.count) best = bucket;
    return best && [best.sum[0] / best.count, best.sum[1] / best.count, best.sum[2] / best.count];
}

/** The rects grown (positive) or shrunk (negative) by `by` CSS pixels on every side. */
function grow(rect: Rect, by: number): Rect {
    return { x: rect.x - by, y: rect.y - by, w: rect.w + by * 2, h: rect.h + by * 2 };
}

/** The pixels between `inner` and `inner` grown by `width`: what is around it. */
function ringPixels(raster: Raster, inner: Rect, gap: number, width: number) {
    const near = grow(inner, gap);
    const far = grow(inner, gap + width);
    const nearPoints = new Set(pixelsIn(raster, [near]).map(([x, y]) => y * raster.width + x));
    return pixelsIn(raster, [far]).filter(([x, y]) => !nearPoints.has(y * raster.width + x));
}

/** A box's fill: what most of its inside shows, away from the rounded corners and from what is drawn over it. */
function fillOf(raster: Raster, box: Rect, over: readonly Rect[]): Rgb | undefined {
    const inset = Math.min(box.w, box.h) * 0.25;
    const points = pixelsIn(raster, [grow(box, -inset)]);
    const covered = new Set(pixelsIn(raster, over).map(([x, y]) => y * raster.width + x));
    const free = points.filter(([x, y]) => !covered.has(y * raster.width + x));
    return dominant(raster, free.length > points.length * 0.1 ? free : points);
}

/** What is around a box: the commonest colour 1–4 px outside it. */
function surroundingsOf(raster: Raster, box: Rect): Rgb | undefined {
    return dominant(raster, ringPixels(raster, box, 1, 3));
}

/**
 * Every colour that holds at least a tenth of the ring around a box: what an
 * indicator is next to (a switch's thumb lies on its track and on the card).
 */
function neighboursOf(raster: Raster, box: Rect): Rgb[] {
    const ring = ringPixels(raster, box, 1, 3);
    const colors: Rgb[] = [];
    let rest = ring;
    while (rest.length >= ring.length / 10) {
        const color = dominant(raster, rest);
        if (!color) break;
        const remaining = rest.filter(
            ([x, y]) => contrastRatio(pixelAt(raster, x, y), color) > 1.05,
        );
        if (rest.length - remaining.length < ring.length / 10) break;
        colors.push(color);
        rest = remaining;
    }
    return colors;
}

/**
 * Each side's strongest line, along its middle half, just inside and just
 * outside the edge: a border, a rim or a divider, against `against`. Top,
 * right, bottom, left.
 */
function edgeStrengths(raster: Raster, box: Rect, against: readonly Rgb[]): number[] {
    const band = 2 / raster.scale;
    const midX = box.x + box.w / 4;
    const midY = box.y + box.h / 4;
    const sides: Rect[][] = [[], [], [], []];
    for (const offset of [0, -band]) {
        sides[0]!.push({ x: midX, y: box.y + offset, w: box.w / 2, h: band });
        sides[1]!.push({ x: box.x + box.w - band - offset, y: midY, w: band, h: box.h / 2 });
        sides[2]!.push({ x: midX, y: box.y + box.h - band - offset, w: box.w / 2, h: band });
        sides[3]!.push({ x: box.x + offset, y: midY, w: band, h: box.h / 2 });
    }
    return sides.map((strips) => {
        let strongest = 1;
        for (const strip of strips)
            // A line one or two device pixels thick: each row on its own, so a hairline counts.
            for (const row of [0, 1]) {
                const line =
                    strip.w > strip.h
                        ? { ...strip, y: strip.y + row / raster.scale, h: 1 / raster.scale }
                        : { ...strip, x: strip.x + row / raster.scale, w: 1 / raster.scale };
                const color = dominant(raster, pixelsIn(raster, [line]));
                if (!color) continue;
                const weakest = Math.min(...against.map((other) => contrastRatio(color, other)));
                strongest = Math.max(strongest, weakest);
            }
        return strongest;
    });
}

/**
 * Text or an icon whose ink is known (the harness): the ink laid over every
 * pixel of `ground` (the screen with text and icons hidden) under its rects;
 * the worst of them, less the worst 2%, is its ratio.
 */
function inkOnGround(
    ground: Raster,
    rects: readonly Rect[],
    ink: Rgba,
): { ratio: number; ink: Rgb; ground: Rgb } | undefined {
    const points = pixelsIn(ground, rects);
    if (points.length === 0) return undefined;
    const measured = points.map(([x, y]) => {
        const under = pixelAt(ground, x, y);
        const shown = composite(ink, under);
        return { ratio: contrastRatio(shown, under), under, shown };
    });
    measured.sort((a, b) => a.ratio - b.ratio);
    const worst = measured[Math.floor(measured.length * WORST_SHARE)]!;
    return { ratio: worst.ratio, ink: worst.shown, ground: worst.under };
}

/**
 * Text or an icon in a screenshot alone (the native audit), whose ink is
 * read from the pixels even where a dump states a colour (UIKit's vibrancy
 * draws glass text brighter than its colour): the ground is the
 * commonest colour under it (and, for a mark under 8 points, around it); the
 * ink the strongest 1% of its pixels against that; the ground pixels those
 * the ink does not reach (under 2% of the way from the ground to the ink, so
 * anti-aliased edges are left out); and its ratio the worst of them, less the
 * worst 2%.
 */
function inkInPixels(
    shown: Raster,
    rects: readonly Rect[],
): { ratio: number; ink: Rgb; ground: Rgb } | undefined {
    const points = pixelsIn(shown, rects);
    const box = bounds(rects);
    const around = box.w < 8 || box.h < 8 ? ringPixels(shown, box, 0, 2) : [];
    const base = dominant(shown, [...points, ...around]);
    if (!base || points.length === 0) return undefined;
    const colors = points.map(([x, y]) => pixelAt(shown, x, y));
    const ranked = colors
        .map((color) => ({ color, ratio: contrastRatio(color, base) }))
        .sort((a, b) => b.ratio - a.ratio);
    const top = ranked.slice(0, Math.max(3, Math.ceil(ranked.length * 0.01)));
    const ink = top[Math.floor(top.length / 2)]!.color;
    const inkLuminance = luminance(ink);
    const baseLuminance = luminance(base);
    const span = inkLuminance - baseLuminance;
    const grounds = [...colors, ...around.map(([x, y]) => pixelAt(shown, x, y))].filter((color) =>
        Math.abs(span) < 1e-6 ? true : (luminance(color) - baseLuminance) / span < 0.02,
    );
    const measured = (grounds.length > 0 ? grounds : [base])
        .map((under) => ({ under, ratio: contrastRatio(ink, under) }))
        .sort((a, b) => a.ratio - b.ratio);
    const worst = measured[Math.floor(measured.length * WORST_SHARE)]!;
    return { ratio: worst.ratio, ink, ground: worst.under };
}

function bounds(rects: readonly Rect[]): Rect {
    const left = Math.min(...rects.map((rect) => rect.x));
    const top = Math.min(...rects.map((rect) => rect.y));
    const right = Math.max(...rects.map((rect) => rect.x + rect.w));
    const bottom = Math.max(...rects.map((rect) => rect.y + rect.h));
    return { x: left, y: top, w: right - left, h: bottom - top };
}

/**
 * Measures one screen's elements. `ground` is the screen with every text and
 * icon hidden (the harness); without it (natively) ink and ground are both
 * read from `shown`.
 */
export function auditScreen(
    elements: readonly AuditElement[],
    shown: Raster,
    ground?: Raster,
): AuditResult[] {
    const surfaces = elements.filter(
        (element) =>
            element.kind === "floor" ||
            element.kind === "panel" ||
            element.kind === "control" ||
            element.kind === "indicator",
    );
    // What paints the ground: for text and icons the last surface drawn under
    // their middle; for a surface the last one before it that holds all of it.
    const groundPaint = (element: AuditElement): readonly string[] => {
        const { box } = element;
        const own = surfaces.indexOf(element);
        const last = own === -1 ? surfaces.length - 1 : own - 1;
        for (let index = last; index >= 0; index--) {
            const surface = surfaces[index]!.box;
            const holds =
                own === -1
                    ? box.x + box.w / 2 >= surface.x &&
                      box.x + box.w / 2 <= surface.x + surface.w &&
                      box.y + box.h / 2 >= surface.y &&
                      box.y + box.h / 2 <= surface.y + surface.h
                    : box.x >= surface.x - 0.5 &&
                      box.y >= surface.y - 0.5 &&
                      box.x + box.w <= surface.x + surface.w + 0.5 &&
                      box.y + box.h <= surface.y + surface.h + 0.5;
            if (holds) return surfaces[index]!.fillPaint;
        }
        return [];
    };
    const below = ground ?? shown;
    const results: AuditResult[] = [];
    for (const element of elements) {
        if (element.kind === "floor" || element.kind === "divider") continue;
        if (element.kind === "text" || element.kind === "icon") {
            const measured =
                ground && element.ink
                    ? inkOnGround(ground, element.rects, element.ink)
                    : inkInPixels(shown, element.rects);
            if (!measured) continue;
            const large =
                element.kind === "text"
                    ? textLarge(element.fontSize ?? 16, element.fontWeight ?? 400)
                    : undefined;
            const check: ContrastCheck = element.kind === "text" ? "text" : "non-text";
            const required = contrastRequirement(check, large);
            results.push({
                kind: element.kind,
                check,
                label: element.label,
                path: element.path,
                box: element.box,
                text: element.kind === "text" ? element.label : undefined,
                large,
                foreground: hexFormat(measured.ink),
                background: hexFormat(measured.ground),
                ratio: measured.ratio,
                required,
                failed: levelsFailed(measured.ratio, required),
                foregroundPaint: element.inkPaint,
                backgroundPaint: groundPaint(element),
            });
            continue;
        }
        // What is drawn over it (a switch's thumb, a button's glyph) is not its fill.
        const own = elements.indexOf(element);
        const over = elements
            .slice(own + 1)
            .filter(
                (other) =>
                    other.kind !== "floor" &&
                    other.box.w * other.box.h < element.box.w * element.box.h &&
                    other.box.x < element.box.x + element.box.w &&
                    element.box.x < other.box.x + other.box.w &&
                    other.box.y < element.box.y + element.box.h &&
                    element.box.y < other.box.y + other.box.h,
            )
            .map((other) => other.box);
        const fill = fillOf(below, element.box, over);
        const around = surroundingsOf(below, element.box);
        if (!fill || !around) continue;
        // An indicator needs to stand out from one of the colours it lies on;
        // anything else from what is around it.
        const neighbours = element.kind === "indicator" ? neighboursOf(below, element.box) : [];
        const against = [around, ...neighbours].reduce((best, color) =>
            contrastRatio(fill, color) > contrastRatio(fill, best) ? color : best,
        );
        const ratio = contrastRatio(fill, against);
        // A border or rim bounds a control only all the way round; one divider
        // is enough to set a panel apart from the surface next to it.
        const sides = edgeStrengths(below, element.box, [against]);
        const edge = element.kind === "panel" ? Math.max(...sides) : Math.min(...sides);
        const check: ContrastCheck = element.kind === "panel" ? "panel" : "non-text";
        const required = contrastRequirement(check);
        // A control's boundary is its fill's edge or a border, whichever is stronger;
        // a panel is told apart by its fill, or by a divider or border at 3:1.
        const separated = element.kind === "panel" ? edge >= SEPARATOR : undefined;
        // A control drawn exactly as its surroundings has no boundary to see: what
        // identifies it is its label or icon, measured on their own (WCAG 1.4.11).
        if (element.kind !== "panel" && ratio < BORDERLESS && edge < BORDERLESS) continue;
        const measuredRatio = element.kind === "panel" ? ratio : Math.max(ratio, edge);
        results.push({
            kind: element.kind,
            check,
            label: element.label,
            path: element.path,
            box: element.box,
            foreground: hexFormat(fill),
            background: hexFormat(against),
            ratio: measuredRatio,
            required,
            failed: separated ? [] : levelsFailed(measuredRatio, required),
            separated,
            foregroundPaint: element.fillPaint,
            backgroundPaint: groundPaint(element),
        });
    }
    return results;
}

/** What `shot` hands the page to show beside Desktop: each screen's counts and worst failures. */
export type ContrastSummaryView = {
    readonly level: "AA" | "AAA";
    readonly screens: readonly {
        readonly platform: string;
        readonly screen: string;
        readonly themeFailures: number;
        readonly baseFailures: number;
        readonly aaaFailures: number;
        readonly worst: readonly {
            readonly number: number;
            readonly check: ContrastCheck;
            readonly label: string;
            readonly ratio: number;
            readonly minimum: number;
            readonly foreground: string;
            readonly background: string;
        }[];
    }[];
};
