import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import type { ContrastLevel } from "../../src/core/contrast";
import type { PreviewInput } from "../../src/core/previewInput";
import { callerRoot } from "../request";
import { contrastAudit } from "./audit";
import {
    jsonReport,
    LEVEL_NAME,
    markdownReport,
    screenSummaries,
    type ScreenSummary,
} from "./report";
import type { ContrastPlatform, RenderSession } from "./session";

export type ContrastRun = {
    readonly summaries: readonly ScreenSummary[];
    readonly markdownPath: string;
    readonly jsonPath: string;
    /** Elements below the level because of the theme. */
    readonly themeFailures: number;
};

/**
 * Audits every screen, writes the Markdown and JSON reports and one annotated
 * PNG per screen with a failure at `level` into `outDir`.
 */
export async function contrastRun(options: {
    session: RenderSession;
    input: PreviewInput;
    platforms: readonly ContrastPlatform[];
    level: ContrastLevel;
    outDir: string;
    /** Also write the JSON report here. */
    jsonPath?: string;
    markdownPath?: string;
}): Promise<ContrastRun> {
    const { session, input, level, outDir } = options;
    mkdirSync(outDir, { recursive: true });
    const audits = await contrastAudit(session, input, options.platforms, (platform, screen) =>
        process.stderr.write(`  measuring ${platform} ${screen}…\n`),
    );
    const summaries = screenSummaries(audits, level);
    const markdownPath = options.markdownPath ?? resolve(outDir, "report.md");
    const jsonPath = options.jsonPath ?? resolve(outDir, "report.json");
    for (const [index, summary] of summaries.entries()) {
        if (summary.numbered.length === 0) continue;
        const audit = audits[index]!;
        const png = await session.annotate(
            audit.png,
            audit.scale,
            summary.numbered.map((finding) => ({
                number: finding.number,
                box: finding.box,
                tone: finding.cause,
            })),
        );
        const file = resolve(outDir, `${summary.platform}-${summary.screen}.png`);
        writeFileSync(file, png);
        summary.image = relative(dirname(markdownPath), file);
    }
    const title = `${themesTitle(input, options.platforms)} at ${LEVEL_NAME[level]}`;
    writeFileSync(markdownPath, markdownReport(title, summaries, level, input.notes));
    writeFileSync(
        jsonPath,
        `${JSON.stringify(jsonReport(title, summaries, audits, level), null, 2)}\n`,
    );
    return {
        summaries,
        markdownPath,
        jsonPath,
        themeFailures: summaries.reduce((sum, screen) => sum + screen.themeFailures, 0),
    };
}

function themesTitle(input: PreviewInput, platforms: readonly ContrastPlatform[]): string {
    const names = [...new Set(platforms.map((platform) => input.panels[platform].theme.name))];
    return names.join(" / ");
}

/** The console summary: each screen's counts, then every failure the theme caused. */
export function contrastPrint(run: ContrastRun, level: ContrastLevel) {
    const show = (path: string) => relative(callerRoot, path);
    const name = LEVEL_NAME[level];
    console.log(`Contrast (${name}): ${show(run.markdownPath)}, ${show(run.jsonPath)}`);
    for (const screen of run.summaries) {
        console.log(
            `  ${`${screen.platform} ${screen.screen}`.padEnd(22)} ${screen.themeFailures} below ${name} from the theme` +
                ` · AA ${screen.aaFailures} · AAA ${screen.aaaFailures} (indistinct panels ${screen.indistinctPanels})` +
                ` · base's own ${screen.baseFailures} · ${screen.checked} checked`,
        );
        for (const finding of screen.numbered.filter((candidate) => candidate.cause === "theme"))
            console.log(
                `    ${String(finding.number).padStart(2)} ${finding.kind} ${JSON.stringify(finding.label)}: ` +
                    `${finding.ratio.toFixed(2)} < ${finding.required[level] ?? finding.required.aaa} ` +
                    `(${finding.foreground} on ${finding.background}; ${finding.foregroundPaint.join(", ") || "fixed"})` +
                    (finding.fix ? `\n       fix: ${finding.fix}` : ""),
            );
    }
    const images = run.summaries.filter((screen) => screen.image);
    if (images.length > 0)
        console.log(
            `  annotated: ${images.map((screen) => show(resolve(dirname(run.markdownPath), screen.image!))).join(", ")}`,
        );
}
