import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

/*
 * Refuses a Linux build whose updater manifest does not describe its AppImage.
 * Installed apps trust nothing else about a download, so a manifest that is
 * missing, misnamed or stale strands every one of them.
 */
const [arch, version] = process.argv.slice(2);
// electron-updater asks for the architecture in the name, except on x64.
const manifestName = { x64: "latest-linux.yml", arm64: "latest-linux-arm64.yml" }[arch];
if (!manifestName || !version)
    throw new Error("Usage: verify-linux-update-manifest.mjs <x64|arm64> <version>");
const release = fileURLToPath(
    new URL("../packages/happy-desktop-electron/release/", import.meta.url),
);
const manifest = parse(await readFile(join(release, manifestName), "utf8"));
const name = `Happy-${version}-${arch}.AppImage`;
const bytes = await readFile(join(release, name));
const sha512 = createHash("sha512").update(bytes).digest("base64");
const [file, ...others] = manifest.files;
if (
    manifest.version !== version ||
    others.length > 0 ||
    file.url !== name ||
    file.sha512 !== sha512 ||
    file.size !== bytes.length
)
    throw new Error(`${manifestName} does not match ${name}.`);
console.log(`${manifestName} matches ${name}.`);
