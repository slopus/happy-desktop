/** News said once on the sidebar footer's row, as the shell words it. */
export interface AppSidebarAnnouncement {
    /** Stable for as long as the news stands; the actions name it. */
    readonly id: string;
    /** Which news it is, which picks its mark: a Happy Cloud server's wears the Cloud's. */
    readonly kind: "cloudServerReady";
    readonly title: string;
    readonly body: string;
}

/**
 * The announcement the sidebar shows, supplied by the shell. One stands at a
 * time; the next one, if any, takes its place once it is acted on or dismissed.
 */
export interface AppSidebarAnnouncementStore {
    get(): AppSidebarAnnouncement | undefined;
    subscribe(listener: () => void): () => void;
    /** The card was pressed: the shell does what the announcement offers. */
    announcementOpen(id: string): void;
    /** The card was put away, and stays away. */
    announcementDismiss(id: string): void;
}
