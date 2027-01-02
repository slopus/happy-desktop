import { t } from "happy-desktop-i18n";
import {
    fileDownloadsStoreOwnedCreate,
    type FileDownloadId,
    type FileDownloadsStore,
} from "happy-desktop-state";
import { addressRead } from "./addressRead";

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
 * An address is streamed straight into the file the reader picks, so a file
 * of any size passes through without being held here. It may still be on its
 * way: the reader is asked where to save at once, while their click still
 * lets the window ask, and the address is awaited after. Where the window
 * cannot ask, a same-origin address is handed to the browser's own download,
 * which streams it to disk just as well; only a cross-origin address is read
 * whole and saved as a same-document object URL, because a `download`
 * attribute is ignored for a cross-origin address and the browser would then
 * navigate the whole app to the file instead of saving it. A text source is
 * the copy already in hand; an address is read once, the same way the preview
 * itself reads it, and a read that takes a while is shown in the downloads
 * list with its progress until the reader stops it or it ends. A download the
 * reader stopped resolves rather than rejects: nothing went wrong.
 */
export async function fileDownload(
    path: string,
    source:
        | { readonly type: "text"; readonly text: string }
        | { readonly type: "url"; readonly url: string | Promise<string> }
        | { readonly type: "blob"; readonly blob: Blob },
): Promise<void> {
    const name = path.slice(path.lastIndexOf("/") + 1);
    if (source.type === "text")
        await contentSave(name, new Blob([source.text], { type: "text/plain" }));
    else if (source.type === "blob") await contentSave(name, source.blob);
    else await urlDownload(name, source.url);
}

/**
 * Saves content already in hand to the file the reader picks, or, where the
 * window cannot ask, through the browser's own download.
 */
async function contentSave(name: string, blob: Blob): Promise<void> {
    const target = await saveTargetPick(name);
    if (target === "cancelled") return;
    if (target === undefined) {
        blobSave(name, blob);
        return;
    }
    let id: FileDownloadId | undefined;
    const attempt = async (): Promise<void> => {
        let writable: SaveFileWritable | undefined;
        try {
            writable = await target.createWritable();
            await writable.write(new Uint8Array(await blob.arrayBuffer()));
            await writable.close();
            if (id === undefined) return;
            downloads.downloadSaved(id);
            transfers.delete(id);
        } catch (error) {
            await writable?.abort().catch(() => undefined);
            id ??= transferShow(name, transfer, blob.size);
            downloads.downloadFailed(id, failureMessage(error));
            throw error;
        }
    };
    const transfer: Transfer = {
        abort: new AbortController(),
        restart: () => void attempt().catch(() => undefined),
    };
    await attempt();
}

/** Puts a transfer in the downloads list, where it can be stopped or started over. */
function transferShow(
    name: string,
    transfer: Transfer,
    total: number | undefined,
    received = 0,
): FileDownloadId {
    const id = downloads.downloadStarted(name, received, total);
    transfers.set(id, transfer);
    return id;
}

function failureMessage(error: unknown): string {
    return error instanceof Error ? error.message : t().app.download.failed;
}

/** The part of the File System Access API a save uses; not yet in TypeScript's DOM types. */
interface SaveFileWritable {
    write(chunk: Uint8Array<ArrayBuffer>): Promise<void>;
    close(): Promise<void>;
    abort(): Promise<void>;
}
interface SaveFileHandle {
    createWritable(): Promise<SaveFileWritable>;
}
type SaveFilePicker = (options: {
    readonly id: string;
    readonly startIn: "downloads";
    readonly suggestedName: string;
}) => Promise<SaveFileHandle>;

/**
 * The picker's memory of where the reader last saved. Under one id the browser
 * reopens the folder last chosen, and only the very first save starts in
 * Downloads; without one it would start in Documents every time.
 */
const SAVE_PICKER_ID = "happy-file-save";

/**
 * Where the reader wants the file, asked before any byte is read so the file
 * streams straight to disk and a file of any size is never held in the
 * window's memory. `"cancelled"` when they closed the dialog; `undefined`
 * where the window cannot ask, and the browser's own download takes over.
 */
async function saveTargetPick(name: string): Promise<SaveFileHandle | "cancelled" | undefined> {
    const picker = (globalThis as { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker;
    if (picker === undefined) return undefined;
    try {
        return await picker({ id: SAVE_PICKER_ID, startIn: "downloads", suggestedName: name });
    } catch (error) {
        // The reader closing the dialog is an answer; anything else (no user
        // gesture left, a refused dialog) means the window cannot ask.
        return error instanceof DOMException && error.name === "AbortError"
            ? "cancelled"
            : undefined;
    }
}

/**
 * Streams an address to the file the reader picked, or, where the window
 * cannot ask, leaves a same-origin address to the browser's own download and
 * reads only a cross-origin one whole. A read that fails is shown however
 * soon it does, as the reader picked a file and is owed the reason it is not
 * there. Once shown, the row follows the read; a retry from the row reads the address again into the same row and the same
 * file.
 */
async function urlDownload(name: string, address: string | Promise<string>): Promise<void> {
    // An address still on its way may fail while the dialog is open; its
    // owner has already put that up, and it is answered once awaited below.
    if (typeof address !== "string") address.catch(() => undefined);
    // The dialog is asked for first: awaiting the address before it would
    // spend the click that lets the window ask at all.
    const target = await saveTargetPick(name);
    if (target === "cancelled") return;
    const url = await address;
    if (target === undefined && urlSameOrigin(url)) {
        // The browser streams it to disk and shows its own progress, so a
        // file of any size is never held here.
        anchorSave(name, url);
        return;
    }
    let id: FileDownloadId | undefined;
    const attempt = async (abort: AbortController): Promise<"saved" | "cancelled"> => {
        let writable: SaveFileWritable | undefined;
        let received = 0;
        let total: number | undefined;
        let reported = 0;
        const shownTimer =
            id === undefined
                ? setTimeout(() => {
                      id = transferShow(name, transfer, total, received);
                  }, SHOWN_AFTER_MS)
                : undefined;
        try {
            writable = await target?.createWritable();
            const response = await addressRead(url, { signal: abort.signal });
            if (!response.ok) throw new Error(await refusalRead(response));
            // A preview may stream ranges, but a save must contain the whole file.
            // `ok` includes 206, which would silently save a truncated recording.
            if (response.status === 206)
                throw new Error("Only part of the file arrived. Please try downloading it again.");
            const length = Number(response.headers.get("content-length"));
            total = Number.isFinite(length) && length > 0 ? length : undefined;
            const chunks: Uint8Array<ArrayBuffer>[] = [];
            const take = async (chunk: Uint8Array<ArrayBuffer>): Promise<void> => {
                if (writable === undefined) chunks.push(chunk);
                else await writable.write(chunk);
            };
            const reader = response.body?.getReader();
            if (reader === undefined) await take(new Uint8Array(await response.arrayBuffer()));
            else
                for (;;) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    await take(value);
                    received += value.byteLength;
                    const now = Date.now();
                    if (id !== undefined && now - reported >= PROGRESS_EVERY_MS) {
                        reported = now;
                        downloads.downloadProgressed(id, received);
                    }
                }
            clearTimeout(shownTimer);
            if (abort.signal.aborted) {
                await writable?.abort();
                return "cancelled";
            }
            if (writable !== undefined) await writable.close();
            else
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
            // A file left half-written is worse than none: the partial bytes go.
            await writable?.abort().catch(() => undefined);
            if (abort.signal.aborted) return "cancelled";
            id ??= transferShow(name, transfer, total, received);
            downloads.downloadFailed(id, failureMessage(error));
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
    anchorSave(name, url);
    // The save may read the blob after the click returns, so the URL outlives
    // the call by a margin instead of being revoked the moment it is used.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function anchorSave(name: string, url: string): void {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
}

/** Whether a `download` attribute is honoured for the address rather than ignored. */
function urlSameOrigin(url: string): boolean {
    try {
        return new URL(url, location.href).origin === location.origin;
    } catch {
        return false;
    }
}

/** What the server said when it refused the file, or the status where it said nothing readable. */
async function refusalRead(response: Response): Promise<string> {
    const fallback = t().app.download.failedStatus({ status: String(response.status) });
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
