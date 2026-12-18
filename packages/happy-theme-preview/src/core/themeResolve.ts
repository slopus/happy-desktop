import { THEME_ID, themeValidate, type Theme, type ThemeProblem } from "./themeValidate";

/**
 * Which theme a device shows, from the three user settings of Happy Theme v1
 * (`ui.themes`, `ui.theme`, `ui.theme.overrides`), resolved exactly as the
 * contract's "Resolution, most specific first" says every client does:
 *
 * 1. `devices[<this device's id>]`
 * 2. `platforms[<ios|android|desktop|web>]`
 * 3. `platforms.mobile` on iOS and Android; `platforms.desktop` on web
 * 4. `ui.theme`
 * 5. `"system"`
 *
 * A level whose value is invalid, or names a custom theme missing from the
 * library, is skipped and resolution goes on to the next one.
 */
export type ThemeChoice = "system" | "light" | "dark" | `custom:${string}`;
export type ThemePlatform = "desktop" | "web" | "ios" | "android";

export type ThemeSettings = {
    /** The library's valid themes; a client skips the invalid ones. */
    readonly themes: readonly Theme[];
    /** `ui.theme`, as stored. */
    readonly theme?: unknown;
    /** `ui.theme.overrides`, as stored. */
    readonly overrides?: unknown;
};

/** The level that decided, named as the setting it was read from. */
export type ThemeLevel =
    | { readonly kind: "device"; readonly deviceId: string; readonly label: string }
    | { readonly kind: "platform"; readonly key: string; readonly label: string }
    | { readonly kind: "default"; readonly label: "ui.theme" }
    | { readonly kind: "fallback"; readonly label: "fallback (system)" };

export type ThemeResolution = {
    readonly choice: ThemeChoice;
    readonly level: ThemeLevel;
    /** The library theme a `custom:<id>` choice names. */
    readonly theme?: Theme;
    /** Levels that had a value but were skipped, and why. */
    readonly skipped: readonly { readonly label: string; readonly reason: string }[];
};

export function themeResolve(
    settings: ThemeSettings,
    platform: ThemePlatform,
    deviceId?: string,
): ThemeResolution {
    const overrides = objectRead(settings.overrides);
    const platforms = objectRead(overrides?.platforms);
    const devices = objectRead(overrides?.devices);
    const candidates: { level: ThemeLevel; value: unknown; present: boolean }[] = [];
    if (deviceId !== undefined && devices)
        candidates.push({
            level: { kind: "device", deviceId, label: `devices[${deviceId}]` },
            value: devices[deviceId],
            present: Object.hasOwn(devices, deviceId),
        });
    const platformKeys =
        platform === "ios" || platform === "android"
            ? [platform, "mobile"]
            : platform === "web"
              ? ["web", "desktop"]
              : ["desktop"];
    for (const key of platformKeys)
        candidates.push({
            level: { kind: "platform", key, label: `platforms.${key}` },
            value: platforms?.[key],
            present: platforms ? Object.hasOwn(platforms, key) : false,
        });
    candidates.push({
        level: { kind: "default", label: "ui.theme" },
        value: settings.theme,
        present: settings.theme !== undefined,
    });

    const skipped: { label: string; reason: string }[] = [];
    for (const candidate of candidates) {
        if (!candidate.present) continue;
        const read = choiceRead(candidate.value, settings.themes);
        if ("reason" in read) {
            skipped.push({ label: candidate.level.label, reason: read.reason });
            continue;
        }
        return { choice: read.choice, level: candidate.level, theme: read.theme, skipped };
    }
    return { choice: "system", level: { kind: "fallback", label: "fallback (system)" }, skipped };
}

function choiceRead(
    value: unknown,
    themes: readonly Theme[],
): { choice: ThemeChoice; theme?: Theme } | { reason: string } {
    if (value === "system" || value === "light" || value === "dark") return { choice: value };
    if (typeof value === "string" && value.startsWith("custom:")) {
        const id = value.slice("custom:".length);
        if (!THEME_ID.test(id)) return { reason: `"${value}" does not name a valid theme id` };
        const theme = themes.find((candidate) => candidate.id === id);
        if (!theme) return { reason: `"${value}" is not in the library` };
        return { choice: `custom:${id}`, theme };
    }
    return {
        reason: `${JSON.stringify(value)} is not "system", "light", "dark" or "custom:<id>"`,
    };
}

function objectRead(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const PLATFORM_KEYS = new Set(["desktop", "web", "mobile", "ios", "android"]);
const LIBRARY_LIMIT = 24;

/**
 * Reads a settings snapshot (`{"ui.themes": …, "ui.theme": …, "ui.theme.overrides": …}`)
 * the way a client does: invalid library themes are skipped. It also returns
 * every problem the server would refuse in the library, and warnings for choice
 * values resolution will skip, so a harness can fail loudly where a client
 * would quietly fall through.
 */
export function themeSettingsRead(snapshot: unknown): {
    readonly settings: ThemeSettings;
    readonly problems: readonly ThemeProblem[];
    readonly warnings: readonly ThemeProblem[];
} {
    const problems: ThemeProblem[] = [];
    const warnings: ThemeProblem[] = [];
    const root = objectRead(snapshot);
    if (!root) {
        problems.push({
            path: "settings",
            message: 'must be an object with "ui.themes", "ui.theme" and "ui.theme.overrides"',
        });
        return { settings: { themes: [] }, problems, warnings };
    }
    const themes: Theme[] = [];
    const library = root["ui.themes"];
    if (library !== undefined) {
        const document = objectRead(library);
        if (!document || document.version !== 1 || !Array.isArray(document.themes)) {
            problems.push({
                path: "ui.themes",
                message: 'must be { "version": 1, "themes": [Theme, …] }',
            });
        } else {
            if (document.themes.length > LIBRARY_LIMIT)
                problems.push({
                    path: "ui.themes.themes",
                    message: `holds ${document.themes.length} themes; at most ${LIBRARY_LIMIT}`,
                });
            const seen = new Set<string>();
            document.themes.forEach((candidate: unknown, index: number) => {
                const validation = themeValidate(candidate, `ui.themes.themes[${index}]`);
                if (!validation.ok) {
                    problems.push(...validation.problems);
                    return;
                }
                warnings.push(...validation.warnings);
                if (seen.has(validation.theme.id)) {
                    problems.push({
                        path: `ui.themes.themes[${index}].id`,
                        message: `"${validation.theme.id}" is already in the library`,
                    });
                    return;
                }
                seen.add(validation.theme.id);
                themes.push(validation.theme);
            });
            if (new TextEncoder().encode(JSON.stringify(library)).length > 64 * 1024)
                problems.push({
                    path: "ui.themes",
                    message: "does not fit the 64 KiB setting limit",
                });
        }
    }
    const settings: ThemeSettings = {
        themes,
        theme: root["ui.theme"],
        overrides: root["ui.theme.overrides"],
    };
    const choiceCheck = (path: string, value: unknown) => {
        const read = choiceRead(value, themes);
        if ("reason" in read)
            warnings.push({ path, message: `${read.reason}; this level is skipped` });
    };
    if (settings.theme !== undefined) choiceCheck("ui.theme", settings.theme);
    if (settings.overrides !== undefined) {
        const overrides = objectRead(settings.overrides);
        if (!overrides || overrides.version !== 1) {
            warnings.push({
                path: "ui.theme.overrides",
                message: 'should be { "version": 1, "platforms": {…}, "devices": {…} }',
            });
        }
        const platforms = objectRead(overrides?.platforms);
        for (const [key, value] of Object.entries(platforms ?? {})) {
            if (!PLATFORM_KEYS.has(key))
                warnings.push({
                    path: `ui.theme.overrides.platforms.${key}`,
                    message: "is not desktop, web, mobile, ios or android; no client reads it",
                });
            else choiceCheck(`ui.theme.overrides.platforms.${key}`, value);
        }
        for (const [key, value] of Object.entries(objectRead(overrides?.devices) ?? {}))
            choiceCheck(`ui.theme.overrides.devices.${key}`, value);
    }
    return { settings, problems, warnings };
}
