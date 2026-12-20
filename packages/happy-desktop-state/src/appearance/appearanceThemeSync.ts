import type { UserSettingValue } from "happy-desktop-client";
import {
    happyAgentUserSettingsCreate,
    type HappyAgentUserSettingsPersistence,
    type HappyAgentUserSettingsSource,
} from "../happyAgent/happyAgentUserSettings.js";
import type { AppearanceThemeReceived, ThemeMode } from "./appearanceStore.js";
import type { CustomTheme } from "./customTheme.js";
import {
    THEME_LIBRARY_SETTING_KEY,
    THEME_OVERRIDES_SETTING_KEY,
    THEME_SETTING_KEY,
    libraryThemeFromCustom,
    themeChoiceWrite,
    themeLibraryAdd,
    themeLibraryParse,
    themeOfChoice,
    themeResolve,
    type LibraryTheme,
    type ThemeChoice,
    type ThemePlatform,
    type ThemeSettings,
} from "./themeLibrary.js";
import { t } from "happy-desktop-i18n";

/**
 * The person's themes on one server, kept as their own user settings so the
 * app on any device, and an agent acting for them, can change them: the
 * library (`ui.themes`), the default (`ui.theme`) and the per-platform and
 * per-device choices (`ui.theme.overrides`).
 */
export const APPEARANCE_THEME_SETTING_KEY = THEME_SETTING_KEY;

export interface AppearanceThemeSync {
    /** Carries a mode the person picked in this window to the active server. */
    themeUpdate(mode: ThemeMode): void;
    /**
     * Carries a mode the person picked for one server to that server, whether
     * or not it is the one on screen: a server still being set up behind its
     * onboarding chat is not the active one yet.
     */
    connectionThemeUpdate(connectionId: string, mode: ThemeMode): void;
    /** Moves the active server's choice to this device's own entry, or back to the shared one. */
    themeDeviceOnlyUpdate(deviceOnly: boolean): void;
    /** The server whose settings this window shows, as the rail's selection changes. */
    connectionActivate(connectionId: string): void;
    connectionFollow(connectionId: string, source: HappyAgentUserSettingsSource): () => void;
    /** Erases the cached settings and unsent changes of a server whose sign-in ended. */
    connectionForget(connectionId: string): void;
    [Symbol.dispose](): void;
}

/** Which servers already received this window's local custom theme. */
export interface AppearanceThemeMigrationPersistence {
    read(): readonly string[];
    write(connectionIds: readonly string[]): void;
}

export interface AppearanceThemeSyncOptions {
    readonly persistence?: HappyAgentUserSettingsPersistence;
    /** `desktop` for the app, `web` for the Cloud web app. */
    readonly platform: ThemePlatform;
    /** This app's install ID, which servers list it by; absent where it has none. */
    readonly installId?: string;
    /**
     * The hand-made theme of the desktop config, saved once to each server's
     * library as `custom`, and whether it was the one showing.
     */
    readonly localCustomTheme?: { readonly theme: CustomTheme; readonly selected: boolean };
    readonly migrationPersistence?: AppearanceThemeMigrationPersistence;
    /** Applies the active server's settings, without them counting as the person's pick here. */
    readonly themeReceived: (theme: AppearanceThemeReceived) => void;
}

const KEYS = [THEME_SETTING_KEY, THEME_LIBRARY_SETTING_KEY, THEME_OVERRIDES_SETTING_KEY] as const;

function settingsParse(value: unknown): ThemeSettings {
    if (typeof value !== "object" || value === null) return {};
    const stored = value as Record<string, unknown>;
    return {
        ...(stored.theme === undefined ? {} : { theme: stored.theme }),
        ...(stored.themes === undefined ? {} : { themes: stored.themes }),
        ...(stored.overrides === undefined ? {} : { overrides: stored.overrides }),
    };
}

function choiceLabel(choice: ThemeChoice, library: readonly LibraryTheme[]): string {
    if (choice === "system") return t().desktop.theme.system;
    if (choice === "light") return t().desktop.theme.light;
    if (choice === "dark") return t().desktop.theme.dark;
    return themeOfChoice(choice, library)?.name ?? t().desktop.theme.system;
}

/**
 * Keeps the window's appearance and the person's theme settings on the
 * active server in step. The window shows what those settings resolve to for
 * this platform and device, and a pick made here is written to the level that
 * decides it. Midnight is this window's own dark: picking it writes `dark`.
 */
export function appearanceThemeSyncCreate(
    options: AppearanceThemeSyncOptions,
): AppearanceThemeSync {
    const deviceKey = options.installId === undefined ? undefined : `i-${options.installId}`;
    const driver = happyAgentUserSettingsCreate<ThemeSettings>({
        empty: {},
        equal: (left, right) => JSON.stringify(left) === JSON.stringify(right),
        keyAccept: (key) => (KEYS as readonly string[]).includes(key),
        decode: (values) =>
            settingsParse({
                theme: values.get(THEME_SETTING_KEY) ?? undefined,
                themes: values.get(THEME_LIBRARY_SETTING_KEY) ?? undefined,
                overrides: values.get(THEME_OVERRIDES_SETTING_KEY) ?? undefined,
            }),
        encode: (settings) =>
            new Map<string, UserSettingValue>([
                [THEME_SETTING_KEY, (settings.theme ?? null) as UserSettingValue],
                [THEME_LIBRARY_SETTING_KEY, (settings.themes ?? null) as UserSettingValue],
                [THEME_OVERRIDES_SETTING_KEY, (settings.overrides ?? null) as UserSettingValue],
            ]),
        deviceParse: settingsParse,
        deviceSerialize: (settings) => settings,
        persistence: options.persistence,
        requireOwnerIdentity: true,
    });
    let active: string | undefined;
    let delivered: string | undefined;
    let library: readonly LibraryTheme[] = [];
    let libraryKey = "[]";
    const migrated = new Set(options.migrationPersistence?.read() ?? []);

    const deliver = (): void => {
        if (active === undefined) return;
        const settings = driver.choicesRead(active);
        const resolution = themeResolve(settings, options.platform, deviceKey);
        const parsed = themeLibraryParse(settings.themes);
        const key = JSON.stringify(parsed);
        if (key !== libraryKey) {
            library = parsed;
            libraryKey = key;
        }
        const decided = resolution.level.kind !== "none";
        const received: AppearanceThemeReceived = {
            ...(decided ? { choice: resolution.choice } : {}),
            library,
            ...(decided
                ? {
                      decision: {
                          level: resolution.level,
                          defaultLabel: choiceLabel(resolution.defaultChoice, library),
                      },
                  }
                : {}),
            ...(deviceKey === undefined ? {} : { deviceOnly: resolution.level.kind === "device" }),
        };
        const fingerprint = JSON.stringify([active, received]);
        if (fingerprint === delivered) return;
        delivered = fingerprint;
        options.themeReceived(received);
    };

    // The local custom theme reaches each server's library once, after that
    // server confirmed who is signed in and what it already holds.
    const migrate = (): void => {
        const local = options.localCustomTheme;
        if (local === undefined || Object.keys(local.theme.colors).length === 0) return;
        let changed = false;
        for (const [id, entry] of driver.get().connections) {
            if (migrated.has(id) || !entry.ownerConfirmed || entry.support !== "supported")
                continue;
            if (entry.saving) continue;
            migrated.add(id);
            changed = true;
            const settings = driver.choicesRead(id);
            const themes = themeLibraryAdd(settings.themes, libraryThemeFromCustom(local.theme));
            if (themes === undefined) continue;
            const next: ThemeSettings = { ...settings, themes };
            driver.choicesUpdate(id, {
                ...next,
                ...(local.selected
                    ? themeChoiceWrite(next, options.platform, deviceKey, "custom:custom")
                    : {}),
            });
        }
        if (changed) options.migrationPersistence?.write([...migrated]);
    };

    const unsubscribe = driver.subscribe(() => {
        migrate();
        deliver();
    });
    const writeTo = (connectionId: string, choice: ThemeChoice, deviceOnly?: boolean): void => {
        const settings = driver.choicesRead(connectionId);
        driver.choicesUpdate(connectionId, {
            ...settings,
            ...themeChoiceWrite(settings, options.platform, deviceKey, choice, deviceOnly),
        });
    };
    const write = (choice: ThemeChoice, deviceOnly?: boolean): void => {
        if (active !== undefined) writeTo(active, choice, deviceOnly);
    };
    return {
        themeUpdate(mode) {
            write(mode === "midnight" ? "dark" : mode);
        },
        connectionThemeUpdate(connectionId, mode) {
            writeTo(connectionId, mode === "midnight" ? "dark" : mode);
        },
        themeDeviceOnlyUpdate(deviceOnly) {
            if (active === undefined || deviceKey === undefined) return;
            const choice = themeResolve(
                driver.choicesRead(active),
                options.platform,
                deviceKey,
            ).choice;
            write(choice, deviceOnly);
        },
        connectionActivate(connectionId) {
            if (active === connectionId) return;
            active = connectionId;
            deliver();
        },
        connectionFollow(connectionId, source) {
            const stop = driver.connectionFollow(connectionId, source);
            return () => stop();
        },
        connectionForget(connectionId) {
            driver.connectionForget(connectionId);
        },
        [Symbol.dispose]() {
            unsubscribe();
        },
    };
}
