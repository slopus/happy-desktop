import { formatPercent, t } from "happy-desktop-i18n";
import {
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
    type Ref,
} from "react";
import { Button } from "./Button";
import { CANVAS_GRID_UNIT } from "./canvasGrid";
import { Icon } from "./Icon";
import { Ionicon, Octicon } from "./vectorIcons/VectorIcon";

/** Where the canvas is looked at from: the base's place in the frame, and the magnification. */
interface CanvasView {
    readonly x: number;
    readonly y: number;
    readonly scale: number;
}

const ZOOM_MIN = 0.25;
const ZOOM_MAX = 2;
const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2] as const;
/** A pinch arrives as a `ctrlKey` wheel in small steps; this keeps it gentle. */
const WHEEL_ZOOM_DIVISOR = 240;
/** How far in from the frame's top left the base stands when it is focused. */
const BASE_INSET = 40;
/** The room left around everything when it is all shown. */
const FIT_INSET = 48;
const SCALE_EPSILON = 0.001;
/**
 * How far a press travels before it drags the canvas. Until then it is a
 * press like any other, so a button or a picker standing on the canvas
 * still takes its click.
 */
const DRAG_THRESHOLD = 4;
/** Below this a card is too small to use, and a glide to it zooms in to 100%. */
const USABLE_SCALE = 1;

/** The base focused: in from the frame's top left, below whatever chrome lies over its top. */
function baseView(insetTop: number): CanvasView {
    return { x: BASE_INSET, y: insetTop + BASE_INSET, scale: 1 };
}

function scaleClamped(scale: number): number {
    return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale));
}

/** The view magnified to `scale`, keeping the frame point `(fx, fy)` over the same place. */
function viewZoomed(view: CanvasView, scale: number, fx: number, fy: number): CanvasView {
    const next = scaleClamped(scale);
    const ratio = next / view.scale;
    return { x: fx - (fx - view.x) * ratio, y: fy - (fy - view.y) * ratio, scale: next };
}

/** The next step in or out from `scale`. */
function zoomStep(scale: number, direction: 1 | -1): number {
    if (direction === 1) return ZOOM_STEPS.find((step) => step > scale + SCALE_EPSILON) ?? ZOOM_MAX;
    const below = ZOOM_STEPS.filter((step) => step < scale - SCALE_EPSILON);
    return below[below.length - 1] ?? ZOOM_MIN;
}

/** A place on the canvas in its own pixels at 100%, measured from the base. */
export interface InfiniteCanvasRect {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** What a host may ask of the canvas from outside: where someone looks is otherwise theirs. */
export interface InfiniteCanvasControl {
    /**
     * Glides the view to centre `rect` in the frame clear of `insetTop`,
     * zooming in to 100% when it is drawn smaller, and never out; one larger
     * than the frame shows its top left.
     */
    glideTo(rect: InfiniteCanvasRect): void;
}

export interface InfiniteCanvasProps {
    /**
     * What stands on the canvas, laid out from its base: the world's origin,
     * which "Focus on base" brings back to the frame's top left at 100%.
     * "Show everything" fits every descendant marked `data-canvas-item`, or
     * the world's own children when none is. A press inside an element marked
     * `data-canvas-no-pan`, or right on one marked `data-canvas-no-pan-self`
     * (a card's frame, not what it holds), never pans: it drags something of
     * its own.
     */
    children?: ReactNode;
    /**
     * How much of the frame's top lies under chrome drawn over the canvas,
     * such as a window band: the grid runs beneath it, while the base and
     * "Show everything" stand clear of it.
     */
    insetTop?: number;
    /** Receives the canvas's control, for a host that must bring something into view. */
    control?: Ref<InfiniteCanvasControl>;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** How long a glide the host asks for takes; a reader who prefers less motion is taken there at once. */
const GLIDE_MS = 360;
/** How long after the last move the world stops being its own layer and is drawn crisp at its scale. */
const SETTLE_MS = 200;

/** The view drawn straight onto the canvas's nodes, as the reader moves it. */
interface CanvasViewDriver {
    readonly worldAttach: (node: HTMLDivElement | null) => void;
    readonly dotsAttach: (node: HTMLDivElement | null) => void;
    readonly get: () => CanvasView;
    /** Shows `next` at once, ending any glide. */
    readonly show: (next: CanvasView) => void;
    /** Moves to `next` over a moment. */
    readonly glide: (next: CanvasView) => void;
    /** Whether the reader holds the canvas, which keeps the world its own layer. */
    readonly hold: (held: boolean) => void;
    readonly dispose: () => void;
}

/**
 * Drives the view imperatively. A pan or a zoom writes one transform on the
 * world and one on the dots layer, and nothing the world's descendants
 * inherit, so a move restyles no card and draws no React render; only a new
 * magnification is told to React, for the bar. While the view moves the
 * world is its own composited layer, moved and scaled as it was drawn; at
 * rest it is drawn again, crisp, at its scale.
 */
function canvasViewDriverCreate(
    initial: CanvasView,
    scaleShow: (scale: number) => void,
): CanvasViewDriver {
    let view = initial;
    let world: HTMLDivElement | null = null;
    let dots: HTMLDivElement | null = null;
    let glideFrame: number | null = null;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    let held = false;
    let grid = 0;

    const paint = (): void => {
        if (world)
            world.style.transform = `translate(${String(view.x)}px, ${String(view.y)}px) scale(${String(view.scale)})`;
        if (!dots) return;
        // The dots repeat every grid unit, so their layer only ever moves by
        // less than one, and a pan composites without repainting them.
        const unit = CANVAS_GRID_UNIT * view.scale;
        const offset = (value: number) => (((value % unit) + unit) % unit) - unit;
        if (unit !== grid) {
            grid = unit;
            dots.style.backgroundSize = `${String(unit)}px ${String(unit)}px`;
        }
        dots.style.transform = `translate(${String(offset(view.x))}px, ${String(offset(view.y))}px)`;
    };
    const settle = (): void => {
        if (settleTimer !== null) clearTimeout(settleTimer);
        settleTimer = null;
        if (world && !held && glideFrame === null) world.style.willChange = "";
    };
    const moving = (): void => {
        if (world) world.style.willChange = "transform";
        if (settleTimer !== null) clearTimeout(settleTimer);
        settleTimer = setTimeout(settle, SETTLE_MS);
    };
    const glideStop = (): void => {
        if (glideFrame !== null) cancelAnimationFrame(glideFrame);
        glideFrame = null;
    };
    const set = (next: CanvasView, tell: boolean): void => {
        const scaled = next.scale !== view.scale;
        view = next;
        paint();
        if (scaled && tell) scaleShow(next.scale);
    };
    return {
        worldAttach(node) {
            world = node;
            paint();
        },
        dotsAttach(node) {
            dots = node;
            grid = 0;
            paint();
        },
        get: () => view,
        show(next) {
            glideStop();
            moving();
            set(next, true);
        },
        glide(next) {
            glideStop();
            if (
                typeof window.matchMedia === "function" &&
                window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ) {
                set(next, true);
                return;
            }
            const from = view;
            const started = performance.now();
            const step = (now: number): void => {
                const t = Math.min(1, (now - started) / GLIDE_MS);
                // Ease out: quick to leave, gentle to arrive.
                const k = 1 - Math.pow(1 - t, 3);
                set(
                    {
                        x: from.x + (next.x - from.x) * k,
                        y: from.y + (next.y - from.y) * k,
                        scale: from.scale + (next.scale - from.scale) * k,
                    },
                    false,
                );
                moving();
                if (t < 1) {
                    glideFrame = requestAnimationFrame(step);
                    return;
                }
                glideFrame = null;
                scaleShow(next.scale);
            };
            glideFrame = requestAnimationFrame(step);
        },
        hold(next) {
            held = next;
            if (next) {
                glideStop();
                moving();
            } else moving();
        },
        dispose() {
            glideStop();
            if (settleTimer !== null) clearTimeout(settleTimer);
        },
    };
}

/**
 * InfiniteCanvas — a dotted grid that goes on in every direction. Dragging
 * anywhere moves it, scrolling moves it too, and a pinch or a held ⌘/Ctrl
 * while scrolling zooms about the pointer. A floating bar zooms by steps,
 * shows everything on it, and brings the base back.
 *
 * The view is the canvas's own local state: where someone is looking is
 * theirs, not the product's, and starts at the base each time it mounts. It
 * is drawn imperatively (`canvasViewDriverCreate`), never through a render.
 */
export function InfiniteCanvas(props: InfiniteCanvasProps) {
    const insetTop = props.insetTop ?? 0;
    // The magnification as the bar shows it: the one part of the view React draws.
    const [scale, setScale] = useState(1);
    const [driver] = useState(() => canvasViewDriverCreate(baseView(insetTop), setScale));
    const frame = useRef<HTMLDivElement>(null);
    const drag = useRef<{
        pointerId: number;
        x: number;
        y: number;
        /** The press has travelled past `DRAG_THRESHOLD` and holds the pointer. */
        moving: boolean;
    } | null>(null);

    // eslint-disable-next-line happy-react/no-layout-effect -- a pinch and a modified wheel must cancel the page's own zoom, which a React wheel handler cannot do because React attaches wheel passively at the root; the cleanup also ends a glide still running
    useLayoutEffect(() => {
        const element = frame.current;
        if (!element) return;
        const wheel = (event: WheelEvent): void => {
            const zooming = event.ctrlKey || event.metaKey;
            // A scrollport standing on the canvas, such as a log, scrolls itself.
            if (
                !zooming &&
                event.target instanceof Element &&
                event.target.closest("[data-scrollbar-viewport]") !== null
            )
                return;
            event.preventDefault();
            const current = driver.get();
            if (!zooming) {
                driver.show({
                    ...current,
                    x: current.x - event.deltaX,
                    y: current.y - event.deltaY,
                });
                return;
            }
            const rect = element.getBoundingClientRect();
            const factor = Math.pow(2, -event.deltaY / WHEEL_ZOOM_DIVISOR);
            driver.show(
                viewZoomed(
                    current,
                    current.scale * factor,
                    event.clientX - rect.left,
                    event.clientY - rect.top,
                ),
            );
        };
        element.addEventListener("wheel", wheel, { passive: false });
        return () => {
            element.removeEventListener("wheel", wheel);
            driver.dispose();
        };
    }, [driver]);

    const frameSize = () => {
        const rect = frame.current?.getBoundingClientRect();
        return { width: rect?.width ?? 0, height: rect?.height ?? 0 };
    };
    useImperativeHandle(props.control, () => ({
        glideTo(rect) {
            const size = frameSize();
            const room = { width: size.width, height: size.height - insetTop };
            const current = driver.get();
            const next = current.scale < USABLE_SCALE ? scaleClamped(USABLE_SCALE) : current.scale;
            const width = rect.width * next;
            const height = rect.height * next;
            // Centred where it fits; its top left in from the frame's where it does not.
            const left = width <= room.width - FIT_INSET * 2 ? (room.width - width) / 2 : FIT_INSET;
            const top =
                height <= room.height - FIT_INSET * 2
                    ? insetTop + (room.height - height) / 2
                    : insetTop + FIT_INSET;
            driver.glide({ x: left - rect.x * next, y: top - rect.y * next, scale: next });
        },
    }));

    const zoomBy = (direction: 1 | -1): void => {
        const size = frameSize();
        const current = driver.get();
        driver.show(
            viewZoomed(
                current,
                zoomStep(current.scale, direction),
                size.width / 2,
                insetTop + (size.height - insetTop) / 2,
            ),
        );
    };
    /** Everything on the canvas, centred in the frame, no larger than 100%. */
    const showEverything = (event: { currentTarget: HTMLElement }): void => {
        const content = event.currentTarget
            .closest(".happy-infinite-canvas")
            ?.querySelector<HTMLElement>(".happy-infinite-canvas__world");
        if (!content) return;
        const size = frameSize();
        const current = driver.get();
        // Everything marked as standing on the canvas, else the world's own
        // children, measured as drawn and taken back to canvas units at 100%.
        const marked = content.querySelectorAll<HTMLElement>("[data-canvas-item]");
        const items =
            marked.length > 0
                ? Array.from(marked)
                : (Array.from(content.children) as HTMLElement[]);
        const origin = content.getBoundingClientRect();
        let left = 0;
        let top = 0;
        let right = 0;
        let bottom = 0;
        for (const item of items) {
            const box = item.getBoundingClientRect();
            left = Math.min(left, (box.left - origin.left) / current.scale);
            top = Math.min(top, (box.top - origin.top) / current.scale);
            right = Math.max(right, (box.right - origin.left) / current.scale);
            bottom = Math.max(bottom, (box.bottom - origin.top) / current.scale);
        }
        const width = Math.max(1, right - left);
        const height = Math.max(1, bottom - top);
        const fit = scaleClamped(
            Math.min(
                1,
                (size.width - FIT_INSET * 2) / width,
                (size.height - insetTop - FIT_INSET * 2) / height,
            ),
        );
        driver.show({
            x: (size.width - width * fit) / 2 - left * fit,
            y: insetTop + (size.height - insetTop - height * fit) / 2 - top * fit,
            scale: fit,
        });
    };

    return (
        <div
            className={["happy-infinite-canvas", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="infinite-canvas"
            data-testid={props["data-testid"]}
            onPointerCancel={(event) => {
                if (drag.current?.pointerId !== event.pointerId) return;
                drag.current = null;
                driver.hold(false);
                event.currentTarget.removeAttribute("data-dragging");
            }}
            onPointerDown={(event) => {
                if (event.button !== 0) return;
                // The bar's own controls press as buttons, never as a drag, and
                // what drags something of its own on the canvas never pans it.
                const target = event.target as HTMLElement;
                if (
                    target.closest(".happy-infinite-canvas__tools, [data-canvas-no-pan]") ||
                    target.hasAttribute("data-canvas-no-pan-self")
                )
                    return;
                drag.current = {
                    pointerId: event.pointerId,
                    x: event.clientX,
                    y: event.clientY,
                    moving: false,
                };
            }}
            onPointerMove={(event) => {
                const held = drag.current;
                if (held?.pointerId !== event.pointerId) return;
                const dx = event.clientX - held.x;
                const dy = event.clientY - held.y;
                if (!held.moving) {
                    if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    event.currentTarget.setAttribute("data-dragging", "");
                    driver.hold(true);
                }
                drag.current = { ...held, x: event.clientX, y: event.clientY, moving: true };
                const current = driver.get();
                driver.show({ ...current, x: current.x + dx, y: current.y + dy });
            }}
            onPointerUp={(event) => {
                if (drag.current?.pointerId !== event.pointerId) return;
                if (drag.current.moving) driver.hold(false);
                drag.current = null;
                event.currentTarget.removeAttribute("data-dragging");
            }}
            ref={frame}
            style={props.style}
        >
            <div
                aria-hidden
                className="happy-infinite-canvas__dots"
                ref={(node) => driver.dotsAttach(node)}
            />
            <div
                className="happy-infinite-canvas__world"
                data-happy-desktop-ui="infinite-canvas-world"
                ref={(node) => driver.worldAttach(node)}
            >
                {props.children}
            </div>
            <div
                className="happy-infinite-canvas__tools"
                data-happy-desktop-ui="infinite-canvas-tools"
            >
                <Button
                    aria-label={t().shell.zoom.zoomOut}
                    disabled={scale <= ZOOM_MIN + SCALE_EPSILON}
                    iconOnly
                    onClick={() => zoomBy(-1)}
                    size="small"
                    variant="ghost"
                >
                    <Octicon name="zoom-out" size={14} />
                </Button>
                <span
                    className="happy-infinite-canvas__zoom"
                    data-happy-desktop-ui="infinite-canvas-zoom"
                >
                    {formatPercent(Math.round(scale * 100) / 100)}
                </span>
                <Button
                    aria-label={t().shell.zoom.zoomIn}
                    disabled={scale >= ZOOM_MAX - SCALE_EPSILON}
                    iconOnly
                    onClick={() => zoomBy(1)}
                    size="small"
                    variant="ghost"
                >
                    <Octicon name="zoom-in" size={14} />
                </Button>
                <span className="happy-infinite-canvas__divider" />
                <Button
                    aria-label={t().shell.canvas.showEverything}
                    iconOnly
                    onClick={showEverything}
                    size="small"
                    title={t().shell.canvas.showEverything}
                    variant="ghost"
                >
                    <Ionicon name="scan-outline" size={14} />
                </Button>
                <Button
                    aria-label={t().shell.canvas.focusOnBase}
                    iconOnly
                    onClick={() => driver.show(baseView(insetTop))}
                    size="small"
                    title={t().shell.canvas.focusOnBase}
                    variant="ghost"
                >
                    <Icon name="locate" size={14} />
                </Button>
            </div>
        </div>
    );
}
