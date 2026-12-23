import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
    chmodSync,
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    renameSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";

// The exact Cua Driver shipped by this version of the shell, from its GitHub release.
// Change the version and every checksum together; the app never updates it at runtime.
const version = "0.84.1";
const release = `https://github.com/trycua/cua/releases/download/cua-driver-rs-v${version}`;
const archives = {
    "darwin-arm64": {
        name: `cua-driver-rs-${version}-darwin-arm64-cli`,
        extension: "tar.gz",
        sha256: "2f5b54610ee9d72e81e377697edba34b207c2c7d22b84fbf6c9efbe4cbec4748",
    },
    "darwin-x64": {
        name: `cua-driver-rs-${version}-darwin-x86_64-cli`,
        extension: "tar.gz",
        sha256: "f0bebd12f6fc74041ef4fa3cb3d4831a54fcf275e56caa5b63971f726a95d60c",
    },
    "linux-arm64": {
        name: `cua-driver-rs-${version}-linux-arm64-cli`,
        extension: "tar.gz",
        sha256: "b7ced7288514e351677306f69f4d261762056e3980b40a90fc1e1d716a8b184d",
    },
    "linux-x64": {
        name: `cua-driver-rs-${version}-linux-x86_64-cli`,
        extension: "tar.gz",
        sha256: "bbf2727b15ca95eb37f37786846131b0d09938eb154af7414913735228f8c3da",
    },
    "win32-x64": {
        name: `cua-driver-rs-${version}-windows-x86_64-cli`,
        extension: "zip",
        sha256: "31780f43beae61b25a8f20d0af99fb7e19c0fcfd016c5ff9d08211d3a161f4a7",
    },
};
const desktop = resolve(import.meta.dirname, "..");
const cache = join(desktop, ".context", "cua-driver");

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** The pinned archive on disk, downloaded once. Its checksum is read back every time. */
async function archiveFetch({ name, extension, sha256 }) {
    const path = join(cache, `${name}.${extension}`);
    if (existsSync(path) && digest(readFileSync(path)) === sha256) return path;
    const response = await fetch(`${release}/${name}.${extension}`);
    if (!response.ok)
        throw new Error(`Cua Driver ${version} could not be downloaded: HTTP ${response.status}.`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (digest(bytes) !== sha256)
        throw new Error(`${name}.${extension} does not match its pinned checksum.`);
    const temporary = `${path}.${process.pid}.tmp`;
    writeFileSync(temporary, bytes);
    renameSync(temporary, path);
    return path;
}

function extract(archive, extension, folder) {
    const options = { cwd: folder, stdio: "inherit", windowsHide: true };
    if (extension !== "zip") return execFileSync("tar", ["-xzf", archive], options);
    // Windows' own tar and macOS's read zip files; GNU tar, also Git's on Windows, does not.
    if (process.platform === "linux") return execFileSync("unzip", ["-q", archive], options);
    const tar =
        process.platform === "win32"
            ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe")
            : "tar";
    return execFileSync(tar, ["-xf", archive], options);
}

/**
 * Puts the driver's one executable and its notices in `<resources>/cua-driver`.
 * Only that: not its updater, Wayland helper, UI Access helper or the AGPL
 * perception extension.
 */
export async function bundleCuaDriver(platform, arch, resources) {
    const archive = archives[`${platform}-${arch}`];
    if (!archive) throw new Error(`No bundled Cua Driver for ${platform} ${arch}.`);
    mkdirSync(cache, { recursive: true });
    const path = await archiveFetch(archive);
    const source = mkdtempSync(join(cache, "source-"));
    try {
        extract(path, archive.extension, source);
        // Linux archives have no top folder.
        const root = platform === "linux" ? source : join(source, archive.name);
        const binary = platform === "win32" ? "cua-driver.exe" : "cua-driver";
        const folder = join(resources, "cua-driver");
        rmSync(folder, { recursive: true, force: true });
        mkdirSync(folder, { recursive: true });
        copyFileSync(
            platform === "darwin"
                ? join(root, "CuaDriver.app", "Contents", "MacOS", binary)
                : join(root, binary),
            join(folder, binary),
        );
        chmodSync(join(folder, binary), 0o755);
        for (const file of ["LICENSE", "THIRD_PARTY_NOTICES.md"])
            copyFileSync(join(root, file), join(folder, file));
        return join(folder, binary);
    } finally {
        rmSync(source, { recursive: true, force: true });
    }
}

if (import.meta.main)
    await bundleCuaDriver(process.platform, process.arch, join(desktop, ".context", "resources"));
