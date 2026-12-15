const CLOUD_SERVER_CREATED_KEY = "happy.cloud.created.v1";

/** Where the mark of a server created in this window is kept; it is erased with the server's sign-in. */
export const desktopCloudServerCreatedKey = (id: string): string =>
    `${CLOUD_SERVER_CREATED_KEY}:${id}`;

// This run's marks, for a renderer whose storage is denied.
const createdThisRun = new Set<string>();

/**
 * Whether the reader created this server from this window, on this run or an
 * earlier one, and has not yet finished its setup: they land in the Chief of
 * Staff's conversation when they do.
 */
export function desktopCloudServerCreated(id: string): boolean {
    if (createdThisRun.has(id)) return true;
    try {
        return localStorage.getItem(desktopCloudServerCreatedKey(id)) === "1";
    } catch {
        return false;
    }
}

/** Marks a server just created here, or lets go of the mark once its setup is finished. */
export function desktopCloudServerCreatedUpdate(id: string, created: boolean): void {
    if (created) createdThisRun.add(id);
    else createdThisRun.delete(id);
    try {
        if (created) localStorage.setItem(desktopCloudServerCreatedKey(id), "1");
        else localStorage.removeItem(desktopCloudServerCreatedKey(id));
    } catch {
        // A storage-denied renderer keeps the mark for this run only.
    }
}
