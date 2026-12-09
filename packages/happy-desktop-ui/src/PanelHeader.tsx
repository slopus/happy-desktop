import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";

export type PanelHeaderProps = Omit<HTMLAttributes<HTMLElement>, "style" | "title"> & {
    /**
     * What the band carries. It is optional because the band's first job is
     * structural: it is what puts the panel's own content on the same baseline as
     * the surface beside it, whether or not it has anything to say yet.
     */
    children?: ReactNode;
    /** Uses the 12px chrome inset when the band carries an edge-docked control. */
    edgeControl?: boolean;
    ref?: Ref<HTMLElement>;
    style?: CSSProperties;
    /**
     * What the band is named, centred across it. With a title the band has
     * three lanes: `children` at the leading edge, the title in the middle and
     * `trailing` at the far trailing edge. When the title and the controls
     * cannot all fit with the title centred, the title starts at the band's
     * leading edge instead of sliding against the controls.
     */
    title?: ReactNode;
    /** Controls at the far trailing edge of a titled band. */
    trailing?: ReactNode;
};

/**
 * The 56px band across the top of a docked panel column, transparent and
 * borderless, so the columns' headers are one band across the window and
 * whatever each one holds beneath starts on the same line.
 *
 * It is legitimately empty. A panel whose content begins at the very top of the
 * window sits a header's height above the surface it belongs with, and in the
 * desktop shell it also leaves that edge of the window with no lane to drag it
 * by — the header row is the drag surface. Reserving the band answers both, and a
 * panel that later has a title or controls for this row puts them here.
 */
export function PanelHeader(props: PanelHeaderProps) {
    const [local, rest] = partitionComponentProps(props, [
        "children",
        "className",
        "edgeControl",
        "ref",
        "style",
        "title",
        "trailing",
    ]);
    const titled = local.title !== undefined;
    const ownRef = local.ref;
    return (
        <header
            {...rest}
            ref={(element) => {
                const ownCleanup =
                    typeof ownRef === "function"
                        ? ownRef(element)
                        : ownRef
                          ? void (ownRef.current = element)
                          : undefined;
                const crowdingCleanup =
                    element && titled ? panelHeaderCrowdingObserve(element) : undefined;
                return () => {
                    crowdingCleanup?.();
                    if (typeof ownCleanup === "function") ownCleanup();
                    else if (typeof ownRef === "function") ownRef(null);
                    else if (ownRef) ownRef.current = null;
                };
            }}
            className={["happy-panel-header", local.className].filter(Boolean).join(" ")}
            data-edge-control={local.edgeControl ? "" : undefined}
            data-happy-desktop-ui="panel-header"
            data-titled={titled ? "" : undefined}
            style={local.style}
        >
            {titled ? (
                <>
                    <div className="happy-panel-header__start">{local.children}</div>
                    <div className="happy-panel-header__title">{local.title}</div>
                    <div className="happy-panel-header__end">{local.trailing}</div>
                </>
            ) : (
                local.children
            )}
        </header>
    );
}

/**
 * Marks a titled band `data-crowded` while its title cannot stand centred with
 * room for the widest edge lane on both sides of it. A layout measurement, so
 * it is the band's own browser integration: it watches the band's size and
 * what its lanes carry, and only toggles the attribute the CSS lays out by.
 */
function panelHeaderCrowdingObserve(header: HTMLElement): () => void {
    const update = () => {
        const [start, title, end] = Array.from(header.children) as HTMLElement[];
        if (!start || !title || !end) return;
        const style = getComputedStyle(header);
        const available =
            header.clientWidth -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight) -
            2 * parseFloat(style.columnGap || "0");
        // The title at its natural width, measured free of the lane's shrink.
        const flex = title.style.flex;
        title.style.flex = "none";
        const titleWidth = title.getBoundingClientRect().width;
        title.style.flex = flex;
        const edge = Math.max(lanePlainWidth(start), lanePlainWidth(end));
        header.toggleAttribute("data-crowded", titleWidth + 2 * edge > available + 0.5);
    };
    const resize = new ResizeObserver(update);
    resize.observe(header);
    for (const lane of Array.from(header.children)) resize.observe(lane);
    const mutation = new MutationObserver(update);
    mutation.observe(header, { characterData: true, childList: true, subtree: true });
    update();
    return () => {
        resize.disconnect();
        mutation.disconnect();
    };
}

/** How wide what a lane carries is, whatever width the lane itself is given. */
function lanePlainWidth(lane: HTMLElement): number {
    const first = lane.firstElementChild;
    const last = lane.lastElementChild;
    if (!first || !last) return 0;
    return last.getBoundingClientRect().right - first.getBoundingClientRect().left;
}
