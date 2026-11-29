import type { CSSProperties } from "react";

/**
 * How a pool's burn is going: holding up, getting low within the horizon, or
 * running dry before a reset refills it. The server decides; the dial only
 * colours its burn by it.
 */
export type PoolDialStatus = "normal" | "warn" | "bad";

export type PoolDialProps = {
    /** What the pool could spend right now, as a share of all of it, 0–100. Absent: nothing read yet. */
    capacity?: number;
    /** Where the pool stands when the horizon ends at the current burn, resets included, 0–100. */
    projected?: number;
    status?: PoolDialStatus;
    /** The line under the reading, already worded, such as "28% in 5h" or "empty in 2h 25m". */
    forecast?: string;
    /** The accessible label; the reading and forecast stand in when absent. */
    label?: string;
    /** Box size in CSS pixels; 132 by default, room for the reading inside the line. */
    size?: number;
    className?: string;
    style?: CSSProperties;
};

/** The gauge sweeps 270°, open at the bottom, from seven-thirty round to four-thirty. */
const SWEEP = 270;
const START = -135;
/** Track, fill and burn share one stroke; the burn line overhangs them on both sides. */
const STROKE = 8;
const OVERHANG = 6;

function clampPercent(value: number): number {
    return Math.min(100, Math.max(0, value));
}

/**
 * PoolDial — how much a pool of accounts could spend at once, and where its
 * burn takes it. The neutral fill is what will still be there when the
 * horizon ends; the line across the track marks that point. Between the line
 * and what is left now runs the burn itself, in the line's colour: a pale
 * stretch the burn will eat, or, when resets give back more than it eats, a
 * dotted stretch past what is left that the resets will refill.
 *
 * The sweep's ends are square, so 0% and 100% sit exactly on them and a line
 * at either end is never mistaken for a rounded cap. The line, the burn and
 * the forecast take one colour: the text colour while the pool holds, the
 * warning colour when it gets low, red when it runs dry before a reset
 * refills it.
 */
export function PoolDial(props: PoolDialProps) {
    const size = props.size ?? 132;
    const capacity = props.capacity === undefined ? undefined : clampPercent(props.capacity);
    const projected =
        capacity === undefined || props.projected === undefined
            ? undefined
            : clampPercent(props.projected);
    const center = size / 2;
    const radius = center - STROKE / 2 - OVERHANG;
    const circumference = 2 * Math.PI * radius;
    const sweep = (circumference * SWEEP) / 360;
    const status = props.status ?? "normal";
    /** One arc of the sweep, from `from` to `to` percent. */
    const arc = (from: number, to: number) => ({
        cx: center,
        cy: center,
        r: radius,
        fill: "none",
        strokeWidth: STROKE,
        strokeDasharray: `0 ${String((sweep * from) / 100)} ${String((sweep * (to - from)) / 100)} ${String(circumference)}`,
        // SVG measures from three o'clock; the sweep starts 135° before twelve.
        transform: `rotate(${String(START - 90)} ${String(center)} ${String(center)})`,
    });
    const kept = capacity === undefined ? 0 : Math.min(capacity, projected ?? capacity);
    const line = projected === undefined ? undefined : tick(projected, center, radius);
    const reading = capacity === undefined ? "—" : `${String(Math.round(capacity))}%`;
    const label =
        props.label ??
        (capacity === undefined
            ? "Pool not read yet"
            : [`${reading} of the pool left`, props.forecast].filter(Boolean).join("; "));
    return (
        <div
            aria-label={label}
            className={["happy-pool-dial", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="pool-dial"
            data-status={status}
            role="img"
            style={{ ...props.style, width: size, height: size }}
        >
            <svg
                aria-hidden="true"
                className="happy-pool-dial__gauge"
                height={size}
                viewBox={`0 0 ${String(size)} ${String(size)}`}
                width={size}
            >
                <circle className="happy-pool-dial__track" {...arc(0, 100)} />
                {kept > 0 ? (
                    <circle
                        className="happy-pool-dial__fill"
                        data-happy-desktop-ui="pool-dial-fill"
                        {...arc(0, kept)}
                    />
                ) : null}
                {capacity !== undefined && projected !== undefined && projected < capacity ? (
                    <circle
                        className="happy-pool-dial__burn"
                        data-happy-desktop-ui="pool-dial-burn"
                        {...arc(projected, capacity)}
                    />
                ) : null}
                {capacity !== undefined && projected !== undefined && projected > capacity ? (
                    <circle
                        className="happy-pool-dial__regen"
                        data-happy-desktop-ui="pool-dial-regen"
                        {...arc(capacity, projected)}
                        // Round dots along the stretch the resets refill, from what is left now.
                        strokeDasharray={regenDots(sweep, circumference, capacity, projected)}
                        strokeDashoffset={-(sweep * capacity) / 100}
                        strokeLinecap="round"
                        strokeWidth={3}
                    />
                ) : null}
                {line ? (
                    <>
                        {/* A halo in the surface's own tone keeps the line apart from what it crosses. */}
                        <line
                            className="happy-pool-dial__halo"
                            strokeLinecap="round"
                            strokeWidth={7}
                            {...line}
                        />
                        <line
                            className="happy-pool-dial__line"
                            data-happy-desktop-ui="pool-dial-line"
                            strokeLinecap="round"
                            strokeWidth={3}
                            {...line}
                        />
                    </>
                ) : null}
            </svg>
            <span className="happy-pool-dial__reading" aria-hidden="true">
                <span className="happy-pool-dial__now">
                    <span
                        className="happy-pool-dial__value"
                        data-happy-desktop-ui="pool-dial-value"
                    >
                        {reading}
                    </span>
                    {capacity === undefined ? null : (
                        <span className="happy-pool-dial__caption">left</span>
                    )}
                </span>
                {props.forecast ? (
                    <span
                        className="happy-pool-dial__forecast"
                        data-happy-desktop-ui="pool-dial-forecast"
                    >
                        {props.forecast}
                    </span>
                ) : null}
            </span>
        </div>
    );
}

/** The burn line: radial, across the track at `percent` of the sweep, overhanging it on both sides. */
function tick(percent: number, center: number, radius: number) {
    const angle = ((START + (SWEEP * percent) / 100) * Math.PI) / 180;
    const inner = radius - STROKE / 2 - OVERHANG + 1.5;
    const outer = radius + STROKE / 2 + OVERHANG - 1.5;
    return {
        x1: center + inner * Math.sin(angle),
        y1: center - inner * Math.cos(angle),
        x2: center + outer * Math.sin(angle),
        y2: center - outer * Math.cos(angle),
    };
}

/**
 * Dots about every 6px along the stretch from `from` to `to` percent, both
 * ends included. The pattern starts at the stretch; the caller offsets it there.
 */
function regenDots(sweep: number, circumference: number, from: number, to: number): string {
    const length = (sweep * (to - from)) / 100;
    const count = Math.max(1, Math.round(length / 6));
    const step = length / count;
    return [
        ...Array.from({ length: count }, () => `0 ${String(step)}`),
        `0 ${String(circumference)}`,
    ].join(" ");
}
