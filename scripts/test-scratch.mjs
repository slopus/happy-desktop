import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { isMainThread } from "node:worker_threads";

// Load before Vitest, Playwright or tsx can cache os.tmpdir(). The originating
// process owns the directory. All workers and tools inherit it until they exit.
const root = resolve(import.meta.dirname, "../.context/test-runs");
const inherited = process.env.TMPDIR;
if (isMainThread && (!inherited || dirname(inherited) !== root)) {
    mkdirSync(root, { recursive: true });
    const path = mkdtempSync(join(root, "run-"));
    for (const name of ["TMPDIR", "TEMP", "TMP"]) process.env[name] = path;
    process.once("exit", () => rmSync(path, { recursive: true, force: true, maxRetries: 3 }));
}
