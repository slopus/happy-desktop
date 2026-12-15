import {
    fileDownloadsStoreOwnedCreate,
    type FileDownloadId,
    type FileDownloadsStore,
} from "happy-desktop-state";

/**
 * How long a download runs before it is shown. A file that arrives sooner was
 * never waited on, and a row that appears and finishes in the same breath
 * would only make the footer flicker.
 */
const SHOWN_AFTER_MS = 400;
/** How often a shown download's progress reaches the store while bytes stream in. */
const PROGRESS_EVERY_MS = 100;

/** One transfer the downloads list can stop or start over. */
interface Transfer {
    abort: AbortController;
    readonly restart: () => void;
}
const transfers = new Map<FileDownloadId, Transfer>();

const downloads = fileDownloadsStoreOwnedCreate({
    onOutput: (output) => {
        switch (output.type) {
            case "downloadCancelled":
                transfers.get(output.id)?.abort.abort();
                transfers.delete(output.id);
                return;
            case "downloadRetried":
                transfers.get(output.id)?.restart();
                return;
            // A row put away no longer needs its transfer kept for a retry.
            case "downloadDismissed":
                transfers.delete(output.id);
                return;
            case "downloadsFinishedCleared":
                for (const id of output.ids) transfers.delete(id);
                return;
        }
    },
});

/** The files being saved to this machine that took long enough to show, for the whole window. */
export const fileDownloadsStore: FileDownloadsStore = downloads.store;

/**
 * Saves one workspace file to the reader's machine under its own name.
 *
 * The bytes are handed to the anchor as a same-document object URL rather than
 * as the address they are served from: a `download` attribute is ignored for a
 * cross-origin address, and the browser would then navigate the whole app to
 * the file instead of saving it. A text source is the copy already in hand; an
 * address is read once, the same way the preview itself reads it, and a read
 * that takes a while is shown in the downloads list with its progress until
 * the reader stops it or it ends. A download the reader stopped resolves
 * rather than rejects: nothing went wrong.
 */
export async function fileDownload(
    path: string,
    source:
        | { readonly type: "text"; readonly text: string }
        | { readonly type: "url"; readonly url: string }
        | { readonly type: "blob"; readonly blob: Blob },
): Promise<void> {
    const name = path.slice(path.lastIndexOf("/") + 1);
    if (source.type === "text") blobSave(name, new Blob([source.text], { type: "text/plain" }));
    else if (source.type === "blob") blobSave(name, source.blob);
    else await urlDownload(name, source.url);
}

/**
 * Reads an address whole, then saves it. Once shown, the row follows the read;
 * a retry from the row reads the address again into the same row.
 */
async function urlDownload(name: string, url: string): Promise<void> {
    let id: FileDownloadId | undefined;
    const attempt = async (abort: AbortController): Promise<"saved" | "cancelled"> => {
        let received = 0;
        let total: number | undefined;
        let reported = 0;
        const shownTimer =
            id === undefined
                ? setTimeout(() => {
                      id = downloads.downloadStarted(name, received, total);
                      transfers.set(id, transfer);
                  }, SHOWN_AFTER_MS)
                : undefined;
        try {
            const response = await fetch(url, { signal: abort.signal });
            if (!response.ok) throw new Error(await refusalRead(response));
            // A preview may stream ranges, but a save must contain the whole file.
            // `ok` includes 206, which would silently save a truncated recording.
            if (response.status === 206)
                throw new Error("Only part of the file arrived. Please try downloading it again.");
            const length = Number(response.headers.get("content-length"));
            total = Number.isFinite(length) && length > 0 ? length : undefined;
            const chunks: Uint8Array<ArrayBuffer>[] = [];
            const reader = response.body?.getReader();
            if (reader === undefined) chunks.push(new Uint8Array(await response.arrayBuffer()));
            else
                for (;;) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    chunks.push(value);
                    received += value.byteLength;
                    const now = Date.now();
                    if (id !== undefined && now - reported >= PROGRESS_EVERY_MS) {
                        reported = now;
                        downloads.downloadProgressed(id, received);
                    }
                }
            clearTimeout(shownTimer);
            if (abort.signal.aborted) return "cancelled";
            blobSave(
                name,
                new Blob(chunks, {
                    type: response.headers.get("content-type") ?? "application/octet-stream",
                }),
            );
            if (id !== undefined) {
                downloads.downloadSaved(id);
                transfers.delete(id);
            }
            return "saved";
        } catch (error) {
            clearTimeout(shownTimer);
            if (abort.signal.aborted) return "cancelled";
            if (id !== undefined)
                downloads.downloadFailed(
                    id,
                    error instanceof Error ? error.message : "The file could not be downloaded.",
                );
            throw error;
        }
    };
    const transfer: Transfer = {
        abort: new AbortController(),
        // A retry is the reader's own act from the list, so its outcome is the
        // row's to show; nothing is waiting on it.
        restart: () => {
            transfer.abort = new AbortController();
            void attempt(transfer.abort).catch(() => undefined);
        },
    };
    await attempt(transfer.abort);
}

function blobSave(name: string, blob: Blob): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    // The save may read the blob after the click returns, so the URL outlives
    // the call by a margin instead of being revoked the moment it is used.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** What the server said when it refused the file, or the status where it said nothing readable. */
async function refusalRead(response: Response): Promise<string> {
    const fallback = `The file could not be downloaded (${String(response.status)}).`;
    try {
        const body: unknown = await response.json();
        return typeof body === "object" &&
            body !== null &&
            "error" in body &&
            typeof body.error === "string"
            ? body.error
            : fallback;
    } catch {
        return fallback;
    }
}
