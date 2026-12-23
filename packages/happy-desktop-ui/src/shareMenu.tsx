import { t } from "happy-desktop-i18n";
import type { MenuItem } from "./Menu";
import { MenuButton } from "./MenuButton";

/** What a Share menu's row does: copy the link, or open Send to…. */
export type ShareAction = "link" | "send";

/** The ids of a Share menu's rows, the same in every menu they are nested in. */
export const SHARE_MENU_LINK = "share:link";
export const SHARE_MENU_SEND = "share:send";

/** The Share menu's rows, in the order every platform shows them. */
export function shareMenuItems(): MenuItem[] {
    return [
        { kind: "item", id: SHARE_MENU_LINK, label: t().common.action.copyLink, icon: "link" },
        { kind: "item", id: SHARE_MENU_SEND, label: t().content.shares.sendTo, icon: "send" },
    ];
}

/** Share as one row of a larger menu, its two rows opening beside it. */
export function shareMenuItem(id = "share"): MenuItem {
    return {
        kind: "item",
        id,
        label: t().common.action.share,
        icon: "users",
        submenu: shareMenuItems(),
    };
}

/** What a chosen row of a Share menu asks for, or undefined for any other row. */
export function shareMenuAction(id: string): ShareAction | undefined {
    return id === SHARE_MENU_LINK ? "link" : id === SHARE_MENU_SEND ? "send" : undefined;
}

/** A header's Share control: a small menu of Copy link and Send to…. */
export function ShareMenuButton(props: {
    readonly onSelect: (action: ShareAction) => void;
    /** Writes Share beside the glyph, for a control that names itself. */
    readonly text?: boolean;
    readonly "data-testid"?: string;
}) {
    return (
        <MenuButton
            align="end"
            data-testid={props["data-testid"] ?? "share-menu"}
            icon="users"
            items={shareMenuItems}
            label={t().common.action.share}
            onSelect={(id) => {
                const action = shareMenuAction(id);
                if (action) props.onSelect(action);
            }}
            overlay
            size="small"
            {...(props.text ? { text: t().common.action.share } : {})}
            variant="ghost"
        />
    );
}

/**
 * Says the link went onto the clipboard, for a moment, at the window's
 * bottom: a menu that copied it is already gone.
 */
export function ShareCopiedNotice() {
    return (
        <div aria-live="polite" className="happy-share-copied" data-happy-desktop-ui="share-copied">
            <span>{t().common.state.copied}</span>
        </div>
    );
}
