import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { callerRoot, packageRoot } from "./request";

/** The single-file page `vite build` writes. */
export const pagePath = resolve(packageRoot, "dist/index.html");

export async function pageBuild(): Promise<void> {
    await build({ configFile: resolve(packageRoot, "vite.config.ts"), logLevel: "warn" });
}

/** Builds the page unless it is newer than every source it is built from. */
export async function pageEnsure(): Promise<void> {
    if (existsSync(pagePath)) {
        const built = statSync(pagePath).mtimeMs;
        const sources = [
            resolve(packageRoot, "src"),
            resolve(packageRoot, "maps"),
            resolve(packageRoot, "index.html"),
            resolve(packageRoot, "vite.config.ts"),
            resolve(packageRoot, "happy-theme-v1.json"),
            resolve(packageRoot, "../happy-desktop-ui/src"),
            resolve(packageRoot, "../happy-desktop-state/src"),
        ];
        if (sources.every((source) => newest(source) <= built)) return;
    }
    console.error("Building the preview page…");
    await pageBuild();
}

function newest(path: string): number {
    const stat = statSync(path);
    if (!stat.isDirectory()) return stat.mtimeMs;
    let latest = stat.mtimeMs;
    for (const entry of readdirSync(path)) latest = Math.max(latest, newest(join(path, entry)));
    return latest;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
    const { values } = parseArgs({ options: { out: { type: "string" } } });
    await pageBuild();
    if (values.out) {
        const out = resolve(callerRoot, values.out);
        mkdirSync(dirname(out), { recursive: true });
        copyFileSync(pagePath, out);
        console.log(out);
    } else console.log(pagePath);
}
