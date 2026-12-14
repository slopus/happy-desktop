import type { HappyAgentCloudSignInListener } from "happy-desktop-state";
import type { HappyDesktopBridge } from "../shared/desktopContract";

/**
 * The shell's loopback listener for a Happy Cloud subscription sign-in that
 * redirects back to this computer, where the shell has one; an older shell
 * or the web has none, and signs in by device code.
 */
export function cloudSignInListenerOf(
    bridge: HappyDesktopBridge | undefined,
): HappyAgentCloudSignInListener | undefined {
    const open = bridge?.cloudSignInLoopbackOpen;
    const callback = bridge?.cloudSignInLoopbackCallback;
    const close = bridge?.cloudSignInLoopbackClose;
    if (!open || !callback || !close) return undefined;
    return {
        open: (ports, path) => open(ports, path),
        callback: (id, state) => callback(id, state),
        close: (id) => void close(id).catch(() => undefined),
    };
}
