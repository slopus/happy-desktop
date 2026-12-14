import { happyExternalLinkFormat, type HappyCloudWebLinkTarget } from "happy-desktop-state";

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

/** What this server's public health said, once it has; asked at most once. */
export interface CloudWebHealthStore<Health> {
    get(): Health | undefined;
    subscribe(listener: () => void): () => void;
}

export function cloudWebHealthStoreCreate<Health>(
    read: () => Promise<Health | undefined>,
): CloudWebHealthStore<Health> {
    const listeners = new Set<() => void>();
    let health: Health | undefined;
    let asked = false;
    return {
        get: () => health,
        subscribe(listener) {
            listeners.add(listener);
            if (!asked) {
                asked = true;
                void read().then((read) => {
                    if (read === undefined) return;
                    health = read;
                    for (const each of listeners) each();
                });
            }
            return () => listeners.delete(listener);
        },
    };
}

/**
 * Where "Open in Happy" sends the link this page was opened at, on phones and
 * computers alike: the instance link the apps open on this server,
 * `happy://<instanceId>/…`. A link to the page's own address would only
 * reload it, so without the instance there is nothing to open.
 */
export function cloudWebOpenInAppHref(
    target: HappyCloudWebLinkTarget,
    instanceId: string | undefined,
): string | undefined {
    if (instanceId === undefined) return undefined;
    const href = happyExternalLinkFormat(instanceId, target.url);
    return href === target.url ? undefined : href;
}
