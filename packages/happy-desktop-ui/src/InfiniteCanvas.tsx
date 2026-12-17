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

/**
 * InfiniteCanvas — a dotted grid that goes on in every direction. Dragging
 * anywhere moves it, scrolling moves it too, and a pinch or a held ⌘/Ctrl
 * while scrolling zooms about the pointer. A floating bar zooms by steps,
 * shows everything on it, and brings the base back.
 *
 * The view is the canvas's own local state: where someone is looking is
 * theirs, not the product's, and starts at the base each time it mounts.
 */
export function InfiniteCanvas(props: InfiniteCanvasProps) {
    const insetTop = props.insetTop ?? 0;
    const [view, setView] = useState<CanvasView>(() => baseView(insetTop));
    // A glide the host asked for animates the view; any move of the person's own ends it.
    const [gliding, setGliding] = useState(false);
    const frame = useRef<HTMLDivElement>(null);
    const world = useRef<HTMLDivElement>(null);
    const drag = useRef<{
        pointerId: number;
        x: number;
        y: number;
        /** The press has travelled past `DRAG_THRESHOLD` and holds the pointer. */
        moving: boolean;
    } | null>(null);

    // eslint-disable-next-line happy-react/no-layout-effect -- a pinch and a modified wheel must cancel the page's own zoom, which a React wheel handler cannot do because React attaches wheel passively at the root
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
            setGliding(false);
            if (!zooming) {
                setView((current) => ({
                    ...current,
                    x: current.x - event.deltaX,
                    y: current.y - event.deltaY,
                }));
                return;
            }
            const rect = element.getBoundingClientRect();
            const factor = Math.pow(2, -event.deltaY / WHEEL_ZOOM_DIVISOR);
            setView((current) =>
                viewZoomed(
                    current,
                    current.scale * factor,
                    event.clientX - rect.left,
                    event.clientY - rect.top,
                ),
            );
        };
        element.addEventListener("wheel", wheel, { passive: false });
        return () => element.removeEventListener("wheel", wheel);
    }, []);

    const frameSize = () => {
        const rect = frame.current?.getBoundingClientRect();
        return { width: rect?.width ?? 0, height: rect?.height ?? 0 };
    };
    useImperativeHandle(props.control, () => ({
        glideTo(rect) {
            const size = frameSize();
            const room = { width: size.width, height: size.height - insetTop };
            setView((current) => {
                const scale =
                    current.scale < USABLE_SCALE ? scaleClamped(USABLE_SCALE) : current.scale;
                const width = rect.width * scale;
                const height = rect.height * scale;
                // Centred where it fits; its top left in from the frame's where it does not.
                const left =
                    width <= room.width - FIT_INSET * 2 ? (room.width - width) / 2 : FIT_INSET;
                const top =
                    height <= room.height - FIT_INSET * 2
                        ? insetTop + (room.height - height) / 2
                        : insetTop + FIT_INSET;
                return { x: left - rect.x * scale, y: top - rect.y * scale, scale };
            });
            setGliding(true);
        },
    }));

    const zoomBy = (direction: 1 | -1): void => {
        const size = frameSize();
        setView(
            viewZoomed(
                view,
                zoomStep(view.scale, direction),
                size.width / 2,
                insetTop + (size.height - insetTop) / 2,
            ),
        );
    };
    /** Everything on the canvas, centred in the frame, no larger than 100%. */
    const showEverything = (): void => {
        const content = world.current;
        if (!content) return;
        const size = frameSize();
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
            left = Math.min(left, (box.left - origin.left) / view.scale);
            top = Math.min(top, (box.top - origin.top) / view.scale);
            right = Math.max(right, (box.right - origin.left) / view.scale);
            bottom = Math.max(bottom, (box.bottom - origin.top) / view.scale);
        }
        const width = Math.max(1, right - left);
        const height = Math.max(1, bottom - top);
        const scale = scaleClamped(
            Math.min(
                1,
                (size.width - FIT_INSET * 2) / width,
                (size.height - insetTop - FIT_INSET * 2) / height,
            ),
        );
        setView({
            x: (size.width - width * scale) / 2 - left * scale,
            y: insetTop + (size.height - insetTop - height * scale) / 2 - top * scale,
            scale,
        });
    };

    const grid = CANVAS_GRID_UNIT * view.scale;
    return (
        <div
            className={["happy-infinite-canvas", props.className].filter(Boolean).join(" ")}
            data-gliding={gliding ? "" : undefined}
            data-happy-desktop-ui="infinite-canvas"
            data-testid={props["data-testid"]}
            onPointerCancel={(event) => {
                if (drag.current?.pointerId !== event.pointerId) return;
                drag.current = null;
                event.currentTarget.removeAttribute("data-dragging");
            }}
            onPointerDown={(event) => {
                if (event.button !== 0) return;
                setGliding(false);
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
                }
                drag.current = { ...held, x: event.clientX, y: event.clientY, moving: true };
                setView((previous) => ({ ...previous, x: previous.x + dx, y: previous.y + dy }));
            }}
            onPointerUp={(event) => {
                if (drag.current?.pointerId !== event.pointerId) return;
                drag.current = null;
                event.currentTarget.removeAttribute("data-dragging");
            }}
            ref={frame}
            style={
                {
                    ...props.style,
                    "--happy-canvas-grid": `${String(grid)}px`,
                    "--happy-canvas-x": `${String(view.x)}px`,
                    "--happy-canvas-y": `${String(view.y)}px`,
                } as CSSProperties
            }
        >
            <div
                className="happy-infinite-canvas__world"
                data-happy-desktop-ui="infinite-canvas-world"
                onTransitionEnd={(event) => {
                    // The world's own glide, not a card's on it.
                    if (event.target === event.currentTarget) setGliding(false);
                }}
                ref={world}
                style={{
                    transform: `translate(${String(view.x)}px, ${String(view.y)}px) scale(${String(view.scale)})`,
                }}
            >
                {props.children}
            </div>
            <div
                className="happy-infinite-canvas__tools"
                data-happy-desktop-ui="infinite-canvas-tools"
            >
                <Button
                    aria-label="Zoom out"
                    disabled={view.scale <= ZOOM_MIN + SCALE_EPSILON}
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
                    {`${String(Math.round(view.scale * 100))}%`}
                </span>
                <Button
                    aria-label="Zoom in"
                    disabled={view.scale >= ZOOM_MAX - SCALE_EPSILON}
                    iconOnly
                    onClick={() => zoomBy(1)}
                    size="small"
                    variant="ghost"
                >
                    <Octicon name="zoom-in" size={14} />
                </Button>
                <span className="happy-infinite-canvas__divider" />
                <Button
                    aria-label="Show everything"
                    iconOnly
                    onClick={showEverything}
                    size="small"
                    title="Show everything"
                    variant="ghost"
                >
                    <Ionicon name="scan-outline" size={14} />
                </Button>
                <Button
                    aria-label="Focus on base"
                    iconOnly
                    onClick={() => setView(baseView(insetTop))}
                    size="small"
                    title="Focus on base"
                    variant="ghost"
                >
                    <Icon name="locate" size={14} />
                </Button>
            </div>
        </div>
    );
}
