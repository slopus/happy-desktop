import { useSyncExternalStore } from "react";

interface WindowControlsOverlay extends EventTarget {
    readonly visible: boolean;
    getTitlebarAreaRect(): DOMRect;
}

const windowControlsOverlay = () =>
    (navigator as Navigator & { windowControlsOverlay?: WindowControlsOverlay })
        .windowControlsOverlay;

const captionTrailingGet = () => {
    const overlay = windowControlsOverlay();
    if (overlay?.visible !== true) return false;
    const area = overlay.getTitlebarAreaRect();
    return window.innerWidth - area.right > area.left;
};
const captionTrailingSubscribe = (listener: () => void) => {
    const overlay = windowControlsOverlay();
    overlay?.addEventListener("geometrychange", listener);
    return () => overlay?.removeEventListener("geometrychange", listener);
};

/**
 * Whether the window's caption buttons are drawn over its top-right corner, as
 * Windows draws them. The overlay's title-bar area is the window minus those
 * buttons, so they sit at whichever end it leaves the wider gap. macOS and
 * Linux report no visible overlay here.
 */
export function useWindowCaptionTrailing(): boolean {
    return useSyncExternalStore(captionTrailingSubscribe, captionTrailingGet, () => false);
}

/**
 * What the window shows under its caption buttons: the app's own chrome, whose
 * ground the buttons take, or a page that paints the whole window (the splash,
 * the onboarding sky), which shows through them.
 */
export type WindowCaptionGround = "chrome" | "page";

let shells = 0;
let covers = 0;
const groundListeners = new Set<() => void>();

const groundCount = (change: () => void) => {
    const before = windowCaptionGroundGet();
    change();
    if (windowCaptionGroundGet() !== before) for (const listener of groundListeners) listener();
};

/** Ref for a shell that draws the window's chrome. */
export function windowCaptionShellRef(element: HTMLElement | null): (() => void) | undefined {
    if (!element) return undefined;
    groundCount(() => (shells += 1));
    return () => groundCount(() => (shells -= 1));
}

/** Ref for a page that paints the whole window, over any shell. */
export function windowCaptionCoverRef(element: HTMLElement | null): (() => void) | undefined {
    if (!element) return undefined;
    groundCount(() => (covers += 1));
    return () => groundCount(() => (covers -= 1));
}

export function windowCaptionGroundGet(): WindowCaptionGround {
    return shells > 0 && covers === 0 ? "chrome" : "page";
}

export function windowCaptionGroundSubscribe(listener: () => void): () => void {
    groundListeners.add(listener);
    return () => groundListeners.delete(listener);
}
