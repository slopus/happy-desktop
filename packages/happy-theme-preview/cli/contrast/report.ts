import {
    contrastRatio,
    hexFormat,
    hexParse,
    PANEL_DISTINCT,
    type ContrastLevel,
    type Rgb,
} from "../../src/core/contrast";
import type { Theme } from "../../src/core/themeValidate";
import type { ContrastFinding, ScreenAudit } from "./audit";

/** A failing element with its number on its screen's annotated PNG. */
export type NumberedFinding = ContrastFinding & {
    readonly number: number;
    /** `theme`: this theme caused it at the level; `base`: the base defaults have it too. */
    readonly cause: "theme" | "base";
    /** Panels: what to change so it stands off what it is on. */
    readonly fix?: string;
};

export type ScreenSummary = {
    readonly platform: string;
    readonly screen: string;
    readonly theme: string;
    readonly checked: number;
    /** At the requested level. */
    readonly themeFailures: number;
    readonly baseFailures: number;
    /** At the other level, for the record: AAA when AA was asked, and the other way round. */
    readonly aaFailures: number;
    readonly aaaFailures: number;
    readonly indistinctPanels: number;
    /** The annotated PNG, when the screen has a failure at the requested level. */
    image?: string;
    readonly numbered: readonly NumberedFinding[];
};

export const LEVEL_NAME: Record<ContrastLevel, string> = { aa: "AA", aaa: "AAA" };

/**
 * Whether the theme puts an element below `level`. AAA includes AA: an element
 * the theme puts below AA fails AAA because of the theme too, even where the
 * base fails AAA on its own.
 */
export function themeFails(finding: ContrastFinding, level: ContrastLevel): boolean {
    return level === "aa" ? finding.failedByTheme.includes("aa") : finding.failedByTheme.length > 0;
}

/** The failures at `level`, numbered on each screen: the theme's first, then the base's. */
export function screenSummaries(
    audits: readonly ScreenAudit[],
    level: ContrastLevel,
): ScreenSummary[] {
    return audits.map((audit) => {
        const byTheme = audit.findings.filter((finding) => themeFails(finding, level));
        const inBase = audit.findings.filter(
            (finding) => !themeFails(finding, level) && finding.failedInBase.includes(level),
        );
        const numbered: NumberedFinding[] = [
            ...byTheme.map((finding) => ({ ...finding, cause: "theme" as const })),
            ...inBase.map((finding) => ({ ...finding, cause: "base" as const })),
        ].map((finding, index) => ({
            ...finding,
            number: index + 1,
            ...(finding.check === "panel"
                ? { fix: panelFix(panelGroundBorrow(finding, audit.findings), audit.theme) }
                : {}),
        }));
        const failingAt = (at: ContrastLevel) =>
            audit.findings.filter((finding) => themeFails(finding, at)).length;
        return {
            platform: audit.platform,
            screen: audit.screen,
            theme: audit.theme.name,
            checked: audit.findings.length,
            themeFailures: byTheme.length,
            baseFailures: inBase.length,
            aaFailures: failingAt("aa"),
            aaaFailures: failingAt("aaa"),
            indistinctPanels: audit.findings.filter(
                (finding) => finding.check === "panel" && finding.failed.includes("aaa"),
            ).length,
            numbered,
        };
    });
}

function describe(finding: NumberedFinding, level: ContrastLevel): string {
    const minimum = finding.required[level] ?? finding.required.aaa;
    const what =
        finding.check === "text"
            ? `text "${finding.label}"${finding.large ? " (large)" : ""}`
            : finding.check === "panel"
              ? `panel ${finding.label}: ${finding.ratio < (finding.required.aa ?? 0) ? "blends into" : "indistinct from"} what it stands on`
              : `${finding.kind} ${finding.label}`;
    const paint = (names: readonly string[]) =>
        names.length > 0 ? names.join(", ") : "not from a role";
    const worse =
        finding.cause === "base" &&
        finding.baseRatio !== undefined &&
        finding.ratio < finding.baseRatio * 0.99
            ? " (this theme made it worse)"
            : "";
    const base =
        finding.baseRatio === undefined
            ? ""
            : ` · base default ${finding.baseRatio.toFixed(2)}${worse}`;
    return (
        `${finding.number}. **${what}** — ${finding.ratio.toFixed(2)} < ${minimum}${base}\n` +
        `   ${finding.foreground} on ${finding.background} · at \`${finding.path}\`\n` +
        `   ${finding.check === "text" || finding.kind === "icon" ? "ink" : "fill"}: ${paint(finding.foregroundPaint)}; ` +
        `${finding.check === "text" || finding.kind === "icon" ? "ground" : "around it"}: ${paint(finding.backgroundPaint)}` +
        (finding.fix ? `\n   fix: ${finding.fix}` : "")
    );
}

/**
 * A panel whose ground no role is recorded for (under the dock's glass, say)
 * takes the ground roles of a panel on the same screen painted the same way on
 * the same colour: the Projects card stands on what the Bots card does.
 */
function panelGroundBorrow(
    finding: ContrastFinding,
    findings: readonly ContrastFinding[],
): ContrastFinding {
    if (finding.backgroundPaint.length > 0) return finding;
    const sibling = findings.find(
        (other) =>
            other.check === "panel" &&
            other.backgroundPaint.length > 0 &&
            other.background === finding.background &&
            other.foregroundPaint.join() === finding.foregroundPaint.join(),
    );
    return sibling ? { ...finding, backgroundPaint: sibling.backgroundPaint } : finding;
}

/** A role name as the paint lists give it: `surface via Palette.groupedCard (default)` is `surface`. */
function paintRole(paint: string): string | undefined {
    if (paint.startsWith("fixed:")) return undefined;
    return paint.split(" ")[0];
}

/**
 * What to change so a panel stands off what it is on. When the card and what
 * is under it come from one role on this platform, no value of that role can
 * separate them, and the theme must leave it to the base there. Otherwise it
 * names the panel's role with a colour that gives a step of at least 1.1, moved
 * the way the base's own step goes (lighter cards on a dark floor, and the
 * existing direction when the two already differ).
 */
export function panelFix(finding: ContrastFinding, theme: Theme): string {
    const fill = finding.foregroundPaint.map(paintRole).filter(Boolean) as string[];
    const ground = finding.backgroundPaint.map(paintRole).filter(Boolean) as string[];
    const shared = fill.filter((role) => ground.includes(role));
    if (shared.length > 0) {
        const role = shared[0]!;
        return (
            `the panel and what it stands on are both painted from \`${role}\` on ${finding.platform} ` +
            `(${[...finding.foregroundPaint, ...finding.backgroundPaint].filter((paint) => paint.startsWith(role)).join("; ")}), ` +
            `so no value of \`${role}\` separates them here. ` +
            (theme.colors[role]
                ? `Leave \`${role}\` to the base on ${finding.platform}: give ${finding.platform} its own variant of the theme without it (\`ui.theme.overrides.platforms.${finding.platform}\`).`
                : `The app's role map paints both from one role; only the app can separate them.`)
        );
    }
    const role = fill.find((name) => theme.colors[name] !== undefined) ?? fill[0];
    const groundRole = ground[0];
    const panel = hexParse(finding.foreground).slice(0, 3) as unknown as Rgb;
    const under = hexParse(finding.background).slice(0, 3) as unknown as Rgb;
    const lighter =
        contrastRatio(panel, under) > 1.005
            ? luminanceOf(panel) > luminanceOf(under)
            : theme.base === "dark";
    const target: Rgb = lighter ? [255, 255, 255] : [0, 0, 0];
    let suggestion: Rgb = panel;
    for (let step = 1; step <= 100; step++) {
        const t = step / 100;
        suggestion = panel.map((value, index) =>
            Math.round(value + (target[index]! - value) * t),
        ) as unknown as Rgb;
        if (contrastRatio(suggestion, under) >= PANEL_DISTINCT) break;
    }
    const base =
        finding.baseRatio === undefined
            ? ""
            : ` (the base's own step here is ${finding.baseRatio.toFixed(2)})`;
    return (
        `make \`${role ?? "the panel's role"}\` a step ${lighter ? "lighter" : "darker"} than \`${groundRole ?? "what it stands on"}\`` +
        ` (${finding.background}): ${hexFormat(suggestion)} gives ${contrastRatio(suggestion, under).toFixed(2)}${base}. ` +
        `Or move \`${groundRole ?? "the ground"}\` the other way. Check every platform the role reaches.`
    );
}

function luminanceOf(rgb: Rgb): number {
    return contrastRatio(rgb, [0, 0, 0]);
}

export function markdownReport(
    title: string,
    summaries: readonly ScreenSummary[],
    level: ContrastLevel,
    notes: readonly string[],
): string {
    const name = LEVEL_NAME[level];
    const themeTotal = summaries.reduce((sum, screen) => sum + screen.themeFailures, 0);
    const baseTotal = summaries.reduce((sum, screen) => sum + screen.baseFailures, 0);
    const lines = [
        `# Contrast audit: ${title}`,
        "",
        themeTotal === 0
            ? `**Passes ${name}: no element fails ${name} because of this theme.**`
            : `**Fails ${name}: ${themeTotal} element${themeTotal === 1 ? "" : "s"} below ${name} because of this theme.**`,
        "",
        "| Platform | Screen | Theme | Checked | Fail AA | Fail AAA | Indistinct panels | Base defaults' own (" +
            name +
            ") |",
        "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |",
        ...summaries.map(
            (screen) =>
                `| ${screen.platform} | ${screen.screen} | ${screen.theme} | ${screen.checked} | ${screen.aaFailures} | ` +
                `${screen.aaaFailures} | ${screen.indistinctPanels} | ${screen.baseFailures} |`,
        ),
        "",
        "Fail AA and Fail AAA count the theme's failures at each level (AA includes panels that blend in, AAA the indistinct ones).",
        "",
    ];
    const section = (heading: string, cause: "theme" | "base") => {
        const screens = summaries.filter((screen) =>
            screen.numbered.some((finding) => finding.cause === cause),
        );
        if (screens.length === 0) return;
        lines.push(`## ${heading}`, "");
        for (const screen of screens) {
            lines.push(
                `### ${screen.platform} › ${screen.screen}${screen.image ? ` ([annotated](${screen.image}))` : ""}`,
                "",
            );
            for (const finding of screen.numbered.filter((candidate) => candidate.cause === cause))
                lines.push(describe(finding, level));
            lines.push("");
        }
    };
    section(`Below ${name} because of this theme`, "theme");
    if (baseTotal > 0) {
        section(`Below ${name} in the base defaults too (not this theme's doing)`, "base");
    }
    lines.push(
        "## Levels",
        "",
        "- **Text** (WCAG 1.4.3 / 1.4.6): the text's colour against the worst pixel it sits on. AA 4.5, AAA 7; large text (24 px, or 18.66 px bold) AA 3, AAA 4.5.",
        "- **Non-text** (WCAG 1.4.11): icons and glyphs against what they sit on; control boundaries (buttons, fields, switches, badges) and selected/state indicators against what is around them. AA 3. WCAG has no AAA for these: AAA here is an enhanced 4.5 of this audit's own.",
        "- **Panels**: a card, row group, header or code block against the surface it stands on, unless a divider or border at 3 separates them. Under 1.05 it blends in (the card is not there; its rows float on the floor) and fails AA; under 1.1 it is indistinct and fails AAA. Each comes with a fix: the role to move and a colour that works, or, when both sides are painted from one role on that platform, that no value of it can separate them.",
        "- `base`: the base's defaults fail the same element at the same level: the app's own problem, listed apart (with a note when this theme made it worse).",
        "- ink / fill and ground / around it: the roles (and app tokens) that painted each side; `(default)` means the theme leaves that role to its base.",
        "",
    );
    if (notes.length > 0) lines.push("## Notes", "", ...notes.map((note) => `- ${note}`), "");
    return lines.join("\n");
}

export function jsonReport(
    title: string,
    summaries: readonly ScreenSummary[],
    audits: readonly ScreenAudit[],
    level: ContrastLevel,
) {
    const strip = (finding: ContrastFinding) => ({
        platform: finding.platform,
        screen: finding.screen,
        kind: finding.kind,
        check: finding.check,
        label: finding.label,
        path: finding.path,
        text: finding.text,
        large: finding.large,
        foreground: finding.foreground,
        background: finding.background,
        ratio: Number(finding.ratio.toFixed(3)),
        required: finding.required,
        failed: finding.failed,
        failedByTheme: finding.failedByTheme,
        failedInBase: finding.failedInBase,
        baseRatio:
            finding.baseRatio === undefined ? undefined : Number(finding.baseRatio.toFixed(3)),
        separated: finding.separated,
        foregroundRoles: finding.foregroundPaint,
        backgroundRoles: finding.backgroundPaint,
        box: finding.box,
    });
    return {
        title,
        level,
        pass: summaries.every((screen) => screen.themeFailures === 0),
        screens: summaries.map(({ numbered, ...screen }) => ({
            ...screen,
            failures: numbered.map((finding) => ({
                number: finding.number,
                cause: finding.cause,
                ...strip(finding),
            })),
        })),
        /** Every element that fails at any level, numbered or not. */
        allFailing: audits.flatMap((audit) =>
            audit.findings.filter((finding) => finding.failed.length > 0).map(strip),
        ),
    };
}
