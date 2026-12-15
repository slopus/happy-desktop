import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

const CHUNK = 8 * 1024 * 1024;

/** Hashes upload bytes a chunk at a time so even a 500 MiB video stays bounded in memory. */
export async function fileDigest(file: Blob, signal?: AbortSignal): Promise<string> {
    const hash = sha256.create();
    for (let offset = 0; offset < file.size; offset += CHUNK) {
        signal?.throwIfAborted();
        hash.update(new Uint8Array(await file.slice(offset, offset + CHUNK).arrayBuffer()));
    }
    signal?.throwIfAborted();
    return bytesToHex(hash.digest());
}
