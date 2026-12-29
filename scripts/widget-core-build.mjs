// Rebuilds the committed web build of the widget core from its copied sources:
//
//   pnpm widget-core:build
//
// Needs Rust with the wasm32-unknown-unknown target, and wasm-bindgen-cli at the
// version packages/happy-widget-core/clients/widget-core/Cargo.lock names. Only
// someone who changes the copy runs it: an app build takes the committed files.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import {
    widgetCoreBuilt,
    widgetCoreFiles,
    widgetCoreHashFile,
    widgetCoreSource,
    widgetCoreSourcesHash,
    widgetPageStyleFile,
    widgetPreambleFile,
} from "../packages/happy-desktop-ui/vite/widgetCorePlugin.ts";

const crate = join(widgetCoreSource, "clients/widget-core");
const folders = [
    resolve(import.meta.dirname, ".."),
    resolve(process.env.CARGO_HOME ?? join(homedir(), ".cargo")),
    resolve(process.env.RUSTUP_HOME ?? join(homedir(), ".rustup")),
    process.env.CARGO_TARGET_DIR,
].filter(Boolean);

const hash = widgetCoreSourcesHash();
// build-web.sh keeps this computer's folders out of the files; the check below confirms it.
execFileSync(join(crate, "build-web.sh"), { stdio: "inherit" });
if (widgetCoreSourcesHash() !== hash)
    throw new Error("The widget core's sources changed while it was built. Run this again.");

const built = join(crate, "dist/web");
// These are the server's to serve; their definitions would show that they were compiled in.
const definitions = readFileSync(widgetPreambleFile, "utf8")
    .split(/\r?\n/u)
    .filter((line) => /^\s*(?:class|def) /u.test(line));
const styles = readFileSync(widgetPageStyleFile, "utf8")
    .split(/\r?\n/u)
    .filter((line) => /^\s+--happy-/u.test(line));
const refused = [...folders, "/home/", "/Users/", "/cs/", ...definitions, ...styles];
for (const name of widgetCoreFiles) {
    const bytes = readFileSync(join(built, name));
    const found = refused.filter((text) => bytes.includes(text));
    if (found.length > 0)
        throw new Error(`${name} must not be committed, it holds: ${found.join(", ")}`);
}

mkdirSync(widgetCoreBuilt, { recursive: true });
for (const name of widgetCoreFiles) copyFileSync(join(built, name), join(widgetCoreBuilt, name));
writeFileSync(join(widgetCoreBuilt, widgetCoreHashFile), `${hash}\n`);
console.log(`Wrote ${widgetCoreBuilt}. Commit it with the sources it was built from.`);
