import type { CustomTheme, ThemeColorRole } from "happy-desktop-state";
import { channels } from "./colorLegible";

/**
 * The grounds and fills a theme may leave out, each a step from one it does
 * set, so a tinted theme never shows the base's grey: the ground it steps
 * from, how far a light one deepens in its own hue (multiplied by itself, so
 * pink stays pink), then the share of the theme's text over it in light and in
 * dark. A share below 0 goes the other way: to white in light, black in dark.
 * iOS and Android have the same table (happy-cluster's `docs/themes/README.md`).
 */
const TINTS = {
    surface: ["floor", 0, -0.7, 0.03],
    "groupped-background": ["panel", 0.3, 0.03, -0.1],
    "header-background": ["panel", 0, 0, 0],
    "surface-selected": ["floor", 0.6, 0.04, 0.08],
    "surface-pressed": ["floor", 0.35, 0.025, 0.05],
    "surface-high": ["panel", 0.15, 0.02, -0.25],
    "surface-highest": ["panel", 0.4, 0.04, 0.04],
    "input-background": ["panel", 0.3, 0.03, 0.07],
    divider: ["panel", 0.5, 0.06, 0.06],
    "switch-track-inactive": ["panel", 0.5, 0.12, 0.11],
    "composer-send-background": ["panel", 0.5, 0.22, 0.75],
} as const satisfies Partial<
    Record<ThemeColorRole, readonly ["floor" | "panel", number, number, number]>
>;

function tinted(ground: string, text: string, deepen: number, share: number, light: boolean) {
    const to = share < 0 ? (light ? [255, 255, 255] : [0, 0, 0]) : channels(text);
    return `#${channels(ground)
        .map((channel, index) => {
            const deep = channel + ((channel * channel) / 255 - channel) * deepen;
            return Math.round(deep + (to[index]! - deep) * Math.abs(share))
                .toString(16)
                .padStart(2, "0");
        })
        .join("")}`;
}

/** What `colors` leaves out and takes from its own grounds; nothing where it sets neither ground. */
export function themeTints(
    colors: CustomTheme["colors"],
    light: boolean,
): Partial<Record<ThemeColorRole, string>> {
    const tints: Partial<Record<ThemeColorRole, string>> = {};
    if (!colors["input-text"] && colors.text) tints["input-text"] = colors.text;
    const set = colors.surface ?? colors["groupped-background"];
    if (!set) return tints;
    const text = colors.text ?? (light ? "#000000" : "#ffffff");
    const step = (role: keyof typeof TINTS, ground: string) => {
        const [, deepen, inLight, inDark] = TINTS[role];
        return tinted(ground, text, light ? deepen : 0, light ? inLight : inDark, light);
    };
    const panel = colors.surface ?? step("surface", set);
    const floor = colors["groupped-background"] ?? step("groupped-background", set);
    for (const role of Object.keys(TINTS) as (keyof typeof TINTS)[])
        if (!colors[role]) tints[role] = step(role, TINTS[role][0] === "floor" ? floor : panel);
    return tints;
}
