import { addressRead } from "./addressRead";

/**
 * Puts one text file on the clipboard as text, read whole from its address.
 * The clipboard item is handed a pending blob rather than awaited first, as
 * `imageCopy` does, so the write keeps the permission of the press that asked.
 */
export async function textCopy(url: string): Promise<void> {
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": textBlob(url) })]);
}

async function textBlob(url: string): Promise<Blob> {
    const response = await addressRead(url);
    if (!response.ok) throw new Error(`The file could not be copied (${String(response.status)}).`);
    return new Blob([await response.text()], { type: "text/plain" });
}
