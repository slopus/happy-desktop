import { createRequire } from "node:module";
import { app, autoUpdater as electronAutoUpdater } from "electron";
import type { DesktopUpdateSnapshot } from "../shared/desktopContract";
import { desktopUpdateFeedResolve, type DesktopUpdatePlatform } from "./desktopUpdateFeed";
import {
    linuxAppImageRelaunch,
    linuxAppImageReplace,
    type LinuxAppImage,
    type LinuxAppImageDownload,
} from "./linuxAppImageUpdate";

const { autoUpdater } = createRequire(import.meta.url)(
    "electron-updater",
) as typeof import("electron-updater");

/** How long a quit waits for macOS to stage an update before it gives the update up. */
const INSTALL_STALLED_MS = 120_000;

export interface DesktopUpdater {
    check(): Promise<void>;
    /**
     * Returns whether a ready update took ownership of quitting. `stalled` runs
     * if that update then fails or never finishes, so the caller can quit itself.
     */
    install(runAfterInstall?: boolean, stalled?: () => void): boolean;
    previewUpdate(enabled: boolean): void;
}

export function desktopUpdaterCreate(input: {
    preview?: boolean;
    flavor: "standard" | "local-web";
    /** Absent for an app that cannot update itself: unpackaged, or no replaceable AppImage. */
    platform: DesktopUpdatePlatform | undefined;
    /** Why an installed app without a platform cannot update itself, for Settings. */
    unsupported: string | undefined;
    /** The running AppImage, which Happy replaces itself. Present exactly on Linux platforms. */
    appImage: LinuxAppImage | undefined;
    update: (snapshot: DesktopUpdateSnapshot) => void;
}): DesktopUpdater {
    let availableVersion: string | undefined;
    let updateReady = false;
    let appImageSha512: string | undefined;
    let appImageDownload: LinuxAppImageDownload | undefined;
    let preview = input.preview === true;
    let generation = 0;
    let activeGeneration = 0;
    let checking: Promise<void> | undefined;
    let downloadCancel: (() => void) | undefined;
    // Do not hand a download to Squirrel.Mac until an actual install/quit: once
    // Squirrel has staged it, disabling preview updates cannot revoke it. The
    // host's existing quit path calls install(false) for a still-allowed update.
    // On Windows the NSIS updater likewise only runs the downloaded installer,
    // after checking it carries the publisher pinned in app-update.yml.
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.allowPrerelease = preview;
    autoUpdater.allowDowngrade = false;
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
        appImageDownload =
            appImageSha512 === undefined
                ? undefined
                : { path: info.downloadedFile, sha512: appImageSha512 };
        input.update({ status: "downloaded", availableVersion });
    });
    autoUpdater.on("error", (error) => {
        if (activeGeneration !== generation) return;
        input.update({ status: "error", message: error.message });
    });
    const check = (): Promise<void> => {
        const platform = input.platform;
        if (!platform) {
            // Never left "idle", which reads as up to date.
            if (input.unsupported !== undefined)
                input.update({ status: "unsupported", message: input.unsupported });
            return Promise.resolve();
        }
        if (updateReady) return Promise.resolve();
        if (checking) return checking;
        activeGeneration = generation;
        checking = (async () => {
            try {
                input.update({ status: "checking" });
                const feed = await desktopUpdateFeedResolve({
                    preview,
                    flavor: input.flavor,
                    platform,
                });
                if (activeGeneration !== generation) return;
                autoUpdater.allowPrerelease = preview;
                autoUpdater.setFeedURL({
                    provider: "generic",
                    url: feed.url,
                    channel: input.flavor === "local-web" ? "nightly" : "latest",
                });
                const result = await autoUpdater.checkForUpdates();
                if (activeGeneration !== generation || !result?.isUpdateAvailable) return;
                // The release was chosen for this channel; a manifest naming any
                // other version is never installed, whichever way it differs.
                if (result.updateInfo.version !== feed.version)
                    throw new Error(
                        `Release v${feed.version} offers version ${result.updateInfo.version}.`,
                    );
                if (input.appImage) {
                    // An AppImage for another processor passes its own manifest's
                    // checksum, so the file must also be the one for this app.
                    const name = `Happy-${feed.version}-${process.arch}.AppImage`;
                    const [file, ...others] = result.updateInfo.files;
                    if (file?.url !== name || others.length > 0)
                        throw new Error(`Release v${feed.version} does not offer ${name}.`);
                    appImageSha512 = file.sha512;
                }
                downloadCancel = () => result.cancellationToken?.cancel();
                await autoUpdater.downloadUpdate(result.cancellationToken);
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
    /**
     * Replaces the running AppImage. A restart then quits Happy and opens the new
     * one; for a plain quit the caller keeps quitting. A failure leaves the old
     * AppImage in place and, when nothing is quitting, Happy running.
     */
    const appImageInstall = (
        appImage: LinuxAppImage,
        download: LinuxAppImageDownload | undefined,
        restart: boolean,
    ): boolean => {
        try {
            if (download === undefined) throw new Error("The downloaded update is missing.");
            linuxAppImageReplace(appImage, download);
        } catch (error) {
            console.error("Happy could not replace its AppImage.", error);
            // Nobody is left to tell while quitting, and telling opens a window.
            if (!restart) return false;
            input.update({
                status: "error",
                message: error instanceof Error ? error.message : "The update failed to install.",
            });
            return false;
        }
        if (!restart) return false;
        app.once("quit", () =>
            linuxAppImageRelaunch({
                path: appImage.path,
                arguments: process.argv.slice(1),
                environment: process.env,
            }),
        );
        // As electron-updater does on Windows, so the host knows why it is quitting.
        electronAutoUpdater.emit("before-quit-for-update");
        app.quit();
        return true;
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
        install(runAfterInstall = true, stalled) {
            if (!updateReady) return false;
            updateReady = false;
            if (input.appImage)
                return appImageInstall(input.appImage, appImageDownload, runAfterInstall);
            if (stalled) {
                autoUpdater.prependOnceListener("error", stalled);
                setTimeout(stalled, INSTALL_STALLED_MS);
            }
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
