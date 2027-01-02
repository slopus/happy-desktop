import type {
    HappyAgentSidebarFolderTintDocument,
    HappyAgentSidebarFolderTintPersistence,
} from "happy-desktop-state";

const SIDEBAR_FOLDER_TINTS_KEY = "happy.sidebar-folder-tints.v1";

/**
 * Where the tints given to sidebar folders are kept on this machine, one record
 * for every connection, since a folder's ID is its server's own. The server has
 * no field for a tint, so it reaches no other device or person.
 */
export function desktopSidebarFolderTintPersistence(): HappyAgentSidebarFolderTintPersistence {
    return {
        read() {
            try {
                const value = localStorage.getItem(SIDEBAR_FOLDER_TINTS_KEY);
                return value
                    ? (JSON.parse(value) as HappyAgentSidebarFolderTintDocument)
                    : undefined;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(SIDEBAR_FOLDER_TINTS_KEY, JSON.stringify(document));
            } catch {
                // A storage-denied renderer still keeps the tints for as long
                // as the window stays open.
            }
        },
    };
}
