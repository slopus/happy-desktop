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
    widgetPreambleFile,
} from "../packages/happy-desktop-ui/vite/widgetCorePlugin.ts";

const crate = join(widgetCoreSource, "clients/widget-core");
const cargoHome = resolve(process.env.CARGO_HOME ?? join(homedir(), ".cargo"));
const rustupHome = resolve(process.env.RUSTUP_HOME ?? join(homedir(), ".rustup"));
const targetDirectory = resolve(process.env.CARGO_TARGET_DIR ?? join(crate, "target"));
const local = [
    [resolve(import.meta.dirname, ".."), "/happy-desktop"],
    [targetDirectory, "/target"],
    [cargoHome, "/cargo"],
    [rustupHome, "/rustup"],
];

const hash = widgetCoreSourcesHash();
execFileSync(join(crate, "build-web.sh"), {
    env: {
        ...process.env,
        CARGO_TARGET_DIR: targetDirectory,
        // The files are public: none may name this computer's folders. Cargo takes these in
        // place of the RUSTFLAGS build-web.sh sets, so its flag is given again.
        CARGO_ENCODED_RUSTFLAGS: [
            "--cfg",
            'getrandom_backend="wasm_js"',
            ...local.map(([from, to]) => `--remap-path-prefix=${from}=${to}`),
        ].join("\x1f"),
    },
    stdio: "inherit",
});
if (widgetCoreSourcesHash() !== hash)
    throw new Error("The widget core's sources changed while it was built. Run this again.");

const built = join(crate, "dist/web");
// The preamble is the server's to serve; its definitions would show that it was compiled in.
const definitions = readFileSync(widgetPreambleFile, "utf8")
    .split(/\r?\n/u)
    .filter((line) => /^\s*(?:class|def) /u.test(line));
const refused = [...local.map(([from]) => from), "/home/", "/Users/", "/cs/", ...definitions];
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
