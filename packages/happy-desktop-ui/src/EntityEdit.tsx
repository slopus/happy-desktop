import type { HappyAgentArtifact, HappyAgentSpace } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { createContext, type MouseEvent, type ReactNode, useContext, useState } from "react";
import { Button } from "./Button";
import { ContextMenu } from "./ContextMenu";
import type { MenuItem } from "./Menu";

/** Something drawn here whose name and picture a person may change, with what is drawn of it. */
export type EntityEditSubject =
    | { readonly kind: "task"; readonly id: string }
    | { readonly kind: "bot"; readonly id: string }
    | { readonly kind: "automaton"; readonly id: string }
    | { readonly kind: "vault"; readonly id: string }
    /** A folder of the sidebar. */
    | { readonly kind: "folder"; readonly id: string }
    | {
          readonly kind: "space";
          readonly space: Pick<HappyAgentSpace, "id" | "title" | "canEdit" | "avatar">;
      }
    | {
          readonly kind: "artifact";
          readonly artifact: Pick<HappyAgentArtifact, "id" | "title" | "canEdit" | "image">;
      };

/** Where the picker hangs from, in window coordinates. */
export interface EntityEditPoint {
    readonly x: number;
    readonly y: number;
}

/** The one Edit of a thing: opening the picker of its name and picture. */
export interface EntityEdit {
    /** The reader may not change it: Edit is then greyed out, never hidden. */
    readonly disabled: boolean;
    /** With `iconAlone`, the picker leaves the name to whatever asked for it. */
    readonly open: (at: EntityEditPoint, iconAlone?: boolean) => void;
}

/**
 * Finds how something drawn here is edited. The application supplies it;
 * nothing for a subject means its server has no such editing, and no Edit is
 * drawn for it at all.
 */
export const EntityEditContext = createContext<
    (subject: EntityEditSubject) => EntityEdit | undefined
>(() => undefined);

/** The id of a menu's Edit row, the same in every menu it stands in. */
export const ENTITY_EDIT_MENU_ID = "edit";

/** Edit as one row of a menu; it opens the picker of a name and a picture. */
export function entityEditMenuItem(disabled = false): MenuItem {
    return {
        kind: "item",
        id: ENTITY_EDIT_MENU_ID,
        label: t().app.menu.edit,
        icon: "edit",
        ...(disabled ? { disabled: true } : {}),
    };
}

/** A header's or a dialog's Edit control, which hangs the picker under itself. */
export function EntityEditButton(props: {
    readonly subject: EntityEditSubject;
    /** Writes Edit beside the glyph, for a control among others that name themselves. */
    readonly text?: boolean;
    /** Asked before the picker opens, for a dialog that gives way to it. */
    readonly onOpen?: () => void;
}) {
    const edit = useContext(EntityEditContext)(props.subject);
    if (edit === undefined) return null;
    const label = t().app.menu.edit;
    const open = (event: MouseEvent<HTMLButtonElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        props.onOpen?.();
        edit.open({ x: box.left, y: box.bottom + 4 });
    };
    return props.text ? (
        <Button
            data-testid="entity-edit-button"
            disabled={edit.disabled}
            icon="edit"
            onClick={open}
            size="small"
            variant="secondary"
        >
            {label}
        </Button>
    ) : (
        <Button
            aria-label={label}
            data-testid="entity-edit-button"
            disabled={edit.disabled}
            icon="edit"
            iconOnly
            onClick={open}
            size="small"
            title={label}
            variant="ghost"
        />
    );
}

/**
 * A row whose context menu holds Edit alone. `children` draws the row with the
 * handler that opens the menu, which is absent where the thing has no Edit.
 */
export function EntityEditMenu(props: {
    readonly subject: EntityEditSubject;
    readonly children: (
        onContextMenu: ((event: MouseEvent<HTMLElement>) => void) | undefined,
    ) => ReactNode;
}) {
    const edit = useContext(EntityEditContext)(props.subject);
    const [menu, setMenu] = useState<EntityEditPoint | undefined>();
    return (
        <>
            {props.children(
                edit === undefined
                    ? undefined
                    : (event) => {
                          event.preventDefault();
                          setMenu({ x: event.clientX, y: event.clientY });
                      },
            )}
            {/* Beside the row rather than in it, so a choice is never also a click on it. */}
            {menu && edit ? (
                <ContextMenu
                    data-testid="entity-edit-menu"
                    items={[entityEditMenuItem(edit.disabled)]}
                    onClose={() => setMenu(undefined)}
                    onSelect={() => {
                        setMenu(undefined);
                        edit.open(menu);
                    }}
                    x={menu.x}
                    y={menu.y}
                />
            ) : null}
        </>
    );
}
