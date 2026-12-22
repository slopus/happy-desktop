import type {
    HappyAgentModelUsesDocument,
    HappyAgentModelUsesPersistence,
} from "happy-desktop-state";

/** Where one Happy Agent's model uses are kept. */
export function desktopModelUsesKey(id: string): string {
    return `happy.model-uses.v1:${id}`;
}

/**
 * Which model configurations this window has sent with, per Happy Agent, since
 * each agent names its own accounts. It stays on this client only.
 */
export function desktopModelUsesPersistence(id: string): HappyAgentModelUsesPersistence {
    const key = desktopModelUsesKey(id);
    return {
        read() {
            try {
                const value = localStorage.getItem(key);
                return value ? (JSON.parse(value) as HappyAgentModelUsesDocument) : undefined;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(key, JSON.stringify(document));
            } catch {
                // A storage-denied renderer still counts for this window.
            }
        },
    };
}
