import { type CSSProperties } from "react";
import { Avatar, type AvatarProps } from "./Avatar";
import { KeyCap } from "./Badge";
import { Icon, type IconName } from "./Icon";
import type { IconTileTone } from "./IconTile";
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
          /**
           * The picture or icon an entity wears, drawn as its own rows draw
           * it, for a row that stands for that entity, such as a folder.
           */
          avatar?: Pick<AvatarProps, "imageUrl" | "imageTile">;
          /** The person a row stands for, drawn round as a person is everywhere else. */
          person?: {
              readonly initials: string;
              readonly seed: string;
              readonly imageUrl?: string;
          };
          /** A dot of the hue the row chooses, among rows that offer colours. */
          swatch?: IconTileTone;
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
    const hasIcons = items.some(
        (item) =>
            item.kind === "item" &&
            (item.icon !== undefined ||
                item.iconUrl !== undefined ||
                item.avatar !== undefined ||
                item.person !== undefined ||
                item.swatch !== undefined ||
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
                                onClick={() => {
                                    if (!item.disabled) onSelect?.(item.id);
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
                                        ) : item.person ? (
                                            <Avatar
                                                initials={item.person.initials}
                                                placeholderSeed={item.person.seed}
                                                size="xxs"
                                                {...(item.person.imageUrl
                                                    ? { imageUrl: item.person.imageUrl }
                                                    : {})}
                                            />
                                        ) : item.avatar ? (
                                            <Avatar
                                                imageTile={item.avatar.imageTile}
                                                imageUrl={item.avatar.imageUrl}
                                                initials=""
                                                size="xxs"
                                                type="agent"
                                            />
                                        ) : item.iconUrl ? (
                                            <img
                                                alt=""
                                                className="happy-menu__item-image"
                                                data-happy-desktop-ui="menu-item-image"
                                                src={item.iconUrl}
                                            />
                                        ) : item.swatch ? (
                                            <span
                                                className="happy-menu__item-swatch"
                                                data-happy-desktop-ui="menu-item-swatch"
                                                data-tone={item.swatch}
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
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
