import type {
    HappyAgentModelPreferenceDocument,
    HappyAgentModelPreferencePersistence,
} from "happy-desktop-state";

const same = (left: unknown, right: unknown): boolean =>
    JSON.stringify(left) === JSON.stringify(right);

/** What a document that says nothing means, so a default filled in is no choice. */
const UNCHOSEN: HappyAgentModelPreferenceDocument = {
    defaultEffort: "medium",
    defaultPermissionMode: "auto",
    preferences: {},
};

/**
 * Lays the model choices this window made, from `previous` to `next`, over the
 * ones storage holds now, which another window may have written since.
 */
export function desktopModelChoicesMerge(
    held: HappyAgentModelPreferenceDocument | undefined,
    previous: HappyAgentModelPreferenceDocument | undefined,
    next: HappyAgentModelPreferenceDocument,
): HappyAgentModelPreferenceDocument {
    if (!held) return next;
    const before = { ...UNCHOSEN, ...previous };
    const chosen = <Key extends keyof HappyAgentModelPreferenceDocument>(key: Key) =>
        same(before[key], next[key]) ? held[key] : next[key];
    const preferences = { ...held.preferences };
    for (const providerId of new Set([
        ...Object.keys(before.preferences),
        ...Object.keys(next.preferences),
    ])) {
        const was = before.preferences[providerId];
        const now = next.preferences[providerId];
        if (same(was, now)) continue;
        const models = { ...preferences[providerId] };
        for (const modelId of new Set([...Object.keys(was ?? {}), ...Object.keys(now ?? {})]))
            if (!same(was?.[modelId], now?.[modelId])) {
                // Added again at the end, where the most recently picked ones are kept.
                delete models[modelId];
                if (now?.[modelId]) models[modelId] = now[modelId];
            }
        delete preferences[providerId];
        if (Object.keys(models).length > 0) preferences[providerId] = models;
    }
    return {
        defaultModelId: chosen("defaultModelId"),
        lastPickedProviderId: chosen("lastPickedProviderId"),
        defaultEffort: chosen("defaultEffort"),
        defaultPermissionMode: chosen("defaultPermissionMode"),
        newSessionStart: chosen("newSessionStart"),
        preferences,
    };
}

/** A remote's model choices never share the main daemon's desktop settings document. */
export function desktopConnectionPreferencesCreate(
    id: string,
): HappyAgentModelPreferencePersistence {
    const key = `happy.connection-preferences.v1:${id}`;
    const listeners = new Set<() => void>();
    const storedRead = (): HappyAgentModelPreferenceDocument | undefined => {
        try {
            const value = localStorage.getItem(key);
            return value ? (JSON.parse(value) as HappyAgentModelPreferenceDocument) : undefined;
        } catch {
            /* Storage-denied windows retain in-memory choices. */
            return undefined;
        }
    };
    let current = storedRead();
    let kept = current !== undefined;
    return {
        read: () => current,
        write(next) {
            const previous = current;
            current = next;
            const held = storedRead();
            // A record that is gone was erased when the sign-in ended, and stays so.
            if (held || !kept)
                try {
                    localStorage.setItem(
                        key,
                        JSON.stringify(desktopModelChoicesMerge(held, previous, next)),
                    );
                    kept = true;
                } catch {
                    /* Memory remains authoritative for this window. */
                }
            for (const listener of listeners) listener();
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
}
