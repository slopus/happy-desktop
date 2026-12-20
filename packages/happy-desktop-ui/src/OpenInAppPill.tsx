import { t } from "happy-desktop-i18n";
import { Button } from "./Button";

export interface OpenInAppPillProps {
    /** Hands what the page shows to the installed app. */
    onOpen(): void;
    /** Puts the pill away for this page. */
    onDismiss(): void;
}

/**
 * C-399 OpenInAppPill — the web app's quiet offer to show what a shared link
 * opened in the installed app instead: an "Open in app" button and a close
 * button in one small capsule, standing in the window's bottom corner over
 * whatever is there. It takes no part in the page's layout, so it coming or
 * going moves nothing.
 */
export function OpenInAppPill(props: OpenInAppPillProps) {
    return (
        <div
            aria-label={t().shell.openInApp}
            className="happy-open-in-app-pill"
            data-happy-desktop-ui="open-in-app-pill"
            role="toolbar"
        >
            <Button
                onClick={props.onOpen}
                size="small"
                trailingIcon="open-external"
                variant="ghost"
            >
                {t().shell.openInApp}
            </Button>
            <Button
                aria-label={t().common.action.dismiss}
                icon="close"
                iconOnly
                onClick={props.onDismiss}
                size="small"
                variant="ghost"
            />
        </div>
    );
}
