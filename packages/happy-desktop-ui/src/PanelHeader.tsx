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
     * `trailing` at the far trailing edge.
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
        "style",
        "title",
        "trailing",
    ]);
    const titled = local.title !== undefined;
    return (
        <header
            {...rest}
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
