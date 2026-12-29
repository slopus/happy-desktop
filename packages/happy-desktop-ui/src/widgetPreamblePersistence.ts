import type { HappyAgentWidgetPreamblePersistence } from "happy-desktop-state";

const PREFIX = "happy.widget-preamble.v1:";
/** How many are kept: the servers of one window may each name another. */
const KEPT_COUNT = 4;

/** When an entry was last used, which leads it on a line of its own. */
const usedAt = (key: string): number => Number.parseInt(localStorage.getItem(key) ?? "", 10) || 0;

/** Drops all but the last used, `key` among them. */
function trim(key: string): void {
    const others = Object.keys(localStorage)
        .filter((name) => name.startsWith(PREFIX) && name !== key)
        .sort((a, b) => usedAt(b) - usedAt(a));
    for (const name of others.slice(KEPT_COUNT - 1)) localStorage.removeItem(name);
}

/**
 * The preambles of widgets' scripts on this device, by hash. One entry serves
 * every server, because a hash names the same bytes everywhere, and whoever
 * reads one checks it against its hash.
 */
export const happyAgentWidgetPreamblePersistence: HappyAgentWidgetPreamblePersistence = {
    read(hash) {
        try {
            const key = `${PREFIX}${hash}`;
            const entry = localStorage.getItem(key);
            if (entry === null) return undefined;
            const text = entry.slice(entry.indexOf("\n") + 1);
            localStorage.setItem(key, `${String(Date.now())}\n${text}`);
            return text;
        } catch {
            return undefined;
        }
    },
    write(hash, text) {
        try {
            const key = `${PREFIX}${hash}`;
            trim(key);
            localStorage.setItem(key, `${String(Date.now())}\n${text}`);
        } catch {
            // Storage-denied windows download it again.
        }
    },
};
