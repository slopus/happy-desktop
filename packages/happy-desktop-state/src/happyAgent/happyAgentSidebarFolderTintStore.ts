/** The tints a sidebar folder's card can wear, in the order they are offered. Without one it is neutral. */
export const HAPPY_AGENT_SIDEBAR_FOLDER_TINTS = [
    "blue",
    "teal",
    "green",
    "orange",
    "red",
    "purple",
] as const;

export type HappyAgentSidebarFolderTint = (typeof HAPPY_AGENT_SIDEBAR_FOLDER_TINTS)[number];

/**
 * The tints the reader gave their sidebar folders, by folder ID.
 *
 * A folder itself is the server's, its name and picture the same for everyone
 * who has it, but the server has no place for a tint yet. So this is this
 * device's record alone: it follows the folder to no other device or person.
 */
export interface HappyAgentSidebarFolderTintDocument {
    readonly tints: Readonly<Record<string, HappyAgentSidebarFolderTint>>;
}

/**
 * Where that record is kept. The host supplies it; omitting it keeps the tints
 * for this window's lifetime only.
 */
export interface HappyAgentSidebarFolderTintPersistence {
    read(): HappyAgentSidebarFolderTintDocument | undefined;
    write(document: HappyAgentSidebarFolderTintDocument): void;
}

export interface HappyAgentSidebarFolderTintSnapshot {
    readonly tints: ReadonlyMap<string, HappyAgentSidebarFolderTint>;
}

export interface HappyAgentSidebarFolderTintStore {
    get(): HappyAgentSidebarFolderTintSnapshot;
    subscribe(listener: () => void): () => void;
    /** Gives a folder's card a tint, or takes it back to neutral. */
    folderTintUpdate(folderId: string, tint: HappyAgentSidebarFolderTint | undefined): void;
}

/** How many folders' tints are remembered; past it the one chosen longest ago is let go. */
const TINTS_MAX = 512;

const EMPTY_SNAPSHOT: HappyAgentSidebarFolderTintSnapshot = { tints: new Map() };

function tintRead(value: unknown): HappyAgentSidebarFolderTint | undefined {
    return HAPPY_AGENT_SIDEBAR_FOLDER_TINTS.find((tint) => tint === value);
}

/** What the host kept, parsed rather than trusted: an unknown tint is no tint. */
function documentParse(value: unknown): HappyAgentSidebarFolderTintSnapshot {
    if (typeof value !== "object" || value === null) return EMPTY_SNAPSHOT;
    const kept = (value as { tints?: unknown }).tints;
    if (typeof kept !== "object" || kept === null) return EMPTY_SNAPSHOT;
    const tints = new Map<string, HappyAgentSidebarFolderTint>();
    for (const [folderId, candidate] of Object.entries(kept)) {
        const tint = tintRead(candidate);
        if (folderId !== "" && tint !== undefined) tints.set(folderId, tint);
    }
    return { tints };
}

/** The window's folder tints, hydrated from the host's storage when it has one. */
export function happyAgentSidebarFolderTintStoreCreate(
    persistence?: HappyAgentSidebarFolderTintPersistence,
): HappyAgentSidebarFolderTintStore {
    let snapshot: HappyAgentSidebarFolderTintSnapshot = (() => {
        try {
            return documentParse(persistence?.read());
        } catch {
            return EMPTY_SNAPSHOT;
        }
    })();
    const listeners = new Set<() => void>();
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        folderTintUpdate(folderId, tint) {
            if (folderId === "" || snapshot.tints.get(folderId) === tint) return;
            const tints = new Map(snapshot.tints);
            // Taken out first, so the one chosen last stands last.
            tints.delete(folderId);
            if (tint !== undefined) tints.set(folderId, tint);
            for (const oldest of tints.keys()) {
                if (tints.size <= TINTS_MAX) break;
                tints.delete(oldest);
            }
            snapshot = { tints };
            try {
                persistence?.write({ tints: Object.fromEntries(tints) });
            } catch {
                // Storage the host refused still keeps the tints while the window is open.
            }
            for (const listener of listeners) listener();
        },
    };
}

/** For a window that keeps no tints: every card is neutral and stays so. */
export const happyAgentSidebarFolderTintStoreNoop: HappyAgentSidebarFolderTintStore = {
    get: () => EMPTY_SNAPSHOT,
    subscribe: () => () => undefined,
    folderTintUpdate: () => undefined,
};
