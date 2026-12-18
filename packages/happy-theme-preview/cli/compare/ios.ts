import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { themeMapRead } from "../../src/core/themeMap";
import { packageRoot } from "../request";
import type { CompareReference, CompareSet } from "./types";

/**
 * The iOS references (`references/ios/references.json`): the real app in the
 * iPhone 17 Pro simulator at 402 × 874 points and 3x, each screen in Light,
 * Dark and the Gruvbox Dark example the harness's `-customTheme` carries.
 */
type Manifest = {
    width: number;
    height: number;
    scale: number;
    customTheme: { source: string };
    screens: { file: string; screen: string; theme: string }[];
};

/**
 * The status bar's clock and icons, in PNG pixels: iOS draws them in SF Pro,
 * which may not leave Apple's platforms. The bar's ground is the app's and is
 * still compared.
 */
const STATUS_BAR: readonly (readonly [number, number, number, number])[] = [
    [150, 60, 140, 75],
    [820, 50, 370, 95],
];

export function iosCompareSet(): CompareSet {
    const root = resolve(packageRoot, "references/ios");
    const manifest = JSON.parse(readFileSync(resolve(root, "references.json"), "utf8")) as Manifest;
    const maps = {
        ios: themeMapRead(readJson("maps/theme-map.ios.json"), "ios", "maps/theme-map.ios.json"),
        android: themeMapRead(
            readJson("maps/theme-map.android.json"),
            "android",
            "maps/theme-map.android.json",
        ),
    };
    // The theme exactly as the harness carried it when the references were
    // captured; the example itself has changed since (`references/themes/`).
    const custom = `references/themes/${manifest.customTheme.source.split("/").at(-1)}`;
    const references: CompareReference[] = manifest.screens.map((entry) => ({
        name: entry.file.replace(/\.png$/u, ""),
        png: resolve(root, entry.file),
        screen: entry.screen,
        request:
            entry.theme === "light" || entry.theme === "dark"
                ? { base: entry.theme, maps }
                : { theme: { document: readJson(custom), source: custom }, maps },
        width: manifest.width,
        height: manifest.height,
        scale: manifest.scale,
        masks: STATUS_BAR,
    }));
    return {
        platform: "ios",
        references,
        threshold: 1,
        thresholdReason:
            "pixelmatch at its perceptual threshold 0.1 with anti-aliased pixels left out. The app's own faces (Figtree, " +
            "IBM Plex) are used, so what stays is Core Text's and Chromium's rasterisation, iOS 26 glass (refraction CSS " +
            "can only approximate) and the few words UIKit sets in SF Pro (the bubble's time, the search placeholder): " +
            "under 0.5% of a screen, while one row out of place, a wrong colour or a missing element costs more than 1% alone",
    };
}

function readJson(path: string): unknown {
    return JSON.parse(readFileSync(resolve(packageRoot, path), "utf8"));
}
