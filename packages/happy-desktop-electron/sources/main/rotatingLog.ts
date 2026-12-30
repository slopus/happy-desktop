import { appendFileSync, mkdirSync, renameSync, statSync } from "node:fs";
import { dirname } from "node:path";

/** Rare lifecycle and failure records only. No timer or queue to drain on exit. */
export function rotatingLogAppend(path: string, record: object, maxBytes = 1024 * 1024): void {
    try {
        const line = `${JSON.stringify({ time: new Date().toISOString(), ...record })}\n`;
        const file = statSync(path, { throwIfNoEntry: false });
        if (!file) mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
        else if (file.size + Buffer.byteLength(line) > maxBytes) renameSync(path, `${path}.old`);
        appendFileSync(path, line, { mode: 0o600 });
    } catch {
        // A full or read-only disk must never interrupt the app.
    }
}
