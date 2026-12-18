import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { relative, resolve } from "node:path";
import pixelmatch from "pixelmatch";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { previewBuild } from "../src/core/previewInput";
import { pageEnsure, pagePath } from "./build";
import type { CompareSet } from "./compare/types";
import { callerRoot, packageRoot } from "./request";

/**
 * `compare <platform>`: renders every reference screenshot's screen with the
 * same fixture, theme, size and density, diffs it with pixelmatch, and writes
 * reference | render | diff side by side with each screen's percentage to
 * `.context/compare/<platform>/`. Exits 1 when any screen differs by more than
 * the platform's threshold. The platform's own part (which references, how a
 * screen is asked for, what is masked) is `cli/compare/<platform>.ts`.
 */
const platform = process.argv[2];
const sets: Record<string, () => Promise<CompareSet>> = {
    android: async () => (await import("./compare/android")).androidCompareSet(),
    ios: async () => (await import("./compare/ios")).iosCompareSet(),
};
const load = platform ? sets[platform] : undefined;
if (!load) {
    console.error(`Usage: compare <${Object.keys(sets).join("|")}>`);
    process.exit(1);
}
const set = await load();
const outDir = resolve(packageRoot, `../../.context/compare/${platform}`);
mkdirSync(outDir, { recursive: true });

await pageEnsure();
const page = readFileSync(pagePath);
const server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(page);
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const port = (server.address() as AddressInfo).port;

const scratch = resolve(packageRoot, `../../.context/theme-compare-run-${process.pid}`);
mkdirSync(scratch, { recursive: true });
type Result = { name: string; percent: number; differing: number; counted: number };
const results: Result[] = [];
try {
    const browser = await chromium.launch({
        // Unhinted glyphs at fractional advances, as Core Text and Skia on a
        // phone lay them out; hinted, a line drifts a few pixels.
        args: ["--font-render-hinting=none"],
        env: { ...process.env, TMPDIR: scratch, TEMP: scratch, TMP: scratch },
    });
    try {
        for (const reference of set.references) {
            const build = previewBuild(reference.request);
            if (!build.ok) throw new Error(`${reference.name}: ${build.problems.join("; ")}`);
            const context = await browser.newContext({
                deviceScaleFactor: reference.scale,
                viewport: { width: reference.width, height: reference.height },
                colorScheme: "light",
            });
            const tab = await context.newPage();
            const errors: string[] = [];
            tab.on("pageerror", (error) => errors.push(error.message));
            await tab.addInitScript(
                ([input, compare]) => {
                    window.__HAPPY_THEME_PREVIEW__ = input;
                    window.__HAPPY_THEME_COMPARE__ = compare;
                },
                [build.input, { platform: set.platform, screen: reference.screen }] as const,
            );
            await tab.goto(`http://127.0.0.1:${port}/`);
            await tab.waitForSelector("html[data-preview-ready]", {
                state: "attached",
                timeout: 60_000,
            });
            if (errors.length > 0) throw new Error(`${reference.name}: ${errors.join("\n")}`);
            const shot = PNG.sync.read(
                await tab.screenshot({ animations: "disabled", caret: "hide" }),
            );
            await context.close();
            const expected = PNG.sync.read(readFileSync(reference.png));
            results.push(diff(reference.name, expected, shot, reference.masks));
        }
    } finally {
        await browser.close();
    }
} finally {
    server.close();
    rmSync(scratch, { recursive: true, force: true });
}

const failing = results.filter((result) => result.percent > set.threshold);
const lines = [
    `# compare ${platform}`,
    "",
    `Threshold: ${set.threshold}% of pixels (${set.thresholdReason})`,
    "",
    "| Screen | Differing | % |",
    "| --- | ---: | ---: |",
    ...results.map(
        (result) =>
            `| ${result.name} | ${result.differing} / ${result.counted} | ${result.percent.toFixed(3)} |`,
    ),
    "",
];
writeFileSync(resolve(outDir, "summary.md"), lines.join("\n"));
for (const result of results)
    console.log(
        `${result.percent > set.threshold ? "FAIL" : "ok  "} ${result.name.padEnd(32)} ${result.percent.toFixed(3).padStart(7)}%`,
    );
console.log(`Images: ${relative(callerRoot, outDir)}/<screen>.png, summary.md`);
if (failing.length > 0) {
    console.error(`${failing.length} over ${set.threshold}%`);
    process.exit(1);
}

/** Diffs [actual] against [expected] and writes reference | render | diff. Masked pixels are not counted. */
function diff(
    name: string,
    expected: PNG,
    actual: PNG,
    masks: readonly (readonly [number, number, number, number])[],
): Result {
    const { width, height } = expected;
    const render = new PNG({ width, height });
    // A render of another size is drawn into the reference's box, so the mismatch shows.
    PNG.bitblt(
        actual,
        render,
        0,
        0,
        Math.min(width, actual.width),
        Math.min(height, actual.height),
        0,
        0,
    );
    const left = Buffer.from(expected.data);
    const right = Buffer.from(render.data);
    for (const [x, y, w, h] of masks)
        for (let row = y; row < Math.min(height, y + h); row++)
            for (let column = x; column < Math.min(width, x + w); column++) {
                const at = (row * width + column) * 4;
                right[at] = left[at]!;
                right[at + 1] = left[at + 1]!;
                right[at + 2] = left[at + 2]!;
                right[at + 3] = left[at + 3]!;
            }
    const output = new PNG({ width, height });
    const differing = pixelmatch(left, right, output.data, width, height, {
        threshold: 0.1,
        includeAA: false,
        alpha: 0.25,
    });
    let maskedArea = 0;
    for (const [, , w, h] of masks) maskedArea += w * h;
    const counted = width * height - maskedArea;
    const sheet = new PNG({ width: width * 3, height });
    PNG.bitblt(expected, sheet, 0, 0, width, height, 0, 0);
    PNG.bitblt(render, sheet, 0, 0, width, height, width, 0);
    PNG.bitblt(output, sheet, 0, 0, width, height, width * 2, 0);
    writeFileSync(resolve(outDir, `${name}.png`), PNG.sync.write(sheet));
    return { name, differing, counted, percent: (differing / counted) * 100 };
}
