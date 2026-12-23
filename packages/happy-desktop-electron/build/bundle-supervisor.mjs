import { execFileSync, spawnSync } from "node:child_process";
import {
    chmodSync,
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { bundleCuaDriver } from "./bundle-cua-driver.mjs";

// The exact supervisor shipped by this version of the shell. No release feed or boot agent.
const revision = "e63bcb9b6ae478a7b4d1d61a4a579e70ee98d538";
const desktop = resolve(import.meta.dirname, "..");
const cache = join(desktop, ".context", "supervisor");
const upstream = "https://github.com/slopus/happy-supervisor.git";

function buildSupervisor(platform, arch, resources) {
    const target = {
        "darwin-arm64": "aarch64-apple-darwin",
        "darwin-x64": "x86_64-apple-darwin",
        "linux-arm64": "aarch64-unknown-linux-gnu",
        "linux-x64": "x86_64-unknown-linux-gnu",
        "win32-x64": "x86_64-pc-windows-msvc",
    }[`${platform}-${arch}`];
    if (!target) throw new Error(`No bundled supervisor target for ${platform} ${arch}.`);
    const binary = platform === "win32" ? "happy-supervisor.exe" : "happy-supervisor";
    mkdirSync(cache, { recursive: true });
    const source = mkdtempSync(join(cache, "source-"));
    const options = { cwd: source, stdio: "inherit", windowsHide: true };
    try {
        // An adjacent checkout can supply the pinned object for offline builds. Never build its working tree.
        const sibling = resolve(desktop, "../../../happy-supervisor");
        const cached = join(cache, "repo");
        const available = (repo) =>
            existsSync(repo) &&
            spawnSync("git", ["-C", repo, "cat-file", "-e", `${revision}^{commit}`], {
                stdio: "ignore",
                windowsHide: true,
            }).status === 0;
        const repo = available(sibling) ? sibling : cached;
        const git = (...args) => execFileSync("git", ["-C", repo, ...args], options);
        if (repo === cached && !available(cached)) {
            if (!existsSync(cached)) execFileSync("git", ["init", "--bare", cached], options);
            git("fetch", "--depth=1", "--no-tags", upstream, revision);
        }
        git("archive", "--format=tar", `--output=${join(source, "source.tar")}`, revision);
        execFileSync("tar", ["-xf", "source.tar"], options);
        if (platform !== process.platform || arch !== process.arch) {
            execFileSync("rustup", ["target", "add", target], options);
        }
        const version = readFileSync(join(source, "deploy/VERSION"), "utf8").trim();
        const targetDir = join(cache, "target");
        execFileSync(
            "cargo",
            [
                "build",
                "--release",
                "--locked",
                "--bin",
                "happy-supervisor",
                "--target",
                target,
                "--target-dir",
                targetDir,
            ],
            {
                ...options,
                env: {
                    ...process.env,
                    HAPPY_SUPERVISOR_VERSION: `${version}-desktop.${revision.slice(0, 12)}`,
                },
            },
        );
        const folder = join(resources, "supervisor");
        mkdirSync(folder, { recursive: true });
        copyFileSync(join(targetDir, target, "release", binary), join(folder, binary));
        chmodSync(join(folder, binary), 0o755);
        for (const file of ["NOTICE", "src/sandbox/windows/LICENSE-codex", "vendor/yawc/LICENSE"]) {
            copyFileSync(join(source, file), join(folder, file.split("/").at(-1)));
        }
        return join(folder, binary);
    } finally {
        rmSync(source, { recursive: true, force: true });
    }
}

// electron-builder runs this once per target, before signing, including the hosted-renderer flavor.
export async function afterPack({ packager, appOutDir, electronPlatformName, arch }) {
    const { Arch } = createRequire(import.meta.url)("electron-builder");
    const resources = packager.getResourcesDir(appOutDir);
    const binaries = [
        buildSupervisor(electronPlatformName, Arch[arch], resources),
        await bundleCuaDriver(electronPlatformName, Arch[arch], resources),
    ];
    // Windows signing walks only app.asar.unpacked, so the programs beside it are signed here.
    if (electronPlatformName === "win32")
        for (const binary of binaries) await packager.signIf(binary);
}

if (import.meta.main)
    buildSupervisor(process.platform, process.arch, join(desktop, ".context", "resources"));
