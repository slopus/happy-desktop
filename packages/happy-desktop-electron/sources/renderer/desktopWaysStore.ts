/** Whether the welcome's ways stand over the app. */
export interface DesktopWaysSnapshot {
    readonly open: boolean;
}

/**
 * The sidebar's "+": the welcome's two ways, Local and Happy Cloud, over the
 * app with a close button, whatever this computer already has. Choosing a way
 * closes them; what it opens is the window's.
 */
export interface DesktopWaysStore {
    get(): DesktopWaysSnapshot;
    subscribe(listener: () => void): () => void;
    waysOpen(): void;
    /** The close button, Esc, or a way chosen. */
    waysClose(): void;
}

const CLOSED: DesktopWaysSnapshot = { open: false };
const OPEN: DesktopWaysSnapshot = { open: true };

export function desktopWaysStoreCreate(): DesktopWaysStore {
    const listeners = new Set<() => void>();
    let snapshot = CLOSED;
    const set = (next: DesktopWaysSnapshot): void => {
        if (next === snapshot) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        waysOpen: () => set(OPEN),
        waysClose: () => set(CLOSED),
    };
}
