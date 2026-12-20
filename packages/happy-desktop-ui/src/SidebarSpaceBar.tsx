import { t } from "happy-desktop-i18n";
import { useState } from "react";
import type { MenuItem } from "./Menu";
import { MenuButton } from "./MenuButton";

export interface SidebarSpaceBarSpace {
    readonly id: string;
    readonly name: string;
}

export interface SidebarSpaceBarProps {
    /** Every space, in the order they are swiped through. */
    readonly spaces: readonly SidebarSpaceBarSpace[];
    readonly activeId: string;
    readonly onActivate: (id: string) => void;
    /** Renames the shown space; the name is edited in place with a double click. */
    readonly onRename?: (id: string, name: string) => void;
    /** The shown space's own menu: its colour, widgets, and removing it. */
    readonly spaceMenuItems?: readonly MenuItem[];
    readonly onSpaceMenuSelect?: (actionId: string) => void;
    /** What the bar's + makes: a space, and anything else the window offers. */
    readonly createItems?: readonly MenuItem[];
    readonly onCreateSelect?: (actionId: string) => void;
}

/**
 * The strip at the foot of a sidebar with several spaces, as Arc keeps its
 * own: the shown space's name, one dot per space, the shown
 * space's menu, and a + that makes a new one. Clicking a dot switches
 * spaces; the sidebar's own `onSpaceSwipe` switches them on a sideways swipe.
 */
export function SidebarSpaceBar(props: SidebarSpaceBarProps) {
    const [renaming, setRenaming] = useState<string | undefined>(undefined);
    const active = props.spaces.find((space) => space.id === props.activeId) ?? props.spaces[0];
    const submit = (value: string) => {
        if (active && value.trim() !== "" && value.trim() !== active.name)
            props.onRename?.(active.id, value.trim());
        setRenaming(undefined);
    };
    return (
        <div className="happy-sidebar-space-bar" data-happy-desktop-ui="sidebar-space-bar">
            {renaming !== undefined ? (
                <input
                    aria-label={t().shell.spaceBar.name}
                    autoFocus
                    className="happy-sidebar-space-bar__name-input"
                    defaultValue={renaming}
                    maxLength={64}
                    onBlur={(event) => submit(event.currentTarget.value)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter") submit(event.currentTarget.value);
                        if (event.key === "Escape") setRenaming(undefined);
                    }}
                />
            ) : (
                <span
                    className="happy-sidebar-space-bar__name"
                    data-happy-desktop-ui="sidebar-space-bar-name"
                    onDoubleClick={() => {
                        if (props.onRename && active) setRenaming(active.name);
                    }}
                    title={props.onRename ? t().shell.spaceBar.renameHint : undefined}
                >
                    {active?.name}
                </span>
            )}
            <div
                className="happy-sidebar-space-bar__dots"
                role="tablist"
                aria-label={t().shell.spaceBar.spaces}
            >
                {props.spaces.map((space) => (
                    <button
                        aria-label={space.name}
                        aria-selected={space.id === active?.id}
                        className="happy-sidebar-space-bar__dot"
                        data-happy-desktop-ui="sidebar-space-bar-dot"
                        key={space.id}
                        onClick={() => props.onActivate(space.id)}
                        role="tab"
                        title={space.name}
                        type="button"
                    >
                        <span className="happy-sidebar-space-bar__dot-mark" aria-hidden="true" />
                    </button>
                ))}
            </div>
            {props.spaceMenuItems && props.spaceMenuItems.length > 0 ? (
                <MenuButton
                    align="end"
                    icon="more"
                    items={props.spaceMenuItems}
                    label={t().shell.spaceBar.options({
                        name: active?.name ?? t().shell.spaceBar.space,
                    })}
                    onSelect={(id) => props.onSpaceMenuSelect?.(id)}
                    overlay
                    placement="above"
                />
            ) : null}
            {props.createItems && props.createItems.length > 0 ? (
                <MenuButton
                    align="end"
                    icon="plus"
                    items={props.createItems}
                    label={t().shell.spaceBar.new}
                    onSelect={(id) => props.onCreateSelect?.(id)}
                    overlay
                    placement="above"
                />
            ) : null}
        </div>
    );
}
