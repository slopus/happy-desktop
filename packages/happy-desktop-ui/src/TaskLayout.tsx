import { t } from "happy-desktop-i18n";
import { partitionComponentProps } from "./componentProps";
import {
    Activity,
    use,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
    type TransitionEvent,
} from "react";
import { AppShellHeaderPillContext } from "./AppShell";
import { Button } from "./Button";
import { HeaderPill, type HeaderPillAppearance } from "./HeaderPill";
import type { IconName } from "./Icon";
import type { KeyboardShortcut } from "./keyboardShortcut";
import { useMovableViewInput } from "./MovableView";
import { Tooltip } from "./Tooltip";
import { TransferZone } from "./TransferZone";

/**
 * How a split shares its room.
 *
 * A ratio follows the window, each pane keeping its share: `main` parts to
 * `side` parts, as whole numbers. A fixed split holds the side pane at a pixel
 * width and gives main whatever is left, so it is main that answers to the
 * window being resized. A sidebar split holds the side pane at the width of
 * the window's sidebar (`AppShell`), so the two edges of the window match and
 * resizing the sidebar resizes the side pane with it.
 */
export type TaskLayoutSplitSize =
    | { readonly kind: "ratio"; readonly main: number; readonly side: number }
    | { readonly kind: "fixed"; readonly side: number }
    | { readonly kind: "sidebar" };

export type TaskLayoutPaneName = "main" | "side";

/** Where the keyboard acts: a pane, or the peek laid over main. */
export type TaskLayoutFocus = TaskLayoutPaneName | "peek";

/** One place a carried tab, artifact, or chat can be dropped. */
export interface TaskLayoutDropTarget {
    /** The `TransferZone` id a drag names to drop here. */
    readonly id: string;
    /** What dropping here does: "Open to the side". */
    readonly label: string;
    readonly icon?: IconName;
}

export type TaskLayoutProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** The main pane. Alone, it is the whole layout. */
    main: ReactNode;
    /** The side pane; giving one makes the layout a split. */
    side?: ReactNode;
    /**
     * How the split shares its room, kept by the owner, which hears every
     * change through `onSizeChange`; `null` is the size nobody has set, main
     * taking two parts of three. Absent, the layout keeps the size itself,
     * starting at `defaultSize`.
     */
    size?: TaskLayoutSplitSize | null;
    /** A new layout arrives at its own size, without remounting the panes. */
    motionScope?: string;
    /** The size a layout that keeps its own starts at. */
    defaultSize?: TaskLayoutSplitSize;
    /**
     * Reports the size the divider was let go at, or the sidebar size a
     * double-click on it asks for.
     */
    onSizeChange?: (size: TaskLayoutSplitSize) => void;
    /**
     * Folds the side pane away. It stays mounted, so what it shows is there
     * when it opens again, and main takes the whole width meanwhile.
     */
    sideCollapsed?: boolean;
    /**
     * Supplying it gives the side pane its show and hide control, at main's
     * trailing top corner, outside the side pane, whether that pane is open,
     * folded away, or absent. Pressed without a side pane, it asks for one,
     * and the owner says what it holds.
     */
    onSideCollapsedChange?: (collapsed: boolean) => void;
    /**
     * Supplying it gives main's top corner an add control, just before the
     * side pane's show and hide control: what is added goes to the side.
     */
    onAdd?: () => void;
    /** Announced on the side pane's show and hide control. */
    sideToggleShortcut?: KeyboardShortcut;
    /**
     * Stands main's corner controls in a `HeaderPill` of this look, for a main
     * pane whose content runs under the top band, and the window's other
     * header controls follow it (app-shell.css). Absent, they stand bare.
     */
    controlsAppearance?: HeaderPillAppearance;
    /**
     * A second pill over main's top band, such as who else is here and the
     * link to share: its trailing edge on the content column's, the edge the
     * composer ends at, or just before main's corner controls once main is too
     * narrow for that. It grows toward the leading edge, and nothing in main
     * moves for it. Drawn only with `controlsAppearance`.
     */
    mainControls?: { readonly label: string; readonly content: ReactNode };
    /**
     * A chat floated over the bottom of the main pane, usually a
     * `ConversationChatCard`. It is laid over the pane, which keeps its whole box.
     */
    floating?: ReactNode;
    /**
     * A peek laid over the main pane, usually a `PeekSheet`. Main keeps its
     * whole box and everything in it, out of reach until the peek goes; the
     * side pane stays as it is and usable. Focus inside it is the `peek`
     * focus.
     */
    peek?: ReactNode;
    /**
     * The narrowest main may be beside an open side pane: no drag, snap, or
     * held side width puts it under this, and a held side gives way to it as
     * the window narrows. A layout too narrow for it beside the side pane's
     * minimum lays the side pane over main, which keeps its own layout
     * underneath and cannot be reached until the side pane is folded away.
     */
    mainReadableWidth?: number;
    /**
     * Which pane has focus, kept by the owner, which hears every press and
     * focus move into a pane through `onFocusChange`. A pane that is not on
     * screen falls back to main. When it changes to a pane the browser's
     * focus is not in — Back, Forward, a fold — focus is put back where it
     * last was in that pane, the message box included. Absent, the layout
     * keeps it itself.
     */
    focus?: TaskLayoutFocus;
    /** Reports the pane the reader pressed in or moved focus into. */
    onFocusChange?: (pane: TaskLayoutFocus) => void;
    /**
     * Where a carried item may be dropped. `main` and `side` are the panes
     * themselves, each a whole region. `split` and `floating` are drawn over
     * the main pane, over the box each would take: the trailing edge a side
     * pane opens along, and the bottom lane a floated chat stands in. Absent,
     * none is drawn.
     */
    dropTargets?: {
        readonly main?: TaskLayoutDropTarget;
        readonly side?: TaskLayoutDropTarget;
        readonly split?: TaskLayoutDropTarget;
        readonly floating?: TaskLayoutDropTarget;
    };
};

/** The sizes a divider settles on by itself, as main to side, leading edge first. */
const SNAPS: readonly { readonly main: number; readonly side: number }[] = [
    { main: 1, side: 2 },
    { main: 1, side: 1 },
    { main: 2, side: 1 },
];
/** What a split is before anyone has sized it. */
const TASK_LAYOUT_DEFAULT_SIZE: TaskLayoutSplitSize = { kind: "ratio", main: 2, side: 1 };
const PANE_MIN_WIDTH = 280;
/** How near a snap point the divider is taken to it, in CSS pixels. */
const SNAP_DISTANCE = 12;
const KEYBOARD_STEP = 16;
/**
 * The divider's own share of the row where nothing says otherwise. A theme
 * may widen it (`--happy-task-layout-divider`, which the cards' gap sets), so
 * its width is read from the page and never assumed.
 */
const DIVIDER_WIDTH = 1;
/** The divider's width in CSS, which every style below that places a pane reads. */
const DIVIDER_CSS = `var(--happy-task-layout-divider, ${String(DIVIDER_WIDTH)}px)`;
/**
 * The sidebar's width as `AppShell` publishes it to the workspace, with its
 * default where no shell around the layout publishes one.
 */
const SIDEBAR_WIDTH_PROPERTY = "--happy-app-shell-sidebar-width";
const SIDEBAR_WIDTH_DEFAULT = 288;
const SIDEBAR_WIDTH_CSS = `var(${SIDEBAR_WIDTH_PROPERTY}, ${String(SIDEBAR_WIDTH_DEFAULT)}px)`;
/** On the page's root while a divider is held. */
const DRAGGING_ROOT_ATTRIBUTE = "data-task-layout-dragging";

/** The divider's width as the page draws it, under `node`, the layout. */
function dividerWidthRead(node: HTMLElement): number {
    const width = parseFloat(
        getComputedStyle(node).getPropertyValue("--happy-task-layout-divider"),
    );
    return Number.isFinite(width) && width >= 0 ? width : DIVIDER_WIDTH;
}

/** The sidebar's width as the page draws it, under `node`, the layout. */
function sidebarWidthRead(node: HTMLElement): number {
    const width = parseFloat(getComputedStyle(node).getPropertyValue(SIDEBAR_WIDTH_PROPERTY));
    return Number.isFinite(width) && width > 0 ? width : SIDEBAR_WIDTH_DEFAULT;
}

/** `size` with a sidebar split read as the side's width it stands at under `node`. */
function sizeMeasured(
    size: TaskLayoutSplitSize,
    node: HTMLElement,
): Exclude<TaskLayoutSplitSize, { kind: "sidebar" }> {
    return size.kind === "sidebar" ? { kind: "fixed", side: sidebarWidthRead(node) } : size;
}

/** Main's width at a ratio, in a layout `total` wide, on the pixel grid. */
function ratioMainWidth(main: number, side: number, total: number, divider: number): number {
    return Math.round(((total - divider) * main) / (main + side));
}

/**
 * The narrowest each pane may be in a layout `total` wide: the side its
 * minimum, and main its own floor where the room allows it beside that.
 */
function paneFloors(
    total: number,
    divider: number,
    paneMinWidth: number,
    mainMinWidth: number,
): { readonly main: number; readonly side: number } {
    const room = total - divider;
    const side = Math.min(paneMinWidth, room / 2);
    return { main: Math.max(side, Math.min(mainMinWidth, room - side)), side };
}

/**
 * The main pane's width under `size`, in a layout `total` wide, as drawn:
 * a size that would leave either pane under its floor stands at the floor.
 */
function mainWidthOf(
    size: Exclude<TaskLayoutSplitSize, { kind: "sidebar" }>,
    total: number,
    divider: number,
    paneMinWidth: number,
    mainMinWidth: number,
): number {
    const floors = paneFloors(total, divider, paneMinWidth, mainMinWidth);
    const room = total - divider;
    const main =
        size.kind === "fixed"
            ? room - size.side
            : ratioMainWidth(size.main, size.side, total, divider);
    return Math.min(room - floors.side, Math.max(floors.main, main));
}

/**
 * Where main ends with the side pane at the sidebar's width, in a layout
 * `total` wide, or undefined where either pane could not afford it.
 */
function sidebarMainWidth(
    sidebarWidth: number,
    total: number,
    divider: number,
    paneMinWidth: number,
    mainMinWidth: number,
): number | undefined {
    const room = total - divider;
    const floors = paneFloors(total, divider, paneMinWidth, mainMinWidth);
    const at = Math.round(room - sidebarWidth);
    return at < floors.main || room - at < floors.side ? undefined : at;
}

/**
 * The size a divider standing `mainWidth` from the layout's leading edge
 * means. Within reach of a snap point both panes can afford, it is that
 * ratio, or the sidebar's width where `sidebarWidth` offers that point and it
 * is the nearest; anywhere else it is the side pane held at the width it then
 * has, so the pane the reader sized keeps its size and main follows the
 * window. Both are main's widths, so the reach is the same on either side of
 * a snap point, measured from the line to the snap point's tick.
 */
export function taskLayoutSizeAt(
    mainWidth: number,
    total: number,
    divider: number = DIVIDER_WIDTH,
    paneMinWidth: number = PANE_MIN_WIDTH,
    mainMinWidth: number = paneMinWidth,
    sidebarWidth?: number,
): TaskLayoutSplitSize {
    const room = total - divider;
    const floors = paneFloors(total, divider, paneMinWidth, mainMinWidth);
    const main = Math.min(room - floors.side, Math.max(floors.main, mainWidth));
    let nearest: { size: TaskLayoutSplitSize; distance: number } | undefined;
    for (const snap of SNAPS) {
        const at = ratioMainWidth(snap.main, snap.side, total, divider);
        if (at < floors.main || room - at < floors.side) continue;
        const distance = Math.abs(at - main);
        if (distance <= SNAP_DISTANCE && (nearest === undefined || distance < nearest.distance))
            nearest = { size: { kind: "ratio", ...snap }, distance };
    }
    const sidebarAt =
        sidebarWidth === undefined
            ? undefined
            : sidebarMainWidth(sidebarWidth, total, divider, paneMinWidth, mainMinWidth);
    if (sidebarAt !== undefined) {
        const distance = Math.abs(sidebarAt - main);
        // On a tie it is the sidebar's: it is the more particular of the two.
        if (distance <= SNAP_DISTANCE && (nearest === undefined || distance <= nearest.distance))
            nearest = { size: { kind: "sidebar" }, distance };
    }
    return nearest?.size ?? { kind: "fixed", side: Math.round(room - main) };
}

/** Main's share of the row at a ratio, as CSS: rounded to a whole pixel. */
function ratioMainCss(size: { readonly main: number; readonly side: number }): string {
    return `round(calc((100% - ${DIVIDER_CSS}) * ${String(size.main)} / ${String(size.main + size.side)}), 1px)`;
}

/** The side pane's held width in CSS: its pixels, or the sidebar's. */
function sideHeldCss(size: Exclude<TaskLayoutSplitSize, { kind: "ratio" }>): string {
    return size.kind === "fixed" ? `${String(size.side)}px` : SIDEBAR_WIDTH_CSS;
}

/**
 * A pane's share of the row. At a ratio main takes its share of the room
 * beside the divider, rounded to a whole pixel, and the side takes what
 * is left: the divider then always stands on the pixel grid, where two panes
 * sized by `flex-grow` alone would meet between pixels at most window widths.
 * A fixed side keeps its width until main is down to its floor, and then
 * gives way as the window narrows, down to its own; a ratio that would put
 * main under its floor holds main there. Either way it is the browser that
 * resolves it, so the divider follows the window's edge continuously.
 */
function paneStyle(
    size: TaskLayoutSplitSize,
    pane: "main" | "side",
    min: number,
    mainMin: number,
): CSSProperties {
    if (size.kind === "ratio")
        return pane === "main"
            ? { flex: `0 1 ${ratioMainCss(size)}`, minWidth: mainMin }
            : { flex: "1 1 0px", minWidth: min };
    return pane === "side"
        ? { flex: `0 1 ${sideHeldCss(size)}`, minWidth: min }
        : { flex: "1 1 0px", minWidth: mainMin };
}

/**
 * How far main's trailing edge stands in from the layout's, beside an open
 * side pane: the side pane and the divider, as the row resolves them under
 * `paneStyle`. It is CSS of the layout's own width, so whatever resizes the
 * layout, such as the sidebar beside it being dragged, moves what stands at
 * main's corner in the same frame as the panes, with nothing measured first.
 */
function mainEndInset(size: TaskLayoutSplitSize, min: number, mainMin: number): string {
    if (size.kind === "ratio")
        return `calc(100% - clamp(${String(mainMin)}px, ${ratioMainCss(size)}, calc(100% - ${DIVIDER_CSS} - ${String(min)}px)))`;
    return `min(calc(100% - ${String(mainMin)}px), calc(${DIVIDER_CSS} + max(${sideHeldCss(size)}, ${String(min)}px)))`;
}

/** What the readout on a dragged divider says: the ratio, the side's held width, or the sidebar's. */
function sizeText(size: TaskLayoutSplitSize): string {
    switch (size.kind) {
        case "ratio":
            return `${String(size.main)}:${String(size.side)}`;
        case "fixed":
            return `${String(size.side)} px`;
        case "sidebar":
            return t().shell.taskLayout.syncGuide;
    }
}

/** Whether a dialog over the window holds the focus, which is its own to give back. */
function focusInDialog(): boolean {
    return (
        document.activeElement?.closest(".happy-modal-overlay:not([data-backdrop], [inert])") !=
        null
    );
}

/**
 * C-377 TaskLayout — a task's panes: one main pane, optionally a side pane
 * across a divider, optionally a chat floated over the bottom of main.
 *
 * It draws no header and no chrome of its own. A pane's tabs and controls are
 * the pane's, passed in whole; the layout only decides where each pane stands
 * and how wide it is.
 *
 * The divider follows the pointer and is taken to the nearest of three snap
 * points when it comes within 12px of one: main to side at 1:2, 1:1, and 2:1.
 * Let go there, the split is that ratio and follows the window. Let go
 * anywhere else, the side pane is held at the width it was given and main
 * takes the rest, so resizing the window resizes main. While the divider is
 * held the snap points are marked along the top edge and the divider says
 * what it would settle on. Neither pane goes below 280px, and a snap
 * point one of them could not afford is not offered. Double-clicking the
 * divider holds the side pane at the sidebar's width, and it follows the
 * sidebar from then on, until the divider is dragged again.
 *
 * The side pane can be folded away. Its show and hide control belongs to the
 * side pane: it stands at the leading end of that pane's top band while the
 * pane is open, and at the layout's trailing top corner while it is folded.
 *
 * A floated chat and the drop targets are painted over the panes, never laid
 * out beside them: floating a chat, arming a drop, and showing the snap
 * guides move nothing under them.
 */
export function TaskLayout(props: TaskLayoutProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "controlsAppearance",
        "defaultSize",
        "dropTargets",
        "floating",
        "peek",
        "main",
        "mainControls",
        "mainReadableWidth",
        "motionScope",
        "onAdd",
        "focus",
        "onFocusChange",
        "onSideCollapsedChange",
        "onSizeChange",
        "side",
        "sideCollapsed",
        "sideToggleShortcut",
        "size",
        "style",
    ]);
    const root = useRef<HTMLDivElement>(null);
    // One drag in flight: what the divider would settle on, and the room it is
    // being dragged in, read at pointer-down so the snap points hold still.
    const drag = useRef<{
        total: number;
        left: number;
        divider: number;
        /**
         * How far right of the divider's leading edge the pointer took hold
         * of it, so the divider keeps that distance from the pointer instead
         * of jumping to it, and a snap point is reached at the same distance
         * from its tick on either side.
         */
        grab: number;
        /** The sidebar's width, which the divider also snaps to. */
        sidebar: number;
        size: TaskLayoutSplitSize;
        /** Stops listening for the window losing focus, which ends the drag too, and clears the root's mark. */
        unlisten: () => void;
    } | null>(null);
    // eslint-disable-next-line happy-react/no-layout-effect -- a layout gone mid-drag never sees the release, so it lets go of the window's blur listener and the root's mark itself
    useLayoutEffect(
        () => () => {
            drag.current?.unlisten();
            drag.current = null;
        },
        [],
    );
    const [dragSize, setDragSize] = useState<TaskLayoutSplitSize>();
    const [dragRoom, setDragRoom] = useState<{
        total: number;
        divider: number;
        sidebar: number;
    }>();
    const min = PANE_MIN_WIDTH;
    // Main's floor beside the side pane, which the takeover below starts
    // under: the two agree, so main is never narrower than it beside one.
    const mainMin = Math.max(min, local.mainReadableWidth ?? min);
    const split = local.side !== undefined && local.side !== null;
    const collapsed = split && local.sideCollapsed === true;
    const [width, setWidth] = useState(0);
    const [divider, setDivider] = useState(DIVIDER_WIDTH);
    const headerPillShow = use(AppShellHeaderPillContext);
    const headerPill = local.controlsAppearance !== undefined;
    // The layout's own width, so the side pane can tell when main beside it
    // would be too narrow to read. React Compiler keeps this callback's
    // identity, so the observer lives as long as the node.
    const widthRef = (node: HTMLDivElement | null) => {
        root.current = node;
        if (node === null) return;
        const headerPillHide = headerPill ? headerPillShow?.() : undefined;
        setWidth(Math.round(node.getBoundingClientRect().width));
        setDivider(dividerWidthRead(node));
        const observer = new ResizeObserver(([entry]) => {
            if (!entry) return;
            setWidth(Math.round(entry.contentRect.width));
            setDivider(dividerWidthRead(node));
        });
        observer.observe(node);
        return () => {
            observer.disconnect();
            headerPillHide?.();
        };
    };
    const takeover =
        split &&
        !collapsed &&
        local.mainReadableWidth !== undefined &&
        width > 0 &&
        width < min + divider + local.mainReadableWidth;
    // Kept here only where the owner keeps no focus of its own.
    const [focusLocal, setFocusLocal] = useState<TaskLayoutFocus>("main");
    const focusedPane = local.focus ?? focusLocal;
    // The pane focus was last moved to, to tell a move made here from one
    // the owner made, such as Back.
    const focusShownBefore = useRef<TaskLayoutFocus>("main");
    // The element focus last stood on in each pane, to hand it back.
    const paneFocused = useRef<Partial<Record<TaskLayoutFocus, HTMLElement>>>({});
    const paneOf = (target: EventTarget | null): TaskLayoutFocus | undefined => {
        if (!(target instanceof Element)) return undefined;
        // Moving the boundary changes geometry, not which pane the keys act on.
        if (target.closest('[data-happy-desktop-ui="task-layout-divider"]')) return undefined;
        const pane = target.closest<HTMLElement>("[data-task-layout-pane]");
        if (pane?.closest('[data-happy-desktop-ui="task-layout"]') !== root.current)
            return undefined;
        const name = pane?.dataset.taskLayoutPane;
        return name === "side" ? "side" : name === "peek" ? "peek" : "main";
    };
    const paneFocusRead = (target: EventTarget | null): void => {
        const name = paneOf(target);
        if (name === undefined || name === focusedPane) return;
        // The reader put focus there themselves: nothing is handed back.
        focusShownBefore.current = name;
        setFocusLocal(name);
        local.onFocusChange?.(name);
    };
    const shownFocus: TaskLayoutFocus =
        focusedPane === "side" ? (split && !collapsed ? "side" : "main") : focusedPane;
    const paneNodeOf = (name: TaskLayoutFocus): HTMLElement | null | undefined =>
        root.current?.querySelector<HTMLElement>(
            `:scope > [data-task-layout-pane="${name}"], :scope > [data-task-layout-pane="main"] > [data-task-layout-pane="${name}"]`,
        );
    // eslint-disable-next-line happy-react/no-layout-effect -- focus moved by the owner (Back, Forward, a fold) has to move the browser's real focus into that pane, after the commit that shows it; nothing is kept beyond the call
    useLayoutEffect(() => {
        if (focusShownBefore.current === shownFocus) return;
        focusShownBefore.current = shownFocus;
        const pane = paneNodeOf(shownFocus);
        if (!pane || pane.contains(document.activeElement) || focusInDialog()) return;
        const last = paneFocused.current[shownFocus];
        if (last?.isConnected && pane.contains(last) && !last.closest("[inert]")) {
            last.focus({ preventScroll: true });
            return;
        }
        // A peek names where its keys are read: inside it, under its own
        // handlers, not on the layer that holds it.
        (pane.querySelector<HTMLElement>("[data-task-layout-focus]") ?? pane).focus({
            preventScroll: true,
        });
    }, [shownFocus]);
    // Where focus was before a side pane took main over, to hand back after.
    const lastFocus = useRef<HTMLElement | null>(null);
    const takeoverFocus = useRef<{ element: HTMLElement | null } | undefined>(undefined);
    const sideNode = useRef<HTMLDivElement>(null);
    const focusEntered = (target: EventTarget | null): void => {
        if (target instanceof HTMLElement) {
            if (!takeover) lastFocus.current = target;
            const name = paneOf(target);
            if (name !== undefined) paneFocused.current[name] = target;
        }
        paneFocusRead(target);
    };
    useMovableViewInput(root, { focused: focusEntered, pressed: paneFocusRead });
    // eslint-disable-next-line happy-react/no-layout-effect -- a takeover changes real browser focus after inert commits; the prior focused node is recorded by focus events before that commit so the mounted draft and selection can be restored
    useLayoutEffect(() => {
        const side = sideNode.current;
        if (takeover) {
            takeoverFocus.current ??= { element: lastFocus.current };
            if (side && !side.contains(document.activeElement) && !focusInDialog()) {
                const control = Array.from(
                    side.querySelectorAll<HTMLElement>(
                        'button:not([disabled]), input:not([disabled], [type="hidden"]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
                    ),
                ).find((element) => element.checkVisibility() && !element.closest("[inert]"));
                (control ?? side).focus({ preventScroll: true });
            }
            return;
        }
        const restore = takeoverFocus.current?.element;
        takeoverFocus.current = undefined;
        if (restore?.isConnected && !restore.closest("[inert]") && !focusInDialog())
            restore.focus({ preventScroll: true });
    }, [takeover]);
    // Where the owner does not keep the size, the layout does.
    const [sizeLocal, setSizeLocal] = useState(local.defaultSize ?? TASK_LAYOUT_DEFAULT_SIZE);
    const sizeOwned = local.size === undefined;
    const settled = sizeOwned ? sizeLocal : (local.size ?? TASK_LAYOUT_DEFAULT_SIZE);
    const sizeSet = (next: TaskLayoutSplitSize) => {
        if (sizeOwned) setSizeLocal(next);
        local.onSizeChange?.(next);
    };
    const dragging = dragSize !== undefined;
    // Only a split already open glides to a new size. Opening, unfolding, and
    // a split arriving go straight to their widths in the commit that shows
    // the side pane, as folding does: main gliding from the whole row would
    // first be crushed to its minimum beside a side pane taking the rest.
    // Kept from the previous render, so the commit that changes the split's
    // presence carries no transition and a later size change does.
    //
    // A glide keeps drawing the size it leaves for one frame, and takes the
    // new one in the next: a transition starts when its style changes, so
    // work that holds the first frame back, such as a first file's viewer
    // loading, would otherwise spend the whole glide before anything is
    // painted and the panes would jump.
    const sideOpen = split && !collapsed && !takeover;
    const sizeKey = sideOpen ? sizeText(settled) : null;
    const [glide, setGlide] = useState({
        scope: local.motionScope,
        key: sizeKey,
        on: false,
        drawn: settled,
        target: settled,
    });
    if (glide.scope !== local.motionScope || glide.key !== sizeKey) {
        const gliding = glide.scope === local.motionScope && glide.key !== null && sizeKey !== null;
        setGlide({
            scope: local.motionScope,
            key: sizeKey,
            on: gliding,
            drawn: gliding ? glide.drawn : settled,
            target: settled,
        });
    }
    const glidePending = glide.drawn !== glide.target;
    // eslint-disable-next-line happy-react/no-layout-effect -- the size a glide goes to must be drawn in the frame after the one that still shows the size it leaves; only an animation frame says when that is, and it is cancelled with the glide
    useLayoutEffect(() => {
        if (!glidePending) return;
        const frame = requestAnimationFrame(() =>
            setGlide((current) => ({ ...current, drawn: current.target })),
        );
        return () => cancelAnimationFrame(frame);
    }, [glidePending, glide.key]);
    const size = dragSize ?? (sideOpen ? glide.drawn : settled);
    // A finished glide leaves the panes without a transition, so what moves
    // them afterwards without a new size, such as a sidebar the side pane is
    // held at being dragged, is followed in the same frame.
    const glideEnd = (event: TransitionEvent<HTMLDivElement>) => {
        if (event.target instanceof Element && event.target.parentElement === event.currentTarget)
            setGlide((before) => (before.on ? { ...before, on: false } : before));
    };
    const dragEnd = () => {
        const current = drag.current;
        if (!current) return;
        drag.current = null;
        current.unlisten();
        setDragSize(undefined);
        setDragRoom(undefined);
        // The panes already stand at the size let go of: nothing glides back
        // to where the drag began first.
        setGlide((before) => ({ ...before, drawn: current.size }));
        sizeSet(current.size);
    };
    const keyboardResize = (delta: number | "start" | "end") => {
        const node = root.current;
        if (!node) return;
        const total = node.getBoundingClientRect().width;
        const gap = dividerWidthRead(node);
        const from = mainWidthOf(sizeMeasured(settled, node), total, gap, min, mainMin);
        const to = delta === "start" ? 0 : delta === "end" ? total : from + delta;
        sizeSet(taskLayoutSizeAt(to, total, gap, min, mainMin, sidebarWidthRead(node)));
    };
    const snapAffordable = (snap: (typeof SNAPS)[number]) => {
        if (dragRoom === undefined) return true;
        const at = ratioMainWidth(snap.main, snap.side, dragRoom.total, dragRoom.divider);
        const floors = paneFloors(dragRoom.total, dragRoom.divider, min, mainMin);
        return at >= floors.main && dragRoom.total - dragRoom.divider - at >= floors.side;
    };
    // The sidebar's width is a snap point only where both panes can afford it.
    const sidebarGuide =
        dragRoom !== undefined &&
        sidebarMainWidth(dragRoom.sidebar, dragRoom.total, dragRoom.divider, min, mainMin) !==
            undefined;
    // A pane's content always stands in one box, the drop zone itself when
    // the pane is one, so what lies in it is found at one depth either way.
    // Main's box is the workspace a window's find searches and its chrome
    // finds the strip in; a side pane beside it is not.
    const content = (
        target: TaskLayoutDropTarget | undefined,
        part: string,
        children: ReactNode,
    ): ReactNode => {
        const workspace = part === "task-layout-main-content" ? "workspace" : undefined;
        // Under a peek, main is there to be seen and not reached.
        const covered = workspace !== undefined && local.peek ? true : undefined;
        return target ? (
            <TransferZone
                className="happy-task-layout__pane-content"
                data-app-shell-pane={workspace}
                data-happy-desktop-ui={part}
                inert={covered}
                icon={target.icon ?? "panel-expand"}
                id={target.id}
                label={target.label}
            >
                {children}
            </TransferZone>
        ) : (
            <div
                className="happy-task-layout__pane-content"
                data-app-shell-pane={workspace}
                data-happy-desktop-ui={part}
                inert={covered}
            >
                {children}
            </div>
        );
    };
    const shut = collapsed || !split;
    const toggleLabel = shut
        ? t().shell.taskLayout.showSidePane
        : t().shell.taskLayout.hideSidePane;
    const addLabel = t().shell.taskLayout.addToSide;
    // Main's trailing top corner, outside the side pane: one node in one
    // place in the tree whether the side pane is open, folded, or absent, so
    // pressing the toggle keeps focus on it. It is laid over the layout, not
    // in main, so a side pane taking main over leaves it in reach; beside an
    // open side pane it stands that pane's width and the divider in from the
    // layout's trailing edge, resolved by the browser with the panes.
    const pill = local.controlsAppearance;
    const controlsIn = (children: ReactNode): ReactNode =>
        pill === undefined ? (
            children
        ) : (
            <HeaderPill appearance={pill} label={t().shell.taskLayout.sidePane}>
                {children}
            </HeaderPill>
        );
    const controls =
        local.onSideCollapsedChange || local.onAdd ? (
            <div
                className="happy-task-layout__toggle"
                data-happy-desktop-ui="task-layout-side-toggle"
                data-shut={shut ? "" : undefined}
                // It stands in main's corner, which a peek covers: under the
                // peek's dim, out of reach until it closes.
                inert={local.peek ? true : undefined}
                style={sideOpen ? { right: mainEndInset(size, min, mainMin) } : undefined}
            >
                {controlsIn(
                    <>
                        {local.onAdd ? (
                            <Tooltip align="end" label={addLabel} placement="bottom">
                                <Button
                                    aria-label={addLabel}
                                    data-happy-desktop-ui="task-layout-add"
                                    icon="plus"
                                    iconOnly
                                    onClick={local.onAdd}
                                    size="small"
                                    variant="ghost"
                                />
                            </Tooltip>
                        ) : null}
                        {local.onSideCollapsedChange ? (
                            <Tooltip
                                align="end"
                                label={toggleLabel}
                                placement="bottom"
                                shortcut={local.sideToggleShortcut}
                            >
                                <Button
                                    aria-keyshortcuts={local.sideToggleShortcut?.aria}
                                    aria-label={toggleLabel}
                                    aria-pressed={!shut}
                                    data-happy-desktop-ui="task-layout-toggle"
                                    icon={shut ? "panel-expand" : "panel-collapse"}
                                    iconOnly
                                    onClick={() => local.onSideCollapsedChange?.(!shut)}
                                    size="small"
                                    variant="ghost"
                                />
                            </Tooltip>
                        ) : null}
                    </>,
                )}
            </div>
        ) : null;
    return (
        <div
            {...rest}
            className={["happy-task-layout", local.className].filter(Boolean).join(" ")}
            data-dragging={dragging ? "" : undefined}
            data-focused-pane={shownFocus}
            data-glide={glide.on && !dragging ? "" : undefined}
            data-happy-desktop-ui="task-layout"
            data-header-pill={pill}
            data-kind={split ? "split" : local.floating ? "overlay" : "single"}
            data-peek={local.peek ? "" : undefined}
            data-side-collapsed={collapsed || !split ? "" : undefined}
            data-side-toggle={local.onSideCollapsedChange ? "" : undefined}
            data-add={local.onAdd ? "" : undefined}
            data-takeover={takeover ? "" : undefined}
            onFocusCapture={(event) => focusEntered(event.target)}
            onPointerDownCapture={(event) => paneFocusRead(event.target)}
            onTransitionEnd={glideEnd}
            ref={widthRef}
            style={local.style}
        >
            <div
                className="happy-task-layout__pane"
                data-floating={local.floating ? "" : undefined}
                data-happy-desktop-ui="task-layout-main"
                data-pane="main"
                data-task-layout-pane="main"
                inert={takeover}
                tabIndex={-1}
                style={
                    split && !collapsed && !takeover
                        ? paneStyle(size, "main", min, mainMin)
                        : undefined
                }
            >
                {content(local.dropTargets?.main, "task-layout-main-content", local.main)}
                {local.dropTargets?.split ? (
                    <div
                        className="happy-task-layout__drop"
                        data-happy-desktop-ui="task-layout-drop-split"
                        data-target="split"
                    >
                        <TransferZone
                            icon={local.dropTargets.split.icon ?? "panel-expand"}
                            id={local.dropTargets.split.id}
                            label={local.dropTargets.split.label}
                            placement="overlay"
                        />
                    </div>
                ) : null}
                {local.dropTargets?.floating ? (
                    <div
                        className="happy-task-layout__drop"
                        data-happy-desktop-ui="task-layout-drop-floating"
                        data-split-target={local.dropTargets.split ? "" : undefined}
                        data-target="floating"
                    >
                        <TransferZone
                            icon={local.dropTargets.floating.icon ?? "chat"}
                            id={local.dropTargets.floating.id}
                            label={local.dropTargets.floating.label}
                            placement="overlay"
                        />
                    </div>
                ) : null}
                {pill !== undefined && local.mainControls ? (
                    <div
                        className="happy-task-layout__main-controls"
                        data-happy-desktop-ui="task-layout-main-controls"
                        // Under a peek it is out of reach with the rest of main.
                        inert={local.peek ? true : undefined}
                    >
                        <HeaderPill
                            appearance={pill}
                            label={local.mainControls.label}
                            {...(local.motionScope === undefined
                                ? {}
                                : { motionScope: local.motionScope })}
                        >
                            {local.mainControls.content}
                        </HeaderPill>
                    </div>
                ) : null}
                {local.floating ? (
                    <div
                        className="happy-task-layout__floating"
                        data-happy-desktop-ui="task-layout-floating"
                        inert={local.peek ? true : undefined}
                    >
                        {local.floating}
                    </div>
                ) : null}
                {local.peek ? (
                    <div
                        className="happy-task-layout__peek"
                        data-happy-desktop-ui="task-layout-peek"
                        data-task-layout-pane="peek"
                        tabIndex={-1}
                    >
                        {local.peek}
                    </div>
                ) : null}
            </div>
            {split && !collapsed && !takeover ? (
                <div
                    aria-label={t().shell.taskLayout.resizePanes}
                    aria-orientation="vertical"
                    aria-valuetext={sizeText(size)}
                    className="happy-task-layout__divider"
                    data-happy-desktop-ui="task-layout-divider"
                    data-snapped={dragging && size.kind !== "fixed" ? "" : undefined}
                    data-sidebar={size.kind === "sidebar" ? "" : undefined}
                    onDoubleClick={() => sizeSet({ kind: "sidebar" })}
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
                        const node = root.current;
                        const bounds = node?.getBoundingClientRect();
                        if (event.button !== 0 || !node || !bounds) return;
                        event.preventDefault();
                        // Holding the pointer keeps the resize cursor wherever
                        // it goes, and keeps a page under it from taking it.
                        event.currentTarget.setPointerCapture(event.pointerId);
                        // Where the divider stands as drawn, and where in it
                        // the pointer took hold: pressing moves nothing.
                        const gap = dividerWidthRead(node);
                        const sidebar = sidebarWidthRead(node);
                        const edge = event.currentTarget.getBoundingClientRect().left - bounds.left;
                        // A window that loses focus mid-drag never sees the
                        // release, so losing it lets go where the divider is.
                        const page = event.currentTarget.ownerDocument;
                        const view = page.defaultView;
                        const blur = () => dragEnd();
                        view?.addEventListener("blur", blur);
                        // A web page's guest stands outside the layout, so the
                        // page's root says a drag is on (task-layout.css).
                        page.documentElement.toggleAttribute(DRAGGING_ROOT_ATTRIBUTE, true);
                        drag.current = {
                            total: bounds.width,
                            left: bounds.left,
                            divider: gap,
                            grab: event.clientX - bounds.left - edge,
                            sidebar,
                            size,
                            unlisten: () => {
                                view?.removeEventListener("blur", blur);
                                page.documentElement.removeAttribute(DRAGGING_ROOT_ATTRIBUTE);
                            },
                        };
                        setDragRoom({ total: bounds.width, divider: gap, sidebar });
                        setDragSize(size);
                    }}
                    onPointerMove={(event) => {
                        const current = drag.current;
                        if (!current) return;
                        const at = taskLayoutSizeAt(
                            event.clientX - current.left - current.grab,
                            current.total,
                            current.divider,
                            min,
                            mainMin,
                            current.sidebar,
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
                    {/* The lane the divider is held by, wider than its 1px
                        line and laid over both panes' edges. */}
                    <span aria-hidden="true" className="happy-task-layout__divider-lane" />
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
                    data-collapsed={collapsed ? "" : undefined}
                    data-happy-desktop-ui="task-layout-side"
                    data-pane="side"
                    data-task-layout-pane="side"
                    ref={sideNode}
                    style={
                        collapsed || takeover ? undefined : paneStyle(size, "side", min, mainMin)
                    }
                    tabIndex={-1}
                >
                    {/* Kept mounted while folded away, out of the row and out
                        of reach, so what it shows is there when it opens. */}
                    <Activity mode={collapsed ? "hidden" : "visible"}>
                        {content(local.dropTargets?.side, "task-layout-side-content", local.side)}
                    </Activity>
                </div>
            ) : null}
            {controls}
            {split && !collapsed && dragging ? (
                <div
                    aria-hidden="true"
                    className="happy-task-layout__guides"
                    data-happy-desktop-ui="task-layout-guides"
                >
                    {SNAPS.filter(snapAffordable).map((snap) => (
                        <span
                            className="happy-task-layout__guide"
                            data-active={
                                size.kind === "ratio" &&
                                size.main === snap.main &&
                                size.side === snap.side
                                    ? ""
                                    : undefined
                            }
                            data-happy-desktop-ui="task-layout-guide"
                            key={`${String(snap.main)}:${String(snap.side)}`}
                            style={{ left: ratioMainCss(snap) }}
                        >
                            <span className="happy-task-layout__guide-label">
                                {`${String(snap.main)}:${String(snap.side)}`}
                            </span>
                            <span className="happy-task-layout__guide-tick" />
                        </span>
                    ))}
                    {sidebarGuide ? (
                        <span
                            className="happy-task-layout__guide"
                            data-active={size.kind === "sidebar" ? "" : undefined}
                            data-happy-desktop-ui="task-layout-guide"
                            data-snap="sidebar"
                            style={{
                                left: `calc(100% - ${DIVIDER_CSS} - ${String(dragRoom.sidebar)}px)`,
                            }}
                        >
                            <span className="happy-task-layout__guide-label">
                                {t().shell.taskLayout.syncGuide}
                            </span>
                            <span className="happy-task-layout__guide-tick" />
                        </span>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
