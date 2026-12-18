import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { auditScreen, type AuditElement, type AuditResult } from "../../src/core/audit";
import type { ContrastLevel } from "../../src/core/contrast";
import { themeBuiltIn } from "../../src/core/palette";
import { previewBuild, type PreviewRequest } from "../../src/core/previewInput";
import { themeMapRead } from "../../src/core/themeMap";
import { themeValidate, type Theme } from "../../src/core/themeValidate";
import { callerRoot, packageRoot } from "../request";
import { compareToBase, raster, type ScreenAudit } from "./audit";
import { androidElements } from "./nativeAndroid";
import { iosDump, iosElements } from "./nativeIos";
import { jsonReport, LEVEL_NAME, markdownReport, screenSummaries } from "./report";
import { renderSession, SCREENS, type RenderSession } from "./session";

/**
 * `contrast --references ios|android`: the same audit on the apps' own
 * screenshots (`references/<platform>/`), with the elements read from their
 * view and layout dumps and the ink and ground read from the pixels. Each
 * screen under a library theme is compared with the same screen in its base,
 * as the harness audit is.
 *
 * Then the harness audits the same screens under the same themes, and the two
 * are held side by side: every element both find (text by its words, the
 * rest by kind and place) must fail the same levels, or measure within 7% of
 * each other where it sits on a level's edge. Exits 1 when they
 * disagree anywhere, so the harness's verdicts stay the apps'.
 */
/**
 * How far the app's pixels and the harness may measure one element apart and
 * still agree when it sits on a level's edge: the screenshot's anti-aliasing
 * and the replica's glass are not the same to the last pixel.
 */
const TOLERANCE = 0.07;

type NativeReference = {
    readonly name: string;
    readonly png: string;
    readonly screen: string;
    /** `light`, `dark`, or the library theme's id. */
    readonly themeKey: string;
    readonly theme: Theme;
    readonly request: PreviewRequest;
    readonly elements: AuditElement[];
};

const maps = () => ({
    ios: themeMapRead(readJson("maps/theme-map.ios.json"), "ios", "maps/theme-map.ios.json"),
    android: themeMapRead(
        readJson("maps/theme-map.android.json"),
        "android",
        "maps/theme-map.android.json",
    ),
});

function readJson(path: string): unknown {
    return JSON.parse(readFileSync(resolve(packageRoot, path), "utf8"));
}

function libraryTheme(path: string): Theme {
    const validation = themeValidate(readJson(path));
    if (!validation.ok) throw new Error(`${path} is not a valid theme`);
    return validation.theme;
}

function iosReferences(): NativeReference[] {
    const manifest = readJson("references/ios/references.json") as {
        customTheme: { source: string };
        screens: { file: string; screen: string; theme: string }[];
    };
    const customPath = `references/themes/${manifest.customTheme.source.split("/").at(-1)}`;
    return manifest.screens.map((entry) => {
        const base = entry.theme === "light" || entry.theme === "dark";
        const theme = base
            ? themeBuiltIn(entry.theme as "light" | "dark")
            : libraryTheme(customPath);
        const dump = iosDump(entry.screen, entry.theme);
        if (!dump) throw new Error(`no view dump for ${entry.file}`);
        return {
            name: entry.file.replace(/\.png$/u, ""),
            png: resolve(packageRoot, "references/ios", entry.file),
            screen: entry.screen,
            themeKey: entry.theme,
            theme,
            request: base
                ? { base: entry.theme as "light" | "dark", maps: maps() }
                : { theme: { document: readJson(customPath), source: customPath }, maps: maps() },
            elements: iosElements(
                dump.root,
                dump.ownTheme,
                entry.screen === "appearance" && !base ? theme.name : undefined,
            ),
        };
    });
}

function androidReferences(): NativeReference[] {
    const manifest = readJson("references/android/references.json") as {
        references: {
            file: string;
            screen: string;
            theme: { base?: "light" | "dark"; file?: string };
        }[];
    };
    return manifest.references.map((entry) => {
        const theme = entry.theme.file
            ? libraryTheme(entry.theme.file)
            : themeBuiltIn(entry.theme.base!);
        const themeKey = entry.theme.file ? theme.id : entry.theme.base!;
        return {
            name: entry.file.replace(/\.png$/u, ""),
            png: resolve(packageRoot, "references/android", entry.file),
            screen: entry.screen,
            themeKey,
            theme,
            request: entry.theme.file
                ? {
                      theme: { document: readJson(entry.theme.file), source: entry.theme.file },
                      maps: maps(),
                  }
                : { base: entry.theme.base, maps: maps() },
            elements: androidElements(entry.screen, themeKey),
        };
    });
}

export async function nativeRun(
    platform: "ios" | "android",
    level: ContrastLevel,
    outDirOption: string | undefined,
): Promise<number> {
    const references = platform === "ios" ? iosReferences() : androidReferences();
    const outDir =
        outDirOption ?? resolve(packageRoot, `../../.context/contrast/references-${platform}`);
    mkdirSync(outDir, { recursive: true });
    const measured = new Map<string, AuditResult[]>();
    for (const reference of references)
        measured.set(
            reference.name,
            auditScreen(reference.elements, raster(readFileSync(reference.png), 3)),
        );

    const audits: ScreenAudit[] = references.map((reference) => {
        const builtIn = Object.keys(reference.theme.colors).length === 0;
        const base = builtIn
            ? undefined
            : references.find(
                  (candidate) =>
                      candidate.screen === reference.screen &&
                      candidate.themeKey === reference.theme.base,
              );
        return {
            platform,
            screen: `${reference.screen} (${reference.themeKey})`,
            theme: reference.theme,
            comparedToBase: base !== undefined,
            findings: compareToBase(
                measured.get(reference.name)!,
                base ? measured.get(base.name) : undefined,
                platform,
                `${reference.screen} (${reference.themeKey})`,
            ),
            png: readFileSync(reference.png),
            scale: 3,
        };
    });

    const session = await renderSession();
    let disagreements = 0;
    const agreement: string[] = [];
    try {
        const summaries = screenSummaries(audits, level);
        for (const [index, summary] of summaries.entries()) {
            if (summary.numbered.length === 0) continue;
            const file = resolve(outDir, `${references[index]!.name}.png`);
            writeFileSync(
                file,
                await session.annotate(
                    audits[index]!.png,
                    3,
                    summary.numbered.map((finding) => ({
                        number: finding.number,
                        box: finding.box,
                        tone: finding.cause,
                    })),
                ),
            );
            summary.image = relative(outDir, file);
        }
        const title = `${platform} references (the apps' own screenshots) at ${LEVEL_NAME[level]}`;
        for (const reference of references) {
            process.stderr.write(`  harness ${reference.name}…\n`);
            const lines = await agree(session, platform, reference, measured.get(reference.name)!);
            disagreements += lines.disagreements;
            agreement.push(...lines.markdown);
        }
        const markdown =
            markdownReport(title, summaries, level, []) +
            ["", "## Harness against the app", "", ...agreement, ""].join("\n");
        writeFileSync(resolve(outDir, "report.md"), markdown);
        writeFileSync(
            resolve(outDir, "report.json"),
            `${JSON.stringify(jsonReport(title, summaries, audits, level), null, 2)}\n`,
        );
        const name = LEVEL_NAME[level];
        console.log(
            `Contrast of the ${platform} references (${name}): ${relative(callerRoot, resolve(outDir, "report.md"))}`,
        );
        for (const summary of summaries) {
            console.log(
                `  ${summary.screen.padEnd(28)} AA ${summary.aaFailures} · AAA ${summary.aaaFailures} (indistinct panels ${summary.indistinctPanels})` +
                    ` · base's own ${summary.baseFailures} · ${summary.checked} checked`,
            );
            for (const finding of summary.numbered)
                console.log(
                    `    ${String(finding.number).padStart(2)} ${finding.cause === "base" ? "base " : ""}${finding.kind} ${JSON.stringify(finding.label)}: ` +
                        `${finding.ratio.toFixed(2)} < ${finding.required[level] ?? finding.required.aaa} (${finding.foreground} on ${finding.background})`,
                );
        }
        console.log(agreement.filter((line) => line.startsWith("**")).join("\n"));
    } finally {
        await session.close();
    }
    if (disagreements > 0)
        console.error(`${disagreements} element(s) where the harness and the app disagree`);
    return disagreements > 0 ? 1 : 0;
}

/**
 * Audits the harness's replica of `reference` and pairs its elements with the
 * app's: text by its words on the same line, the rest by kind and a middle
 * within 8 points.
 * Two that fail different levels disagree.
 */
async function agree(
    session: RenderSession,
    platform: "ios" | "android",
    reference: NativeReference,
    native: readonly AuditResult[],
): Promise<{ markdown: string[]; disagreements: number }> {
    const target = SCREENS.find(
        (screen) => screen.platform === platform && screen.screen === reference.screen,
    )!;
    const build = previewBuild(reference.request);
    if (!build.ok) throw new Error(build.problems.join("\n"));
    const capture = await session.capture(build.input, target);
    const harness = auditScreen(
        capture.elements.map(({ inkVars: _ink, fillVars: _fill, ...element }) => ({
            ...element,
            inkPaint: [],
            fillPaint: [],
        })),
        raster(capture.shown, target.scale),
        raster(capture.ground, target.scale),
    );
    const words = (label: string) => label.replace(/\s+/gu, " ").trim().toLowerCase();
    const middle = (result: AuditResult) =>
        [result.box.x + result.box.w / 2, result.box.y + result.box.h / 2] as const;
    const used = new Set<AuditResult>();
    const rows: string[] = [];
    let matched = 0;
    let disagreements = 0;
    for (const app of native) {
        const [ax, ay] = middle(app);
        const candidates = harness
            .filter((candidate) => !used.has(candidate) && candidate.kind === app.kind)
            .map((candidate) => {
                const [hx, hy] = middle(candidate);
                return { candidate, distance: Math.hypot(hx - ax, hy - ay) };
            })
            .filter(({ candidate, distance }) =>
                app.kind === "text"
                    ? words(candidate.label) === words(app.label) &&
                      Math.abs(middle(candidate)[1] - ay) <= 10 &&
                      candidate.box.x < app.box.x + app.box.w &&
                      app.box.x < candidate.box.x + candidate.box.w
                    : distance <= 8,
            )
            .sort((a, b) => a.distance - b.distance);
        const pair = candidates[0]?.candidate;
        if (!pair) continue;
        used.add(pair);
        matched++;
        // The same levels; or, on a level's edge, ratios within the measuring tolerance.
        const near = Math.abs(pair.ratio - app.ratio) <= app.ratio * TOLERANCE;
        const same = pair.failed.join() === app.failed.join() || near;
        if (!same) disagreements++;
        const levels = (result: AuditResult) =>
            result.failed.length === 0
                ? "pass"
                : result.failed.map((level) => LEVEL_NAME[level]).join("+");
        rows.push(
            `| ${pair.failed.join() === app.failed.join() ? "" : same ? "≈" : "**differs**"} | ${app.kind} | ${app.label.slice(0, 40)} | ${app.ratio.toFixed(2)} (${levels(app)}) | ` +
                `${pair.ratio.toFixed(2)} (${levels(pair)}) | ${app.foreground} on ${app.background} | ${pair.foreground} on ${pair.background} |`,
        );
    }
    const markdown = [
        `**${reference.name}: ${matched} elements found in both, ${matched - disagreements} agree${disagreements > 0 ? `, ${disagreements} differ` : ""}.**`,
        "",
        "| | Kind | Element | App (pixels) | Harness | App's colours | Harness's colours |",
        "| --- | --- | --- | --- | --- | --- | --- |",
        ...rows,
        "",
    ];
    return { markdown, disagreements };
}
