import { readFileSync } from "node:fs";
import { basename, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
    PANEL_IDS,
    type PanelId,
    type PreviewRequest,
    type PreviewSource,
} from "../src/core/previewInput";
import type { ThemeBase } from "../src/core/roles";
import type { ContrastLevel } from "../src/core/contrast";
import { themeMapRead, type MockupPlatform } from "../src/core/themeMap";

export const packageRoot = resolve(import.meta.dirname, "..");
/** Where the person ran `pnpm --dir …` from: paths they give are theirs. */
export const callerRoot = process.env.INIT_CWD ?? process.cwd();

export const USAGE = `Usage:
  shot [theme.json] --out <file.png> [options]   PNG + <file.png>.contrast.md
  dev  [theme.json] [options] [--port 5199]      live page; reloads when a file changes
  build [--out <file.html>]                      one self-contained HTML file with a paste box
  contrast [theme.json] [options]                audits every screen; exits 1 below the level
  contrast --references ios|android              the same audit on the apps' own screenshots

Options:
  --base light|dark        render the defaults (no theme file needed)
  --desktop a.json         theme for the Desktop panel (default: the positional theme)
  --ios b.json             theme for the iPhone panel
  --android c.json         theme for the Android panel
  --settings s.json        settings snapshot: {"ui.themes", "ui.theme", "ui.theme.overrides"},
                           each panel resolved as that platform would (no device)
  --system light|dark      what a "system" choice is drawn as (default light)
  --ios-map p.json         iOS role → token map (default maps/theme-map.ios.json)
  --android-map p.json     Android role → token map (default maps/theme-map.android.json)
  --scale 1|2              device pixel ratio of the PNG (default 1)

Contrast (contrast, shot):
  --level aa|aaa           the level that fails (default aa)
  --platform a,b           desktop, ios, android (default all three)
  --json out.json          also write the JSON report here
  --out-dir dir            reports and annotated PNGs (contrast; default .context/contrast/<theme>)`;

export type Cli = {
    readonly request: PreviewRequest;
    readonly level: ContrastLevel;
    readonly platforms: readonly PanelId[];
    readonly json?: string;
    readonly outDir?: string;
    readonly references?: "ios" | "android";
    /** Every file the request reads, for `dev` to watch. */
    readonly files: readonly string[];
    readonly out?: string;
    readonly port?: number;
    readonly scale: number;
    readonly problems: readonly string[];
};

export function cliRead(argv: readonly string[]): Cli {
    const { values, positionals } = parseArgs({
        args: [...argv],
        allowPositionals: true,
        options: {
            out: { type: "string" },
            base: { type: "string" },
            desktop: { type: "string" },
            ios: { type: "string" },
            android: { type: "string" },
            settings: { type: "string" },
            system: { type: "string" },
            "ios-map": { type: "string" },
            "android-map": { type: "string" },
            scale: { type: "string" },
            port: { type: "string" },
            level: { type: "string" },
            platform: { type: "string" },
            json: { type: "string" },
            "out-dir": { type: "string" },
            references: { type: "string" },
            help: { type: "boolean", short: "h" },
        },
    });
    if (values.help) {
        console.log(USAGE);
        process.exit(0);
    }
    const problems: string[] = [];
    const files: string[] = [];
    const load = (path: string): PreviewSource | undefined => {
        const absolute = resolve(callerRoot, path);
        files.push(absolute);
        const source = relative(callerRoot, absolute) || basename(absolute);
        try {
            return { document: JSON.parse(readFileSync(absolute, "utf8")), source };
        } catch (error) {
            problems.push(`${source}: ${(error as Error).message}`);
            return undefined;
        }
    };
    const base = (flag: string, value: string | undefined): ThemeBase | undefined => {
        if (value === undefined || value === "light" || value === "dark") return value;
        problems.push(`--${flag} must be light or dark`);
        return undefined;
    };
    const map = (platform: MockupPlatform, flag: string | undefined) => {
        const path = flag
            ? resolve(callerRoot, flag)
            : resolve(packageRoot, `maps/theme-map.${platform}.json`);
        files.push(path);
        try {
            return themeMapRead(
                JSON.parse(readFileSync(path, "utf8")),
                platform,
                relative(callerRoot, path),
            );
        } catch (error) {
            problems.push(`${path}: ${(error as Error).message}`);
            return themeMapRead({}, platform, path);
        }
    };
    if (positionals.length > 1)
        problems.push(`one positional theme file, got ${positionals.length}`);
    const panels: Partial<Record<PanelId, PreviewSource>> = {};
    for (const panel of ["desktop", "ios", "android"] as const) {
        const path = values[panel];
        if (path) {
            const source = load(path);
            if (source) panels[panel] = source;
        }
    }
    const level = values.level ?? "aa";
    if (level !== "aa" && level !== "aaa") problems.push("--level must be aa or aaa");
    const platforms = (values.platform ?? PANEL_IDS.join(","))
        .split(",")
        .map((platform) => platform.trim())
        .filter(Boolean);
    for (const platform of platforms)
        if (!(PANEL_IDS as readonly string[]).includes(platform))
            problems.push(`--platform: ${platform} is not one of ${PANEL_IDS.join(", ")}`);
    const references = values.references;
    if (references !== undefined && references !== "ios" && references !== "android")
        problems.push("--references must be ios or android");
    const scale = values.scale === undefined ? 1 : Number(values.scale);
    if (!(scale >= 1 && scale <= 3)) problems.push("--scale must be 1, 2 or 3");
    return {
        request: {
            theme: positionals[0] ? load(positionals[0]) : undefined,
            base: base("base", values.base),
            settings: values.settings ? load(values.settings) : undefined,
            panels,
            system: base("system", values.system),
            maps: {
                ios: map("ios", values["ios-map"]),
                android: map("android", values["android-map"]),
            },
        },
        files,
        level: level === "aaa" ? "aaa" : "aa",
        platforms: platforms as PanelId[],
        json: values.json ? resolve(callerRoot, values.json) : undefined,
        outDir: values["out-dir"] ? resolve(callerRoot, values["out-dir"]) : undefined,
        references: references === "ios" || references === "android" ? references : undefined,
        out: values.out ? resolve(callerRoot, values.out) : undefined,
        port: values.port ? Number(values.port) : undefined,
        scale,
        problems,
    };
}
