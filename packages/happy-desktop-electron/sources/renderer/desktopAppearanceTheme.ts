import type {
    HappyAgentUserSettingsDocument,
    HappyAgentUserSettingsPersistence,
} from "happy-desktop-state";

const THEME_KEY = "happy.appearance-theme.v1";

/**
 * Where this window keeps the last `ui.theme` each server confirmed and the
 * picks not yet sent there, so a restart applies only what changed meanwhile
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
