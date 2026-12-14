import type { UserSettingValue } from "@slopus/happy-agent-client";
import {
    happyAgentUserSettingsCreate,
    type HappyAgentUserSettingsPersistence,
    type HappyAgentUserSettingsSource,
} from "../happyAgent/happyAgentUserSettings.js";
import type { ThemeMode } from "./appearanceStore.js";

/**
 * The person's theme on one server, kept as their own user setting so the app
 * on any device, and an agent acting for them, can change it. Absent means the
 * person made no choice there.
 */
export const APPEARANCE_THEME_SETTING_KEY = "ui.theme";
/** The modes a server keeps; midnight and custom stay with the window. */
export type AppearanceThemeSetting = "dark" | "light" | "system";

export interface AppearanceThemeSync {
    /** Carries a mode the person picked in this window to every followed server. */
    themeUpdate(mode: ThemeMode): void;
    connectionFollow(connectionId: string, source: HappyAgentUserSettingsSource): () => void;
    /** Erases the cached setting and unsent change of a server whose sign-in ended. */
    connectionForget(connectionId: string): void;
    [Symbol.dispose](): void;
}

export interface AppearanceThemeSyncOptions {
    readonly persistence?: HappyAgentUserSettingsPersistence;
    /** Applies a choice a server confirmed, without it counting as the person's pick here. */
    readonly themeReceived: (theme: AppearanceThemeSetting) => void;
}

function themeParse(value: unknown): AppearanceThemeSetting | undefined {
    return value === "dark" || value === "light" || value === "system" ? value : undefined;
}

/**
 * Keeps the window's appearance and the person's `ui.theme` on each server in
 * step. The window applies a server's value only when its confirmed version is
 * one this window has not acted on yet: a live change, or one made while the
 * window was away. Versions already seen come from the cached copy, so a
 * restart does not re-apply every server's unchanged value.
 */
export function appearanceThemeSyncCreate(
    options: AppearanceThemeSyncOptions,
): AppearanceThemeSync {
    const driver = happyAgentUserSettingsCreate<AppearanceThemeSetting | undefined>({
        empty: undefined,
        equal: (left, right) => left === right,
        keyAccept: (key) => key === APPEARANCE_THEME_SETTING_KEY,
        decode: (values) => themeParse(values.get(APPEARANCE_THEME_SETTING_KEY)),
        encode: (theme) =>
            new Map<string, UserSettingValue>([[APPEARANCE_THEME_SETTING_KEY, theme ?? null]]),
        deviceParse: themeParse,
        deviceSerialize: (theme) => theme,
        persistence: options.persistence,
        requireOwnerIdentity: true,
    });
    const followed = new Set<string>();
    // Per connection: the confirmed version already acted on, and the value this
    // window wrote there whose confirmation must not be applied back.
    const seen = new Map<string, string | undefined>();
    const written = new Map<string, AppearanceThemeSetting>();
    for (const [id, entry] of driver.get().connections)
        seen.set(id, entry.versions.get(APPEARANCE_THEME_SETTING_KEY));
    const unsubscribe = driver.subscribe(() => {
        for (const [id, entry] of driver.get().connections) {
            if (!entry.ownerConfirmed || entry.support !== "supported" || entry.saving) continue;
            const version = entry.versions.get(APPEARANCE_THEME_SETTING_KEY);
            const own = written.get(id);
            written.delete(id);
            if (version === seen.get(id)) continue;
            seen.set(id, version);
            if (version !== undefined && entry.choices !== undefined && entry.choices !== own)
                options.themeReceived(entry.choices);
        }
    });
    return {
        themeUpdate(mode) {
            const theme = themeParse(mode);
            if (theme === undefined) return;
            for (const id of followed) {
                written.set(id, theme);
                driver.choicesUpdate(id, theme);
            }
        },
        connectionFollow(connectionId, source) {
            followed.add(connectionId);
            const stop = driver.connectionFollow(connectionId, source);
            return () => {
                followed.delete(connectionId);
                stop();
            };
        },
        connectionForget(connectionId) {
            followed.delete(connectionId);
            seen.delete(connectionId);
            written.delete(connectionId);
            driver.connectionForget(connectionId);
        },
        [Symbol.dispose]() {
            unsubscribe();
        },
    };
}
