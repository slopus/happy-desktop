import type { PageCapture } from "happy-desktop-ui";

/**
 * The picture a `<webview>` hands back. It crosses from Electron's isolated
 * world as a proxy whose `Buffer` methods (`toPNG`, `toJPEG`, `toBitmap`)
 * throw in this context, so only its data URL is read.
 */
interface GuestImage {
    isEmpty(): boolean;
    toDataURL(): string;
}

/** A guest element that can draw its page into a picture. */
export interface CaptureGuestElement {
    readonly isConnected: boolean;
    capturePage(): Promise<GuestImage>;
}

async function guestImageBlob(guest: CaptureGuestElement | undefined): Promise<Blob> {
    // A guest taken out of the window has no page left to draw.
    if (!guest?.isConnected) throw new Error("The page is closed.");
    const image = await guest.capturePage();
    if (image.isEmpty()) throw new Error("The page has not been drawn yet.");
    // Decoded here rather than fetched: the window's policy connects to no `data:` address.
    const url = image.toDataURL();
    const base64 = url.slice(url.indexOf(",") + 1);
    return new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], {
        type: "image/png",
    });
}

/**
 * Screenshots and recording frames of the page in the guest `guest` names
 * at each call, read from the compositor through the webview's own
 * `capturePage`, which reads the page alone, never the window around it or
 * the rest of the screen.
 */
export function guestCaptureOf(guest: () => CaptureGuestElement | undefined): PageCapture {
    return {
        pageScreenshot: () => guestImageBlob(guest()),
        pageFrame: async () => createImageBitmap(await guestImageBlob(guest())),
    };
}
