import { t } from "happy-desktop-i18n";

/** The single display line for daemon-injected transcript context. */
export function systemNotificationLabel(): string {
    return t().shell.systemNotification;
}

/** One 20px line with the same 6px vertical inset as a compact tool call. */
export const SYSTEM_NOTIFICATION_HEIGHT = 32;
