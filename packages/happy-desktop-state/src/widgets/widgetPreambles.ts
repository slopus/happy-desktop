import { fileDigest } from "../media/fileDigest.js";
import type { HappyAgentWidgetPreamblePersistence } from "./widgetTypes.js";

/** The wait after the first failed download, doubled by each one after it. */
const RETRY_FIRST_MS = 1_000;
const RETRY_MAX_MS = 60_000;

/** The preambles of one server, each downloaded once however many scripts wait for it. */
export interface WidgetPreambles {
    /**
     * The preamble with this hash: this device's copy, or else the server's,
     * asked for until it comes or `signal` aborts. `gone` is called, and waited
     * for, each time the server no longer serves it.
     */
    load(
        hash: string,
        waiter: { readonly signal: AbortSignal; readonly gone: () => Promise<void> },
    ): Promise<string>;
    [Symbol.dispose](): void;
}

interface Waiter {
    readonly ready: (text: string) => void;
    readonly gone: () => Promise<void>;
}

interface Download {
    readonly waiting: Set<Waiter>;
    /** Kept after its waiters leave, so hashes that alternate during a deploy still back off. */
    failures: number;
    retryAt: number;
    running: boolean;
    timer?: ReturnType<typeof setTimeout>;
}

/** The text of these bytes, or undefined when they are not the ones the hash names. */
async function verified(bytes: Blob, hash: string): Promise<string | undefined> {
    if ((await fileDigest(bytes)) !== hash) return undefined;
    // Nothing is replaced or dropped, so a stored copy hashes to the same.
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
        await bytes.arrayBuffer(),
    );
}

export function widgetPreamblesCreate(deps: {
    /**
     * Asks the widgets' own server for a preamble; `null` when it serves no
     * such one. `attempt` counts from 0, and each has an address of its own.
     */
    readonly read: (hash: string, attempt: number, signal: AbortSignal) => Promise<Blob | null>;
    /** Where they are kept on this device; absent downloads them again on each start. */
    readonly persistence?: HappyAgentWidgetPreamblePersistence;
}): WidgetPreambles {
    const life = new AbortController();
    const downloads = new Map<string, Download>();

    /** This device's copy, checked again on every use. */
    const kept = async (hash: string): Promise<string | undefined> => {
        const text = deps.persistence?.read(hash);
        return text === undefined ? undefined : verified(new Blob([text]), hash);
    };

    const attempt = async (hash: string, download: Download): Promise<void> => {
        download.running = true;
        try {
            // Another window may have stored it since the last try.
            let text = await kept(hash);
            if (text === undefined) {
                const bytes = await deps.read(hash, download.failures, life.signal);
                if (bytes === null) {
                    // A deploy may have changed the hash: the widgets are read again first.
                    await Promise.allSettled([...download.waiting].map((waiter) => waiter.gone()));
                    throw new Error("the server no longer serves it");
                }
                text = await verified(bytes, hash);
                if (text === undefined) throw new Error("its bytes do not match its hash");
                deps.persistence?.write(hash, text);
            }
            downloads.delete(hash);
            const waiting = [...download.waiting];
            download.waiting.clear();
            for (const waiter of waiting) waiter.ready(text);
        } catch (error) {
            if (life.signal.aborted) return;
            const delay = Math.min(RETRY_FIRST_MS * 2 ** download.failures, RETRY_MAX_MS);
            download.failures += 1;
            // Spread out, so windows that failed together do not all ask again together.
            download.retryAt = Date.now() + delay * (0.75 + Math.random() / 2);
            console.warn(`The preamble of widgets' scripts did not download: ${String(error)}`);
        } finally {
            download.running = false;
        }
        next(hash, download);
    };

    /** Tries now, or once the wait after the last failure is over, while anyone waits. */
    const next = (hash: string, download: Download): void => {
        clearTimeout(download.timer);
        if (download.running || download.waiting.size === 0 || life.signal.aborted) return;
        const wait = download.retryAt - Date.now();
        if (wait <= 0) void attempt(hash, download);
        else download.timer = setTimeout(() => next(hash, download), wait);
    };

    return {
        load(hash, { signal, gone }) {
            return new Promise((resolve, reject) => {
                if (signal.aborted) {
                    reject(signal.reason);
                    return;
                }
                const download = downloads.get(hash) ?? {
                    waiting: new Set(),
                    failures: 0,
                    retryAt: 0,
                    running: false,
                };
                downloads.set(hash, download);
                const aborted = () => {
                    download.waiting.delete(waiter);
                    if (download.waiting.size === 0) clearTimeout(download.timer);
                    reject(signal.reason);
                };
                const waiter: Waiter = {
                    ready: (text) => {
                        signal.removeEventListener("abort", aborted);
                        resolve(text);
                    },
                    gone,
                };
                signal.addEventListener("abort", aborted, { once: true });
                download.waiting.add(waiter);
                next(hash, download);
            });
        },
        [Symbol.dispose]() {
            life.abort();
            for (const download of downloads.values()) clearTimeout(download.timer);
            downloads.clear();
        },
    };
}
