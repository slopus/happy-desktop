/**
 * Computer use on the computer this window runs on, as the settings page shows
 * it: whether the person has it on, what the system still has to allow, and
 * how the host's driver is doing. Only a native host has it.
 */
export type ComputerUsePermission = "accessibility" | "screenRecording";

export interface ComputerUsePermissions {
    readonly accessibility: boolean;
    readonly screenRecording: boolean;
}

export type ComputerUseState =
    | { readonly kind: "off" }
    /** On, but waiting for the person to allow it in the system's settings. */
    | { readonly kind: "permissions" }
    | { readonly kind: "starting" }
    | { readonly kind: "running"; readonly version: string }
    /** It stopped or could not start; the host starts it again by itself. */
    | { readonly kind: "failed"; readonly message: string };

export interface ComputerUseSnapshot {
    readonly enabled: boolean;
    readonly state: ComputerUseState;
    /** Absent where the system has no such permissions. */
    readonly permissions?: ComputerUsePermissions;
    /** Why the person's last change could not be saved. */
    readonly error?: string;
}

/** The host that owns the driver and the person's choice. */
export interface ComputerUseHostPort {
    get(): Promise<ComputerUseSnapshot>;
    subscribe(listener: (snapshot: ComputerUseSnapshot) => void): () => void;
    enabledSet(enabled: boolean): Promise<void>;
    permissionRequest(permission: ComputerUsePermission): Promise<void>;
}

export interface ComputerUseStore {
    get(): ComputerUseSnapshot;
    subscribe(listener: () => void): () => void;
    enabledUpdate(enabled: boolean): void;
    /** Asks the system for one permission, or shows where it is given. */
    permissionRequest(permission: ComputerUsePermission): void;
}

const OFF: ComputerUseSnapshot = { enabled: false, state: { kind: "off" } };

/** Follows the host while something shows it; the host's word is the only state. */
export function computerUseStoreCreate(host: ComputerUseHostPort): ComputerUseStore {
    let snapshot = OFF;
    const listeners = new Set<() => void>();
    let unsubscribe: (() => void) | undefined;
    const receive = (next: ComputerUseSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const read = (): void => void host.get().then(receive, () => undefined);
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (!unsubscribe) {
                unsubscribe = host.subscribe(receive);
                read();
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                unsubscribe?.();
                unsubscribe = undefined;
            };
        },
        // The host answers every change with a snapshot; a refused one is read back.
        enabledUpdate: (enabled) => void host.enabledSet(enabled).catch(read),
        permissionRequest: (permission) => void host.permissionRequest(permission).catch(read),
    };
}

/** For a window whose host has no computer use. */
export const computerUseStoreNoop: ComputerUseStore = {
    get: () => OFF,
    subscribe: () => () => undefined,
    enabledUpdate: () => undefined,
    permissionRequest: () => undefined,
};
