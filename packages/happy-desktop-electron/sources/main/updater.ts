import { appendFileSync, mkdirSync, renameSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { format } from "node:util";
import type { Logger } from "electron-updater";
import type { DesktopUpdateSnapshot } from "../shared/desktopContract";
import { desktopUpdateFeedResolve, type DesktopUpdatePlatform } from "./desktopUpdateFeed";

const { autoUpdater, CancellationToken } = createRequire(import.meta.url)(
    "electron-updater",
) as typeof import("electron-updater");

/** The feed lookup and manifest check together; a stalled one is abandoned and retried later. */
const UPDATE_CHECK_TIMEOUT_MS = 2 * 60 * 1000;
/** A download that reports no progress for this long is cancelled. */
const UPDATE_DOWNLOAD_STALL_MS = 5 * 60 * 1000;
/** The updater log rolls over to `<name>.old` beyond this size, so it keeps at most twice it. */
const UPDATE_LOG_MAX_BYTES = 1024 * 1024;

export interface DesktopUpdater {
    check(): Promise<void>;
    /** Returns whether a ready update took ownership of quitting. */
    install(runAfterInstall?: boolean): boolean;
    previewUpdate(enabled: boolean): void;
}

export function desktopUpdaterCreate(input: {
    preview?: boolean;
    flavor: "standard" | "local-web";
    /** Absent for a build that has no published update manifests: unpackaged, or Linux. */
    platform: DesktopUpdatePlatform | undefined;
    /** File electron-updater logs to, so a stuck update leaves evidence behind. */
    logPath: string;
    update: (snapshot: DesktopUpdateSnapshot) => void;
}): DesktopUpdater {
    let availableVersion: string | undefined;
    let updateReady = false;
    let preview = input.preview === true;
    let generation = 0;
    let activeGeneration = 0;
    let checking: Promise<void> | undefined;
    let downloadCancel: (() => void) | undefined;
    let downloadProgressed: (() => void) | undefined;
    // Do not hand a download to Squirrel.Mac until an actual install/quit: once
    // Squirrel has staged it, disabling preview updates cannot revoke it. The
    // host's existing quit path calls install(false) for a still-allowed update.
    // On Windows the NSIS updater likewise only runs the downloaded installer,
    // after checking it carries the publisher pinned in app-update.yml.
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.allowPrerelease = preview;
    autoUpdater.allowDowngrade = false;
    autoUpdater.logger = updaterLogCreate(input.logPath);
    autoUpdater.on("checking-for-update", () => {
        if (activeGeneration !== generation) return;
        input.update({ status: "checking" });
    });
    autoUpdater.on("update-not-available", () => {
        if (activeGeneration !== generation) return;
        availableVersion = undefined;
        input.update({ status: "idle" });
    });
    autoUpdater.on("update-available", (info) => {
        if (activeGeneration !== generation) return;
        availableVersion = info.version;
        input.update({ status: "available", availableVersion });
    });
    autoUpdater.on("download-progress", (progress) => {
        if (activeGeneration !== generation) return;
        downloadProgressed?.();
        input.update({
            status: "downloading",
            ...(availableVersion ? { availableVersion } : {}),
            downloadedFraction: progress.percent / 100,
            message: `${Math.round(progress.percent)}% downloaded`,
        });
    });
    autoUpdater.on("update-downloaded", (info) => {
        if (activeGeneration !== generation) return;
        availableVersion = info.version;
        updateReady = true;
        input.update({ status: "downloaded", availableVersion });
    });
    autoUpdater.on("error", (error) => {
        if (activeGeneration !== generation) return;
        input.update({ status: "error", message: error.message });
    });
    const check = (): Promise<void> => {
        const platform = input.platform;
        if (!platform || updateReady) return Promise.resolve();
        if (checking) return checking;
        activeGeneration = generation;
        checking = (async () => {
            try {
                input.update({ status: "checking" });
                // Neither the feed lookup nor electron-updater's own request is
                // guaranteed to settle, and a check that never settles would
                // block every later one.
                const lookup = await timeLimit(
                    (async () => {
                        const feed = await desktopUpdateFeedResolve({
                            preview,
                            flavor: input.flavor,
                            platform,
                        });
                        if (activeGeneration !== generation) return undefined;
                        autoUpdater.allowPrerelease = preview;
                        autoUpdater.setFeedURL({
                            provider: "generic",
                            url: feed.url,
                            channel: input.flavor === "local-web" ? "nightly" : "latest",
                        });
                        return { feed, result: await autoUpdater.checkForUpdates() };
                    })(),
                    UPDATE_CHECK_TIMEOUT_MS,
                    "Update check timed out.",
                );
                if (!lookup || activeGeneration !== generation) return;
                const { feed, result } = lookup;
                if (!result?.isUpdateAvailable) {
                    availableVersion = undefined;
                    input.update({ status: "idle" });
                    return;
                }
                // The release was chosen for this channel; a manifest naming any
                // other version is never installed, whichever way it differs.
                if (result.updateInfo.version !== feed.version)
                    throw new Error(
                        `Release v${feed.version} offers version ${result.updateInfo.version}.`,
                    );
                const cancellationToken = result.cancellationToken ?? new CancellationToken();
                downloadCancel = () => cancellationToken.cancel();
                let stalled = false;
                let stallTimer: ReturnType<typeof setTimeout> | undefined;
                downloadProgressed = () => {
                    clearTimeout(stallTimer);
                    stallTimer = setTimeout(() => {
                        stalled = true;
                        cancellationToken.cancel();
                    }, UPDATE_DOWNLOAD_STALL_MS);
                };
                downloadProgressed();
                try {
                    await autoUpdater.downloadUpdate(cancellationToken);
                } catch (error) {
                    if (stalled) throw new Error("Update download stopped making progress.");
                    throw error;
                } finally {
                    clearTimeout(stallTimer);
                    downloadProgressed = undefined;
                }
            } catch (error) {
                if (activeGeneration !== generation) return;
                input.update({
                    status: "error",
                    message:
                        error instanceof Error ? error.message : "Desktop update lookup failed.",
                });
                throw error;
            } finally {
                checking = undefined;
                downloadCancel = undefined;
                if (activeGeneration !== generation) void check().catch(() => undefined);
            }
        })();
        return checking;
    };
    return {
        check,
        previewUpdate(enabled) {
            if (preview === enabled) return;
            preview = enabled;
            generation += 1;
            updateReady = false;
            availableVersion = undefined;
            autoUpdater.autoInstallOnAppQuit = false;
            downloadCancel?.();
            input.update({ status: "idle" });
            void check().catch(() => undefined);
        },
        install(runAfterInstall = true) {
            if (!updateReady) return false;
            updateReady = false;
            autoUpdater.autoRunAppAfterInstall = runAfterInstall;
            // Windows always installs silently: nothing but Happy's own update UI
            // is ever shown (master-plans/12-windows.md). A restart reopens Happy
            // once the installer finishes; a plain quit leaves it closed. macOS
            // ignores the silent flag.
            autoUpdater.quitAndInstall(true, runAfterInstall);
            return true;
        },
    };
}

function timeLimit<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    return Promise.race([
        promise,
        new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error(message)), ms);
        }),
    ]).finally(() => clearTimeout(timer));
}

function updaterLogCreate(path: string): Logger {
    const write = (level: string, message: unknown) => {
        try {
            mkdirSync(dirname(path), { recursive: true });
            if ((statSync(path, { throwIfNoEntry: false })?.size ?? 0) > UPDATE_LOG_MAX_BYTES)
                renameSync(path, `${path}.old`);
            appendFileSync(path, `${new Date().toISOString()} [${level}] ${format(message)}\n`);
        } catch {
            // Logging is evidence only; it never interferes with updating.
        }
    };
    return {
        info: (message) => write("info", message),
        warn: (message) => write("warn", message),
        error: (message) => write("error", message),
        debug: (message) => write("debug", message),
    };
}
