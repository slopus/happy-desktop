import type {
    ChatPanelPreferences,
    HappyAgentModelPreferenceDocument,
    HappyAgentModelPreferencePersistence,
    HappyAgentServiceTier,
    HappyAgentSettingsDesktop,
    HappyAgentSettingsInitial,
    HappyAgentSettingsSnapshot,
    HappyAgentThinkingLevel,
    TitleShimmerPersistence,
} from "happy-desktop-state";
import {
    HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
    happyAgentPermissionModeRead,
    happyAgentThinkingLevelRead,
} from "happy-desktop-state";
import type {
    DesktopAppearanceMode,
    DesktopConfig,
    DesktopKeepAwakeMode,
    DesktopModelPreference,
    DesktopScrollbarVisibility,
    HappyDesktopBridge,
} from "../shared/desktopContract";

export interface DesktopPreferences {
    readonly initialAppearance: DesktopAppearanceMode;
    readonly initialChatPanel: ChatPanelPreferences;
    /** Absent until the reader has chosen; the store then applies the product default. */
    readonly initialKeepAwake: DesktopKeepAwakeMode | undefined;
    readonly initialScrollbarVisibility: DesktopScrollbarVisibility;
    readonly initialSettings: HappyAgentSettingsInitial;
    readonly preferencePersistence: HappyAgentModelPreferencePersistence;
    readonly titleShimmerPersistence: TitleShimmerPersistence;
    appearanceChanged(
        mode: DesktopAppearanceMode,
        scrollbarVisibility: DesktopScrollbarVisibility,
    ): void;
    chatPanelChanged(preferences: ChatPanelPreferences): void;
    keepAwakeChanged(mode: DesktopKeepAwakeMode): void;
    settingsChanged(snapshot: HappyAgentSettingsSnapshot): void;
    configReceived(
        config: DesktopConfig,
        apply: (settings: HappyAgentSettingsDesktop) => void,
    ): void;
}

/**
 * Adapts the desktop's one JSON document to the framework-independent product
 * stores that consume it: appearance, title motion, explicit defaults, and
 * per-model picker memory. One adapter owns the current document so concurrent
 * store changes preserve each other's fields before the main process serializes
 * their writes.
 */
export function desktopPreferencesCreate(
    bridge: HappyDesktopBridge,
    initial: DesktopConfig,
): DesktopPreferences {
    let config = initial;
    let receiving = false;
    const preferenceListeners = new Set<() => void>();

    const commit = (next: DesktopConfig): void => {
        // Model persistence listeners may synchronously publish a settings
        // projection before the other config fields have reached that store.
        // Authoritative reconciliation must never turn that intermediate
        // notification into a write of the previous preferences.
        if (receiving) return;
        const previous = config;
        config = next;
        for (const listener of preferenceListeners) listener();
        // Invoke immediately; the privileged store is the single serialization
        // authority, so every quick selection enters its ordered write queue.
        const write =
            bridge.desktopConfigUpdate?.(previous, next) ?? bridge.desktopConfigWrite(next);
        void write.catch((error: unknown) => {
            console.error("Could not save desktop preferences.", error);
        });
    };

    const preferencePersistence: HappyAgentModelPreferencePersistence = {
        read: () => preferenceDocument(config),
        write(document) {
            commit(configFromPreferenceDocument(config, document));
        },
        subscribe(listener) {
            preferenceListeners.add(listener);
            return () => preferenceListeners.delete(listener);
        },
    };

    const titleShimmerPersistence: TitleShimmerPersistence = {
        read: () =>
            config.titleShimmerEnabled === undefined
                ? undefined
                : { titleShimmerEnabled: config.titleShimmerEnabled },
        write(document) {
            const enabled = document.titleShimmerEnabled;
            if (enabled === undefined || config.titleShimmerEnabled === enabled) return;
            commit({ ...config, titleShimmerEnabled: enabled });
        },
    };

    return {
        configReceived(next, apply) {
            config = next;
            receiving = true;
            try {
                apply(settingsDesktop(next));
                for (const listener of preferenceListeners) listener();
            } finally {
                receiving = false;
            }
        },
        initialAppearance: config.appearance,
        initialChatPanel: chatPanelPreferences(config),
        initialKeepAwake: config.keepAwake,
        initialScrollbarVisibility: config.scrollbarVisibility,
        initialSettings: settingsInitial(config),
        preferencePersistence,
        titleShimmerPersistence,
        appearanceChanged(mode, scrollbarVisibility) {
            if (config.appearance === mode && config.scrollbarVisibility === scrollbarVisibility)
                return;
            commit({ ...config, appearance: mode, scrollbarVisibility });
        },
        chatPanelChanged({ enabled, hotkey }) {
            commit({
                ...config,
                ...(enabled === undefined ? {} : { chatPanelEnabled: enabled }),
                ...(hotkey === undefined ? {} : { chatPanelHotkey: hotkey }),
            });
        },
        keepAwakeChanged(mode) {
            if (config.keepAwake === mode) return;
            commit({ ...config, keepAwake: mode });
        },
        settingsChanged(snapshot) {
            const nextLinkOpen = snapshot.linkOpenPlacement;
            if (
                (config.linkOpen ?? "panel") === nextLinkOpen &&
                (config.previewUpdatesEnabled === true) === snapshot.previewUpdatesEnabled
            )
                return;

            commit({
                ...config,
                linkOpen: nextLinkOpen,
                previewUpdatesEnabled: snapshot.previewUpdatesEnabled,
            });
        },
    };
}

/** The floating chat panel's choices, as the desktop document keeps them. */
export function chatPanelPreferences(config: DesktopConfig): ChatPanelPreferences {
    return { enabled: config.chatPanelEnabled, hotkey: config.chatPanelHotkey };
}

function settingsDesktop(config: DesktopConfig): HappyAgentSettingsDesktop {
    return {
        ...(config.linkOpen === undefined ? {} : { linkOpenPlacement: config.linkOpen }),
        previewUpdatesEnabled: config.previewUpdatesEnabled === true,
    };
}

function settingsInitial(config: DesktopConfig): HappyAgentSettingsInitial {
    const effort =
        happyAgentThinkingLevelRead(config.defaultEffort) ??
        happyAgentThinkingLevelRead(config.defaultModel?.effort) ??
        HAPPY_AGENT_DEFAULT_THINKING_LEVEL;
    return {
        ...(config.defaultModel ? { defaultModelId: config.defaultModel.modelId } : {}),
        defaultEffort: effort,
        defaultPermissionMode: happyAgentPermissionModeRead(config.defaultPermissionMode),
        ...settingsDesktop(config),
    };
}

function preferenceDocument(config: DesktopConfig): HappyAgentModelPreferenceDocument {
    const preferences: {
        [providerId: string]: {
            [modelId: string]: {
                effort: HappyAgentThinkingLevel | null;
                serviceTier: HappyAgentServiceTier | null;
            };
        };
    } = {};
    for (const preference of config.modelPreferences) {
        const provider = preferences[preference.providerId] ?? {};
        provider[preference.modelId] = {
            effort: happyAgentThinkingLevelRead(preference.lastEffort) ?? null,
            serviceTier: preference.lastSpeed,
        };
        preferences[preference.providerId] = provider;
    }
    return {
        defaultEffort:
            happyAgentThinkingLevelRead(config.defaultEffort) ??
            happyAgentThinkingLevelRead(config.defaultModel?.effort) ??
            HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
        ...(config.defaultModel ? { defaultModelId: config.defaultModel.modelId } : {}),
        ...(config.lastPickedModel
            ? { lastPickedProviderId: config.lastPickedModel.providerId }
            : {}),
        defaultPermissionMode: happyAgentPermissionModeRead(config.defaultPermissionMode),
        // Without the Windows sandbox, Auto has nothing to run restricted
        // commands in: this machine's Happy Agent offers Full access only.
        ...(config.windowsSandbox === "skipped"
            ? { permissionModes: ["full_access"] as const }
            : {}),
        preferences,
    };
}

function configFromPreferenceDocument(
    current: DesktopConfig,
    document: HappyAgentModelPreferenceDocument,
): DesktopConfig {
    const modelPreferences: DesktopModelPreference[] = [];
    for (const [providerId, models] of Object.entries(document.preferences)) {
        if (!models) continue;
        for (const [modelId, preference] of Object.entries(models)) {
            if (!preference) continue;
            modelPreferences.push({
                providerId,
                modelId,
                ...(preference.effort ? { lastEffort: preference.effort } : {}),
                lastSpeed: preference.serviceTier ?? null,
            });
        }
    }
    modelPreferences.sort(
        (left, right) =>
            left.providerId.localeCompare(right.providerId) ||
            left.modelId.localeCompare(right.modelId),
    );
    // This document qualifies both models by provider. The default model is
    // stored on the provider picked last, and the last pick keeps the model it
    // was made with while its provider stays the same.
    const providerId =
        document.lastPickedProviderId ??
        current.lastPickedModel?.providerId ??
        current.defaultModel?.providerId;
    const defaultModel =
        document.defaultModelId && providerId
            ? { providerId, modelId: document.defaultModelId }
            : undefined;
    const lastPickedModelId =
        current.lastPickedModel?.providerId === document.lastPickedProviderId
            ? current.lastPickedModel?.modelId
            : document.defaultModelId;
    const lastPickedModel =
        document.lastPickedProviderId && lastPickedModelId
            ? { providerId: document.lastPickedProviderId, modelId: lastPickedModelId }
            : undefined;
    return {
        appearance: current.appearance,
        ...(current.chatPanelEnabled === undefined
            ? {}
            : { chatPanelEnabled: current.chatPanelEnabled }),
        ...(current.chatPanelHotkey ? { chatPanelHotkey: current.chatPanelHotkey } : {}),
        ...(current.customTheme ? { customTheme: current.customTheme } : {}),
        defaultEffort: document.defaultEffort ?? HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
        ...(defaultModel ? { defaultModel } : {}),
        ...(lastPickedModel ? { lastPickedModel } : {}),
        defaultPermissionMode: document.defaultPermissionMode ?? "auto",
        ...(current.linkOpen === undefined ? {} : { linkOpen: current.linkOpen }),
        ...(current.keepAwake === undefined ? {} : { keepAwake: current.keepAwake }),
        ...(current.previewUpdatesEnabled === undefined
            ? {}
            : { previewUpdatesEnabled: current.previewUpdatesEnabled }),
        modelPreferences,
        scrollbarVisibility: current.scrollbarVisibility,
        ...(current.titleShimmerEnabled === undefined
            ? {}
            : { titleShimmerEnabled: current.titleShimmerEnabled }),
        version: 1,
        ...(current.windowsSandbox === undefined ? {} : { windowsSandbox: current.windowsSandbox }),
    };
}
