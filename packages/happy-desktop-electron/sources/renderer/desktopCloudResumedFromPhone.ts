const CLOUD_RESUMED_KEY = "happy.cloud.resumed.v1";

/** Where the mark of a server this computer was signed in to from a phone is kept. */
export const desktopCloudResumedFromPhoneKey = (connectionId: string): string =>
    `${CLOUD_RESUMED_KEY}:${connectionId}`;

// This run's marks, for a renderer whose storage is denied.
const resumedThisRun = new Set<string>();

/**
 * Whether a phone that already walked this server's setup signed this
 * computer in to it (Resume mobile onboarding), and its setup here is not
 * finished: the computer and AI steps the phone covered are not asked again.
 */
export function desktopCloudResumedFromPhone(connectionId: string): boolean {
    if (resumedThisRun.has(connectionId)) return true;
    try {
        return localStorage.getItem(desktopCloudResumedFromPhoneKey(connectionId)) === "1";
    } catch {
        return false;
    }
}

/** Marks a server a phone just signed this computer in to, or lets go once its setup is finished. */
export function desktopCloudResumedFromPhoneUpdate(connectionId: string, resumed: boolean): void {
    if (resumed) resumedThisRun.add(connectionId);
    else resumedThisRun.delete(connectionId);
    try {
        if (resumed) localStorage.setItem(desktopCloudResumedFromPhoneKey(connectionId), "1");
        else localStorage.removeItem(desktopCloudResumedFromPhoneKey(connectionId));
    } catch {
        // A storage-denied renderer keeps the mark for this run only.
    }
}
