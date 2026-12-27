import type { AppCloudWebSession } from "happy-desktop-app";
import type { DesktopHappyCloud } from "../shared/desktopContract";
import { happyCloudServerNameOf } from "../shared/happyCloud";

/** The server Sign out was pressed for, while its question is on screen. */
export interface DesktopCloudSignOutSnapshot {
    readonly connectionId: string;
    readonly serverName: string;
    /** The last try did not go through; the server is still here. */
    readonly failed: boolean;
}

/**
 * Signing out of a Happy Cloud server, by its connection ID, from the sidebar's
 * menu, Account settings or setup. It ends the server's sign-in here and
 * takes the server off this app, and disconnects this computer from
 * it. The server itself, the other servers' own sign-ins and the local Happy
 * Agent stay.
 */
export interface DesktopCloudSignOutStore {
    get(): DesktopCloudSignOutSnapshot | undefined;
    subscribe(listener: () => void): () => void;
    /** Asks first; `failed` when a sign-out already confirmed did not go through. */
    signOutAsk(connectionId: string, failed?: boolean): void;
    signOutCancel(): void;
    signOutConfirm(): void;
    /** Signs out without asking, for a place that asked itself; asks again if that fails. */
    signOut(connectionId: string): void;
}

export function desktopCloudSignOutStoreCreate(input: {
    readonly cloud: Pick<DesktopHappyCloud, "accountSignOut" | "accounts">;
    /** Ends the server's sign-in and takes it off this app. */
    readonly serverLeave: (connectionId: string) => Promise<void>;
}): DesktopCloudSignOutStore {
    const listeners = new Set<() => void>();
    let snapshot: DesktopCloudSignOutSnapshot | undefined;
    const set = (next: DesktopCloudSignOutSnapshot | undefined): void => {
        if (next === snapshot) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const ask = (connectionId: string, failed: boolean): void => {
        const serverName = happyCloudServerNameOf(connectionId);
        if (serverName !== undefined) set({ connectionId, serverName, failed });
    };
    const signOut = (connectionId: string): void => {
        // Earlier hosts also need to discard their single-use picker pass.
        const leave = input.serverLeave(connectionId);
        void (
            input.cloud.accounts ? leave : Promise.all([leave, input.cloud.accountSignOut()])
        ).catch(() => ask(connectionId, true));
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        signOutAsk: (connectionId, failed = false) => ask(connectionId, failed),
        signOutCancel: () => set(undefined),
        signOutConfirm() {
            const asked = snapshot;
            if (!asked) return;
            set(undefined);
            signOut(asked.connectionId);
        },
        signOut,
    };
}

/** A server's session as its Account settings show it; none for a connection that is no such server. */
export function desktopCloudSession(
    store: DesktopCloudSignOutStore,
    connectionId: string,
): AppCloudWebSession | undefined {
    const serverName = happyCloudServerNameOf(connectionId);
    if (serverName === undefined) return undefined;
    return { serverName, onSignOut: () => store.signOutAsk(connectionId) };
}
