import { t } from "happy-desktop-i18n";
import { partitionComponentProps } from "./componentProps";
import {
    createContext,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { KeyCap } from "./Badge";
import { FindBar } from "./FindBar";
import {
    FIND_MATCH_LIMIT,
    findInPageClear,
    findInPageMatches,
    findInPagePaint,
    findStartOf,
    findStepFrom,
} from "./findInPage";
import { Icon } from "./Icon";
import { LinkContextMenu } from "./LinkContextMenu";
import {
    commandShortcut,
    commandShortcutMatches,
    windowShortcutBlocked,
    type KeyboardShortcut,
} from "./keyboardShortcut";
import { Tooltip } from "./Tooltip";
import { WindowOverlayHostContext } from "./WindowOverlay";
import { windowCaptionShellRef } from "./windowCaption";
export type AppShellProps = Omit<HTMLAttributes<HTMLDivElement>, "style"> & {
    children: ReactNode;
    sidebar?: ReactNode;
    style?: CSSProperties;
    titleBar?: ReactNode;
    /** Enables native macOS traffic-light spacing and draggable desktop header chrome. */
    windowControls?: boolean;
    /**
     * The window is in macOS full screen, where the traffic lights are gone. The
     * chrome inset closes with them — the sidebar toggle returns to the window's
     * left edge and the headings beside it follow — while the drag lanes stay put.
     * No CSS media query reports this, so the desktop shell supplies it.
     */
    windowFullScreen?: boolean;
    /**
     * The host draws macOS traffic lights over the window's top-left corner.
     * Only then is a lane held for them; full screen hides them regardless.
     * Defaults to true; a host on Windows or Linux passes false, so the
     * sidebar toggle and headings sit at the window's ordinary 12px inset.
     */
    windowTrafficLights?: boolean;
    /**
     * The host draws Windows' caption buttons over the window's top-right
     * corner. The workspace's card then starts under a strip of the window's
     * ground across the top, which holds the caption buttons and the sidebar's
     * controls, so no page ever lies under them.
     */
    windowCaptionStrip?: boolean;
    /** Compact, shared title/tab band, with sidebar controls at its leading edge. */
    navigationChrome?: "integrated";
    /** Create control beside the sidebar toggle in the integrated header. */
    sidebarCollapsedAction?: { label: string; onClick: () => void; shortcut?: KeyboardShortcut };
    /**
     * The open sidebar draws its own Create row, so the header keeps its create
     * control only while the sidebar is hidden: one Create on screen, never two.
     */
    sidebarOwnsCreate?: boolean;
    /** Integrated controls occupy the header only when navigation is collapsed. */
    sidebarCollapsedLayout?: "lane" | "overlay";
    /**
     * Back and forward through the places the window showed, as a browser's
     * arrows, at the trailing edge of the integrated sidebar band. An arrow with
     * nowhere to go stays in its place, dimmed.
     */
    navigationHistory?: {
        readonly canGoBack: boolean;
        readonly canGoForward: boolean;
        readonly onBack: () => void;
        readonly onForward: () => void;
    };
    /**
     * A connection rail stands between the window's left edge and this shell,
     * holding most of the traffic lights' lane itself. The chrome inset closes
     * as in full screen, but in a window the lights still reach past the rail,
     * so the sidebar heading starts where their safe area ends.
     */
    connectionRail?: boolean;
    /**
     * Enables the left sidebar show/hide toggle and pointer/keyboard resize. When
     * omitted the sidebar keeps its fixed `clamp(250px, 30vw, 360px)` contract and
     * renders no interaction chrome, so existing callers are unaffected.
     */
    sidebarCollapsible?: boolean;
    /**
     * Initial sidebar width (clamped). A fixed sidebar given one keeps that
     * width instead of the standalone clamp.
     */
    sidebarDefaultWidth?: number;
    /** Reports each resize of a collapsible sidebar. */
    onSidebarWidthChange?: (width: number) => void;
    sidebarMinWidth?: number;
    sidebarMaxWidth?: number;
    /** Start collapsed. The sidebar DOM stays mounted; only its box is hidden. */
    sidebarDefaultCollapsed?: boolean;
    /**
     * Controlled collapse: the caller owns whether the sidebar is folded away
     * and hears every request to change it — the toggle, the reveal control,
     * and Command-S all go through `onSidebarCollapsedChange`. Omit it and
     * AppShell keeps the fold itself, seeded by `sidebarDefaultCollapsed`.
     */
    sidebarCollapsed?: boolean;
    onSidebarCollapsedChange?: (collapsed: boolean) => void;
    sidebarCollapseLabel?: string;
    sidebarExpandLabel?: string;
    sidebarResizeLabel?: string;
    /** Bind Command-S to toggle the sidebar unless a focused control handles it. */
    sidebarShortcut?: boolean;
    /**
     * Bind Command-F to a find bar over the workspace alone — never the
     * sidebar, nor a side pane laid out in the workspace — matching only text
     * already drawn in it.
     */
    findShortcut?: boolean;
};
/**
 * Tells the shell that a task layout on screen stands its corner controls in
 * pills, until the returned function is called, so a folded sidebar's controls
 * join them. Undefined where no shell is around the layout.
 */
export const AppShellHeaderPillContext = createContext<(() => () => void) | undefined>(undefined);
const SIDEBAR_DEFAULT_WIDTH = 288;
export const APP_SHELL_SIDEBAR_DEFAULT_WIDTH = SIDEBAR_DEFAULT_WIDTH;
const SIDEBAR_MIN_WIDTH = 220;
const SIDEBAR_MAX_WIDTH = 480;
const FIXED_SIDEBAR_MIN_WIDTH = 250;
const REVEAL_WIDTH = 48;
/**
 * What the workspace keeps, beside its side lanes, at the shell's 720px
 * floor. The same number app-shell.css states.
 */
const WORKSPACE_MIN_WIDTH = 140;
/**
 * How wide the sidebar may grow: never past the room left once the
 * workspace has its own floor, so the window clips neither.
 */
function sidebarMaxWidthOf(cap: number, min: number): number {
    const viewport = typeof window === "undefined" ? 0 : window.innerWidth;
    if (!(viewport > 0)) return cap;
    return Math.max(min, Math.min(cap, viewport - WORKSPACE_MIN_WIDTH));
}
const SIDEBAR_SHORTCUT = commandShortcut("s");
const FIND_SHORTCUT = commandShortcut("f");
/**
 * The chord this shell folds its sidebar on. Exported so a surface that offers
 * the same fold elsewhere — the command palette's row — shows the cap the shell
 * actually answers to rather than a copy of it.
 */
export const APP_SHELL_SIDEBAR_SHORTCUT = SIDEBAR_SHORTCUT;
function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}
/**
 * A vertical drag divider. It is the ARIA `separator` that owns the adjacent
 * region's width: pointer drags use pointer capture (no window listeners), and
 * Arrow/Home/End keys nudge the boundary. `edge` names which side of the region
 * the handle sits on. All resize state is local UI state; the caller receives
 * only clamped width values through `onResize`.
 */
function ResizeHandle(props: {
    edge: "left" | "right";
    label: string;
    max: number;
    min: number;
    onResize: (next: number) => void;
    onResizeEnd?: (next: number) => void;
    step?: number;
    value: number;
}) {
    const drag = useRef<{ latestWidth: number; pointerX: number; width: number } | null>(null);
    const sign = props.edge === "right" ? 1 : -1;
    const step = props.step ?? 16;
    function nextWidth(width: number) {
        return clamp(Math.round(width), props.min, props.max);
    }
    function apply(width: number, settled: boolean) {
        const next = nextWidth(width);
        props.onResize(next);
        if (settled) props.onResizeEnd?.(next);
    }
    function finishDrag() {
        const current = drag.current;
        if (!current) return;
        drag.current = null;
        props.onResizeEnd?.(current.latestWidth);
    }
    return (
        <div
            aria-label={props.label}
            aria-orientation="vertical"
            aria-valuemax={props.max}
            aria-valuemin={props.min}
            aria-valuenow={Math.round(props.value)}
            className="happy-desktop-app-shell__resize-handle"
            data-edge={props.edge}
            data-happy-desktop-ui="app-shell-resize-handle"
            onKeyDown={(event) => {
                const keyDelta =
                    event.key === "ArrowRight"
                        ? step
                        : event.key === "ArrowLeft"
                          ? -step
                          : undefined;
                if (keyDelta !== undefined) {
                    event.preventDefault();
                    apply(props.value + sign * keyDelta, true);
                } else if (event.key === "Home") {
                    event.preventDefault();
                    apply(props.edge === "right" ? props.min : props.max, true);
                } else if (event.key === "End") {
                    event.preventDefault();
                    apply(props.edge === "right" ? props.max : props.min, true);
                }
            }}
            onLostPointerCapture={() => {
                finishDrag();
            }}
            onPointerCancel={() => {
                finishDrag();
            }}
            onPointerDown={(event) => {
                event.preventDefault();
                drag.current = {
                    latestWidth: props.value,
                    pointerX: event.clientX,
                    width: props.value,
                };
                try {
                    event.currentTarget.setPointerCapture(event.pointerId);
                } catch {
                    // Synthetic or already-released pointers cannot be captured; the
                    // move handler still works when events target this element.
                }
            }}
            onPointerMove={(event) => {
                const start = drag.current;
                if (!start) return;
                const next = nextWidth(start.width + sign * (event.clientX - start.pointerX));
                start.latestWidth = next;
                props.onResize(next);
            }}
            onPointerUp={(event) => {
                finishDrag();
                try {
                    event.currentTarget.releasePointerCapture(event.pointerId);
                } catch {
                    // Capture may already be lost; clearing drag state above is enough.
                }
            }}
            role="separator"
            // A focusable window splitter is an intentionally interactive separator
            // (WAI-ARIA window-splitter pattern): it must take keyboard focus so the
            // Arrow/Home/End resize keys above are reachable without a pointer.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable resize separator
            tabIndex={0}
        >
            <span
                className="happy-desktop-app-shell__resize-line"
                data-happy-desktop-ui="app-shell-resize-line"
            />
        </div>
    );
}
/*
 * Window composition for the Happy desktop app: the window's frame. An
 * optional title bar row, then navigation | workspace, meeting on a hairline
 * so the desktop feels like one native surface. What the workspace holds,
 * one pane or a main and a side pane across a divider, is the workspace's
 * own: a `TaskLayout` laid in it, never a lane of this shell.
 *
 * The sidebar collapse/resize is a narrowly scoped local UI interaction owned
 * here so application code stays props-only. Every region stays mounted
 * across it so focus, scroll, and any in-flight content survive.
 */
export function AppShell(props: AppShellProps) {
    const shell = useRef<HTMLDivElement>(null);
    const [linkMenu, setLinkMenu] = useState<{ x: number; y: number; href: string }>();
    // The overlay lane below, held as state rather than in a ref because the
    // surfaces that portal into it render from this shell's own subtree and
    // must be told once the node they hang from exists.
    const [overlayHost, setOverlayHost] = useState<HTMLDivElement | null>(null);
    const [local, rest] = partitionComponentProps(props, [
        "children",
        "className",
        "sidebar",
        "style",
        "titleBar",
        "windowControls",
        "windowFullScreen",
        "windowTrafficLights",
        "windowCaptionStrip",
        "navigationChrome",
        "sidebarCollapsedAction",
        "sidebarOwnsCreate",
        "sidebarCollapsedLayout",
        "connectionRail",
        "sidebarCollapsible",
        "sidebarDefaultWidth",
        "navigationHistory",
        "onSidebarWidthChange",
        "sidebarMinWidth",
        "sidebarMaxWidth",
        "sidebarDefaultCollapsed",
        "sidebarCollapsed",
        "onSidebarCollapsedChange",
        "sidebarCollapseLabel",
        "sidebarExpandLabel",
        "sidebarResizeLabel",
        "sidebarShortcut",
        "findShortcut",
    ]);
    const sidebarMin = local.sidebarMinWidth ?? SIDEBAR_MIN_WIDTH;
    const sidebarCap = local.sidebarMaxWidth ?? SIDEBAR_MAX_WIDTH;
    const [sidebarCollapsedLocal, setSidebarCollapsedLocal] = useState(
        local.sidebarDefaultCollapsed ?? false,
    );
    const sidebarCollapsedControlled = local.sidebarCollapsed !== undefined;
    const sidebarCollapsed = local.sidebarCollapsed ?? sidebarCollapsedLocal;
    const onSidebarCollapsedChange = local.onSidebarCollapsedChange;
    const setSidebarCollapsed = (collapsed: boolean) => {
        if (!sidebarCollapsedControlled) setSidebarCollapsedLocal(collapsed);
        onSidebarCollapsedChange?.(collapsed);
    };
    // Marked straight on the DOM: the layouts are deep in the workspace, and
    // one coming or going must not render the shell again.
    const [{ mount: headerPillMount, show: headerPillShow }] = useState(() => {
        let controls: HTMLElement | null = null;
        let layouts = 0;
        const mark = () => controls?.toggleAttribute("data-header-pill", layouts > 0);
        return {
            mount: (node: HTMLDivElement | null) => {
                controls = node;
                mark();
            },
            show: () => {
                layouts += 1;
                mark();
                return () => {
                    layouts -= 1;
                    mark();
                };
            },
        };
    });
    const [sidebarWidth, setSidebarWidth] = useState(() =>
        clamp(local.sidebarDefaultWidth ?? SIDEBAR_DEFAULT_WIDTH, sidebarMin, sidebarCap),
    );
    const sidebarMax = local.sidebarMaxWidth ?? sidebarMaxWidthOf(sidebarCap, sidebarMin);
    const sidebarInteractive = local.sidebarCollapsible === true;
    const sidebarSized = sidebarInteractive || local.sidebarDefaultWidth !== undefined;
    const sidebarShortcut = local.sidebarShortcut === true && sidebarInteractive;
    // eslint-disable-next-line happy-react/no-layout-effect -- the window-wide sidebar chord works regardless of which descendant control owns focus
    useLayoutEffect(() => {
        if (!sidebarShortcut) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (!commandShortcutMatches(event, SIDEBAR_SHORTCUT) || windowShortcutBlocked()) return;
            event.preventDefault();
            if (!sidebarCollapsedControlled) setSidebarCollapsedLocal(!sidebarCollapsed);
            onSidebarCollapsedChange?.(!sidebarCollapsed);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onSidebarCollapsedChange, sidebarShortcut, sidebarCollapsed, sidebarCollapsedControlled]);
    const findShortcut = local.findShortcut === true;
    const [find, setFind] = useState<{
        open: boolean;
        query: string;
        count: number;
        index: number | undefined;
        /** Where the bar is drawn: the top of the workspace it searches. */
        host: Element | null;
    }>({ open: false, query: "", count: 0, index: undefined, host: null });
    const findInput = useRef<HTMLInputElement>(null);
    // The match being shown, kept as its live Range rather than its number:
    // older pages loading above it shift every number, but not the Range.
    const findCurrent = useRef<Range | undefined>(undefined);
    const findRoots = (): Element[] => {
        // One a kept view holds out of sight is not on screen, nor is it what
        // is searched in the pane around it.
        const panes = [
            ...(shell.current?.querySelectorAll('[data-app-shell-pane="workspace"]') ?? []),
        ].filter((pane) => pane.checkVisibility());
        // The innermost workspace: a `TaskLayout` in this one's workspace
        // marks its main pane's content as the workspace, so a side pane
        // beside it is not searched. One out of reach under a peek is not
        // searched either: the peek's sheet is the workspace then. Of two
        // panes side by side, the one the keyboard is in is searched.
        return panes.filter(
            (pane) =>
                !panes.some((other) => other !== pane && pane.contains(other)) &&
                pane.closest("[inert]") === null &&
                pane.closest(".happy-split-panes__pane[data-side]:not([data-focused])") === null,
        );
    };
    // Matches are found afresh on every keystroke and step, never kept current
    // in the background: content that loaded since simply shows up next time.
    const findRun = (query: string, step: 0 | 1 | -1) => {
        const roots = findRoots();
        const matches = findInPageMatches(roots, query);
        const anchor = findCurrent.current;
        const index =
            matches.length === 0
                ? undefined
                : step !== 0 && anchor !== undefined && anchor.startContainer.isConnected
                  ? findStepFrom(matches, anchor, step)
                  : findStartOf(matches);
        findCurrent.current = index === undefined ? undefined : matches[index];
        findInPagePaint(matches, index);
        setFind({ open: true, query, count: matches.length, index, host: roots[0] ?? null });
    };
    const findClose = () => {
        findInPageClear();
        setFind({ open: false, query: find.query, count: 0, index: undefined, host: null });
    };
    // eslint-disable-next-line happy-react/no-layout-effect -- the window-wide find chord works regardless of which descendant control owns focus
    useLayoutEffect(() => {
        if (!findShortcut) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (!commandShortcutMatches(event, FIND_SHORTCUT) || windowShortcutBlocked()) return;
            event.preventDefault();
            // The bar is drawn in the pane it searches, and goes with it when the
            // reader moves on. Pressed again, it opens where they are now.
            if (!find.open || find.host === null || !findRoots().includes(find.host))
                findRun(find.query, 0);
            requestAnimationFrame(() => findInput.current?.select());
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    });
    const showSidebarHandle = sidebarInteractive && !sidebarCollapsed;
    // A travelling fold closes the sidebar to nothing rather than taking it
    // out of layout, so its width can carry the toggle along.
    const sidebarFolded =
        local.navigationChrome === "integrated" &&
        local.sidebarCollapsedLayout === "overlay" &&
        sidebarInteractive &&
        sidebarCollapsed;
    const sidebarStyle: CSSProperties | undefined = sidebarFolded
        ? { width: "0px", minWidth: "0px", maxWidth: `${sidebarMax}px` }
        : sidebarSized
          ? {
                width: `${sidebarWidth}px`,
                minWidth: `${sidebarMin}px`,
                maxWidth: `${sidebarMax}px`,
            }
          : undefined;
    const sidebarHidden = sidebarInteractive && sidebarCollapsed;
    // The integrated header owns its controls across both sidebar states.
    const sidebarTravel =
        local.navigationChrome === "integrated" &&
        sidebarInteractive &&
        local.sidebarCollapsedLayout === "overlay";
    // Under native window controls a collapsed sidebar leaves no lane behind: the
    // reveal control floats beside the traffic lights, exactly where the collapse
    // control sat, and the workspace takes the whole width.
    const revealFloating =
        sidebarHidden && local.windowControls === true && local.navigationChrome !== "integrated";
    const sidebarLayoutMin = !local.sidebar
        ? 0
        : revealFloating || (sidebarHidden && local.sidebarCollapsedLayout === "overlay")
          ? 0
          : sidebarHidden
            ? REVEAL_WIDTH
            : sidebarSized
              ? sidebarMin
              : FIXED_SIDEBAR_MIN_WIDTH;
    const revealButton = sidebarHidden ? (
        <button
            aria-label={local.sidebarExpandLabel ?? t().shell.appShell.showSidebar}
            aria-keyshortcuts={sidebarShortcut ? SIDEBAR_SHORTCUT.aria : undefined}
            className="happy-desktop-app-shell__reveal-button"
            data-floating={revealFloating ? "" : undefined}
            data-happy-desktop-ui="app-shell-reveal-button"
            data-shortcut-hint={sidebarShortcut ? "" : undefined}
            onClick={() => setSidebarCollapsed(false)}
            type="button"
        >
            {/* 16, not the 14 of a bare affordance: this glyph answers the
                sidebar's own 16px row icons across the divider, and an outline
                fills only 14 of its 16 box, so a 14 box would set 12.25px of
                ink beside 14px of ink. */}
            <Icon name="sidebar-expand" size={16} />
            {sidebarShortcut ? (
                <KeyCap
                    className="happy-shortcut-hint--floating"
                    decorative
                    keys={SIDEBAR_SHORTCUT.caps}
                />
            ) : null}
        </button>
    ) : null;
    // Floating, the control is the bare button rather than a lane wrapping it:
    // a wrapper around a control docked over native window chrome is what stops
    // the pointer reaching it, so the collapsed toggle is structurally the same
    // element as the expanded one and only its position differs.
    const reveal = revealFloating ? (
        revealButton
    ) : sidebarHidden ? (
        <div
            className="happy-desktop-app-shell__reveal"
            data-happy-desktop-ui="app-shell-reveal"
            data-window-controls={local.windowControls ? "" : undefined}
        >
            {local.navigationChrome === "integrated" ? (
                <div className="happy-desktop-app-shell__reveal-controls">
                    {revealButton}
                    {local.navigationChrome === "integrated" && local.sidebarCollapsedAction ? (
                        <Tooltip
                            align="start"
                            label={local.sidebarCollapsedAction.label}
                            placement="bottom"
                            shortcut={local.sidebarCollapsedAction.shortcut}
                        >
                            <button
                                aria-label={local.sidebarCollapsedAction.label}
                                aria-keyshortcuts={local.sidebarCollapsedAction.shortcut?.aria}
                                className="happy-desktop-app-shell__reveal-button"
                                data-happy-desktop-ui="app-shell-collapsed-action"
                                onClick={local.sidebarCollapsedAction.onClick}
                                type="button"
                            >
                                <Icon name="compose" size={16} />
                            </button>
                        </Tooltip>
                    ) : null}
                </div>
            ) : (
                revealButton
            )}
        </div>
    ) : null;
    const sidebarToggleLabel = sidebarHidden
        ? (local.sidebarExpandLabel ?? t().shell.appShell.showSidebar)
        : (local.sidebarCollapseLabel ?? t().shell.appShell.hideSidebar);
    // How many controls the band's cluster draws: the toggle, the folded
    // sidebar's new-work action, back and forward. What follows the cluster
    // in the band starts from where the last of them ends.
    const sidebarCompose =
        local.sidebarCollapsedAction !== undefined && (sidebarHidden || !local.sidebarOwnsCreate);
    const sidebarControlCount = 1 + (sidebarCompose ? 1 : 0) + (local.navigationHistory ? 2 : 0);
    const sidebarControls = sidebarTravel ? (
        <div
            className="happy-desktop-app-shell__sidebar-controls"
            data-collapsed={sidebarHidden ? "" : undefined}
            data-happy-desktop-ui="app-shell-sidebar-controls"
            ref={headerPillMount}
        >
            {/* The toggle and the new-work action, which a task's header
                stands in a pill of their own while the sidebar is folded
                (app-shell.css); otherwise the group draws nothing. Always
                there, so the toggle stays one node across the fold. */}
            <span
                className="happy-desktop-app-shell__sidebar-pill"
                data-happy-desktop-ui="app-shell-sidebar-pill"
            >
                {/* Keep the tooltip anchored to the toggle itself. */}
                <Tooltip
                    align="start"
                    className="happy-desktop-app-shell__sidebar-tip"
                    label={sidebarToggleLabel}
                    placement="bottom"
                    shortcut={sidebarShortcut ? SIDEBAR_SHORTCUT : undefined}
                >
                    <button
                        aria-label={sidebarToggleLabel}
                        aria-keyshortcuts={sidebarShortcut ? SIDEBAR_SHORTCUT.aria : undefined}
                        aria-pressed={!sidebarHidden}
                        className="happy-desktop-app-shell__sidebar-toggle"
                        data-happy-desktop-ui={
                            sidebarHidden ? "app-shell-reveal-button" : "app-shell-sidebar-collapse"
                        }
                        onClick={() => setSidebarCollapsed(!sidebarHidden)}
                        type="button"
                    >
                        <Icon
                            name={sidebarHidden ? "sidebar-expand" : "sidebar-collapse"}
                            size={16}
                        />
                    </button>
                </Tooltip>
                {local.sidebarCollapsedAction && sidebarCompose ? (
                    <Tooltip
                        align="start"
                        label={local.sidebarCollapsedAction.label}
                        placement="bottom"
                        shortcut={local.sidebarCollapsedAction.shortcut}
                    >
                        <button
                            aria-label={local.sidebarCollapsedAction.label}
                            aria-keyshortcuts={local.sidebarCollapsedAction.shortcut?.aria}
                            className="happy-desktop-app-shell__new-work"
                            data-happy-desktop-ui="app-shell-collapsed-action"
                            onClick={local.sidebarCollapsedAction.onClick}
                            type="button"
                        >
                            <Icon name="compose" size={16} />
                        </button>
                    </Tooltip>
                ) : null}
            </span>
            {local.navigationHistory ? (
                <span
                    className="happy-desktop-app-shell__history"
                    data-happy-desktop-ui="app-shell-history"
                >
                    <button
                        aria-label={t().common.action.back}
                        disabled={!local.navigationHistory.canGoBack}
                        onClick={local.navigationHistory.onBack}
                        type="button"
                    >
                        <Icon name="arrow-left" size={16} />
                    </button>
                    <button
                        aria-label={t().shell.navigation.forward}
                        disabled={!local.navigationHistory.canGoForward}
                        onClick={local.navigationHistory.onForward}
                        type="button"
                    >
                        <Icon name="arrow-right" size={16} />
                    </button>
                </span>
            ) : null}
            <span aria-hidden="true" className="happy-desktop-app-shell__sidebar-controls-rule" />
        </div>
    ) : null;
    const sidebarEdge = sidebarHidden ? 0 : clamp(sidebarWidth, sidebarMin, sidebarMax);
    // With no sidebar at all, integrated chrome is the workspace's own top band
    // alone, under the native window controls as beside a folded sidebar.
    const sidebarNone = local.navigationChrome === "integrated" && !local.sidebar;
    const mainStyle: CSSProperties = {
        minWidth: `${sidebarLayoutMin + WORKSPACE_MIN_WIDTH}px`,
        // The sidebar's width, for a split in the workspace whose side pane is
        // held at it (`TaskLayout`), as well as for the sidebar's own lane.
        ...(sidebarSized
            ? ({
                  "--happy-app-shell-sidebar-width": `${String(clamp(sidebarWidth, sidebarMin, sidebarMax))}px`,
              } as CSSProperties)
            : {}),
        ...(sidebarTravel
            ? ({
                  "--happy-app-shell-sidebar-edge": `${String(sidebarEdge)}px`,
                  "--happy-app-shell-sidebar-controls": sidebarControlCount,
              } as CSSProperties)
            : {}),
    };
    return (
        <WindowOverlayHostContext.Provider value={overlayHost}>
            <div
                {...rest}
                className={["happy-desktop-app-shell", local.className].filter(Boolean).join(" ")}
                data-happy-desktop-ui="app-shell"
                data-sidebar-collapsed={sidebarHidden ? "" : undefined}
                data-sidebar-collapsed-layout={local.sidebarCollapsedLayout}
                data-sidebar-travel={sidebarTravel ? "" : undefined}
                data-window-controls={local.windowControls ? "" : undefined}
                data-sidebar-none={sidebarNone ? "" : undefined}
                data-window-full-screen={local.windowFullScreen ? "" : undefined}
                data-window-traffic-lights={
                    local.windowControls &&
                    !local.windowFullScreen &&
                    local.windowTrafficLights !== false
                        ? ""
                        : undefined
                }
                data-window-caption-strip={
                    local.windowControls && local.windowCaptionStrip ? "" : undefined
                }
                data-connection-rail={local.connectionRail ? "" : undefined}
                onContextMenu={(event) => {
                    rest.onContextMenu?.(event);
                    if (event.defaultPrevented || !(event.target instanceof Element)) return;
                    const link = event.target.closest("a[href]");
                    const href = link?.getAttribute("href");
                    if (!href) return;
                    event.preventDefault();
                    event.stopPropagation();
                    // Keep the link's own destination: resolving a workspace-relative
                    // file against the renderer URL would invent a different target.
                    setLinkMenu({ x: event.clientX, y: event.clientY, href });
                }}
                data-navigation-chrome={local.navigationChrome}
                ref={shell}
                style={local.style}
            >
                {/* First in the tree, so every control after it punches its
                    hole: the window's title band, held whatever the workspace
                    shows, with the sidebar open or folded, at any window size. */}
                {local.windowControls ? (
                    <div
                        aria-hidden="true"
                        className="happy-desktop-app-shell__title-band"
                        data-happy-desktop-ui="app-shell-title-band"
                        ref={windowCaptionShellRef}
                    />
                ) : null}
                {local.windowControls ? (
                    <div
                        aria-hidden="true"
                        className="happy-desktop-app-shell__window-controls"
                        data-happy-desktop-ui="app-shell-window-controls"
                    >
                        <span
                            className="happy-desktop-app-shell__traffic-light-reservation"
                            data-happy-desktop-ui="title-bar-controls"
                        />
                    </div>
                ) : null}
                {local.windowControls && !local.sidebar && !local.titleBar && !sidebarNone ? (
                    <div
                        aria-hidden="true"
                        className="happy-desktop-app-shell__standalone-title-bar"
                        data-happy-desktop-ui="app-shell-standalone-title-bar"
                    />
                ) : null}
                {local.titleBar ? (
                    <div
                        className="happy-desktop-app-shell__title-bar"
                        data-happy-desktop-ui="app-shell-title-bar"
                    >
                        {local.titleBar}
                    </div>
                ) : null}
                <div
                    className="happy-desktop-app-shell__body"
                    data-happy-desktop-ui="app-shell-body"
                >
                    <div
                        className="happy-desktop-app-shell__content"
                        data-happy-desktop-ui="app-shell-content"
                    >
                        <main
                            className="happy-desktop-app-shell__main"
                            data-happy-desktop-ui="app-shell-main"
                            style={mainStyle}
                        >
                            {revealFloating || sidebarTravel ? null : reveal}
                            {local.sidebar ? (
                                <div
                                    className="happy-desktop-app-shell__sidebar"
                                    data-collapsed={
                                        sidebarInteractive && sidebarCollapsed ? "" : undefined
                                    }
                                    data-happy-desktop-ui="app-shell-sidebar"
                                    data-resizable={sidebarInteractive ? "" : undefined}
                                    data-travel={sidebarTravel ? "" : undefined}
                                    style={sidebarStyle}
                                >
                                    {local.sidebar}
                                    {sidebarInteractive && !sidebarTravel ? (
                                        <button
                                            aria-label={
                                                local.sidebarCollapseLabel ??
                                                t().shell.appShell.hideSidebar
                                            }
                                            aria-keyshortcuts={
                                                sidebarShortcut ? SIDEBAR_SHORTCUT.aria : undefined
                                            }
                                            className="happy-desktop-app-shell__sidebar-collapse"
                                            data-happy-desktop-ui="app-shell-sidebar-collapse"
                                            data-shortcut-hint={sidebarShortcut ? "" : undefined}
                                            onClick={() => setSidebarCollapsed(true)}
                                            type="button"
                                        >
                                            {/* Matches the reveal control above; see
                                            the note there for why 16. */}
                                            <Icon name="sidebar-collapse" size={16} />
                                            {sidebarShortcut ? (
                                                <KeyCap
                                                    className="happy-shortcut-hint--floating"
                                                    decorative
                                                    keys={SIDEBAR_SHORTCUT.caps}
                                                />
                                            ) : null}
                                        </button>
                                    ) : null}
                                    {showSidebarHandle ? (
                                        <ResizeHandle
                                            edge="right"
                                            label={
                                                local.sidebarResizeLabel ??
                                                t().shell.appShell.resizeSidebar
                                            }
                                            max={sidebarMax}
                                            min={sidebarMin}
                                            onResize={(width) => {
                                                setSidebarWidth(width);
                                                local.onSidebarWidthChange?.(width);
                                            }}
                                            value={sidebarWidth}
                                        />
                                    ) : null}
                                </div>
                            ) : null}
                            <div
                                className="happy-desktop-app-shell__workspace"
                                data-app-shell-pane="workspace"
                                data-happy-desktop-ui="app-shell-workspace"
                            >
                                <AppShellHeaderPillContext value={headerPillShow}>
                                    {local.children}
                                </AppShellHeaderPillContext>
                            </div>
                            {/* After the workspace: its tab band is a drag lane,
                                and a later rectangle wins. */}
                            {sidebarControls}
                        </main>
                    </div>
                </div>
                {find.open && find.host
                    ? createPortal(
                          <FindBar
                              inputRef={findInput}
                              matchCount={find.count}
                              matchCountLimited={find.count >= FIND_MATCH_LIMIT}
                              matchIndex={find.index}
                              onClose={findClose}
                              onNext={() => findRun(find.query, 1)}
                              onPrevious={() => findRun(find.query, -1)}
                              onQueryUpdate={(query) => findRun(query, 0)}
                              query={find.query}
                          />,
                          find.host,
                      )
                    : null}
                {/* Last, after every drag surface in the body. Native draggable
                regions are collected in tree order and later rectangles win, so
                a control that punches a hole in one has to come after it — the
                same order the sidebar's own toggle already sits in. */}
                {revealFloating ? reveal : null}
                {/* The window's overlay lane. A modal-class surface written
                deep in the product hangs here instead, so its z-index is
                resolved against the window rather than against whatever
                positioned layer it happened to be opened from — see
                `WindowOverlay`. The node draws nothing and takes no room. */}
                <div
                    className="happy-desktop-app-shell__overlays"
                    data-happy-desktop-ui="app-shell-overlays"
                    ref={setOverlayHost}
                />
                {linkMenu ? (
                    <LinkContextMenu
                        href={linkMenu.href}
                        onClose={() => setLinkMenu(undefined)}
                        x={linkMenu.x}
                        y={linkMenu.y}
                    />
                ) : null}
            </div>
        </WindowOverlayHostContext.Provider>
    );
}
