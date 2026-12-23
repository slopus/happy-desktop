import { THEME_COLOR_ROLES, type CustomTheme, type ThemeColorRole } from "./customTheme.js";

/**
 * Happy Theme v1: the person's saved themes and which one each of their
 * devices shows, kept as their own user settings on one server so Desktop,
 * iOS, Android and their agents stay in step. The contract is happy-cluster's
 * `docs/themes/README.md`; the role list with its defaults is the
 * byte-identical copy `happy-theme-v1.json` beside this file.
 *
 * Everything here reads tolerantly: a role or colour this app does not know
 * is dropped by itself, and a theme with a bad id or base is skipped, so an
 * older app still reads a newer library.
 */
export const THEME_SETTING_KEY = "ui.theme";
export const THEME_LIBRARY_SETTING_KEY = "ui.themes";
export const THEME_OVERRIDES_SETTING_KEY = "ui.theme.overrides";

/** A theme from the person's library. */
export interface LibraryTheme {
    readonly id: string;
    /** Shown in theme pickers. */
    readonly name: string;
    /** The scheme it renders and the palette every role not in `colors` comes from. */
    readonly base: "dark" | "light";
    readonly colors: Readonly<Partial<Record<ThemeColorRole, string>>>;
}

/** What one level of the theme settings names: `ui.theme` or one override. */
export type ThemeChoice = "dark" | "light" | "system" | `custom:${string}`;

/** The platform keys of `ui.theme.overrides` a Desktop window resolves against. */
export type ThemePlatform = "desktop" | "web";

/** Which level of the theme settings decided what this window shows. */
export type ThemeLevel =
    | { readonly kind: "device" }
    | { readonly kind: "platform"; readonly platform: string }
    | { readonly kind: "default" }
    | { readonly kind: "none" };

/** The three settings, as the server holds them; read with the parsers below. */
export interface ThemeSettings {
    readonly theme?: unknown;
    readonly themes?: unknown;
    readonly overrides?: unknown;
}

/** `ui.theme.overrides`, keeping every string entry so a write preserves others' choices. */
export interface ThemeOverrides {
    readonly platforms: Readonly<Record<string, string>>;
    readonly devices: Readonly<Record<string, string>>;
}

export const THEME_LIBRARY_LIMIT = 24;
const THEME_ID = /^[a-z0-9][a-z0-9-]{0,39}$/u;
const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/iu;
const ROLES: ReadonlySet<string> = new Set(THEME_COLOR_ROLES);

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** One library entry, or undefined when its id, name or base is unusable. */
export function libraryThemeParse(value: unknown): LibraryTheme | undefined {
    const theme = recordOf(value);
    if (!theme) return undefined;
    const { id, name, base } = theme;
    if (typeof id !== "string" || !THEME_ID.test(id)) return undefined;
    if (base !== "dark" && base !== "light") return undefined;
    const label = typeof name === "string" && name.trim().length > 0 ? name.slice(0, 60) : id;
    const colors: Partial<Record<ThemeColorRole, string>> = {};
    for (const [role, color] of Object.entries(recordOf(theme.colors) ?? {}))
        if (ROLES.has(role) && typeof color === "string" && HEX_COLOR.test(color))
            colors[role as ThemeColorRole] = color.toLowerCase();
    return { id, name: label, base, colors };
}

/** The usable themes of `ui.themes`, in library order, the first of each id winning. */
export function themeLibraryParse(value: unknown): readonly LibraryTheme[] {
    const entries = recordOf(value)?.themes;
    if (!Array.isArray(entries)) return [];
    const themes: LibraryTheme[] = [];
    for (const entry of entries) {
        const theme = libraryThemeParse(entry);
        if (theme && !themes.some((existing) => existing.id === theme.id)) themes.push(theme);
    }
    return themes;
}

export function themeOverridesParse(value: unknown): ThemeOverrides {
    const overrides = recordOf(value);
    const strings = (entries: unknown): Record<string, string> => {
        const kept: Record<string, string> = {};
        for (const [key, choice] of Object.entries(recordOf(entries) ?? {}))
            if (typeof choice === "string") kept[key] = choice;
        return kept;
    };
    return { platforms: strings(overrides?.platforms), devices: strings(overrides?.devices) };
}

/** A level's value, when it names something this library can show. */
export function themeChoiceParse(
    value: unknown,
    library: readonly LibraryTheme[],
): ThemeChoice | undefined {
    if (value === "system" || value === "light" || value === "dark") return value;
    if (typeof value !== "string" || !value.startsWith("custom:")) return undefined;
    const id = value.slice("custom:".length);
    return library.some((theme) => theme.id === id) ? (value as ThemeChoice) : undefined;
}

/** The library theme a choice names, if it names one. */
export function themeOfChoice(
    choice: ThemeChoice,
    library: readonly LibraryTheme[],
): LibraryTheme | undefined {
    if (!choice.startsWith("custom:")) return undefined;
    const id = choice.slice("custom:".length);
    return library.find((theme) => theme.id === id);
}

/** A library theme as the window renders it. */
export function libraryThemeCustom(theme: LibraryTheme): CustomTheme {
    return { base: theme.base, colors: theme.colors };
}

export interface ThemeResolution {
    /** What this window shows; `system` when no level decides. */
    readonly choice: ThemeChoice;
    readonly level: ThemeLevel;
    /** What `ui.theme` alone would show, for saying what an override replaces. */
    readonly defaultChoice: ThemeChoice;
}

/**
 * Resolves, most specific first: this device's own entry, its platform's,
 * `desktop` on web, `ui.theme`, then `system`. A level that is invalid or names
 * a theme missing from the library is skipped. `deviceKey` is `i-<installId>`,
 * absent where the app has no install ID to be listed by.
 */
export function themeResolve(
    settings: ThemeSettings,
    platform: ThemePlatform,
    deviceKey: string | undefined,
): ThemeResolution {
    const library = themeLibraryParse(settings.themes);
    const overrides = themeOverridesParse(settings.overrides);
    const defaultChoice = themeChoiceParse(settings.theme, library);
    const device = deviceKey === undefined ? undefined : overrides.devices[deviceKey];
    const levels: [ThemeLevel, unknown][] = [
        [{ kind: "device" }, device],
        [{ kind: "platform", platform }, overrides.platforms[platform]],
    ];
    if (platform === "web")
        levels.push([{ kind: "platform", platform: "desktop" }, overrides.platforms.desktop]);
    levels.push([{ kind: "default" }, settings.theme]);
    for (const [level, value] of levels) {
        const choice = themeChoiceParse(value, library);
        if (choice !== undefined)
            return { choice, level, defaultChoice: defaultChoice ?? "system" };
    }
    return { choice: "system", level: { kind: "none" }, defaultChoice: "system" };
}

/**
 * The settings that make `choice` this window's, written where the deciding
 * level is: this device's entry when it has one or `deviceOnly` asks for it,
 * else the platform entry that decides, else `ui.theme`. Turning `deviceOnly`
 * off removes this device's entry and writes the choice to the level beneath.
 * Returns only the keys that change, each as its whole new value.
 */
export function themeChoiceWrite(
    settings: ThemeSettings,
    platform: ThemePlatform,
    deviceKey: string | undefined,
    choice: ThemeChoice,
    deviceOnly?: boolean,
): ThemeSettings {
    const resolution = themeResolve(settings, platform, deviceKey);
    const overrides = themeOverridesParse(settings.overrides);
    const overridesWrite = (next: ThemeOverrides): unknown => ({
        ...recordOf(settings.overrides),
        version: 1,
        platforms: next.platforms,
        devices: next.devices,
    });
    const onDevice = deviceKey !== undefined && (deviceOnly ?? resolution.level.kind === "device");
    if (onDevice)
        return {
            overrides: overridesWrite({
                ...overrides,
                devices: { ...overrides.devices, [deviceKey]: choice },
            }),
        };
    let devices = overrides.devices;
    if (deviceOnly === false && deviceKey !== undefined && deviceKey in devices) {
        const { [deviceKey]: _removed, ...rest } = devices;
        devices = rest;
    }
    // Beneath this device: the level that decides once its own entry is gone.
    const beneath = themeResolve(
        { ...settings, overrides: { ...overrides, devices } },
        platform,
        undefined,
    ).level;
    if (beneath.kind === "platform")
        return {
            overrides: overridesWrite({
                devices,
                platforms: { ...overrides.platforms, [beneath.platform]: choice },
            }),
        };
    return {
        theme: choice,
        ...(devices === overrides.devices
            ? {}
            : { overrides: overridesWrite({ ...overrides, devices }) }),
    };
}

/**
 * `ui.themes` with `theme` added at the end, or undefined when the library
 * already holds its id or is full. Entries this app cannot read stay as they are.
 */
export function themeLibraryAdd(value: unknown, theme: LibraryTheme): unknown {
    const library = recordOf(value);
    const entries = Array.isArray(library?.themes) ? library.themes : [];
    if (entries.length >= THEME_LIBRARY_LIMIT) return undefined;
    if (entries.some((entry) => recordOf(entry)?.id === theme.id)) return undefined;
    return { ...library, version: 1, themes: [...entries, theme] };
}

/** Midnight's colours that differ from Dark's, as `happy-desktop-ui/src/theme.css` paints them. */
const MIDNIGHT_OVER_DARK: Readonly<Partial<Record<ThemeColorRole, string>>> = {
    text: "#ececec",
    "text-secondary": "#a3a3a3",
    surface: "#121212",
    "surface-ripple": "#ffffff0f",
    "surface-pressed": "#1c1c1c",
    "surface-selected": "#1f1f1f",
    "surface-high": "#0d0d0d",
    "surface-highest": "#1c1c1c",
    divider: "#1f1f1f",
    "shadow-floating": "#00000099",
    "shadow-elevated": "#000000b3",
    "overlay-backdrop": "#000000b8",
    "overlay-backdrop-soft": "#0000007a",
    "groupped-background": "#0b0b0b",
    "groupped-chevron": "#8f8f8f",
    "groupped-section-title": "#8f8f8f",
    "header-background": "#121212",
    "header-tint": "#ececec",
    "header-tint-secondary": "#8f8f8f",
    "switch-track-inactive": "#2a2a2a",
    "radio-inactive": "#3a3a3a",
    "modal-border": "#ffffff14",
    "button-primary-background": "#ececec",
    "button-primary-tint": "#0b0b0b",
    "button-primary-ripple": "#0000001f",
    "button-secondary-tint": "#8f8f8f",
    "composer-send-background": "#ececec",
    "composer-send-icon": "#0b0b0b",
    "input-background": "#1a1a1a",
    "input-text": "#ececec",
    "input-placeholder": "#6e6e6e",
    "diff-outline": "#262626",
    "diff-context-bg": "#0d0d0d",
    "diff-line-number-bg": "#0d0d0d",
    "diff-hunk-header-bg": "#0d0d0d",
    "diff-leading-space-dot": "#1f1f1f",
    "user-message-background": "#1f1f1f",
    "user-message-text": "#ececec",
    "agent-message-text": "#ececec",
    "agent-event-text": "#8f8f8f",
    "incoming-message-background": "#1c1c1c",
    "agent-message-background": "#1c1c1c",
    "channel-background": "#0a0a0a",
    "git-branch-text": "#8f8f8f",
    "git-file-count-text": "#8f8f8f",
    "file-path-text": "#6e6e6e",
    "terminal-background": "#0b0b0b",
    "terminal-selection": "#333338",
};

/**
 * The hand-made theme of `~/.happy/desktop/config.json`, as the library entry it
 * becomes: id `custom`, named "Custom". The library has no Midnight base, so a
 * Midnight one becomes Dark with Midnight's own colours written out.
 */
export function libraryThemeFromCustom(theme: CustomTheme): LibraryTheme {
    return {
        id: "custom",
        name: "Custom",
        base: theme.base === "light" ? "light" : "dark",
        colors:
            theme.base === "midnight" ? { ...MIDNIGHT_OVER_DARK, ...theme.colors } : theme.colors,
    };
}
