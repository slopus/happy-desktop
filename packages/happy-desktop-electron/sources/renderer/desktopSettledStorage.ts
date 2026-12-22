/**
 * How long changes are gathered before they are written down.
 *
 * Dragging the panel or scrolling a transcript reports every settled step,
 * which is the right thing for the store — what is on screen must never lag the
 * pointer — and the wrong thing for storage, where it would mean a serialize
 * and a synchronous localStorage write per animation frame. The newest value
 * always wins and is always eventually written, so nothing is lost by waiting;
 * a drag simply costs one write instead of fifty.
 */
const WRITE_SETTLE_MS = 250;

/** One document kept in the window's localStorage, written at most once per interval. */
export interface DesktopSettledStorage<Document> {
    read(): Document | undefined;
    write(document: Document): void;
    /**
     * Drops a change not written yet, and any later one until the document is
     * read again: what it belonged to is being erased.
     */
    forget(): void;
}

/**
 * Lays what this window changed, from `previous` to `next`, over the document
 * storage holds now, which another window may have written since.
 */
export type DesktopSettledStorageMerge<Document> = (
    held: Document | undefined,
    previous: Document | undefined,
    next: Document,
) => Document;

/**
 * A document in the window's own storage under `key`, read as it was last
 * written. The first change starts one timer that is not restarted by later
 * changes, so a steady run of changes is written at most once every
 * `WRITE_SETTLE_MS`, plus right away when the window is hidden or left.
 *
 * Every window of the app shares this storage and keeps its own copy of the
 * document, so each write goes through `merge` rather than replacing what the
 * others wrote.
 */
export function desktopSettledStorageCreate<Document>(
    key: string,
    merge: DesktopSettledStorageMerge<Document>,
): DesktopSettledStorage<Document> {
    /** The document as this window last read or wrote it. */
    let previous: Document | undefined;
    let forgotten = false;
    let pending: Document | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const storedRead = (): Document | undefined => {
        try {
            const value = localStorage.getItem(key);
            return value ? (JSON.parse(value) as Document) : undefined;
        } catch {
            return undefined;
        }
    };

    const flush = (): void => {
        timer = undefined;
        const next = pending;
        pending = undefined;
        if (next === undefined) return;
        const merged = merge(storedRead(), previous, next);
        previous = next;
        try {
            localStorage.setItem(key, JSON.stringify(merged));
        } catch {
            // A storage-denied renderer still keeps the document on screen for
            // as long as this window stays open.
        }
    };

    // A window closing mid-settle would otherwise drop the last change. Both
    // events are used because neither fires reliably alone: `pagehide` covers a
    // navigation away, and `visibilitychange` covers a window simply being
    // hidden and then killed.
    const flushNow = (): void => {
        if (timer === undefined) return;
        clearTimeout(timer);
        flush();
    };
    window.addEventListener("pagehide", flushNow);
    window.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") flushNow();
    });

    return {
        read() {
            forgotten = false;
            previous = storedRead();
            return previous;
        },
        write(next) {
            if (forgotten) return;
            pending = next;
            if (timer !== undefined) return;
            timer = setTimeout(flush, WRITE_SETTLE_MS);
        },
        forget() {
            forgotten = true;
            pending = undefined;
            previous = undefined;
            clearTimeout(timer);
            timer = undefined;
        },
    };
}
