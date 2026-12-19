import { brotliDecompressSync } from "node:zlib";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { packageRoot } from "../request";

/**
 * Stands in for `cli/build.ts` in the standalone bundle: the page is already
 * built, beside the bundle as `preview.html.br`, and is only unpacked, once.
 */
export const pagePath = resolve(packageRoot, "preview.html");

export async function pageEnsure(): Promise<void> {
    if (!existsSync(pagePath))
        writeFileSync(pagePath, brotliDecompressSync(readFileSync(`${pagePath}.br`)));
}
