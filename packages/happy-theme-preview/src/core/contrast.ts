import { paletteResolve } from "./palette";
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
    ["User bubble text", "user-message-text", "user-message-background", TEXT],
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

export function desktopContrast(theme: Theme): PanelContrast {
    const palette = paletteResolve(theme);
    const floor = flatten(palette["groupped-background"], theme.base === "dark" ? BLACK : WHITE);
    return {
        panel: "desktop",
        pairs: DESKTOP_PAIRS.map(([label, fg, bg, minimum]) =>
            pairMeasure(label, palette[fg], palette[bg], fg, bg, minimum, floor),
        ),
    };
}

export function phoneContrast(theme: Theme, map: ThemeMap): PanelContrast {
    const colors = mockupColors(theme, map);
    const floor = flatten(colors.floor.color, theme.base === "dark" ? BLACK : WHITE);
    const name = (element: MockupElement) => `${element} (${colors[element].role})`;
    return {
        panel: map.platform,
        pairs: PHONE_PAIRS.map(([label, fg, bg, minimum]) =>
            pairMeasure(
                label,
                colors[fg].color,
                colors[bg].color,
                name(fg),
                name(bg),
                minimum,
                floor,
            ),
        ),
    };
}

function pairMeasure(
    label: string,
    foreground: string,
    background: string,
    foregroundName: string,
    backgroundName: string,
    minimum: number,
    floor: Rgb,
): ContrastPair {
    const under = flatten(background, floor);
    const over = flatten(foreground, under);
    const ratio = contrastRatio(over, under);
    return {
        label,
        foreground,
        background,
        foregroundName,
        backgroundName,
        ratio,
        minimum,
        pass: ratio >= minimum,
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
    panels: readonly { contrast: PanelContrast; title: string }[],
): string {
    const lines: string[] = ["# Theme contrast report", ""];
    const failures = panels.flatMap((panel) =>
        panel.contrast.pairs.filter((pair) => !pair.pass).map((pair) => ({ panel, pair })),
    );
    lines.push(
        failures.length === 0
            ? "**All pairs pass.**"
            : `**${failures.length} pair${failures.length === 1 ? "" : "s"} below the minimum:**`,
        "",
    );
    for (const { panel, pair } of failures)
        lines.push(
            `- FAIL ${panel.contrast.panel}: ${pair.label}: ${pair.ratio.toFixed(2)} < ${pair.minimum} ` +
                `(\`${pair.foregroundName}\` ${pair.foreground} on \`${pair.backgroundName}\` ${pair.background})`,
        );
    if (failures.length > 0) lines.push("");
    lines.push(
        "Minimums: 4.5 for reading text (WCAG AA), 3 for quiet text (placeholders, comments, section titles, line numbers) and controls.",
        "",
    );
    for (const panel of panels) {
        lines.push(
            `## ${panel.title}`,
            "",
            "| | Pair | Ratio | Min | Foreground | Background |",
            "|---|---|---|---|---|---|",
        );
        for (const pair of panel.contrast.pairs)
            lines.push(
                `| ${pair.pass ? "pass" : "**FAIL**"} | ${pair.label} | ${pair.ratio.toFixed(2)} | ${pair.minimum} | ` +
                    `\`${pair.foregroundName}\` ${pair.foreground} | \`${pair.backgroundName}\` ${pair.background} |`,
            );
        lines.push("");
    }
    return lines.join("\n");
}
