import { useState, type CSSProperties } from "react";
import { KeyCap } from "./Badge";
import { Icon, type IconName } from "./Icon";
export type MenuItem =
    | {
          kind: "item";
          id: string;
          label: string;
          icon?: IconName;
          /**
           * An image to show instead of a house glyph, for a row that stands for
           * something outside our vocabulary — an installed application, for
           * instance, which brings its own artwork.
           */
          iconUrl?: string;
          danger?: boolean;
          disabled?: boolean;
          checked?: boolean;
          /**
           * Draws `checked` as a switch at the row's trailing edge instead of a
           * check in the icon gutter, for a setting the row turns on and off.
           */
          toggle?: boolean;
          shortcut?: string;
          /**
           * A quiet word after the label that says something about the row
           * without being part of its name, such as when it was last used. It
           * keeps its whole width; a long label gives way to it.
           */
          detail?: string;
          /**
           * Rows that open beside this one, on hover, a click, or the right
           * arrow. Choosing one of them is reported by its own id, through the
           * same `onSelect`, so the owner handles a nested row as any other.
           */
          submenu?: readonly MenuItem[];
      }
    | {
          kind: "separator";
      }
    | {
          kind: "label";
          label: string;
      };
export type MenuProps = {
    className?: string;
    id?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** A fixed heading above the scrollable menu rows. */
    label?: string;
    items: MenuItem[];
    onSelect?: (id: string) => void;
    width?: number;
};
/**
 * C-027 Menu — dropdown / context-menu popover on the raised surface. Renders
 * as a static card (no open/close animation): a 4px-padded list of 28px item
 * rows, optional sentence-case section labels, and 1px separators. When any item carries
 * an icon the whole menu reserves a 16px leading gutter so every label aligns.
 * Shortcuts reuse the tuned KeyCap primitive; danger items use Happy's direct
 * destructive role.
 */
export function Menu(props: MenuProps) {
    const { className, items, label, onSelect, style, width, ...rest } = props;
    // Which row's nested rows are open, and how far down the card that row sits.
    const [nested, setNested] = useState<{ readonly id: string; readonly top: number }>();
    const nestedItems =
        nested === undefined
            ? undefined
            : items.find(
                  (item): item is Extract<MenuItem, { kind: "item" }> =>
                      item.kind === "item" && item.id === nested.id,
              )?.submenu;
    const nestedOpen = (id: string, row: HTMLElement, focus: boolean) => {
        const card = row.closest<HTMLElement>('[data-happy-desktop-ui="menu"]');
        const top =
            card === null ? 0 : row.getBoundingClientRect().top - card.getBoundingClientRect().top;
        setNested({ id, top });
        if (focus)
            requestAnimationFrame(() =>
                card
                    ?.querySelector<HTMLElement>(
                        '[data-happy-desktop-ui="menu-submenu"] [role^="menuitem"]:not(:disabled)',
                    )
                    ?.focus(),
            );
    };
    // A nested card that would run past the window's right edge opens on the left.
    const nestedPlace = (node: HTMLDivElement | null) => {
        if (!node) return;
        if (node.getBoundingClientRect().right > window.innerWidth - 8) {
            node.style.left = "auto";
            node.style.right = "calc(100% - 4px)";
        }
    };
    const hasIcons = items.some(
        (item) =>
            item.kind === "item" &&
            (item.icon !== undefined ||
                item.iconUrl !== undefined ||
                (item.checked !== undefined && item.toggle !== true)),
    );
    return (
        <div
            {...rest}
            className={["happy-menu", className].filter(Boolean).join(" ")}
            data-has-icons={hasIcons ? "" : undefined}
            data-happy-desktop-ui="menu"
            role="menu"
            style={{
                ...style,
                ...(width === undefined ? {} : { width: `${width}px` }),
            }}
        >
            {label ? (
                <div className="happy-menu__header" data-happy-desktop-ui="menu-header">
                    {label}
                </div>
            ) : null}
            <div className="happy-menu__list" data-happy-desktop-ui="menu-list">
                <div className="happy-menu__rows" data-happy-desktop-ui="menu-rows">
                    {items.map((item, index) => {
                        if (item.kind === "separator") {
                            return (
                                <div
                                    aria-hidden="true"
                                    className="happy-menu__separator"
                                    data-happy-desktop-ui="menu-separator"
                                    key={`separator-${index}`}
                                    role="separator"
                                />
                            );
                        }
                        if (item.kind === "label") {
                            return (
                                <div
                                    className="happy-menu__label"
                                    data-happy-desktop-ui="menu-label"
                                    key={`label-${item.label}-${index}`}
                                >
                                    {item.label}
                                </div>
                            );
                        }
                        return (
                            <button
                                aria-disabled={item.disabled ? "true" : undefined}
                                aria-checked={item.checked}
                                className="happy-menu__item"
                                data-danger={item.danger ? "" : undefined}
                                data-item-id={item.id}
                                data-happy-desktop-ui="menu-item"
                                disabled={item.disabled}
                                key={item.id}
                                aria-expanded={item.submenu ? nested?.id === item.id : undefined}
                                aria-haspopup={item.submenu ? "menu" : undefined}
                                onClick={(event) => {
                                    if (item.disabled) return;
                                    if (item.submenu)
                                        nestedOpen(
                                            item.id,
                                            event.currentTarget,
                                            event.detail === 0,
                                        );
                                    else onSelect?.(item.id);
                                }}
                                onKeyDown={(event) => {
                                    if (item.submenu && event.key === "ArrowRight") {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        nestedOpen(item.id, event.currentTarget, true);
                                    }
                                }}
                                onPointerEnter={(event) => {
                                    if (item.disabled) return;
                                    if (item.submenu)
                                        nestedOpen(item.id, event.currentTarget, false);
                                    else if (nested !== undefined) setNested(undefined);
                                }}
                                role={item.checked === undefined ? "menuitem" : "menuitemcheckbox"}
                                type="button"
                            >
                                {hasIcons ? (
                                    <span
                                        className="happy-menu__item-icon"
                                        data-happy-desktop-ui="menu-item-icon"
                                    >
                                        {item.checked && item.toggle !== true ? (
                                            <Icon name="check" size={16} />
                                        ) : item.iconUrl ? (
                                            <img
                                                alt=""
                                                className="happy-menu__item-image"
                                                data-happy-desktop-ui="menu-item-image"
                                                src={item.iconUrl}
                                            />
                                        ) : item.icon ? (
                                            <Icon name={item.icon} size={16} />
                                        ) : null}
                                    </span>
                                ) : null}
                                <span
                                    className="happy-menu__item-label"
                                    data-happy-desktop-ui="menu-item-label"
                                >
                                    {item.label}
                                </span>
                                {item.detail ? (
                                    <span
                                        className="happy-menu__item-detail"
                                        data-happy-desktop-ui="menu-item-detail"
                                    >
                                        {item.detail}
                                    </span>
                                ) : null}
                                {item.toggle ? (
                                    <span
                                        aria-hidden="true"
                                        className="happy-switch happy-menu__item-switch"
                                        data-checked={item.checked ? "" : undefined}
                                        data-disabled={item.disabled ? "" : undefined}
                                        data-size="small"
                                    >
                                        <span className="happy-switch__track">
                                            <span className="happy-switch__thumb" />
                                        </span>
                                    </span>
                                ) : null}
                                {item.shortcut ? (
                                    <KeyCap
                                        className="happy-menu__item-shortcut"
                                        keys={item.shortcut}
                                    />
                                ) : null}
                                {item.submenu ? (
                                    <span
                                        aria-hidden="true"
                                        className="happy-menu__item-chevron"
                                        data-happy-desktop-ui="menu-item-chevron"
                                    >
                                        <Icon name="chevron-right" size={12} />
                                    </span>
                                ) : null}
                            </button>
                        );
                    })}
                </div>
            </div>
            {nested !== undefined && nestedItems ? (
                <div
                    className="happy-menu__submenu"
                    data-happy-desktop-ui="menu-submenu"
                    onKeyDown={(event) => {
                        if (event.key !== "ArrowLeft") return;
                        event.preventDefault();
                        event.stopPropagation();
                        const card = event.currentTarget.closest<HTMLElement>(
                            '[data-happy-desktop-ui="menu"]',
                        );
                        setNested(undefined);
                        card?.querySelector<HTMLElement>(
                            `[data-item-id="${CSS.escape(nested.id)}"]`,
                        )?.focus();
                    }}
                    ref={nestedPlace}
                    style={{ top: nested.top - 5 }}
                >
                    <Menu items={[...nestedItems]} {...(onSelect ? { onSelect } : {})} />
                </div>
            ) : null}
        </div>
    );
}
