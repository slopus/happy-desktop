import { t } from "happy-desktop-i18n";
import { Button } from "./Button";
import type { MenuItem } from "./Menu";

/** The id of a menu's Share row, the same in every menu it stands in. */
export const SHARE_MENU_ID = "share";

/** Share as one row of a larger menu; it opens the Share dialog. */
export function shareMenuItem(id = SHARE_MENU_ID): MenuItem {
    return { kind: "item", id, label: t().common.action.share, icon: "share" };
}

/** A header's Share control, which opens the Share dialog. */
export function ShareButton(props: {
    readonly onClick: () => void;
    /** Writes Share beside the glyph, for a control that names itself. */
    readonly text?: boolean;
    readonly "data-testid"?: string;
}) {
    const label = t().common.action.share;
    return props.text ? (
        <Button
            data-testid={props["data-testid"] ?? "share-button"}
            icon="share"
            onClick={props.onClick}
            size="small"
            variant="ghost"
        >
            {label}
        </Button>
    ) : (
        <Button
            aria-label={label}
            data-testid={props["data-testid"] ?? "share-button"}
            icon="share"
            iconOnly
            onClick={props.onClick}
            size="small"
            title={label}
            variant="ghost"
        />
    );
}
