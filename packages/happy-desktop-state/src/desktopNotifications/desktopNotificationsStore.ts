/**
 * How the window marks what is waiting for the reader. The window's own choice,
 * kept by the host like the status bar's. The Dock badge counts until the
 * reader turns it off, and subtasks stay unmarked and uncounted until the
 * reader asks for their dots.
 */
export interface DesktopNotificationsSnapshot {
    /** The Dock icon counts the conversations waiting for the reader. */
    readonly dockBadgeShown: boolean;
    /**
     * A subtask's sidebar row wears the unread dot its conversation has, and
     * the subtask counts toward the Dock badge and the rail's dot. Off, it
     * does neither.
     */
    readonly subtaskUnreadShown: boolean;
}

export interface DesktopNotificationsPersistence {
    read(): unknown;
    write(document: DesktopNotificationsSnapshot): void;
}

export interface DesktopNotificationsStore {
    get(): DesktopNotificationsSnapshot;
    subscribe(listener: () => void): () => void;
    dockBadgeShownUpdate(shown: boolean): void;
    subtaskUnreadShownUpdate(shown: boolean): void;
}

const DEFAULT: DesktopNotificationsSnapshot = { dockBadgeShown: true, subtaskUnreadShown: false };

export function desktopNotificationsStoreCreate(
    persistence?: DesktopNotificationsPersistence,
): DesktopNotificationsStore {
    // A hand-edited or missing record keeps the defaults field by field.
    const stored = (persistence?.read() ?? {}) as Partial<
        Record<keyof DesktopNotificationsSnapshot, unknown>
    >;
    let snapshot: DesktopNotificationsSnapshot = {
        dockBadgeShown:
            typeof stored.dockBadgeShown === "boolean"
                ? stored.dockBadgeShown
                : DEFAULT.dockBadgeShown,
        subtaskUnreadShown:
            typeof stored.subtaskUnreadShown === "boolean"
                ? stored.subtaskUnreadShown
                : DEFAULT.subtaskUnreadShown,
    };
    const listeners = new Set<() => void>();
    const commit = (next: DesktopNotificationsSnapshot): void => {
        snapshot = next;
        persistence?.write(snapshot);
        for (const listener of listeners) listener();
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        dockBadgeShownUpdate(shown) {
            if (snapshot.dockBadgeShown !== shown) commit({ ...snapshot, dockBadgeShown: shown });
        },
        subtaskUnreadShownUpdate(shown) {
            if (snapshot.subtaskUnreadShown !== shown)
                commit({ ...snapshot, subtaskUnreadShown: shown });
        },
    };
}

export const desktopNotificationsStoreNoop: DesktopNotificationsStore = {
    get: () => DEFAULT,
    subscribe: () => () => undefined,
    dockBadgeShownUpdate: () => undefined,
    subtaskUnreadShownUpdate: () => undefined,
};
