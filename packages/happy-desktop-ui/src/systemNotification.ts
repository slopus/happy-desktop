import { t } from "happy-desktop-i18n";

/** The single display line for daemon-injected transcript context. */
export function systemNotificationLabel(): string {
    return t().shell.systemNotification;
}

/**
 * The same line in English, for callers not yet reading the window's language.
 * Prefer `systemNotificationLabel()`.
 */
export const SYSTEM_NOTIFICATION_LABEL = "System notification";

/** One 20px line with the same 6px vertical inset as a compact tool call. */
export const SYSTEM_NOTIFICATION_HEIGHT = 32;
