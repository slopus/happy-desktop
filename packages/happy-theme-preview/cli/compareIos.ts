import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { IosScreenName } from "../src/app/ios/IosScreens";
import type { ComparePlatform, CompareCase } from "./compare";
import { packageRoot } from "./request";

/**
 * The iOS references (`references/ios/references.json`): each screen as the
 * simulator drew it, and the theme it shows.
 */
type ReferenceIndex = {
    readonly width: number;
    readonly height: number;
    readonly scale: number;
    readonly customTheme: { readonly source: string };
    readonly screens: readonly { readonly file: string; readonly screen: IosScreenName; readonly theme: string }[];
};

const folder = resolve(packageRoot, "references/ios");
const index = JSON.parse(readFileSync(resolve(folder, "references.json"), "utf8")) as ReferenceIndex;
// The custom theme is the example the harness's `-customTheme` carries byte for byte.
const customPath = resolve(packageRoot, "examples", index.customTheme.source.split("/").at(-1)!);

const cases: CompareCase[] = index.screens.map((entry) => ({
    name: entry.file.replace(/\.png$/u, ""),
    reference: resolve(folder, entry.file),
    screen: { platform: "ios", screen: entry.screen },
    theme:
        entry.theme === "light" || entry.theme === "dark"
            ? entry.theme
            : { document: JSON.parse(readFileSync(customPath, "utf8")), source: customPath },
}));

export const iosCompare: ComparePlatform = {
    cases,
    width: index.width,
    height: index.height,
    scale: index.scale,
    // The status bar's clock and icons: iOS draws them in SF Pro, which Linux
    // has no licence for. Only their boxes are masked; the bar's ground is the
    // app's and is compared.
    masks: () => [
        { x: 150, y: 60, width: 140, height: 75 },
        { x: 820, y: 50, width: 370, height: 95 },
    ],
    // Fonts are the app's own (Figtree, JetBrains Mono), but Chromium's and
    // Core Text's rasterisers still place glyph edges differently, and iOS 26
    // glass refracts what is under it, which CSS can only blur. Anti-aliased
    // pixels are left out by pixelmatch; the threshold covers the rest.
    threshold: 1,
    colorThreshold: 0.1,
};
