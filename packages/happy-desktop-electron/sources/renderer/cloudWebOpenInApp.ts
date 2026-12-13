import {
    happyCloudWebAppLinkFormat,
    happyExternalLinkFormat,
    type HappyCloudWebLinkTarget,
} from "happy-desktop-state";

/** Whether the person dismissed the offer, which lasts as long as the page. */
export interface CloudWebOpenInAppStore {
    get(): boolean;
    subscribe(listener: () => void): () => void;
    dismiss(): void;
}

export function cloudWebOpenInAppStoreCreate(): CloudWebOpenInAppStore {
    const listeners = new Set<() => void>();
    let dismissed = false;
    return {
        get: () => dismissed,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        dismiss() {
            if (dismissed) return;
            dismissed = true;
            for (const listener of listeners) listener();
        },
    };
}

/** What the browser runs on: a phone with a store, or a computer. */
export type CloudWebDevice = "ios" | "android" | "computer";

/**
 * Which device this browser is, from what it says of itself: something we do
 * not own, so read here and carried as a value. iPadOS asks for the desktop
 * site and says "Macintosh"; only touch gives it away.
 */
export function cloudWebDevice(browser: {
    readonly userAgent: string;
    readonly maxTouchPoints: number;
}): CloudWebDevice {
    const agent = browser.userAgent;
    if (/iPhone|iPad|iPod/u.test(agent)) return "ios";
    if (/Android/u.test(agent)) return "android";
    if (/Macintosh/u.test(agent) && browser.maxTouchPoints > 1) return "ios";
    return "computer";
}

/**
 * Where "Open in app" sends the link this page was opened at. On a phone it
 * is the apps' own form, `happy://cloud/servers/<name>/<link>`: a link to
 * the page's own address would only reload it. On a computer it is the instance link the desktop app opens on
 * this server, `happy://<instanceId>/…`, which needs the instance this
 * server's health reports; nothing until it has.
 */
export function cloudWebOpenInAppHref(
    target: HappyCloudWebLinkTarget,
    instanceId: string | undefined,
    device: CloudWebDevice,
): string | undefined {
    if (device !== "computer") return happyCloudWebAppLinkFormat(target);
    if (instanceId === undefined) return undefined;
    const href = happyExternalLinkFormat(instanceId, target.url);
    return href === target.url ? undefined : href;
}
