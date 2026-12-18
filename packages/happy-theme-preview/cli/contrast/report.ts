import type { ContrastLevel } from "../../src/core/contrast";
import type { ContrastFinding, ScreenAudit } from "./audit";

/** A failing element with its number on its screen's annotated PNG. */
export type NumberedFinding = ContrastFinding & {
    readonly number: number;
    /** `theme`: this theme caused it at the level; `base`: the base defaults have it too. */
    readonly cause: "theme" | "base";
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
        ].map((finding, index) => ({ ...finding, number: index + 1 }));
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
              ? `panel ${finding.label}: indistinct from its parent surface`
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
        `${finding.check === "text" || finding.kind === "icon" ? "ground" : "around it"}: ${paint(finding.backgroundPaint)}`
    );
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
        "Fail AA and Fail AAA count the theme's failures at each level (AAA includes the indistinct panels).",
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
        "- **Panels**: WCAG asks nothing of surfaces. A panel under 1.1 against its parent surface, with no divider or border at 3 between them, is reported as indistinct and counted under AAA only.",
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
