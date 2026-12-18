import { mkdirSync } from "node:fs";
import { dirname, relative } from "node:path";
import type { ContrastSummaryView } from "../src/core/audit";
import { previewBuild } from "../src/core/previewInput";
import { mockupRolesWithoutToken } from "../src/core/themeMap";
import { contrastPrint, contrastRun } from "./contrast/run";
import { LEVEL_NAME } from "./contrast/report";
import { renderSession } from "./contrast/session";
import { callerRoot, cliRead, USAGE } from "./request";

/**
 * `shot`: renders the preview headless and writes the PNG, after running the
 * contrast audit (`contrast`) on every screen: `<out>.contrast.md`,
 * `<out>.contrast.json` and the annotated screens in `<out>.contrast/`. Exits 1
 * when a theme or settings file is invalid, naming each problem as the server
 * would. Contrast failures do not change the exit code here; `contrast` is
 * the command that fails on them.
 */
const cli = cliRead(process.argv.slice(2));
if (cli.problems.length > 0) fail(cli.problems);
if (!cli.out) fail(["--out <file.png> is required", "", USAGE]);
const build = previewBuild(cli.request);
if (!build.ok) fail(build.problems);
const input = build.input;
const out = cli.out;
const stem = out.replace(/\.png$/iu, "");

const session = await renderSession();
let errors: string[] = [];
try {
    const run = await contrastRun({
        session,
        input,
        platforms: cli.platforms,
        level: cli.level,
        outDir: `${stem}.contrast`,
        markdownPath: `${stem}.contrast.md`,
        jsonPath: cli.json ?? `${stem}.contrast.json`,
    });
    const view: ContrastSummaryView = {
        level: LEVEL_NAME[cli.level] as "AA" | "AAA",
        screens: run.summaries.map((screen) => ({
            platform: screen.platform,
            screen: screen.screen,
            themeFailures: screen.themeFailures,
            baseFailures: screen.baseFailures,
            aaaFailures: screen.aaaFailures,
            worst: screen.numbered
                .filter((finding) => finding.cause === "theme")
                .slice(0, 4)
                .map((finding) => ({
                    number: finding.number,
                    check: finding.check,
                    label:
                        finding.label.length > 40
                            ? `${finding.label.slice(0, 39)}…`
                            : finding.label,
                    ratio: finding.ratio,
                    minimum: finding.required[cli.level] ?? finding.required.aaa,
                    foreground: finding.foreground,
                    background: finding.background,
                })),
        })),
    };
    mkdirSync(dirname(out), { recursive: true });
    errors = await session.frame(input, { __HAPPY_THEME_CONTRAST__: view }, cli.scale, out);
    console.log(`PNG:      ${relative(callerRoot, out)}`);
    contrastPrint(run, cli.level);
} finally {
    await session.close();
}

for (const [platform, map] of [
    ["iPhone", input.maps.ios],
    ["Android", input.maps.android],
] as const) {
    const untokened = mockupRolesWithoutToken(map);
    if (untokened.length > 0)
        console.log(`${platform}: drawn from the role (no app token yet): ${untokened.join(", ")}`);
}
for (const note of input.notes) console.log(`note: ${note}`);
for (const error of errors) console.error(`page error: ${error}`);

function fail(problems: readonly string[]): never {
    console.error("Invalid input; nothing rendered:");
    for (const problem of problems) console.error(problem ? `  ${problem}` : "");
    process.exit(1);
}
