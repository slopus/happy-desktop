import { createHash } from "node:crypto";
import {
    accessSync,
    chmodSync,
    closeSync,
    constants,
    copyFileSync,
    fsyncSync,
    openSync,
    readFileSync,
    realpathSync,
    renameSync,
    rmSync,
    statSync,
    type Stats,
} from "node:fs";
import { basename, dirname, isAbsolute, join, sep } from "node:path/posix";
import { spawnHidden } from "./childProcess";

/*
 * Replacing the AppImage that is running, and starting the new one.
 *
 * electron-updater checks, downloads and verifies a Linux update, but Happy
 * installs it. electron-updater deletes the old AppImage before it moves the
 * new one in, so a full disk loses the app; it renames a file whose name holds
 * a version, which breaks every launcher and link to it; and it starts the new
 * copy without its arguments while the old one still holds the single-instance
 * lock, so the new copy can quit into the old one. Here the new file takes the
 * old one's exact path in one rename, and the restart waits for the exit.
 */

type Environment = Readonly<Record<string, string | undefined>>;

/** The AppImage this process runs from. */
export interface LinuxAppImage {
    readonly path: string;
    /** The file as it was at launch, to notice when something else replaced it. */
    readonly identity: string;
}

/** A downloaded AppImage and the checksum its release's manifest gives it. */
export interface LinuxAppImageDownload {
    readonly path: string;
    /** Base64 SHA-512. */
    readonly sha512: string;
}

function fileIdentity(file: Stats): string {
    return [file.dev, file.ino, file.size, file.mtimeMs].join(":");
}

/**
 * The AppImage this process runs from, when Happy may replace it: nothing for
 * an extracted or repackaged app, or when the file or its folder is not
 * writable. `APPIMAGE` is inherited by every program an AppImage starts, so it
 * names Happy's own file only when `APPDIR`, set with it, holds this executable.
 */
export function linuxAppImageReplaceable(input: {
    environment: Environment;
    executablePath: string;
}): LinuxAppImage | undefined {
    const { APPIMAGE: named, APPDIR: mount } = input.environment;
    if (!named || !mount || !isAbsolute(named) || !isAbsolute(mount)) return undefined;
    try {
        if (!realpathSync(input.executablePath).startsWith(`${realpathSync(mount)}${sep}`))
            return undefined;
        // A link, such as Homebrew's, keeps pointing at the file it names.
        const path = realpathSync(named);
        const file = statSync(path);
        if (!file.isFile()) return undefined;
        accessSync(path, constants.W_OK);
        accessSync(dirname(path), constants.W_OK | constants.X_OK);
        return { path, identity: fileIdentity(file) };
    } catch {
        return undefined;
    }
}

/**
 * Puts the downloaded AppImage at the running one's path. The old file stays
 * whole until the new one is completely on disk beside it, and the running
 * process keeps reading the old one. When Homebrew or the person already
 * replaced the file since launch, theirs is kept, and must be one that starts.
 */
export function linuxAppImageReplace(image: LinuxAppImage, download: LinuxAppImageDownload): void {
    const superseded = (): boolean => {
        if (fileIdentity(statSync(image.path)) === image.identity) return false;
        accessSync(image.path, constants.X_OK);
        return true;
    };
    if (superseded()) return;
    const staged = join(dirname(image.path), `.${basename(image.path)}.${process.pid}.update`);
    try {
        rmSync(staged, { force: true });
        copyFileSync(download.path, staged, constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL);
        chmodSync(staged, (statSync(image.path).mode & 0o777) | constants.S_IXUSR);
        const handle = openSync(staged, "r");
        try {
            fsyncSync(handle);
        } finally {
            closeSync(handle);
        }
        // The download was verified when it arrived, maybe days ago, so the bytes
        // about to be installed are verified again. A bad download is deleted:
        // electron-updater would otherwise offer the same file for as long as it exists.
        if (
            createHash("sha512").update(readFileSync(staged)).digest("base64") !== download.sha512
        ) {
            rmSync(download.path, { force: true });
            throw new Error("The downloaded update is damaged.");
        }
        // Copying took a while; look again right before taking the file's place.
        if (superseded()) rmSync(staged);
        else renameSync(staged, image.path);
    } catch (error) {
        rmSync(staged, { force: true });
        throw error;
    }
    rmSync(download.path, { force: true });
}

/** The variables AppRun prepends the mounted AppImage's own folders to. */
const appRunPathVariables = [
    "PATH",
    "LD_LIBRARY_PATH",
    "XDG_DATA_DIRS",
    "GSETTINGS_SCHEMA_DIR",
] as const;

/** The environment this AppImage was started with, without what its mount added. */
function relaunchEnvironment(environment: Environment): Record<string, string | undefined> {
    const { APPDIR: mount, APPIMAGE: _path, ARGV0: _name, OWD: _directory, ...rest } = environment;
    if (!mount) return rest;
    const next: Record<string, string | undefined> = rest;
    for (const name of appRunPathVariables) {
        const kept = next[name]
            ?.split(":")
            .filter((entry) => entry !== mount && !entry.startsWith(`${mount}/`))
            .join(":");
        if (kept) next[name] = kept;
        else delete next[name];
    }
    // The AppImage runtime takes --appimage-extract-and-run out of the arguments.
    // A computer without FUSE needs it again, and only this folder's name tells.
    if (basename(mount).startsWith("appimage_extracted_")) next.APPIMAGE_EXTRACT_AND_RUN = "1";
    return next;
}

/**
 * Closes what it inherited, waits for process $1 to be gone, or dead and not yet
 * reaped, then runs the rest. Chromium's files are open in every child it does
 * not start itself: kept, they hold the old AppImage's mount and its ports for
 * as long as the new Happy runs. In bash, which AppRun needs anyway, because a
 * plain sh cannot close a descriptor above 9.
 */
const relaunchScript = `for path in /proc/$$/fd/*; do
    fd=\${path##*/}
    if [ "$fd" -gt 2 ]; then eval "exec $fd>&-"; fi
done 2>/dev/null
pid=$1; shift
while kill -0 "$pid" 2>/dev/null && ! grep -q '^State:.Z' "/proc/$pid/status" 2>/dev/null; do
    sleep 0.1
done
exec "$@"`;

/**
 * Starts the AppImage again once this process has exited, with the switches it
 * was started with, such as `--no-sandbox`. Anything else, such as a `happy://`
 * link, was that launch's own business and must not be opened twice.
 */
export function linuxAppImageRelaunch(input: {
    path: string;
    /** This process's arguments, without the executable. */
    arguments: readonly string[];
    environment: Environment;
}): void {
    const switches = input.arguments.filter((argument) => argument.startsWith("-"));
    const child = spawnHidden(
        "bash",
        ["-c", relaunchScript, "happy-restart", String(process.pid), input.path, ...switches],
        { detached: true, env: relaunchEnvironment(input.environment), stdio: "ignore" },
    );
    child.on("error", (error) => console.error("Happy could not restart itself.", error));
    child.unref();
}
