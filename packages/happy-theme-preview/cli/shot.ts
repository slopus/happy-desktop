import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, relative, resolve } from "node:path";
import { chromium } from "playwright";
import { contrastReport, desktopContrast, phoneContrast } from "../src/core/contrast";
import { previewBuild, type PreviewInput } from "../src/core/previewInput";
import { mockupRolesWithoutToken } from "../src/core/themeMap";
import { pageEnsure, pagePath } from "./build";
import { callerRoot, cliRead, packageRoot, USAGE } from "./request";

/**
 * `shot`: renders the preview headless and writes the PNG and its contrast
 * report. Exits 1 when a theme or settings file is invalid, naming each
 * problem as the server would.
 */
const cli = cliRead(process.argv.slice(2));
if (cli.problems.length > 0) fail(cli.problems);
if (!cli.out) fail(["--out <file.png> is required", "", USAGE]);
const build = previewBuild(cli.request);
if (!build.ok) fail(build.problems);
const input = build.input;
const out = cli.out;
const reportPath = out.replace(/\.png$/iu, "") + ".contrast.md";

await pageEnsure();
const page = readFileSync(pagePath);
const server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(page);
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const port = (server.address() as AddressInfo).port;

// The browser's scratch lives on disk under the workspace's .context, never /tmp.
const scratch = resolve(packageRoot, `../../.context/theme-preview-run-${process.pid}`);
mkdirSync(scratch, { recursive: true });
const errors: string[] = [];
try {
    const browser = await chromium.launch({
        env: { ...process.env, TMPDIR: scratch, TEMP: scratch, TMP: scratch },
    });
    try {
        const context = await browser.newContext({
            deviceScaleFactor: cli.scale,
            viewport: { width: 2100, height: 1000 },
            colorScheme: "light",
        });
        const tab = await context.newPage();
        tab.on("pageerror", (error) => errors.push(error.message));
        tab.on("console", (message) => {
            if (message.type() === "error") errors.push(message.text());
        });
        await tab.addInitScript((value: PreviewInput) => {
            window.__HAPPY_THEME_PREVIEW__ = value;
        }, input);
        await tab.goto(`http://127.0.0.1:${port}/`);
        await tab.waitForSelector("html[data-preview-ready]", {
            state: "attached",
            timeout: 60_000,
        });
        if ((await tab.locator("[data-preview-frame]").count()) === 0)
            throw new Error(`The preview page did not render:\n${errors.join("\n")}`);
        // Code highlighting arrives a moment after the first paint.
        await tab.waitForLoadState("networkidle");
        await tab.waitForTimeout(800);
        mkdirSync(dirname(out), { recursive: true });
        await tab.locator("[data-preview-frame]").screenshot({ path: out, animations: "disabled" });
    } finally {
        await browser.close();
    }
} finally {
    server.close();
    rmSync(scratch, { recursive: true, force: true });
}

const panels = [
    {
        title: panelTitle("Desktop", "desktop"),
        contrast: desktopContrast(input.panels.desktop.theme),
    },
    {
        title: panelTitle("iPhone", "ios"),
        contrast: phoneContrast(input.panels.ios.theme, input.maps.ios),
        untokened: mockupRolesWithoutToken(input.maps.ios),
    },
    {
        title: panelTitle("Android", "android"),
        contrast: phoneContrast(input.panels.android.theme, input.maps.android),
        untokened: mockupRolesWithoutToken(input.maps.android),
    },
];
writeFileSync(reportPath, contrastReport(panels) + notesSection());

const show = (path: string) => relative(callerRoot, path);
console.log(`PNG:      ${show(out)}`);
console.log(`Contrast: ${show(reportPath)}`);
for (const panel of panels) {
    const count = (status: string) =>
        panel.contrast.pairs.filter((pair) => pair.status === status).length;
    console.log(
        `  ${panel.title}: ${count("pass")} pass, ${count("fail")} fail, ${count("base")} already below in the base defaults`,
    );
    for (const pair of panel.contrast.pairs.filter((candidate) => candidate.status === "fail"))
        console.log(
            `    FAIL ${pair.label}: ${pair.ratio.toFixed(2)} < ${pair.minimum} (${pair.foregroundName} on ${pair.backgroundName}; base ${pair.baseRatio.toFixed(2)})`,
        );
    if (panel.untokened && panel.untokened.length > 0)
        console.log(`    drawn from the role (no app token yet): ${panel.untokened.join(", ")}`);
}
for (const note of input.notes) console.log(`note: ${note}`);
for (const error of errors) console.error(`page error: ${error}`);

function panelTitle(name: string, panel: keyof PreviewInput["panels"]): string {
    const resolved = input.panels[panel];
    return `${name}: ${resolved.theme.name} (${resolved.choice}, set by ${resolved.level})`;
}

function notesSection(): string {
    if (input.notes.length === 0) return "";
    return ["## Notes", "", ...input.notes.map((note) => `- ${note}`), ""].join("\n");
}

function fail(problems: readonly string[]): never {
    console.error("Invalid input; nothing rendered:");
    for (const problem of problems) console.error(problem ? `  ${problem}` : "");
    process.exit(1);
}
