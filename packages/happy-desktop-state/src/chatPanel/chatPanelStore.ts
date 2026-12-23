import { hotkeyEqual, type Hotkey } from "./hotkey.js";

/** On until the person turns it off. */
export const CHAT_PANEL_ENABLED_DEFAULT = true;
export const CHAT_PANEL_HOTKEY_DEFAULT: Hotkey = { key: "Space", modifiers: ["control", "option"] };

/**
 * What became of the hotkey with the system: `registered` opens the panel,
 * `unavailable` was refused, and `off` is not asked for.
 */
export type ChatPanelHotkeyStatus = "registered" | "unavailable" | "off";

/** The choices the host keeps; each absent until the person made it. */
export interface ChatPanelPreferences {
    readonly enabled?: boolean | undefined;
    readonly hotkey?: Hotkey | undefined;
}

export interface ChatPanelSnapshot {
    readonly enabled: boolean;
    readonly hotkey: Hotkey;
    /** Absent until the host has said. */
    readonly hotkeyStatus?: ChatPanelHotkeyStatus;
}

export type ChatPanelOutput =
    | { readonly type: "enabledUpdated"; readonly enabled: boolean }
    | { readonly type: "hotkeyUpdated"; readonly hotkey: Hotkey }
    /** While a new hotkey is being pressed, the one in use must not answer. */
    | { readonly type: "hotkeyRecordingUpdated"; readonly recording: boolean };

/**
 * The floating chat panel's settings: whether the person's Chief of Staff
 * opens over other apps, and the hotkey that opens it.
 */
export interface ChatPanelStore {
    get(): ChatPanelSnapshot;
    subscribe(listener: () => void): () => void;
    enabledUpdate(enabled: boolean): void;
    hotkeyUpdate(hotkey: Hotkey): void;
    hotkeyRecordingUpdate(recording: boolean): void;
}

/** Stands in where the host has no such panel; nothing offers its settings there. */
export const chatPanelStoreNoop: ChatPanelStore = chatPanelStoreOwnedCreate({}).store;

export function chatPanelStoreOwnedCreate(
    initial: ChatPanelPreferences,
    onOutput: (output: ChatPanelOutput) => void = () => undefined,
) {
    let snapshot: ChatPanelSnapshot = {
        enabled: initial.enabled ?? CHAT_PANEL_ENABLED_DEFAULT,
        hotkey: initial.hotkey ?? CHAT_PANEL_HOTKEY_DEFAULT,
    };
    const listeners = new Set<() => void>();
    const publish = (next: ChatPanelSnapshot): void => {
        if (
            next.enabled === snapshot.enabled &&
            next.hotkeyStatus === snapshot.hotkeyStatus &&
            hotkeyEqual(next.hotkey, snapshot.hotkey)
        )
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const store: ChatPanelStore = {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        enabledUpdate(enabled) {
            if (enabled === snapshot.enabled) return;
            publish({ ...snapshot, enabled });
            onOutput({ type: "enabledUpdated", enabled });
        },
        hotkeyUpdate(hotkey) {
            if (hotkeyEqual(hotkey, snapshot.hotkey)) return;
            publish({ ...snapshot, hotkey });
            onOutput({ type: "hotkeyUpdated", hotkey });
        },
        hotkeyRecordingUpdate(recording) {
            onOutput({ type: "hotkeyRecordingUpdated", recording });
        },
    };
    return {
        store,
        preferencesReceived(preferences: ChatPanelPreferences): void {
            publish({
                ...snapshot,
                enabled: preferences.enabled ?? CHAT_PANEL_ENABLED_DEFAULT,
                hotkey: preferences.hotkey ?? CHAT_PANEL_HOTKEY_DEFAULT,
            });
        },
        hotkeyStatusReceived(hotkeyStatus: ChatPanelHotkeyStatus): void {
            publish({ ...snapshot, hotkeyStatus });
        },
    };
}
