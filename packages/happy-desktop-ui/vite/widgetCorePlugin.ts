import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Plugin } from "vite";

/** The widget core's source, copied from happy-cluster and never edited here. */
export const widgetCoreSource = resolve(import.meta.dirname, "../../happy-widget-core");
/** Its committed web build: what `pnpm widget-core:build` writes and the app loads. */
export const widgetCoreBuilt = resolve(import.meta.dirname, "../widget-core");
export const widgetCoreFiles = ["happy_widget_core.js", "happy_widget_core_bg.wasm"] as const;
/** Names the sources the committed build was made from. */
export const widgetCoreHashFile = "sources.sha256";
/** Helper code every script runs after. The server serves it; an app never carries it. */
export const widgetPreambleFile = join(widgetCoreSource, "crates/hc-genui/widget/preamble.py");
/** Base styles of widgets' web pages: served and never carried, as the preamble is. */
export const widgetPageStyleFile = join(widgetCoreSource, "crates/hc-genui/widget/page.css");

/*
 * What cannot change the web build: other builds' output, tests, prose, and what
 * the server serves (the preamble with its generator, the pages' base styles). Anything else in the copy counts, so a file the
 * next copy adds is never missed.
 */
const ignored =
    /(?:^|\/)(?:target|dist|tests)\/|(?:^|\/)README\.md$|^Cargo\.lock$|^crates\/hc-genui\/widget\//u;

/** The hash of the sources the web build is made from. */
export function widgetCoreSourcesHash(): string {
    const hash = createHash("sha256");
    const read = (folder: string): string[] =>
        readdirSync(join(widgetCoreSource, folder), { withFileTypes: true }).flatMap((entry) => {
            const path = `${folder}${entry.name}`;
            if (!entry.isDirectory()) return ignored.test(path) ? [] : [path];
            return ignored.test(`${path}/`) ? [] : read(`${path}/`);
        });
    for (const path of read("").sort()) {
        // A checkout on Windows may have turned the line ends.
        const text = readFileSync(join(widgetCoreSource, path), "utf8").replaceAll("\r\n", "\n");
        hash.update(`${path}\0${String(Buffer.byteLength(text))}\0${text}`);
    }
    return hash.digest("hex");
}

/** Fails a build whose widget core is missing, or was made from other sources than the copy's. */
export function widgetCorePlugin(): Plugin {
    return {
        name: "happy-widget-core",
        apply: "build",
        buildStart() {
            const missing = [...widgetCoreFiles, widgetCoreHashFile].filter(
                (name) => !existsSync(join(widgetCoreBuilt, name)),
            );
            if (missing.length > 0)
                this.error(
                    `The widget core, which runs widgets' scripts, is incomplete: ${missing.join(", ")} missing from ${widgetCoreBuilt}. Restore it from Git or run "pnpm widget-core:build".`,
                );
            const built = readFileSync(join(widgetCoreBuilt, widgetCoreHashFile), "utf8").trim();
            if (built !== widgetCoreSourcesHash())
                this.error(
                    `The widget core was built from other sources than packages/happy-widget-core holds. Run "pnpm widget-core:build" and commit packages/happy-desktop-ui/widget-core.`,
                );
        },
    };
}
