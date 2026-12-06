import { partitionComponentProps } from "./componentProps";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { IconName } from "./Icon";
import type { TransferZoneState } from "./tabTransfer";
import { TransferZone } from "./TransferZone";

/** The split sizes a divider settles on by itself, as main:side. */
export type TaskLayoutSnapRatio = "3:1" | "2:1" | "1:1" | "1:2" | "1:3";

/**
 * How a split shares its room. A snapped split follows the window, each pane
 * keeping its share; a fixed one holds one pane at a pixel width and gives the
 * other whatever is left.
 */
export type TaskLayoutSplitSize =
    | { readonly kind: "snap"; readonly ratio: TaskLayoutSnapRatio }
    | { readonly kind: "fixed"; readonly pane: "main" | "side"; readonly px: number };

/** One place a carried tab, artifact, or chat can be dropped onto the main pane. */
export interface TaskLayoutDropTarget {
    /** The `TransferZone` id a drag names to drop here. */
    readonly id: string;
    /** What dropping here does: "Open to the side". */
    readonly label: string;
    readonly icon?: IconName;
    /** Forces the target's appearance; a live drag draws the same two itself. */
    readonly state?: TransferZoneState;
}

export type TaskLayoutProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** The main pane. Alone, it is the whole layout. */
    main: ReactNode;
    /** The side pane; giving one makes the layout a split. */
    side?: ReactNode;
    /** How the split shares its room. Absent, main takes three parts of four. */
    size?: TaskLayoutSplitSize | null;
    /** Reports the size the divider was let go at. The owner keeps it. */
    onSizeChange?: (size: TaskLayoutSplitSize) => void;
    /**
     * A chat floated over the bottom of the main pane, usually a
     * `FloatingChat`. It is laid over the pane, which keeps its whole box.
     */
    floating?: ReactNode;
    /** The narrowest either pane may be dragged to. */
    paneMinWidth?: number;
    /** Accessible name of the divider. */
    dividerLabel?: string;
    /**
     * Forces the divider's dragging appearance at this size, with its snap
     * guides and readout, so a blueprint or a test can show it without a
     * pointer.
     */
    dividerPreview?: TaskLayoutSplitSize;
    /**
     * Where a carried item may be dropped onto the main pane, drawn over the
     * box each would take: the trailing edge that becomes the side pane, and
     * the bottom lane a floated chat stands in. Absent, neither is drawn.
     */
    dropTargets?: {
        readonly side?: TaskLayoutDropTarget;
        readonly floating?: TaskLayoutDropTarget;
    };
};

/** Main's share of the room at each snap point, leading edge first. */
const SNAPS: readonly {
    readonly ratio: TaskLayoutSnapRatio;
    readonly main: number;
    readonly side: number;
}[] = [
    { ratio: "1:3", main: 1, side: 3 },
    { ratio: "1:2", main: 1, side: 2 },
    { ratio: "1:1", main: 1, side: 1 },
    { ratio: "2:1", main: 2, side: 1 },
    { ratio: "3:1", main: 3, side: 1 },
];
const DEFAULT_SIZE: TaskLayoutSplitSize = { kind: "snap", ratio: "3:1" };
const PANE_MIN_WIDTH = 280;
/** How near a snap point the divider is taken to it, in CSS pixels. */
const SNAP_DISTANCE = 12;
const KEYBOARD_STEP = 16;

function snapOf(ratio: TaskLayoutSnapRatio) {
    return SNAPS.find((snap) => snap.ratio === ratio) ?? SNAPS[4]!;
}

/** The main pane's width under `size`, in a layout `total` wide. */
function mainWidthOf(size: TaskLayoutSplitSize, total: number): number {
    if (size.kind === "fixed") return size.pane === "main" ? size.px : total - size.px;
    const snap = snapOf(size.ratio);
    return (total * snap.main) / (snap.main + snap.side);
}

/**
 * The size a divider standing `mainWidth` from the layout's leading edge
 * means. Within reach of a snap point both panes can afford, it is that
 * ratio; anywhere else it is the narrower pane held at its pixel width, so
 * the pane the reader sized keeps its size as the window changes.
 */
export function taskLayoutSizeAt(
    mainWidth: number,
    total: number,
    paneMinWidth: number = PANE_MIN_WIDTH,
): TaskLayoutSplitSize {
    const min = Math.min(paneMinWidth, total / 2);
    const main = Math.min(total - min, Math.max(min, mainWidth));
    for (const snap of SNAPS) {
        const at = (total * snap.main) / (snap.main + snap.side);
        if (at < min || total - at < min) continue;
        if (Math.abs(at - main) <= SNAP_DISTANCE) return { kind: "snap", ratio: snap.ratio };
    }
    return main <= total - main
        ? { kind: "fixed", pane: "main", px: Math.round(main) }
        : { kind: "fixed", pane: "side", px: Math.round(total - main) };
}

/**
 * A pane's share of the row. A snapped main takes its share of the room beside
 * the 1px divider, rounded to a whole pixel, and the side takes what is left:
 * the divider then always stands on the pixel grid, where two panes sized by
 * `flex-grow` alone would meet between pixels at most window widths.
 */
function paneStyle(size: TaskLayoutSplitSize, pane: "main" | "side", min: number): CSSProperties {
    if (size.kind === "snap") {
        const snap = snapOf(size.ratio);
        return pane === "main"
            ? {
                  flex: `0 1 round(calc((100% - 1px) * ${String(snap.main)} / ${String(snap.main + snap.side)}), 1px)`,
                  minWidth: min,
              }
            : { flex: "1 1 0px", minWidth: min };
    }
    return size.pane === pane
        ? { flex: `0 0 ${String(size.px)}px`, minWidth: min }
        : { flex: "1 1 0px", minWidth: min };
}

/** What the readout on a dragged divider says: the ratio, or the held width. */
function sizeText(size: TaskLayoutSplitSize): string {
    return size.kind === "snap" ? size.ratio : `${String(size.px)} px`;
}

/**
 * C-377 TaskLayout — a task's panes: one main pane, optionally a side pane
 * across a divider, optionally a chat floated over the bottom of main.
 *
 * It draws no header and no chrome of its own. A pane's tabs and controls are
 * the pane's, passed in whole; the layout only decides where each pane stands
 * and how wide it is.
 *
 * The divider follows the pointer and is taken to the nearest of five snap
 * points when it comes within 12px of one: main to side at 1:3, 1:2, 1:1, 2:1,
 * and 3:1. Let go there, the split is that ratio and follows the window. Let
 * go anywhere else, the narrower pane is held at the width it was given. While
 * it is held the snap points are marked along the top edge and the divider
 * says what it would settle on. Neither pane goes below `paneMinWidth`, and a
 * snap point one of them could not afford is not offered.
 *
 * A floated chat and the drop targets are painted over the main pane, never
 * laid out beside it: floating a chat, arming a drop, and showing the snap
 * guides move nothing under them.
 */
export function TaskLayout(props: TaskLayoutProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "dividerLabel",
        "dividerPreview",
        "dropTargets",
        "floating",
        "main",
        "onSizeChange",
        "paneMinWidth",
        "side",
        "size",
        "style",
    ]);
    const root = useRef<HTMLDivElement>(null);
    // One drag in flight: what the divider would settle on, and the room it is
    // being dragged in, read at pointer-down so the snap points hold still.
    const drag = useRef<{ total: number; left: number; size: TaskLayoutSplitSize } | null>(null);
    const [dragSize, setDragSize] = useState<TaskLayoutSplitSize>();
    const [dragTotal, setDragTotal] = useState<number>();
    const min = local.paneMinWidth ?? PANE_MIN_WIDTH;
    const split = local.side !== undefined && local.side !== null;
    const settled = local.size ?? DEFAULT_SIZE;
    const size = dragSize ?? local.dividerPreview ?? settled;
    const dragging = dragSize !== undefined || local.dividerPreview !== undefined;
    const dragEnd = () => {
        const current = drag.current;
        if (!current) return;
        drag.current = null;
        setDragSize(undefined);
        setDragTotal(undefined);
        local.onSizeChange?.(current.size);
    };
    const keyboardResize = (delta: number | "start" | "end") => {
        const bounds = root.current?.getBoundingClientRect();
        if (!bounds) return;
        const from = mainWidthOf(settled, bounds.width);
        const to = delta === "start" ? 0 : delta === "end" ? bounds.width : from + delta;
        local.onSizeChange?.(taskLayoutSizeAt(to, bounds.width, min));
    };
    const snapAffordable = (snap: (typeof SNAPS)[number]) => {
        if (dragTotal === undefined) return true;
        const at = (dragTotal * snap.main) / (snap.main + snap.side);
        const floor = Math.min(min, dragTotal / 2);
        return at >= floor && dragTotal - at >= floor;
    };
    return (
        <div
            {...rest}
            className={["happy-task-layout", local.className].filter(Boolean).join(" ")}
            data-dragging={dragging ? "" : undefined}
            data-happy-desktop-ui="task-layout"
            data-kind={split ? "split" : local.floating ? "overlay" : "single"}
            ref={root}
            style={local.style}
        >
            <div
                className="happy-task-layout__pane"
                data-happy-desktop-ui="task-layout-main"
                data-pane="main"
                style={split ? paneStyle(size, "main", min) : undefined}
            >
                {local.main}
                {local.dropTargets?.side ? (
                    <div
                        className="happy-task-layout__drop"
                        data-happy-desktop-ui="task-layout-drop-side"
                        data-target="side"
                    >
                        <TransferZone
                            icon={local.dropTargets.side.icon ?? "panel-expand"}
                            id={local.dropTargets.side.id}
                            label={local.dropTargets.side.label}
                            placement="overlay"
                            state={local.dropTargets.side.state}
                        />
                    </div>
                ) : null}
                {local.dropTargets?.floating ? (
                    <div
                        className="happy-task-layout__drop"
                        data-happy-desktop-ui="task-layout-drop-floating"
                        data-target="floating"
                    >
                        <TransferZone
                            icon={local.dropTargets.floating.icon ?? "chat"}
                            id={local.dropTargets.floating.id}
                            label={local.dropTargets.floating.label}
                            placement="overlay"
                            state={local.dropTargets.floating.state}
                        />
                    </div>
                ) : null}
                {local.floating ? (
                    <div
                        className="happy-task-layout__floating"
                        data-happy-desktop-ui="task-layout-floating"
                    >
                        {local.floating}
                    </div>
                ) : null}
            </div>
            {split ? (
                <div
                    aria-label={local.dividerLabel ?? "Resize panes"}
                    aria-orientation="vertical"
                    aria-valuetext={sizeText(size)}
                    className="happy-task-layout__divider"
                    data-happy-desktop-ui="task-layout-divider"
                    data-snapped={dragging && size.kind === "snap" ? "" : undefined}
                    onKeyDown={(event) => {
                        if (event.key === "ArrowLeft") keyboardResize(-KEYBOARD_STEP);
                        else if (event.key === "ArrowRight") keyboardResize(KEYBOARD_STEP);
                        else if (event.key === "Home") keyboardResize("start");
                        else if (event.key === "End") keyboardResize("end");
                        else return;
                        event.preventDefault();
                    }}
                    onLostPointerCapture={dragEnd}
                    onPointerCancel={dragEnd}
                    onPointerDown={(event) => {
                        const bounds = root.current?.getBoundingClientRect();
                        if (event.button !== 0 || !bounds) return;
                        event.preventDefault();
                        event.currentTarget.setPointerCapture(event.pointerId);
                        const at = taskLayoutSizeAt(event.clientX - bounds.left, bounds.width, min);
                        drag.current = { total: bounds.width, left: bounds.left, size: at };
                        setDragTotal(bounds.width);
                        setDragSize(at);
                    }}
                    onPointerMove={(event) => {
                        const current = drag.current;
                        if (!current) return;
                        const at = taskLayoutSizeAt(
                            event.clientX - current.left,
                            current.total,
                            min,
                        );
                        current.size = at;
                        setDragSize(at);
                    }}
                    onPointerUp={dragEnd}
                    role="separator"
                    // A window splitter takes keyboard focus (WAI-ARIA), so the
                    // arrow, Home, and End keys above reach it without a pointer.
                    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable resize separator
                    tabIndex={0}
                >
                    {dragging ? (
                        <span
                            className="happy-task-layout__readout"
                            data-happy-desktop-ui="task-layout-readout"
                        >
                            {sizeText(size)}
                        </span>
                    ) : null}
                </div>
            ) : null}
            {split ? (
                <div
                    className="happy-task-layout__pane"
                    data-happy-desktop-ui="task-layout-side"
                    data-pane="side"
                    style={paneStyle(size, "side", min)}
                >
                    {local.side}
                </div>
            ) : null}
            {split && dragging ? (
                <div
                    aria-hidden="true"
                    className="happy-task-layout__guides"
                    data-happy-desktop-ui="task-layout-guides"
                >
                    {SNAPS.filter(snapAffordable).map((snap) => (
                        <span
                            className="happy-task-layout__guide"
                            data-active={
                                size.kind === "snap" && size.ratio === snap.ratio ? "" : undefined
                            }
                            data-happy-desktop-ui="task-layout-guide"
                            key={snap.ratio}
                            style={{
                                left: `${String((100 * snap.main) / (snap.main + snap.side))}%`,
                            }}
                        >
                            <span className="happy-task-layout__guide-label">{snap.ratio}</span>
                            <span className="happy-task-layout__guide-tick" />
                        </span>
                    ))}
                </div>
            ) : null}
        </div>
    );
}
