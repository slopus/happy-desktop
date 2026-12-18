import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { themeMapRead } from "../../src/core/themeMap";
import { packageRoot } from "../request";
import type { CompareReference, CompareSet } from "./types";

/**
 * The Android references (`references/android/references.json`): Robolectric
 * renders of the real composables, each screen in Light, Dark and a library
 * theme, at 411 × 891 dp and density 3.
 */
type Manifest = {
    device: { widthDp: number; heightDp: number; density: number };
    references: {
        file: string;
        screen: string;
        theme: { base?: "light" | "dark"; file?: string };
    }[];
};

export function androidCompareSet(): CompareSet {
    const root = resolve(packageRoot, "references/android");
    const manifest = JSON.parse(readFileSync(resolve(root, "references.json"), "utf8")) as Manifest;
    const maps = {
        ios: themeMapRead(readJson("maps/theme-map.ios.json"), "ios", "maps/theme-map.ios.json"),
        android: themeMapRead(
            readJson("maps/theme-map.android.json"),
            "android",
            "maps/theme-map.android.json",
        ),
    };
    const references: CompareReference[] = manifest.references.map((entry) => ({
        name: entry.file.replace(/\.png$/u, ""),
        png: resolve(root, entry.file),
        screen: entry.screen,
        request: entry.theme.file
            ? { theme: { document: readJson(entry.theme.file), source: entry.theme.file }, maps }
            : { base: entry.theme.base, maps },
        width: manifest.device.widthDp,
        height: manifest.device.heightDp,
        scale: manifest.device.density,
        masks: [],
    }));
    return {
        platform: "android",
        references,
        threshold: 1,
        thresholdReason:
            "pixelmatch at its perceptual threshold 0.1 with anti-aliased pixels left out; what stays is glyph rasterisation " +
            "(Chromium's and Android's Skia hint and position text slightly differently), well under 1% of a screen, " +
            "while one misplaced row, a wrong colour or a missing element costs more than 1% on its own",
    };
}

function readJson(path: string): unknown {
    return JSON.parse(readFileSync(resolve(packageRoot, path), "utf8"));
}
