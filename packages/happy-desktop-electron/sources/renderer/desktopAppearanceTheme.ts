import type {
    AppearanceThemeMigrationPersistence,
    HappyAgentUserSettingsDocument,
    HappyAgentUserSettingsPersistence,
} from "happy-desktop-state";

const THEME_KEY = "happy.appearance-theme.v1";
const CUSTOM_THEME_MIGRATED_KEY = "happy.custom-theme-migrated.v1";

/**
 * Where this window keeps the last theme settings each server confirmed and the
 * picks not yet sent there, so a restart shows the person's theme at once
 * and a pick made offline still reaches the server.
 */
export function desktopAppearanceThemePersistence(): HappyAgentUserSettingsPersistence {
    return {
        read() {
            try {
                const value = localStorage.getItem(THEME_KEY);
                return value ? (JSON.parse(value) as HappyAgentUserSettingsDocument) : undefined;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(THEME_KEY, JSON.stringify(document));
            } catch {
                // A storage-denied window keeps the theme for as long as it stays open.
            }
        },
    };
}

/**
 * Which servers this window already saved the config's hand-made theme to,
 * so it reaches each server's library once and a deletion there stays deleted.
 */
export function desktopCustomThemeMigrationPersistence(): AppearanceThemeMigrationPersistence {
    return {
        read() {
            try {
                const value: unknown = JSON.parse(
                    localStorage.getItem(CUSTOM_THEME_MIGRATED_KEY) ?? "[]",
                );
                return Array.isArray(value)
                    ? value.filter((id): id is string => typeof id === "string")
                    : [];
            } catch {
                return [];
            }
        },
        write(connectionIds) {
            try {
                localStorage.setItem(CUSTOM_THEME_MIGRATED_KEY, JSON.stringify(connectionIds));
            } catch {
                // A storage-denied window may offer the theme again next run; the id stays one.
            }
        },
    };
}
