import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

export interface SidebarAnnouncementProps {
    /** The news, in a few words. */
    readonly title: string;
    /** What it means for the reader, a line or two. */
    readonly body: string;
    /**
     * A mark at the card's left, 40px square: twice a sidebar row's 20px
     * avatar. Absent, the words take the whole width.
     */
    readonly icon?: ReactNode;
    /** What pressing the card does, said at its foot. Absent when the body says it. */
    readonly actionLabel?: string;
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
 * the whole card is its action: only the bare cross in its corner, on a full
 * 36px target, puts it away instead. The card is flat, as the surfaces around
 * it are: a hairline and no shadow.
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
                {props.icon === undefined ? null : (
                    <span aria-hidden="true" className="happy-sidebar-announcement__icon">
                        {props.icon}
                    </span>
                )}
                <span className="happy-sidebar-announcement__words">
                    <span className="happy-sidebar-announcement__title">{props.title}</span>
                    <span className="happy-sidebar-announcement__body">{props.body}</span>
                    {props.actionLabel === undefined ? null : (
                        <span className="happy-sidebar-announcement__action">
                            {props.actionLabel}
                        </span>
                    )}
                </span>
            </button>
            <button
                aria-label={t().common.action.dismiss}
                className="happy-sidebar-announcement__dismiss"
                data-happy-desktop-ui="sidebar-announcement-dismiss"
                onClick={props.onDismiss}
                type="button"
            >
                <Icon name="close" size={14} />
            </button>
        </div>
    );
}
