import { fileDigest } from "../media/fileDigest.js";

/** The wait after the first failed download, doubled by each one after it. */
const RETRY_FIRST_MS = 1_000;
const RETRY_MAX_MS = 60_000;

/** What waits for one download, and how it asks for it. */
export interface HashedDownloadWaiter {
    readonly signal: AbortSignal;
    /**
     * Asks the server for the bytes; `null` when it serves no such ones. The
     * answer may be cached for good, so each `attempt`, counted from 0, is to
     * have an address of its own.
     */
    readonly read: (attempt: number, signal: AbortSignal) => Promise<Blob | null>;
    /** Called, and waited for, each time the server no longer serves them. */
    readonly gone: () => Promise<void>;
    /** Called after each try that failed; another follows by itself. */
    readonly failed?: () => void;
}

/** Bytes of one server, each downloaded once however many wait for them, and kept by hash. */
export interface HashedDownloads {
    /**
     * The bytes with this SHA-256: this device's copy, or else the server's,
     * asked for until they come or the waiter's `signal` aborts.
     */
    load(hash: string, waiter: HashedDownloadWaiter): Promise<Blob>;
    [Symbol.dispose](): void;
}

interface Waiting {
    readonly waiter: HashedDownloadWaiter;
    readonly ready: (bytes: Blob) => void;
}

interface Download {
    readonly waiting: Set<Waiting>;
    /** Kept after its waiters leave, so hashes that alternate during a deploy still back off. */
    failures: number;
    retryAt: number;
    running: boolean;
    timer?: ReturnType<typeof setTimeout>;
}

export function hashedDownloadsCreate(deps: {
    /** What they are, for the console. */
    readonly what: string;
    /** This device's copy, checked against its hash on every use. */
    readonly kept: (hash: string) => Promise<Blob | undefined> | Blob | undefined;
    readonly keep: (hash: string, bytes: Blob) => Promise<void> | void;
}): HashedDownloads {
    const life = new AbortController();
    const downloads = new Map<string, Download>();

    const verified = async (bytes: Blob | undefined, hash: string): Promise<Blob | undefined> =>
        bytes && (await fileDigest(bytes)) === hash ? bytes : undefined;

    const kept = async (hash: string): Promise<Blob | undefined> => {
        try {
            return await deps.kept(hash);
        } catch {
            return undefined;
        }
    };

    const attempt = async (hash: string, download: Download): Promise<void> => {
        download.running = true;
        try {
            // Another window may have stored it since the last try.
            let bytes = await verified(await kept(hash), hash);
            if (bytes === undefined) {
                const waiting = [...download.waiting];
                const asked = waiting[download.failures % waiting.length];
                if (!asked) return;
                const read = await asked.waiter.read(download.failures, life.signal);
                if (read === null) {
                    // What names the hash may have changed: that is read again first.
                    await Promise.allSettled(
                        [...download.waiting].map(({ waiter }) => waiter.gone()),
                    );
                    throw new Error("the server no longer serves it");
                }
                bytes = await verified(read, hash);
                if (bytes === undefined) throw new Error("its bytes do not match its hash");
                // What this device cannot keep is downloaded again another time.
                try {
                    await deps.keep(hash, bytes);
                } catch (error) {
                    console.warn(`${deps.what} was not kept: ${String(error)}`);
                }
            }
            downloads.delete(hash);
            const waiting = [...download.waiting];
            download.waiting.clear();
            for (const { ready } of waiting) ready(bytes);
        } catch (error) {
            if (life.signal.aborted) return;
            const delay = Math.min(RETRY_FIRST_MS * 2 ** download.failures, RETRY_MAX_MS);
            download.failures += 1;
            // Spread out, so windows that failed together do not all ask again together.
            download.retryAt = Date.now() + delay * (0.75 + Math.random() / 2);
            console.warn(`${deps.what} did not download: ${String(error)}`);
            for (const { waiter } of [...download.waiting]) waiter.failed?.();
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
        load(hash, waiter) {
            const { signal } = waiter;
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
                    download.waiting.delete(waiting);
                    if (download.waiting.size === 0) clearTimeout(download.timer);
                    reject(signal.reason);
                };
                const waiting: Waiting = {
                    waiter,
                    ready: (bytes) => {
                        signal.removeEventListener("abort", aborted);
                        resolve(bytes);
                    },
                };
                signal.addEventListener("abort", aborted, { once: true });
                download.waiting.add(waiting);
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

/** Small texts kept on this device by hash, such as preambles; it may lose or damage one. */
export interface HashedTextPersistence {
    read(hash: string): string | undefined;
    write(hash: string, text: string): void;
}

/** `hashedDownloadsCreate` over texts, which persist at once. */
export function hashedTextsCreate(deps: {
    readonly what: string;
    readonly persistence?: HashedTextPersistence;
}): {
    load(hash: string, waiter: HashedDownloadWaiter): Promise<string>;
    [Symbol.dispose](): void;
} {
    // Nothing is replaced or dropped, so a stored copy hashes to the same.
    const decode = async (bytes: Blob) =>
        new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
            await bytes.arrayBuffer(),
        );
    const downloads = hashedDownloadsCreate({
        what: deps.what,
        kept: (hash) => {
            const text = deps.persistence?.read(hash);
            return text === undefined ? undefined : new Blob([text]);
        },
        keep: async (hash, bytes) => deps.persistence?.write(hash, await decode(bytes)),
    });
    return {
        load: async (hash, waiter) => decode(await downloads.load(hash, waiter)),
        [Symbol.dispose]: () => downloads[Symbol.dispose](),
    };
}
