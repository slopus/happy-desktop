import type { UtilityProcess, WebContents } from "electron";
import { desktopIpc, type DesktopTransportLog } from "../shared/desktopContract";
import { rendererNavigationAllowed } from "./navigation";

const MAX_ENTRIES = 128;
const MAX_CHARACTERS = 64 * 1024;

/** The worker starts before the first window and may exit before DevTools opens. */
export function happyAgentTransportLogsCreate() {
    const tail: DesktopTransportLog[] = [];
    const readers = new Set<() => void>();
    let characters = 0;
    let count = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const append = (stream: DesktopTransportLog["stream"], text: string) => {
        const entry = { stream, time: Date.now(), text: text.slice(-MAX_CHARACTERS) };
        tail.push(entry);
        characters += entry.text.length;
        count++;
        while (tail.length > MAX_ENTRIES || characters > MAX_CHARACTERS)
            characters -= tail.shift()!.text.length;
        // A burst of log output should cost at most one IPC per window per batch.
        timer ??= setTimeout(() => {
            timer = undefined;
            for (const read of readers) read();
        }, 100);
    };
    return {
        attach(worker: UtilityProcess) {
            for (const stream of ["stdout", "stderr"] as const) {
                const pipe = worker[stream];
                if (!pipe) continue;
                // Keep the original terminal output. Electron drains the last
                // bytes even after exit, including a crash's final stack trace.
                pipe.pipe(process[stream], { end: false });
                pipe.setEncoding("utf8");
                pipe.on("data", (text: string) => append(stream, text));
            }
        },
        debug(text: string) {
            append("debug", text);
        },
        register(contents: WebContents, document: string, development: boolean) {
            let delivered = 0;
            const read = () => {
                if (delivered === count || contents.isDestroyed()) return;
                try {
                    if (!contents.isDevToolsOpened()) return;
                    const frame = contents.mainFrame;
                    if (
                        frame.detached ||
                        !rendererNavigationAllowed(frame.url, document, development)
                    )
                        return;
                    frame.send(desktopIpc.transportLogs, tail.slice(delivered - count));
                    delivered = count;
                } catch {
                    // Navigation or closing the window must never interrupt the worker.
                }
            };
            readers.add(read);
            contents.on("devtools-opened", read);
            contents.on("dom-ready", () => {
                delivered = 0;
                read();
            });
            contents.once("destroyed", () => readers.delete(read));
        },
        close() {
            clearTimeout(timer);
            readers.clear();
            tail.length = 0;
            characters = 0;
        },
    };
}
