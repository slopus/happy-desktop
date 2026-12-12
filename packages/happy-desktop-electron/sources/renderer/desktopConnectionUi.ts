import {
    happyAgentHistoryCreate,
    happyAgentRouterCreate,
    happyAgentRouterConnectionChanged,
    type HappyAgentRouter,
} from "happy-desktop-app";
import {
    commandPaletteStoreCreate,
    happyAgentNavigationOrderStoreCreate,
    happyAgentSidebarCollapseStoreCreate,
    happyAgentSettingsStoreOwnedCreate,
    type CommandPaletteStore,
    type HappyAgentNavigationOrderStore,
    type HappyAgentSidebarCollapseStore,
    type HappyAgentSidebarVisibilityStore,
    type HappyAgentSettingsStore,
    type HappyAgentModelPreferencePersistence,
    type HappyAgentModelPreferenceDocument,
} from "happy-desktop-state";
import type {
    HappyAgentDirectoryStore,
    HappyAgentDirectorySnapshot,
} from "./happyAgentDirectoryStore";

export interface DesktopConnectionUi {
    readonly router: HappyAgentRouter;
    readonly commandPalette: CommandPaletteStore;
    readonly navigationOrder: HappyAgentNavigationOrderStore;
    readonly sidebarCollapse: HappyAgentSidebarCollapseStore;
    readonly sidebarVisibility: HappyAgentSidebarVisibilityStore;
    readonly settings: HappyAgentSettingsStore;
    readonly directory: HappyAgentDirectoryStore;
    dispose(): void;
}

/** A stable renderer composition lifetime, with an ordinary router and isolated stores. */
export function desktopConnectionUiCreate(input: {
    readonly id: string;
    readonly directory: HappyAgentDirectoryStore;
    readonly preferences: HappyAgentModelPreferencePersistence;
    /** The window's own fold of its left side, shared by every connection. */
    readonly sidebarVisibility: HappyAgentSidebarVisibilityStore;
    readonly main?: Omit<DesktopConnectionUi, "directory" | "dispose" | "sidebarVisibility"> & {
        readonly modelPreferencesChanged: (document: HappyAgentModelPreferenceDocument) => void;
    };
}): DesktopConnectionUi {
    const { id } = input;
    const key = `happy.connection-history.v1:${id}`;
    const history =
        input.main?.router.history ??
        happyAgentHistoryCreate({
            browser: false,
            persistence: {
                read() {
                    try {
                        const value = localStorage.getItem(key);
                        return value ? (JSON.parse(value) as unknown) : undefined;
                    } catch {
                        return undefined;
                    }
                },
                write(document) {
                    try {
                        localStorage.setItem(key, JSON.stringify(document));
                    } catch {
                        /* In-memory navigation still works. */
                    }
                },
            },
        });
    const router = input.main?.router ?? happyAgentRouterCreate(history);
    const initialDirectory = input.directory.get();
    let entry = initialDirectory.happyAgents.find((item) => item.id === id);
    // Keep the scoped address stable, but invalidate a pending link even if
    // the reader leaves this connection and comes back before the read ends.
    let windowSelection = initialDirectory.activeHappyAgentId;
    let windowSelectionGeneration = 0;
    let snapshot: HappyAgentDirectorySnapshot = {
        activeHappyAgentId: id,
        happyAgents: entry ? [entry] : [],
    };
    const listeners = new Set<() => void>();
    const unsubscribe = input.directory.subscribe(() => {
        const directory = input.directory.get();
        if (directory.activeHappyAgentId !== windowSelection) {
            windowSelection = directory.activeHappyAgentId;
            windowSelectionGeneration += 1;
        }
        const next = directory.happyAgents.find((item) => item.id === id);
        if (next === entry) return;
        const materialized = next?.session !== entry?.session;
        entry = next;
        snapshot = { activeHappyAgentId: id, happyAgents: next ? [next] : [] };
        for (const listener of listeners) listener();
        if (materialized) void happyAgentRouterConnectionChanged(router);
    });
    const stored = input.preferences.read();
    const ownedSettings = input.main
        ? {
              store: input.main.settings,
              modelPreferencesChanged: input.main.modelPreferencesChanged,
          }
        : happyAgentSettingsStoreOwnedCreate({
              ...(stored?.defaultModelId ? { defaultModelId: stored.defaultModelId } : {}),
              ...(stored?.defaultEffort ? { defaultEffort: stored.defaultEffort } : {}),
              ...(stored?.newSessionStart ? { newSessionStart: stored.newSessionStart } : {}),
              ...(stored?.defaultPermissionMode
                  ? { defaultPermissionMode: stored.defaultPermissionMode }
                  : {}),
          });
    const { store: settings, modelPreferencesChanged } = ownedSettings;
    let reconciling = false;
    const reconcilePreferences = (): void => {
        reconciling = true;
        try {
            modelPreferencesChanged(input.preferences.read() ?? { preferences: {} });
        } finally {
            reconciling = false;
        }
    };
    reconcilePreferences();
    const unsubscribePreferences = input.preferences.subscribe?.(reconcilePreferences);
    const unsubscribeSettings = settings.subscribe(() => {
        if (reconciling) return;
        const value = settings.get();
        const current = input.preferences.read();
        // Settings has no way to clear the default model, so an absent one is
        // never a choice to write over the document's.
        const defaultModelId = value.defaultModelId ?? current?.defaultModelId;
        if (
            defaultModelId === current?.defaultModelId &&
            value.defaultEffort === current?.defaultEffort &&
            value.newSessionStart === (current?.newSessionStart ?? "lastStarted") &&
            value.defaultPermissionMode === current?.defaultPermissionMode
        )
            return;
        input.preferences.write({
            ...current,
            preferences: current?.preferences ?? {},
            ...(defaultModelId ? { defaultModelId } : {}),
            defaultEffort: value.defaultEffort,
            newSessionStart: value.newSessionStart,
            defaultPermissionMode: value.defaultPermissionMode,
        });
    });
    return {
        router,
        settings,
        commandPalette: input.main?.commandPalette ?? commandPaletteStoreCreate(),
        navigationOrder: input.main?.navigationOrder ?? happyAgentNavigationOrderStoreCreate(),
        sidebarCollapse: input.main?.sidebarCollapse ?? happyAgentSidebarCollapseStoreCreate(),
        sidebarVisibility: input.sidebarVisibility,
        directory: {
            get: () => snapshot,
            windowSelectionGeneration: () => windowSelectionGeneration,
            subscribe(listener) {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
            // Routing within an inactive connection must not select it globally.
            happyAgentActivate: () => undefined,
            happyAgentReorder: input.directory.happyAgentReorder,
            ...(input.directory.happyAgentReset
                ? { happyAgentReset: input.directory.happyAgentReset }
                : {}),
            ...(input.directory.happyAgentSignIn
                ? { happyAgentSignIn: input.directory.happyAgentSignIn }
                : {}),
            ...(input.directory.happyAgentSignInCancel
                ? { happyAgentSignInCancel: input.directory.happyAgentSignInCancel }
                : {}),
            ...(input.directory.pictureFailureDismiss
                ? { pictureFailureDismiss: input.directory.pictureFailureDismiss }
                : {}),
        },
        dispose() {
            windowSelectionGeneration += 1;
            unsubscribe();
            unsubscribeSettings?.();
            unsubscribePreferences?.();
            listeners.clear();
            if (!input.main) history.destroy();
        },
    };
}
