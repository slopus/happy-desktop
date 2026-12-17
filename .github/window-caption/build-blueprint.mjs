/*
 * Temporary: builds the Blueprint workbench as a static site for the Windows
 * caption screenshots. The package's own build is the library, so this loads
 * its Vite config and swaps the library build for the workbench page.
 *
 *   node .github/window-caption/build-blueprint.mjs <out-dir>
 */
import { resolve } from "node:path";
import { build, loadConfigFromFile } from "vite";

const ui = resolve(import.meta.dirname, "../../packages/happy-desktop-ui");
const loaded = await loadConfigFromFile(
    { command: "build", mode: "production" },
    resolve(ui, "vite.config.ts"),
);
const { test: _test, ...config } = loaded.config;
await build({
    ...config,
    configFile: false,
    root: ui,
    build: { outDir: resolve(process.argv[2]), emptyOutDir: true, chunkSizeWarningLimit: 100_000 },
});
