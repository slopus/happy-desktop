import { THEME_ROLES, type ThemeBase } from "./roles";
import type { Theme } from "./themeValidate";

/** Every role's colour under one theme: the theme's own, else its base's default. */
export type Palette = Readonly<Record<string, string>>;

export function paletteResolve(theme: Theme): Palette {
    const palette: Record<string, string> = {};
    for (const entry of THEME_ROLES)
        palette[entry.role] = theme.colors[entry.role] ?? entry[theme.base];
    return palette;
}

/** The built-in Light or Dark appearance as a theme with no colours of its own. */
export function themeBuiltIn(base: ThemeBase): Theme {
    return { id: base, name: base === "light" ? "Light" : "Dark", base, colors: {} };
}
