import { create } from "qrcode";

export interface HappyScanCodeProps {
    /** Opaque payload, encoded exactly as given at error correction H. */
    readonly data: string;
    /** The disc's edge in px. */
    readonly size?: number;
    readonly label?: string;
    readonly "data-testid"?: string;
}

/** The quiet zone, in modules, on every side of the symbol. */
const QUIET_ZONE = 4;
/** Happy's H in the cleared centre: modules on a side, margin included (odd, so it centres). */
const MARK_MODULES = 9;

/** A rounded square path in module units. */
function roundedSquare(x: number, y: number, size: number, radius: number): string {
    const side = size - 2 * radius;
    return (
        `M${String(x + radius)} ${String(y)}h${String(side)}` +
        `a${String(radius)} ${String(radius)} 0 0 1 ${String(radius)} ${String(radius)}v${String(side)}` +
        `a${String(radius)} ${String(radius)} 0 0 1 ${String(-radius)} ${String(radius)}h${String(-side)}` +
        `a${String(radius)} ${String(radius)} 0 0 1 ${String(-radius)} ${String(-radius)}v${String(-side)}` +
        `a${String(radius)} ${String(radius)} 0 0 1 ${String(radius)} ${String(-radius)}z`
    );
}

/** A dot of radius `r` at the centre of module (`column`, `row`), as a path. */
function dot(column: number, row: number, r: number): string {
    const x = column + 0.5;
    const y = row + 0.5;
    return `M${String(x - r)} ${String(y)}a${String(r)} ${String(r)} 0 1 0 ${String(2 * r)} 0a${String(r)} ${String(r)} 0 1 0 ${String(-2 * r)} 0z`;
}

interface ScanGeometry {
    /** The symbol's modules on a side. */
    readonly count: number;
    /** The disc's radius in modules, measured from the symbol's centre. */
    readonly radius: number;
    readonly data: string;
    readonly finders: string;
    readonly mark: string;
    /** The orbit's particles outside the symbol and its quiet zone, by ring. */
    readonly particles: readonly { readonly d: string; readonly ring: number }[];
}

/**
 * The symbol at error correction H, unchanged: every dark module is a round
 * dot on its own grid point, the finders are rounded, and the centre is
 * cleared for Happy's H, which H's redundancy carries. Around the symbol and
 * its full quiet zone, inside the disc, a field of faint particles in rings
 * that a reader's binariser reads as paper.
 */
function scanGeometry(payload: string): ScanGeometry {
    const qr = create(payload, { errorCorrectionLevel: "H" });
    const count = qr.modules.size;
    const middle = (count - 1) / 2;
    const half = (MARK_MODULES - 1) / 2;
    const finder = (row: number, column: number) =>
        (row < 7 && column < 7) ||
        (row < 7 && column >= count - 7) ||
        (row >= count - 7 && column < 7);
    const cleared = (row: number, column: number) =>
        Math.abs(column - middle) <= half && Math.abs(row - middle) <= half;

    let data = "";
    for (let row = 0; row < count; row += 1)
        for (let column = 0; column < count; column += 1)
            if (qr.modules.get(row, column) && !finder(row, column) && !cleared(row, column))
                data += dot(column, row, 0.47);

    const finders = [
        [0, 0],
        [count - 7, 0],
        [0, count - 7],
    ]
        .map(
            ([x = 0, y = 0]) =>
                roundedSquare(x, y, 7, 2.4) +
                roundedSquare(x + 1, y + 1, 5, 1.6) +
                roundedSquare(x + 2, y + 2, 3, 1),
        )
        .join("");

    // Happy's H: two columns of three blocks and one in the middle, as the logo draws it.
    const unit = (MARK_MODULES - 2) / 3;
    const origin = middle + 0.5 - (MARK_MODULES - 2) / 2;
    const block = (column: number, row: number) =>
        roundedSquare(origin + column * unit + 0.12, origin + row * unit + 0.12, unit - 0.24, 0.35);
    const mark = [
        block(0, 0),
        block(0, 1),
        block(0, 2),
        block(1, 1),
        block(2, 0),
        block(2, 1),
        block(2, 2),
    ].join("");

    // The disc keeps a full quiet zone beyond the symbol's corners, and more
    // along its sides; particles sit only outside the quiet-zone square, so
    // the quiet zone stays empty.
    const square = count / 2 + QUIET_ZONE;
    const radius = (count / 2) * Math.SQRT2 + QUIET_ZONE;
    const centre = count / 2;
    const particles: { d: string; ring: number }[] = [];
    const rings = 5;
    for (let ring = 0; ring < rings; ring += 1) {
        const r = square + 0.8 + (ring * (radius - square - 1.6)) / (rings - 1);
        const steps = Math.round((2 * Math.PI * r) / 2.2);
        let d = "";
        for (let step = 0; step < steps; step += 1) {
            const angle = (step / steps) * 2 * Math.PI + ring * 0.37;
            const x = centre + Math.cos(angle) * r;
            const y = centre + Math.sin(angle) * r;
            if (Math.abs(x - centre) < square + 0.5 && Math.abs(y - centre) < square + 0.5)
                continue;
            d += dot(x - 0.5, y - 0.5, 0.22 + 0.06 * ((step + ring) % 3));
        }
        if (d) particles.push({ d, ring });
    }
    return { count, radius, data, finders, mark, particles };
}

/**
 * C-402 HappyScanCode — the welcome's live handoff code, drawn for Happy's
 * own scanner rather than a phone's camera app: a luminous disc whose symbol
 * is round dots and rounded finders around Happy's H, in an orbit of faint
 * particles, with a slow light around its edge. The symbol itself is a
 * standard one at error correction H, dark on light with its full quiet zone,
 * and never moves; only the decoration does, and not at all under reduced
 * motion.
 */
export function HappyScanCode(props: HappyScanCodeProps) {
    const size = props.size ?? 200;
    const geometry = scanGeometry(props.data);
    const centre = geometry.count / 2;
    const r = geometry.radius;
    const viewBox = `${String(centre - r)} ${String(centre - r)} ${String(2 * r)} ${String(2 * r)}`;
    return (
        <div
            aria-label={props.label ?? "Code to scan in Happy on your phone"}
            className="happy-scan-code"
            data-happy-desktop-ui="happy-scan-code"
            data-testid={props["data-testid"]}
            role="img"
            style={{ width: size, height: size }}
        >
            <span aria-hidden className="happy-scan-code__halo" />
            <svg aria-hidden className="happy-scan-code__disc" viewBox={viewBox}>
                <circle className="happy-scan-code__paper" cx={centre} cy={centre} r={r} />
                {geometry.particles.map((particle) => (
                    <path
                        className="happy-scan-code__particles"
                        d={particle.d}
                        data-ring={particle.ring}
                        key={particle.ring}
                    />
                ))}
                <path className="happy-scan-code__modules" d={geometry.data} />
                <path
                    className="happy-scan-code__modules"
                    d={geometry.finders}
                    fillRule="evenodd"
                />
                <path className="happy-scan-code__mark" d={geometry.mark} />
            </svg>
        </div>
    );
}
