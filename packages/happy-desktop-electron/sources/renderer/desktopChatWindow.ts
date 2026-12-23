import {
    appChatPanelModelCreate,
    happyAgentChatWindowCreate,
    happyAgentRouterConversationOpen,
    happyAgentRouterCreate,
    happyAgentRouterGroupForget,
    happyAgentRouterGroupOpen,
    happyAgentRouterHappyLinkOpen,
    happyAgentRouterPlaceForget,
    happyAgentRouterSubtasksForget,
    happyAgentRouterWebLinkOpen,
    happyNetworkProbeBrowser,
    viewersActivityCreate,
    type AppChatPanelProps,
    type HappyAgentChatWindow,
} from "happy-desktop-app";
import {
    appearanceStoreOwnedCreate,
    appearanceThemeSyncCreate,
    desktopNotificationsStoreCreate,
    experimentsStoreCreate,
    happyAgentAttentionStoreOwnedCreate,
    happyAgentSidebarVisibilityStoreCreate,
    happyCloudInviteLinkParse,
    happyNetworkStoreCreate,
    localeStoreCreate,
    serverSessionsStoreCreate,
    titleShimmerStoreOwnedCreate,
    type AppearanceStore,
    type DesktopNotificationsStore,
    type ExperimentsStore,
    type HappyAgentAttentionStore,
    type HappyAgentCloudHost,
    type HappyAgentModelPreferencePersistence,
    type HappyAgentWindowStore,
    type ThemeMode,
    type TitleShimmerStore,
} from "happy-desktop-state";
import {
    chatWindowView,
    type DesktopAppearanceMode,
    type DesktopConfig,
    type HappyDesktopBridge,
} from "../shared/desktopContract";
import { desktopAppearanceThemePersistence } from "./desktopAppearanceTheme";
import { desktopAttentionPersistence } from "./desktopAttention";
import { desktopAvatarsAnimated } from "./desktopAvatarsAnimated";
import type { DesktopChatPanelWindow } from "./desktopChatPanel";
import { desktopChatWindowMemoryPersistence } from "./desktopChatWindowMemory";
import { desktopConnectionPreferencesCreate } from "./desktopConnectionPreferences";
import { desktopConnectionUiCreate, type DesktopConnectionUi } from "./desktopConnectionUi";
import { desktopExperimentsPersistence } from "./desktopExperiments";
import { desktopLanguage } from "./desktopLanguage";
import { desktopModelPreferencesCreate } from "./desktopModelPreferences";
import { desktopNotificationsPersistence } from "./desktopNotifications";
import { desktopPowerSavingCreate, type DesktopPowerSaving } from "./desktopPowerSaving";
import { desktopPreferencesCreate } from "./desktopPreferences";
import { desktopToolCallsGrouped } from "./desktopToolCallsGrouped";
import type { DesktopAppLinkTake } from "./desktopBrowserView";
import { happyAgentDirectoryStoreCreate, LOCAL_HAPPY_AGENT_ID } from "./happyAgentDirectoryStore";
import { workspaceMemoryPersistence } from "./happyAgentConnection";
import { happyShareLinkClicksRoute } from "./happyShareLinkClicks";
import { desktopRuntimeStoreCreate } from "./runtimeStore";
import { windowStateStoreCreate } from "./windowStateStore";

/** The conversation this document was opened to show alone, by its route path. */
export function desktopChatWindowPathRead(search: string): string | undefined {
    const params = new URLSearchParams(search);
    if (params.get(chatWindowView.key) !== chatWindowView.value) return undefined;
    return params.get(chatWindowView.path) ?? undefined;
}

/** Whether this document is the floating chat panel, which is a chat window too. */
export function desktopChatWindowPanelRead(search: string): boolean {
    return new URLSearchParams(search).has(chatWindowView.panel);
}

/** Everything a window showing one conversation is drawn from. */
export interface DesktopChatWindow {
    readonly chatWindow: HappyAgentChatWindow;
    /** Set in the floating chat panel, which draws its own small view of the conversation. */
    readonly panel?: AppChatPanelProps;
    /** The connection the conversation is on. */
    readonly happyAgentId: string;
    readonly ui: DesktopConnectionUi;
    readonly appearance: AppearanceStore;
    readonly powerSaving: DesktopPowerSaving;
    readonly attention: HappyAgentAttentionStore;
    readonly experiments: ExperimentsStore;
    readonly notifications: DesktopNotificationsStore;
    readonly titleShimmer: TitleShimmerStore;
    readonly windowState: HappyAgentWindowStore;
    readonly appLinkTake: DesktopAppLinkTake;
    configReceive(config: DesktopConfig): void;
    navigationStep(step: "back" | "forward"): void;
    dispose(): void;
}

/**
 * Signing in to an account is Settings', which only the main window shows, and
 * its answer comes back to that window.
 */
const cloudHostNone = (bridge: HappyDesktopBridge): HappyAgentCloudHost => ({
    cloudAuthConfigurationGet: () => bridge.cloudAuthConfigurationGet(),
    cloudAuthCallbackSubscribe: () => () => undefined,
    cloudAuthCallbackTake: async () => undefined,
    cloudAuthOpen: () => Promise.reject(new Error("Sign in from Happy's main window.")),
});

const configMode = (mode: DesktopAppearanceMode): ThemeMode =>
    mode === "custom" ? "custom:custom" : mode;

/**
 * Builds a window that shows one conversation: the same live connection,
 * router and view the main window has, for that conversation alone. What the
 * app itself does once (sounds, the Dock's count, holding the computer awake,
 * setup, sign-in, analytics) stays the main window's, and so does every record
 * the main window writes whole: those are read here and never written.
 */
export function desktopChatWindowCreate(
    bridge: HappyDesktopBridge,
    config: DesktopConfig,
    path: string,
    /** Set in the floating chat panel, whose window is put away rather than closed. */
    panel?: DesktopChatPanelWindow,
): DesktopChatWindow | undefined {
    const disposers: (() => void)[] = [];
    if (panel) disposers.push(() => panel.dispose());
    const mainWindowOpen = (
        target: Parameters<NonNullable<HappyDesktopBridge["mainWindowOpen"]>>[0],
    ): void => {
        void bridge.mainWindowOpen?.(target).catch((error: unknown) => {
            console.error("Could not open it in the main window.", error);
        });
    };
    const created = happyAgentChatWindowCreate({
        path,
        elsewhereOpen: (target) =>
            mainWindowOpen({ ...target, connectionId: subject.happyAgentId }),
        close: () => (panel ? panel.hide() : window.close()),
    });
    if (!created) return undefined;
    const subject = created;
    const { happyAgentId, history, chatWindow } = subject;
    const router = happyAgentRouterCreate(history);
    const externalOpen = (url: string): void => mainWindowOpen({ kind: "external", url });

    const preferences = desktopPreferencesCreate(bridge, config);
    // The theme follows this conversation's server, as the main window's does.
    const appearanceTheme = appearanceThemeSyncCreate({
        persistence: { read: desktopAppearanceThemePersistence().read, write: () => undefined },
        platform: "desktop",
        ...(bridge.installId ? { installId: bridge.installId } : {}),
        themeReceived: (theme) => appearanceWriter.themeReceived(theme),
    });
    const { store: appearance, writer: appearanceWriter } = appearanceStoreOwnedCreate({
        locale: localeStoreCreate({ preference: desktopLanguage.read() }),
        mode: configMode(preferences.initialAppearance),
        supportedModes: ["system", "dark", "light", "midnight"],
        scrollbarVisibility: preferences.initialScrollbarVisibility,
        avatarsAnimated: desktopAvatarsAnimated.read(),
        toolCallsGrouped: desktopToolCallsGrouped.read(),
        onOutput: (output) => {
            if (output.type === "modeSelected") appearanceTheme.themeUpdate(output.mode);
            else appearanceTheme.themeDeviceOnlyUpdate(output.deviceOnly);
        },
    });
    appearanceTheme.connectionActivate(happyAgentId);
    const { store: titleShimmer, preferenceReceived: titleShimmerReceived } =
        titleShimmerStoreOwnedCreate(preferences.titleShimmerPersistence);
    const { store: attention, connectionFollow: attentionFollow } =
        happyAgentAttentionStoreOwnedCreate({
            persistence: { read: desktopAttentionPersistence().read, write: () => undefined },
        });
    const experiments = experimentsStoreCreate({
        read: desktopExperimentsPersistence().read,
        write: () => undefined,
    });
    const notifications = desktopNotificationsStoreCreate({
        read: desktopNotificationsPersistence().read,
        write: () => undefined,
    });

    const modelPreferences = new Map<string, ReturnType<typeof desktopModelPreferencesCreate>>();
    const preferencesFor = (id: string): HappyAgentModelPreferencePersistence => {
        let value = modelPreferences.get(id);
        if (!value) {
            value = desktopModelPreferencesCreate(
                id,
                id === LOCAL_HAPPY_AGENT_ID
                    ? preferences.preferencePersistence
                    : desktopConnectionPreferencesCreate(id),
            );
            modelPreferences.set(id, value);
        }
        return value.preferences;
    };
    const { serverSessionsGet, serverSessionsSubscribe } = bridge;
    const serverSessions =
        serverSessionsGet && serverSessionsSubscribe
            ? serverSessionsStoreCreate({
                  get: serverSessionsGet,
                  subscribe: serverSessionsSubscribe,
              })
            : undefined;
    if (serverSessions) disposers.push(() => serverSessions[Symbol.dispose]());
    const network = happyNetworkStoreCreate({ probe: happyNetworkProbeBrowser() }, (output) => {
        if (output.type === "networkRestored") directory.connectionsRetry?.();
    });
    disposers.push(() => network[Symbol.dispose]());
    // An invitation is the main window's to show, wherever it is pressed.
    const appLinkTake: DesktopAppLinkTake = (url, from) => {
        const invite = happyCloudInviteLinkParse(url);
        if (invite === undefined || (from === "load" && invite.kind === "invalid")) return false;
        externalOpen(url);
        return true;
    };
    const cloudHost = cloudHostNone(bridge);
    const subjectOnly = (id: string, act: () => void): void => {
        if (id === happyAgentId) act();
    };
    const directory = happyAgentDirectoryStoreCreate(bridge, desktopRuntimeStoreCreate(bridge), {
        only: {
            happyAgentId,
            workspaceMemory: desktopChatWindowMemoryPersistence(
                subject.route,
                workspaceMemoryPersistence(happyAgentId),
            ),
        },
        cloudHostFor: () => cloudHost,
        network,
        ...(serverSessions ? { serverSessions } : {}),
        ...(serverSessions && bridge.happyCloud ? { cloud: true } : {}),
        happyLinkReceive: externalOpen,
        appLinkTake: (url) => appLinkTake(url, "popup"),
        webLinkOpen: (url) => happyAgentRouterWebLinkOpen(router, url),
        attentionFollow(id, source) {
            if (id !== happyAgentId) return () => undefined;
            preferencesFor(id);
            const stops = [
                attentionFollow(id, source),
                appearanceTheme.connectionFollow(id, source),
                modelPreferences.get(id)?.connectionFollow(source),
            ];
            return () => {
                for (const stop of stops) stop?.();
            };
        },
        // Whoever asks waits for the answer, which a step this window refuses
        // never gives: another conversation goes to the main window outright.
        conversationOpen(id, location) {
            if (id !== happyAgentId) return;
            const opened = happyAgentRouterConversationOpen(router, id, location);
            return subject.sessionHere(location.sessionId) ? opened : undefined;
        },
        groupOpen: (id, groupId) =>
            subjectOnly(id, () => happyAgentRouterGroupOpen(router, id, groupId)),
        groupForget: (id, groupId) =>
            subjectOnly(id, () => happyAgentRouterGroupForget(router, id, groupId)),
        // The conversation above it opens nowhere: this window closes with its own.
        subtasksForget: (id, removed) =>
            subjectOnly(id, () => happyAgentRouterSubtasksForget(router, id, removed, undefined)),
        messagingChannelRemoved: (id, channelId) =>
            subjectOnly(id, () =>
                happyAgentRouterPlaceForget(router, {
                    kind: "messagingChannel",
                    happyAgentId: id,
                    channelId,
                }),
            ),
        modelPreferencePersistence: preferencesFor,
        terminalColorScheme: () => appearance.get().appearance,
        viewersActivity: viewersActivityCreate(),
        ...(panel ? { windowShown: panel.shown } : {}),
    });
    const ui = desktopConnectionUiCreate({
        id: happyAgentId,
        directory,
        preferences: preferencesFor(happyAgentId),
        sidebarVisibility: happyAgentSidebarVisibilityStoreCreate(),
        router,
    });
    disposers.push(ui.dispose);

    // A Happy link pressed in an artifact's or a preview's page.
    const happyLinkUnsubscribe = bridge.happyLinkOpenSubscribe?.((url) => {
        if (appLinkTake(url, "popup") || chatWindow.linkTake(url)) return;
        happyAgentRouterHappyLinkOpen(router, url, happyAgentId);
    });
    if (happyLinkUnsubscribe) disposers.push(happyLinkUnsubscribe);
    disposers.push(
        happyShareLinkClicksRoute(document, externalOpen, {
            invites: bridge.happyCloud !== undefined,
            cloudWebHeld: (webOrigin) =>
                directory.get().happyAgents.some((entry) => entry.webOrigin === webOrigin),
        }),
    );
    const panelModel =
        panel && subject.route.kind === "chat"
            ? appChatPanelModelCreate({ directory, route: subject.route, shown: panel.shown })
            : undefined;
    // Ahead of the stores it reads.
    if (panelModel) disposers.unshift(() => panelModel.dispose());
    return {
        chatWindow,
        ...(panel && panelModel
            ? {
                  panel: {
                      model: panelModel,
                      elsewhereOpen: (target) =>
                          mainWindowOpen({ ...target, connectionId: happyAgentId }),
                      externalOpen: (url: string) => void window.open(url, "_blank", "noopener"),
                      onHeightChange: panel.heightSet,
                      previewAsked: panel.previewAsked,
                      onPreviewHeightChange: panel.previewSet,
                      onPreviewOpen: panel.previewOpen,
                  } satisfies AppChatPanelProps,
              }
            : {}),
        happyAgentId,
        ui,
        appearance,
        powerSaving: desktopPowerSavingCreate(bridge),
        attention,
        experiments,
        notifications,
        titleShimmer,
        windowState: windowStateStoreCreate(bridge, panel === undefined),
        appLinkTake,
        configReceive(next) {
            preferences.configReceived(next, () => {
                appearanceWriter.configReceived({
                    mode: configMode(next.appearance),
                    scrollbarVisibility: next.scrollbarVisibility,
                });
                titleShimmerReceived(next.titleShimmerEnabled);
            });
        },
        navigationStep(step) {
            if (step === "back") history.back();
            else history.forward();
        },
        dispose() {
            for (const dispose of disposers.splice(0)) dispose();
        },
    };
}
