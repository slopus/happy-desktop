import { partitionComponentProps } from "./componentProps";
import {
    Component,
    createRef,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from "react";
import type { KeyboardShortcut } from "./keyboardShortcut";
import { ContextMenu } from "./ContextMenu";
import { type MenuItem } from "./Menu";
import { fixedBlockMeasure } from "./fixedBlock";
import { TabCarried, Tabs, type TabItem, type TabsSize } from "./Tabs";
import { WindowOverlay } from "./WindowOverlay";
import {
    TRANSFER_STRIP_ATTRIBUTE,
    TRANSFER_ZONE_ATTRIBUTE,
    transferDropAt,
    transferZonesArm,
    transferZonesDisarm,
    type TabTransferTarget,
    type TransferDrop,
} from "./tabTransfer";

export type TabbedPaneProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** The pane's body: the content of the active tab. */
    children: ReactNode;
    tabs: TabItem[];
    activeId: string;
    onSelect: (id: string) => void;
    /** The reader is likely to select this tab next; see `Tabs`. */
    onIntent?: (id: string) => void;
    /** Reports a tab activated with a double click, such as pinning a preview. */
    onDoubleClick?: (id: string) => void;
    /** Closes a tab; supplying it gives every tab a hover-revealed close control. */
    onClose?: (id: string) => void;
    /** Accessible name of the close control, for example `Close session`. */
    closeLabel?: string;
    /** Non-visual shortcut announced on the active tab's close control. */
    closeShortcut?: KeyboardShortcut;
    closePresentation?: "trailing" | "overlay";
    closeRevealedId?: string;
    /** Full titles scroll at their natural widths instead of sharing equal cells. */
    tabSizing?: "equal" | "content";
    /** Fade each edge of the scroller while more tabs remain out of view past it. */
    overflowFade?: boolean;
    /**
     * Commits a drag with the tab ids in their new order and the dragged tab's
     * id; supplying it makes tabs draggable.
     */
    onReorder?: (ids: readonly string[], movedId: string) => void;
    /** Returns the context-menu actions available for one tab. Empty means no menu. */
    tabMenuItems?: (tab: TabItem) => MenuItem[];
    onTabMenuSelect?: (
        tab: TabItem,
        actionId: string,
        at: { readonly x: number; readonly y: number },
    ) => void;
    /**
     * What a right click on the band of a pane with one tab and no strip
     * offers, as a strip's tab offers its own: the rows of the pane's own
     * menu, acting on that one tab. Absent, the band has no menu.
     */
    bandMenu?: {
        readonly items: readonly MenuItem[];
        readonly onSelect: (itemId: string) => void;
    };
    /** Where a tab from this pane may be moved to; see `Tabs`. */
    transferTargets?:
        | readonly TabTransferTarget[]
        | ((tab: TabItem) => readonly TabTransferTarget[]);
    /** Whether one tab may leave this pane at all. Default: all may. */
    transferable?: (tab: TabItem) => boolean;
    /**
     * Reports a tab moved into one of the targets, with the slot it was
     * dropped at when the target is another pane's strip. The owner performs
     * the move.
     */
    onTransfer?: (tabId: string, zone: string, index?: number) => void;
    /**
     * Makes this pane's strip somewhere a tab carried from another strip can
     * be dropped, under this zone id. The drop reports the slot among this
     * pane's tabs, and a hidden strip is shown for as long as a drag could
     * end on it.
     */
    stripZone?: string;
    /**
     * Lets the reader pick up a pane's one tab by the band its hidden strip
     * holds: a press and drag anywhere in the band carries the tab, as
     * dragging its tab out of a strip would. It needs `barHeld`, a hidden
     * bar, and somewhere for the tab to go.
     */
    barGrab?: boolean;
    size?: TabsSize;
    /**
     * Controls that ride directly after the last tab, such as an "add tab"
     * affordance. They follow the shrinkable tab scrollport so they read as the
     * next thing after a short strip and stay reachable when a long strip
     * scrolls. Living outside that clip also lets their overlays float below.
     */
    actions?: ReactNode;
    /**
     * Controls pinned to the far end of the bar, clear of the tabs. Use this for
     * an affordance that belongs to the strip as a whole rather than to the tab
     * after the last one: it holds the same trailing gutter as the header above
     * it, so the two line up in one column no matter how many tabs there are.
     */
    trailing?: ReactNode;
    /**
     * A title at the start of the band a hidden overlaid bar leaves, opposite
     * its trailing controls, for a pane whose one document says more of itself
     * than a tab can. What scrolls up fades out under it. A shown strip names
     * its documents itself and draws none.
     */
    leading?: ReactNode;
    /**
     * What every tab of the strip is part of, before the first of them
     * (`TabStripHeading`). It does not scroll with them, and a strip with one
     * keeps its tabs' titles to one shorter width, ended in an ellipsis.
     */
    heading?: ReactNode;
    /**
     * Keeps room for one small control at the bar's far end, where the view in
     * front stands its own `⋯` (`PaneHeader`'s `band`).
     */
    viewLane?: boolean;
    /**
     * Floats the bar over the top of the body instead of stacking it above.
     * The body then fills the whole pane and keeps the bar's height clear as
     * its own top padding, so the bar can come and go without moving the
     * body's box.
     */
    barOverlay?: boolean;
    /**
     * Leaves the bar out, for a pane whose one document needs no strip. With
     * `barOverlay` the body's top inset goes to zero, and every scrollport in
     * the body keeps what it shows where it was as the inset changes.
     */
    barHidden?: boolean;
    /**
     * Keeps an overlaid bar's height clear at the top of the body while the
     * bar is hidden, for a pane whose one document starts below that band.
     * The strip then arrives in room the pane was already holding: the body's
     * inset is the same with and without it, so nothing is scrolled, veiled,
     * or covered when a second tab opens. A transcript wants the opposite, to
     * run to the pane's top edge, and leaves this off.
     */
    barHeld?: boolean;
    /**
     * Lays an overlaid bar over the top of the body when it is shown too, as
     * it is left when hidden: the body's inset stays zero and the bar's
     * height is kept clear above the content's first row instead, as the
     * cover a hidden bar leaves. A transcript that runs to the pane's top
     * edge then moves nothing when a strip arrives over it or goes.
     */
    barFloat?: boolean;
    /**
     * Draws no line under the bar, for a pane whose body opens with a strip
     * of its own: the two rows of tabs then read as one head.
     */
    barUnruled?: boolean;
};

/**
 * Scrollports that already hold their reader's place across a change of their
 * own height. A transcript is held by its lower edge, so a top inset coming or
 * going moves none of its rows, and moving it here as well would move them.
 */
const TABBED_PANE_SELF_HELD_SCROLLPORTS = '[data-happy-desktop-ui="message-list"]';

type TabbedPaneScrollportTop = {
    readonly element: HTMLElement;
    readonly top: number;
    /** Read before the commit: a body that grows clamps it near the end. */
    readonly scrollTop: number;
};

/**
 * The outermost scrollports in `body` and where their top edges are. A
 * scrollport inside another one rides on its parent's scroll, so only the
 * outermost are read. One that cannot scroll yet is still read, since a
 * shrinking body can give it something to scroll.
 */
function tabbedPaneScrollportsRead(body: HTMLElement): TabbedPaneScrollportTop[] {
    const view = body.ownerDocument.defaultView;
    if (!view) return [];
    const scrollports: TabbedPaneScrollportTop[] = [];
    const visit = (parent: Element) => {
        for (const element of parent.children) {
            if (!(element instanceof view.HTMLElement)) continue;
            if (element.matches(TABBED_PANE_SELF_HELD_SCROLLPORTS)) continue;
            // A box that is not rendered has nothing on screen to hold.
            if (element.clientHeight === 0 && element.clientWidth === 0) continue;
            const overflow = view.getComputedStyle(element).overflowY;
            if (overflow === "auto" || overflow === "scroll") {
                scrollports.push({
                    element,
                    top: element.getBoundingClientRect().top,
                    scrollTop: element.scrollTop,
                });
                continue;
            }
            visit(element);
        }
    };
    visit(body);
    return scrollports;
}

/**
 * Scrolls each scrollport read before the body's top inset changed by as far
 * as its top edge then moved, which puts every line it shows back at the
 * height it was drawn at. One whose edge stayed, such as a control pinned to
 * the pane's bottom, is left alone. Growing the inset always has room to
 * hold, since it lengthens the scroll range by just as much; a shrinking inset
 * can hold only as far as the scrollport is scrolled.
 */
function tabbedPaneScrollportsHold(before: readonly TabbedPaneScrollportTop[]) {
    const moves = before
        .filter((entry) => entry.element.isConnected)
        .map((entry) => ({
            element: entry.element,
            scrollTop: entry.scrollTop,
            delta: entry.element.getBoundingClientRect().top - entry.top,
        }));
    // From the offset read before the commit, not the current one: a body
    // growing near the end of a scrollport has already clamped that.
    for (const move of moves)
        if (move.delta !== 0) move.element.scrollTop = move.scrollTop + move.delta;
}

/**
 * The pane's body. A class only for `getSnapshotBeforeUpdate`, the one place
 * the body's scrollports can be read before the commit that changes its inset
 * moves them.
 */
class TabbedPaneBody extends Component<{
    readonly activeId: string;
    readonly children: ReactNode;
    /** Whether the body's top inset is zero; a change is what is held. */
    readonly insetHidden: boolean | undefined;
}> {
    readonly #body = createRef<HTMLDivElement>();
    override getSnapshotBeforeUpdate(
        previous: TabbedPaneBody["props"],
    ): readonly TabbedPaneScrollportTop[] | null {
        const body = this.#body.current;
        // Only a body still showing the same tab has anything on screen to
        // hold. A bar that comes with a switch, such as a second tab opened
        // and selected at once, shows another document, which opens at its
        // own place under the new inset.
        if (
            !body ||
            previous.insetHidden === this.props.insetHidden ||
            previous.activeId !== this.props.activeId
        )
            return null;
        return tabbedPaneScrollportsRead(body);
    }
    override componentDidUpdate(
        _previous: TabbedPaneBody["props"],
        _state: unknown,
        before: readonly TabbedPaneScrollportTop[] | null,
    ) {
        if (before) tabbedPaneScrollportsHold(before);
    }
    override render() {
        return (
            <div
                className="happy-tabbed-pane__body"
                data-happy-desktop-ui="tabbed-pane-body"
                ref={this.#body}
            >
                {this.props.children}
            </div>
        );
    }
}

/** Pointer travel that separates a press on the band from a drag of its tab. */
const GRAB_THRESHOLD = 4;

/**
 * The band of a pane with one tab and no strip, as that tab's handle. There is
 * no tab drawn to pick up, so the band stands in for it: a drag from anywhere
 * in it carries the tab at the pointer and drops it on a zone, exactly as a
 * tab dragged out of a strip is carried and dropped. It is a pointer's way
 * only; the same move is in the pane's menu for a keyboard.
 */
function TabbedPaneGrab(props: {
    readonly tab: TabItem;
    readonly size: TabsSize;
    readonly targets: readonly TabTransferTarget[];
    /** Absent, the band does not carry the tab, and only offers its menu. */
    readonly onTransfer?: (tabId: string, zone: string, index?: number) => void;
    readonly menu?: TabbedPaneProps["bandMenu"];
}) {
    // The carried tab is drawn on the window's overlay lane, over every
    // pane's strip it may be dropped on, and placed from the block a fixed
    // box has there, measured where it is drawn.
    const [block, setBlock] = useState<{ left: number; top: number }>();
    const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
    // The gesture is local: it lives between a pointer-down and the pointer
    // coming up, and the handlers read it from the ref so a move that arrives
    // before a render still sees the press that started it.
    const drag = useRef<{
        readonly pointerId: number;
        readonly startX: number;
        readonly startY: number;
        moved: boolean;
        drop: TransferDrop | undefined;
    } | null>(null);
    /** The pointer, in viewport pixels, while the tab is carried. */
    const [carried, setCarried] = useState<{ x: number; y: number; over: boolean }>();
    const zones = props.targets.map((target) => target.zone);
    const release = (commit: boolean) => {
        const current = drag.current;
        if (!current) return;
        drag.current = null;
        setCarried(undefined);
        setBlock(undefined);
        transferZonesDisarm();
        if (commit && current.moved && current.drop)
            props.onTransfer?.(props.tab.id, current.drop.zone, current.drop.index);
    };
    return (
        <div
            aria-hidden="true"
            className="happy-tabbed-pane__grab"
            data-dragging={carried ? "" : undefined}
            data-grab={props.onTransfer ? "" : undefined}
            data-happy-desktop-ui="tabbed-pane-grab"
            onContextMenu={(event) => {
                if (!props.menu?.items.some((item) => item.kind === "item")) return;
                event.preventDefault();
                setMenuAt({ x: event.clientX, y: event.clientY });
            }}
            onLostPointerCapture={() => release(false)}
            onPointerCancel={() => release(false)}
            onPointerDown={(event) => {
                if (event.button !== 0 || !props.onTransfer) return;
                event.preventDefault();
                // Held, so the grabbing hand follows the pointer wherever it
                // goes and a page under it cannot take the drag.
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = {
                    drop: undefined,
                    moved: false,
                    pointerId: event.pointerId,
                    startX: event.clientX,
                    startY: event.clientY,
                };
                // Every place the tab could go lights up as it is picked up.
                transferZonesArm(zones);
            }}
            onPointerMove={(event) => {
                const current = drag.current;
                if (!current || event.pointerId !== current.pointerId) return;
                if (
                    !current.moved &&
                    Math.hypot(event.clientX - current.startX, event.clientY - current.startY) <
                        GRAB_THRESHOLD
                )
                    return;
                current.moved = true;
                current.drop = transferDropAt(event.clientX, event.clientY, zones);
                setCarried({
                    over: current.drop !== undefined,
                    x: event.clientX,
                    y: event.clientY,
                });
            }}
            onPointerUp={(event) => {
                const handle = event.currentTarget;
                release(true);
                if (handle.hasPointerCapture(event.pointerId))
                    handle.releasePointerCapture(event.pointerId);
            }}
        >
            {carried ? (
                <WindowOverlay>
                    <span
                        className="happy-tabbed-pane__carried"
                        ref={(node) => {
                            if (!node) return;
                            // Measured as it is first drawn, and that first
                            // frame placed from it at once; every later one
                            // is placed from it by render.
                            const measured = fixedBlockMeasure(node);
                            const ghost = node.firstElementChild;
                            if (ghost instanceof HTMLElement && block === undefined) {
                                ghost.style.left = `${String(carried.x - measured.left)}px`;
                                ghost.style.top = `${String(carried.y - measured.top)}px`;
                            }
                            if (block?.left !== measured.left || block.top !== measured.top)
                                setBlock(measured);
                        }}
                    >
                        <TabCarried
                            over={carried.over}
                            size={props.size}
                            tab={props.tab}
                            x={carried.x - (block?.left ?? 0)}
                            y={carried.y - (block?.top ?? 0)}
                        />
                    </span>
                </WindowOverlay>
            ) : null}
            {menuAt && props.menu ? (
                <ContextMenu
                    items={props.menu.items}
                    onClose={() => setMenuAt(undefined)}
                    onSelect={(itemId) => {
                        setMenuAt(undefined);
                        props.menu?.onSelect(itemId);
                    }}
                    width={216}
                    x={menuAt.x}
                    y={menuAt.y}
                />
            ) : null}
        </div>
    );
}

/**
 * C-160 TabbedPane — a tab bar over a body that fills the remaining height, for
 * a surface whose content region hosts several peer documents.
 *
 * The bar is the component's reason to exist: it is a fixed row that never
 * grows, so an unbounded number of tabs scrolls horizontally inside it instead
 * of wrapping into a second row that would move the body. By default every tab is the same
 * width, the way a browser's are: labels truncate inside it, a long title never
 * widens its tab, and when the bar runs short the tabs shrink together down to
 * a minimum before the strip starts to scroll. The body owns its own
 * scrollports. Trailing actions follow the shrinkable tab scrollport, staying
 * beside short strips and remaining visible while long ones scroll.
 *
 * It renders exactly one body — whatever the owner passes as `children` for the
 * active tab — so switching tabs is the owner's state change, not a hidden
 * mount of every tab at once.
 *
 * An overlaid bar floats over the body, which keeps the bar's height clear as
 * top padding. Hiding that bar zeroes the padding, so a pane with one document
 * gives it the full height, and the body's scrollports are scrolled by the
 * same amount so nothing they show moves.
 */
export function TabbedPane(props: TabbedPaneProps) {
    const [local, rest] = partitionComponentProps(props, [
        "actions",
        "activeId",
        "bandMenu",
        "barFloat",
        "barGrab",
        "barHeld",
        "barHidden",
        "barOverlay",
        "barUnruled",
        "children",
        "className",
        "closeLabel",
        "closeShortcut",
        "closePresentation",
        "closeRevealedId",
        "heading",
        "leading",
        "onClose",
        "onDoubleClick",
        "onIntent",
        "onReorder",
        "onSelect",
        "onTabMenuSelect",
        "onTransfer",
        "overflowFade",
        "size",
        "stripZone",
        "style",
        "tabMenuItems",
        "tabs",
        "tabSizing",
        "trailing",
        "viewLane",
        "transferTargets",
        "transferable",
    ]);
    const scroller = useRef<HTMLDivElement>(null);
    const [overflowStart, setOverflowStart] = useState(false);
    const [overflowEnd, setOverflowEnd] = useState(false);
    const measureOverflow = (viewport: HTMLElement) => {
        setOverflowStart(viewport.scrollLeft > 1);
        setOverflowEnd(viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1);
    };
    // eslint-disable-next-line happy-react/no-layout-effect -- activation must reveal the committed tab before paint by moving its horizontal browser scrollport; depending only on activeId preserves a deliberate manual scroll until another tab is activated
    useLayoutEffect(() => {
        const viewport = scroller.current;
        const active = viewport?.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="tab"][aria-selected="true"]',
        );
        if (!viewport || !active) return;
        const viewportBounds = viewport.getBoundingClientRect();
        const activeBounds = active.getBoundingClientRect();
        let left = viewport.scrollLeft;
        if (local.tabSizing === "content" && activeBounds.width > viewportBounds.width) {
            // A full title may exceed the viewport. Start at its leading edge
            // so the name remains identifiable while the reader scrolls it.
            left += activeBounds.left - viewportBounds.left;
        } else if (activeBounds.right > viewportBounds.right) {
            // A newly appended tab lands against the trailing edge, like the
            // document and terminal strips in desktop editors.
            left += activeBounds.right - viewportBounds.right;
        } else if (activeBounds.left < viewportBounds.left) {
            left -= viewportBounds.left - activeBounds.left;
        } else {
            return;
        }
        viewport.scrollTo({ behavior: "auto", left });
    }, [local.activeId, local.tabSizing]);
    const barHidden = local.barHidden === true;
    const active = local.tabs.find((tab) => tab.id === local.activeId);
    const given = local.transferTargets;
    const targets =
        given === undefined || active === undefined
            ? []
            : typeof given === "function"
              ? given(active)
              : given;
    const banded = barHidden && local.barHeld === true ? active : undefined;
    const carries =
        local.barGrab === true &&
        banded !== undefined &&
        targets.length > 0 &&
        (local.transferable?.(banded) ?? true)
            ? local.onTransfer
            : undefined;
    return (
        <div
            {...rest}
            className={["happy-tabbed-pane", local.className].filter(Boolean).join(" ")}
            data-bar-float={local.barFloat ? "" : undefined}
            data-bar-held={local.barHeld ? "" : undefined}
            data-bar-hidden={barHidden ? "" : undefined}
            data-bar-leading={local.leading ? "" : undefined}
            data-bar-overlay={local.barOverlay ? "" : undefined}
            data-bar-unruled={local.barUnruled ? "" : undefined}
            data-happy-desktop-ui="tabbed-pane"
            data-headed={local.heading ? "" : undefined}
            data-size={local.size ?? "small"}
            data-tab-sizing={local.tabSizing ?? "equal"}
            data-view-lane={local.viewLane ? "" : undefined}
            style={local.style}
        >
            {/* Always mounted with an overlaid bar and shown by the bar being
                hidden, so the strip coming and going never adds or removes a
                node ahead of the document. It comes before the bar because a
                desktop window takes it as a drag band (app-shell.css), and of
                two overlapping regions the later wins: the bar's trailing
                controls, still standing over it, keep their holes. Only its
                band, the strip's own height, is that drag band: the fade
                below it lies over the top of the body, and a panel's header
                there must stay pressable. */}
            {local.barOverlay ? (
                <div
                    aria-hidden="true"
                    className="happy-tabbed-pane__veil"
                    data-happy-desktop-ui="tabbed-pane-veil"
                >
                    <div
                        className="happy-tabbed-pane__veil-band"
                        data-happy-desktop-ui="tabbed-pane-veil-band"
                    />
                </div>
            ) : null}
            {/* Before the bar, whose trailing controls stand over its end. */}
            {banded && (carries || local.bandMenu) ? (
                <TabbedPaneGrab
                    {...(local.bandMenu ? { menu: local.bandMenu } : {})}
                    {...(carries ? { onTransfer: carries } : {})}
                    size={local.size ?? "small"}
                    tab={banded}
                    targets={targets}
                />
            ) : null}
            <div
                {...(local.stripZone === undefined
                    ? {}
                    : {
                          [TRANSFER_ZONE_ATTRIBUTE]: local.stripZone,
                          [TRANSFER_STRIP_ATTRIBUTE]: "",
                      })}
                className="happy-tabbed-pane__bar"
                data-happy-desktop-ui="tabbed-pane-bar"
            >
                {local.leading ? (
                    <div
                        className="happy-tabbed-pane__leading"
                        data-happy-desktop-ui="tabbed-pane-leading"
                    >
                        {local.leading}
                    </div>
                ) : null}
                {local.heading}
                <div
                    className="happy-tabbed-pane__scroller"
                    data-fade-end={local.overflowFade && overflowEnd ? "" : undefined}
                    data-fade-start={local.overflowFade && overflowStart ? "" : undefined}
                    data-happy-desktop-ui="tabbed-pane-scroller"
                    // The strip only scrolls sideways, and a mouse wheel only
                    // turns one way: without this, tabs past the edge are out of
                    // reach for anyone without a trackpad. A wheel that already
                    // turns sideways is left to the browser.
                    onWheel={(event) => {
                        if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
                        event.currentTarget.scrollLeft += event.deltaY;
                    }}
                    onScroll={
                        local.overflowFade
                            ? (event) => measureOverflow(event.currentTarget)
                            : undefined
                    }
                    ref={(node) => {
                        scroller.current = node;
                        if (!node || !local.overflowFade) return;
                        measureOverflow(node);
                        // The viewport and natural strip widths can change
                        // independently as panes resize or tab titles arrive.
                        const observer = new ResizeObserver(() => measureOverflow(node));
                        observer.observe(node);
                        if (node.firstElementChild) observer.observe(node.firstElementChild);
                        return () => observer.disconnect();
                    }}
                >
                    {/* The strip is only as wide as the tabs. The action follows
                        this shrinkable scrollport outside its clip, so it stays
                        beside short strips and reachable beside long ones. */}
                    <div
                        className="happy-tabbed-pane__strip"
                        data-happy-desktop-ui="tabbed-pane-strip"
                    >
                        <Tabs
                            activeId={local.activeId}
                            className="happy-tabbed-pane__tabs"
                            closeLabel={local.closeLabel}
                            closeShortcut={local.closeShortcut}
                            closePresentation={local.closePresentation}
                            closeRevealedId={local.closeRevealedId}
                            onClose={local.onClose}
                            onDoubleClick={local.onDoubleClick}
                            onIntent={local.onIntent}
                            onReorder={local.onReorder}
                            onSelect={local.onSelect}
                            onTabMenuSelect={local.onTabMenuSelect}
                            onTransfer={local.onTransfer}
                            size={local.size ?? "small"}
                            tabMenuItems={local.tabMenuItems}
                            tabs={local.tabs}
                            transferTargets={local.transferTargets}
                            transferable={local.transferable}
                        />
                    </div>
                </div>
                {local.actions ? (
                    <div
                        className="happy-tabbed-pane__actions"
                        data-happy-desktop-ui="tabbed-pane-actions"
                    >
                        {local.actions}
                    </div>
                ) : null}
                {local.trailing ? (
                    <div
                        className="happy-tabbed-pane__trailing"
                        data-happy-desktop-ui="tabbed-pane-trailing"
                    >
                        {local.trailing}
                    </div>
                ) : null}
            </div>
            <TabbedPaneBody
                activeId={local.activeId}
                insetHidden={
                    local.barOverlay
                        ? local.barFloat === true || (barHidden && !local.barHeld)
                        : undefined
                }
            >
                {local.children}
            </TabbedPaneBody>
        </div>
    );
}
