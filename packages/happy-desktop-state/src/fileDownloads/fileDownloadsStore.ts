/**
 * The downloads surface: the files being saved to this machine that took long
 * enough to be worth showing, how far each has come, and how each ended.
 *
 * The host reads the bytes and reports through the private writer; the reader
 * only cancels, retries, or puts finished rows away. A cancel or a retry is the
 * reader's intent, so the store changes itself first and then tells its owner,
 * which stops or restarts the transfer. Following the state principles, the
 * constructor opens nothing: no timer, no request, no listener of its own.
 */
export type FileDownloadId = string & { readonly __brand: "FileDownloadId" };

export type FileDownloadSnapshot = {
    readonly id: FileDownloadId;
    /** The file's own name, as it will be saved. */
    readonly name: string;
    /** Bytes arrived so far. */
    readonly received: number;
    /** The whole file's size, where the source said; absent, the share is unknown. */
    readonly total?: number;
} & (
    | { readonly status: "downloading" }
    /** Every byte arrived and the file was handed to the machine to save. */
    | { readonly status: "saved" }
    | { readonly status: "failed"; readonly message: string }
);

export interface FileDownloadsSnapshot {
    /** Newest first. */
    readonly downloads: readonly FileDownloadSnapshot[];
}

export type FileDownloadsOutput =
    | { readonly type: "downloadCancelled"; readonly id: FileDownloadId }
    | { readonly type: "downloadRetried"; readonly id: FileDownloadId }
    | { readonly type: "downloadDismissed"; readonly id: FileDownloadId }
    | {
          readonly type: "downloadsFinishedCleared";
          readonly ids: readonly FileDownloadId[];
      };

export interface FileDownloadsStore {
    get(): FileDownloadsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Stops a download in flight and removes its row. */
    downloadCancel(id: FileDownloadId): void;
    /** Starts a failed download over from its first byte. */
    downloadRetry(id: FileDownloadId): void;
    /** Removes one finished or failed row. */
    downloadDismiss(id: FileDownloadId): void;
    /** Removes every finished and failed row, leaving downloads in flight. */
    downloadsFinishedClear(): void;
}

export interface FileDownloadsStoreOptions {
    readonly onOutput?: (output: FileDownloadsOutput) => void;
}

/** The store and the private writer its owner reports transfers through. */
export interface FileDownloadsStoreOwned {
    readonly store: FileDownloadsStore;
    /** A transfer that is worth showing, with what has arrived of it so far. */
    downloadStarted(name: string, received: number, total: number | undefined): FileDownloadId;
    downloadProgressed(id: FileDownloadId, received: number): void;
    downloadSaved(id: FileDownloadId): void;
    downloadFailed(id: FileDownloadId, message: string): void;
}

export function fileDownloadsStoreOwnedCreate(
    options: FileDownloadsStoreOptions = {},
): FileDownloadsStoreOwned {
    const onOutput = options.onOutput ?? (() => undefined);
    const listeners = new Set<() => void>();
    let snapshot: FileDownloadsSnapshot = { downloads: [] };
    let nextId = 0;

    const set = (downloads: readonly FileDownloadSnapshot[]): void => {
        snapshot = { downloads };
        for (const listener of listeners) listener();
    };
    const find = (id: FileDownloadId): FileDownloadSnapshot | undefined =>
        snapshot.downloads.find((download) => download.id === id);
    /** Replaces one row in place, keeping every other row's identity. */
    const replace = (id: FileDownloadId, next: FileDownloadSnapshot): void =>
        set(snapshot.downloads.map((download) => (download.id === id ? next : download)));
    const remove = (id: FileDownloadId): void =>
        set(snapshot.downloads.filter((download) => download.id !== id));
    const base = (download: FileDownloadSnapshot) => ({
        id: download.id,
        name: download.name,
        received: download.received,
        ...(download.total === undefined ? {} : { total: download.total }),
    });

    const store: FileDownloadsStore = {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        downloadCancel(id) {
            if (find(id)?.status !== "downloading") return;
            remove(id);
            onOutput({ type: "downloadCancelled", id });
        },
        downloadRetry(id) {
            const download = find(id);
            if (download?.status !== "failed") return;
            replace(id, { ...base(download), received: 0, status: "downloading" });
            onOutput({ type: "downloadRetried", id });
        },
        downloadDismiss(id) {
            const download = find(id);
            if (download === undefined || download.status === "downloading") return;
            remove(id);
            onOutput({ type: "downloadDismissed", id });
        },
        downloadsFinishedClear() {
            const cleared = snapshot.downloads
                .filter((download) => download.status !== "downloading")
                .map((download) => download.id);
            if (cleared.length === 0) return;
            set(snapshot.downloads.filter((download) => download.status === "downloading"));
            onOutput({ type: "downloadsFinishedCleared", ids: cleared });
        },
    };

    return {
        store,
        downloadStarted(name, received, total) {
            const id = `download-${String(++nextId)}` as FileDownloadId;
            set([
                {
                    id,
                    name,
                    received,
                    ...(total === undefined ? {} : { total }),
                    status: "downloading",
                },
                ...snapshot.downloads,
            ]);
            return id;
        },
        downloadProgressed(id, received) {
            const download = find(id);
            if (download?.status !== "downloading" || download.received === received) return;
            replace(id, { ...base(download), received, status: "downloading" });
        },
        downloadSaved(id) {
            const download = find(id);
            if (download?.status !== "downloading") return;
            replace(id, {
                ...base(download),
                ...(download.total === undefined ? {} : { received: download.total }),
                status: "saved",
            });
        },
        downloadFailed(id, message) {
            const download = find(id);
            if (download?.status !== "downloading") return;
            replace(id, { ...base(download), status: "failed", message });
        },
    };
}
