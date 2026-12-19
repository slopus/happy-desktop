import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { brotliCompressSync, constants } from "node:zlib";
import { resolve } from "node:path";
import { build as esbuild } from "esbuild";
import { parseArgs } from "node:util";
import { pageEnsure, pagePath } from "../build";
import { SCREENS } from "../contrast/session";
import { callerRoot, packageRoot } from "../request";
import { previewBuild, type PreviewRequest } from "../../src/core/previewInput";
import { themeMapRead } from "../../src/core/themeMap";
import { chromium } from "./playwrightCdp";

/**
 * `bundle`: the preview as a folder that renders with nothing but Node 22+ and
 * a Chromium: no checkout, no install, no build.
 *
 *   <out>/preview.html.br  the built page, with only the images, fonts,
 *                          media and code grammars its screens use, brotli'd
 *                          (about 3 MB; `shot` unpacks it on first run)
 *   <out>/cli/shot.mjs     `shot`, Playwright replaced by `playwrightCdp.ts`
 *   <out>/cli/contrast.mjs `contrast`, likewise
 *   <out>/maps/            the apps' role → token maps
 *
 * Which assets the screens load is measured, not guessed: the page is served
 * with every large data URL turned into a request, and every screen of every
 * panel is rendered under the light and dark bases and the examples.
 */
const { values } = parseArgs({ options: { out: { type: "string" } } });
const out = resolve(callerRoot, values.out ?? "dist/standalone");

await pageEnsure();
const page = readFileSync(pagePath, "utf8");
const assets: string[] = [];
const grammars: string[] = [];
const served = grammarsReplace(
    dataUrlsReplace(page, (url) => `/asset/${assets.push(url) - 1}`),
    (literal) =>
        `((globalThis.__grammarsUsed ||= []).push(${grammars.push(literal) - 1}), ${literal})`,
);
const grammarsUsed = new Set<number>();
const used = new Set<number>();
const server = createServer((request, response) => {
    const match = /^\/asset\/(\d+)$/u.exec(request.url ?? "");
    if (!match) {
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        response.end(served);
        return;
    }
    const index = Number(match[1]);
    used.add(index);
    const [head, body] = assets[index]!.split(",");
    response.setHeader("Content-Type", head!.slice(5, -7));
    response.end(Buffer.from(body!, "base64"));
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

const maps = {
    ios: themeMapRead(json("maps/theme-map.ios.json"), "ios", "maps/theme-map.ios.json"),
    android: themeMapRead(
        json("maps/theme-map.android.json"),
        "android",
        "maps/theme-map.android.json",
    ),
};
const requests: PreviewRequest[] = [
    { base: "light", maps },
    { base: "dark", maps },
    {
        settings: {
            document: json("examples/settings-per-platform.json"),
            source: "examples/settings-per-platform.json",
        },
        maps,
    },
];
const scratch = resolve(packageRoot, `../../.context/theme-bundle-${process.pid}`);
mkdirSync(scratch, { recursive: true });
const browser = await chromium.launch({
    args: ["--font-render-hinting=none"],
    env: { ...process.env, TMPDIR: scratch, TEMP: scratch, TMP: scratch },
});
try {
    for (const request of requests) {
        const build = previewBuild(request);
        if (!build.ok) throw new Error(build.problems.join("\n"));
        const targets = [
            { width: 2100, height: 1000, scale: 1, compare: undefined as unknown },
            ...SCREENS.map((target) => ({
                ...target,
                compare: { platform: target.platform, screen: target.screen },
            })),
        ];
        for (const target of targets) {
            const context = await browser.newContext({
                deviceScaleFactor: target.scale,
                viewport: { width: target.width, height: target.height },
                colorScheme: "light",
            });
            const tab = await context.newPage();
            await tab.addInitScript(
                (globals: Record<string, unknown>) => Object.assign(window, globals),
                {
                    __HAPPY_THEME_PREVIEW__: build.input,
                    ...(target.compare ? { __HAPPY_THEME_COMPARE__: target.compare } : {}),
                },
            );
            await tab.goto(`${origin}/`);
            await tab.waitForSelector("html[data-preview-ready]", { timeout: 60_000 });
            await tab.waitForLoadState("networkidle");
            await tab.waitForTimeout(800);
            for (const index of await tab.evaluate(
                () => (globalThis as { __grammarsUsed?: number[] }).__grammarsUsed ?? [],
            ))
                grammarsUsed.add(index);
            await context.close();
        }
    }
} finally {
    await browser.close();
    server.close();
    rmSync(scratch, { recursive: true, force: true });
}

// An asset no screen loads becomes an empty one of its type.
let seen = 0;
let grammar = 0;
const kept = grammarsReplace(
    dataUrlsReplace(page, (url) =>
        used.has(seen++) ? url : `data:${url.slice(5, url.indexOf(";"))};base64,`,
    ),
    (literal) => (grammarsUsed.has(grammar++) ? literal : grammarEmpty(literal)),
);
rmSync(out, { recursive: true, force: true });
mkdirSync(resolve(out, "cli"), { recursive: true });
mkdirSync(resolve(out, "maps"), { recursive: true });
writeFileSync(
    resolve(out, "preview.html.br"),
    brotliCompressSync(kept, {
        params: {
            [constants.BROTLI_PARAM_QUALITY]: 11,
            [constants.BROTLI_PARAM_LGWIN]: 24,
            [constants.BROTLI_PARAM_SIZE_HINT]: kept.length,
        },
    }),
);
for (const platform of ["ios", "android"])
    copyFileSync(
        resolve(packageRoot, `maps/theme-map.${platform}.json`),
        resolve(out, `maps/theme-map.${platform}.json`),
    );

await esbuild({
    entryPoints: {
        shot: resolve(packageRoot, "cli/shot.ts"),
        contrast: resolve(packageRoot, "cli/contrast.ts"),
    },
    outdir: resolve(out, "cli"),
    outExtension: { ".js": ".mjs" },
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    logLevel: "warning",
    alias: { playwright: resolve(packageRoot, "cli/standalone/playwrightCdp.ts") },
    plugins: [
        {
            name: "standalone",
            setup(build) {
                build.onResolve({ filter: /^\.\.\/build$/ }, () => ({
                    path: resolve(packageRoot, "cli/standalone/page.ts"),
                }));
                // The browser's scratch stays inside the bundle's folder.
                build.onLoad({ filter: /cli[\\/]contrast[\\/]session\.ts$/ }, (args) => ({
                    contents: readFileSync(args.path, "utf8").replace(
                        "../../.context/theme-contrast-run-",
                        ".context/theme-contrast-run-",
                    ),
                    loader: "ts",
                }));
            },
        },
    ],
    banner: {
        js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
});

const size = (path: string) => (readFileSync(path).length / 1024 / 1024).toFixed(1);
console.log(
    `${out}\n  preview.html.br ${size(resolve(out, "preview.html.br"))} MB (${used.size} of ${assets.length} large assets, ${grammarsUsed.size} of ${grammars.length} code grammars kept)\n  cli/shot.mjs ${size(resolve(out, "cli/shot.mjs"))} MB`,
);

/**
 * Replaces every base64 data URL of 4 KB or more. Scanned by hand: a regular
 * expression over a 40 MB page overflows V8's stack.
 */
function dataUrlsReplace(text: string, replace: (url: string) => string): string {
    const parts: string[] = [];
    let from = 0;
    for (let at = text.indexOf("data:", from); at !== -1; at = text.indexOf("data:", from)) {
        const marker = text.indexOf(";base64,", at);
        if (
            marker === -1 ||
            marker - at > 64 ||
            !/^[a-z0-9/+.-]+$/u.test(text.slice(at + 5, marker))
        ) {
            parts.push(text.slice(from, at + 5));
            from = at + 5;
            continue;
        }
        let end = marker + 8;
        while (end < text.length && /[A-Za-z0-9+/=]/u.test(text[end]!)) end++;
        parts.push(text.slice(from, at));
        const url = text.slice(at, end);
        parts.push(end - marker - 8 >= 4096 ? replace(url) : url);
        from = end;
    }
    parts.push(text.slice(from));
    return parts.join("");
}

/**
 * Replaces every code-highlighting grammar the bundle carries as a JSON
 * template literal (`{"displayName": …}`): the code blocks use a handful of
 * the hundreds it has.
 */
function grammarsReplace(text: string, replace: (literal: string) => string): string {
    const parts: string[] = [];
    let from = 0;
    for (
        let at = text.indexOf('`{"displayName":"', from);
        at !== -1;
        at = text.indexOf('`{"displayName":"', from)
    ) {
        let end = at + 1;
        while (end < text.length && text[end] !== "`") end += text[end] === "\\" ? 2 : 1;
        parts.push(text.slice(from, at), replace(text.slice(at, end + 1)));
        from = end + 1;
    }
    parts.push(text.slice(from));
    return parts.join("");
}

/** A grammar no screen uses: its names kept, no rules. */
function grammarEmpty(literal: string): string {
    const name = /"name":"([^"]*)"/u.exec(literal)?.[1] ?? "unused";
    const display = /"displayName":"([^"]*)"/u.exec(literal)?.[1] ?? name;
    return `\`${JSON.stringify({ displayName: display, name, patterns: [], repository: {} })}\``;
}

function json(path: string): unknown {
    return JSON.parse(readFileSync(resolve(packageRoot, path), "utf8"));
}
