import type { EntityIconTile } from "./EntityIconImage";
import { t } from "happy-desktop-i18n";
import { partitionComponentProps } from "./componentProps";
import { Avatar } from "./Avatar";
import {
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent,
    type PointerEvent as ReactPointerEvent,
} from "react";
import { CountBadge } from "./Badge";
import { ChangeStats } from "./ChangeStats";
import { escapeLayerRegister } from "./escapeLayers";
import { fixedBlockMeasure } from "./fixedBlock";
import { haptic } from "./haptics";
import { FileKindIcon } from "./FileKindIcon";
import { Icon, type IconName } from "./Icon";
import type { KeyboardShortcut } from "./keyboardShortcut";
import { Menu, type MenuItem } from "./Menu";
import { ShimmerText } from "./ShimmerText";
import { Spinner } from "./Spinner";
import { type ImageMark } from "./imageMark";
import {
    transferFocusClaim,
    transferFocusRequest,
    transferDropAt,
    transferZonesArm,
    transferZonesDisarm,
    type TabTransferTarget,
} from "./tabTransfer";
import { WindowOverlay } from "./WindowOverlay";
export type TabsSize = "small" | "medium" | "large";
export type TabItem = {
    id: string;
    label: string;
    /**
     * Draws the mark alone. `label` is then what it is called aloud and on its
     * tooltip, for a fixed tab known by its mark.
     */
    iconOnly?: boolean;
    /** The label in full on the tab's tooltip, and read from its own side, for one the strip may cut. */
    labelTooltip?: boolean;
    /** Whether a busy tab shimmers its label. Defaults to true. */
    labelShimmer?: boolean;
    /**
     * The label stands in for a title not given yet, such as a New Tab nobody
     * has written in: italic in the secondary ink, at the title's own size and
     * weight, so the real title arriving moves nothing.
     */
    labelPlaceholder?: boolean;
    icon?: IconName;
    /** A file's explicit path supplies the shared file-kind mark. */
    filePath?: string;
    badge?: number;
    /** Lines changed in what the tab shows, after its title. */
    changes?: { readonly added: number; readonly deleted: number };
    /** False keeps a permanent tab visible when sibling tabs can be closed. */
    closable?: boolean;
    /**
     * A permanent tab that keeps its place: it is never dragged, and no tab is
     * dragged past it. It wears no mark of its own.
     */
    pinned?: boolean;
    /** An italic, replaceable document preview rather than a permanent tab. */
    preview?: boolean;
    /**
     * Whether the work behind this tab is running. It spins in the trailing
     * lane, the one the close control uses, so a busy tab reads as busy without
     * giving up the icon or generated mark the reader picks the tab out by, and
     * a band of light travels through the tab's own title for as long as the
     * work lasts — the strip is read by its titles, and a 12px spinner at the
     * far edge of a tab is easy to pass over.
     */
    busy?: boolean;
    /**
     * Whether the work behind this tab is sitting inside a scheduled wait. A
     * lower-priority sibling of `busy`: it takes the same trailing lane with a
     * highlighted clock instead of the spinner, so a tab that is deliberately
     * doing nothing reads as waiting rather than as working or stalled. `busy`
     * outranks it — real work is the thing worth showing.
     */
    waiting?: boolean;
    /**
     * Whether the work behind this tab stopped to ask the reader something. It
     * takes the same trailing lane with a highlighted question mark and outranks
     * both `busy` and `waiting`: nothing moves until the reader answers, so the
     * tab neither spins nor shimmers its title.
     */
    awaitingInput?: boolean;
    /** Unsaved file content. Drawn as the classic dot in the tab's trailing lane. */
    dirty?: boolean;
    /** Marks the tab as carrying unread activity with a dot on its leading mark. */
    unread?: boolean;
    /** Unframed artwork for an explicitly opened entity. */
    imageMark?: ImageMark;
    /**
     * A face — a bot's or a person's picture — drawn by the same Avatar a
     * sidebar row draws it with, so a tab and its row wear one shape.
     */
    imageUrl?: string;
    /**
     * The person the tab is for, drawn round as a person is everywhere else:
     * their picture, or the placeholder their ID picks without one.
     */
    person?: { readonly initials: string; readonly seed: string; readonly imageUrl?: string };
    /** Says `imageUrl` is an entity icon, drawn on its tinted (icon) or neutral (art, emoji) tile. */
    imageTile?: EntityIconTile;
    /**
     * The tab is what a voice call is pointing at. Its own ring and microphone,
     * never the active or unread treatment.
     */
    voiceFocus?: boolean;
};

/**
 * The tab's leading lane: what the tab *is*. An explicit icon outranks the
 * generated mark, and a tab with neither has no lane at all, so its title starts
 * at the tab's edge. Unread rides on top of whichever mark is there as a corner
 * dot; with no mark to ride, the dot sits in the tab's own leading padding, so
 * the news arriving never moves the label.
 *
 * What the tab is *doing* is reported at the trailing edge instead. The two are
 * different questions, and answering both in one lane meant a busy tab lost the
 * only thing distinguishing it from its neighbours at exactly the moment the
 * reader was most likely to be looking for it.
 */
function tabLeadingMark(tab: TabItem, iconSize: 14 | 16 | 18) {
    const mark = tab.imageMark ? (
        <img
            alt={tab.imageMark.alt ?? ""}
            className="happy-tabs__image-mark"
            src={tab.imageMark.src}
            srcSet={tab.imageMark.srcSet}
        />
    ) : tab.person !== undefined ? (
        <Avatar
            initials={tab.person.initials}
            placeholderSeed={tab.person.seed}
            size="xs"
            {...(tab.person.imageUrl ? { imageUrl: tab.person.imageUrl } : {})}
        />
    ) : tab.imageUrl !== undefined ? (
        <Avatar
            imageTile={tab.imageTile}
            imageUrl={tab.imageUrl}
            initials=""
            size="xs"
            type="agent"
        />
    ) : tab.filePath !== undefined ? (
        <FileKindIcon path={tab.filePath} size={iconSize === 14 ? 14 : 16} />
    ) : tab.icon ? (
        <Icon name={tab.icon} size={iconSize} />
    ) : null;
    if (mark === null)
        return tab.unread ? (
            <span
                aria-label={t().shell.activity.unread({ name: tab.label })}
                className="happy-tabs__tab-unread happy-tabs__tab-unread--edge"
                data-happy-desktop-ui="tab-unread"
                role="img"
            />
        ) : null;
    return (
        <span
            aria-label={tab.unread ? t().shell.activity.unread({ name: tab.label }) : undefined}
            className="happy-tabs__tab-icon"
            data-happy-desktop-ui={tab.unread ? "tab-unread" : "tab-icon"}
        >
            {mark}
            {tab.unread ? (
                <span className="happy-tabs__tab-unread happy-tabs__tab-unread--corner" />
            ) : null}
        </span>
    );
}

/**
 * What the tab is doing, for the trailing lane. A question waiting on the
 * reader outranks everything, and running work outranks a scheduled wait: a tab
 * doing both is doing real work, and that is the thing worth showing.
 */
function tabActivityMark(tab: TabItem, size: 12 | 14) {
    if (tab.awaitingInput)
        return (
            <span
                aria-label={t().shell.activity.awaitingAnswer({ name: tab.label })}
                className="happy-tabs__tab-question"
                data-happy-desktop-ui="tab-awaiting-input"
                role="img"
            >
                <Icon name="question" size={size} />
            </span>
        );
    if (tab.busy)
        return (
            <Spinner
                label={t().shell.activity.working({ name: tab.label })}
                size={size}
                tone="muted"
            />
        );
    if (tab.waiting)
        return (
            <span
                aria-label={t().shell.activity.waiting({ name: tab.label })}
                className="happy-tabs__tab-waiting"
                data-happy-desktop-ui="tab-waiting"
                role="img"
            >
                <Icon name="clock" size={size} />
            </span>
        );
    if (tab.dirty)
        return (
            <span
                aria-label={t().shell.activity.unsaved({ name: tab.label })}
                className="happy-tabs__tab-dirty"
                data-happy-desktop-ui="tab-dirty"
                role="img"
            />
        );
    return null;
}
export type TabsProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    activeId: string;
    onSelect: (id: string) => void;
    /**
     * The reader is likely to select this tab next: the pointer settled on it or pressed it. Only
     * a hint, for loading what the tab shows ahead of time; nothing visible should change.
     */
    onIntent?: (id: string) => void;
    /** Reports a tab activated with a double click, such as pinning a preview. */
    onDoubleClick?: (id: string) => void;
    tabs: TabItem[];
    size?: TabsSize;
    /**
     * Closes a tab. Supplying it gives every tab a trailing close control that
     * appears while the pointer is over that tab, and whenever it holds keyboard
     * focus. Omit it for a bar whose tabs are fixed sections rather than
     * documents the reader opens and closes.
     */
    onClose?: (id: string) => void;
    /** Accessible name of the close control, for example `Close session`. */
    closeLabel?: string;
    /** Non-visual shortcut announced on the active tab's close control. */
    closeShortcut?: KeyboardShortcut;
    /** Draw close, and what the tab is doing, over the title's end instead of in a lane beside it. */
    closePresentation?: "trailing" | "overlay";
    /** Controlled reveal for a tab whose close affordance should stay discoverable. */
    closeRevealedId?: string;
    /**
     * Commits a drag with the tab ids in their new order and the id of the tab
     * that was dragged. Supplying it makes the tabs draggable; the component
     * only reports the order it was dragged into and never reorders `tabs`
     * itself, so the owner stays the one source of order.
     */
    onReorder?: (ids: readonly string[], movedId: string) => void;
    /** Returns the context-menu actions available for one tab. Empty means no menu. */
    tabMenuItems?: (tab: TabItem) => MenuItem[];
    /** A tab's menu action was chosen; `at` is where its menu stood, in window coordinates. */
    onTabMenuSelect?: (
        tab: TabItem,
        actionId: string,
        at: { readonly x: number; readonly y: number },
    ) => void;
    /**
     * The other places in the window a tab from this strip may be moved to.
     * Supplying them is what makes a tab leave the strip at all: it can be
     * dragged into the matching `TransferZone`, sent there with alt and the
     * arrow pointing at it, or moved from its own context menu. Given as a
     * function, each tab names its own: a place only some tabs may go, such
     * as where a chat floats, is offered and armed for those alone.
     */
    transferTargets?:
        | readonly TabTransferTarget[]
        | ((tab: TabItem) => readonly TabTransferTarget[]);
    /**
     * Whether one tab may leave this strip. Some cannot — a permanent section,
     * a view the other side has no form for — and they simply stay put rather
     * than offering a move that would have to be refused. Default: all may.
     */
    transferable?: (tab: TabItem) => boolean;
    /** Reports a tab moved into one of the targets. The owner performs the move. */
    onTransfer?: (tabId: string, zone: string, index?: number) => void;
};
const iconSizes: Record<TabsSize, 14 | 16 | 18> = {
    small: 14,
    medium: 16,
    large: 18,
};

/**
 * The tab under the pointer once it has left the strip it was in. It is drawn
 * at the pointer rather than in a bar because that is where the tab now is,
 * and it never takes the pointer: the drop zone is found by hit-testing what
 * is underneath. Anything that can be carried to a strip wears it, so an
 * artifact dragged out of a reply or a chat dragged out of the sidebar reads
 * as the tab it is about to become.
 */
export function TabCarried(props: {
    /** What is carried, as the tab it is or would become. */
    readonly tab: Pick<
        TabItem,
        "label" | "icon" | "filePath" | "imageMark" | "imageUrl" | "imageTile"
    >;
    /** The pointer is over somewhere a release would drop it. */
    readonly over?: boolean;
    readonly size?: TabsSize;
    /** The pointer, from the positioned ancestor's leading and top edges. */
    readonly x: number;
    readonly y: number;
}) {
    return (
        <span
            aria-hidden="true"
            className="happy-tabs__carried"
            data-happy-desktop-ui="tab-carried"
            data-over={props.over ? "" : undefined}
            style={{ left: props.x, top: props.y }}
        >
            {tabLeadingMark({ id: "", ...props.tab }, iconSizes[props.size ?? "small"])}
            <span className="happy-tabs__tab-label">{props.tab.label}</span>
        </span>
    );
}

/** How long the pointer rests on a tab before the tab is reported as likely to be selected. */
const TAB_INTENT_DWELL_MS = 60;

/** Pointer travel that separates a click on a tab from a drag of it. */
const DRAG_THRESHOLD = 4;

/**
 * One in-progress drag. `widths` is measured once at pointer-down so the
 * geometry the drag reasons about cannot change under it while neighbours slide
 * around; `to` is where the dragged tab would land if the pointer lifted now.
 */
interface TabDrag {
    readonly id: string;
    readonly pointerId: number;
    readonly startX: number;
    readonly from: number;
    readonly to: number;
    readonly deltaX: number;
    readonly widths: readonly number[];
    /**
     * The tabs as they stood at pointer-down, which every slot here counts
     * against. The strip keeps drawing them until the hand lets go: a tab that
     * opens or closes elsewhere meanwhile must not slide the strip under it.
     */
    readonly tabs: readonly TabItem[];
    /** The first and last slot the tab may land in: the run between pinned tabs. */
    readonly first: number;
    readonly last: number;
    /** False until the pointer passes the threshold, so a click still selects. */
    readonly moved: boolean;
    /** Where the pointer is, for the label that follows it out of the strip. */
    readonly pointerX: number;
    readonly pointerY: number;
    /** True once the pointer has left the strip: the tab is being carried. */
    readonly carried: boolean;
    /**
     * Where the carried label's fixed offsets are counted from, measured as the
     * tab is picked up out of the strip. The pointer is reported against the
     * window; the label is laid out against whatever contains the strip.
     */
    readonly carriedOriginX?: number;
    readonly carriedOriginY?: number;
    /** The transfer zone under the pointer, if the drop would land in one. */
    readonly zone?: string;
    /** The slot in that zone, when it is another strip. */
    readonly zoneIndex?: number;
    /**
     * The element holding the pointer capture, so a gesture that ends without a
     * pointer-up — Escape, or this strip going away — can hand it back.
     */
    readonly captured?: HTMLElement;
}

/** Action ids of the menu's own move entries, which cannot collide with the owner's. */
const TRANSFER_MENU_PREFIX = "happy-tabs-transfer:";

/** Where the dragged tab lands: each neighbour it has passed by half its width. */
function dragTargetIndex(drag: TabDrag, deltaX: number): number {
    let index = drag.from;
    let travel = deltaX;
    while (travel > 0 && index < drag.last) {
        const next = drag.widths[index + 1]!;
        if (travel <= next / 2) break;
        travel -= next;
        index += 1;
    }
    while (travel < 0 && index > drag.first) {
        const previous = drag.widths[index - 1]!;
        if (-travel <= previous / 2) break;
        travel += previous;
        index -= 1;
    }
    return index;
}

/**
 * How far the dragged tab may travel along the strip: up to the far edge of
 * the first and last slots it may land in, so it never covers a pinned tab.
 */
function dragTravel(drag: TabDrag, deltaX: number): number {
    const span = (from: number, to: number) =>
        drag.widths.slice(from, to).reduce((sum, width) => sum + width, 0);
    return Math.min(
        Math.max(deltaX, -span(drag.first, drag.from)),
        span(drag.from + 1, drag.last + 1),
    );
}

/**
 * The strip's order after a drop. The slot was chosen among the tabs the drag
 * held, so it is stated against the ones that are there now: behind the nearest
 * tab before it that is still open, or in front of the nearest one after it.
 */
function orderAfterDrag(ids: readonly string[], drag: TabDrag): readonly string[] {
    const held = drag.tabs.map((tab) => tab.id).filter((id) => id !== drag.id);
    const next = ids.filter((id) => id !== drag.id);
    const before = held
        .slice(0, drag.to)
        .reverse()
        .find((id) => next.includes(id));
    const after = held.slice(drag.to).find((id) => next.includes(id));
    const slot =
        before !== undefined
            ? next.indexOf(before) + 1
            : after !== undefined
              ? next.indexOf(after)
              : next.length;
    next.splice(slot, 0, drag.id);
    return next;
}

/**
 * How far a tab slides while another one is dragged across it: every tab between
 * the drag's origin and its target steps aside by exactly the dragged tab's
 * width, which is what makes the gap follow the pointer.
 */
function tabShift(drag: TabDrag, index: number): number {
    if (index === drag.from) return 0;
    const width = drag.widths[drag.from] ?? 0;
    if (drag.from < drag.to && index > drag.from && index <= drag.to) return -width;
    if (drag.to < drag.from && index >= drag.to && index < drag.from) return width;
    return 0;
}
/**
 * C-025 Tabs — horizontal tab bar on a bottom hairline. Each tab is a `role=tab`
 * button that optionally carries a leading Icon and a trailing CountBadge; the
 * active tab stands in the selected fill with its label and icon in the primary
 * text color, and the one under the pointer in a hover bubble. Sizes 32/40/48 high.
 * With `onClose` each tab also carries a close control that reveals on hover,
 * and with `onReorder` the tabs can be dragged into a different order: the
 * dragged tab follows the pointer while its neighbours slide aside, and the new
 * order is reported once on release. Dragging a tab never selects it — a drag
 * rearranges the bar, and only a press that stays put chooses a tab. With
 * `tabMenuItems` a right click on a tab opens a context menu of the actions the
 * owner returns for it — archive this one, the ones beside it, all of them —
 * clamped to the viewport and dismissed by a click elsewhere or Escape.
 */
export function Tabs(props: TabsProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "closeLabel",
        "closeShortcut",
        "closePresentation",
        "closeRevealedId",
        "style",
        "activeId",
        "onClose",
        "onDoubleClick",
        "onIntent",
        "onReorder",
        "onSelect",
        "onTabMenuSelect",
        "onTransfer",
        "tabMenuItems",
        "tabs",
        "size",
        "transferTargets",
        "transferable",
    ]);
    const size = () => local.size ?? "medium";
    // A pointer that rests on a tab, or presses it, reports the intent; one only passing over
    // reports nothing, and neither does a tab taken off the screen while the pointer rested.
    const intentTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const intent = (tab: HTMLElement, id: string, now: boolean): void => {
        clearTimeout(intentTimer.current);
        const onIntent = local.onIntent;
        if (onIntent === undefined) return;
        if (now) onIntent(id);
        else
            intentTimer.current = setTimeout(() => {
                if (tab.isConnected) onIntent(id);
            }, TAB_INTENT_DWELL_MS);
    };
    // The context menu is local UI state: it exists between the right click
    // that opened it and the dismissal or selection that closes it, and never
    // becomes product state.
    const menuRoot = useRef<HTMLDivElement>(null);
    const [tabMenu, setTabMenu] = useState<{
        tab: TabItem;
        items: MenuItem[];
        x: number;
        y: number;
        /**
         * The fixed offsets that put the menu at `x`, `y` in the window, once
         * measured: inside a connection the menu is laid out against the
         * connection's surface, not the window the pointer was reported in.
         */
        left?: number;
        top?: number;
    }>();
    // eslint-disable-next-line happy-react/no-layout-effect -- the context menu must measure its rendered height before clamping the fixed popover to the viewport, and global dismissal listeners require imperative cleanup
    useLayoutEffect(() => {
        if (!tabMenu) return;
        const bounds = menuRoot.current?.getBoundingClientRect();
        if (bounds) {
            const x = Math.max(8, Math.min(tabMenu.x, window.innerWidth - bounds.width - 8));
            const y = Math.max(8, Math.min(tabMenu.y, window.innerHeight - bounds.height - 8));
            const block = fixedBlockMeasure(menuRoot.current?.parentElement ?? document.body);
            const left = x - block.left;
            const top = y - block.top;
            if (
                x !== tabMenu.x ||
                y !== tabMenu.y ||
                left !== tabMenu.left ||
                top !== tabMenu.top
            ) {
                setTabMenu({ ...tabMenu, x, y, left, top });
                return;
            }
        }
        const close = (event: Event) => {
            if (!menuRoot.current?.contains(event.target as Node)) setTabMenu(undefined);
        };
        const dismiss = () => setTabMenu(undefined);
        const escape = menuRoot.current
            ? escapeLayerRegister(menuRoot.current, "menu", dismiss)
            : undefined;
        document.addEventListener("pointerdown", close);
        window.addEventListener("resize", dismiss);
        return () => {
            document.removeEventListener("pointerdown", close);
            escape?.();
            window.removeEventListener("resize", dismiss);
        };
    }, [tabMenu]);
    const openTabMenu = (tab: TabItem, event: MouseEvent<HTMLButtonElement>) => {
        const owned = local.tabMenuItems?.(tab) ?? [];
        // Moving the tab is this component's own act, so it offers it itself
        // rather than making every strip in the product word it again.
        const moves: MenuItem[] = movable(tab)
            ? handTargets(tab).map((target) => ({
                  icon:
                      target.side === "leading"
                          ? ("panel-collapse" as const)
                          : ("panel-expand" as const),
                  id: `${TRANSFER_MENU_PREFIX}${target.zone}`,
                  kind: "item" as const,
                  label: t().shell.tabs.moveTo({ place: target.label }),
              }))
            : [];
        const items: MenuItem[] =
            moves.length > 0 && owned.some((entry) => entry.kind === "item")
                ? [...owned, { kind: "separator" as const }, ...moves]
                : [...owned, ...moves];
        if (!items.some((entry) => entry.kind === "item")) {
            setTabMenu(undefined);
            return;
        }
        event.preventDefault();
        setTabMenu({
            items,
            tab,
            x: event.clientX,
            y: event.clientY,
        });
    };
    // The drag is local UI state: it exists only between pointer-down and
    // pointer-up and never becomes the order, which the owner keeps owning. The
    // ref is what the handlers read, so a pointer event that arrives before
    // React has re-rendered still sees the drag that the previous one started;
    // the state exists only to paint it.
    const dragRef = useRef<TabDrag | undefined>(undefined);
    // A drag ends in a click on the tab that was dragged. Rearranging tabs is
    // not choosing one, so that click is swallowed; the flag is cleared by the
    // click it belongs to, or by the next press if the browser fires none.
    const dragClick = useRef(false);
    const [drag, dragPaint] = useState<TabDrag | undefined>(undefined);
    const list = useRef<HTMLDivElement>(null);
    const dragSet = (next: TabDrag | undefined): void => {
        dragRef.current = next;
        dragPaint(next);
    };
    /**
     * Ends the gesture whatever ended it: the tab stops being carried, the
     * pointer goes back to the document, and every zone in the window goes dark.
     * Releasing the capture is not automatic when the drag ends by any route
     * other than the pointer coming up.
     */
    const dragRelease = (): void => {
        const current = dragRef.current;
        if (current?.captured?.hasPointerCapture(current.pointerId))
            current.captured.releasePointerCapture(current.pointerId);
        dragSet(undefined);
        transferZonesDisarm();
    };
    // What a move has just done, for a reader who cannot see the tab travel.
    // Written into two regions in turn: a region given the same words twice has
    // not changed, and a screen reader says nothing about it, so each move
    // speaks from the region the previous one left silent.
    const [announcements, setAnnouncements] = useState<readonly [string, string]>(["", ""]);
    const [announceSlot, setAnnounceSlot] = useState(0);
    const moveAnnounce = (text: string): void => {
        const slot = announceSlot === 0 ? 1 : 0;
        setAnnounceSlot(slot);
        setAnnouncements(slot === 0 ? [text, ""] : ["", text]);
    };
    const targets = (tab: TabItem | undefined): readonly TabTransferTarget[] => {
        const given = local.transferTargets;
        if (given === undefined) return [];
        if (typeof given !== "function") return given;
        return tab === undefined ? [] : given(tab);
    };
    /** The destinations a keyboard or a menu can name, without a pointer's slots. */
    const handTargets = (tab: TabItem): readonly TabTransferTarget[] =>
        targets(tab).filter((target) => target.pointerOnly !== true);
    /** Whether this tab is one the owner lets leave the strip. */
    const movable = (tab: TabItem): boolean =>
        targets(tab).length > 0 &&
        local.onTransfer !== undefined &&
        (local.transferable?.(tab) ?? true);
    /**
     * Moves one tab to a destination. `handed` is true when the reader moved it
     * without a pointer — with the keyboard, or from the menu — which is when
     * the moved tab should be waiting for them on the other side rather than
     * leaving focus on a strip that no longer holds it.
     */
    const transferRun = (
        tab: TabItem,
        target: TabTransferTarget,
        handed = false,
        index?: number,
    ): void => {
        if (handed) transferFocusRequest(tab.id);
        local.onTransfer?.(tab.id, target.zone, index);
        haptic("impact");
        moveAnnounce(t().shell.tabs.moved({ name: tab.label, place: target.label }));
    };

    // Whether a drag is in flight, rather than which one: the drag object is
    // replaced on every pointer move, and the listener below cares only that
    // there is something to cancel.
    const dragging = drag !== undefined;
    // eslint-disable-next-line happy-react/no-layout-effect -- Escape has to reach a drag that owns the pointer capture, and only the document hears it; the listener and the capture both live for one gesture and must be released imperatively
    useLayoutEffect(() => {
        if (!dragging) return;
        // Written out here rather than called from the render body: this effect
        // runs for the whole gesture, and a helper rebuilt on every render would
        // make its cleanup run — and so end the drag — on every render too.
        const release = () => {
            const current = dragRef.current;
            if (current?.captured?.hasPointerCapture(current.pointerId))
                current.captured.releasePointerCapture(current.pointerId);
            dragRef.current = undefined;
            dragPaint(undefined);
            transferZonesDisarm();
        };
        const cancel = () => {
            // Dropped nowhere: the strip keeps the order it had and the tab
            // stays where it was, which is what makes a drag reversible.
            dragClick.current = true;
            release();
        };
        const escape = list.current ? escapeLayerRegister(list.current, "bar", cancel) : undefined;
        return () => {
            escape?.();
            // The zones are marked in the document rather than in this tree, so
            // a strip torn down mid-gesture — the project closed, the group
            // replaced — would otherwise leave them lit with nothing to drop.
            release();
        };
    }, [dragging]);

    // A tab moved here without a pointer is one the reader is still holding, in
    // the sense that matters to a keyboard: it has to be where the next key
    // press lands. The strip that lost it cannot do this, because by the time
    // the move has happened the tab is drawn here instead.
    // eslint-disable-next-line happy-react/no-layout-effect -- focus is a property of the document, not of this tree, and must be set on the rendered element before the reader's next key press reaches it
    useLayoutEffect(() => {
        const claimed = transferFocusClaim(local.tabs.map((tab) => tab.id));
        if (claimed === undefined) return;
        const arrived = list.current?.querySelector<HTMLElement>(
            `[data-happy-desktop-ui="tab"][data-tab-id="${CSS.escape(claimed)}"]`,
        );
        arrived?.focus();
    });

    const dragStart = (event: ReactPointerEvent<HTMLButtonElement>, index: number): void => {
        dragClick.current = false;
        // A strip whose tabs can only be moved to the other side of the window
        // is still a strip whose tabs are dragged: rearranging and moving out
        // are the same gesture, and either one alone is enough to start it.
        const tab = local.tabs[index]!;
        const draggable = !tab.pinned && (local.onReorder !== undefined || movable(tab));
        if (!draggable || event.button !== 0) return;
        // A pointer-down on the close control is that control's, not a drag.
        if ((event.target as HTMLElement).closest('[data-happy-desktop-ui="tab-close"]')) return;
        const widths = [...(list.current?.children ?? [])].map(
            (child) => (child as HTMLElement).offsetWidth,
        );
        let first = index;
        while (first > 0 && !local.tabs[first - 1]!.pinned) first -= 1;
        let last = index;
        while (last < local.tabs.length - 1 && !local.tabs[last + 1]!.pinned) last += 1;
        const captured = event.currentTarget;
        captured.setPointerCapture(event.pointerId);
        // Every place this tab could go lights up as it is picked up, so where
        // a drag is allowed to end is visible before it has gone anywhere.
        if (movable(tab)) transferZonesArm(targets(tab).map((target) => target.zone));
        dragSet({
            captured,
            carried: false,
            deltaX: 0,
            first,
            from: index,
            id: tab.id,
            last,
            moved: false,
            pointerId: event.pointerId,
            pointerX: event.clientX,
            pointerY: event.clientY,
            startX: event.clientX,
            tabs: local.tabs,
            to: index,
            widths,
        });
    };

    const dragMove = (event: ReactPointerEvent<HTMLButtonElement>): void => {
        const current = dragRef.current;
        if (!current || event.pointerId !== current.pointerId) return;
        const deltaX = event.clientX - current.startX;
        const strip = list.current?.getBoundingClientRect();
        const outside =
            strip !== undefined &&
            (event.clientY < strip.top ||
                event.clientY > strip.bottom ||
                event.clientX < strip.left ||
                event.clientX > strip.right);
        const tab = local.tabs.find((entry) => entry.id === current.id);
        const carried = outside && tab !== undefined && movable(tab);
        if (!current.moved && !carried && Math.abs(deltaX) < DRAG_THRESHOLD) return;
        const drop = carried
            ? transferDropAt(
                  event.clientX,
                  event.clientY,
                  targets(tab).map((target) => target.zone),
              )
            : undefined;
        const zone = drop?.zone;
        if (!carried && current.carried)
            transferZonesArm(targets(tab).map((target) => target.zone));
        const carriedOrigin =
            carried && !current.carried && list.current
                ? fixedBlockMeasure(list.current)
                : undefined;
        // A tick when the tab crosses into a new slot, and one when it crosses
        // into a zone: both are the moment the drop's meaning changes.
        if (zone !== current.zone || drop?.index !== current.zoneIndex) haptic("selection");
        // While the tab is being carried the strip stops rearranging itself:
        // the drag has stopped being about the order it came from. A tab that
        // cannot leave, taken outside the strip, puts its neighbours back where
        // they were: let go there, it goes nowhere.
        const travel = carried ? deltaX : dragTravel(current, deltaX);
        const to = carried ? current.to : outside ? current.from : dragTargetIndex(current, travel);
        if (!carried && to !== current.to) haptic("selection");
        dragSet({
            ...current,
            carried,
            deltaX: travel,
            moved: true,
            pointerX: event.clientX,
            pointerY: event.clientY,
            to,
            ...(carriedOrigin === undefined
                ? {}
                : { carriedOriginX: carriedOrigin.left, carriedOriginY: carriedOrigin.top }),
            ...(zone === undefined ? { zone: undefined } : { zone }),
            zoneIndex: drop?.index,
        });
    };

    const dragEnd = (event: ReactPointerEvent<HTMLButtonElement>): void => {
        const current = dragRef.current;
        if (!current || event.pointerId !== current.pointerId) return;
        dragRelease();
        if (!current.moved) return;
        dragClick.current = true;
        // The dragged tab closed while it was held: there is nothing to put down.
        const tab = local.tabs.find((entry) => entry.id === current.id);
        if (!tab) return;
        // Released over a zone, the tab goes there. Released anywhere else
        // outside the strip it goes nowhere: a drag that ends over the
        // transcript is a drag the reader thought better of, not a drop.
        if (current.zone !== undefined) {
            const target = targets(tab).find((candidate) => candidate.zone === current.zone);
            if (target) transferRun(tab, target, false, current.zoneIndex);
            return;
        }
        if (current.carried) return;
        if (current.to === current.from) return;
        const ids = local.tabs.map((entry) => entry.id);
        const order = orderAfterDrag(ids, current);
        if (order.every((id, index) => id === ids[index])) return;
        haptic("impact");
        local.onReorder?.(order, current.id);
    };

    /**
     * Alt and the arrow pointing at the destination, which is how a row is moved
     * in the sidebar too. A strip with one destination answers both arrows that
     * name it; a tab that cannot leave answers neither.
     */
    const moveByKey = (event: ReactKeyboardEvent<HTMLButtonElement>, tab: TabItem): void => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (!movable(tab)) return;
        const side = event.key === "ArrowLeft" ? "leading" : "trailing";
        const target = handTargets(tab).find((candidate) => candidate.side === side);
        if (!target) return;
        event.preventDefault();
        // A hand already holds this tab: two moves of the same tab at once would
        // each be stated against a strip the other has already changed.
        if (dragRef.current) return;
        transferRun(tab, target, true);
    };

    // Each held tab still shows its latest title and activity.
    const shown = drag
        ? drag.tabs.map((held) => local.tabs.find((tab) => tab.id === held.id) ?? held)
        : local.tabs;

    return (
        <div
            {...rest}
            className={["happy-tabs", local.className].filter(Boolean).join(" ")}
            data-dragging={drag?.moved ? "" : undefined}
            data-happy-desktop-ui="tabs"
            data-close-presentation={local.closePresentation}
            data-size={size()}
            ref={list}
            role="tablist"
            style={local.style}
        >
            {shown.map((tab, index) => {
                const active = () => tab.id === local.activeId;
                const dragged = () => drag?.moved === true && drag.from === index;
                const shift = () => (drag?.moved ? tabShift(drag, index) : 0);
                return (
                    <button
                        aria-label={tab.iconOnly ? tab.label : undefined}
                        aria-selected={active() ? "true" : "false"}
                        key={tab.id}
                        className="happy-tabs__tab"
                        data-active={active() ? "" : undefined}
                        data-close-revealed={tab.id === local.closeRevealedId ? "" : undefined}
                        data-carried={dragged() && drag?.carried ? "" : undefined}
                        data-dragged={dragged() ? "" : undefined}
                        data-voice-focus={tab.voiceFocus ? "" : undefined}
                        data-happy-desktop-ui="tab"
                        data-preview={tab.preview ? "" : undefined}
                        data-reorderable={
                            !tab.pinned && (local.onReorder || movable(tab)) ? "" : undefined
                        }
                        data-tab-id={tab.id}
                        onClick={() => {
                            if (dragClick.current) {
                                dragClick.current = false;
                                return;
                            }
                            local.onSelect(tab.id);
                        }}
                        onContextMenu={(event) => openTabMenu(tab, event)}
                        onDoubleClick={() => local.onDoubleClick?.(tab.id)}
                        onKeyDown={(event) => moveByKey(event, tab)}
                        onPointerCancel={dragEnd}
                        onPointerDown={(event) => {
                            if (event.button === 0) intent(event.currentTarget, tab.id, true);
                            dragStart(event, index);
                        }}
                        onPointerEnter={(event) => intent(event.currentTarget, tab.id, false)}
                        onPointerLeave={() => clearTimeout(intentTimer.current)}
                        onPointerMove={dragMove}
                        onPointerUp={dragEnd}
                        role="tab"
                        title={tab.iconOnly || tab.labelTooltip ? tab.label : undefined}
                        style={
                            dragged()
                                ? { transform: `translateX(${drag!.deltaX}px)` }
                                : shift() !== 0
                                  ? { transform: `translateX(${shift()}px)` }
                                  : undefined
                        }
                        type="button"
                    >
                        {tabLeadingMark(tab, iconSizes[size()])}
                        {tab.iconOnly ? null : (
                            <span
                                className="happy-tabs__tab-label"
                                data-happy-desktop-ui="tab-label"
                                dir={tab.labelTooltip ? "auto" : undefined}
                                data-placeholder={tab.labelPlaceholder ? "" : undefined}
                            >
                                {/* The tab's own colour, with a pale band wiping
                                through it. Busy is a passing state, so it may
                                not restyle the title: the active tab is already
                                the darkest one in the strip, and painting its
                                title again here would stack a second emphasis
                                on top of one the tab had already earned. Only
                                the travelling band is new. */}
                                {tab.busy && !tab.awaitingInput && tab.labelShimmer !== false ? (
                                    <ShimmerText sweep="sheen" tone="inherit">
                                        {tab.label}
                                    </ShimmerText>
                                ) : (
                                    tab.label
                                )}
                            </span>
                        )}
                        {tab.voiceFocus ? (
                            <span
                                aria-label={t().shell.sidebar.voiceFocus}
                                className="happy-tabs__tab-voice"
                                data-happy-desktop-ui="tab-voice"
                                role="img"
                            >
                                <Icon name="mic" size={12} />
                            </span>
                        ) : null}
                        {tab.changes && (tab.changes.added > 0 || tab.changes.deleted > 0) ? (
                            <ChangeStats added={tab.changes.added} deleted={tab.changes.deleted} />
                        ) : null}
                        {tab.badge !== undefined ? (
                            <CountBadge
                                className="happy-tabs__tab-badge"
                                count={tab.badge!}
                                tone={active() ? "accent" : "neutral"}
                            />
                        ) : null}
                        {((closable, activity) =>
                            /* One lane at the trailing edge, holding what the
                               tab is doing and the control that closes it. They
                               share it rather than sitting side by side: both
                               answer "this tab, right now", the reader only ever
                               wants one of them, and a second box would leave a
                               permanent gap on every tab that is merely
                               closable. The close control wins whenever it is
                               revealed, so reaching for it is never a race
                               against a spinner appearing under the pointer. */
                            closable || tab.busy !== undefined || activity ? (
                                <span
                                    className="happy-tabs__tab-trailing"
                                    data-happy-desktop-ui="tab-trailing"
                                >
                                    {activity ? (
                                        <span
                                            className="happy-tabs__tab-activity"
                                            data-happy-desktop-ui="tab-activity"
                                        >
                                            {activity}
                                        </span>
                                    ) : null}
                                    {closable ? (
                                        /* A `span` because the tab itself is the
                                           button: nesting one button inside
                                           another is invalid, and this control
                                           must sit inside the tab box so it
                                           tracks its hover. */
                                        <span
                                            aria-keyshortcuts={
                                                active() ? local.closeShortcut?.aria : undefined
                                            }
                                            aria-label={local.closeLabel ?? t().shell.tabs.closeTab}
                                            className="happy-tabs__tab-close"
                                            data-happy-desktop-ui="tab-close"
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                local.onClose!(tab.id);
                                            }}
                                            onKeyDown={(event) => {
                                                if (event.key !== "Enter" && event.key !== " ")
                                                    return;
                                                event.preventDefault();
                                                event.stopPropagation();
                                                local.onClose!(tab.id);
                                            }}
                                            role="button"
                                            tabIndex={0}
                                        >
                                            <Icon name="close" size={12} />
                                        </span>
                                    ) : null}
                                </span>
                            ) : null)(
                            local.onClose !== undefined && tab.closable !== false,
                            /* An overlay lane is a sidebar row's trailing
                               cell, so it reports at the sidebar's size. */
                            tabActivityMark(tab, local.closePresentation === "overlay" ? 14 : 12),
                        )}
                    </button>
                );
            })}
            {drag?.carried ? (
                <TabCarried
                    over={drag.zone !== undefined}
                    size={size()}
                    tab={shown[drag.from]!}
                    x={drag.pointerX - (drag.carriedOriginX ?? 0)}
                    y={drag.pointerY - (drag.carriedOriginY ?? 0)}
                />
            ) : null}
            {/* Said out loud, never drawn. Both regions stay mounted, because a
                region that arrives with its own text is one a screen reader may
                never have been watching. */}
            {announcements.map((text, slot) => (
                <span
                    aria-live="polite"
                    className="happy-tabs__announcement"
                    data-happy-desktop-ui="tabs-announcement"
                    key={slot === 0 ? "first" : "second"}
                    role="status"
                >
                    {text}
                </span>
            ))}
            {tabMenu ? (
                // The strip that holds the tabs is a clipping, masked scrollport
                // one bar tall, so a menu left inside it is cut down to the bar.
                // It hangs off the window's overlay lane instead.
                <WindowOverlay>
                    <div
                        className="happy-tabs__menu"
                        data-happy-desktop-ui="tabs-menu"
                        ref={menuRoot}
                        style={{ left: tabMenu.left ?? tabMenu.x, top: tabMenu.top ?? tabMenu.y }}
                    >
                        <Menu
                            items={tabMenu.items}
                            onSelect={(actionId) => {
                                const tab = tabMenu.tab;
                                const at = { x: tabMenu.x, y: tabMenu.y };
                                setTabMenu(undefined);
                                if (actionId.startsWith(TRANSFER_MENU_PREFIX)) {
                                    const zone = actionId.slice(TRANSFER_MENU_PREFIX.length);
                                    const target = targets(tab).find(
                                        (candidate) => candidate.zone === zone,
                                    );
                                    if (target) transferRun(tab, target, true);
                                    return;
                                }
                                local.onTabMenuSelect?.(tab, actionId, at);
                            }}
                            width={216}
                        />
                    </div>
                </WindowOverlay>
            ) : null}
        </div>
    );
}
