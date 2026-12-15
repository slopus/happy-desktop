/*
 * Captures every named screen on one Blueprint page to PNG for design review.
 *
 *   pnpm blueprint:screens onboarding-flow
 *   pnpm blueprint:screens onboarding-flow --only 1100x760 --scale 1
 *   pnpm blueprint:screens gen-ui --documents ./docs --out ./shots
 *
 * A screen is any element carrying `data-screen="<name>"`; `FullScreenSpecimen`
 * sets it from its `screen` prop. One Chromium, no assertions: this is for
 * looking at the UI quickly, not for proving it. Output goes to
 * `.context/screens/<page>/<timestamp>/`, one folder per window size, with an
 * `index.html` contact sheet.
 *
 * `--documents <dir>` serves a directory of documents to the page at runtime,
 * with no rebuild: its files are answered at `/blueprint-documents/<path>`,
 * `/blueprint-documents/index.json` lists its `*.json` files, and the page is
 * opened with `?documents=blueprint-documents`. A page that reads documents
 * (the Gen UI page does) renders those instead of its built-in fixtures.
 */
import "./test-scratch.mjs";
import { spawnSync } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer as createNetServer } from "node:net";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";

const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
        only: { type: "string" },
        out: { type: "string" },
        scale: { type: "string", default: "2" },
        settle: { type: "string", default: "1500" },
        "color-scheme": { type: "string", default: "light" },
        documents: { type: "string" },
    },
});
const page = positionals[0];
if (!page) {
    console.error(
        "Usage: pnpm blueprint:screens <page-id> [--only text] [--scale 1|2] [--color-scheme light|dark] [--out dir]",
    );
    process.exit(1);
}

// Chromium aborts with native crash dialogs inside an inherited macOS sandbox;
// see scripts/run-ui-alignment-tests.mjs for the same preflight.
if (process.platform === "darwin") {
    const probe = spawnSync(
        "/usr/bin/sandbox-exec",
        ["-p", "(version 1) (allow default)", "/usr/bin/true"],
        { stdio: "ignore" },
    );
    if (!probe.error && probe.status !== 0) {
        console.error(
            "Refusing to launch Chromium inside a macOS sandbox. Rerun with full access.",
        );
        process.exit(1);
    }
}

const workspace = resolve(import.meta.dirname, "..");
const ui = join(workspace, "packages/happy-desktop-ui");
const stamp = new Date().toISOString().replace(/[:.]/gu, "-").slice(0, 19);
const out = resolve(values.out ?? join(workspace, ".context/screens", page, stamp));
await mkdir(out, { recursive: true });

const port = await new Promise((resolvePort, reject) => {
    const probe = createNetServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
        const address = probe.address();
        probe.close(() => resolvePort(typeof address === "object" ? address.port : 0));
    });
});

const { createServer } = await import("vite");
const { chromium } = createRequire(join(ui, "package.json"))("playwright");
const server = await createServer({
    configFile: join(ui, "vite.config.ts"),
    logLevel: "warn",
    root: ui,
    server: { host: "127.0.0.1", port, strictPort: true },
});
await server.listen();
// A flow page mounts one WebGL backdrop per screen; Chromium's default of 16
// live contexts would lose the oldest ones before they are captured.
const browser = await chromium.launch({ args: ["--max-active-webgl-contexts=64"] });
try {
    const context = await browser.newContext({
        deviceScaleFactor: Number(values.scale),
        viewport: { width: 1600, height: 1000 },
        colorScheme: values["color-scheme"] === "dark" ? "dark" : "light",
    });
    const tab = await context.newPage();
    tab.on("pageerror", (error) => console.error(`page error: ${error.message}`));
    let query = "";
    if (values.documents) {
        const documents = resolve(values.documents);
        const names = (await readdir(documents)).filter((name) => name.endsWith(".json")).sort();
        await tab.route("**/blueprint-documents/**", async (route) => {
            const path = decodeURIComponent(new URL(route.request().url()).pathname).replace(
                /^\/blueprint-documents\//u,
                "",
            );
            if (path === "index.json") return route.fulfill({ json: names });
            const file = resolve(documents, path);
            if (!file.startsWith(`${documents}/`)) return route.fulfill({ status: 403 });
            try {
                await readFile(file);
                return await route.fulfill({ path: file });
            } catch {
                return route.fulfill({ status: 404 });
            }
        });
        // Vite refuses a query holding a path, so the page gets the bare name and
        // resolves it against its own address.
        query = "?documents=blueprint-documents";
    }
    await tab.goto(`http://127.0.0.1:${String(port)}/${query}#${page}`);
    // Vite may optimise dependencies on first load and reload the page once.
    await tab.waitForLoadState("networkidle");
    await tab.waitForSelector("[data-screen]", { timeout: 60_000 });
    await tab.evaluate(() => document.fonts.ready);
    await tab.waitForTimeout(Number(values.settle));

    const names = await tab.$$eval("[data-screen]", (elements) =>
        elements.map((element) => element.getAttribute("data-screen") ?? ""),
    );
    const selected = names.filter((name) => !values.only || name.includes(values.only));
    if (selected.length === 0) throw new Error(`No [data-screen] on #${page} matches.`);
    // A screen taller than the window would be captured under the workbench's
    // sticky header; grow the window so the tallest one fits with room to spare.
    const tallest = await tab.$$eval("[data-screen]", (elements) =>
        Math.max(...elements.map((element) => element.getBoundingClientRect().height)),
    );
    if (tallest + 200 > 1000)
        await tab.setViewportSize({ width: 1600, height: Math.ceil(tallest) + 200 });
    // A name ending in a window size (`09-scan-1100x760`) goes in that size's
    // folder as `09-scan.png`, so one size reads top to bottom as one flow.
    const captures = selected.map((name) => {
        const sized = /^(.*)-(\d+x\d+)$/u.exec(name);
        return sized
            ? { file: `${sized[2]}/${sized[1]}.png`, group: sized[2], name }
            : { file: `${name}.png`, group: "", name };
    });
    for (const capture of captures) {
        const file = join(out, capture.file);
        await mkdir(join(file, ".."), { recursive: true });
        // A screen whose edge lands between pixels would round outward and pick
        // up a sliver of the stage around it: snap its box to whole pixels first.
        const screen = tab.locator(`[data-screen="${capture.name}"]`);
        await screen.evaluate((element) => {
            const box = element.getBoundingClientRect();
            element.style.marginTop = `${Math.ceil(box.top) - box.top}px`;
            element.style.boxSizing = "border-box";
            element.style.height = `${Math.ceil(box.height)}px`;
        });
        await screen.screenshot({ path: file });
        console.log(relative(workspace, file));
    }
    const groups = [...new Set(captures.map((capture) => capture.group))];
    await writeFile(
        join(out, "index.html"),
        `<!doctype html><meta charset="utf-8"><title>${page}</title>
<style>body{margin:24px;background:#111;color:#ddd;font:13px system-ui}
h2{font-size:15px;margin:8px 0 16px}
figure{display:inline-block;margin:0 24px 32px 0;vertical-align:top}
img{display:block;height:380px;border:1px solid #333}
figcaption{margin-top:6px}</style>
${groups
    .map(
        (group) =>
            (group ? `<h2>${group}</h2>\n` : "") +
            captures
                .filter((capture) => capture.group === group)
                .map(
                    (capture) =>
                        `<figure><a href="${capture.file}"><img src="${capture.file}"></a><figcaption>${capture.file}</figcaption></figure>`,
                )
                .join("\n"),
    )
    .join("\n")}`,
    );
    console.log(relative(workspace, join(out, "index.html")));
} finally {
    await browser.close();
    await server.close();
}
