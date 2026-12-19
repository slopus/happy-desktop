/**
 * WCAG 2 contrast: relative luminance, the ratio, compositing a translucent
 * colour over what is under it, and the minimum each kind of element needs at
 * each level.
 *
 * - Text (1.4.3 AA, 1.4.6 AAA): 4.5 and 7, or 3 and 4.5 for large text (at
 *   least 24 px, or 18.66 px at weight 700 or more).
 * - Non-text (1.4.11): icons, control boundaries and state indicators need 3
 *   against what is next to them. WCAG has no AAA here; the audit's AAA asks
 *   4.5, an "enhanced" level of its own.
 * - Panels: WCAG does not ask surfaces to contrast, but a card painted the
 *   colour of what it stands on is not there at all: its rows float on the
 *   floor. A panel under 1.05 against its parent surface, with no divider or
 *   border at 3 between them, blends into it and fails AA; under 1.1 it is
 *   "indistinct" and fails AAA. The apps' own steps are about 1.08 to 1.2.
 */
export type Rgb = readonly [number, number, number];
/** Red, green and blue 0–255, alpha 0–1. */
export type Rgba = readonly [number, number, number, number];

export type ContrastLevel = "aa" | "aaa";
export const CONTRAST_LEVELS: readonly ContrastLevel[] = ["aa", "aaa"];

/** What an element is checked as. */
export type ContrastCheck = "text" | "non-text" | "panel";

/** The minimum at each level; `null` where the level asks nothing. */
export type ContrastRequirement = { readonly aa: number | null; readonly aaa: number };

export const TEXT_AA = 4.5;
export const TEXT_AAA = 7;
export const LARGE_TEXT_AA = 3;
export const LARGE_TEXT_AAA = 4.5;
export const NON_TEXT_AA = 3;
/** Not WCAG: the audit's own stricter level for non-text, reported as AAA. */
export const NON_TEXT_ENHANCED = 4.5;
/** A panel under this against its parent surface blends into it (AA). */
export const PANEL_VISIBLE = 1.05;
/** A panel under this against its parent surface is indistinct (AAA). */
export const PANEL_DISTINCT = 1.1;
/** A divider or border at least this strong separates two surfaces. */
export const SEPARATOR = 3;

/** WCAG's large text: 18 pt (24 CSS px), or 14 pt (18.66 px) bold. */
export function textLarge(size: number, weight: number): boolean {
    return size >= 24 || (size >= 18.66 && weight >= 700);
}

export function contrastRequirement(check: ContrastCheck, large = false): ContrastRequirement {
    if (check === "text")
        return large ? { aa: LARGE_TEXT_AA, aaa: LARGE_TEXT_AAA } : { aa: TEXT_AA, aaa: TEXT_AAA };
    if (check === "non-text") return { aa: NON_TEXT_AA, aaa: NON_TEXT_ENHANCED };
    return { aa: PANEL_VISIBLE, aaa: PANEL_DISTINCT };
}

/** The levels a ratio falls short of. */
export function levelsFailed(ratio: number, required: ContrastRequirement): ContrastLevel[] {
    return CONTRAST_LEVELS.filter((level) => {
        const minimum = required[level];
        return minimum !== null && ratio < minimum;
    });
}

/** `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa` as red, green, blue and alpha 0–1. */
export function hexParse(hex: string): Rgba {
    let digits = hex.slice(1);
    if (digits.length <= 4) digits = [...digits].map((digit) => digit + digit).join("");
    const channel = (index: number) => Number.parseInt(digits.slice(index * 2, index * 2 + 2), 16);
    return [channel(0), channel(1), channel(2), digits.length === 8 ? channel(3) / 255 : 1];
}

export function hexFormat(color: Rgb | Rgba): string {
    const hex = (value: number) =>
        Math.round(Math.min(255, Math.max(0, value)))
            .toString(16)
            .padStart(2, "0");
    const alpha = color.length === 4 && color[3] < 0.999 ? hex(color[3] * 255) : "";
    return `#${hex(color[0])}${hex(color[1])}${hex(color[2])}${alpha}`;
}

/** `color` laid over the opaque `under`. */
export function composite(color: Rgba, under: Rgb): Rgb {
    const alpha = color[3];
    return [
        color[0] * alpha + under[0] * (1 - alpha),
        color[1] * alpha + under[1] * (1 - alpha),
        color[2] * alpha + under[2] * (1 - alpha),
    ];
}

const LINEAR = Array.from({ length: 256 }, (_, value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
});

function linear(value: number): number {
    const rounded = Math.round(value);
    if (rounded === value && rounded >= 0 && rounded <= 255) return LINEAR[rounded]!;
    const channel = Math.min(255, Math.max(0, value)) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

export function luminance(rgb: Rgb | Rgba): number {
    return 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
}

export function contrastRatio(a: Rgb | Rgba, b: Rgb | Rgba): number {
    const first = luminance(a);
    const second = luminance(b);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}
