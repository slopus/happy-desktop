import type { AnalyticsDesktopOs } from "happy-desktop-analytics";

/**
 * The operating system this window runs on. The browser is not ours and gives
 * no typed answer, so this boundary reads its platform string once. Electron
 * ships for these three only, and the rest of its builds are Linux ones.
 */
export function desktopOs(): AnalyticsDesktopOs {
    const platform = (
        (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
            ?.platform ?? navigator.platform
    ).toLowerCase();
    if (platform.startsWith("mac")) return "mac";
    if (platform.startsWith("win")) return "win";
    return "linux";
}
