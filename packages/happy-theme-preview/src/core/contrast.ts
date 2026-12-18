import { paletteResolve, themeBuiltIn } from "./palette";
import { mockupColors, type MockupElement, type ThemeMap } from "./themeMap";
import type { Theme } from "./themeValidate";

/**
 * WCAG 2 contrast of the text-on-surface pairs each app actually paints. A
 * translucent surface is laid over the panel's floor, and translucent text
 * over its surface, before measuring, as the screen would show them.
 *
 * Thresholds: 4.5 for reading text (WCAG AA), 3 for quiet text that is not
 * read as content (placeholders, comments, section titles, line numbers) and
 * for controls (WCAG 1.4.11 non-text contrast).
 */
export type ContrastPair = {
    readonly label: string;
    readonly foreground: string;
    readonly background: string;
    /** The role or element names, for the report. */
    readonly foregroundName: string;
    readonly backgroundName: string;
    readonly ratio: number;
    readonly minimum: number;
    readonly pass: boolean;
    /** The same pair under the base's defaults (a theme with no colours). */
    readonly baseRatio: number;
    /**
     * `fail` only for a problem the theme caused. A pair that is already below
     * its minimum in the base's defaults, and that the theme did not make worse,
     * is `base`: the app's own default, not this theme's doing.
     */
    readonly status: "pass" | "fail" | "base";
};

export type PanelContrast = {
    readonly panel: "desktop" | "ios" | "android";
    readonly pairs: readonly ContrastPair[];
};

const TEXT = 4.5;
const QUIET = 3;

type PairSpec<Name extends string> = readonly [
    label: string,
    foreground: Name,
    background: Name,
    minimum: number,
];

const DESKTOP_PAIRS: readonly PairSpec<string>[] = [
    ["Main text on surface", "text", "surface", TEXT],
    ["Agent message on surface", "agent-message-text", "surface", TEXT],
    ["Secondary text on surface", "text-secondary", "surface", TEXT],
    ["Text on the floor (sidebar)", "text", "groupped-background", TEXT],
    ["Secondary text on the floor", "text-secondary", "groupped-background", TEXT],
    ["Section title on the floor", "groupped-section-title", "groupped-background", QUIET],
    ["Selected row text", "text", "surface-selected", TEXT],
    ["Accent link on surface", "text-link", "surface", TEXT],
    ["Accent on the floor", "text-link", "groupped-background", QUIET],
    ["Header text on header", "header-tint", "header-background", TEXT],
    ["Own bubble text", "own-bubble-text", "own-bubble-background", TEXT],
    ["Composer text", "input-text", "input-background", TEXT],
    ["Composer placeholder", "input-placeholder", "input-background", QUIET],
    ["Send arrow on send button", "composer-send-icon", "composer-send-background", QUIET],
    ["Primary button label", "button-primary-tint", "button-primary-background", TEXT],
    ["Primary button against surface", "button-primary-background", "surface", QUIET],
    ["Secondary button label", "button-secondary-tint", "surface-high", TEXT],
    ["Destructive text on surface", "text-destructive", "surface", TEXT],
    ["Code keyword on code block", "code-keyword", "surface-high", TEXT],
    ["Code string on code block", "code-string", "surface-high", TEXT],
    ["Code comment on code block", "code-comment", "surface-high", QUIET],
    ["Diff context text", "diff-context-text", "diff-context-bg", TEXT],
    ["Diff added text", "diff-added-text", "diff-added-bg", TEXT],
    ["Diff removed text", "diff-removed-text", "diff-removed-bg", TEXT],
    ["Diff hunk header", "diff-hunk-header-text", "diff-hunk-header-bg", TEXT],
    ["Diff line numbers", "diff-line-number-text", "diff-line-number-bg", QUIET],
    ["Terminal output", "terminal-stdout", "terminal-background", TEXT],
    ["Switch on against surface", "switch-track-active", "surface", QUIET],
];

const PHONE_PAIRS: readonly PairSpec<MockupElement>[] = [
    ["Row text on the floor", "rowText", "floor", TEXT],
    ["Open row text on its fill", "rowTextActive", "rowSelected", TEXT],
    ["Section title on the floor", "sectionTitle", "floor", QUIET],
    ["Accent on the floor", "accent", "floor", QUIET],
    ["Header text on header", "headerTint", "headerBackground", TEXT],
    ["Agent message on chat", "agentText", "chatGround", TEXT],
    ["Agent event on chat", "agentEvent", "chatGround", QUIET],
    ["User bubble text", "userText", "userBubble", TEXT],
    ["Accent link on chat", "accent", "chatGround", TEXT],
    ["Composer text", "composerText", "composerFill", TEXT],
    ["Composer placeholder", "composerPlaceholder", "composerFill", QUIET],
    ["Send arrow on send button", "sendIcon", "sendFill", QUIET],
    ["Primary button label", "primaryInk", "primaryFill", TEXT],
    ["Primary button against chat", "primaryFill", "chatGround", QUIET],
    ["Code text on code block", "syntaxDefault", "codeGround", TEXT],
    ["Code keyword on code block", "syntaxKeyword", "codeGround", TEXT],
    ["Code comment on code block", "syntaxComment", "codeGround", QUIET],
    ["Diff added text", "diffAddedText", "diffAddedBg", TEXT],
    ["Diff removed text", "diffRemovedText", "diffRemovedBg", TEXT],
    ["Diff context text", "diffContextText", "diffContextBg", TEXT],
    ["Settings row title on card", "settingsText", "settingsCard", TEXT],
    ["Settings value on card", "settingsSecondary", "settingsCard", TEXT],
    ["Destructive row on card", "destructive", "settingsCard", TEXT],
    ["Switch on against card", "switchOn", "settingsCard", QUIET],
];

/** Desktop's own chat bubble when the theme leaves it alone (`--happy-messaging-own-*`). */
export const DESKTOP_OWN_BUBBLE = { background: "#006ee6", text: "#ffffff" } as const;

/**
 * Every colour Desktop paints, by role, plus its own bubble: the messaging
 * colours, which follow `user-message-background` and `user-message-text`
 * only when the theme sets them (happy-desktop-ui `ThemeScope`).
 */
export function desktopColors(theme: Theme): Readonly<Record<string, string>> {
    return {
        ...paletteResolve(theme),
        "own-bubble-background":
            theme.colors["user-message-background"] ?? DESKTOP_OWN_BUBBLE.background,
        "own-bubble-text": theme.colors["user-message-text"] ?? DESKTOP_OWN_BUBBLE.text,
    };
}

export function desktopContrast(theme: Theme): PanelContrast {
    const measure = (candidate: Theme) => {
        const colors = desktopColors(candidate);
        const floor = flatten(
            colors["groupped-background"]!,
            candidate.base === "dark" ? BLACK : WHITE,
        );
        return DESKTOP_PAIRS.map(([, fg, bg]) => ({
            foreground: colors[fg]!,
            background: colors[bg]!,
            ratio: ratioOn(colors[fg]!, colors[bg]!, floor),
        }));
    };
    const base = measure(themeBuiltIn(theme.base));
    return {
        panel: "desktop",
        pairs: measure(theme).map((measured, index) => {
            const [label, fg, bg, minimum] = DESKTOP_PAIRS[index]!;
            return pairBuild(label, measured, fg, bg, minimum, base[index]!.ratio);
        }),
    };
}

export function phoneContrast(theme: Theme, map: ThemeMap): PanelContrast {
    const measure = (candidate: Theme) => {
        const colors = mockupColors(candidate, map);
        const floor = flatten(colors.floor.color, candidate.base === "dark" ? BLACK : WHITE);
        return PHONE_PAIRS.map(([, fg, bg]) => ({
            foreground: colors[fg].color,
            background: colors[bg].color,
            ratio: ratioOn(colors[fg].color, colors[bg].color, floor),
        }));
    };
    const colors = mockupColors(theme, map);
    const name = (element: MockupElement) => `${element} (${colors[element].role})`;
    const base = measure(themeBuiltIn(theme.base));
    return {
        panel: map.platform,
        pairs: measure(theme).map((measured, index) => {
            const [label, fg, bg, minimum] = PHONE_PAIRS[index]!;
            return pairBuild(label, measured, name(fg), name(bg), minimum, base[index]!.ratio);
        }),
    };
}

function ratioOn(foreground: string, background: string, floor: Rgb): number {
    const under = flatten(background, floor);
    return contrastRatio(flatten(foreground, under), under);
}

function pairBuild(
    label: string,
    measured: { foreground: string; background: string; ratio: number },
    foregroundName: string,
    backgroundName: string,
    minimum: number,
    baseRatio: number,
): ContrastPair {
    const pass = measured.ratio >= minimum;
    // Rounded to the report's two places, so an untouched pair always matches its base.
    const notWorse = Math.round(measured.ratio * 100) >= Math.round(baseRatio * 100);
    return {
        label,
        ...measured,
        foregroundName,
        backgroundName,
        minimum,
        pass,
        baseRatio,
        status: pass ? "pass" : baseRatio < minimum && notWorse ? "base" : "fail",
    };
}

type Rgb = readonly [number, number, number];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa` as red, green, blue and alpha 0–1. */
export function hexParse(hex: string): readonly [number, number, number, number] {
    let digits = hex.slice(1);
    if (digits.length <= 4) digits = [...digits].map((digit) => digit + digit).join("");
    const channel = (index: number) => Number.parseInt(digits.slice(index * 2, index * 2 + 2), 16);
    return [channel(0), channel(1), channel(2), digits.length === 8 ? channel(3) / 255 : 1];
}

function flatten(hex: string, under: Rgb): Rgb {
    const [red, green, blue, alpha] = hexParse(hex);
    return [
        red * alpha + under[0] * (1 - alpha),
        green * alpha + under[1] * (1 - alpha),
        blue * alpha + under[2] * (1 - alpha),
    ];
}

function luminance(rgb: Rgb): number {
    const linear = rgb.map((value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

export function contrastRatio(a: Rgb, b: Rgb): number {
    const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
        number,
        number,
    ];
    return (lighter + 0.05) / (darker + 0.05);
}

/** The Markdown report written next to the PNG. */
export function contrastReport(
    panels: readonly { contrast: PanelContrast; title: string; untokened?: readonly string[] }[],
): string {
    const lines: string[] = ["# Theme contrast report", ""];
    const pick = (status: ContrastPair["status"]) =>
        panels.flatMap((panel) =>
            panel.contrast.pairs
                .filter((pair) => pair.status === status)
                .map((pair) => ({ panel, pair })),
        );
    const failures = pick("fail");
    const base = pick("base");
    const describe = ({ panel, pair }: (typeof failures)[number]) =>
        `${panel.contrast.panel}: ${pair.label}: ${pair.ratio.toFixed(2)} < ${pair.minimum} ` +
        `(\`${pair.foregroundName}\` ${pair.foreground} on \`${pair.backgroundName}\` ${pair.background})`;
    lines.push(
        failures.length === 0
            ? "**This theme causes no contrast failures.**"
            : `**${failures.length} pair${failures.length === 1 ? "" : "s"} below the minimum because of this theme:**`,
        "",
    );
    for (const failure of failures)
        lines.push(
            `- FAIL ${describe(failure)} (base default ${failure.pair.baseRatio.toFixed(2)})`,
        );
    if (failures.length > 0) lines.push("");
    if (base.length > 0) {
        lines.push(
            `${base.length} pair${base.length === 1 ? " is" : "s are"} already below the minimum in the base's own defaults, and this theme does not make ${base.length === 1 ? "it" : "them"} worse. Not your theme's doing; fix only if you want to:`,
            "",
            ...base.map((entry) => `- base ${describe(entry)}`),
            "",
        );
    }
    lines.push(
        "Minimums: 4.5 for reading text (WCAG AA), 3 for quiet text (placeholders, comments, section titles, line numbers) and controls.",
        "`base` marks a pair that fails the same way with no theme at all.",
        "",
    );
    for (const panel of panels) {
        lines.push(
            `## ${panel.title}`,
            "",
            "| | Pair | Ratio | Base | Min | Foreground | Background |",
            "|---|---|---|---|---|---|---|",
        );
        for (const pair of panel.contrast.pairs)
            lines.push(
                `| ${pair.status === "fail" ? "**FAIL**" : pair.status} | ${pair.label} | ${pair.ratio.toFixed(2)} | ${pair.baseRatio.toFixed(2)} | ${pair.minimum} | ` +
                    `\`${pair.foregroundName}\` ${pair.foreground} | \`${pair.backgroundName}\` ${pair.background} |`,
            );
        lines.push("");
        if (panel.untokened && panel.untokened.length > 0)
            lines.push(
                `Drawn from the role because the app has no token for it yet: ${panel.untokened.map((role) => `\`${role}\``).join(", ")}.`,
                "",
            );
    }
    return lines.join("\n");
}
