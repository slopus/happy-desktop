import type {
    HappyAgentWidgetFilePersistence,
    HappyAgentWidgetPageStylePersistence,
    HappyAgentWidgetPreamblePersistence,
} from "happy-desktop-state";

/*
 * What widgets need on this device, by the hash of its bytes. One entry serves
 * every server, because a hash names the same bytes everywhere, and whoever
 * reads one checks it against its hash.
 */

/** How many texts of a kind are kept: the servers of one window may each name another. */
const KEPT_COUNT = 4;

/** Texts in the window's own storage, under `prefix`. */
function textPersistence(prefix: string): HappyAgentWidgetPageStylePersistence {
    /** When an entry was last used, which leads it on a line of its own. */
    const usedAt = (key: string): number =>
        Number.parseInt(localStorage.getItem(key) ?? "", 10) || 0;
    /** The entries, last used first. */
    const keys = (): string[] =>
        Object.keys(localStorage)
            .filter((name) => name.startsWith(prefix))
            .sort((a, b) => usedAt(b) - usedAt(a));
    const read = (hash: string): string | undefined => {
        try {
            const key = `${prefix}${hash}`;
            const entry = localStorage.getItem(key);
            if (entry === null) return undefined;
            const text = entry.slice(entry.indexOf("\n") + 1);
            localStorage.setItem(key, `${String(Date.now())}\n${text}`);
            return text;
        } catch {
            return undefined;
        }
    };
    return {
        read,
        write(hash, text) {
            try {
                const key = `${prefix}${hash}`;
                const others = keys().filter((name) => name !== key);
                for (const name of others.slice(KEPT_COUNT - 1)) localStorage.removeItem(name);
                localStorage.setItem(key, `${String(Date.now())}\n${text}`);
            } catch {
                // Storage-denied windows download it again.
            }
        },
        newest() {
            try {
                const hash = keys()[0]?.slice(prefix.length);
                const text = hash === undefined ? undefined : read(hash);
                return hash === undefined || text === undefined ? undefined : { hash, text };
            } catch {
                return undefined;
            }
        },
    };
}

/** The preambles of widgets' scripts. */
export const happyAgentWidgetPreamblePersistence: HappyAgentWidgetPreamblePersistence =
    textPersistence("happy.widget-preamble.v1:");

/** The base styles of widgets' pages. */
export const happyAgentWidgetPageStylePersistence: HappyAgentWidgetPageStylePersistence =
    textPersistence("happy.widget-page-style.v1:");

const FILES_DATABASE = "happy.widget-files.v1";
/** The most widgets' files may take on this device: twenty full widgets. */
const FILES_MAX_BYTES = 256 * 1024 * 1024;

interface FileUse {
    readonly digest: string;
    readonly size: number;
    readonly usedAt: number;
}

let filesDatabase: Promise<IDBDatabase> | undefined;

function filesOpen(): Promise<IDBDatabase> {
    return (filesDatabase ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(FILES_DATABASE, 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore("bytes");
            // Apart from the bytes, so choosing what to drop reads none of them.
            request.result
                .createObjectStore("uses", { keyPath: "digest" })
                .createIndex("usedAt", "usedAt");
        };
        request.onerror = () => {
            filesDatabase = undefined;
            reject(request.error ?? new Error("The store did not open."));
        };
        request.onsuccess = () => {
            const database = request.result;
            const gone = () => {
                database.close();
                filesDatabase = undefined;
            };
            database.onversionchange = gone;
            database.onclose = gone;
            resolve(database);
        };
    }));
}

async function filesTransaction<T>(
    mode: IDBTransactionMode,
    run: (bytes: IDBObjectStore, uses: IDBObjectStore, finish: (value: T) => void) => void,
): Promise<T | undefined> {
    const database = await filesOpen();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction(["bytes", "uses"], mode);
        let result: T | undefined;
        transaction.oncomplete = () => resolve(result);
        transaction.onabort = () => reject(transaction.error ?? new Error("The store stopped."));
        run(transaction.objectStore("bytes"), transaction.objectStore("uses"), (value) => {
            result = value;
        });
    });
}

/** Widgets' pictures and pages. The least recently shown go when they take too much room. */
export const happyAgentWidgetFilePersistence: HappyAgentWidgetFilePersistence = {
    read: (digest) =>
        filesTransaction<Blob>("readwrite", (bytes, uses, finish) => {
            const request = bytes.get(digest);
            request.onsuccess = () => {
                const held: unknown = request.result;
                if (!(held instanceof Blob)) return;
                uses.put({ digest, size: held.size, usedAt: Date.now() } satisfies FileUse);
                finish(held);
            };
        }),
    async write(digest, blob) {
        if (blob.size > FILES_MAX_BYTES) return;
        await filesTransaction<void>("readwrite", (bytes, uses) => {
            bytes.put(blob, digest);
            uses.put({ digest, size: blob.size, usedAt: Date.now() } satisfies FileUse);
            let total = 0;
            // From the last shown back: whatever no longer fits goes.
            const request = uses.index("usedAt").openCursor(null, "prev");
            request.onsuccess = () => {
                const cursor = request.result;
                if (!cursor) return;
                const use = cursor.value as FileUse;
                total += use.size;
                if (total > FILES_MAX_BYTES && use.digest !== digest) {
                    bytes.delete(use.digest);
                    cursor.delete();
                }
                cursor.continue();
            };
        });
    },
};

/** Drops every kept file: which server each came from is not known. The others download theirs again. */
export function happyAgentWidgetFilesErase(): void {
    if (typeof indexedDB !== "undefined") indexedDB.deleteDatabase(FILES_DATABASE);
}
