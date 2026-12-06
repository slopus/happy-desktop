import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type ReactNode } from "react";
import { Button } from "./Button";
import type { IconName } from "./Icon";
import type { KeyboardShortcut } from "./keyboardShortcut";
import type { MenuItem } from "./Menu";
import { MenuButton } from "./MenuButton";
import { Tooltip } from "./Tooltip";

/** One of a pane's own controls: open its menu, close it. */
export interface PaneControl {
    readonly id: string;
    readonly icon: IconName;
    /** The control's name, said by its tooltip and to a screen reader. */
    readonly label: string;
    readonly shortcut?: KeyboardShortcut;
    readonly disabled?: boolean;
    /**
     * Makes the control a menu: pressing it opens these rows instead of
     * reporting the control, and a chosen row is reported with `onMenuSelect`.
     */
    readonly menu?: readonly MenuItem[];
}

export type PaneControlsProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** What the controls belong to: "Launch plan pane". */
    label: string;
    controls: readonly PaneControl[];
    onControl: (id: string) => void;
    /** Reports the row chosen from a control that is a menu. */
    onMenuSelect?: (controlId: string, itemId: string) => void;
    /** Which way a control's tooltip opens. Below, for controls at a pane's top edge. */
    tooltipPlacement?: "top" | "bottom";
};

/**
 * C-378 PaneControls — the few small controls a pane keeps when it has no
 * header: more, then close.
 *
 * It is a row of quiet icon buttons and nothing else: no bar, no surface, no
 * rule. Its owner stands it where the pane's strip would end, in the
 * `trailing` lane of a `TabbedPane` whose bar is hidden, so the controls are
 * in one place whether the pane shows one document or a strip of several.
 * Close is given last and so stands at the pane's very edge, where a window's
 * close does; what else the pane offers is behind the menu beside it. A
 * floated chat carries the same row in its composer.
 */
export function PaneControls(props: PaneControlsProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "controls",
        "label",
        "onControl",
        "onMenuSelect",
        "style",
        "tooltipPlacement",
    ]);
    return (
        <div
            {...rest}
            aria-label={local.label}
            className={["happy-pane-controls", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="pane-controls"
            role="toolbar"
            style={local.style}
        >
            {local.controls.map((control) =>
                control.menu ? (
                    <MenuButton
                        align="end"
                        disabled={control.disabled}
                        icon={control.icon}
                        items={control.menu}
                        key={control.id}
                        label={control.label}
                        onSelect={(itemId) => local.onMenuSelect?.(control.id, itemId)}
                        overlay
                        placement={local.tooltipPlacement === "top" ? "above" : "below"}
                        size="small"
                        variant="ghost"
                    />
                ) : (
                    <Tooltip
                        key={control.id}
                        label={control.label}
                        placement={local.tooltipPlacement ?? "bottom"}
                        shortcut={control.shortcut}
                    >
                        <Button
                            aria-label={control.label}
                            disabled={control.disabled}
                            icon={control.icon}
                            iconOnly
                            onClick={() => local.onControl(control.id)}
                            size="small"
                            variant="ghost"
                        />
                    </Tooltip>
                ),
            )}
        </div>
    );
}

/**
 * What a pane adds to the header of the view in front of it: where the header
 * stands, the pane's own menu rows, and its close.
 *
 * `lone` is a pane with one tab and no strip: the header is the pane's one row
 * of chrome, in the band at the pane's top edge. `strip` is a pane whose strip
 * stands in that band: the header's controls float one row below it, and the
 * tab itself has the close.
 */
export interface PaneHeaderChrome {
    readonly layout: "lone" | "strip";
    /** The pane's rows of the one `⋯`: moving the tab to the other pane, and so on. */
    readonly menu?: readonly MenuItem[];
    readonly onMenuSelect?: (itemId: string) => void;
    /** Takes the tab out of the pane. Absent for a tab that cannot leave, such as the task's own chat. */
    readonly onClose?: () => void;
    readonly closeLabel?: string;
    readonly closeShortcut?: KeyboardShortcut;
}

export type PaneHeaderProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    chrome: PaneHeaderChrome;
    /** What the controls belong to: "Launch plan". */
    label: string;
    /** What stands for the view before its name, such as its author's avatar. Lone only. */
    mark?: ReactNode;
    /** The view's name, given all the free width the row has. Lone only: a strip names it. */
    title?: string;
    /** Anything else that leads the row, such as a view's own switch, under a strip too. */
    lead?: ReactNode;
    /** The view's own buttons, between `⋯` and close. */
    tools?: ReactNode;
    /** The view's own rows of the one `⋯`, after the pane's. */
    menu?: readonly MenuItem[];
    onMenuSelect?: (itemId: string) => void;
    /** Marks `⋯` as standing for something shown, such as an open history. */
    menuSelected?: boolean;
    /**
     * The view the header belongs to. Given, the header and the view are laid
     * in one frame the header is placed from; absent, the header is placed
     * from its nearest positioned ancestor, which must start where the view
     * does.
     */
    children?: ReactNode;
};

/**
 * C-378 PaneHeader — the one row of chrome over a view in a pane: what it is
 * at the leading end, and `[⋯][the view's own buttons][×]` at the trailing.
 *
 * It takes no room of its own. Lone, it stands in the band the pane holds
 * clear above the view (`--happy-main-inset-top`), so the view starts directly
 * under it; under a strip it floats one row lower, over the view's top edge,
 * and only its controls are drawn. The same node moves between the two, so a
 * second tab arriving moves only the controls, down one row, and nothing of
 * the view under them.
 *
 * The controls end on the content column's trailing edge where the view reads
 * down a column narrower than the pane, and otherwise half a button clear of
 * whatever stands at the pane's trailing end (`--happy-pane-header-end-lane`).
 * Only the controls take the pointer: the rest of the row is the pane's band,
 * which can carry the tab.
 */
export function PaneHeader(props: PaneHeaderProps) {
    const [local, rest] = partitionComponentProps(props, [
        "children",
        "chrome",
        "className",
        "label",
        "lead",
        "mark",
        "menu",
        "menuSelected",
        "onMenuSelect",
        "style",
        "title",
        "tools",
    ]);
    const chrome = local.chrome;
    const paneRows = chrome.menu ?? [];
    const viewRows = local.menu ?? [];
    const rows: MenuItem[] =
        paneRows.length > 0 && viewRows.length > 0
            ? [...paneRows, { kind: "separator" }, ...viewRows]
            : [...paneRows, ...viewRows];
    const viewRow = (itemId: string) =>
        viewRows.some((row) => row.kind === "item" && row.id === itemId);
    const close = chrome.layout === "lone" ? chrome.onClose : undefined;
    // A strip already names the view, in its tab.
    const named = chrome.layout === "lone";
    // Under a strip only what is the view's own floats; the tab has the
    // pane's rows and close, so a view with nothing of its own floats nothing.
    const shown =
        chrome.layout === "lone" ||
        local.lead !== undefined ||
        local.tools !== undefined ||
        viewRows.length > 0;
    const closeLabel = chrome.closeLabel ?? "Close tab";
    const header = shown ? (
        <div
            {...(local.children === undefined ? rest : {})}
            aria-label={local.label}
            className={["happy-pane-header", local.children === undefined ? local.className : ""]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="pane-header"
            data-layout={chrome.layout}
            role="toolbar"
            style={local.children === undefined ? local.style : undefined}
        >
            {named || local.lead !== undefined ? (
                <div className="happy-pane-header__lead" data-happy-desktop-ui="pane-header-lead">
                    {named && local.mark !== undefined ? (
                        <span className="happy-pane-header__mark">{local.mark}</span>
                    ) : null}
                    {named && local.title !== undefined ? (
                        <span
                            className="happy-pane-header__name"
                            data-happy-desktop-ui="pane-header-name"
                            title={local.title}
                        >
                            {local.title}
                        </span>
                    ) : null}
                    {local.lead}
                </div>
            ) : null}
            <div className="happy-pane-header__tools" data-happy-desktop-ui="pane-header-tools">
                {rows.length > 0 ? (
                    <MenuButton
                        align="end"
                        icon="more"
                        items={rows}
                        label="More"
                        onSelect={(itemId) => {
                            if (viewRow(itemId)) local.onMenuSelect?.(itemId);
                            else chrome.onMenuSelect?.(itemId);
                        }}
                        overlay
                        placement="below"
                        selected={local.menuSelected}
                        size="small"
                        variant="ghost"
                    />
                ) : null}
                {local.tools}
                {close ? (
                    <Tooltip label={closeLabel} placement="bottom" shortcut={chrome.closeShortcut}>
                        <Button
                            aria-keyshortcuts={chrome.closeShortcut?.aria}
                            aria-label={closeLabel}
                            icon="close"
                            iconOnly
                            onClick={close}
                            size="small"
                            variant="ghost"
                        />
                    </Tooltip>
                ) : null}
            </div>
        </div>
    ) : null;
    if (local.children === undefined) return header;
    return (
        <div
            {...rest}
            className={["happy-pane-header-frame", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="pane-header-frame"
            style={local.style}
        >
            {header}
            {local.children}
        </div>
    );
}
