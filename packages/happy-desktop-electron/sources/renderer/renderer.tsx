// First, so the cloud web app's session handling is in place before any
// module captures `fetch`.
import {
    CLOUD_WEB_PICKER_URL,
    cloudWeb,
    cloudWebLinkRead,
    cloudWebLinkRestore,
    cloudWebLinkTake,
    cloudWebPaymentsReturn,
    cloudWebSessionEndSubscribe,
    cloudWebHealthRead,
    cloudWebFetch,
    cloudWebSessionRead,
    cloudWebSignIn,
    type CloudWebHealth,
    cloudWebSignOut,
} from "./cloudWeb";
import { Fragment, useSyncExternalStore, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { formatDate, formatLocale, localeCurrent, localeSubscribe, t } from "happy-desktop-i18n";
import { RouterProvider } from "@tanstack/react-router";
import {
    DesktopStartupScreen,
    useAppMobilePairingOptions,
    happyAgentHistoryCreate,
    happyAgentRoutePathParse,
    happyAgentWelcomeWayCloud,
    happyAgentWelcomeWayCloudWaitlistedTag,
    happyAgentWelcomeWayLocal,
    happyAgentWelcomeWayLocalReady,
    happyAgentWelcomeWaysLabel,
    happyAgentWelcomeSlides,
    happyAgentRouterConversationOpen,
    happyAgentRouterGroupOpen,
    happyAgentRouterConnectionForget,
    happyAgentRouterGroupForget,
    happyAgentRouterPlaceForget,
    happyAgentRouterHappyLinkOpen,
    happyAgentRouterStartLinkOpen,
    happyAgentRouterWebLinkOpen,
    happyAgentRouterSubtasksForget,
    happyAgentRouterCreate,
    happyAgentRouterFocused,
    happyAgentRouterStepping,
    HappyAgentConnectionBoundary,
    happyAgentRouterConnectionChanged,
    happyAgentRouterSettingsClose,
    gptLiveDropSoundConnect,
    type AppCloudWebSession,
    type AppHappyAgentDaemonStore,
    type AppHappyAgentUpdateStore,
    type AppHappyAgentOutageStore,
    type AppSidebarAnnouncementStore,
    type AppHappyAgentReleaseNotesStore,
    type AppHappyAgentAppVersions,
    type AppHappyAgentUpdate,
    type AppHappyAgentDebugStore,
    type AppHappyAgentProfilerStore,
    type HappyAgentChatWindow,
    type HappyAgentRouter,
    type CallMicrophoneAccess,
    viewersActivityCreate,
    appCloudChatCards,
    useAppCloudChatHold,
    AppCloudChatHandoff,
    appCloudOnboardingChatProps,
    appCloudServerCreateSteps,
    happyNetworkProbeBrowser,
    AppClientToolPrompt,
} from "happy-desktop-app";
import {
    HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
    appearanceStoreCreate,
    appearanceStoreOwnedCreate,
    localeBoot,
    localeStoreCreate,
    appearanceThemeSyncCreate,
    hostModeOf,
    type ThemeMode,
    KEEP_AWAKE_MODE_DEFAULT,
    keepAwakeStoreOwnedCreate,
    type KeepAwakeStore,
    commandPaletteStoreCreate,
    experimentsStoreCreate,
    happyNetworkStoreCreate,
    MOBILE_PAIRING_METHOD_DEFAULT,
    mobilePairingMethodStoreCreate,
    projectsVisibilityStoreOwnedCreate,
    statusBarStoreCreate,
    feedbackStoreCreate,
    type FeedbackStore,
    desktopNotificationsStoreCreate,
    gptLiveStoreCreate,
    gptLiveExperimentsConnect,
    titleShimmerStoreOwnedCreate,
    welcomeStoreCreate,
    happyAgentNavigationOrderStoreCreate,
    happyAgentSidebarCollapseStoreCreate,
    happyAgentSidebarFolderTintStoreCreate,
    happyAgentSidebarVisibilityStoreCreate,
    happyAgentSettingsStoreOwnedCreate,
    happyAgentAttentionConnection,
    happyAgentAttentionStoreOwnedCreate,
    happyAgentClockStoreCreate,
    happyLinkInboxStoreCreate,
    happyCloudWebLinkKind,
    happyCloudWebLinkNoun,
    type HappyCloudInviteClosedCode,
    happyCloudWebOrigin,
    type HappyCloudWebLinkTarget,
    parseHappyUrl,
    serverSessionsStoreCreate,
    serverSourceHostCreate,
    happyAgentMobileConnectorStoreUnfollowed,
    type AppearanceStore,
    type AppearanceThemeSync,
    type HappyAgentClockStore,
    type HappyAgentAvatarImage,
    type HappyCloudInviteStore,
    type HappyLinkInboxStore,
    type HappyAgentAttentionStore,
    type HappyAgentCompletionSound,
    type CommandPaletteStore,
    type ExperimentsStore,
    type ProjectsVisibilityStore,
    type StatusBarStore,
    type DesktopNotificationsStore,
    type UsageAnalyticsStore,
    type GptLiveStore,
    type WelcomeStore,
    type HappyAgentNavigationOrderStore,
    type HappyAgentSidebarCollapseStore,
    type HappyAgentSidebarFolderTintStore,
    type HappyAgentSidebarVisibilityStore,
    type HappyAgentSettingsStore,
    type TitleShimmerStore,
    type HappyAgentWindowStore,
    type HappyAgentSessionId,
    happyCloudServerLinkParse,
    happyAgentOnboardingCovers,
    type HappyAgentOnboardingStore,
    type HappyAgentClientToolsAllowedStore,
    happyAgentEntityTile,
    happyAgentLoopbackUrl,
} from "happy-desktop-state";
import {
    CodeHighlightWorkers,
    commandShortcut,
    commandShortcutMatches,
    LocalOnboardingScreen,
    SetupHandoff,
    SetupPage,
    SetupActivityContext,
    ThemeScope,
    CloudWebServerPage,
    CloudWebSignInScreen,
    type CloudWebServer,
    OnboardingMore,
    WelcomeScreen,
    windowCaptionGroundGet,
    windowCaptionGroundSubscribe,
    type WindowCaptionGround,
    WindowZoomProvider,
    ZoomIndicator,
    ConnectionShell,
    CloudConnectScreen,
    CloudInviteScreen,
    imageCropOpen,
    CloudSignInNoticeDialog,
    HappyLinkNoticeDialog,
    ConnectionSurface,
    OpenInAppPill,
    RenderErrorBoundary,
    themeFontsLoad,
    ViewErrorFallback,
    type BrowserContentRenderer,
    type HtmlPreviewRenderer,
    type LivePerformanceStore,
    type ConsoleWatchStore,
    type MediaWindowOpener,
    type HappyAgentVersionStatus,
    type MenuItem,
    SetupRestartContext,
    SignOutDialog,
    type SetupRestart,
    windowCrossfade,
    happyAgentWidgetFilesErase,
} from "happy-desktop-ui";
import {
    happyArtifactPartition,
    happyHtmlPreviewPartition,
    mediaPreviewView,
    type DesktopAppearanceMode,
    type DesktopConfig,
    type DesktopGuestKeyEvent,
    type DesktopRuntimeSnapshot,
    type DesktopUpdateSnapshot,
    type HappyDesktopBridge,
} from "../shared/desktopContract";
import { happyCloudServerNameOf } from "../shared/happyCloud";
import {
    desktopCloudWaitlistStoreCreate,
    type DesktopCloudWaitlistStore,
} from "./desktopCloudWaitlistStore";
import { desktopStartRequestFromValues, desktopStartupValues } from "./desktopStartupModel";
import {
    dockUnreadPublish,
    happyAgentEntryUnreadCount,
    messagingUnreadStoreCreate,
    type MessagingUnreadStore,
} from "./dockUnread";
import { happyAgentListedConversations } from "./happyAgentListed";
import { completionChimePlay, completionChimeWanted } from "./completionChime";
import { humanChimePlay, humanChimeWanted } from "./humanChime";
import {
    desktopAppearanceThemePersistence,
    desktopCustomThemeMigrationPersistence,
} from "./desktopAppearanceTheme";
import { desktopAttentionPersistence } from "./desktopAttention";
import { desktopClientToolsCreate } from "./desktopClientTools";
import { happyAgentDirectoryKeepAwakeAgents, keepAwakePublish } from "./keepAwake";
import { desktopRuntimeStoreCreate, type DesktopRuntimeStore } from "./runtimeStore";
import {
    localOnboardingStoreCreate,
    localOnboardingView,
    type LocalOnboardingStore,
    type LocalOnboardingViewSnapshot,
} from "./localOnboardingStore";
import {
    LOCAL_HAPPY_AGENT_ID,
    happyAgentDirectoryNameForget,
    happyAgentDirectoryStoreCreate,
    type HappyAgentDirectorySnapshot,
    type HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";
import { desktopWaysStoreCreate, type DesktopWaysStore } from "./desktopWaysStore";
import {
    happyAgentDirectoryCloudLinkTarget,
    happyAgentDirectoryLinkTarget,
} from "./happyAgentDirectoryLinkTarget";
import {
    cloudWebDevice,
    cloudWebHealthStoreCreate,
    cloudWebOpenInAppHref,
    cloudWebOpenInAppStoreCreate,
    type CloudWebOpenInAppStore,
} from "./cloudWebOpenInApp";
import { happyShareLinkClicksRoute } from "./happyShareLinkClicks";
import {
    cloudWebInviteOpen,
    cloudWebJoinRead,
    cloudWebJoinStoreCreate,
    type CloudWebJoinStore,
} from "./cloudWebJoin";
import { startupValuesStoreCreate, type StartupValuesStore } from "./startupValuesStore";
import { browserDevBridgeCreate } from "./browserDevBridge";
import { cloudWebBridgeCreate } from "./cloudWebBridge";
import { cloudWebTabFollow } from "./cloudWebTab";
import { cloudWebSignInStoreCreate, type CloudWebSignInStore } from "./cloudWebSignInStore";
import { localWebBuild } from "./localWebBuild";
import {
    localWebUpdateStoreCreate,
    type LocalWebUpdateSnapshot,
    type LocalWebUpdateStore,
} from "./localWebUpdateStore";
import {
    surfaceWindowStateStoreCreate,
    windowStateStoreCreate,
    captionButtonsPlatform,
    trafficLightsPlatform,
} from "./windowStateStore";
import { DesktopBrowserView, type DesktopAppLinkTake } from "./desktopBrowserView";
import { DesktopHtmlPreviewView, type DesktopHtmlPreviewViewProps } from "./desktopHtmlPreviewView";
import { DesktopPageGuest } from "./desktopPageGuests";
import { desktopPreferencesCreate } from "./desktopPreferences";
import { desktopHistoryPersistence } from "./desktopHistory";
import { desktopConnectionUiCreate, type DesktopConnectionUi } from "./desktopConnectionUi";
import { desktopCloudJournalErase } from "./desktopCloudJournal";
import { desktopConnectionDataErase } from "./desktopConnectionDataErase";
import { desktopScrollMemoryForget } from "./desktopScrollMemory";
import { desktopViewPreferencesForget } from "./desktopViewPreferences";
import { desktopModelPreferencesForWindow } from "./desktopModelPreferences";
import { desktopCloudAuthRouterCreate, type DesktopCloudAuthEvent } from "./desktopCloudAuthRouter";
import {
    desktopCloudConnectStoreCreate,
    type DesktopCloudConnectStore,
    type DesktopCloudConnectView,
} from "./desktopCloudConnectStore";
import { desktopCloudChatGatesFollow } from "./desktopCloudChatGates";
import { desktopCloudChatHoldCreate } from "./desktopCloudChatHold";
import { desktopCloudOnboardingChatKeeperCreate } from "./desktopCloudOnboardingChatKeeper";
import { desktopCloudServerSignInCreate } from "./desktopCloudServerSignIn";
import { desktopCloudSignInMemoryCreate } from "./desktopCloudSignInMemory";
import {
    desktopCloudInviteStoreCreate,
    desktopCloudServerLeft,
    desktopExternalLinkRoute,
    desktopInviteLinkTake,
} from "./desktopCloudInviteStore";
import {
    desktopCloudSignInNoticeStoreCreate,
    type DesktopCloudSignInNoticeStore,
} from "./desktopCloudSignInNoticeStore";
import { desktopDebugStoreCreate } from "./desktopDebugStore";
import { desktopRowHeightCheckInstall } from "./desktopRowHeightCheck";
import { desktopProfilerStoreCreate } from "./desktopProfilerStore";
import { desktopMetricsStoreCreate } from "./desktopMetricsStore";
import { desktopConsoleWatchCreate } from "./desktopConsoleWatch";
import { desktopDaemonStoreCreate } from "./desktopDaemonStore";
import { desktopAgentReleaseNotesStoreCreate } from "./desktopAgentReleaseNotesStore";
import { desktopExperimentsPersistence } from "./desktopExperiments";
import {
    desktopProjectsVisibilityPersistence,
    desktopProjectsVisibilityLegacyConsume,
} from "./desktopProjectsVisibility";
import { desktopStatusBarPersistence } from "./desktopStatusBar";
import { desktopNotificationsPersistence } from "./desktopNotifications";
import { desktopLanguage } from "./desktopLanguage";
import { desktopAvatarsAnimated } from "./desktopAvatarsAnimated";
import { desktopToolCallsGrouped } from "./desktopToolCallsGrouped";
import { desktopPowerSavingCreate, type DesktopPowerSaving } from "./desktopPowerSaving";
import { desktopFeedbackPost } from "./desktopFeedback";
import { desktopGptLivePersistence } from "./desktopGptLive";
import { desktopGptLiveRuntimeCreate } from "./desktopGptLiveRuntime";
import { desktopCloudSetupDisconnect, desktopLocalSetupRestart } from "./desktopOnboardingRestart";
import {
    desktopCloudSession,
    desktopCloudSignOutStoreCreate,
    type DesktopCloudSignOutStore,
} from "./desktopCloudSignOutStore";
import { desktopWelcomeCloudRestore, desktopWelcomePersistence } from "./desktopWelcome";
import { desktopNavigationOrderPersistence } from "./desktopNavigationOrder";
import { desktopSidebarCollapsePersistence } from "./desktopSidebarCollapse";
import { desktopSidebarFolderTintPersistence } from "./desktopSidebarFolderTints";
import { DesktopBootGate, desktopBootSkip } from "./DesktopBootGate";
import { desktopAnalyticsCreate, type DesktopAnalytics } from "./desktopAnalytics";
import { desktopOs } from "./desktopOs";
import { desktopThisComputerWorks, desktopWithoutSandbox } from "./desktopThisComputerHost";
import { desktopAgentUpdateStoreCreate } from "./desktopAgentUpdateStore";
import {
    DesktopAgentBrokenGate,
    desktopAgentBrokenStoreCreate,
    desktopAgentOutageStoreCreate,
    type DesktopAgentBrokenStore,
} from "./desktopAgentBroken";
import { desktopChatWindowCreate, desktopChatWindowPathRead } from "./desktopChatWindow";
import { desktopMainWindowTargetsFollow } from "./desktopMainWindowTargets";
import {
    DesktopMediaPreviewWindow,
    desktopMediaPreviewEscapeBind,
    desktopMediaPreviewStoreCreate,
} from "./desktopMediaPreview";

/**
 * Hands one workspace file to the shell to show in a window of its own. The
 * shell decides whether the address is one of its Happy Agents' and refuses otherwise,
 * so a failure here is reported rather than retried against another route.
 */
function desktopMediaWindowOpen(bridge: HappyDesktopBridge): MediaWindowOpener {
    return (request) => {
        void bridge.mediaPreviewOpen(request.url).catch((error: unknown) => {
            console.error("Could not open the file in its own window.", error);
        });
    };
}

/**
 * Opens one HTTPS address in the machine's own browser.
 *
 * The shell routes every `window.open` from this window into an embedded
 * browser tab, which needs a workspace behind it; a page reached from
 * somewhere with no workspace — the surface a new bot is made on — has
 * nowhere to open. The shell has exactly one door to the machine's browser,
 * the one it opens the account login through, and it accepts any HTTPS
 * address; it is used here for the same act, deliberately, because the shell
 * is a host process and cannot gain a door of its own in a renderer release.
 * Anything that is not HTTPS is refused rather than sent somewhere else.
 */
declare const __HAPPY_RENDERER_VERSION__: string;

const DESKTOP_OS_NAMES = { linux: "Linux", mac: "macOS", win: "Windows" } as const;

/** What a bug report says about this window: the renderer's version and the OS it runs on. */
function desktopBugReportHost(bridge: HappyDesktopBridge): {
    readonly desktopVersion: string;
    readonly os: string;
} {
    const os = DESKTOP_OS_NAMES[desktopOs()];
    const osVersion = bridge.system?.osVersion;
    return {
        desktopVersion: __HAPPY_RENDERER_VERSION__,
        os: osVersion ? `${os} ${osVersion}` : os,
    };
}

let feedbackStore: FeedbackStore | undefined;
/** The one report to the Happy team this window writes, whichever connection is on screen. */
function desktopFeedbackStore(bridge: HappyDesktopBridge): FeedbackStore {
    const host = desktopBugReportHost(bridge);
    return (feedbackStore ??= feedbackStoreCreate({
        appVersion: host.desktopVersion,
        os: host.os,
        post: desktopFeedbackPost,
    }));
}

/** Opens a conversation in a window of its own, in a shell that has such windows. */
function desktopChatWindowOpen(bridge: HappyDesktopBridge): ((path: string) => void) | undefined {
    const open = bridge.chatWindowOpen;
    if (!open) return undefined;
    return (path) => {
        void open(path).catch((error: unknown) => {
            console.error("Could not open the chat in its own window.", error);
        });
    };
}

function desktopExternalLinkOpen(bridge: HappyDesktopBridge): (url: string) => void {
    return (url) => {
        let parsed: URL;
        try {
            parsed = new URL(url);
        } catch {
            return;
        }
        if (parsed.protocol !== "https:") return;
        void bridge.cloudAuthOpen(parsed.href).catch((error: unknown) => {
            console.error("Could not open the link in the browser.", error);
        });
    };
}

/**
 * A call's leave to use the microphone, from a shell that gives one; a shell
 * that predates calls leaves `getUserMedia` to answer on its own.
 */
function desktopCallMicrophone(bridge: HappyDesktopBridge): CallMicrophoneAccess | undefined {
    const { callMicrophoneStart, callMicrophoneRevoke, callMicrophoneSettingsOpen } = bridge;
    if (!callMicrophoneStart || !callMicrophoneRevoke) return undefined;
    return {
        start: callMicrophoneStart,
        revoke: callMicrophoneRevoke,
        ...(callMicrophoneSettingsOpen ? { settingsOpen: callMicrophoneSettingsOpen } : {}),
    };
}

/** A page in its place, or over it in a view that can go to another; see `PageGuestRetention`. */
function desktopPageRender(props: DesktopHtmlPreviewViewProps) {
    const page = <DesktopHtmlPreviewView {...props} />;
    return props.guest ? (
        <DesktopPageGuest guest={props.guest} key={props.source} page={page} />
    ) : (
        page
    );
}

const desktopHtmlPreviewRender: HtmlPreviewRenderer = (props) =>
    desktopPageRender({
        ...props,
        canvas: "paper",
        partition: happyHtmlPreviewPartition,
        popups: false,
    });

/** The History menu's chords, also run for a guest, whose key presses the menu never sees. */
const HISTORY_BACK_SHORTCUT = commandShortcut("[");
const HISTORY_FORWARD_SHORTCUT = commandShortcut("]");

/** Walks the window's history; set once the window's router exists. */
let desktopNavigationStep = (_step: "back" | "forward"): void => undefined;

const desktopArtifactPageRender: HtmlPreviewRenderer = (props) =>
    desktopPageRender({
        ...props,
        canvas: "none",
        partition: happyArtifactPartition,
        popups: true,
    });

function desktopAction(operation: Promise<void>): void {
    void operation.catch(() => undefined);
}

const COMPLETION_SOUND_MENU_PREFIX = "completion-sound:";
function completionSoundChoices(): readonly {
    readonly sound: HappyAgentCompletionSound;
    readonly label: string;
}[] {
    const words = t().desktop.connectionMenu;
    return [
        { sound: "always", label: words.completionAlways },
        { sound: "focused", label: words.completionFocused },
        { sound: "never", label: words.completionNever },
    ];
}

/** A connection tile's menu: when that connection chimes, with the current choice checked. */
function completionSoundMenuItems(current: HappyAgentCompletionSound): MenuItem[] {
    return [
        { kind: "label", label: t().desktop.connectionMenu.completionSound },
        ...completionSoundChoices().map(
            ({ sound, label }): MenuItem => ({
                kind: "item",
                id: `${COMPLETION_SOUND_MENU_PREFIX}${sound}`,
                label,
                ...(sound === current ? { icon: "check" as const } : {}),
            }),
        ),
    ];
}

// Reading everything on one server is said first in its tile's menu: the rest
// are choices kept for it, and this is the one thing done to it right now.
const NOTIFICATIONS_CLEAR_ACTION = "notifications-clear";

/** A connection tile's clear: offered while the server is connected and so can keep the marks. */
function notificationsClearMenuItems(connected: boolean): MenuItem[] {
    return [
        {
            kind: "item",
            id: NOTIFICATIONS_CLEAR_ACTION,
            label: t().desktop.connectionMenu.clearNotifications,
            ...(connected ? {} : { disabled: true }),
        },
        { kind: "separator" },
    ];
}

// Signing out of a server takes it off this app, as on the phones: the one way
// out of it.
const CLOUD_SIGN_OUT_ACTION = "happy-cloud-sign-out";
function cloudServerMenuItems(): readonly MenuItem[] {
    return [
        { kind: "separator" },
        {
            kind: "item",
            id: CLOUD_SIGN_OUT_ACTION,
            label: t().common.action.signOut,
            danger: true,
        },
    ];
}

/** The Happy Cloud connection a rail entry stands for, by its entry ID. */
function cloudServerConnectionOf(id: string): string | undefined {
    const connectionId = id.startsWith("connection:") ? id.slice("connection:".length) : id;
    return happyCloudServerNameOf(connectionId) === undefined ? undefined : connectionId;
}

/** A Happy Cloud server's handle, which picks the placeholder it wears without a picture. */
function cloudServerNameOf(id: string): string | undefined {
    const connectionId = cloudServerConnectionOf(id);
    return connectionId === undefined ? undefined : happyCloudServerNameOf(connectionId);
}

function completionSoundOf(actionId: string): HappyAgentCompletionSound | undefined {
    return completionSoundChoices().find(
        ({ sound }) => actionId === `${COMPLETION_SOUND_MENU_PREFIX}${sound}`,
    )?.sound;
}

/**
 * Publishes Happy's selected appearance source to Chromium. Electron applies it
 * process-wide, which is the boundary shared by browser guests, HTML previews,
 * and the separate media-preview window.
 */
function desktopAppearanceSynchronize(
    appearance: AppearanceStore,
    bridge: HappyDesktopBridge,
): void {
    let published: DesktopAppearanceMode | undefined;
    const publish = () => {
        // A saved theme reaches Chromium as its scheme.
        const mode = hostModeOf(appearance.get());
        if (mode === published) return;
        published = mode;
        bridge.appearanceSet(mode);
    };
    publish();
    appearance.subscribe(publish);
}

interface WorkspaceUpdate {
    readonly action: "install" | "refresh";
    readonly snapshot: AppHappyAgentUpdate;
}

function workspaceUpdate(
    native: DesktopUpdateSnapshot,
    hosted: LocalWebUpdateSnapshot,
): WorkspaceUpdate | undefined {
    if (
        native.status === "available" ||
        native.status === "downloading" ||
        native.status === "downloaded"
    )
        return {
            action: "install",
            snapshot: {
                action: "restart",
                ...(native.availableVersion ? { version: native.availableVersion } : {}),
                ...(native.message ? { detail: native.message } : {}),
                status: native.status,
            },
        };
    if (hosted.status !== "available") return undefined;
    const version =
        hosted.version !== localWebBuild?.version
            ? hosted.version
            : `build ${hosted.buildId.slice(0, 7)}`;
    return {
        action: "refresh",
        snapshot: { action: "refresh", status: "downloaded", version },
    };
}

/**
 * The renderer and the native app, each with its own update, for Settings.
 * A hosted renderer updates by reloading; the native app by restarting.
 */
function appVersions(
    bridge: HappyDesktopBridge,
    native: DesktopUpdateSnapshot | undefined,
    hosted: LocalWebUpdateSnapshot,
    hostedStore: LocalWebUpdateStore,
): AppHappyAgentAppVersions {
    return {
        onUpdatesCheck: () => {
            hostedStore.check();
            if (bridge.updateCheck) desktopAction(bridge.updateCheck());
        },
        renderer: {
            version: localWebBuild?.version ?? __HAPPY_RENDERER_VERSION__,
            status:
                hosted.status === "available"
                    ? {
                          type: "ready",
                          version:
                              hosted.version !== localWebBuild?.version
                                  ? hosted.version
                                  : `${hosted.version} (build ${hosted.buildId.slice(0, 7)})`,
                      }
                    : { type: "current" },
        },
        onRendererReload: () => window.location.reload(),
        ...(bridge.appVersion !== undefined || native !== undefined
            ? {
                  native: {
                      ...(bridge.appVersion ? { version: bridge.appVersion } : {}),
                      status: nativeVersionStatus(native),
                  },
                  onNativeRestart: () => desktopAction(bridge.updateInstall()),
              }
            : {}),
    };
}

function nativeVersionStatus(update: DesktopUpdateSnapshot | undefined): HappyAgentVersionStatus {
    switch (update?.status) {
        case undefined:
        case "idle":
            return { type: "current" };
        case "checking":
            return { type: "checking" };
        case "available":
        case "downloading":
            return {
                type: "downloading",
                ...(update.availableVersion ? { version: update.availableVersion } : {}),
                ...(update.downloadedFraction !== undefined
                    ? { fraction: update.downloadedFraction }
                    : {}),
            };
        case "downloaded":
            return update.availableVersion
                ? { type: "ready", version: update.availableVersion }
                : { type: "current" };
        case "error":
            return {
                type: "failed",
                message: update.message ?? t().desktop.window.updateCheckFailed,
            };
        case "unsupported":
            return {
                type: "unsupported",
                message: update.message ?? t().desktop.window.updateCheckFailed,
            };
    }
}

function ChoosingScreen(props: {
    bridge: HappyDesktopBridge;
    update: DesktopUpdateSnapshot;
    values: StartupValuesStore;
}) {
    const values = useSyncExternalStore(props.values.subscribe, props.values.get, props.values.get);
    return (
        <DesktopStartupScreen
            onChange={props.values.change}
            onInstallUpdate={() => desktopAction(props.bridge.updateInstall())}
            onSubmit={() =>
                desktopAction(props.bridge.runtimeStart(desktopStartRequestFromValues(values)))
            }
            phase="choosing"
            update={props.update}
            values={values}
        />
    );
}

/**
 * Mounts the local workspace under its router once a connection exists. The
 * router owns which conversation is open, so the stores of a new connection are
 * handed to it as route context rather than as props to a screen.
 */
/**
 * Renders the whole desktop tree in the selected appearance. The store outlives
 * every daemon connection and every startup phase, so the startup screens and the
 * workspace are one themed subtree rather than two.
 */
function DesktopAppearance(props: {
    appearance: AppearanceStore;
    /** The machine's power saving, which holds animated avatars still while it lasts. */
    powerSaving?: DesktopPowerSaving;
    children: ReactNode;
}) {
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    const powerSaving = useSyncExternalStore(
        props.powerSaving?.subscribe ?? powerSavingNever.subscribe,
        props.powerSaving?.get ?? powerSavingNever.get,
        props.powerSaving?.get ?? powerSavingNever.get,
    );
    // Words are read outside React (see `happy-desktop-i18n`'s runtime), so a
    // language change is a lifetime boundary: the tree remounts into it once.
    const locale = useSyncExternalStore(localeSubscribe, localeCurrent, localeCurrent);
    return (
        <ThemeScope
            avatarsAnimated={appearance.avatarsAnimated && !powerSaving}
            customTheme={appearance.customTheme}
            mode={appearance.mode}
            scrollbarVisibility={appearance.scrollbarVisibility}
            toolCallsGrouped={appearance.toolCallsGrouped}
        >
            <Fragment key={locale}>{props.children}</Fragment>
        </ThemeScope>
    );
}

/** A window without a shell to ask is never saving power. */
const powerSavingNever: DesktopPowerSaving = { get: () => false, subscribe: () => () => {} };

/**
 * Mounts the workspace router as soon as this window has a Happy Agent directory to
 * render. Which Happy Agent is on screen — and whether it has connected yet — is the
 * directory's business and the URL's, not this boundary's, so a machine that is
 * still connecting no longer holds the whole window on a startup screen.
 */
function HappyAgentBoundary(props: {
    appearance: AppearanceStore;
    commandPalette: CommandPaletteStore;
    daemon?: AppHappyAgentDaemonStore;
    /** Set on a server's surface other than the one `daemon` runs. */
    daemonElsewhere?: boolean;
    /** The local agent's update card; supplied with `daemon`, to the local surface only. */
    agentUpdate?: AppHappyAgentUpdateStore;
    /** What is new in the local agent's offered version; supplied with `daemon`. */
    agentReleaseNotes?: AppHappyAgentReleaseNotesStore;
    /** The local agent's outage, told beside its work; supplied with `daemon`. */
    agentOutage?: AppHappyAgentOutageStore;
    debug?: AppHappyAgentDebugStore;
    performance?: LivePerformanceStore;
    consoleWatch?: ConsoleWatchStore;
    profiler?: AppHappyAgentProfilerStore;
    connectionOnboarding?: boolean;
    /** The Happy Cloud server this surface is signed in to, and signing out of it. */
    cloudSession?: AppCloudWebSession;
    bridge: HappyDesktopBridge;
    browserContent?: BrowserContentRenderer;
    htmlPreview?: HtmlPreviewRenderer;
    artifactPage?: HtmlPreviewRenderer;
    mediaWindow?: MediaWindowOpener;
    experiments: ExperimentsStore;
    projectsVisibility?: ProjectsVisibilityStore;
    statusBar?: StatusBarStore;
    notifications: DesktopNotificationsStore;
    keepAwake?: KeepAwakeStore;
    platform: "desktop" | "web";
    gptLive?: GptLiveStore;
    usageAnalytics?: UsageAnalyticsStore;
    /** Set where the window shows one conversation; those above are the main window's. */
    chatWindow?: HappyAgentChatWindow;
    sidebarFolderTints?: HappyAgentSidebarFolderTintStore;
    router: HappyAgentRouter;
    navigationOrder: HappyAgentNavigationOrderStore;
    sidebarCollapse: HappyAgentSidebarCollapseStore;
    sidebarVisibility: HappyAgentSidebarVisibilityStore;
    attention: HappyAgentAttentionStore;
    /** What agents may always do in this window, for Settings. */
    clientToolsAllowed: HappyAgentClientToolsAllowedStore;
    happyAgents: HappyAgentDirectoryStore;
    settings: HappyAgentSettingsStore;
    titleShimmer: TitleShimmerStore;
    update?: WorkspaceUpdate;
    appVersions?: AppHappyAgentAppVersions;
    windowState: HappyAgentWindowStore;
    /** News on the sidebar footer's row, such as a server let off Happy Cloud's waitlist. */
    sidebarAnnouncement?: AppSidebarAnnouncementStore;
}) {
    const update = props.update;
    const callMicrophone =
        props.platform === "desktop" ? desktopCallMicrophone(props.bridge) : undefined;
    const chatWindowOpen = props.chatWindow ? undefined : desktopChatWindowOpen(props.bridge);
    return (
        <RouterProvider
            context={{
                appearance: props.appearance,
                ...((props.cloudSession ?? cloudWebSession)
                    ? { cloudWebSession: props.cloudSession ?? cloudWebSession }
                    : {}),
                browserContent: props.browserContent,
                // Only a host that keeps the person's own browser profile can
                // forget it; an older one offers no such setting.
                ...(props.browserContent && props.bridge.browserLocalDataClear
                    ? { browserDataClear: props.bridge.browserLocalDataClear }
                    : {}),
                // A development window says which checkout it came from; the
                // packaged product supplies nothing and shows nothing.
                buildIdentity: props.bridge.buildIdentity,
                bugReportHost: desktopBugReportHost(props.bridge),
                feedback: desktopFeedbackStore(props.bridge),
                commandPalette: props.commandPalette,
                connectionOnboarding: props.connectionOnboarding,
                ...(props.daemon ? { daemon: props.daemon } : {}),
                ...(props.daemonElsewhere ? { daemonElsewhere: true } : {}),
                ...(props.agentUpdate ? { agentUpdate: props.agentUpdate } : {}),
                ...(props.agentReleaseNotes ? { agentReleaseNotes: props.agentReleaseNotes } : {}),
                ...(props.agentOutage ? { agentOutage: props.agentOutage } : {}),
                ...(props.sidebarAnnouncement
                    ? { sidebarAnnouncement: props.sidebarAnnouncement }
                    : {}),
                debug: props.debug,
                ...(props.performance ? { performance: props.performance } : {}),
                ...(props.consoleWatch ? { consoleWatch: props.consoleWatch } : {}),
                profiler: props.profiler,
                htmlPreview: props.htmlPreview,
                artifactPage: props.artifactPage,
                mediaWindow: props.mediaWindow,
                // Only the packaged shell has a door to the machine's browser;
                // a browser tab opens a link the way it opens any link.
                ...(props.platform === "desktop"
                    ? { externalLinkOpen: desktopExternalLinkOpen(props.bridge) }
                    : {}),
                appVersions: props.appVersions,
                ...(update
                    ? {
                          onUpdateApply: () => {
                              if (update.action === "install")
                                  desktopAction(props.bridge.updateInstall());
                              else window.location.reload();
                          },
                          update: update.snapshot,
                      }
                    : {}),
                experiments: props.experiments,
                projectsVisibility: props.projectsVisibility,
                statusBar: props.statusBar,
                notifications: props.notifications,
                gptLive: props.gptLive,
                usageAnalytics: props.usageAnalytics,
                keepAwake: props.keepAwake,
                ...(callMicrophone ? { callMicrophone } : {}),
                navigationOrder: props.navigationOrder,
                sidebarCollapse: props.sidebarCollapse,
                ...(props.sidebarFolderTints
                    ? { sidebarFolderTints: props.sidebarFolderTints }
                    : {}),
                sidebarVisibility: props.sidebarVisibility,
                attention: props.attention,
                clientToolsAllowed: props.clientToolsAllowed,
                platform: props.platform,
                happyAgents: props.happyAgents,
                ...(props.chatWindow ? { chatWindow: props.chatWindow } : {}),
                ...(chatWindowOpen ? { chatWindowOpen } : {}),
                settings: props.settings,
                titleShimmer: props.titleShimmer,
                windowState: props.windowState,
            }}
            router={props.router}
        />
    );
}

/**
 * First-run setup, while there is any of it left to do.
 *
 * Within local mode it does own the whole window until the machine can actually
 * run Happy Agent and the person has answered the questions that follow, so the
 * workspace below is never mounted against a machine that is not ready. Which
 * stage is on is the main process's answer, so a restart, an interrupted
 * install, or a Happy Agent that disappeared resumes here rather than in a remembered
 * position.
 */
function DesktopOnboardingGate(props: {
    appearance: AppearanceStore;
    bridge: HappyDesktopBridge;
    children: ReactNode;
    clock: HappyAgentClockStore;
    happyAgents: HappyAgentDirectoryStore;
    platform: "desktop" | "web";
    store: LocalOnboardingStore;
}) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    // The machine being set up, once its Happy Agent has said who it is.
    const node = useSyncExternalStore(
        props.happyAgents.subscribe,
        () =>
            props.happyAgents.get().happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)
                ?.node,
        () =>
            props.happyAgents.get().happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)
                ?.node,
    );
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    const view = snapshot.onboarding ? localOnboardingView(snapshot) : undefined;
    // The direct connector is read only while its code is on screen.
    const linking =
        (view?.kind === "happy-mobile-desktop" && view.step.kind === "link") ||
        view?.kind === "happy-mobile-pairing";
    const pairingOptions = useAppMobilePairingOptions({
        // One code in the fixed room of this computer's own setup; alone for a remote Agent.
        layout: view?.kind === "happy-mobile-desktop" ? "dialog" : "setup",
        direct: linking
            ? props.store.happyMobileDirect()
            : happyAgentMobileConnectorStoreUnfollowed,
        clock: props.clock,
        online: () => true,
    });
    // Nothing has answered yet, so nothing is known to be owed. On an ordinary
    // launch the boot cover holds the window meanwhile; a first launch spends
    // that time on the welcome.
    if (!snapshot.onboarding) return null;
    // The interface is the final onboarding step. Keep the sidebar (+) usable
    // while Chief of Staff's unsent draft is being prepared in the background.
    if (!view || view.kind === "finishing")
        return (
            <SetupHandoff
                error={view?.message}
                busy={view?.busy}
                onRetry={() => props.store.chiefOfStaffSetup()}
            >
                {props.children}
            </SetupHandoff>
        );
    return (
        <LocalOnboardingScreen
            appearance={appearance.mode}
            {...(node
                ? {
                      node: {
                          name: node.name,
                          // The installation names no ID of its own, so its
                          // placeholder is picked by the name it goes by.
                          placeholderSeed: node.name,
                          ...(node.avatar
                              ? {
                                    imageUrl: node.avatar.url,
                                    ...(node.avatar.icon
                                        ? { imageTile: happyAgentEntityTile(node.avatar.icon) }
                                        : {}),
                                }
                              : {}),
                      },
                  }
                : {})}
            showSteps
            onAssistantsContinue={() => props.store.assistantsContinue()}
            onSandboxSetup={() => props.store.sandboxSetup()}
            {...(props.store.sandboxSkip ? { onSandboxSkip: props.store.sandboxSkip } : {})}
            {...(snapshot.onboarding.sandboxStep ? { sandboxStep: true } : {})}
            onConnectRetry={() => props.store.connectRetry()}
            onAgentUpdate={() => props.store.agentUpdate()}
            onHappyMobileConnect={() => props.store.happyMobileConnect()}
            onHappyMobileSkip={() => props.store.happyMobileSkip()}
            happyMobilePairingOptions={pairingOptions}
            onAssistantSignIn={(id) => props.store.assistantSignIn(id)}
            onAssistantInstall={(id) => props.store.assistantInstall(id)}
            onAssistantConnectCancel={(id) => props.store.assistantConnectCancel(id)}
            onClaudeTokenSubmit={(token) => props.store.claudeSetupTokenSave(token)}
            onClaudeTokenReset={() => props.store.claudeSetupTokenReset()}
            onAccountKeyAdd={(type, apiKey) => props.store.accountKeyAdd(type, apiKey)}
            onAccountBedrockAdd={(bedrock) => props.store.accountBedrockAdd(bedrock)}
            onAccountSignInAdd={(type) => props.store.accountSignInAdd(type)}
            onAccountTokenAdd={(token) => props.store.accountTokenAdd(token)}
            onAccountAddClose={() => props.store.accountAddClose()}
            onExternalOpen={
                props.platform === "desktop"
                    ? desktopExternalLinkOpen(props.bridge)
                    : (url) => window.open(url, "_blank", "noopener,noreferrer")
            }
            view={view}
        />
    );
}

/**
 * What Happy says for itself before it has been set up, in the order it says it.
 *
 * The words live here rather than in the component because they are the product
 * talking, not a layout: `WelcomeScreen` owns the centred column, the slideshow,
 * and the button, and this is the only place that decides what any of it means.
 * The order is the value hierarchy, not a feature tour. The mark names the
 * category and carries the whole summary: the whole team and every AI in one
 * open-source app, on desktop and on mobile. The next two slides
 * make the differentiators concrete — the team inside the live session first,
 * then every agent mixed in one harness. Open source and being yours to change
 * close the deck with who controls the product.
 */

/** True while the runtime is working on, or running, this machine's own Happy Agent. */
/** Counts setup's pairing codes down. It ticks only while one is on screen. */
const onboardingClock = happyAgentClockStoreCreate();

function desktopLocalPhase(snapshot: DesktopRuntimeSnapshot): boolean {
    if (snapshot.phase === "choosing" || snapshot.phase === "off") return false;
    if (snapshot.phase === "ready") return snapshot.mode === "local";
    return snapshot.request.mode === "local";
}

/**
 * Whether first-run setup holds this machine's surface, read the way
 * `DesktopOnboardingGate` decides it. Chief of Staff's handoff is the
 * workspace, so it no longer counts.
 */
function desktopLocalSetupShown(snapshot: LocalOnboardingViewSnapshot): boolean {
    if (!snapshot.runtime || !desktopLocalPhase(snapshot.runtime) || !snapshot.onboarding)
        return false;
    const view = localOnboardingView(snapshot);
    return view !== undefined && view.kind !== "finishing";
}

/**
 * Whether this computer runs local Happy: its runtime is anything but off.
 * Before the runtime has said, it counts as set up, so nothing offers setup
 * for a moment on launch.
 */
function desktopLocalSetUp(snapshot: DesktopRuntimeSnapshot | undefined): boolean {
    return snapshot?.phase !== "off";
}

type DesktopDirectoryEntry = HappyAgentDirectorySnapshot["happyAgents"][number];

/**
 * Whether a server is shown as itself: one that lets its member in, one whose
 * access is not known yet (so nothing offers the welcome for a moment on
 * launch), or one whose own sign-in is wanted, which comes before its
 * waitlist or its ban.
 */
function desktopRemoteShownAsItself(entry: DesktopDirectoryEntry): boolean {
    return entry.access === undefined || entry.signIn !== undefined;
}

const desktopNoSubscribe = (): (() => void) => () => undefined;

/** Whether a server other than this computer is something to work in. */
function desktopRemoteUsable(directory: HappyAgentDirectorySnapshot): boolean {
    return directory.happyAgents.some(
        (entry) => entry.id !== LOCAL_HAPPY_AGENT_ID && desktopRemoteShownAsItself(entry),
    );
}

/** Whether a server is shown as its reservation: it waits its turn, and its sign-in holds. */
function desktopReservationShown(entry: DesktopDirectoryEntry | undefined): boolean {
    return entry?.access?.state === "waitlisted" && entry.signIn === undefined;
}

/** The Happy Cloud server this app shows as its reservation, if there is one. */
function desktopReservedConnection(directory: HappyAgentDirectorySnapshot): string | undefined {
    for (const entry of directory.happyAgents) {
        const name = desktopReservationShown(entry) ? cloudServerConnectionOf(entry.id) : undefined;
        if (name !== undefined) return name;
    }
    return undefined;
}

/** Whether any server in this app is waiting its turn on Happy Cloud's waitlist. */
/**
 * How the setup a welcome's Local started is going, said under its action,
 * as \`DesktopLocalOffScreen\` says it: busy while its request is out, then
 * why it failed. Subscribing setup here starts none of its machine work: its
 * download and start wait for \`agentSetupBegin\`, and everything else for a
 * running local Happy Agent.
 */
function useDesktopLocalSetupProgress(onboarding: LocalOnboardingStore): {
    readonly busy: boolean;
    readonly status: { readonly text: string; readonly tone?: "problem" } | null;
} {
    const busy = useSyncExternalStore(
        onboarding.subscribe,
        () => onboarding.get().pending,
        () => onboarding.get().pending,
    );
    const failure = useSyncExternalStore(
        onboarding.subscribe,
        () => onboarding.get().failure?.message,
        () => onboarding.get().failure?.message,
    );
    return {
        busy,
        status:
            failure !== undefined
                ? { text: failure, tone: "problem" }
                : busy
                  ? { text: t().desktop.window.startingHere }
                  : null,
    };
}

function desktopRemoteWaitlisted(directory: HappyAgentDirectorySnapshot): boolean {
    return directory.happyAgents.some((entry) => entry.access?.state === "waitlisted");
}

/**
 * The welcome's Happy Cloud half: tagged "Waitlist" too while one of this
 * app's servers waits its turn.
 */
function desktopWelcomeWayCloud(waitlisted: boolean) {
    return {
        ...happyAgentWelcomeWayCloud,
        ...(waitlisted ? { tag: happyAgentWelcomeWayCloudWaitlistedTag() } : {}),
    };
}

/**
 * Happy on this computer, as the welcome's ways and a waitlist offer it:
 * whether it runs here (read from `runtime`), and the way into it.
 */
interface DesktopLocalHappy {
    /**
     * Its setup when this computer has none, else local Happy selected in
     * the sidebar; either way over whatever covered it, which is closed.
     */
    open(): void;
}

interface DesktopRendererProps {
    /** Bound to the surface that owns setup, including when another server is selected. */
    setupRestartFor(entry: DesktopDirectoryEntry | undefined): SetupRestart | undefined;
    /** Signing out of a Happy Cloud server; absent where the shell has no Happy Cloud. */
    signOut?: DesktopCloudSignOutStore;
    /** Each connection's unread channels and direct messages, which light its rail button. */
    messagingUnread: MessagingUnreadStore;
    /** Told which way the person took on the welcome, and which account they opened on the rail. */
    analytics: Pick<DesktopAnalytics, "wayChosen" | "accountSelected" | "setup">;
    connectionUis: ReadonlyMap<string, DesktopConnectionUi>;
    appearance: AppearanceStore;
    /** Keeps a theme picked in a server's onboarding chat on that server. */
    appearanceTheme: Pick<AppearanceThemeSync, "connectionThemeUpdate">;
    commandPalette: CommandPaletteStore;
    daemon?: AppHappyAgentDaemonStore;
    debug: AppHappyAgentDebugStore;
    performance?: LivePerformanceStore;
    consoleWatch?: ConsoleWatchStore;
    profiler: AppHappyAgentProfilerStore;
    onboarding: LocalOnboardingStore;
    browserContent?: BrowserContentRenderer;
    htmlPreview?: HtmlPreviewRenderer;
    artifactPage?: HtmlPreviewRenderer;
    mediaWindow?: MediaWindowOpener;
    bridge: HappyDesktopBridge;
    experiments: ExperimentsStore;
    projectsVisibility: ProjectsVisibilityStore;
    statusBar: StatusBarStore;
    notifications: DesktopNotificationsStore;
    gptLive: GptLiveStore;
    usageAnalytics: UsageAnalyticsStore;
    /** Happy Cloud's screens; absent on a shell that cannot sign in to servers. */
    cloudConnect?: DesktopCloudConnectStore;
    /** The sidebar's "+": the welcome's ways over the app. */
    ways: DesktopWaysStore;
    localHappy: DesktopLocalHappy;
    keepAwake: KeepAwakeStore;
    navigationOrder: HappyAgentNavigationOrderStore;
    sidebarCollapse: HappyAgentSidebarCollapseStore;
    sidebarFolderTints: HappyAgentSidebarFolderTintStore;
    sidebarVisibility: HappyAgentSidebarVisibilityStore;
    attention: HappyAgentAttentionStore;
    /** What agents may always do in this window, for Settings. */
    clientToolsAllowed: HappyAgentClientToolsAllowedStore;
    platform: "desktop" | "web";
    happyAgentRouter: HappyAgentRouter;
    happyAgents: HappyAgentDirectoryStore;
    settings: HappyAgentSettingsStore;
    titleShimmer: TitleShimmerStore;
    startupValues: StartupValuesStore;
    store: DesktopRuntimeStore;
    welcome: WelcomeStore;
    localWebUpdate: LocalWebUpdateStore;
    windowState: HappyAgentWindowStore;
    /**
     * What each connection surface lays out against: the window itself, or
     * the closed-inset arrangement while the connection rail owns the left edge.
     */
    surfaceWindowState: HappyAgentWindowStore;
    /** The local agent's update as the footer card tells it, held until it is connected again. */
    agentUpdate: AppHappyAgentUpdateStore;
    /** What is new in the local agent's offered version, read once a newer one is known. */
    agentReleaseNotes: AppHappyAgentReleaseNotesStore;
    /** Whether the local Happy Agent is broken badly enough to own the whole window. */
    agentBroken: DesktopAgentBrokenStore;
    /** The same outage once the window has reached the agent, told beside its work. */
    agentOutage: AppHappyAgentOutageStore;
    /** Happy Cloud's waitlist, whose news the sidebar tells; absent without Happy Cloud. */
    cloudWaitlist?: DesktopCloudWaitlistStore;
}

/**
 * The desktop's own screens: choosing where Happy should run, the startup and
 * failure states of that choice, and the workspace once a machine is connected.
 * First-run setup is layered over this rather than built into it, so the choice
 * itself is always reachable.
 */
function DesktopRenderer(props: DesktopRendererProps) {
    const preference = props.usageAnalytics;
    const enabled = useSyncExternalStore(
        preference.subscribe,
        preference.get,
        preference.get,
    ).usageAnalyticsEnabled;
    const welcome = useSyncExternalStore(
        props.welcome.subscribe,
        props.welcome.get,
        props.welcome.get,
    );
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    // Whether the window has anything to work in: Happy on this computer, or
    // a server that lets its member in. Read as booleans, so the directory's
    // own traffic does not render this.
    const localSetUp = useSyncExternalStore(
        props.store.subscribe,
        () => desktopLocalSetUp(props.store.get()),
        () => desktopLocalSetUp(props.store.get()),
    );
    const remoteUsable = useSyncExternalStore(
        props.happyAgents.subscribe,
        () => desktopRemoteUsable(props.happyAgents.get()),
        () => desktopRemoteUsable(props.happyAgents.get()),
    );
    const waitlisted = useSyncExternalStore(
        props.happyAgents.subscribe,
        () => desktopRemoteWaitlisted(props.happyAgents.get()),
        () => desktopRemoteWaitlisted(props.happyAgents.get()),
    );
    const setupProgress = useDesktopLocalSetupProgress(props.onboarding);
    const cloudConnect = props.cloudConnect;
    // A first launch opens on the welcome itself. It needs nothing from the
    // machine, so it is not held behind the boot cover while the main process
    // works out what this machine still owes. Entering setup acknowledges it and
    // enables the renderer-owned automatic download and launch. A window left
    // with nothing to work in (only servers waiting their turn or banned, and
    // no Happy on this computer) is back on the same welcome, with no rail.
    if (!welcome.welcomeAcknowledged || (cloudConnect && !localSetUp && !remoteUsable)) {
        const localBegin = () => {
            props.analytics.wayChosen("my_computer", "start");
            props.localHappy.open();
        };
        // Where Happy runs, as the phones ask it: Local sets this computer up;
        // Happy Cloud signs in, and this computer is never set up to run a
        // Happy Agent. The start page stays behind the sheet until a team is
        // connected. Every desktop shell reaches
        // Happy Cloud; only a renderer without that bridge (the browser
        // renderer, or this renderer on a shell from before every build
        // offered Happy Cloud) goes without the toggle. Nothing has started
        // here yet, so there is nothing to Restart.
        return (
            <SetupRestartContext value={undefined}>
                <WelcomeScreen
                    appearance={appearance.mode}
                    backdrop={{ kind: "sky" }}
                    menu={
                        <OnboardingMore
                            onExternalOpen={
                                props.platform === "desktop"
                                    ? desktopExternalLinkOpen(props.bridge)
                                    : (url) => window.open(url, "_blank", "noopener,noreferrer")
                            }
                        />
                    }
                    onAppearanceChange={(mode) => props.appearance.appearanceSelect(mode)}
                    slides={happyAgentWelcomeSlides}
                    {...(cloudConnect
                        ? {
                              ways: {
                                  label: happyAgentWelcomeWaysLabel(),
                                  status: setupProgress.status,
                                  ways: [
                                      {
                                          ...happyAgentWelcomeWayLocal,
                                          ...(setupProgress.busy ? { actionBusy: true } : {}),
                                          onAction: localBegin,
                                      },
                                      {
                                          ...desktopWelcomeWayCloud(waitlisted),
                                          onAction: () => {
                                              props.analytics.wayChosen("happy_cloud", "start");
                                              // A server kept waiting its turn: its reservation,
                                              // which needs no account sign-in.
                                              const reserved = desktopReservedConnection(
                                                  props.happyAgents.get(),
                                              );
                                              if (reserved !== undefined)
                                                  cloudConnect.waitlistShow(reserved);
                                              // The Cloud's own screen: its introduction over
                                              // the ways to sign in on this computer.
                                              else cloudConnect.welcomeConnectOpen();
                                          },
                                      },
                                  ],
                              },
                          }
                        : {
                              actionLabel: happyAgentWelcomeWayLocal.actionLabel,
                              onAction: localBegin,
                          })}
                />
            </SetupRestartContext>
        );
    }
    return (
        // Outside every screen below, so one mark spans the whole run-up to a
        // workspace instead of being unmounted and remounted as the window moves
        // between the screens that boot crosses.
        <DesktopBootGate
            onboarding={props.onboarding}
            happyAgents={props.happyAgents}
            runtime={props.store}
        >
            <SetupActivityContext value={enabled ? props.analytics.setup : undefined}>
                <DesktopScreens {...props} />
            </SetupActivityContext>
        </DesktopBootGate>
    );
}

function DesktopScreens(props: DesktopRendererProps) {
    const runtime = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const hostedUpdate = useSyncExternalStore(
        props.localWebUpdate.subscribe,
        props.localWebUpdate.get,
        props.localWebUpdate.get,
    );
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const sidebarVisibility = useSyncExternalStore(
        props.sidebarVisibility.subscribe,
        props.sidebarVisibility.get,
        props.sidebarVisibility.get,
    );
    const projectsVisibility = useSyncExternalStore(
        props.projectsVisibility.subscribe,
        props.projectsVisibility.get,
        props.projectsVisibility.get,
    );
    const attention = useSyncExternalStore(
        props.attention.subscribe,
        props.attention.get,
        props.attention.get,
    );
    // Subtasks light the rail's dot exactly when they wear their own.
    const subtaskUnreadShown = useSyncExternalStore(
        props.notifications.subscribe,
        props.notifications.get,
        props.notifications.get,
    ).subtaskUnreadShown;
    const messagingUnread = useSyncExternalStore(
        props.messagingUnread.subscribe,
        props.messagingUnread.get,
        props.messagingUnread.get,
    );
    // Only which machine a voice call points into: the call's transcript moves
    // many times a second and must not re-render the shell.
    const voiceFocusConnectionId = useSyncExternalStore(
        props.gptLive.subscribe,
        () => props.gptLive.get().voiceFocus?.target.connectionId,
        () => props.gptLive.get().voiceFocus?.target.connectionId,
    );
    // Only whether setup holds the window: its download progress moves many
    // times a second and must not re-render the shell either.
    const localSetupShown = useSyncExternalStore(
        props.onboarding.subscribe,
        () => desktopLocalSetupShown(props.onboarding.get()),
        () => desktopLocalSetupShown(props.onboarding.get()),
    );
    // Someone who only uses Happy Cloud never set this computer up to run a
    // Happy Agent; while a Cloud server is there, this computer has no place in
    // the rail and the first server stands in for it.
    const localOff = useSyncExternalStore(
        props.store.subscribe,
        () => props.store.get()?.phase === "off",
        () => props.store.get()?.phase === "off",
    );
    const firstRemote = directory.happyAgents.find((entry) => entry.id !== LOCAL_HAPPY_AGENT_ID);
    const localHidden = localOff && firstRemote !== undefined;
    // A server waiting its turn is never the one on screen: picking it shows
    // its reservation over the app, and whatever was on screen stays there.
    // One selected some other way, as a server just reserved is, gives way to
    // this computer, or to the first server that lets its member in.
    const wantedId = directory.activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID;
    const wantedWaiting = desktopReservationShown(
        directory.happyAgents.find((entry) => entry.id === wantedId),
    );
    const fallbackId = localHidden
        ? (directory.happyAgents.find(
              (entry) => entry.id !== LOCAL_HAPPY_AGENT_ID && entry.access?.state !== "waitlisted",
          )?.id ?? firstRemote.id)
        : LOCAL_HAPPY_AGENT_ID;
    const activeId =
        wantedWaiting || (localHidden && wantedId === LOCAL_HAPPY_AGENT_ID) ? fallbackId : wantedId;
    // Only whether the server on screen is in its setup, not each step of it.
    const serverSetup = directory.happyAgents.find(
        (entry) => entry.id === activeId && entry.id !== LOCAL_HAPPY_AGENT_ID,
    )?.setup?.onboarding;
    const serverSetupShown = useSyncExternalStore(
        serverSetup?.subscribe ?? desktopNoSubscribe,
        () => serverSetup !== undefined && happyAgentOnboardingCovers(serverSetup.get()),
        () => serverSetup !== undefined && happyAgentOnboardingCovers(serverSetup.get()),
    );
    // Setup stands beside the rail, which stays usable, whenever there is
    // another place to switch to. First-run setup owns the window: with no
    // other machine, the rail would only offer the one in setup and a "+"
    // beside it, so it stays away until setup hands over to the workspace.
    // Servers waiting their turn or banned are no other machine to switch to
    // either: only one that lets its member in keeps the rail beside setup.
    const elsewhere = directory.happyAgents.some((entry) =>
        entry.id === LOCAL_HAPPY_AGENT_ID
            ? !localOff && entry.id !== activeId
            : entry.id !== activeId && desktopRemoteShownAsItself(entry),
    );
    // The recovery page has no sidebar controls. Keep the way back to Cloud
    // visible even when the person had hidden the sidebar before setup.
    const broken = useSyncExternalStore(
        props.agentBroken.subscribe,
        props.agentBroken.get,
        props.agentBroken.get,
    );
    const railHidden =
        !(broken.presentation === "local" && activeId === LOCAL_HAPPY_AGENT_ID) &&
        (sidebarVisibility.hidden ||
            (localSetupShown && !desktopRemoteUsable(directory)) ||
            (serverSetupShown && !elsewhere));
    const main = props.connectionUis.get(LOCAL_HAPPY_AGENT_ID);
    const surfaceWindowState = props.surfaceWindowState;
    const cloudConnect = props.cloudConnect;
    // The rail's "+" is a tab of its own: selected, it stands where the
    // connection on screen stood, until a connection is chosen or added.
    const addSelected = useSyncExternalStore(
        props.ways.subscribe,
        () => props.ways.get().open,
        () => props.ways.get().open,
    );
    // An update of the local daemon does not take the window: the shell stays
    // usable, and the update is told on a card in the local sidebar's footer.
    // Only a local-only startup failure can take the whole window.
    return (
        <DesktopAgentBrokenGate store={props.agentBroken} snapshot={broken} scope="window">
            <ConnectionShell
                items={(localHidden
                    ? directory.happyAgents.filter((entry) => entry.id !== LOCAL_HAPPY_AGENT_ID)
                    : directory.happyAgents
                ).map((entry) => {
                    // Muted bots remain listed and working; hidden bots leave this set.
                    const listed = happyAgentListedConversations(
                        entry,
                        projectsVisibility,
                        attention,
                    );
                    const cloudName = cloudServerNameOf(entry.id);
                    return {
                        id: entry.id,
                        ...(cloudName === undefined
                            ? {}
                            : { cloud: true, placeholderSeed: cloudName }),
                        // The rail names a machine the way its own daemon does. The
                        // host's roster name stands in until that daemon has answered.
                        label: entry.node?.name ?? entry.label,
                        local: entry.id === LOCAL_HAPPY_AGENT_ID,
                        status: entry.status,
                        working: listed.some((conversation) => conversation.activity === "running"),
                        unread:
                            messagingUnread.has(entry.id) ||
                            happyAgentEntryUnreadCount(
                                entry,
                                projectsVisibility,
                                attention,
                                subtaskUnreadShown,
                            ) > 0,
                        ...(entry.node?.avatar
                            ? {
                                  avatar: {
                                      url: entry.node.avatar.url,
                                      thumbhash: entry.node.avatar.thumbhash,
                                      ...(entry.node.avatar.icon
                                          ? { tile: happyAgentEntityTile(entry.node.avatar.icon) }
                                          : {}),
                                  },
                              }
                            : {}),
                        // A call pointing into a machine not on screen is said on its
                        // rail button, the one place that machine is visible.
                        ...(voiceFocusConnectionId === entry.id && entry.id !== activeId
                            ? { voiceFocus: true }
                            : {}),
                    };
                })}
                selectedId={activeId}
                onSelect={(id) => {
                    // Leaving the "+" tab for a connection leaves what it had open.
                    if (addSelected) {
                        props.ways.waysClose();
                        cloudConnect?.connectCancel();
                    }
                    // The picture of the machine on screen leads out of its
                    // settings, back to where the reader was.
                    const router = props.connectionUis.get(id)?.router;
                    if (
                        !addSelected &&
                        id === activeId &&
                        router?.history.location.pathname.startsWith("/settings")
                    )
                        happyAgentRouterSettingsClose(router);
                    else {
                        // A server waiting its turn shows its reservation full
                        // window, and is not selected behind it.
                        const waiting = desktopReservationShown(
                            directory.happyAgents.find((entry) => entry.id === id),
                        );
                        const cloudName = cloudServerNameOf(id);
                        if (waiting && cloudName !== undefined && props.cloudConnect) {
                            props.cloudConnect.waitlistShow(cloudServerConnectionOf(id)!);
                            return;
                        }
                        props.analytics.accountSelected(id);
                        props.happyAgents.happyAgentActivate(id);
                    }
                }}
                itemMenuItems={(item) => [
                    ...notificationsClearMenuItems(
                        directory.happyAgents.find((entry) => entry.id === item.id)?.session !==
                            undefined && item.status === "connected",
                    ),
                    ...completionSoundMenuItems(
                        happyAgentAttentionConnection(attention, item.id).completionSound,
                    ),
                    ...(props.cloudConnect && cloudServerConnectionOf(item.id) !== undefined
                        ? cloudServerMenuItems()
                        : []),
                ]}
                onItemMenuSelect={(id, actionId) => {
                    if (actionId === NOTIFICATIONS_CLEAR_ACTION) {
                        directory.happyAgents
                            .find((entry) => entry.id === id)
                            ?.session?.workspace.sessionReadAll();
                        return;
                    }
                    const sound = completionSoundOf(actionId);
                    if (sound) props.attention.completionSoundUpdate(id, sound);
                    const connectionId = cloudServerConnectionOf(id);
                    if (connectionId !== undefined && actionId === CLOUD_SIGN_OUT_ACTION)
                        props.signOut?.signOutAsk(connectionId);
                }}
                onReorder={props.happyAgents.happyAgentReorder}
                reordering={directory.reordering}
                reorderError={directory.reorderError}
                windowControls={props.platform === "desktop"}
                collapsed={railHidden}
                error={directory.error}
                {...(cloudConnect
                    ? {
                          add: {
                              label: t().desktop.window.addHappy,
                              selected: addSelected,
                              onAdd: () => {
                                  // With local Happy already here, the only way left
                                  // to add is Happy Cloud: no need to ask which.
                                  if (desktopLocalSetUp(runtime)) cloudConnect.connectOpen();
                                  props.ways.waysOpen();
                                  if (!desktopLocalSetUp(runtime))
                                      cloudConnect.savedServersOpen(
                                          false,
                                          () => props.ways.get().open,
                                      );
                              },
                          },
                      }
                    : {})}
            >
                <ConnectionSurface
                    key={LOCAL_HAPPY_AGENT_ID}
                    active={!addSelected && activeId === LOCAL_HAPPY_AGENT_ID}
                >
                    <HappyAgentConnectionBoundary
                        {...(props.happyAgents.happyAgentReset
                            ? {
                                  onReset: () =>
                                      props.happyAgents.happyAgentReset?.(LOCAL_HAPPY_AGENT_ID),
                              }
                            : {})}
                        windowDragRegion={props.platform === "desktop"}
                    >
                        <SetupRestartContext
                            value={props.setupRestartFor(
                                directory.happyAgents.find(
                                    (entry) => entry.id === LOCAL_HAPPY_AGENT_ID,
                                ),
                            )}
                        >
                            <DesktopAgentBrokenGate
                                store={props.agentBroken}
                                snapshot={broken}
                                scope="local"
                            >
                                <DesktopLocalScreens
                                    {...props}
                                    happyAgents={main?.directory ?? props.happyAgents}
                                    windowState={surfaceWindowState}
                                />
                            </DesktopAgentBrokenGate>
                        </SetupRestartContext>
                    </HappyAgentConnectionBoundary>
                </ConnectionSurface>
                {directory.happyAgents
                    .filter((entry) => entry.id !== LOCAL_HAPPY_AGENT_ID)
                    .map((entry) => {
                        const ui = props.connectionUis.get(entry.id);
                        if (!ui) return null;
                        return (
                            <ConnectionSurface
                                key={entry.id}
                                active={!addSelected && activeId === entry.id}
                            >
                                <HappyAgentConnectionBoundary
                                    {...(props.happyAgents.happyAgentReset
                                        ? {
                                              onReset: () =>
                                                  props.happyAgents.happyAgentReset?.(entry.id),
                                          }
                                        : {})}
                                    windowDragRegion={props.platform === "desktop"}
                                >
                                    <SetupRestartContext value={props.setupRestartFor(entry)}>
                                        <HappyAgentBoundary
                                            appearance={props.appearance}
                                            bridge={props.bridge}
                                            browserContent={props.browserContent}
                                            commandPalette={ui.commandPalette}
                                            connectionOnboarding
                                            {...(props.signOut && entry.remoteId !== undefined
                                                ? {
                                                      cloudSession: desktopCloudSession(
                                                          props.signOut,
                                                          entry.remoteId,
                                                      ),
                                                  }
                                                : {})}
                                            // This computer's agent is offered for update from
                                            // every server; its progress card stays local.
                                            {...(props.daemon
                                                ? {
                                                      agentReleaseNotes: props.agentReleaseNotes,
                                                      daemon: props.daemon,
                                                      daemonElsewhere: true,
                                                  }
                                                : {})}
                                            {...(props.cloudWaitlist
                                                ? { sidebarAnnouncement: props.cloudWaitlist }
                                                : {})}
                                            experiments={props.experiments}
                                            projectsVisibility={props.projectsVisibility}
                                            statusBar={props.statusBar}
                                            notifications={props.notifications}
                                            gptLive={props.gptLive}
                                            usageAnalytics={props.usageAnalytics}
                                            keepAwake={props.keepAwake}
                                            htmlPreview={props.htmlPreview}
                                            artifactPage={props.artifactPage}
                                            mediaWindow={props.mediaWindow}
                                            navigationOrder={ui.navigationOrder}
                                            sidebarCollapse={ui.sidebarCollapse}
                                            sidebarFolderTints={props.sidebarFolderTints}
                                            sidebarVisibility={ui.sidebarVisibility}
                                            attention={props.attention}
                                            clientToolsAllowed={props.clientToolsAllowed}
                                            platform={props.platform}
                                            router={ui.router}
                                            happyAgents={ui.directory}
                                            settings={ui.settings}
                                            titleShimmer={props.titleShimmer}
                                            appVersions={appVersions(
                                                props.bridge,
                                                runtime?.update,
                                                hostedUpdate,
                                                props.localWebUpdate,
                                            )}
                                            // The app's own update restarts the window
                                            // whichever server is on screen, so every
                                            // server's footer offers it.
                                            update={
                                                runtime
                                                    ? workspaceUpdate(runtime.update, hostedUpdate)
                                                    : undefined
                                            }
                                            windowState={surfaceWindowState}
                                        />
                                    </SetupRestartContext>
                                </HappyAgentConnectionBoundary>
                            </ConnectionSurface>
                        );
                    })}
                {cloudConnect && addSelected ? (
                    <ConnectionSurface active>
                        <DesktopWays
                            analytics={props.analytics}
                            appearance={props.appearance}
                            cloudConnect={cloudConnect}
                            onboarding={props.onboarding}
                            happyAgents={props.happyAgents}
                            localHappy={props.localHappy}
                            runtime={props.store}
                            ways={props.ways}
                            {...(browserLocal
                                ? {}
                                : { externalOpen: desktopExternalLinkOpen(props.bridge) })}
                        />
                        <DesktopCloudConnect
                            appearance={props.appearance}
                            appearanceTheme={props.appearanceTheme}
                            happyAgents={props.happyAgents}
                            localHappy={props.localHappy}
                            runtime={props.store}
                            store={cloudConnect}
                            tab
                            ways={props.ways}
                            {...(browserLocal
                                ? {}
                                : { externalOpen: desktopExternalLinkOpen(props.bridge) })}
                        />
                    </ConnectionSurface>
                ) : null}
            </ConnectionShell>
        </DesktopAgentBrokenGate>
    );
}

function DesktopLocalScreens(props: DesktopRendererProps) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const hostedUpdate = useSyncExternalStore(
        props.localWebUpdate.subscribe,
        props.localWebUpdate.get,
        props.localWebUpdate.get,
    );
    const content = (
        <DesktopProtocolGate
            // A runtime that is still choosing, starting, or failing answers for
            // itself, and those screens are the more actionable ones: a version
            // gap learned from an earlier connection must not talk over the
            // reason this one is not up. The gate stays mounted across that so
            // the workspace below it is never rebuilt by the change.
            ready={snapshot?.phase === "ready"}
            happyAgents={props.happyAgents}
            {...(props.daemon ? { daemon: props.daemon } : {})}
        >
            <DesktopRuntimeContent {...props} hostedUpdate={hostedUpdate} snapshot={snapshot} />
        </DesktopProtocolGate>
    );
    // Local setup gates the workspace until this machine can run Happy Agent.
    const gated =
        !snapshot || !desktopLocalPhase(snapshot) ? (
            content
        ) : (
            <DesktopOnboardingGate
                appearance={props.appearance}
                bridge={props.bridge}
                clock={onboardingClock}
                happyAgents={props.happyAgents}
                platform={props.platform}
                store={props.onboarding}
            >
                {content}
            </DesktopOnboardingGate>
        );
    return gated;
}

/**
 * The window when this build and the host's Happy Agent cannot read each other.
 *
 * Every other unavailability in Happy belongs beside the Happy Agent it affects, and
 * this one deliberately does not. A version gap is not a connection that might
 * come back: the daemon is up, answering, and speaking a protocol this build has
 * no code for, so nothing behind this screen would work and nothing anyone does
 * in it would change that. Waiting is not one of the options, which is why it is
 * not shown as a state to wait in.
 *
 * It is the host alone. A node with the same gap is one machine of several
 * whose work is missing while the rest of the app still does its job, so that
 * stays a notice beside that node.
 */
function DesktopProtocolGate(props: {
    children: ReactNode;
    daemon?: AppHappyAgentDaemonStore;
    /** False while the runtime still owns the window with a screen of its own. */
    ready: boolean;
    happyAgents: HappyAgentDirectoryStore;
}) {
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const daemonStore = props.daemon ?? unavailableDaemonStore;
    const daemon = useSyncExternalStore(daemonStore.subscribe, daemonStore.get, daemonStore.get);
    const mismatch = props.ready
        ? directory.happyAgents.find((happyAgent) => happyAgent.id === LOCAL_HAPPY_AGENT_ID)
              ?.protocolMismatch
        : undefined;
    if (!mismatch) return <>{props.children}</>;
    const upgrading = daemon.operation === "upgrading";
    return (
        <SetupRestartContext value={undefined}>
            <SetupPage
                {...(daemon.updateAvailable || upgrading
                    ? {
                          action: {
                              busy: upgrading,
                              label: upgrading
                                  ? t().desktop.protocol.updating
                                  : daemon.availableVersion
                                    ? t().desktop.protocol.updateTo({
                                          version: daemon.availableVersion,
                                      })
                                    : t().desktop.protocol.updateToLatest,
                              onSelect: daemonStore.daemonUpgrade,
                          },
                      }
                    : {})}
                copy={`${mismatch.message} ${
                    !daemon.managed
                        ? t().desktop.protocol.external
                        : daemon.error
                          ? t().desktop.protocol.checkFailed({ error: daemon.error })
                          : daemon.updateAvailable || upgrading
                            ? t().desktop.protocol.installVerified
                            : t().desktop.protocol.checking
                }`}
                data-testid="desktop-protocol-screen"
                scene="owl"
                title={t().desktop.protocol.title}
            />
        </SetupRestartContext>
    );
}

const unavailableDaemonSnapshot = {
    install: { phase: "idle" },
    managed: false,
    operation: "idle",
    runtime: "stopped",
    updateAvailable: false,
    versions: [],
} as const;
const unavailableDaemonStore: AppHappyAgentDaemonStore = {
    daemonCheck: () => undefined,
    daemonInstall: () => undefined,
    daemonInstallDismiss: () => undefined,
    daemonInstallKill: () => undefined,
    daemonRestart: () => undefined,
    daemonUpgrade: () => undefined,
    daemonVersionSelect: () => undefined,
    get: () => unavailableDaemonSnapshot,
    subscribe: () => () => undefined,
};

/**
 * This computer's place in the rail while it runs no Happy Agent. Nothing is
 * started until the person asks for it here; Happy Cloud works without it.
 */
function DesktopLocalOffScreen(props: {
    cloudConnect?: DesktopCloudConnectStore;
    onboarding: LocalOnboardingStore;
}) {
    const setup = useSyncExternalStore(
        props.onboarding.subscribe,
        props.onboarding.get,
        props.onboarding.get,
    );
    return (
        <SetupRestartContext value={undefined}>
            <SetupPage
                action={{
                    busy: setup.pending === true,
                    label: t().desktop.localOff.setUp,
                    onSelect: () => props.onboarding.agentSetupBegin(),
                }}
                copy={t().desktop.localOff.copy}
                data-testid="desktop-local-off-screen"
                scene="cloud-variation"
                {...(setup.failure ? { status: { label: setup.failure.message } } : {})}
                {...(props.cloudConnect
                    ? {
                          secondary: {
                              label: t().desktop.localOff.connectCloud,
                              onSelect: props.cloudConnect.connectOpen,
                          },
                      }
                    : {})}
                title={t().desktop.localOff.title}
            />
        </SetupRestartContext>
    );
}

function DesktopRuntimeContent(
    props: DesktopRendererProps & {
        hostedUpdate: LocalWebUpdateSnapshot;
        snapshot: DesktopRuntimeSnapshot | undefined;
    },
) {
    const { hostedUpdate, snapshot } = props;
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const materialized = directory.happyAgents.some((entry) => entry.session !== undefined);
    if (snapshot?.phase === "off")
        return (
            <DesktopLocalOffScreen
                {...(props.cloudConnect ? { cloudConnect: props.cloudConnect } : {})}
                onboarding={props.onboarding}
            />
        );
    if (!snapshot && !materialized)
        return (
            <DesktopStartupScreen
                message={t().desktop.window.readingSettings}
                onChange={() => undefined}
                onSubmit={() => undefined}
                phase="starting"
                values={desktopStartupValues()}
            />
        );
    if (snapshot?.phase === "choosing" && !materialized)
        return (
            <ChoosingScreen
                bridge={props.bridge}
                update={snapshot.update}
                values={props.startupValues}
            />
        );
    if (snapshot?.phase === "starting" && !materialized)
        return (
            <DesktopStartupScreen
                message={snapshot.message}
                onChange={() => undefined}
                onInstallUpdate={() => desktopAction(props.bridge.updateInstall())}
                onSubmit={() => undefined}
                phase="starting"
                update={snapshot.update}
                values={desktopStartupValues(snapshot.request)}
            />
        );
    if (snapshot?.phase === "error" && !materialized)
        return (
            <DesktopStartupScreen
                error={snapshot.message}
                onChange={() => undefined}
                onInstallUpdate={() => desktopAction(props.bridge.updateInstall())}
                onRetry={
                    snapshot.retryable
                        ? () => desktopAction(props.bridge.runtimeRetry())
                        : undefined
                }
                onSubmit={() => undefined}
                phase="error"
                update={snapshot.update}
                values={desktopStartupValues(snapshot.request)}
            />
        );

    return (
        <HappyAgentBoundary
            appearance={props.appearance}
            bridge={props.bridge}
            commandPalette={props.commandPalette}
            // The web app's one connection is a Happy Cloud server, which
            // admits a member only once their profile is saved.
            connectionOnboarding={cloudWeb}
            {...(props.daemon
                ? {
                      agentOutage: props.agentOutage,
                      agentReleaseNotes: props.agentReleaseNotes,
                      agentUpdate: props.agentUpdate,
                      daemon: props.daemon,
                  }
                : {})}
            debug={props.debug}
            {...(props.performance ? { performance: props.performance } : {})}
            {...(props.consoleWatch ? { consoleWatch: props.consoleWatch } : {})}
            {...(props.cloudWaitlist ? { sidebarAnnouncement: props.cloudWaitlist } : {})}
            profiler={props.profiler}
            browserContent={props.browserContent}
            htmlPreview={props.htmlPreview}
            artifactPage={props.artifactPage}
            mediaWindow={props.mediaWindow}
            experiments={props.experiments}
            projectsVisibility={props.projectsVisibility}
            statusBar={props.statusBar}
            notifications={props.notifications}
            keepAwake={props.keepAwake}
            gptLive={props.gptLive}
            usageAnalytics={props.usageAnalytics}
            navigationOrder={props.navigationOrder}
            sidebarCollapse={props.sidebarCollapse}
            sidebarFolderTints={props.sidebarFolderTints}
            sidebarVisibility={props.sidebarVisibility}
            attention={props.attention}
            clientToolsAllowed={props.clientToolsAllowed}
            platform={props.platform}
            router={props.happyAgentRouter}
            happyAgents={props.happyAgents}
            settings={props.settings}
            titleShimmer={props.titleShimmer}
            update={snapshot ? workspaceUpdate(snapshot.update, hostedUpdate) : undefined}
            appVersions={appVersions(
                props.bridge,
                snapshot?.update,
                hostedUpdate,
                props.localWebUpdate,
            )}
            windowState={props.windowState}
        />
    );
}

// Browser-local dev mode is signalled by a CSP-safe meta tag the dev server
// injects (an inline script would be blocked by the page's script-src policy).
// The cloud web app is a browser tab too, with its own server as the bridge's
// Happy Agent.
const browserLocal =
    cloudWeb ||
    document.querySelector('meta[name="happy-browser-local"]')?.getAttribute("content") === "1";
/** The cloud web app's own server, switching and signing out, for Settings. */
const cloudWebSession = cloudWeb
    ? {
          serverName: window.location.hostname.split(".")[0] ?? window.location.hostname,
          onServerSwitch: () => window.location.assign(CLOUD_WEB_PICKER_URL),
          onSignOut: () => void cloudWebSignOut(),
      }
    : undefined;
/**
 * The cloud web app's own server's link it was opened at, taken off the
 * address before any router reads it; opened in the window once its server
 * is live, with an offer to open it in the installed app instead.
 */
const cloudWebLinkOpened = cloudWebSession
    ? cloudWebLinkRead(cloudWebSession.serverName)
    : undefined;
/** The device the cloud web app runs on; a phone has no web app, only its link page. */
const cloudWebDeviceIs = cloudWebDevice(navigator);
/** What this page's server tells anyone: its instance, which Open in Happy names, its name and picture. */
const cloudWebHealth = cloudWebHealthStoreCreate(cloudWebHealthRead);

/** The server as a visitor sees it, once its health named it; never by its handle. */
function cloudWebServerShown(health: CloudWebHealth | undefined): CloudWebServer | undefined {
    if (health?.name === undefined) return undefined;
    return {
        name: health.name,
        ...(health.imageUrl === undefined ? {} : { imageUrl: health.imageUrl }),
        ...(cloudWebSession ? { handle: cloudWebSession.serverName } : {}),
    };
}
/** An invitation this page was opened at, `/join#<token>`: its page is all there is. */
const cloudWebJoinOpened = cloudWeb ? cloudWebJoinRead() : undefined;
/** A phone opened a link: the page that hands it to the app is all there is. */
const cloudWebLinkPageOnly = cloudWebLinkOpened !== undefined && cloudWebDeviceIs !== "computer";
if (cloudWebLinkOpened && !cloudWebLinkPageOnly) cloudWebLinkTake(cloudWebLinkOpened);
const bridge =
    window.happyDesktop ??
    (cloudWeb ? cloudWebBridgeCreate() : browserLocal ? browserDevBridgeCreate() : undefined);
desktopRowHeightCheckInstall();
// The window's language, loaded before anything renders so the first frame
// already reads in it; `lang` lets the platform pick the right CJK glyphs.
const languageApply = (): void => {
    document.documentElement.lang = formatLocale();
};
localeSubscribe(languageApply);
await localeBoot(desktopLanguage.read());
languageApply();
const rootElement = document.getElementById("root")!;
// The window renders at once but shows nothing until its faces are in, so its
// first painted frame already has every word and icon rather than filling them
// in a frame later. Transparent rather than hidden, so autofocus still lands.
rootElement.style.opacity = "0";
void themeFontsLoad(1000).then(() => {
    rootElement.style.opacity = "";
    // index.html's static mark held the window until now; the boot cover draws
    // the same mark in the same place from here on.
    document.getElementById("happy-boot-mark")?.remove();
});
const root = createRoot(rootElement);
// The cloud web app has no session, on a first visit or after one ended (its
// data is then already being erased): the whole page becomes the way to sign in,
// with nothing else on it.
if (cloudWeb) {
    cloudWebPaymentsReturn();
    const signIn = cloudWebSignInStoreCreate();
    // Signed out with a link the page was opened at, the link's own page
    // stands in for the sign-in, at the link's address; a session that ends
    // mid-work asks to sign in again, saying what was waiting.
    cloudWebSessionEndSubscribe((when) => {
        const linkPage = cloudWebLinkOpened !== undefined && when === "start";
        if (linkPage) cloudWebLinkRestore();
        root.render(
            <DesktopAppearance appearance={appearanceStoreCreate()}>
                {linkPage && cloudWebLinkOpened ? (
                    <CloudWebLinkPage target={cloudWebLinkOpened} />
                ) : (
                    <CloudWebSignedOut store={signIn} />
                )}
            </DesktopAppearance>,
        );
    });
}
// A todo list is laid over a picture; fetching and decoding both of them now
// means opening a list paints its background with it instead of a frame later.

/* The View menu owns zooming, so `bridge` is the only thing that hears of it.
   What is counted is how many times zoom was asked for, not what it came to:
   the count is the React key, so pressing ⌘0 twice at 100% shows the read-out
   twice, where keying on the percentage would remount nothing the second time
   and leave the fade to finish silently. Zero asks is a cold start, which shows
   nothing. The percentage is written in the same tick as the count. */
let zoomAsks = 0;
let zoomPercent = 100;
const zoomSubscribe = (listener: () => void) => {
    if (!bridge) return () => {};
    return bridge.zoomSubscribe((percent) => {
        zoomAsks += 1;
        zoomPercent = percent;
        listener();
    });
};

/** Sign out's question, from a server's menu or Account settings. */
function DesktopCloudSignOut(props: { store: DesktopCloudSignOutStore }): ReactNode {
    const asked = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    if (!asked) return null;
    return (
        <SignOutDialog
            {...(asked.failed ? { error: t().desktop.cloud.signOutFailed } : {})}
            onCancel={props.store.signOutCancel}
            onConfirm={props.store.signOutConfirm}
            serverName={asked.serverName}
        />
    );
}
/** The window's one Happy account sign-in notice, centered over everything else. */
function DesktopCloudSignInNotice(props: { store: DesktopCloudSignInNoticeStore }): ReactNode {
    const notice = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    if (!notice) return null;
    return (
        <CloudSignInNoticeDialog
            chiefOfStaff={notice.chiefOfStaff}
            onAccountSettingsOpen={props.store.accountSettingsOpen}
            onChiefOfStaffAsk={props.store.chiefOfStaffAsk}
            onClose={props.store.noticeClose}
            onConnectionOpen={props.store.connectionOpen}
            onSignIn={props.store.signInStart}
            onTeamConnect={props.store.teamConnect}
            onTeamsCheck={props.store.teamsCheck}
            view={notice.view}
        />
    );
}
/**
 * The rail's "+" tab: the welcome's two ways in a connection's place beside
 * the rail. Local opens this computer's setup, or local Happy once it has
 * one; Happy Cloud opens its own screens in the same tab.
 */
function DesktopWays(props: {
    /** Told which way the person took. */
    analytics: Pick<DesktopAnalytics, "wayChosen">;
    ways: DesktopWaysStore;
    appearance: AppearanceStore;
    runtime: DesktopRuntimeStore;
    happyAgents: HappyAgentDirectoryStore;
    cloudConnect: DesktopCloudConnectStore;
    onboarding: LocalOnboardingStore;
    localHappy: DesktopLocalHappy;
    externalOpen?: (url: string) => void;
}): ReactNode {
    const { open } = useSyncExternalStore(props.ways.subscribe, props.ways.get, props.ways.get);
    const setupProgress = useDesktopLocalSetupProgress(props.onboarding);
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    const localSetUp = useSyncExternalStore(
        props.runtime.subscribe,
        () => desktopLocalSetUp(props.runtime.get()),
        () => desktopLocalSetUp(props.runtime.get()),
    );
    const waitlisted = useSyncExternalStore(
        props.happyAgents.subscribe,
        () => desktopRemoteWaitlisted(props.happyAgents.get()),
        () => desktopRemoteWaitlisted(props.happyAgents.get()),
    );
    const cloudShown = useSyncExternalStore(
        props.cloudConnect.subscribe,
        () => desktopCloudConnectInTab(props.cloudConnect.get()),
        () => desktopCloudConnectInTab(props.cloudConnect.get()),
    );
    // Happy Cloud chosen, its screens take the tab's place.
    if (!open || cloudShown) return null;
    return (
        <WelcomeScreen
            appearance={appearance.mode}
            backdrop={{ kind: "sky" }}
            data-testid="desktop-ways"
            menu={<OnboardingMore onExternalOpen={props.externalOpen} />}
            slides={happyAgentWelcomeSlides}
            ways={{
                label: happyAgentWelcomeWaysLabel(),
                status: localSetUp ? null : setupProgress.status,
                ways: [
                    {
                        ...happyAgentWelcomeWayLocal,
                        ...(localSetUp ? happyAgentWelcomeWayLocalReady : {}),
                        ...(!localSetUp && setupProgress.busy ? { actionBusy: true } : {}),
                        onAction: () => {
                            props.analytics.wayChosen("my_computer", "add");
                            props.localHappy.open();
                        },
                    },
                    {
                        ...desktopWelcomeWayCloud(waitlisted),
                        onAction: () => {
                            props.analytics.wayChosen("happy_cloud", "add");
                            props.cloudConnect.connectOpen();
                        },
                    },
                ],
            }}
        />
    );
}
/** Whether Happy Cloud's screens may stand in the rail's "+" tab: not those in a page's place. */
function desktopCloudConnectInTab(view: DesktopCloudConnectView | undefined): boolean {
    return view !== undefined && view.start !== true;
}
const pictureSubscribeNone = () => () => undefined;
const pictureNone = () => undefined;

/**
 * Happy Cloud's screens: in the rail's "+" tab while it is selected (`tab`),
 * otherwise full window over everything else.
 */
function DesktopCloudConnect(props: {
    store: DesktopCloudConnectStore;
    ways: DesktopWaysStore;
    tab?: boolean;
    appearance: AppearanceStore;
    appearanceTheme: Pick<AppearanceThemeSync, "connectionThemeUpdate">;
    runtime: DesktopRuntimeStore;
    happyAgents: HappyAgentDirectoryStore;
    localHappy: DesktopLocalHappy;
    externalOpen?: (url: string) => void;
}): ReactNode {
    const view = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    // A reservation offers setting Happy up on this computer only while there
    // is nothing else to work in; otherwise it offers nothing to press.
    const localSetUp = useSyncExternalStore(
        props.runtime.subscribe,
        () => desktopLocalSetUp(props.runtime.get()),
        () => desktopLocalSetUp(props.runtime.get()),
    );
    const remoteUsable = useSyncExternalStore(
        props.happyAgents.subscribe,
        () => desktopRemoteUsable(props.happyAgents.get()),
        () => desktopRemoteUsable(props.happyAgents.get()),
    );
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    const pictureStore = props.store.picture;
    const picture = useSyncExternalStore(
        pictureStore?.subscribe ?? pictureSubscribeNone,
        pictureStore?.get ?? pictureNone,
        pictureStore?.get ?? pictureNone,
    );
    const tabSelected = useSyncExternalStore(
        props.ways.subscribe,
        () => props.ways.get().open,
        () => props.ways.get().open,
    );
    const signOut = useSyncExternalStore(
        props.store.subscribe,
        props.store.signOutScope,
        props.store.signOutScope,
    );
    const chatStore = view?.kind === "chat" ? props.store.chat() : undefined;
    const chat = useSyncExternalStore(
        chatStore?.subscribe ?? pictureSubscribeNone,
        chatStore?.get ?? pictureNone,
        chatStore?.get ?? pictureNone,
    );
    // The chat's server, connected behind the chat, draws its steps' cards.
    const chatServerId = chat
        ? `connection:${props.store.connectionId(chat.server.name)}`
        : undefined;
    const chatServer = useSyncExternalStore(
        props.happyAgents.subscribe,
        () => props.happyAgents.get().happyAgents.find((entry) => entry.id === chatServerId),
        () => props.happyAgents.get().happyAgents.find((entry) => entry.id === chatServerId),
    );
    // Only the connection belonging to this account chat can answer its cards.
    const chatSetup =
        chat &&
        chatServer?.remoteId === props.store.connectionId(chat.server.name) &&
        view?.kind === "chat" &&
        view.connectedServer === chat.server.id
            ? chatServer.setup
            : undefined;
    const hold = useAppCloudChatHold(chat, chatSetup?.onboarding);
    const supervisor = window.happyDesktop?.happyCloud?.supervisor;
    const cardProps =
        chat && chatStore
            ? { chatStore, chat, setup: chatSetup, serverLabel: chatServer?.label }
            : undefined;
    const stepLive = cardProps
        ? appCloudChatCards({
              ...cardProps,
              placeholderSeed: chatServerId ?? cardProps.chat.server.name,
              runner: supervisor !== undefined && desktopThisComputerWorks(supervisor),
              withoutSandbox: desktopWithoutSandbox(),
              onExternalOpen: props.externalOpen,
          })
        : undefined;
    if (
        !view ||
        view.kind === "deviceCode" ||
        view.kind === "deviceClaimed" ||
        view.kind === "deviceSigningIn" ||
        view.kind === "deviceEnded"
    )
        return null;
    // The tab draws what may stand in it while it is selected; the window, the rest.
    if ((tabSelected && desktopCloudConnectInTab(view)) !== (props.tab === true)) return null;
    return (
        <>
            {hold.look}
            <CloudConnectScreen
                signOut={signOut}
                appearance={appearance.mode}
                {...(props.tab ? { tab: true } : {})}
                createSteps={appCloudServerCreateSteps}
                {...(chatStore && chat && view.kind === "chat"
                    ? {
                          chat: {
                              ...appCloudOnboardingChatProps(
                                  chatStore,
                                  chat,
                                  view.back ? props.store.chatBack : undefined,
                                  props.externalOpen,
                                  stepLive,
                                  {
                                      appearance: props.appearance,
                                      keep: (mode) =>
                                          chatServerId === undefined
                                              ? undefined
                                              : props.appearanceTheme.connectionThemeUpdate(
                                                    chatServerId,
                                                    mode,
                                                ),
                                  },
                                  hold.held,
                              ),
                              ...(!chat.error &&
                              !chatSetup &&
                              chat.input.kind === "step" &&
                              view.connectionFailed
                                  ? {
                                        error: {
                                            message: t().desktop.directory.openFailed,
                                            retry: true,
                                        },
                                        onRetry: props.store.chatConnectRetry,
                                    }
                                  : {}),
                          },
                      }
                    : {})}
                {...(localSetUp || (remoteUsable && view.kind !== "accounts")
                    ? {}
                    : { local: { onOpen: props.localHappy.open } })}
                {...(props.externalOpen ? { onExternalOpen: props.externalOpen } : {})}
                {...(pictureStore && picture
                    ? {
                          picture: {
                              opening: picture.opening,
                              ...(picture.picked ? { url: picture.picked.imageUrl } : {}),
                              ...(picture.crop ? { crop: picture.crop } : {}),
                              ...(picture.error ? { error: picture.error } : {}),
                              onChoose: (file: File) => void pictureStore.pictureChoose(file),
                              onCropCancel: pictureStore.pictureCropCancel,
                              onCropConfirm: (
                                  region: Parameters<typeof pictureStore.pictureCropConfirm>[0],
                              ) => void pictureStore.pictureCropConfirm(region),
                          },
                      }
                    : {})}
                onClose={props.store.connectCancel}
                onContinue={props.store.connectConfirm}
                onSignIn={props.store.signInStart}
                onAccountsOpen={props.store.accountsOpen}
                onAccountAdd={props.store.accountAdd}
                onAccountServerOpen={props.store.accountServerOpen}
                onAccountCreate={props.store.accountCreate}
                onAccountRetry={props.store.accountRetry}
                onAccountSignOut={props.store.accountSignOut}
                onCreate={props.store.serverCreate}
                onCreateNameChange={props.store.createNameUpdate}
                onCreateOpen={props.store.createOpen}
                onLogoPress={props.store.logoPress}
                onTestLoginChange={props.store.testLoginUpdate}
                onTestPasswordChange={props.store.testPasswordUpdate}
                onTestSignIn={props.store.testSignIn}
                onEmailOpen={props.store.emailOpen}
                onEmailChange={props.store.emailUpdate}
                onEmailCodeSend={props.store.emailCodeSend}
                onEmailCodeChange={props.store.emailCodeUpdate}
                onEmailCodeVerify={props.store.emailCodeVerify}
                onEmailCodeResend={props.store.emailCodeResend}
                onEmailChangeOpen={props.store.emailChangeOpen}
                onServerPick={props.store.serverPick}
                onReplacementAnswer={props.store.replacementAnswer}
                onServersRetry={props.store.serversRetry}
                view={view}
            />
            {cardProps?.chat.handoff ? <AppCloudChatHandoff {...cardProps} /> : null}
        </>
    );
}
/** An invitation to a Happy Cloud server, opened from its link, over everything else. */
function DesktopCloudInvite(props: {
    store: HappyCloudInviteStore;
    appearance: AppearanceStore;
}): ReactNode {
    const view = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    if (!view) return null;
    return (
        <CloudInviteScreen
            appearance={appearance.mode}
            onAccountSwitch={props.store.inviteAccountSwitch}
            onClose={props.store.inviteClose}
            onJoin={props.store.inviteJoin}
            onLeft={props.store.inviteLeft}
            onRetry={props.store.inviteRetry}
            onServerOpen={props.store.inviteServerOpen}
            onSignIn={props.store.inviteSignIn}
            onSignInCancel={props.store.inviteSignInCancel}
            view={view}
        />
    );
}
/**
 * The cloud web app's offer to open the link it was opened at in the installed
 * app, until dismissed; on a computer, once this server has said which
 * instance it is.
 */
function CloudWebOpenInApp(props: {
    happyAgents: HappyAgentDirectoryStore;
    store: CloudWebOpenInAppStore;
    target: HappyCloudWebLinkTarget;
}): ReactNode {
    const dismissed = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    if (dismissed) return null;
    const instanceId = directory.happyAgents.find(
        (entry) => entry.webOrigin === props.target.webOrigin,
    )?.instanceId;
    const href = cloudWebOpenInAppHref(props.target, instanceId);
    if (href === undefined) return null;
    return (
        <OpenInAppPill
            onDismiss={props.store.dismiss}
            onOpen={() => window.location.assign(href)}
        />
    );
}
/** Why a Happy link from outside was not opened, centered over everything else. */
function DesktopHappyLinkNotice(props: { store: HappyLinkInboxStore }): ReactNode {
    const { notice } = useSyncExternalStore(
        props.store.subscribe,
        props.store.get,
        props.store.get,
    );
    if (!notice) return null;
    return <HappyLinkNoticeDialog onClose={props.store.noticeDismiss} view={notice} />;
}

/* The traffic lights do not zoom with the page, so the safe area reserved for
   them is divided by the page's zoom. That zoom outlives a reload (a renderer
   update, ⌘R, another window of this origin) while the View menu reports only
   its own steps, so it is read from the window itself: the page fills the
   whole window, whose width is in screen points and whose viewport is in CSS
   pixels.

   It is read only when it can have changed: at load, and when the device pixel
   ratio — the screen's scale times the zoom — moves. Never on resize: the
   browser delivers the window's new width and its new viewport separately, so
   a resize read one against the other's old value and kept that wrong zoom
   until the next resize, which after a full-screen change or a dragged edge
   put the sidebar toggle over the lights. A zoom step leaves the window as it
   is, so its width is current whenever the ratio moves. */
const windowZoomApply = () => {
    const viewport = window.visualViewport?.width ?? window.innerWidth;
    if (!(viewport > 0) || !(window.outerWidth > 0)) return;
    const zoom = Math.round((window.outerWidth / viewport) * 1000) / 1000;
    document.documentElement.style.setProperty("--happy-window-zoom", String(zoom));
};
const windowZoomWatch = () => {
    windowZoomApply();
    matchMedia(`(resolution: ${String(window.devicePixelRatio)}dppx)`).addEventListener(
        "change",
        windowZoomWatch,
        { once: true },
    );
};
windowZoomWatch();

/* How far this shell moved the macOS traffic lights from where a bare 40pt
   title band puts them, (14, 13): the window chrome's safe area and every
   control kept level with the lights follow it. A shell that does not say
   draws them there. */
const trafficLightShift = (() => {
    const position = bridge?.trafficLightPosition;
    return position ? { x: position.x - 14, y: position.y - 13 } : { x: 0, y: 0 };
})();
document.documentElement.style.setProperty(
    "--happy-window-controls-shift-x",
    `${String(trafficLightShift.x)}px`,
);
document.documentElement.style.setProperty(
    "--happy-window-controls-shift-y",
    `${String(trafficLightShift.y)}px`,
);
/* Off macOS there are no lights to follow, so the sidebar's controls come down
   by the cards' own 8px gap, level with the tabs in the card beside them. The
   gap zooms with the page, so unlike the lights' shift it is not divided.
   On Windows the card starts under the caption strip instead, and the controls
   stand in that strip, level with the caption buttons. */
if (bridge && !trafficLightsPlatform())
    document.documentElement.style.setProperty(
        "--happy-window-controls-top",
        captionButtonsPlatform() ? "0px" : "8px",
    );

/* The Windows caption buttons take the app's chrome colour over the app and are
   clear over a page that paints the whole window. Told once a frame at most, so
   one screen giving way to the next is one change. */
if (bridge?.windowCaptionGroundSet) {
    const report = bridge.windowCaptionGroundSet;
    let sent: WindowCaptionGround = "page";
    let frame: number | undefined;
    report(sent);
    windowCaptionGroundSubscribe(() => {
        frame ??= requestAnimationFrame(() => {
            frame = undefined;
            const ground = windowCaptionGroundGet();
            if (ground === sent) return;
            sent = ground;
            report(ground);
        });
    });
}

function DesktopZoomIndicator(): ReactNode {
    const asks = useSyncExternalStore(zoomSubscribe, () => zoomAsks);
    return asks === 0 ? undefined : <ZoomIndicator key={asks} percent={zoomPercent} />;
}
/* What the View menu last set the zoom to, for the surfaces that lay out by
   it. They would otherwise have to infer zoom from the device pixel ratio,
   which also changes when the window moves to a display of another density.
   A browser tab zooms itself and reports nothing, so there it stays inferred. */
function DesktopWindowZoom(props: { children: ReactNode; reported: boolean }): ReactNode {
    const percent = useSyncExternalStore(zoomSubscribe, () => zoomPercent);
    return props.reported ? (
        <WindowZoomProvider percent={percent}>{props.children}</WindowZoomProvider>
    ) : (
        props.children
    );
}
// The preview window is this same document, launched with the reduced bridge and
// loaded with the view it should mount. Deciding it here rather than after a
// round trip means the first frame is already the file instead of the whole
// application appearing for a beat.
const mediaPreviewBridge =
    new URLSearchParams(location.search).get(mediaPreviewView.key) === mediaPreviewView.value
        ? window.happyMediaPreview
        : undefined;
/* The conversation this window shows alone. It is this same document with the
   whole bridge, so a shell that cannot send anything on to its main window is
   never asked for one. */
const chatWindowPath = desktopChatWindowPathRead(location.search);
/** Keys pressed in a page the window embeds, which the window never sees itself. */
const desktopGuestKeysFollow = (desktopBridge: HappyDesktopBridge): void => {
    const guestKeyUnsubscribe = desktopBridge.guestKeySubscribe((input: DesktopGuestKeyEvent) => {
        const event = new KeyboardEvent(input.type, {
            altKey: input.altKey,
            bubbles: true,
            cancelable: true,
            code: input.code,
            ctrlKey: input.ctrlKey,
            isComposing: input.isComposing,
            key: input.key,
            location: input.location,
            metaKey: input.metaKey,
            repeat: input.repeat,
            shiftKey: input.shiftKey,
        });
        // Back and Forward are the menu's in the window itself, and main keeps
        // a guest's from reaching the menu, so they are walked here.
        if (commandShortcutMatches(event, HISTORY_BACK_SHORTCUT)) desktopNavigationStep("back");
        else if (commandShortcutMatches(event, HISTORY_FORWARD_SHORTCUT))
            desktopNavigationStep("forward");
        else window.dispatchEvent(event);
    });
    window.addEventListener("unload", guestKeyUnsubscribe, { once: true });
};
/** Steps the shell asks for, by its menu, a swipe, or a mouse's side buttons. */
const desktopNavigationStepsFollow = (desktopBridge: HappyDesktopBridge): (() => void) => {
    const stepUnsubscribe = desktopBridge.navigationStepSubscribe((step) =>
        desktopNavigationStep(step.direction),
    );
    // Chromium acts on macOS side buttons after mouseup, before auxclick is
    // guaranteed to arrive. Claim them in capture so only our stack moves.
    const sideButtonWalk = (event: MouseEvent): void => {
        if (event.button !== 3 && event.button !== 4) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        desktopNavigationStep(event.button === 3 ? "back" : "forward");
    };
    window.addEventListener("mouseup", sideButtonWalk, { capture: true });
    return () => {
        stepUnsubscribe();
        window.removeEventListener("mouseup", sideButtonWalk, { capture: true });
    };
};
if (cloudWebJoinOpened) {
    root.render(
        <DesktopAppearance appearance={appearanceStoreCreate()}>
            <CloudWebJoinPage
                store={cloudWebJoinStoreCreate({
                    opened: cloudWebJoinOpened,
                    fetch: cloudWebFetch,
                    sessionRead: async () => (await cloudWebSessionRead()) === true,
                })}
            />
        </DesktopAppearance>,
    );
} else if (cloudWebLinkPageOnly && cloudWebLinkOpened) {
    root.render(
        <DesktopAppearance appearance={appearanceStoreCreate()}>
            <CloudWebLinkPage target={cloudWebLinkOpened} />
        </DesktopAppearance>,
    );
} else if (mediaPreviewBridge) {
    const previewBridge = mediaPreviewBridge;
    desktopMediaPreviewEscapeBind(previewBridge);
    root.render(
        <DesktopAppearance appearance={appearanceStoreCreate()}>
            <DesktopMediaPreviewWindow store={desktopMediaPreviewStoreCreate(previewBridge)} />
        </DesktopAppearance>,
    );
} else if (chatWindowPath !== undefined && bridge?.mainWindowOpen) {
    const desktopBridge = bridge;
    // Its name until the conversation's own is read.
    document.title = "Happy";
    desktopGuestKeysFollow(desktopBridge);
    let latestConfig: DesktopConfig | undefined;
    let configReceive: ((config: DesktopConfig) => void) | undefined;
    // Subscribe before the initial read, as the main window does.
    desktopBridge.desktopConfigSubscribe?.((config) => {
        latestConfig = config;
        configReceive?.(config);
    });
    void desktopBridge.desktopConfigGet().then(
        (initial) => {
            const chat = desktopChatWindowCreate(
                desktopBridge,
                latestConfig ?? initial,
                chatWindowPath,
            );
            if (!chat) {
                window.close();
                return;
            }
            configReceive = chat.configReceive;
            desktopNavigationStep = chat.navigationStep;
            const stepsUnfollow = desktopNavigationStepsFollow(desktopBridge);
            window.addEventListener(
                "unload",
                () => {
                    stepsUnfollow();
                    // Nothing on screen reads a store that is gone.
                    root.unmount();
                    chat.dispose();
                },
                { once: true },
            );
            const windowFailed = (error: Error): ReactNode => (
                <ViewErrorFallback
                    data-testid="happy-window-failed"
                    error={error}
                    onReload={() => window.location.reload()}
                    title={t().desktop.window.happyStoppedWorking}
                    windowDragRegion
                />
            );
            const reset = chat.ui.directory.happyAgentReset;
            root.render(
                <RenderErrorBoundary
                    fallback={(error) => (
                        <ThemeScope mode="system">{windowFailed(error)}</ThemeScope>
                    )}
                >
                    <DesktopAppearance appearance={chat.appearance} powerSaving={chat.powerSaving}>
                        <DesktopZoomIndicator />
                        <CodeHighlightWorkers>
                            <DesktopWindowZoom reported>
                                <HappyAgentConnectionBoundary
                                    {...(reset ? { onReset: () => reset(chat.happyAgentId) } : {})}
                                    windowDragRegion
                                >
                                    <HappyAgentBoundary
                                        appearance={chat.appearance}
                                        attention={chat.attention}
                                        clientToolsAllowed={chat.clientTools.allowed}
                                        artifactPage={desktopArtifactPageRender}
                                        bridge={desktopBridge}
                                        browserContent={(props) => (
                                            <DesktopBrowserView
                                                {...props}
                                                appLinkTake={chat.appLinkTake}
                                            />
                                        )}
                                        chatWindow={chat.chatWindow}
                                        commandPalette={chat.ui.commandPalette}
                                        // This computer's own setup is the main window's.
                                        connectionOnboarding={
                                            chat.happyAgentId !== LOCAL_HAPPY_AGENT_ID
                                        }
                                        experiments={chat.experiments}
                                        happyAgents={chat.ui.directory}
                                        htmlPreview={desktopHtmlPreviewRender}
                                        mediaWindow={desktopMediaWindowOpen(desktopBridge)}
                                        navigationOrder={chat.ui.navigationOrder}
                                        notifications={chat.notifications}
                                        platform="desktop"
                                        router={chat.ui.router}
                                        settings={chat.ui.settings}
                                        sidebarCollapse={chat.ui.sidebarCollapse}
                                        sidebarVisibility={chat.ui.sidebarVisibility}
                                        titleShimmer={chat.titleShimmer}
                                        windowState={chat.windowState}
                                    />
                                </HappyAgentConnectionBoundary>
                            </DesktopWindowZoom>
                        </CodeHighlightWorkers>
                        <AppClientToolPrompt
                            happyAgents={chat.ui.directory}
                            store={chat.clientTools.store}
                        />
                    </DesktopAppearance>
                </RenderErrorBoundary>,
            );
        },
        (error: unknown) => {
            console.error("Could not read desktop preferences.", error);
            window.close();
        },
    );
} else if (bridge) {
    const desktopBridge = bridge;
    desktopGuestKeysFollow(desktopBridge);
    /** Window-owned stores shared by every independently retained connection UI. */
    interface DesktopShellStores {
        readonly appearance: AppearanceStore;
        /** The person's `ui.theme` on each server, which the appearance follows. */
        readonly appearanceTheme: AppearanceThemeSync;
        readonly powerSaving: DesktopPowerSaving;
        readonly daemon?: AppHappyAgentDaemonStore;
    }
    let shell: DesktopShellStores | undefined;
    /** Registrations outside React live until the window closes, including across daemon restarts. */
    const appDisposers: (() => void)[] = [];
    const appDispose = (): void => {
        for (const dispose of appDisposers.splice(0)) dispose();
    };
    window.addEventListener("unload", appDispose, { once: true });
    let latestConfig: DesktopConfig | undefined;
    let configReceive: ((config: DesktopConfig) => void) | undefined;
    // Subscribe before the initial IPC read. An event wins over an older reply.
    const configUnsubscribe = desktopBridge.desktopConfigSubscribe?.((config) => {
        latestConfig = config;
        configReceive?.(config);
    });
    if (configUnsubscribe) appDisposers.push(configUnsubscribe);
    const start = (initial: DesktopConfig): void => {
        const config = latestConfig ?? initial;
        const runtimeStore = desktopRuntimeStoreCreate(desktopBridge);
        // Whether this machine's owner has been welcomed. Acknowledging this
        // deck enters machine setup; it does not wait for machine work to finish.
        const welcome = welcomeStoreCreate(desktopWelcomePersistence());
        // The local router outlives any single daemon connection, so it is created
        // here and the session store navigates through it when a conversation it
        // created should be opened.
        const happyAgentHistory = happyAgentHistoryCreate({
            // A browser tab's address is a place people paste and share, so the
            // cloud web app follows it; the desktop window has no address bar.
            browser: cloudWeb,
            persistence: desktopHistoryPersistence(),
            // Opened at a link, the window goes there rather than to its last place.
            ...(cloudWebLinkOpened ? { initialEntries: [{ kind: "home" as const }] } : {}),
        });
        const happyAgentRouter = happyAgentRouterCreate(happyAgentHistory);
        if (cloudWebLinkOpened)
            appDisposers.push(
                happyAgentRouterStartLinkOpen(
                    happyAgentRouter,
                    cloudWebLinkOpened.url,
                    LOCAL_HAPPY_AGENT_ID,
                ),
            );
        // The shell's Back and Forward arrive as a direction and are walked here.
        desktopNavigationStep = (step) => {
            const { history } = happyAgentRouterStepping(activeRouter(), step);
            if (step === "back") history.back();
            else history.forward();
        };
        appDisposers.push(desktopNavigationStepsFollow(desktopBridge));
        // Appearance, title motion, and model choices share one durable desktop
        // document. The adapter keeps its current value synchronous so writes
        // from any product store preserve changes already made by the others.
        const preferences = desktopPreferencesCreate(desktopBridge, config, (kept) =>
            configReceive?.(kept),
        );
        let appearanceReceive: ((config: DesktopConfig) => void) | undefined;
        // Appearance is chosen for the window and shared by all connection UIs.
        shell ??= ((): DesktopShellStores => {
            // The person's themes live on each server: the saved ones, the
            // default, and the choices for a platform or one device. What the
            // active server decides reaches this window, from another device or
            // an agent too; a confirmed value enters as private input and is
            // never sent back. The config's own hand-made theme is saved to each
            // server's library once, as "Custom".
            const appearanceTheme = appearanceThemeSyncCreate({
                persistence: desktopAppearanceThemePersistence(),
                migrationPersistence: desktopCustomThemeMigrationPersistence(),
                platform: cloudWeb ? "web" : "desktop",
                ...(desktopBridge.installId ? { installId: desktopBridge.installId } : {}),
                ...(config.customTheme
                    ? {
                          localCustomTheme: {
                              theme: config.customTheme,
                              selected: config.appearance === "custom",
                          },
                      }
                    : {}),
                themeReceived: (theme) => writer.themeReceived(theme),
            });
            // The config keeps a saved theme as its scheme; its older "custom"
            // names the hand-made theme, which the library keeps as `custom`.
            const configMode = (mode: DesktopAppearanceMode): ThemeMode =>
                mode === "custom" ? "custom:custom" : mode;
            const locale = localeStoreCreate({
                preference: desktopLanguage.read(),
                onOutput: (output) => desktopLanguage.write(output.preference),
            });
            const { store: created, writer } = appearanceStoreOwnedCreate({
                locale,
                mode: configMode(preferences.initialAppearance),
                supportedModes:
                    desktopBridge.desktopConfigSubscribe && desktopBridge.desktopConfigUpdate
                        ? ["system", "dark", "light", "midnight"]
                        : ["system", "dark", "light"],
                scrollbarVisibility: preferences.initialScrollbarVisibility,
                avatarsAnimated: desktopAvatarsAnimated.read(),
                toolCallsGrouped: desktopToolCallsGrouped.read(),
                onOutput: (output) => {
                    if (output.type === "modeSelected") appearanceTheme.themeUpdate(output.mode);
                    else appearanceTheme.themeDeviceOnlyUpdate(output.deviceOnly);
                },
            });
            appearanceReceive = (next) =>
                writer.configReceived({
                    mode: configMode(next.appearance),
                    scrollbarVisibility: next.scrollbarVisibility,
                });
            desktopAppearanceSynchronize(created, desktopBridge);
            // A saved theme not yet in the library leaves the config's mode as it was.
            let configAppearance: DesktopAppearanceMode = preferences.initialAppearance;
            created.subscribe(() => {
                const snapshot = created.get();
                if (!snapshot.mode.startsWith("custom:") || snapshot.customTheme)
                    configAppearance = hostModeOf(snapshot);
                preferences.appearanceChanged(configAppearance, snapshot.scrollbarVisibility);
                if (snapshot.avatarsAnimated !== desktopAvatarsAnimated.read())
                    desktopAvatarsAnimated.write(snapshot.avatarsAnimated);
                if (snapshot.toolCallsGrouped !== desktopToolCallsGrouped.read())
                    desktopToolCallsGrouped.write(snapshot.toolCallsGrouped);
            });
            const store = browserLocal ? undefined : desktopDaemonStoreCreate(desktopBridge);
            return {
                appearance: created,
                appearanceTheme,
                powerSaving: desktopPowerSavingCreate(desktopBridge),
                ...(store ? { daemon: store } : {}),
            };
        })();
        const { appearance, appearanceTheme, daemon, powerSaving } = shell;
        const debug = desktopDebugStoreCreate(desktopBridge);
        const livePerformance = desktopBridge.debugMetricsEnabled
            ? desktopMetricsStoreCreate()
            : undefined;
        // The console mark exists only in builds that are not production: a
        // development checkout has a build identity, and Nightly and previews
        // are built as a `-preview.N` version. Created, it still observes
        // nothing until the reader turns it on in Settings → Dev tools.
        const consoleWatch =
            desktopBridge.buildIdentity !== undefined ||
            !/^\d+\.\d+\.\d+$/u.test(__HAPPY_RENDERER_VERSION__)
                ? desktopConsoleWatchCreate()
                : undefined;
        const profiler = desktopProfilerStoreCreate(desktopBridge);
        // The main connection keeps the existing desktop defaults. Remote UIs
        // receive their own settings and model preference persistence below.
        const {
            store: settings,
            modelPreferencesChanged,
            settingsReceived,
        } = happyAgentSettingsStoreOwnedCreate(preferences.initialSettings);
        appDisposers.push(settings.subscribe(() => preferences.settingsChanged(settings.get())));
        // How the reader arranged the sidebar's pinned rows. It is the window's
        // Those rows are window chrome whether or not any machine is reachable,
        // so the arrangement must outlive every connection this window makes.
        const navigationOrder = happyAgentNavigationOrderStoreCreate(
            desktopNavigationOrderPersistence(),
        );
        // Which projects the reader folded shut, kept beside that arrangement
        // and for the same reason: a fold is about this window's
        // sidebar, so no machine coming or going may undo it.
        const sidebarCollapse = happyAgentSidebarCollapseStoreCreate(
            desktopSidebarCollapsePersistence(),
        );
        // The tints given to sidebar folders, which the servers keep no place
        // for: one record for every connection, since a folder's ID is unique.
        const sidebarFolderTints = happyAgentSidebarFolderTintStoreCreate(
            desktopSidebarFolderTintPersistence(),
        );
        // Whether the window's left side — sidebar and connection rail — is
        // folded away. Also the window's own: switching machines does not
        // bring the sidebar back, and the rail beside it goes with it.
        const sidebarVisibility = happyAgentSidebarVisibilityStoreCreate();
        // Which bots the person muted or hid and when each connection chimes.
        // Each connection's Happy Agent keeps them as the person's own user
        // settings, followed below as every connection opens; the window keeps
        // the last of them it knew, and its unsent changes, so a machine going
        // offline and coming back finds every choice where it was left.
        const {
            store: attention,
            connectionFollow: attentionFollow,
            connectionForget: attentionForget,
        } = happyAgentAttentionStoreOwnedCreate({ persistence: desktopAttentionPersistence() });
        // Whether this window offers the features that are not finished yet. It
        // is kept beside the arrangement above and for the same reason: it says
        // what this installation shows, so no machine has a say in it.
        const experiments = experimentsStoreCreate(desktopExperimentsPersistence());
        // The method analytics reports pairing pages show: Direct, the only
        // one they offer.
        const mobilePairingMethod = mobilePairingMethodStoreCreate({
            defaultMethod: MOBILE_PAIRING_METHOD_DEFAULT,
            onOutput: (output) => analytics.mobilePairingMethodSelected(output),
        });
        // Each authenticated daemon owns project visibility, like bot attention.
        const { store: projectsVisibility, connectionFollow: projectsVisibilityFollow } =
            projectsVisibilityStoreOwnedCreate({
                persistence: desktopProjectsVisibilityPersistence(),
                legacyLocal: {
                    connectionId: LOCAL_HAPPY_AGENT_ID,
                    consume: desktopProjectsVisibilityLegacyConsume,
                },
            });
        // Which optional controls the status bar shows: the window's own choice.
        const statusBar = statusBarStoreCreate(desktopStatusBarPersistence());
        // The Dock badge and subtask dots are likewise the window's own choice.
        const notifications = desktopNotificationsStoreCreate(desktopNotificationsPersistence());
        // Active-title motion is also this window's own choice. The store keeps
        // the product default in memory and writes only after the reader changes
        // the switch, so untouched installations follow future defaults.
        const { store: titleShimmer, preferenceReceived: titleShimmerReceived } =
            titleShimmerStoreOwnedCreate(preferences.titleShimmerPersistence);
        // What the command palette is currently showing and asking. It is this
        // window's transient view state, so it is created here beside the other
        // window-lifetime stores and deliberately given nothing to persist: an
        // open palette is a question in progress, not a place to come back to.
        const commandPalette = commandPaletteStoreCreate();
        const connectionUis = new Map<string, DesktopConnectionUi>();
        // Agents act in this window through it, one connection at a time.
        const clientTools = desktopClientToolsCreate(
            browserLocal ? {} : { externalOpen: (url) => desktopBridge.cloudAuthOpen(url) },
        );
        appDisposers.push(clientTools.dispose);
        const clientToolsChatWindowOpen = desktopBridge.chatWindowOpen;
        // Every sign-in that comes back to the window becomes one centered
        // notice. A callback read before that notice's store exists, such as
        // the one that launched the app, waits here for it.
        let signInNotice: DesktopCloudSignInNoticeStore | undefined;
        const signInEventsEarly: DesktopCloudAuthEvent[] = [];
        const auth = desktopCloudAuthRouterCreate(desktopBridge, (event) => {
            if (signInNotice) signInNotice.authEventReceive(event);
            else signInEventsEarly.push(event);
        });
        appDisposers.push(auth.dispose);
        const modelPreferences = desktopModelPreferencesForWindow(
            preferences.preferencePersistence,
            LOCAL_HAPPY_AGENT_ID,
        );
        // Every Happy Agent in this window, each with its own product stores. The router is
        // told to resolve its address again whenever the set of connected Happy Agents
        // changes, so a machine that connects after the URL already named it opens
        // the addressed conversation without the reader navigating twice.
        // The Chief of Staff adds and removes team servers; the shell signs in
        // to each one and holds every token, so this window never sees one. A
        // shell that cannot sign in to team servers offers none of it.
        const serverSignInBegin = desktopBridge.serverSignInBegin;
        const serverSignInFinish = desktopBridge.serverSignInFinish;
        const serverSignInCancel = desktopBridge.serverSignInCancel;
        const serverSessionsGet = desktopBridge.serverSessionsGet;
        const serverSessionsSubscribe = desktopBridge.serverSessionsSubscribe;
        const serverHost =
            serverSignInBegin &&
            serverSignInFinish &&
            serverSignInCancel &&
            serverSessionsGet &&
            serverSessionsSubscribe
                ? {
                      source: serverSourceHostCreate(
                          desktopCloudServerSignInCreate(
                              {
                                  signInBegin: serverSignInBegin,
                                  signInFinish: serverSignInFinish,
                                  signInCancel: serverSignInCancel,
                              },
                              browserLocal ? undefined : desktopBridge.happyCloud,
                              (connectionId) =>
                                  void happyAgents.happyAgentCloudConnect?.(connectionId),
                          ),
                      ),
                      sessions: serverSessionsStoreCreate({
                          get: serverSessionsGet,
                          subscribe: serverSessionsSubscribe,
                      }),
                  }
                : undefined;
        if (serverHost) appDisposers.push(() => serverHost.sessions[Symbol.dispose]());
        // Happy Cloud's waitlist as this computer remembers it: a server let
        // in is told in the sidebar, and pressing the news opens it.
        const cloudWaitlist =
            serverHost && desktopBridge.happyCloud
                ? desktopCloudWaitlistStoreCreate({
                      storage: localStorage,
                      open: (connectionId) => cloudServerShow(connectionId),
                      // Reported through `analytics`, which is made once the directory exists.
                      report: (report) => analytics.cloudWaitlistReport(report),
                  })
                : undefined;
        // Why a connection that leaves this device failed, worked out at the
        // network's edge: the window then blames the network, not the server.
        // Once the device is back online, connections try again at once.
        const network = happyNetworkStoreCreate({ probe: happyNetworkProbeBrowser() }, (output) => {
            if (output.type === "networkRestored") happyAgents.connectionsRetry?.();
        });
        appDisposers.push(() => network[Symbol.dispose]());
        const happyAgents = happyAgentDirectoryStoreCreate(desktopBridge, runtimeStore, {
            cloudHostFor: auth.hostFor,
            initialAgentId(id) {
                const router = connectionUis.get(id)?.router ?? happyAgentRouter;
                const route = happyAgentRoutePathParse(router.history.location.pathname);
                if (route?.kind === "chat" && route.happyAgentId === id) return route.chatId;
                // A web link starts on Home until its owner can be resolved from the sidebar.
                if (id !== LOCAL_HAPPY_AGENT_ID || route?.kind !== "home") return undefined;
                const link = cloudWebLinkOpened?.link;
                if (link?.type === "reference" && link.reference.kind === "agent")
                    return link.reference.id;
                if (link?.type === "message" && link.message.kind === "agent")
                    return link.message.ownerId;
                return undefined;
            },
            network,
            ...(cloudWebSession
                ? {
                      localHappyCloud: true,
                      localHappyCloudName: cloudWebSession.serverName,
                      localLabel: cloudWebSession.serverName,
                      localWebOrigin: happyCloudWebOrigin(cloudWebSession.serverName),
                  }
                : {}),
            // Asked for only after the window is up, by when the inbox is.
            happyLinkReceive: (url) => happyLinkInbox.linkReceive(url),
            // A link opened as a page that is an invitation is never a page.
            appLinkTake: (url) => appLinkTake(url, "popup"),
            // Beside the conversation on screen: a channel among people has
            // a side pane of its own.
            webLinkOpen: (url) =>
                happyAgentRouterWebLinkOpen(happyAgentRouterFocused(activeRouter()), url),
            ...(serverHost
                ? { servers: serverHost.source, serverSessions: serverHost.sessions }
                : {}),
            // Happy Cloud is offered only on a shell that reaches it itself. The
            // shell decides which builds do: development, Nightly, and previews.
            ...(serverHost && desktopBridge.happyCloud ? { cloud: true } : {}),
            ...(cloudWaitlist ? { waitlist: cloudWaitlist } : {}),
            attentionFollow(id, source) {
                const attentionStop = attentionFollow(id, source);
                const projectsVisibilityStop = projectsVisibilityFollow(id, source);
                const appearanceThemeStop = appearanceTheme.connectionFollow(id, source);
                const modelStop = modelPreferences.follow(id, source);
                return () => {
                    attentionStop();
                    projectsVisibilityStop();
                    appearanceThemeStop();
                    modelStop();
                };
            },
            clientId: clientTools.clientId,
            // Read when a call comes: each connection's surface is made after it.
            clientToolsFollow: (id, source) =>
                clientTools.follow(id, source, {
                    happyAgents: () => happyAgents,
                    router: () => connectionUis.get(id)?.router,
                    settings: {
                        get: () => (connectionUis.get(id)?.settings ?? settings).get(),
                    },
                    ...(clientToolsChatWindowOpen
                        ? { chatWindowOpen: (path) => clientToolsChatWindowOpen(path) }
                        : {}),
                }),
            conversationOpen: (happyAgentId, location, replace) =>
                happyAgentRouterConversationOpen(
                    connectionUis.get(happyAgentId)?.router ?? happyAgentRouter,
                    happyAgentId,
                    location,
                    replace,
                ),
            groupOpen: (happyAgentId, groupId) =>
                happyAgentRouterGroupOpen(
                    connectionUis.get(happyAgentId)?.router ?? happyAgentRouter,
                    happyAgentId,
                    groupId,
                ),
            groupForget: (happyAgentId, groupId) =>
                happyAgentRouterGroupForget(
                    connectionUis.get(happyAgentId)?.router ?? happyAgentRouter,
                    happyAgentId,
                    groupId,
                ),
            activity: (happyAgentId, activity) => analytics.activity(happyAgentId, activity),
            cloudNetworkEvent: (id, event) => analytics.cloudNetworkEvent(id, event),
            // Reported through `analytics`, which is made once the directory exists.
            mobilePairingObserve: (happyAgentId) =>
                analytics.mobilePairingObserve(happyAgentId, mobilePairingMethod),
            cloudObserve: (happyAgentId) => analytics.cloudObserve(happyAgentId),
            configObserve: () => analytics.configObserve,
            signInEnded: (happyAgentId, result) => analytics.signInEnded(happyAgentId, result),
            // A channel the reader is no longer in closes wherever it stood,
            // whether they left it here or were taken out of it elsewhere.
            messagingChannelRemoved: (happyAgentId, channelId) =>
                happyAgentRouterPlaceForget(
                    connectionUis.get(happyAgentId)?.router ?? happyAgentRouter,
                    { kind: "messagingChannel", happyAgentId, channelId },
                ),
            subtasksForget: (happyAgentId, removed, open) =>
                happyAgentRouterSubtasksForget(
                    connectionUis.get(happyAgentId)?.router ?? happyAgentRouter,
                    happyAgentId,
                    removed,
                    open,
                ),
            modelPreferencePersistence: modelPreferences.forConnection,
            connectionDataErase: (happyAgentId) =>
                desktopConnectionDataErase({
                    happyAgentId,
                    storage: localStorage,
                    forget: [
                        desktopCloudJournalErase,
                        (id) => {
                            const router = connectionUis.get(id)?.router;
                            if (router) happyAgentRouterConnectionForget(router, id);
                            happyAgentRouterConnectionForget(happyAgentRouter, id);
                        },
                        attentionForget,
                        (id) => clientTools.allowed.connectionForget(id),
                        (id) => appearanceTheme.connectionForget(id),
                        modelPreferences.erase,
                        (id) => {
                            for (const kept of [id, `${id}:beside`]) {
                                desktopViewPreferencesForget(kept);
                                desktopScrollMemoryForget(kept);
                            }
                        },
                        happyAgentDirectoryNameForget,
                        happyAgentWidgetFilesErase,
                    ],
                }),
            // Remote connections ride through the local daemon, so a local
            // restart must degrade the local surface alone rather than pruning
            // the remotes off the rail the instant the daemon reports an empty
            // registry on its way back up.
            ...(daemon ? { localRestarting: () => daemon.get().install.phase !== "idle" } : {}),
            // A shell is told which background it is drawing on when it starts and
            // never hears about it again, so every terminal takes the appearance
            // showing at the moment it is opened and keeps it.
            terminalColorScheme: () => appearance.get().appearance,
            viewersActivity: viewersActivityCreate(),
            messagingMessageArrived: (happyAgentId, channelId) => {
                humanChimePlay(() =>
                    humanChimeWanted({
                        attention: attention.get(),
                        happyAgentId,
                        channelId,
                        activeHappyAgentId:
                            happyAgents.get().activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID,
                        route: happyAgentRoutePathParse(
                            (connectionUis.get(happyAgentId)?.router ?? happyAgentRouter).state
                                .location.pathname,
                        ),
                        windowFocused: document.hasFocus(),
                    }),
                );
            },
            sessionFinished: (happyAgentId, sessionId, stillCurrent) => {
                completionChimePlay(
                    () =>
                        stillCurrent() &&
                        completionChimeWanted({
                            attention: attention.get(),
                            projectsVisibility: projectsVisibility.get(),
                            subtaskUnreadShown: notifications.get().subtaskUnreadShown,
                            directory: happyAgents.get(),
                            happyAgentId,
                            sessionId,
                            windowFocused: document.hasFocus(),
                        }),
                );
            },
        });
        // The theme follows the server on screen: switching servers switches it.
        const appearanceActivate = (): void =>
            appearanceTheme.connectionActivate(
                happyAgents.get().activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID,
            );
        appearanceActivate();
        appDisposers.push(happyAgents.subscribe(appearanceActivate));
        const cloudConnectAction = happyAgents.happyAgentCloudConnect;
        const cloudServerInApp = (connectionId: string): boolean =>
            happyAgents.get().happyAgents.some((entry) => entry.remoteId === connectionId);
        // How long the window may take to hear that a server's sign-in ended.
        const CLOUD_SERVER_LEFT_WAIT_MS = 5_000;
        // How long a completed onboarding chat may stand over its server.
        const CLOUD_CHAT_LANDING_WAIT_MS = 10_000;
        // How long its server may take to finish the setup the chat completed.
        const CLOUD_CHAT_STEPS_WAIT_MS = 3_000;
        const cloudServerOpen = (connectionId: string, joined?: boolean): void => {
            const entry = happyAgents
                .get()
                .happyAgents.find((candidate) => candidate.remoteId === connectionId);
            if (!entry) return;
            // A server opened from the start page's way to Happy Cloud leaves
            // it, as does one shown for its sign-in to be made again.
            if (!welcome.get().welcomeAcknowledged && desktopRemoteShownAsItself(entry)) {
                desktopBootSkip();
                welcome.welcomeAcknowledge();
            }
            happyAgents.happyAgentActivate(entry.id, joined);
        };
        /**
         * Opens a Happy Cloud server in this app, by its connection ID, as the
         * sidebar does: one waiting its turn shows its reservation, and any
         * other is selected. One not in this app shows the account's servers.
         */
        const cloudServerShow = (connectionId: string): void => {
            const entry = happyAgents
                .get()
                .happyAgents.find((candidate) => candidate.remoteId === connectionId);
            const name = happyCloudServerNameOf(connectionId);
            if (!entry) return cloudConnect?.serversShow();
            cloudConnect?.connectCancel();
            if (desktopReservationShown(entry) && name !== undefined)
                cloudConnect?.waitlistShow(connectionId);
            else cloudServerOpen(connectionId);
        };
        // A start page left for Happy Cloud is acknowledged only once a team
        // is connected; until then it stays behind the sheet.
        const cloudServerConnect =
            (action: NonNullable<typeof cloudConnectAction>) =>
            async (
                connectionId: string,
                created?: { readonly picture?: HappyAgentAvatarImage },
                wanted?: () => boolean,
            ): ReturnType<typeof action> => {
                const connected = await action(connectionId, created, wanted);
                // A server that was not selected leaves the start page as it is.
                if (
                    connected.ok &&
                    connected.selected !== false &&
                    !welcome.get().welcomeAcknowledged
                ) {
                    desktopBootSkip();
                    welcome.welcomeAcknowledge();
                }
                return connected;
            };
        /**
         * A server opened from its onboarding chat has landed once its own
         * surface has something to show in the chat's place: its workspace,
         * setup finished and the Chief of Staff's first prompt gone, or a step
         * of its setup that still needs the person. Completing the chat
         * finishes the setup on the server a moment later, so its gates are
         * read again, what the window knew before counts for nothing, and a
         * step counts as left only once the server has had time to finish. A
         * server that says neither in time is shown as it is.
         */
        const cloudServerLanded = (connectionId: string): Promise<void> =>
            new Promise((resolve) => {
                let watched: HappyAgentOnboardingStore | undefined;
                let unwatch: (() => void) | undefined;
                // What the watched store knew when it was first seen here, and
                // whether the server has had time to finish the setup since.
                let before: ReturnType<HappyAgentOnboardingStore["get"]>["state"];
                let settled = false;
                let settledTimer: ReturnType<typeof setTimeout> | undefined;
                const end = (): void => {
                    clearTimeout(timer);
                    clearTimeout(settledTimer);
                    unwatch?.();
                    unsubscribe();
                    resolve();
                };
                const check = (): void => {
                    const entry = happyAgents
                        .get()
                        .happyAgents.find((candidate) => candidate.remoteId === connectionId);
                    if (!entry) return end();
                    const onboarding = entry.setup?.onboarding;
                    if (onboarding !== watched) {
                        unwatch?.();
                        watched = onboarding;
                        before = onboarding?.get().state;
                        settled = false;
                        clearTimeout(settledTimer);
                        settledTimer = setTimeout(() => {
                            settled = true;
                            check();
                        }, CLOUD_CHAT_STEPS_WAIT_MS);
                        unwatch = onboarding?.subscribe(check);
                        // An answer already on its way is dropped for this one.
                        onboarding?.onboardingRead();
                    }
                    const read = onboarding?.get();
                    if (!read || (read.state === before && !settled)) return;
                    const gate = read.flow?.screen === "walking" ? read.flow.current : undefined;
                    const asks =
                        settled &&
                        gate !== undefined &&
                        (gate.blocking || (gate.status !== "done" && gate.status !== "skipped"));
                    const finished =
                        read.state !== undefined &&
                        (read.state.completed || read.state.member?.completed === true) &&
                        !happyAgentOnboardingCovers(read);
                    if (asks || finished || read.chiefIntro?.error) end();
                };
                const timer = setTimeout(end, CLOUD_CHAT_LANDING_WAIT_MS);
                const unsubscribe = happyAgents.subscribe(check);
                check();
            });
        // Happy Cloud's connect flow. Where it goes is the shared model's to
        // say; the directory only does what the flow's effects ask of a server.
        const { happyAgentCloudAsk, happyAgentCloudKeep, happyAgentCloudEnter } = happyAgents;
        // Never give the account picker a phone-to-computer sign-in capability.
        // Server-to-phone pairing is provided independently by the setup host.
        const cloudConnect =
            !browserLocal &&
            happyAgentCloudAsk &&
            happyAgentCloudKeep &&
            happyAgentCloudEnter &&
            desktopBridge.happyCloud
                ? desktopCloudConnectStoreCreate({
                      cloud: { ...desktopBridge.happyCloud, deviceSignIn: undefined },
                      bridge: desktopBridge,
                      network,
                      memory: desktopCloudSignInMemoryCreate(window.localStorage),
                      chatKeeper: desktopCloudOnboardingChatKeeperCreate(window.localStorage),
                      forget: (connectionId) => happyAgents.happyAgentCloudForget?.(connectionId),
                      photoCodec: { open: imageCropOpen },
                      inApp: cloudServerInApp,
                      servers: {
                          ask: happyAgentCloudAsk,
                          keep: happyAgentCloudKeep,
                          enter: happyAgentCloudEnter,
                          open: cloudServerOpen,
                          // Its reservation gave way: the server itself, with
                          // its "Sign in again", through the start page too.
                          signInShow: cloudServerOpen,
                          landed: cloudServerLanded,
                          gatesFollow: (connectionId, changed) =>
                              desktopCloudChatGatesFollow(happyAgents, connectionId, changed),
                          // As `linksComputer` says it for each server's onboarding.
                          ...(desktopBridge.happyCloud.supervisor &&
                          desktopThisComputerWorks(desktopBridge.happyCloud.supervisor)
                              ? {
                                    chatHold: (connectionId, host) =>
                                        desktopCloudChatHoldCreate(happyAgents, connectionId, host),
                                }
                              : {}),
                      },
                      // The chat gives way to its server in one cross-fade of the window.
                      landingDraw: windowCrossfade,
                      ...(serverHost ? { sessions: serverHost.sessions } : {}),
                      report: (report) => analytics.cloudConnectReport(report),
                      firstLaunch: () => !welcome.get().welcomeAcknowledged,
                  })
                : undefined;
        // An invitation opened from its link: shown over whatever the window
        // holds, the Cloud's own screens included, and finished here.
        const cloudInviteConnect = cloudConnectAction
            ? cloudServerConnect(cloudConnectAction)
            : undefined;
        const cloudInvite =
            cloudInviteConnect && cloudConnect && serverHost && desktopBridge.happyCloud
                ? desktopCloudInviteStoreCreate({
                      activeConnection: () =>
                          cloudServerConnectionOf(happyAgents.get().activeHappyAgentId ?? ""),
                      cloud: desktopBridge.happyCloud,
                      bridge: desktopBridge,
                      inApp: cloudServerInApp,
                      connect: (connectionId, wanted) =>
                          cloudInviteConnect(connectionId, undefined, wanted),
                      left: (connectionId) =>
                          desktopCloudServerLeft(
                              {
                                  signedIn: (id) =>
                                      serverHost.sessions.get().sessions.get(id)?.state ===
                                      "signedIn",
                                  subscribe: serverHost.sessions.subscribe,
                              },
                              connectionId,
                              CLOUD_SERVER_LEFT_WAIT_MS,
                          ),
                      // The server is open behind it: the Cloud's screen, if
                      // one was up, has nothing left to ask.
                      entered: cloudConnect.connectCancel,
                      report: (report) => analytics.cloudInviteReport(report),
                  })
                : undefined;
        if (cloudConnect) {
            // An invite is accepted in the browser; coming back to the window
            // brings its server into the list on show, and has a reservation
            // on show ask its server again.
            const serversRefresh = () => cloudConnect.serversRefresh();
            window.addEventListener("focus", serversRefresh);
            appDisposers.push(() => window.removeEventListener("focus", serversRefresh));
        }
        // What this window reports about how it is used, read from the same
        // directory the sidebar reads. Development windows send nothing.
        const analytics = desktopAnalyticsCreate({
            development: (browserLocal && !cloudWeb) || desktopBridge.buildIdentity !== undefined,
            happyAgents,
            ...(desktopBridge.system ? { system: desktopBridge.system } : {}),
            doNotTrack: desktopBridge.doNotTrack === true,
            crashSubscribe: desktopBridge.crashSubscribe,
            tenantOrigin: cloudWeb,
            welcome,
        });
        appDisposers.push(analytics.dispose);
        analytics.appOpened();
        analytics.signInLossesFollow(desktopBridge.signInLosses);
        if (cloudConnect && serverHost && !browserLocal) {
            appDisposers.push(
                desktopWelcomeCloudRestore({
                    welcome,
                    sessions: serverHost.sessions,
                    directory: happyAgents,
                    runtime: runtimeStore,
                    connect: cloudConnect,
                    invite: cloudInvite,
                    open: cloudServerOpen,
                }),
            );
        }
        // After `analytics`, which the waitlist reports what it shows to.
        // The waitlist hears which servers are listed and which one's setup is
        // on screen. A reservation on show asks its server itself.
        if (cloudWaitlist) {
            const waitlistFollow = (): void => {
                const directory = happyAgents.get();
                const listed = new Set<string>();
                let opened: string | undefined;
                for (const entry of directory.happyAgents) {
                    const connectionId = entry.remoteId;
                    if (
                        connectionId === undefined ||
                        happyCloudServerNameOf(connectionId) === undefined
                    )
                        continue;
                    listed.add(connectionId);
                    if (entry.id === directory.activeHappyAgentId && entry.access === undefined)
                        opened = connectionId;
                }
                cloudWaitlist.directoryUpdate(listed, opened);
            };
            appDisposers.push(happyAgents.subscribe(waitlistFollow));
            waitlistFollow();
        }
        const windowState = windowStateStoreCreate(desktopBridge);
        const gptLive = gptLiveStoreCreate(
            desktopGptLivePersistence(),
            desktopGptLiveRuntimeCreate({
                bridge: desktopBridge,
                directory: happyAgents,
                connectionUis,
            }),
            experiments,
            // A call belongs to the agent it was started on, with that agent's voice settings.
            (connectionId) =>
                happyAgents
                    .get()
                    .happyAgents.find((entry) => entry.id === connectionId)
                    ?.session?.voiceSettings.get().promptRevision ?? 0,
        );
        appDisposers.push(gptLiveExperimentsConnect(gptLive, experiments));
        // A dropped call says so out loud, as the phones do.
        appDisposers.push(gptLiveDropSoundConnect(gptLive));
        // What the person sets for the window, as the screens hand it to them:
        // the window's own writes go to the stores underneath, unreported.
        const settingsShown = analytics.windowObserve("settings", settings);
        const appearanceShown = analytics.windowObserve("appearance", appearance);
        const experimentsShown = analytics.windowObserve("experiments", experiments);
        const projectsVisibilityShown = analytics.windowObserve(
            "projectsVisibility",
            projectsVisibility,
        );
        const notificationsShown = analytics.windowObserve("notifications", notifications);
        const attentionShown = analytics.windowObserve("attention", attention);
        const gptLiveShown = analytics.windowObserve("gptLive", gptLive);
        // The Cloud's screens and an invitation, likewise as the person uses them.
        const cloudConnectShown = cloudConnect
            ? analytics.cloudConnectObserve(cloudConnect)
            : undefined;
        const cloudInviteShown = cloudInvite ? analytics.inviteObserve(cloudInvite) : undefined;
        appDisposers.push(() => gptLive[Symbol.dispose]());
        // What the surfaces lay out against: the window itself, or the
        // closed-inset arrangement while the rail owns the window's left edge.
        const surfaceWindowState = surfaceWindowStateStoreCreate({
            windowState,
            sidebarVisibility,
            happyAgents,
            railAdd: cloudConnect !== undefined,
        });
        const notices = desktopCloudSignInNoticeStoreCreate({
            happyAgents,
            accountSettingsOpen(id) {
                happyAgents.happyAgentActivate(id);
                const history = connectionUis.get(id)?.router.history;
                if (history && history.location.pathname !== "/settings/account")
                    history.replace("/settings/account");
            },
        });
        signInNotice = notices;
        for (const event of signInEventsEarly.splice(0)) notices.authEventReceive(event);
        // The update card outlives the main process's report of the update
        // until this window has reconnected and read the catalog again.
        const agentUpdate = analytics.agentUpdateObserve(
            desktopAgentUpdateStoreCreate({
                daemon: daemon ?? unavailableDaemonStore,
                happyAgents,
            }),
        );
        const agentReleaseNotes = desktopAgentReleaseNotesStoreCreate({
            daemon: daemon ?? unavailableDaemonStore,
            fetch: (url, init) => fetch(url, init),
        });
        const agentBroken = analytics.agentBrokenObserve(
            desktopAgentBrokenStoreCreate({
                daemon: daemon ?? unavailableDaemonStore,
                happyAgents,
                runtime: runtimeStore,
            }),
        );
        const agentOutage = desktopAgentOutageStoreCreate(agentBroken);
        function activeRouter(): HappyAgentRouter {
            return (
                connectionUis.get(happyAgents.get().activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID)
                    ?.router ?? happyAgentRouter
            );
        }
        // Native first-run setup retains its lifetime, while mobile pairing uses
        // the same local connection store and transport as the workspace.
        const onboardingStore = localOnboardingStoreCreate(desktopBridge, {
            agentSetupActive: welcome.get().welcomeAcknowledged,
            // A vendor's sign-in page opens in the person's own browser.
            externalOpen: desktopExternalLinkOpen(desktopBridge),
            chiefOfStaff: {
                get: () => {
                    const entry = happyAgents
                        .get()
                        .happyAgents.find((candidate) => candidate.id === LOCAL_HAPPY_AGENT_ID);
                    return entry?.status === "connected" ? entry.session?.workspace : undefined;
                },
                subscribe: happyAgents.subscribe,
            },
            chiefOfStaffPrepare: async () => {
                const local = happyAgents
                    .get()
                    .happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID);
                const session = local?.session;
                const list = session?.workspace.get().list;
                const bot = list?.bots.find((entry) => entry.id === list.chiefOfStaff?.botId);
                if (!session || !bot)
                    throw new Error(
                        t().desktop.window.chiefOfStaffUnavailable({
                            chief: local?.chiefOfStaffName ?? t().common.chiefOfStaff,
                        }),
                    );
                const location = await session.workspace.sessionLocationRead(
                    bot.conversation.id as HappyAgentSessionId,
                );
                if (!location)
                    throw new Error(t().desktop.window.conversationUnavailable({ name: bot.name }));
                await session.workspace.draftAppend(
                    location.sessionId,
                    "Help me get started with Happy.",
                );
                return () =>
                    happyAgentRouterConversationOpen(
                        connectionUis.get(LOCAL_HAPPY_AGENT_ID)?.router ?? happyAgentRouter,
                        LOCAL_HAPPY_AGENT_ID,
                        location,
                    );
            },
            localConnected: {
                get: () =>
                    happyAgents.get().happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)
                        ?.status === "connected",
                subscribe: happyAgents.subscribe,
            },
            // Only this computer's own Happy Agent is ever told its setup is
            // done. The web app's one connection is a Happy Cloud server,
            // which completes on its own.
            happyAgentOnboarding: {
                get: () =>
                    cloudWeb
                        ? undefined
                        : happyAgents
                              .get()
                              .happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)?.setup
                              ?.onboarding,
                subscribe: happyAgents.subscribe,
            },
            // Mobile setup is offered with the connection itself, not once the
            // workspace loads, so a slow or failing catalog cannot hold it back.
            happyMobile: {
                get: () =>
                    happyAgents.get().happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)
                        ?.setup?.onboarding.mobile,
                subscribe: happyAgents.subscribe,
            },
        });
        const uisReconcile = (): void => {
            const entries = happyAgents.get().happyAgents;
            for (const entry of entries) {
                if (connectionUis.has(entry.id)) continue;
                connectionUis.set(
                    entry.id,
                    desktopConnectionUiCreate({
                        id: entry.id,
                        directory: happyAgents,
                        preferences: modelPreferences.forConnection(entry.id),
                        sidebarVisibility,
                        ...(entry.id === LOCAL_HAPPY_AGENT_ID
                            ? {
                                  main: {
                                      router: happyAgentRouter,
                                      settings: settingsShown,
                                      modelPreferencesChanged,
                                      commandPalette,
                                      navigationOrder,
                                      sidebarCollapse,
                                  },
                              }
                            : {}),
                    }),
                );
            }
            for (const [id, ui] of connectionUis) {
                if (entries.some((entry) => entry.id === id)) continue;
                ui.dispose();
                connectionUis.delete(id);
            }
        };
        appDisposers.push(happyAgents.subscribe(uisReconcile));
        uisReconcile();
        const ways = desktopWaysStoreCreate();
        const waysShown = analytics.waysObserve(ways);
        // The welcome covers the app on first launch and whenever nothing
        // is left to work in, as `DesktopRenderer` decides it.
        const welcomeShown = (): boolean =>
            !welcome.get().welcomeAcknowledged ||
            (cloudConnect !== undefined &&
                !desktopLocalSetUp(runtimeStore.get()) &&
                !desktopRemoteUsable(happyAgents.get()));
        // Offer every saved account on entering the splash. A deliberate Back
        // keeps the welcome choices visible until the next visit.
        if (cloudConnect && desktopBridge.happyCloud?.accounts) {
            let wasShown = false;
            const wanted = () => welcomeShown() && !cloudInvite?.get() && !ways.get().open;
            const follow = () => {
                const shown = welcomeShown();
                if (shown && !wasShown && wanted()) cloudConnect.savedServersOpen(true, wanted);
                wasShown = shown;
            };
            appDisposers.push(
                welcome.subscribe(follow),
                runtimeStore.subscribe(follow),
                happyAgents.subscribe(follow),
            );
            follow();
        }
        // Which screen is on top, for the screens analytics names. Local setup
        // is read, never subscribed: subscribing it starts setup's machine
        // work, and its own observer says when it changes.
        analytics.screensFollow({
            history: () => activeRouter().history,
            routeOf: happyAgentRoutePathParse,
            ...(cloudConnect ? { cloudConnect, ways } : {}),
            ...(cloudInvite ? { invite: cloudInvite } : {}),
            welcomeShown,
            // Setup is drawn in this computer's own surface, shown only while it is active.
            localSetupShown: () =>
                (happyAgents.get().activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID) ===
                    LOCAL_HAPPY_AGENT_ID && desktopLocalSetupShown(onboardingStore.get()),
            covered: () => welcomeShown() || desktopLocalSetupShown(onboardingStore.get()),
            coveredSubscribe: (listener) => {
                const welcomeUnsubscribe = welcome.subscribe(listener);
                const runtimeUnsubscribe = runtimeStore.subscribe(listener);
                // After the connection UIs are reconciled, so a new account's router is there.
                const directoryUnsubscribe = happyAgents.subscribe(listener);
                return () => {
                    welcomeUnsubscribe();
                    runtimeUnsubscribe();
                    directoryUnsubscribe();
                };
            },
        });
        appDisposers.push(() => {
            for (const ui of connectionUis.values()) ui.dispose();
            connectionUis.clear();
        });
        // A Happy link from a browser or another app opens only on the connection
        // whose instance it names. It waits while that one is not live yet and
        // never falls back to the one on screen.
        const happyLinkInbox = happyLinkInboxStoreCreate({
            resolve: (instanceId) => happyAgentDirectoryLinkTarget(happyAgents.get(), instanceId),
            resolveCloudServer: (serverName) =>
                happyAgentDirectoryCloudLinkTarget(happyAgents.get(), serverName),
            // A web link to a server this window does not hold is a web page.
            ...(browserLocal ? {} : { webOpen: desktopExternalLinkOpen(desktopBridge) }),
            open(id, url) {
                happyAgents.happyAgentActivate(id);
                happyAgentRouterHappyLinkOpen(
                    connectionUis.get(id)?.router ?? happyAgentRouter,
                    url,
                    id,
                );
            },
        });
        appDisposers.push(() => happyLinkInbox[Symbol.dispose]());
        appDisposers.push(happyAgents.subscribe(happyLinkInbox.targetsChange));
        const cloudWebOpenInApp = cloudWebLinkOpened ? cloudWebOpenInAppStoreCreate() : undefined;
        // The cloud web app's tab wears its server's picture.
        if (cloudWeb) appDisposers.push(cloudWebTabFollow(happyAgents));
        // A Happy link the reader followed in an artifact or HTML preview page
        // opens on the Happy Agent on screen, as the same link in a message
        // does. One that names an instance is a page's word about where it
        // goes, so it opens only on that instance, the way a link from outside
        // the app does.
        const happyLinkUnsubscribe = desktopBridge.happyLinkOpenSubscribe?.((url) => {
            // An invitation is shown by the app itself, whichever page it was pressed in.
            if (appLinkTake(url, "popup")) return;
            // A Happy Cloud server's own link opens that server, as from outside.
            if (cloudConnect && happyCloudServerLinkParse(url) !== undefined) {
                externalLinkReceive(url);
                return;
            }
            // A page's link to `localhost` names no computer, so it opens nowhere.
            if (happyAgentLoopbackUrl(url)) {
                const { activeHappyAgentId, happyAgents: entries } = happyAgents.get();
                entries
                    .find((entry) => entry.id === activeHappyAgentId)
                    ?.session?.links?.()
                    ?.linkBlocked();
                return;
            }
            if (parseHappyUrl(url)?.instanceId !== undefined) happyLinkInbox.linkReceive(url);
            else happyAgentRouterHappyLinkOpen(happyAgentRouterFocused(activeRouter()), url);
        });
        if (happyLinkUnsubscribe) appDisposers.push(happyLinkUnsubscribe);
        // A link from outside the conversation it would open in: the Cloud's
        // servers, read afresh, for the browser's hand-back after an invite
        // accepted there; an invitation, for its own link; and otherwise the
        // server an instance link names.
        const externalLinkReceive = (url: string): void =>
            desktopExternalLinkRoute(url, {
                ...(cloudConnect ? { cloudServers: cloudConnect.serversShow } : {}),
                ...(cloudConnect
                    ? {
                          cloudServer: (name: string) => {
                              const directory = happyAgents.get();
                              const matches = directory.happyAgents.filter(
                                  (entry) => cloudServerNameOf(entry.id) === name,
                              );
                              const target =
                                  matches.find(
                                      (entry) => entry.id === directory.activeHappyAgentId,
                                  ) ?? (matches.length === 1 ? matches[0] : undefined);
                              if (target?.remoteId) cloudServerShow(target.remoteId);
                              else cloudConnect.serversShow();
                          },
                      }
                    : {}),
                ...(cloudInvite
                    ? { cloudInvite: cloudInvite.inviteOpen }
                    : cloudWeb
                      ? { cloudInvite: (invite) => cloudWebInviteOpen(invite, cloudWebFetch) }
                      : {}),
                other: happyLinkInbox.linkReceive,
            });
        // An invite link met inside the window's own browser never becomes a
        // page there: it goes to the invitation's screen.
        const appLinkTake: DesktopAppLinkTake = (candidate, from) =>
            desktopInviteLinkTake(candidate, from, {
                ...(cloudInvite ? { invite: cloudInvite.inviteOpen } : {}),
                other: happyLinkInbox.linkReceive,
            });
        const desktopBrowserContentRender: BrowserContentRenderer = (props) => (
            <DesktopBrowserView {...props} appLinkTake={appLinkTake} />
        );
        // A share link clicked anywhere in the window opens in the app, and
        // so does an invite link where this shell can show one.
        appDisposers.push(
            happyShareLinkClicksRoute(document, externalLinkReceive, {
                invites: cloudInvite !== undefined,
                inviteLinks: cloudWeb,
                cloudWebHeld: (webOrigin) =>
                    happyAgents.get().happyAgents.some((entry) => entry.webOrigin === webOrigin),
            }),
        );
        const happyLinksTake = async (): Promise<void> => {
            const take = desktopBridge.happyLinkExternalTake;
            if (!take) return;
            // The shell has already raised the window for each of these.
            for (let url = await take(); url !== undefined; url = await take())
                externalLinkReceive(url);
        };
        const happyLinksReceived = desktopBridge.happyLinkExternalSubscribe?.(() => {
            void happyLinksTake().catch(() => undefined);
        });
        if (happyLinksReceived) appDisposers.push(happyLinksReceived);
        // A link that opened Happy waited in the shell for this window.
        void happyLinksTake().catch(() => undefined);
        // What a chat window leads to that is not its conversation opens here.
        appDisposers.push(
            desktopMainWindowTargetsFollow(desktopBridge, {
                subscribe: happyAgents.subscribe,
                open(target) {
                    if (target.kind === "external") {
                        externalLinkReceive(target.url);
                        return true;
                    }
                    const { connectionId } = target;
                    const router = connectionUis.get(connectionId)?.router;
                    if (!router) return false;
                    if (target.kind === "route") {
                        happyAgents.happyAgentActivate(connectionId);
                        if (router.history.location.pathname !== target.path)
                            router.history.push(target.path);
                        return true;
                    }
                    const entry = happyAgents
                        .get()
                        .happyAgents.find((candidate) => candidate.id === connectionId);
                    if (entry?.session === undefined) return false;
                    happyAgents.happyAgentActivate(connectionId);
                    happyAgentRouterHappyLinkOpen(router, target.url, connectionId);
                    return true;
                },
            }),
        );
        let materialized = "";
        appDisposers.push(
            happyAgents.subscribe(() => {
                const current = happyAgents
                    .get()
                    .happyAgents.map(
                        (happyAgent) => `${happyAgent.id}:${happyAgent.session ? "up" : "down"}`,
                    )
                    .join(",");
                if (current === materialized) return;
                materialized = current;
                void happyAgentRouterConnectionChanged(happyAgentRouter);
            }),
        );
        // What is waiting for the person is a fact about the whole window, not
        // about the screen that happens to be open, so the Dock is marked from
        // the same directory the sidebar reads rather than from any one Happy Agent.
        const messagingUnread = messagingUnreadStoreCreate(happyAgents);
        appDisposers.push(messagingUnread.dispose);
        appDisposers.push(
            dockUnreadPublish(
                happyAgents,
                projectsVisibility,
                attention,
                messagingUnread,
                notifications,
                (count) => desktopBridge.dockUnreadSet(count),
            ),
        );
        // Whether this computer is held out of sleep is likewise a fact about
        // the whole window: the choice is the window's, and what the agents are
        // doing is read from the same directory. The choice is remembered in the
        // desktop document beside the appearance; the resolved answer goes to
        // the shell, which is the only thing that can act on it.
        const { store: keepAwake, modeReceived: keepAwakeReceived } = keepAwakeStoreOwnedCreate({
            ...(preferences.initialKeepAwake === undefined
                ? {}
                : { mode: preferences.initialKeepAwake }),
            agents: happyAgentDirectoryKeepAwakeAgents(happyAgents),
        });
        appDisposers.push(
            keepAwake.subscribe(() => preferences.keepAwakeChanged(keepAwake.get().mode)),
        );
        appDisposers.push(keepAwakePublish(keepAwake, desktopBridge));
        configReceive = (next) => {
            preferences.configReceived(next, (settings) => {
                appearanceReceive?.(next);
                settingsReceived(settings);
                titleShimmerReceived(next.titleShimmerEnabled);
                keepAwakeReceived(next.keepAwake ?? KEEP_AWAKE_MODE_DEFAULT);
            });
        };
        const onboarding = analytics.onboardingObserve(onboardingStore, welcome);
        // Into Happy on this computer from the welcome's ways or a
        // reservation: its setup when it has none, which acknowledges the
        // welcome as the welcome's own Local does, else local Happy itself.
        // Either way it is selected, so the setup or the workspace is what
        // shows once whatever covered it is gone.
        // The "+" ways stay up over the app while this computer's setup is
        // asked to start, saying how it goes, and give way once it has.
        // Happy Cloud's screens in the "+" tab give it up once they end:
        // a server entered is selected in its place, and Back or a cancel
        // returns to the connection that was on screen.
        if (cloudConnect) {
            let cloudShown = cloudConnect.get() !== undefined;
            appDisposers.push(
                cloudConnect.subscribe(() => {
                    const shown = cloudConnect.get() !== undefined;
                    if (cloudShown && !shown && ways.get().open) ways.waysClose();
                    cloudShown = shown;
                }),
            );
        }
        let waysAwaitLocal = false;
        appDisposers.push(
            runtimeStore.subscribe(() => {
                if (!waysAwaitLocal || !desktopLocalSetUp(runtimeStore.get())) return;
                waysAwaitLocal = false;
                ways.waysClose();
            }),
        );
        const localHappy: DesktopLocalHappy = {
            open() {
                cloudConnect?.connectCancel();
                if (welcome.get().welcomeAcknowledged && desktopLocalSetUp(runtimeStore.get())) {
                    ways.waysClose();
                } else {
                    waysAwaitLocal = ways.get().open;
                    desktopBootSkip();
                    onboarding.agentSetupBegin();
                    welcome.welcomeAcknowledge();
                }
                happyAgents.happyAgentActivate(LOCAL_HAPPY_AGENT_ID);
            },
        };
        // A connection owns its own setup. The start page and the rail's "+"
        // own only the sign-in they opened, never the connection behind them.
        const setupStart = () => {
            if (welcome.get().welcomeAcknowledged && cloudConnect) ways.waysOpen();
        };
        const signOut = desktopBridge.happyCloud
            ? desktopCloudSignOutStoreCreate({
                  cloud: desktopBridge.happyCloud,
                  serverLeave: (id) =>
                      desktopCloudSetupDisconnect(id, desktopBridge, happyAgents, cloudWaitlist),
              })
            : undefined;
        const setupRestartFor = (
            entry: DesktopDirectoryEntry | undefined,
        ): SetupRestart | undefined => {
            if (browserLocal || !entry) return undefined;
            const id = entry.remoteId;
            const serverName = id === undefined ? undefined : happyCloudServerNameOf(id);
            return {
                ...(serverName === undefined ? {} : { signOut: { serverName } }),
                onRestart() {
                    if (entry.id === LOCAL_HAPPY_AGENT_ID) {
                        void desktopLocalSetupRestart(desktopBridge).then(() => {
                            if (cloudConnect && desktopRemoteUsable(happyAgents.get()))
                                return setupStart();
                            desktopWelcomePersistence().write({ welcomeAcknowledged: false });
                            window.location.reload();
                        });
                        return;
                    }
                    if (id !== undefined && serverName !== undefined) signOut?.signOut(id);
                    setupStart();
                },
            };
        };
        const onboardingRestart = browserLocal
            ? undefined
            : {
                  onRestart() {
                      if (cloudConnect?.get()) {
                          void (cloudConnectShown ?? cloudConnect).connectRestart().then((id) => {
                              // The account is signed out already, and a new
                              // sign-in may have begun: only the server is left.
                              if (id !== undefined)
                                  void desktopCloudSetupDisconnect(
                                      id,
                                      desktopBridge,
                                      happyAgents,
                                      cloudWaitlist,
                                  ).catch(() => signOut?.signOutAsk(id, true));
                          });
                      }
                      setupStart();
                  },
              };
        // Two last resorts, so nothing that fails leaves the window blank. The
        // inner one catches the app, the rail included, and keeps the person's
        // theme. The outer one catches the theme, the notices and the Cloud
        // sheet themselves, so its fallback reads none of them: the system theme.
        const windowFailed = (error: Error): ReactNode => (
            <ViewErrorFallback
                data-testid="happy-window-failed"
                error={error}
                onReload={() => window.location.reload()}
                title={t().desktop.window.happyStoppedWorking}
                windowDragRegion={!browserLocal}
            />
        );
        // This window renders the Happy Agent tree directly rather than through `App`, so
        // it has to start the highlighting pool itself: without this the file
        // viewer and every diff in the primary desktop surface tokenize on the
        // main thread, which is exactly where a large file must not be parsed.
        root.render(
            <RenderErrorBoundary
                fallback={(error) => <ThemeScope mode="system">{windowFailed(error)}</ThemeScope>}
            >
                <DesktopAppearance appearance={appearance} powerSaving={powerSaving}>
                    <DesktopZoomIndicator />
                    <DesktopCloudSignInNotice store={notices} />
                    {signOut ? <DesktopCloudSignOut store={signOut} /> : null}
                    <DesktopHappyLinkNotice store={happyLinkInbox} />
                    {cloudWebLinkOpened && cloudWebOpenInApp ? (
                        <CloudWebOpenInApp
                            happyAgents={happyAgents}
                            store={cloudWebOpenInApp}
                            target={cloudWebLinkOpened}
                        />
                    ) : null}
                    <SetupRestartContext value={onboardingRestart}>
                        <RenderErrorBoundary fallback={windowFailed}>
                            <CodeHighlightWorkers>
                                <DesktopWindowZoom reported={!browserLocal}>
                                    <DesktopRenderer
                                        setupRestartFor={setupRestartFor}
                                        {...(signOut ? { signOut } : {})}
                                        analytics={analytics}
                                        connectionUis={connectionUis}
                                        appearance={appearanceShown}
                                        appearanceTheme={appearanceTheme}
                                        commandPalette={commandPalette}
                                        {...(daemon ? { daemon } : {})}
                                        debug={debug}
                                        {...(livePerformance
                                            ? { performance: livePerformance }
                                            : {})}
                                        {...(consoleWatch ? { consoleWatch } : {})}
                                        profiler={profiler}
                                        onboarding={onboarding}
                                        ways={waysShown}
                                        localHappy={localHappy}
                                        browserContent={
                                            browserLocal ? undefined : desktopBrowserContentRender
                                        }
                                        htmlPreview={
                                            browserLocal ? undefined : desktopHtmlPreviewRender
                                        }
                                        artifactPage={
                                            browserLocal ? undefined : desktopArtifactPageRender
                                        }
                                        bridge={desktopBridge}
                                        mediaWindow={
                                            browserLocal
                                                ? undefined
                                                : desktopMediaWindowOpen(desktopBridge)
                                        }
                                        experiments={experimentsShown}
                                        projectsVisibility={projectsVisibilityShown}
                                        statusBar={statusBar}
                                        notifications={notificationsShown}
                                        gptLive={gptLiveShown}
                                        usageAnalytics={analytics.preference}
                                        {...(cloudConnectShown
                                            ? { cloudConnect: cloudConnectShown }
                                            : {})}
                                        keepAwake={keepAwake}
                                        navigationOrder={navigationOrder}
                                        sidebarCollapse={sidebarCollapse}
                                        sidebarFolderTints={sidebarFolderTints}
                                        sidebarVisibility={sidebarVisibility}
                                        attention={attentionShown}
                                        clientToolsAllowed={clientTools.allowed}
                                        messagingUnread={messagingUnread}
                                        // Only the Electron window hides its title bar; the browser
                                        // development server renders the same tree with web chrome.
                                        platform={browserLocal ? "web" : "desktop"}
                                        happyAgentRouter={happyAgentRouter}
                                        happyAgents={happyAgents}
                                        localWebUpdate={localWebUpdateStoreCreate(localWebBuild)}
                                        settings={settingsShown}
                                        titleShimmer={titleShimmer}
                                        startupValues={startupValuesStoreCreate()}
                                        store={runtimeStore}
                                        welcome={welcome}
                                        windowState={windowState}
                                        surfaceWindowState={surfaceWindowState}
                                        agentUpdate={agentUpdate}
                                        agentReleaseNotes={agentReleaseNotes}
                                        agentBroken={agentBroken}
                                        agentOutage={agentOutage}
                                        {...(cloudWaitlist ? { cloudWaitlist } : {})}
                                    />
                                </DesktopWindowZoom>
                            </CodeHighlightWorkers>
                        </RenderErrorBoundary>
                        {/* After the app, not before it: the window folds drag regions in
                    tree order and later ones win, so the app's title-bar band would
                    otherwise re-cover the sheet's close button and leave it dead. */}
                        {cloudConnectShown ? (
                            <DesktopCloudConnect
                                appearance={appearance}
                                appearanceTheme={appearanceTheme}
                                happyAgents={happyAgents}
                                localHappy={localHappy}
                                runtime={runtimeStore}
                                store={cloudConnectShown}
                                ways={waysShown}
                                {...(browserLocal
                                    ? {}
                                    : { externalOpen: desktopExternalLinkOpen(desktopBridge) })}
                            />
                        ) : null}
                    </SetupRestartContext>
                    {/* Last, so an invitation stands over the Cloud's own screen. */}
                    {cloudInviteShown ? (
                        <DesktopCloudInvite appearance={appearance} store={cloudInviteShown} />
                    ) : null}
                    {/* An agent waits on the answer, so nothing covers the question. */}
                    <AppClientToolPrompt happyAgents={happyAgents} store={clientTools.store} />
                </DesktopAppearance>
            </RenderErrorBoundary>,
        );
    };
    void desktopBridge.desktopConfigGet().then(start, (error: unknown) => {
        console.error("Could not read desktop preferences.", error);
        start({
            appearance: "system",
            defaultEffort: HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
            defaultPermissionMode: "auto",
            modelPreferences: [],
            scrollbarVisibility: "automatic",
            version: 1,
        });
    });
}

/**
 * What a link to something on this server shows a browser that cannot open it
 * here, signed out or on a phone: what was shared, by its kind, and the way
 * to it in the app, or to sign in on a computer.
 */
function CloudWebLinkPage(props: { readonly target: HappyCloudWebLinkTarget }) {
    const health = useSyncExternalStore(
        cloudWebHealth.subscribe,
        cloudWebHealth.get,
        cloudWebHealth.get,
    );
    const openHref = cloudWebOpenInAppHref(props.target, health?.instanceId);
    const server = cloudWebServerShown(health);
    return (
        <CloudWebServerPage
            appearance="system"
            copy={
                openHref === undefined
                    ? t().desktop.cloudWeb.signInToSee
                    : cloudWebDeviceIs === "computer"
                      ? t().desktop.cloudWeb.openOrSignIn
                      : t().desktop.cloudWeb.openInApp
            }
            device={cloudWebDeviceIs}
            onSignIn={cloudWebSignIn}
            {...(openHref === undefined ? {} : { openHref })}
            {...(server === undefined ? {} : { server })}
            title={t().desktop.cloudWeb.sharedWithYou({
                kind: happyCloudWebLinkKind(props.target),
            })}
        />
    );
}

/** What a refused invitation is called, by Happy Cloud's reason. */
function cloudWebJoinClosed(code: HappyCloudInviteClosedCode): string {
    const words = t().desktop.cloudWeb;
    switch (code) {
        case "invalid":
            return words.inviteInvalid;
        case "expired":
            return words.inviteExpired;
        case "revoked":
            return words.inviteRevoked;
        case "exhausted":
            return words.inviteExhausted;
        case "accepted":
            return words.inviteAccepted;
    }
}

/**
 * An invitation to this server, `/join#<token>`: the server's picture, name
 * and handle, who invited the visitor, and the way in: Join signed in, Sign in
 * to join signed out, Open in Happy everywhere, the store's badge on a phone.
 * Never the role it joins as.
 */
function CloudWebJoinPage(props: { readonly store: CloudWebJoinStore }) {
    const view = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const health = cloudWebServerShown(
        useSyncExternalStore(cloudWebHealth.subscribe, cloudWebHealth.get, cloudWebHealth.get),
    );
    const preview = view.kind === "invite" ? view.preview : undefined;
    const name = preview?.server.displayName ?? health?.name;
    const imageUrl = preview?.server.imageUrl ?? health?.imageUrl;
    const handle = preview?.server.handle ?? health?.handle;
    const server =
        name === undefined
            ? undefined
            : {
                  name,
                  ...(imageUrl === undefined ? {} : { imageUrl }),
                  ...(handle === undefined ? {} : { handle }),
              };
    const common = {
        appearance: "system",
        device: cloudWebDeviceIs,
        ...(server === undefined ? {} : { server }),
    } as const;
    if (view.kind === "closed")
        return (
            <CloudWebServerPage
                {...common}
                copy={t().desktop.cloudWeb.askForNew}
                title={cloudWebJoinClosed(view.code)}
            />
        );
    const title =
        name === undefined
            ? t().desktop.cloudWeb.invited
            : t().desktop.cloudWeb.joinNamed({ name });
    if (view.kind !== "invite")
        return (
            <CloudWebServerPage
                {...common}
                copy={view.kind === "joined" ? t().desktop.cloudWeb.openingNow : "\u00a0"}
                title={title}
            />
        );
    const computer = cloudWebDeviceIs === "computer";
    const expires =
        preview?.expiresAt === undefined
            ? undefined
            : formatDate(new Date(preview.expiresAt), { dateStyle: "long" });
    return (
        <CloudWebServerPage
            {...common}
            {...(expires === undefined
                ? {}
                : { detail: t().desktop.cloudWeb.expires({ date: expires }) })}
            copy={
                !computer
                    ? t().desktop.cloudWeb.openToJoin
                    : view.signedIn
                      ? t().desktop.cloudWeb.signedInJoin
                      : t().desktop.cloudWeb.signInToJoin
            }
            joining={view.joining}
            title={title}
            {...(preview?.inviter === undefined ? {} : { inviter: preview.inviter })}
            {...(props.store.appHref === undefined ? {} : { openHref: props.store.appHref })}
            {...(view.note === undefined ? {} : { note: view.note })}
            {...(view.signedIn
                ? { onJoin: props.store.join }
                : { onSignIn: props.store.signIn, signInFirst: true })}
        />
    );
}

/** The cloud web app's page while it has no sign-in. */
function CloudWebSignedOut(props: { readonly store: CloudWebSignInStore }) {
    const { test } = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const server = cloudWebServerShown(
        useSyncExternalStore(cloudWebHealth.subscribe, cloudWebHealth.get, cloudWebHealth.get),
    );
    return (
        <CloudWebSignInScreen
            appearance="system"
            device={cloudWebDeviceIs}
            {...(server === undefined ? {} : { server })}
            {...(cloudWebLinkOpened ? { waiting: happyCloudWebLinkNoun(cloudWebLinkOpened) } : {})}
            onScreenPress={props.store.screenPress}
            onSignIn={cloudWebSignIn}
            onTestLoginChange={props.store.testLoginUpdate}
            onTestPasswordChange={props.store.testPasswordUpdate}
            onTestSignIn={props.store.testSignInSubmit}
            {...(test
                ? {
                      testSignIn: {
                          login: test.login,
                          password: test.password,
                          busy: test.busy,
                          ...(test.error === undefined ? {} : { error: test.error }),
                      },
                  }
                : {})}
        />
    );
}
