import { Button } from "./Button";
import { Ionicon } from "./vectorIcons/VectorIcon";

export interface SidebarAnnouncementProps {
    /** The news, in a few words. */
    readonly title: string;
    /** What it means for the reader, a line or two. */
    readonly body: string;
    /** What pressing the card does, said at its foot. */
    readonly actionLabel: string;
    /** The card was pressed, anywhere but its dismiss control. */
    onAction(): void;
    /** Puts the card away; the news is not acted on. */
    onDismiss(): void;
    readonly "data-testid"?: string;
}

/**
 * C-378 SidebarAnnouncement — a piece of news for the reader, said once in a
 * card standing on the sidebar footer's row, where updates and refused acts
 * are said. It opens on its own, stays until it is acted on or dismissed, and
 * the whole card is its action: only the dismiss control in its corner, a
 * full 36px target, puts it away instead.
 */
export function SidebarAnnouncement(props: SidebarAnnouncementProps) {
    return (
        <div
            aria-label={props.title}
            className="happy-sidebar-update__panel happy-sidebar-announcement"
            data-happy-desktop-ui="sidebar-announcement-card"
            data-testid={props["data-testid"]}
            role="status"
        >
            <button
                className="happy-sidebar-announcement__press"
                data-happy-desktop-ui="sidebar-announcement-press"
                onClick={props.onAction}
                type="button"
            >
                <span className="happy-sidebar-announcement__title">{props.title}</span>
                <span className="happy-sidebar-announcement__body">{props.body}</span>
                <span className="happy-sidebar-announcement__action">
                    <span className="happy-sidebar-announcement__action-label">
                        {props.actionLabel}
                    </span>
                    <Ionicon name="arrow-forward" size={12} />
                </span>
            </button>
            <Button
                aria-label="Dismiss"
                className="happy-sidebar-announcement__dismiss"
                data-happy-desktop-ui="sidebar-announcement-dismiss"
                icon="close"
                iconOnly
                onClick={props.onDismiss}
                size="medium"
                variant="ghost"
            />
        </div>
    );
}
