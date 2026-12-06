import type { DesktopNotificationsPersistence } from "happy-desktop-state";

const NOTIFICATIONS_KEY = "happy.notifications.v1";

/** The Dock badge and subtask dot switches, kept in this window's own storage. */
export function desktopNotificationsPersistence(): DesktopNotificationsPersistence {
    return {
        read() {
            try {
                return JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY) ?? "null") as unknown;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(document));
            } catch {
                // A storage-denied renderer keeps the choice for this window's lifetime.
            }
        },
    };
}
