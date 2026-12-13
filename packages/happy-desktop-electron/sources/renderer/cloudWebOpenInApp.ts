import {
    happyCloudWebLinkFormat,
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

/** A phone's browser, whose installed Happy app claims the server's web links itself. */
const PHONE = /\b(?:iPhone|iPad|iPod|Android)\b/u;

/**
 * Where "Open in app" sends the link this page was opened at. On a phone it
 * is the web link itself, which the installed app claims as a Universal or
 * App Link. On a computer it is the instance link the desktop app opens on
 * this server, `happy://<instanceId>/…`, which needs the instance this
 * server's health reports; nothing until it has.
 */
export function cloudWebOpenInAppHref(
    target: HappyCloudWebLinkTarget,
    instanceId: string | undefined,
    userAgent: string,
): string | undefined {
    if (PHONE.test(userAgent)) return happyCloudWebLinkFormat(target.webOrigin, target.url);
    if (instanceId === undefined) return undefined;
    const href = happyExternalLinkFormat(instanceId, target.url);
    return href === target.url ? undefined : href;
}
