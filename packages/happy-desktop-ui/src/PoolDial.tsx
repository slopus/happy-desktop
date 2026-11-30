import type { CSSProperties } from "react";

/**
 * How worried to be about a pool, as the server decides it from the burn
 * rate: fine below 75%, tight from 75%, running out from 90%.
 */
export type PoolDialStatus = "normal" | "warn" | "bad";

/**
 * Where the dial sits: Settings' provider card (96px, its number and label
 * inside), a summary such as Usage's (40px, its number inside), or inline in
 * a menu row (14px, nothing inside).
 */
export type PoolDialSize = "card" | "summary" | "inline";

export type PoolDialProps = {
    /** The burn rate: expected mean utilization over the next 7 days, 0–100. Absent: not worked out yet. */
    value?: number;
    status?: PoolDialStatus;
    /** Said under the number at the card size, such as "Burn rate". */
    caption?: string;
    /** The accessible label; the caption and number stand in when absent. */
    label?: string;
    size?: PoolDialSize;
    className?: string;
    style?: CSSProperties;
};

/** The gauge sweeps 270°, open at the bottom, so 50% sits at the top. */
const SWEEP = 270;
const START = -135;
/** Where the tone changes, marked as notches in the track. */
const NOTCHES = [75, 90] as const;
const NOTCH_WIDTH = 2;

const GEOMETRY: Record<PoolDialSize, { box: number; stroke: number; notches: boolean }> = {
    card: { box: 96, stroke: 8, notches: true },
    summary: { box: 40, stroke: 4, notches: true },
    inline: { box: 14, stroke: 2, notches: false },
};

function clampPercent(value: number): number {
    return Math.min(100, Math.max(0, value));
}

/**
 * PoolDial — how worried to be about a pool of accounts: its burn rate, the
 * share it is expected to use on average over the next seven days. One value
 * fills the open gauge clockwise, half of it reaching the top; two notches in
 * the track mark 75% and 90%, where the whole fill turns amber and then red.
 *
 * The gauge stays open at every size, so it never reads as the closed ring
 * that counts down what an account has left.
 */
export function PoolDial(props: PoolDialProps) {
    const size = props.size ?? "card";
    const { box, stroke, notches } = GEOMETRY[size];
    const value = props.value === undefined ? undefined : clampPercent(props.value);
    const center = box / 2;
    const radius = center - stroke / 2;
    const circumference = 2 * Math.PI * radius;
    const sweep = (circumference * SWEEP) / 360;
    /** One stretch of the sweep, from `from` to `to` percent. */
    const arc = (from: number, to: number) => ({
        cx: center,
        cy: center,
        r: radius,
        fill: "none",
        strokeWidth: stroke,
        strokeDasharray: `0 ${String((sweep * from) / 100)} ${String((sweep * (to - from)) / 100)} ${String(circumference)}`,
        // SVG measures from three o'clock; the sweep starts 135° before twelve.
        transform: `rotate(${String(START - 90)} ${String(center)} ${String(center)})`,
    });
    const reading = value === undefined ? "—" : `${String(Math.round(value))}%`;
    const label =
        props.label ??
        (value === undefined
            ? "Not worked out yet"
            : [props.caption, reading].filter(Boolean).join(": "));
    return (
        <div
            aria-label={label}
            className={["happy-pool-dial", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="pool-dial"
            data-size={size}
            data-status={props.status ?? "normal"}
            role="img"
            style={{ ...props.style, width: box, height: box }}
        >
            <svg
                aria-hidden="true"
                className="happy-pool-dial__gauge"
                height={box}
                viewBox={`0 0 ${String(box)} ${String(box)}`}
                width={box}
            >
                <circle className="happy-pool-dial__track" {...arc(0, 100)} />
                {value !== undefined && value > 0 ? (
                    <circle
                        className="happy-pool-dial__fill"
                        data-happy-desktop-ui="pool-dial-fill"
                        {...arc(0, value)}
                    />
                ) : null}
                {notches
                    ? NOTCHES.map((at) => (
                          // A cut in the surface's own colour, across track and fill alike.
                          <line
                              className="happy-pool-dial__notch"
                              data-happy-desktop-ui="pool-dial-notch"
                              key={at}
                              strokeWidth={NOTCH_WIDTH}
                              {...radial(at, center, radius, stroke)}
                          />
                      ))
                    : null}
            </svg>
            {size === "inline" ? null : (
                <span className="happy-pool-dial__reading" aria-hidden="true">
                    <span
                        className="happy-pool-dial__value"
                        data-happy-desktop-ui="pool-dial-value"
                    >
                        {reading}
                    </span>
                    {size === "card" && props.caption ? (
                        <span className="happy-pool-dial__caption">{props.caption}</span>
                    ) : null}
                </span>
            )}
        </div>
    );
}

/** A line across the track at `percent` of the sweep, a little past both its edges. */
function radial(percent: number, center: number, radius: number, stroke: number) {
    const angle = ((START + (SWEEP * percent) / 100) * Math.PI) / 180;
    const inner = radius - stroke / 2 - 1;
    const outer = radius + stroke / 2 + 1;
    return {
        x1: center + inner * Math.sin(angle),
        y1: center - inner * Math.cos(angle),
        x2: center + outer * Math.sin(angle),
        y2: center - outer * Math.cos(angle),
    };
}
