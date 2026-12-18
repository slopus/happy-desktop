import { themeBuiltIn } from "./palette";
import type { ThemeBase } from "./roles";
import { themeResolve, themeSettingsRead, type ThemePlatform } from "./themeResolve";
import type { ThemeMap } from "./themeMap";
import { themeProblemFormat, themeValidate, type Theme } from "./themeValidate";

/** What the preview page renders: one resolved theme per panel, and the phone maps. */
export type PanelId = "desktop" | "ios" | "android";
export const PANEL_IDS: readonly PanelId[] = ["desktop", "ios", "android"];

export type PanelInput = {
    readonly theme: Theme;
    /** What the panel shows, as a `ui.theme` value or a file. */
    readonly choice: string;
    /** The level that decided it: a settings level, a file flag or `--base`. */
    readonly level: string;
};

export type PreviewInput = {
    readonly panels: Readonly<Record<PanelId, PanelInput>>;
    readonly maps: { readonly ios: ThemeMap; readonly android: ThemeMap };
    /** Warnings worth showing beside the frame. */
    readonly notes: readonly string[];
};

/** A JSON document and where it came from. */
export type PreviewSource = { readonly document: unknown; readonly source: string };

export type PreviewRequest = {
    readonly theme?: PreviewSource;
    readonly base?: ThemeBase;
    readonly settings?: PreviewSource;
    readonly panels?: Partial<Record<PanelId, PreviewSource>>;
    /** What a "system" choice is drawn as; light unless asked. */
    readonly system?: ThemeBase;
    readonly maps: { readonly ios: ThemeMap; readonly android: ThemeMap };
};

export type PreviewBuild =
    | { readonly ok: true; readonly input: PreviewInput }
    | { readonly ok: false; readonly problems: readonly string[] };

/**
 * Decides each panel's theme. A panel's own file wins; else the settings
 * snapshot resolved for that platform; else the positional theme; else the
 * `--base` defaults. Every theme is validated as the server would, and any
 * problem fails the whole build.
 */
export function previewBuild(request: PreviewRequest): PreviewBuild {
    const problems: string[] = [];
    const notes: string[] = [...request.maps.ios.issues, ...request.maps.android.issues];
    const system = request.system ?? "light";
    const fileTheme = (source: PreviewSource): Theme | undefined => {
        const validation = themeValidate(source.document);
        if (!validation.ok) {
            problems.push(
                ...validation.problems.map(
                    (problem) => `${source.source}: ${themeProblemFormat(problem)}`,
                ),
            );
            return undefined;
        }
        notes.push(
            ...validation.warnings.map(
                (problem) => `${source.source}: ${themeProblemFormat(problem)}`,
            ),
        );
        return validation.theme;
    };

    const shared = request.theme ? fileTheme(request.theme) : undefined;
    const settings = request.settings ? themeSettingsRead(request.settings.document) : undefined;
    if (settings && request.settings) {
        problems.push(
            ...settings.problems.map(
                (problem) => `${request.settings!.source}: ${themeProblemFormat(problem)}`,
            ),
        );
        notes.push(
            ...settings.warnings.map(
                (problem) => `${request.settings!.source}: ${themeProblemFormat(problem)}`,
            ),
        );
    }

    const panels = {} as Record<PanelId, PanelInput>;
    for (const panel of PANEL_IDS) {
        const own = request.panels?.[panel];
        if (own) {
            const theme = fileTheme(own);
            if (theme)
                panels[panel] = {
                    theme,
                    choice: `custom:${theme.id}`,
                    level: `--${panel} ${own.source}`,
                };
            continue;
        }
        if (settings) {
            const resolution = themeResolve(settings.settings, panel satisfies ThemePlatform);
            for (const skip of resolution.skipped)
                notes.push(`${panel}: skipped ${skip.label}: ${skip.reason}`);
            const theme =
                resolution.theme ??
                (resolution.choice === "system"
                    ? { ...themeBuiltIn(system), name: `System (shown ${system})` }
                    : themeBuiltIn(resolution.choice === "dark" ? "dark" : "light"));
            panels[panel] = { theme, choice: resolution.choice, level: resolution.level.label };
            continue;
        }
        if (request.theme) {
            if (shared)
                panels[panel] = {
                    theme: shared,
                    choice: `custom:${shared.id}`,
                    level: `theme ${request.theme.source}`,
                };
            continue;
        }
        if (request.base) {
            panels[panel] = {
                theme: themeBuiltIn(request.base),
                choice: request.base,
                level: `--base ${request.base} (defaults)`,
            };
            continue;
        }
        problems.push(
            `${panel}: no theme; give a theme file, --${panel}, --settings or --base light|dark`,
        );
    }
    if (problems.length > 0) return { ok: false, problems };
    return { ok: true, input: { panels, maps: request.maps, notes } };
}
