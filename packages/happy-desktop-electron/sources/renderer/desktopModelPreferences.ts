import {
    happyAgentModelPreferencesOwnedCreate,
    type HappyAgentModelPreferenceDocument,
    type HappyAgentModelPreferencePersistence,
    type HappyAgentUserSettingsDocument,
    type HappyAgentUserSettingsSource,
} from "happy-desktop-state";
import {
    desktopConnectionPreferencesCreate,
    desktopModelChoicesMerge,
} from "./desktopConnectionPreferences";

type Connection = HappyAgentUserSettingsDocument["connections"][string];

/**
 * Lays what this window changed, from `previous` to `next`, over the settings
 * storage holds now: each confirmed setting at its newest version, and each
 * change not sent yet until the window that made it, or another, sends it.
 */
function connectionMerge(
    held: Connection | undefined,
    previous: Connection,
    next: Connection,
): Connection {
    if (!held) return next;
    // Nothing of one owner's is laid over another's: the window that saw the owner change is right.
    if (held.owner !== undefined && next.owner !== undefined && held.owner !== next.owner)
        return previous.owner === next.owner ? held : next;

    const settings = new Map((held.settings ?? []).map((setting) => [setting.key, setting]));
    const settingsNext = new Map((next.settings ?? []).map((setting) => [setting.key, setting]));
    for (const { key, version } of previous.settings ?? [])
        if (!settingsNext.has(key) && settings.get(key)?.version === version) settings.delete(key);
    const settingsPrevious = new Map(
        (previous.settings ?? []).map((setting) => [setting.key, setting.version]),
    );
    for (const [key, setting] of settingsNext) {
        const stored = settings.get(key);
        if (settingsPrevious.get(key) === setting.version) continue;
        if (!stored || stored.version < setting.version) settings.set(key, setting);
    }

    const writes = new Map((held.writes ?? []).map((write) => [write.key, write]));
    const sent = new Set((previous.writes ?? []).map((write) => write.mutationId));
    const waiting = new Set((next.writes ?? []).map((write) => write.mutationId));
    for (const [key, { mutationId }] of writes)
        if (sent.has(mutationId) && !waiting.has(mutationId)) writes.delete(key);
    for (const write of next.writes ?? [])
        if (!sent.has(write.mutationId)) writes.set(write.key, write);

    const userSettings =
        previous.userSettings === next.userSettings ? held.userSettings : next.userSettings;
    const owner = next.owner ?? held.owner;
    return {
        device: desktopModelChoicesMerge(
            held.device as HappyAgentModelPreferenceDocument | undefined,
            previous.device as HappyAgentModelPreferenceDocument | undefined,
            next.device as HappyAgentModelPreferenceDocument,
        ),
        ...(userSettings === undefined ? {} : { userSettings }),
        ...(owner === undefined ? {} : { owner }),
        ...(settings.size > 0 ? { settings: [...settings.values()] } : {}),
        ...(writes.size > 0 ? { writes: [...writes.values()] } : {}),
    };
}

/** Renderer-only cache; the local host's legacy bridge is used only until its daemon supports settings. */
function desktopModelPreferencesCreate(id: string, legacy: HappyAgentModelPreferencePersistence) {
    const key = `happy.model-settings.v1:${id}`;
    const storedRead = (): HappyAgentUserSettingsDocument | undefined => {
        try {
            const value = localStorage.getItem(key);
            return value ? (JSON.parse(value) as HappyAgentUserSettingsDocument) : undefined;
        } catch {
            return undefined;
        }
    };
    const started: Connection = { device: legacy.read() };
    /** The document as this window last read or wrote it. */
    let previous = storedRead();
    let kept = previous !== undefined;
    return happyAgentModelPreferencesOwnedCreate({
        legacy,
        cache: {
            read: () => previous,
            write(next) {
                const held = storedRead();
                const connections: Record<string, Connection> = {};
                for (const [connectionId, connection] of Object.entries(next.connections))
                    connections[connectionId] = connectionMerge(
                        held?.connections[connectionId],
                        previous?.connections[connectionId] ?? started,
                        connection,
                    );
                previous = next;
                // A record another window erased, as when the sign-in ended, is not written again.
                if (!held && kept) return;
                try {
                    localStorage.setItem(key, JSON.stringify({ connections }));
                    // Erased by this window, it is written again once there is something to keep.
                    kept = Object.keys(connections).length > 0;
                } catch {
                    /* Keep the window usable when storage is denied. */
                }
            },
        },
    });
}

/** One preference owner per connection in either kind of window. */
export function desktopModelPreferencesForWindow(
    local: HappyAgentModelPreferencePersistence,
    localId: string,
) {
    const owners = new Map<string, ReturnType<typeof desktopModelPreferencesCreate>>();
    const owner = (id: string) => {
        let current = owners.get(id);
        if (!current) {
            current = desktopModelPreferencesCreate(
                id,
                id === localId ? local : desktopConnectionPreferencesCreate(id),
            );
            owners.set(id, current);
        }
        return current;
    };
    return {
        forConnection: (id: string) => owner(id).preferences,
        follow: (id: string, source: HappyAgentUserSettingsSource) =>
            owner(id).connectionFollow(source),
        erase: (id: string) => owners.get(id)?.erase(),
    };
}
