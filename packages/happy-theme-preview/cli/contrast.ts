import { resolve } from "node:path";
import { previewBuild } from "../src/core/previewInput";
import { contrastPrint, contrastRun } from "./contrast/run";
import { renderSession } from "./contrast/session";
import { cliRead, packageRoot, USAGE } from "./request";

/**
 * `contrast`: renders every screen of every panel (Desktop's window; iOS and
 * Android home, a conversation and Appearance) and measures every text, icon,
 * control, indicator and panel against what it is actually drawn on. Writes a
 * Markdown and a JSON report and an annotated PNG per failing screen, and
 * exits 1 when anything falls below the level (`--level`, default AA) because
 * of the theme. `--references ios|android` runs the same audit on the apps'
 * own screenshots instead (`cli/contrast/native.ts`).
 */
const cli = cliRead(process.argv.slice(2));
if (cli.problems.length > 0) fail(cli.problems);

if (cli.references) {
    const { nativeRun } = await import("./contrast/native");
    process.exit(await nativeRun(cli.references, cli.level, cli.outDir));
}

const build = previewBuild(cli.request);
if (!build.ok) fail(build.problems);
const input = build.input;
const slug = [...new Set(cli.platforms.map((platform) => input.panels[platform].theme.id))].join(
    "+",
);
const outDir = cli.outDir ?? resolve(packageRoot, `../../.context/contrast/${slug}`);

const session = await renderSession();
let failures = 0;
try {
    const run = await contrastRun({
        session,
        input,
        platforms: cli.platforms,
        level: cli.level,
        outDir,
        jsonPath: cli.json,
    });
    contrastPrint(run, cli.level);
    failures = run.themeFailures;
} finally {
    await session.close();
}
for (const note of input.notes) console.log(`note: ${note}`);
process.exit(failures > 0 ? 1 : 0);

function fail(problems: readonly string[]): never {
    console.error("Invalid input; nothing rendered:");
    for (const problem of problems) console.error(problem ? `  ${problem}` : "");
    console.error("");
    console.error(USAGE);
    process.exit(2);
}
