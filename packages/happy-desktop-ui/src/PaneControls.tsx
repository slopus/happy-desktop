import { partitionComponentProps } from "./componentProps";
import { type CSSProperties } from "react";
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
