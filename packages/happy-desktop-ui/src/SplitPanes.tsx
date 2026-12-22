import { t } from "happy-desktop-i18n";
import {
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from "react";
import type { SidebarSplitSide } from "./Sidebar";
import { SplitPaneFocusContext } from "./splitPaneFocus";

/** One of two panes: the one that is always there, or the one split off beside it. */
export type SplitPaneName = "own" | "beside";

export interface SplitPanesSplit {
    /** What the pane beside `children` shows. */
    readonly beside: ReactNode;
    /** What each pane is called to a screen reader; nothing of it is drawn. */
    readonly labels: { readonly own: string; readonly beside: string };
    /** The side `children` stands on; the pane beside it takes the other. */
    readonly side: SidebarSplitSide;
    /** The leading pane's share of the width. */
    readonly ratio: number;
    /** How far the divider goes either way. Defaults to a fifth of the width. */
    readonly ratioBounds?: { readonly minimum: number; readonly maximum: number };
    /** Which pane the keyboard is in, kept by the owner. */
    readonly focused: SplitPaneName;
    /** The reader pressed in, or moved the focus into, the other pane. */
    readonly onFocusChange: (pane: SplitPaneName) => void;
    /** Reports where the divider was let go, as the leading pane's share. */
    readonly onRatioChange: (ratio: number) => void;
}

export interface SplitPanesProps {
    /** The pane that is always there. It alone is the whole width, with nothing drawn around it. */
    readonly children: ReactNode;
    /** Set while a second pane stands beside it. */
    readonly split?: SplitPanesSplit;
}

/** On the page's root while a divider is held; see task-layout.css. */
const DRAGGING_ROOT_ATTRIBUTE = "data-task-layout-dragging";
const RATIO_BOUNDS = { minimum: 0.2, maximum: 0.8 };
/** How near the middle the divider is taken to it, as a share of the width. */
const MIDDLE_SNAP = 0.012;
const KEYBOARD_STEP = 0.02;

/**
 * C-418 SplitPanes — the window's content, alone or beside a second pane.
 *
 * `children` stands at one place in the tree whether or not there is a split
 * and whichever side it is on, so splitting, separating and swapping sides
 * never remount what it shows. Each pane of a split is its content exactly as it
 * stands alone, from the very top: nothing names it or is laid over it, and a
 * faint ring says which pane the keyboard is in. What is done to a split is in
 * the menus of its row in the sidebar and of a pane's own tabs.
 *
 * The divider follows the pointer between the bounds, settles on the middle
 * when let go near it, and reports the share it was let go at once.
 */
export function SplitPanes(props: SplitPanesProps) {
    const { split } = props;
    const root = useRef<HTMLDivElement>(null);
    const nodes = useRef<Partial<Record<SplitPaneName, HTMLElement | null>>>({});
    const [dragRatio, setDragRatio] = useState<number>();
    const drag = useRef<{ readonly grab: number; ratio: number; readonly unlisten: () => void }>(
        undefined,
    );
    const bounds = split?.ratioBounds ?? RATIO_BOUNDS;
    const ratio = dragRatio ?? split?.ratio ?? 0.5;
    const focused = split?.focused ?? "own";
    const clamped = (share: number): number =>
        Math.min(bounds.maximum, Math.max(bounds.minimum, share));
    // eslint-disable-next-line happy-react/no-layout-effect -- panes gone mid-drag never see the release, so they let go of the window's blur listener and the root's mark themselves
    useLayoutEffect(
        () => () => {
            drag.current?.unlisten();
            drag.current = undefined;
        },
        [],
    );
    const dragEnd = (): void => {
        const held = drag.current;
        if (!held) return;
        drag.current = undefined;
        held.unlisten();
        setDragRatio(undefined);
        if (held.ratio !== split?.ratio) split?.onRatioChange(held.ratio);
    };
    /** The share a pointer at `clientX` puts the divider at. */
    const ratioAt = (clientX: number, grab: number): number | undefined => {
        const box = root.current?.getBoundingClientRect();
        const divider = root.current?.querySelector<HTMLElement>(
            ":scope > .happy-split-panes__divider",
        );
        if (!box || !divider) return undefined;
        const room = box.width - divider.getBoundingClientRect().width;
        const share = clamped((clientX - grab - box.left) / room);
        return Math.abs(share - 0.5) <= MIDDLE_SNAP ? 0.5 : share;
    };
    const paneOf = (target: EventTarget | null): SplitPaneName | undefined => {
        if (!(target instanceof Node)) return undefined;
        return nodes.current.beside?.contains(target)
            ? "beside"
            : nodes.current.own?.contains(target)
              ? "own"
              : undefined;
    };
    // The pane the focus was last known in, to tell a move made here from one
    // the owner made, such as a press on a half of the sidebar's row.
    const focusSeen = useRef(focused);
    const focusRead = (target: EventTarget | null): void => {
        const pane = split && paneOf(target);
        if (!pane || pane === focused) return;
        focusSeen.current = pane;
        split.onFocusChange(pane);
    };
    const guestFocusRead = useEffectEvent(() => focusRead(document.activeElement));
    const open = split !== undefined;
    // eslint-disable-next-line happy-react/no-layout-effect -- focus entering a web page's own frame is announced only by the window losing it, which no handler on a rendered element hears
    useLayoutEffect(() => {
        if (!open) return;
        let timer: number | undefined;
        const blurred = (): void => {
            // The frame is the active element only once the event is over.
            timer = window.setTimeout(guestFocusRead);
        };
        window.addEventListener("blur", blurred);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("blur", blurred);
        };
    }, [open]);
    // eslint-disable-next-line happy-react/no-layout-effect -- focus moved by the owner has to move the browser's real focus into that pane after the commit that shows it; a place to type in it has taken it already
    useLayoutEffect(() => {
        if (!open || focusSeen.current === focused) {
            focusSeen.current = focused;
            return;
        }
        focusSeen.current = focused;
        const pane = nodes.current[focused];
        if (pane && !pane.contains(document.activeElement)) pane.focus({ preventScroll: true });
    }, [focused, open]);
    const pane = (name: SplitPaneName, content: ReactNode): ReactNode => {
        const leading = (split?.side ?? "leading") === (name === "own" ? "leading" : "trailing");
        const style: CSSProperties | undefined = split
            ? leading
                ? {
                      order: 0,
                      flex: `0 1 round(calc((100% - var(--happy-split-panes-divider)) * ${String(ratio)}), 1px)`,
                  }
                : { order: 2, flex: "1 1 0px" }
            : undefined;
        return (
            <div
                className="happy-split-panes__pane"
                data-focused={split && focused === name ? "" : undefined}
                data-happy-desktop-ui="split-panes-pane"
                data-pane={name}
                data-side={split ? (leading ? "leading" : "trailing") : undefined}
                key={name}
                ref={(node) => {
                    nodes.current[name] = node;
                }}
                style={style}
                {...(split
                    ? { "aria-label": split.labels[name], role: "group", tabIndex: -1 }
                    : {})}
            >
                {/* The box a pane's content stands in is a workspace of its own
                    to the window's find and chrome, as the whole window's is. */}
                <div
                    className="happy-split-panes__content"
                    data-app-shell-pane="workspace"
                    data-happy-desktop-ui="split-panes-content"
                >
                    <SplitPaneFocusContext value={!split || focused === name}>
                        {content}
                    </SplitPaneFocusContext>
                </div>
            </div>
        );
    };
    return (
        <div
            className="happy-split-panes"
            data-dragging={dragRatio === undefined ? undefined : ""}
            data-happy-desktop-ui="split-panes"
            data-split={split ? "" : undefined}
            onFocusCapture={(event) => focusRead(event.target)}
            onPointerDownCapture={(event) => focusRead(event.target)}
            ref={root}
        >
            {pane("own", props.children)}
            {split ? (
                <div
                    aria-label={t().shell.taskLayout.resizePanes}
                    aria-orientation="vertical"
                    aria-valuemax={Math.round(bounds.maximum * 100)}
                    aria-valuemin={Math.round(bounds.minimum * 100)}
                    aria-valuenow={Math.round(ratio * 100)}
                    className="happy-split-panes__divider"
                    data-happy-desktop-ui="split-panes-divider"
                    key="divider"
                    onDoubleClick={() => split.onRatioChange(0.5)}
                    onKeyDown={(event) => {
                        const next =
                            event.key === "ArrowLeft"
                                ? split.ratio - KEYBOARD_STEP
                                : event.key === "ArrowRight"
                                  ? split.ratio + KEYBOARD_STEP
                                  : event.key === "Home"
                                    ? bounds.minimum
                                    : event.key === "End"
                                      ? bounds.maximum
                                      : undefined;
                        if (next === undefined) return;
                        event.preventDefault();
                        split.onRatioChange(clamped(next));
                    }}
                    onLostPointerCapture={dragEnd}
                    onPointerCancel={dragEnd}
                    onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        event.preventDefault();
                        event.currentTarget.setPointerCapture(event.pointerId);
                        const view = event.currentTarget.ownerDocument.defaultView;
                        const page = event.currentTarget.ownerDocument.documentElement;
                        // A window that loses focus mid-drag never sees the release.
                        const blur = () => dragEnd();
                        view?.addEventListener("blur", blur);
                        page.toggleAttribute(DRAGGING_ROOT_ATTRIBUTE, true);
                        drag.current = {
                            grab: event.clientX - event.currentTarget.getBoundingClientRect().left,
                            ratio: split.ratio,
                            unlisten: () => {
                                view?.removeEventListener("blur", blur);
                                page.removeAttribute(DRAGGING_ROOT_ATTRIBUTE);
                            },
                        };
                    }}
                    onPointerMove={(event) => {
                        const held = drag.current;
                        if (!held) return;
                        const next = ratioAt(event.clientX, held.grab);
                        if (next === undefined || next === held.ratio) return;
                        held.ratio = next;
                        setDragRatio(next);
                    }}
                    onPointerUp={dragEnd}
                    role="separator"
                    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a separator with a value is a widget the arrow keys move
                    tabIndex={0}
                />
            ) : null}
            {split ? pane("beside", split.beside) : null}
        </div>
    );
}
