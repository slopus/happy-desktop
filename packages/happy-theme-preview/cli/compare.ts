import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { chromium } from "playwright";
import { previewBuild, type PreviewInput, type PreviewSource } from "../src/core/previewInput";
import { themeMapRead } from "../src/core/themeMap";
import type { ScreenRequest } from "../src/app/ScreenOnly";
import { pageEnsure, pagePath } from "./build";
import { iosCompare } from "./compareIos";
import { callerRoot, packageRoot } from "./request";

/**
 * `compare <platform>`: renders each of the platform's reference screens with
 * the same fixture and theme at the same size, diffs them with pixelmatch and
 * writes, per screen, the reference, the render and the diff side by side to
 * `.context/compare/<platform>/`, with a summary. Exits 1 when any screen
 * differs on more of its pixels than the platform's threshold.
 */
export type CompareCase = {
    /** `<screen>-<theme>`, the reference's file name without `.png`. */
    readonly name: string;
    readonly reference: string;
    readonly screen: ScreenRequest;
    /** The theme the reference shows: a file, or a base's defaults. */
    readonly theme: PreviewSource | "light" | "dark";
};

export type ComparePlatform = {
    readonly cases: readonly CompareCase[];
    readonly width: number;
    readonly height: number;
    readonly scale: number;
    /** Device-pixel rectangles left out of the diff: what the OS draws, not the app. */
    readonly masks: (testCase: CompareCase) => readonly Rect[];
    /** The most pixels, in percent, a screen may differ on. */
    readonly threshold: number;
    /** pixelmatch's per-pixel colour distance (0–1) below which two pixels match. */
    readonly colorThreshold: number;
};

export type Rect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

const PLATFORMS: Readonly<Record<string, ComparePlatform>> = { ios: iosCompare };

const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: { only: { type: "string" }, out: { type: "string" } },
});
const platformName = positionals[0] ?? "";
const platform = PLATFORMS[platformName];
if (!platform) {
    console.error(
        `Usage: compare <${Object.keys(PLATFORMS).join("|")}> [--only <screen-theme>] [--out dir]`,
    );
    process.exit(2);
}
const out = values.out
    ? resolve(callerRoot, values.out)
    : resolve(packageRoot, `../../.context/compare/${platformName}`);
const cases = platform.cases.filter((testCase) => !values.only || testCase.name.includes(values.only));

const maps = {
    ios: themeMapRead(
        JSON.parse(readFileSync(resolve(packageRoot, "maps/theme-map.ios.json"), "utf8")),
        "ios",
        "maps/theme-map.ios.json",
    ),
    android: themeMapRead(
        JSON.parse(readFileSync(resolve(packageRoot, "maps/theme-map.android.json"), "utf8")),
        "android",
        "maps/theme-map.android.json",
    ),
};

function inputFor(testCase: CompareCase): PreviewInput {
    const build = previewBuild(
        typeof testCase.theme === "string" ? { base: testCase.theme, maps } : { theme: testCase.theme, maps },
    );
    if (!build.ok) throw new Error(`${testCase.name}: ${build.problems.join("; ")}`);
    return build.input;
}

await pageEnsure();
const page = readFileSync(pagePath);
const server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(page);
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const port = (server.address() as AddressInfo).port;
const scratch = resolve(packageRoot, `../../.context/theme-preview-compare-${process.pid}`);
mkdirSync(scratch, { recursive: true });
mkdirSync(out, { recursive: true });

type Result = { name: string; percent: number; differing: number; compared: number };
const results: Result[] = [];
try {
    const browser = await chromium.launch({
        args: ["--font-render-hinting=none"],
        env: { ...process.env, TMPDIR: scratch, TEMP: scratch, TMP: scratch },
    });
    try {
        for (const testCase of cases) {
            const context = await browser.newContext({
                deviceScaleFactor: platform.scale,
                viewport: { width: platform.width, height: platform.height },
            });
            const tab = await context.newPage();
            const errors: string[] = [];
            tab.on("pageerror", (error) => errors.push(error.message));
            await tab.addInitScript(
                ([input, screen]: [PreviewInput, ScreenRequest]) => {
                    window.__HAPPY_THEME_PREVIEW__ = input;
                    window.__HAPPY_THEME_PREVIEW_SCREEN__ = screen;
                },
                [inputFor(testCase), testCase.screen] as [PreviewInput, ScreenRequest],
            );
            await tab.goto(`http://127.0.0.1:${port}/`);
            await tab.waitForSelector("html[data-preview-ready]", { state: "attached", timeout: 60_000 });
            if ((await tab.locator("[data-preview-screen]").count()) === 0)
                throw new Error(`${testCase.name} did not render:\n${errors.join("\n")}`);
            await tab.waitForTimeout(300);
            const shot = PNG.sync.read(
                await tab.locator("[data-preview-screen] > *").first().screenshot({ animations: "disabled" }),
            );
            await context.close();
            results.push(diff(testCase, shot));
        }
    } finally {
        await browser.close();
    }
} finally {
    server.close();
    rmSync(scratch, { recursive: true, force: true });
}

function diff(testCase: CompareCase, actual: PNG): Result {
    const reference = PNG.sync.read(readFileSync(testCase.reference));
    const { width, height } = reference;
    if (actual.width !== width || actual.height !== height)
        throw new Error(
            `${testCase.name}: rendered ${actual.width}×${actual.height}, reference is ${width}×${height}`,
        );
    // A masked pixel is the reference's own in both images, so it never differs.
    let masked = 0;
    for (const rect of platform.masks(testCase))
        for (let y = rect.y; y < rect.y + rect.height; y++)
            for (let x = rect.x; x < rect.x + rect.width; x++) {
                const at = (y * width + x) * 4;
                for (let k = 0; k < 4; k++) actual.data[at + k] = reference.data[at + k];
                masked++;
            }
    const output = new PNG({ width, height });
    const differing = pixelmatch(reference.data, actual.data, output.data, width, height, {
        threshold: platform.colorThreshold,
        includeAA: false,
        alpha: 0.25,
    });
    const compared = width * height - masked;
    const percent = (differing / compared) * 100;
    // Reference | render | diff, side by side.
    const sheet = new PNG({ width: width * 3, height });
    for (const [index, image] of [reference, actual, output].entries())
        PNG.bitblt(image, sheet, 0, 0, width, height, index * width, 0);
    writeFileSync(resolve(out, `${testCase.name}.png`), PNG.sync.write(sheet));
    return { name: testCase.name, percent, differing, compared };
}

const lines = [
    `# compare ${platformName}`,
    "",
    `Threshold ${platform.threshold}% of compared pixels (pixelmatch colour threshold ${platform.colorThreshold}, anti-aliasing excluded).`,
    "",
    "| Screen | Differing pixels | % |",
    "| --- | ---: | ---: |",
    ...results.map(
        (result) =>
            `| ${result.name} | ${result.differing} / ${result.compared} | ${result.percent.toFixed(2)} |`,
    ),
    "",
];
writeFileSync(resolve(out, "summary.md"), lines.join("\n"));
writeFileSync(resolve(out, "summary.json"), JSON.stringify(results, null, 4) + "\n");
const failed = results.filter((result) => result.percent > platform.threshold);
for (const result of results)
    console.log(
        `${result.percent > platform.threshold ? "FAIL" : "ok  "} ${result.name.padEnd(26)} ${result.percent.toFixed(2).padStart(6)}%`,
    );
console.log(`Side by side (reference | render | diff): ${relative(callerRoot, out)}/`);
process.exit(failed.length > 0 ? 1 : 0);
