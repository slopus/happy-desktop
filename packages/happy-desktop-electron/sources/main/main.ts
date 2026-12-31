import {
    app,
    autoUpdater,
    BrowserWindow,
    dialog,
    ipcMain,
    Menu,
    nativeTheme,
    powerMonitor,
    powerSaveBlocker,
    protocol,
    screen,
    safeStorage,
    session as electronSession,
    shell,
    systemPreferences,
    utilityProcess,
    webContents as electronWebContents,
    type BrowserWindowConstructorOptions,
    type MenuItemConstructorOptions,
    type OpenDialogOptions,
    type WebContents,
} from "electron";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { homedir, hostname, userInfo } from "node:os";
import { dirname as directoryOf, join } from "node:path";
import { rotatingLogAppend } from "./rotatingLog";
import { fileURLToPath, pathToFileURL } from "node:url";
import { cloudNetworkCreate } from "./cloudNetwork";
import { DesktopRuntime } from "./desktopRuntime";
import { desktopQuitListen } from "./desktopQuit";
import { happyAgentDaemonPathsResolve } from "./happyAgentDaemonClient";
import { HappyAgentDaemonClient } from "./happyAgentDaemonClient";
import { ServerSessionError, serverSessionsCreate } from "./serverSessions";
import { signInLogCreate, signInLossesCreate, type SignInRecord } from "./signInRecords";
import {
    HAPPY_CLOUD_ONBOARDING_CHAT_INVALID,
    happyCloudCreate,
    happyCloudIdempotencyKeyValid,
    happyCloudOnboardingChatCallRead,
} from "./happyCloud";
import { happyCloudOnboardingContextHeader } from "./happyCloudOnboardingContext";
import { happyCloudDeviceCreate, happyCloudInstallIdRead } from "./happyCloudDevice";
import { happyCloudDeviceSignInCreate } from "./happyCloudDeviceSignIn";
import { happyCloudPhonePairingCreate } from "./happyCloudPhonePairing";
import { happyCloudAccountsCreate } from "./happyCloudAccounts";
import { happyCloudVaultCreate } from "./happyCloudVault";
import {
    HAPPY_CLOUD_ACCOUNT_ID,
    happyCloudConnectionId,
    happyCloudServerNameOf,
} from "../shared/happyCloud";
import { browserPermissionsClear, browserPermissionsInstall } from "./browserPermissions";
import { desktopInstanceMenuTargets } from "./applicationMenu";
import {
    desktopWindowTarget,
    localWebNavigationAllowed,
    rendererNavigationAllowed,
} from "./navigation";
import { desktopFlavor } from "./desktopFlavor";
import { dockBadgeApply, dockBadgeClear, dockUnreadCountRead } from "./dockBadge";
import { desktopUpdaterCreate, type DesktopUpdater } from "./updater";
import { DesktopWindowLifecycle, type DesktopWindowBounds } from "./windowLifecycle";
import {
    hiddenWindowsInstall,
    hiddenWindowsLaunchHidden,
    type HiddenWindowsLaunch,
} from "./hiddenWindows";
import {
    desktopDaemonVersionValidate,
    desktopStartRequestValidate,
    desktopTopologyIdValidate,
} from "./runtimeValidation";
import {
    appVersionArgument,
    installIdArgument,
    buildIdentityArgument,
    debugMetricsArgument,
    doNotTrackArgument,
    happyCloudArgument,
    desktopIpc,
    desktopMacosTrafficLightPosition,
    happyArtifactPartition,
    happyHtmlPreviewPartition,
    chatWindowView,
    mediaPreviewArgument,
    liveWindowArgument,
    mediaPreviewView,
    type DesktopBrowserPopup,
    type DesktopBrowserProfileRequest,
    type DesktopBrowserNetworkMissing,
    type DesktopBrowserStatus,
    type DesktopBrowserTunnelFailure,
    type DesktopCallMicrophoneAccess,
    type DesktopCloudAuthConfiguration,
    type DesktopServerSignInResult,
    type DesktopDebugSnapshot,
    type DesktopGuestKeyEvent,
    type DesktopMediaPreview,
    type DesktopMainWindowTarget,
    type DesktopNavigationStep,
    type DesktopPreviewNavigation,
    type DesktopPreviewNavigationStep,
    type DesktopAppearanceMode,
    type DesktopConfig,
    type DesktopCrash,
    desktopHappyCloudSignInProviderIs,
} from "../shared/desktopContract";
import { rendererUtilityOriginArgument } from "../shared/happyAgentRendererUtilityContract";
import {
    desktopReactDevtoolsMessageValidate,
    type DesktopProfilerBuildMode,
    type DesktopProfilerRequest,
    type DesktopProfilerSnapshot,
    type DesktopReactDevtoolsMessage,
} from "../shared/desktopProfiler";
import {
    mediaPreviewAddressAllowed,
    mediaPreviewNavigationAllowed,
    mediaPreviewResolve,
    mediaPreviewTitle,
} from "./mediaPreviewWindow";
import {
    chatWindowBounds,
    chatWindowResolve,
    mainWindowTargetRead,
    type ChatWindowSubject,
} from "./chatWindow";
import { localHappyAgentConnectorCreate, localRuntimeProbe } from "./localHappyAgent";
import { LocalOnboarding } from "./localOnboarding";
import { WindowsSandbox } from "./windowsSandbox";
import {
    desktopBrowserCommandValidate,
    desktopBrowserProfileRequestValidate,
    desktopBrowserProxyTargetValidate,
} from "./happyAgentIpcValidation";
import { htmlPreviewProxyCreate, type HtmlPreviewProxyHandle } from "./htmlPreviewProxy";
import {
    ArtifactSiteError,
    artifactSiteScheme,
    artifactSitesCreate,
    type ArtifactSiteHandle,
} from "./artifactSite";
import { happyCloudArtifactClient } from "./happyCloudArtifacts";
import { happyCloudBrowserCreate } from "./happyCloudBrowser";
import { artifactNetworkProxyCreate, type ArtifactNetworkProxyHandle } from "./artifactNetwork";
import { deviceBridgeHostCreate } from "./deviceBridgeHost";
import {
    ArtifactGuests,
    artifactGuestAttach,
    artifactSessionConfigure,
    artifactSitesForget,
    artifactWebPreferencesEnforce,
    artifactWebviewAdmitted,
} from "./artifactBrowser";
import { browserGuestInviteTake } from "./browserGuestInvites";
import { guestKeyRoute } from "./guestKeys";
import { htmlPreviewGuestAttach, htmlPreviewUrl } from "./htmlPreviewGuest";
import { happyAgentRendererOrigin } from "./happyAgentRendererProxy";
import {
    happyAgentRendererSessionCreate,
    type HappyAgentRendererSession,
} from "./happyAgentRendererSession";
import { HappyAgentBrowser } from "./happyAgentBrowser";
import { guestFitHeight, guestFitScript } from "../shared/guestFitScript";
import { desktopConfigPath, DesktopConfigStore } from "./desktopConfig";
import { customThemeEmpty, happyCloudInviteTokenValid } from "happy-desktop-state/host";
import { DesktopDebugController } from "./desktopDebugController";
import { desktopMainInspectorStart } from "./desktopInspector";
import { desktopDiagnosticsRequestValidate, desktopDiagnosticsWrite } from "./desktopDiagnostics";
import { DesktopProfilerController } from "./desktopProfilerController";
import { DesktopWindowStateStore } from "./windowState";
import { desktopBuildIdentityRead } from "./buildIdentity";
import { DesktopDaemonController } from "./desktopDaemonController";
import { desktopSmokeReportStart } from "./desktopSmokeReport";
import { doNotTrackEnabled, doNotTrackEnvironment } from "../shared/doNotTrack";
import { powerSavingInstall } from "./powerSaving";
import { cloudAuthProductionRedirectUri, serverOAuthRedirectUri } from "../shared/cloudAuthConfig";
import { clipboardImagesRead } from "./clipboardImages";
import { cloudAuthCallbackRead } from "./cloudAuthCallback";
import {
    cloudSignInLoopbackHostCreate,
    cloudSignInLoopbackRequestValid,
} from "./cloudSignInLoopback";
import { youtubeEmbedHostCreate } from "./youtubeEmbedHost";
import { supervisorAccessCreate } from "./supervisorAccess";
import { supervisorHostCreate } from "./supervisorHost";
import {
    happyExternalLinkUrl,
    happyInviteLinkUrl,
    happyShareLinkSystemUrl,
    happyUniversalLinkUrl,
} from "./happyLink";
import { linuxDesktopIntegrationInstall } from "./linuxDesktopIntegration";
import { linuxAppImageReplaceable } from "./linuxAppImageUpdate";
import type { DesktopUpdatePlatform } from "./desktopUpdateFeed";

if (process.platform !== "darwin" && process.platform !== "linux" && process.platform !== "win32") {
    console.error("Happy Place desktop is available only on macOS, Linux, and Windows.");
    app.exit(1);
}
/*
 * Installed builds use Settings → Dev Tools or --debug for explicit, loopback-only
 * debugger attachment. Keep refusing raw runtime switches: Node's inspector flags
 * are also disabled by the fuses, and Chromium's switches bypass our listener setup.
 */
const packagedDebugSwitches = [
    "inspect",
    "inspect-brk",
    "inspect-port",
    "remote-debugging-port",
    "remote-debugging-pipe",
];
if (app.isPackaged && packagedDebugSwitches.some((name) => app.commandLine.hasSwitch(name))) {
    console.error("Happy does not accept debugging switches in a packaged build.");
    app.exit(1);
}
// Gym and agent-driven launches render real windows nobody can see. This must
// come before anything that could create a window or a Dock tile.
const desktopWindowsHidden = hiddenWindowsInstall();
const buildIdentity = desktopBuildIdentityRead(app.isPackaged, app.getAppPath());
const desktopGymActive = process.env.HAPPY_DESKTOP_GYM_PROFILE !== undefined;
const desktopProfilerLaunchMode =
    process.env.HAPPY_DESKTOP_PROFILE_MODE === "optimized" || desktopGymActive
        ? "optimized"
        : process.env.HAPPY_DESKTOP_PROFILE_MODE === "development"
          ? "development"
          : undefined;
const desktopProfilerNamePreserving =
    desktopProfilerLaunchMode === "optimized" && process.env.HAPPY_DESKTOP_PROFILE === "1";

function desktopProfilerBuildLabel(): string | undefined {
    const checkout = buildIdentity?.label;
    const namePreservingSuffix = desktopProfilerNamePreserving
        ? " + keepNames requested (profile launch)"
        : "";
    if (desktopProfilerLaunchMode === "development") {
        return checkout
            ? `development/non-representative${namePreservingSuffix} — ${checkout}`
            : `development/non-representative${namePreservingSuffix}`;
    }
    if (desktopProfilerLaunchMode === "optimized") {
        return checkout
            ? `optimized${namePreservingSuffix} — ${checkout}`
            : `optimized${namePreservingSuffix}`;
    }
    return checkout;
}

function desktopProfilerBuildMode(): DesktopProfilerBuildMode {
    return desktopProfilerLaunchMode ?? "standard";
}
/*
 * A development build says so everywhere the system can name an application. The
 * menu bar and the About item read the application name, which is otherwise
 * literally "Electron" while running unpackaged — a window that claims to be
 * Electron tells the reader nothing about which of their checkouts it came from.
 */
const applicationName = buildIdentity ? "Happy Dev" : "Happy";
app.setName(applicationName);
/*
 * Each checkout is its own installation of the app. Everything below is keyed on
 * the user-data directory — the single-instance lock above all — so sharing one
 * would mean the second checkout's window silently quitting into the first
 * checkout's window instead of opening, which is precisely what someone running
 * two builds side by side is trying to avoid. Separate directories also keep one
 * worktree's settings, window geometry, and saved instances out of another's.
 */
if (buildIdentity) app.setPath("userData", `${app.getPath("userData")}-${buildIdentity.label}`);
// Only now is this process identifiable, so only now can it claim to be the one.
// A hidden launch says so, and the instance holding the lock then leaves its
// window where it is instead of raising it in front of the person.
const secondInstanceLaunch: HiddenWindowsLaunch = { hidden: desktopWindowsHidden };
if (!app.requestSingleInstanceLock(secondInstanceLaunch)) {
    if (desktopWindowsHidden)
        console.error(
            "[hidden-windows] another Happy instance owns this user data; pass --user-data-dir.",
        );
    app.quit();
}

const dirname = fileURLToPath(new URL(".", import.meta.url));
const generatedApplicationIconPath = join(
    dirname,
    "..",
    "assets",
    "app-icon",
    "generated",
    "app-icon.png",
);
const applicationIconPath = existsSync(generatedApplicationIconPath)
    ? generatedApplicationIconPath
    : undefined;
/*
 * The title carries the checkout as well, because that is what Mission Control,
 * the Window menu, and the app switcher's window list have room to show. The
 * ordinary checkout on the default branch is simply "Happy Dev": it is the one
 * window with nothing to distinguish it from, and naming it twice says nothing.
 */
const windowTitle =
    buildIdentity && buildIdentity.label !== "dev"
        ? `${applicationName} — ${buildIdentity.label}`
        : applicationName;
const desktopDebugEnabled =
    process.env.HAPPY_DESKTOP_DEBUG === "1" || process.argv.includes("--debug");
/** Read once: `DO_NOT_TRACK` keeps analytics off in every window of this run. */
const desktopDoNotTrack = doNotTrackEnabled(process.env[doNotTrackEnvironment]);

function desktopDebugRendererDefaultPort(): number {
    if (!buildIdentity || buildIdentity.label === "dev") return 9222;
    let hash = 2_166_136_261;
    for (const character of buildIdentity.path) {
        hash ^= character.codePointAt(0) ?? 0;
        hash = Math.imul(hash, 16_777_619);
    }
    return 10_000 + ((hash >>> 0) % 20_000);
}

function desktopDebugRendererPortRead(): number {
    const fallback = desktopDebugRendererDefaultPort();
    const raw = process.env.HAPPY_DEBUG_RENDERER_PORT?.trim();
    if (raw === undefined || raw.length === 0) return fallback;
    const port = Number(raw);
    if (Number.isInteger(port) && port >= 1024 && port <= 65_535) return port;
    console.warn(`[happy debug] Invalid HAPPY_DEBUG_RENDERER_PORT=${raw}; using ${fallback}.`);
    return fallback;
}

const desktopDebugRendererPort = desktopDebugEnabled
    ? desktopDebugRendererPortRead()
    : desktopDebugRendererDefaultPort();

function desktopDebugLog(message: string): void {
    if (desktopDebugEnabled) console.log(`[happy debug] ${message}`);
}

function desktopDebugError(message: string, error?: unknown): void {
    if (!desktopDebugEnabled) return;
    console.error(
        `[happy debug] ${message}${error === undefined ? "" : `: ${errorMessage(error)}`}`,
    );
}

function errorMessage(error: unknown): string {
    return error instanceof Error ? (error.stack ?? error.message) : String(error);
}

/*
 * The window's own paint, drawn before and around the renderer: the grouped
 * background, and on Windows the caption buttons' colours: the ground the
 * sidebar stands on (`--happy-shell-ground`) and `--header-tint`. These match
 * happy-desktop-ui/src/theme.css for each built-in palette.
 */
const windowPaletteColors = {
    light: { background: "#f5f5f5", caption: "#fafafa", symbol: "#18171c" },
    dark: { background: "#1e1e1e", caption: "#1a1a1a", symbol: "#ffffff" },
    midnight: { background: "#0b0b0b", caption: "#050505", symbol: "#ececec" },
} as const;

/** The selection the window last published. Chromium only ever hears its scheme. */
let appearanceMode: DesktopAppearanceMode = "system";

/** Midnight is a dark palette, and a custom theme takes its base's scheme. */
function appearanceThemeSource(mode: DesktopAppearanceMode): "dark" | "light" | "system" {
    if (mode === "custom")
        return (desktopConfigStore?.get().customTheme?.base ?? "midnight") === "light"
            ? "light"
            : "dark";
    return mode === "midnight" ? "dark" : mode;
}

function appearanceApply(mode: DesktopAppearanceMode): void {
    appearanceMode = mode;
    nativeTheme.themeSource = appearanceThemeSource(mode);
    windowAppearanceApply();
}

function windowColors(): { background: string; caption: string; symbol: string } {
    const palette =
        appearanceMode === "system"
            ? nativeTheme.shouldUseDarkColors
                ? "dark"
                : "light"
            : appearanceMode === "custom"
              ? (desktopConfigStore?.get().customTheme?.base ?? "midnight")
              : appearanceMode;
    const base = windowPaletteColors[palette];
    if (appearanceMode !== "custom") return base;
    const colors = (desktopConfigStore?.get().customTheme ?? customThemeEmpty).colors;
    // Native window colours read alpha differently from CSS; only opaque ones carry over.
    const opaque = (value: string | undefined) =>
        value !== undefined && (value.length === 4 || value.length === 7) ? value : undefined;
    return {
        background: opaque(colors["groupped-background"]) ?? base.background,
        caption: opaque(colors["groupped-background"]) ?? base.caption,
        symbol: opaque(colors["header-tint"]) ?? base.symbol,
    };
}

function windowBackgroundColor(): string {
    return windowColors().background;
}
const developmentRendererOrigin = process.env.VITE_DEV_SERVER_URL
    ? new URL(process.env.VITE_DEV_SERVER_URL).origin
    : undefined;
const updateCheckIntervalMs = 15 * 60 * 1000;
const titleBarHeight = 40;
/*
 * macOS hides the native title bar and positions its traffic lights inside the
 * renderer's own 40px bar. Windows does the same with the native caption
 * buttons drawn as an overlay at the same height. Linux keeps its native frame:
 * with no overlay mechanism, a hidden title bar would leave the window without
 * close/minimize controls entirely.
 */
function platformWindowChrome(): Electron.BrowserWindowConstructorOptions {
    return process.platform === "darwin"
        ? {
              titleBarStyle: "hidden",
              trafficLightPosition: desktopMacosTrafficLightPosition,
          }
        : process.platform === "win32"
          ? {
                titleBarStyle: "hidden",
                titleBarOverlay: windowsTitleBarOverlay(false),
            }
          : {};
}

/**
 * The windows showing the app itself, whose caption buttons take its chrome's
 * colour. In any other the buttons are clear: the splash and the onboarding
 * sky paint the whole window, and show through them.
 */
const captionChromeWindows = new WeakSet<BrowserWindow>();

function windowsTitleBarOverlay(chrome: boolean): Electron.TitleBarOverlay {
    const colors = windowColors();
    return {
        height: titleBarHeight,
        color: chrome ? colors.caption : "#00000000",
        symbolColor: colors.symbol,
    };
}

function windowAppearanceApply(): void {
    for (const window of BrowserWindow.getAllWindows()) {
        if (window.isDestroyed()) continue;
        window.setBackgroundColor(windowBackgroundColor());
        if (process.platform === "win32")
            window.setTitleBarOverlay(windowsTitleBarOverlay(captionChromeWindows.has(window)));
    }
}

nativeTheme.themeSource = "system";
// Independent Happy Agent realtime streams share the happy-agent virtual origin.
// Keep them from exhausting Chromium's per-host sockets and starving API requests.
// Only that origin: lifting the limit for 127.0.0.1 also unthrottles the Vite
// development server, whose cold module graph then overflows the loopback
// listen backlog and resets connections, leaving the window blank. CORS
// preflights never get this exemption, so the main window sends none.
app.commandLine.appendSwitch("ignore-connections-limit", "happy-agent");
// The exact virtual origin is local to Electron's authenticated proxy. Unlike
// localhost, this requested hostname is not inherently trustworthy to Chromium;
// mark only this origin local so the hosted HTTPS renderer can also consume it.
app.commandLine.appendSwitch(
    "unsafely-treat-insecure-origin-as-secure",
    `${happyAgentRendererOrigin},ws://happy-agent`,
);
// Never resolve this private origin through DNS, including if proxy setup fails.
app.commandLine.appendSwitch("host-resolver-rules", "MAP happy-agent ~NOTFOUND");
app.commandLine.appendSwitch("disable-quic");
// An artifact version is served as a site of its own, so its page's relative
// references resolve and its storage is its own origin's. Only the artifact
// partition's session answers the scheme; everywhere else it is unknown.
protocol.registerSchemesAsPrivileged([
    {
        scheme: artifactSiteScheme,
        privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
    },
]);
if (desktopDebugEnabled) {
    // Explicit startup opt-in is available in every build. Chromium's raw CDP
    // server has no authentication, so keep its listener bound to loopback.
    app.commandLine.appendSwitch("remote-debugging-address", "127.0.0.1");
    app.commandLine.appendSwitch("remote-debugging-port", String(desktopDebugRendererPort));
    try {
        const mainInspectorUrl = desktopMainInspectorStart();
        desktopDebugLog(`main inspector: ${mainInspectorUrl}`);
    } catch (error) {
        desktopDebugError("could not start the main-process inspector", error);
    }
    desktopDebugLog(`renderer CDP: http://127.0.0.1:${desktopDebugRendererPort}`);
    desktopDebugLog(`renderer targets: http://127.0.0.1:${desktopDebugRendererPort}/json/list`);
    desktopDebugLog(
        `attach with Playwright: connectOverCDP("http://127.0.0.1:${desktopDebugRendererPort}")`,
    );
}

let runtime: DesktopRuntime;
let daemonController: DesktopDaemonController;
let desktopConfigStore: DesktopConfigStore;
let desktopDebugController: DesktopDebugController | undefined;
let desktopDebugDaemonAttemptedConnectionId: number | undefined;
let desktopProfilerController: DesktopProfilerController;
let desktopWindowStateStore: DesktopWindowStateStore;
/** Where chat windows are left, one place for all of them. */
let chatWindowStateStore: DesktopWindowStateStore;
let onboarding: LocalOnboarding;
let quitting = false;
/**
 * Whether the local Happy Agent keeps running when this process goes. Quitting Happy
 * stops it; closing the last window, or restarting for an update, does not. Neither
 * does a hidden or development build, which would take down the agent of the installed
 * app, often the one doing the development.
 */
let agentKept = desktopWindowsHidden || !app.isPackaged;
/** Whether the cleanup before quitting is already under way. */
let quitStarted = false;
/** How long quitting waits for the runtime, whose queue may hold a daemon that never answers. */
const runtimeCloseMs = 8_000;
let desktopUpdater: DesktopUpdater | undefined;
/** The held sleep assertion, while the presented window asks for one. */
let keepAwakeBlocker: number | undefined;
/** Each workspace keeps its own network profile, including while its tabs are hidden. */
const browserProxies = new Map<string, HappyAgentBrowser>();
/** The isolated world inline guests are measured in, apart from the page's own. */
const guestFitWorld = 1_000;
let htmlPreviewProxy: HtmlPreviewProxyHandle | undefined;
let artifactSites: ArtifactSiteHandle | undefined;
let artifactGuests: ArtifactGuests | undefined;
let artifactNetworkProxy: ArtifactNetworkProxyHandle | undefined;
/**
 * Every USB device, port bridge, and forward this app holds. It belongs to the
 * app rather than a window, so a reload or renderer update keeps them all and
 * quitting closes them. Creating it loads nothing until it is first used.
 */
const deviceBridges = deviceBridgeHostCreate();
let browserProxyConnectionId: number | undefined;
let browserProxyOperation = Promise.resolve();
// In a hidden-window run, showing a window leaves it hidden (hiddenWindows.ts).
const windowLifecycle = new DesktopWindowLifecycle<BrowserWindow>();
const cloudAuthConfiguration: DesktopCloudAuthConfiguration = {
    environment: "production",
    redirectUri: cloudAuthProductionRedirectUri,
};
const cloudAuthProtocol = new URL(cloudAuthConfiguration.redirectUri).protocol.slice(0, -1);
/**
 * Callbacks the window has not taken yet, oldest first. A short queue rather
 * than one slot, so a second callback arriving before the window reads the
 * first does not erase it; the bound keeps a misbehaving browser from growing
 * it without limit.
 */
const cloudAuthCallbacks: string[] = [];
const CLOUD_AUTH_CALLBACKS_MAX = 8;

const serverOAuthRedirect = new URL(serverOAuthRedirectUri);
/**
 * Team-server sign-ins, in this process's memory only. The window never holds
 * a team-server token: the isolated transport and main's own daemon clients
 * add each one to requests through the host Happy Agent.
 */
/**
 * Happy Cloud, which this app signs in to and talks to itself, never through
 * the host Happy Agent. Access tokens stay in memory. Separate OS-protected
 * files hold account credentials and the servers' own refresh grants.
 */
const installId = happyCloudInstallIdRead(join(app.getPath("userData"), "install-id"));
// The renderer's private happy-agent PAC must never decide how to reach Cloud.
// This in-memory session follows Chromium's live system proxy configuration.
const cloudNetwork = cloudNetworkCreate((name) =>
    electronSession.fromPartition(name, { cache: false }),
);
const cloudFetch = cloudNetwork.fetch;
// Artifact files have connections of their own: every request on one connection shares its
// receive window, and a few large files left half read fill it, so no other answer arrives.
const artifactNetwork = cloudNetworkCreate((name) =>
    electronSession.fromPartition(`artifact-files-${name}`, { cache: false }),
);
const cloudDevice = happyCloudDeviceCreate(app.getVersion(), cloudFetch, installId);
// Keep development checkouts and hidden runs out of the installed app's files.
const logDirectory =
    app.isPackaged && !desktopWindowsHidden
        ? directoryOf(desktopConfigPath())
        : join(app.getPath("userData"), "logs");
// The saved switch lives in the renderer. Never write until it confirms consent.
const localLogsAllowed = process.env.HAPPY_DESKTOP_LOGS !== "0";
let logsEnabled = false;
let startLogged = false;
const desktopLog = (
    record:
        | {
              event:
                  | "start"
                  | "quit"
                  | "startup-failed"
                  | "uncaught-exception"
                  | "unresponsive"
                  | "responsive";
          }
        | { event: "load-failed"; code: number }
        | {
              event: "process-gone";
              process: "renderer" | "transport" | Electron.Details["type"];
              reason: Electron.RenderProcessGoneDetails["reason"];
              code: number;
          },
) => {
    if (logsEnabled)
        rotatingLogAppend(join(logDirectory, "desktop.log"), {
            appVersion: app.getVersion(),
            ...record,
        });
};
app.once("will-quit", () => desktopLog({ event: "quit" }));
process.on("uncaughtExceptionMonitor", () => desktopLog({ event: "uncaught-exception" }));
// Only the main window reports crashes. Keep at most its own last exit while it reloads.
let reportingVersion: string | undefined;
let pendingCrash: DesktopCrash | undefined;
ipcMain.on(desktopIpc.crashSubscription, (event, version: unknown) => {
    if (
        desktopDoNotTrack ||
        event.sender !== windowLifecycle.get()?.webContents ||
        event.senderFrame !== event.sender.mainFrame
    )
        return;
    reportingVersion = typeof version === "string" && version.length <= 64 ? version : undefined;
    logsEnabled = localLogsAllowed && !!reportingVersion;
    if (logsEnabled && !startLogged) {
        startLogged = true;
        desktopLog({ event: "start" });
    }
    const crash = pendingCrash;
    pendingCrash = undefined;
    if (reportingVersion && crash) event.sender.send(desktopIpc.crash, crash);
});
function processGone(
    component: "renderer" | "transport" | Electron.Details["type"],
    details: Electron.RenderProcessGoneDetails,
    sender?: WebContents,
) {
    if (
        quitStarted ||
        quitting ||
        details.reason === "clean-exit" ||
        details.reason === "memory-eviction"
    )
        return;
    desktopLog({
        event: "process-gone",
        process: component,
        reason: details.reason,
        code: details.exitCode,
    });
    if (!reportingVersion) return;
    const main = windowLifecycle.get()?.webContents;
    if (!main || main.isDestroyed()) return;
    const crash: DesktopCrash = {
        process: component === "renderer" ? "renderer" : "app",
        reason: (
            {
                "abnormal-exit": "unknown",
                killed: "killed",
                crashed: "crash",
                oom: "oom",
                "launch-failed": "launch_failed",
                "integrity-failure": "integrity",
            } as const
        )[details.reason],
        version: component === "renderer" ? reportingVersion : app.getVersion(),
    };
    if (main === sender) {
        pendingCrash = crash;
        reportingVersion = undefined;
    } else if (!main.isCrashed()) main.send(desktopIpc.crash, crash);
}
app.on("child-process-gone", (_event, details) =>
    processGone(
        details.serviceName === "Happy Agent HTTP transport" ? "transport" : details.type,
        details,
    ),
);
const signInLog = signInLogCreate({
    path: join(logDirectory, "sign-ins.log"),
    appVersion: app.getVersion(),
});
const signInLosses = signInLossesCreate({
    appVersion: app.getVersion(),
    changed() {
        const window = windowLifecycle.get();
        if (window && !window.isDestroyed() && !window.webContents.isDestroyed())
            window.webContents.send(desktopIpc.signInLossesChanged);
    },
});
const signInRecord = (record: SignInRecord): void => {
    if (logsEnabled) signInLog(record);
    signInLosses.add(record);
};
const cloudAccounts = happyCloudAccountsCreate({
    path: join(app.getPath("userData"), "happy-cloud-accounts.bin"),
    cipher: safeStorage,
    fetch: cloudDevice.fetch,
    record: signInRecord,
    changed() {
        const window = windowLifecycle.get();
        if (window && !window.isDestroyed() && !window.webContents.isDestroyed())
            window.webContents.send(desktopIpc.happyCloudAccountsChanged);
    },
});
const happyCloud = happyCloudCreate({
    accounts: cloudAccounts,
    listPath: join(app.getPath("userData"), "happy-cloud-servers.json"),
    onServerNameChange: (name) => {
        if (
            runtime &&
            supervisorHost
                .get()
                .links.some((entry) => happyCloudServerNameOf(entry.connectionId) === name)
        )
            applicationMenuInstall(runtime.get());
    },
    fetch: cloudDevice.fetch,
    sessions: () => serverSessions,
    onboardingContext: (appLanguage) =>
        happyCloudOnboardingContextHeader({
            appVersion: cloudDevice.appVersion,
            ...(appLanguage === undefined ? {} : { appLanguage }),
        }),
    vault: happyCloudVaultCreate({
        path: join(app.getPath("userData"), "happy-cloud-sessions.bin"),
        cipher: safeStorage,
        record: signInRecord,
        readOnly(connectionId) {
            const name = happyCloudServerNameOf(connectionId);
            return (
                !cloudAccounts.loaded() &&
                name !== undefined &&
                happyCloudConnectionId(name) !== connectionId
            );
        },
    }),
});
const serverSessions = serverSessionsCreate({
    roster: () => runtime.serverRoster(),
    ...(happyCloud ? { direct: happyCloud.direct } : {}),
    fetch: cloudFetch,
    async browserOpen(url) {
        await shell.openExternal(url);
    },
    healthRead: (connectionId) => runtime.serverHealthRead(connectionId),
    record: signInRecord,
});
/** The account this app runs as; the OS's word for it, else the environment's. */
function processUser(): string {
    try {
        return userInfo().username;
    } catch {
        return process.env.USER ?? process.env.USERNAME ?? "";
    }
}

/**
 * Happy's runner: the happy-supervisor binary, run hidden as the signed-in
 * user while the app runs, one link per Happy Cloud server the person is
 * signed in to, always: it grants nothing. Each process starts locked until the native host grants access.
 */
const supervisorHost = supervisorHostCreate({
    logsEnabled: () => logsEnabled,
    root: join(app.getPath("userData"), "supervisor"),
    access: supervisorAccessCreate(
        join(app.getPath("userData"), "supervisor", "access"),
        computerServerName,
        () => {
            if (desktopWindowsHidden || quitting || !runtime) return undefined;
            // On macOS an agent may ask while the app has no open window.
            const window = windowLifecycle.get() ?? windowSynchronize(runtime.get());
            if (window.isMinimized()) window.restore();
            return window;
        },
    ),
    fetch: cloudFetch,
    env: process.env,
    platform: process.platform,
    resources: app.isPackaged
        ? process.resourcesPath
        : join(import.meta.dirname, "..", ".context", "resources"),
    uid: process.getuid?.(),
    sessions: serverSessions,
    servers: () => happyCloud.direct.servers(),
    serversUnreadable: () => happyCloud.direct.serversUnreadable?.() === true,
    computerName: hostname(),
    user: processUser(),
});
function computerServerName(connectionId: string): string {
    const name = happyCloudServerNameOf(connectionId);
    return name ? happyCloud.serverDisplayName(name, connectionId) : "Happy Cloud";
}
let computerMenuServers = "";
supervisorHost.subscribe(() => {
    const names = supervisorHost
        .get()
        .links.map((entry) => entry.connectionId)
        .join(",");
    if (names !== computerMenuServers) {
        computerMenuServers = names;
        if (runtime) applicationMenuInstall(runtime.get());
    }
    const window = windowLifecycle.get();
    if (!window || window.isDestroyed() || window.webContents.isDestroyed()) return;
    window.webContents.send(desktopIpc.happyCloudSupervisorChanged, supervisorHost.get());
});
serverSessions.subscribe(() => {
    // Every signed-in Happy Cloud server gets its supervisor, without a press.
    supervisorHost.synchronize();
    for (const window of appWindows()) window.webContents.send(desktopIpc.serverSessionsChanged);
});
/**
 * `happy://` links the system opened Happy with, oldest first, held until the
 * window takes them: a link can arrive before there is a window at all.
 */
const externalHappyLinks: string[] = [];

/**
 * Only the exact sign-in address is taken. Every other `happy://` link stays
 * with the in-app link handling, and a running Happy ignores one the system
 * hands it.
 */
function serverOAuthCallbackRead(candidate: string): string | undefined {
    try {
        const parsed = new URL(candidate);
        return parsed.protocol === serverOAuthRedirect.protocol &&
            parsed.hostname === serverOAuthRedirect.hostname &&
            parsed.pathname === serverOAuthRedirect.pathname
            ? parsed.href
            : undefined;
    } catch {
        return undefined;
    }
}

/** A sign-in step's outcome for the window, with only a displayable sentence on failure. */
async function serverSignInResult<T>(step: Promise<T>): Promise<DesktopServerSignInResult<T>> {
    try {
        return { ok: true, value: await step };
    } catch (error) {
        return error instanceof ServerSessionError
            ? { ok: false, message: error.message, code: error.code }
            : {
                  ok: false,
                  message: "Signing in to this server didn't work. Try again.",
                  code: "sign_in_failed",
              };
    }
}

/** Claims `protocol` for this app, as a packaged app or as this development checkout. */
function callbackProtocolRegister(protocol: string): void {
    // A hidden run must not take a callback protocol from the installed app.
    if (desktopWindowsHidden) return;
    const registered = app.isPackaged
        ? app.setAsDefaultProtocolClient(protocol)
        : process.argv[1]
          ? app.setAsDefaultProtocolClient(protocol, process.execPath, [process.argv[1]])
          : app.setAsDefaultProtocolClient(protocol);
    if (!registered) console.warn(`Happy could not register the ${protocol}: callback protocol.`);
}
// Linux registers protocols for an installed desktop entry, which an AppImage
// lacks until it installs one; a hidden or gym run leaves the desktop alone.
const appImagePath = process.env.APPIMAGE;
if (
    process.platform === "linux" &&
    app.isPackaged &&
    appImagePath &&
    !desktopWindowsHidden &&
    !desktopGymActive
)
    linuxDesktopIntegrationInstall({
        appImagePath,
        environment: process.env,
        homeDirectory: homedir(),
        iconPath: applicationIconPath,
    });
// Read at launch, when the file is still the one running. A hidden or gym run
// must never replace the AppImage it tests.
const updateAppImage =
    process.platform === "linux" && app.isPackaged && !desktopWindowsHidden
        ? linuxAppImageReplaceable({ environment: process.env, executablePath: process.execPath })
        : undefined;
const updatePlatform = desktopUpdatePlatformRead();

/** The platform whose published updates this app can install, if any. */
function desktopUpdatePlatformRead(): DesktopUpdatePlatform | undefined {
    if (!app.isPackaged) return undefined;
    if (process.platform === "darwin" || process.platform === "win32") return process.platform;
    if (!updateAppImage) return undefined;
    if (process.arch === "x64") return "linux-x64";
    return process.arch === "arm64" ? "linux-arm64" : undefined;
}
callbackProtocolRegister(cloudAuthProtocol);
callbackProtocolRegister(serverOAuthRedirect.protocol.slice(0, -1));

/**
 * Takes one URL the system opened Happy with, from whichever way it was
 * delivered, and brings the window forward. A WorkOS callback and any other
 * `happy://` link or link.happy.page share link each keep their own queue for
 * the window: a link is read by the window's own grammar, never here. A team
 * server's sign-in callback goes to the sign-in that is waiting for it and
 * never reaches the window. Returns whether it was one of them.
 */
function systemUrlDeliver(candidate: string): boolean {
    const cloud = cloudAuthCallbackRead(candidate, cloudAuthConfiguration.redirectUri);
    const server = cloud ? undefined : serverOAuthCallbackRead(candidate);
    const link =
        cloud || server
            ? undefined
            : (happyExternalLinkUrl(candidate) ?? happyShareLinkSystemUrl(candidate));
    if (server) serverSessions.callbackReceive(server);
    const taken = cloud ?? link;
    if (taken) {
        const queue = cloud ? cloudAuthCallbacks : externalHappyLinks;
        queue.push(taken);
        if (queue.length > CLOUD_AUTH_CALLBACKS_MAX) queue.shift();
    } else if (!server) return false;
    const window = windowLifecycle.get();
    if (!window || window.isDestroyed() || window.webContents.isDestroyed()) return true;
    if (taken)
        window.webContents.send(
            cloud ? desktopIpc.cloudAuthCallbackReceived : desktopIpc.happyLinkExternalReceived,
        );
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
    return true;
}

/** Windows and Linux hand a protocol URL to the app as a command-line argument. */
function systemUrlFromArguments(argv: readonly string[]): void {
    if (process.platform !== "win32" && process.platform !== "linux") return;
    for (const argument of argv) if (systemUrlDeliver(argument)) return;
}

// macOS delivers the URL as an event, both to a running app and at launch.
app.on("open-url", (event, candidate) => {
    if (systemUrlDeliver(candidate)) event.preventDefault();
});
// A first launch by the URL itself carries it in this process's arguments.
systemUrlFromArguments(process.argv);
// A link.happy.page share link clicked in Safari, Mail, or Messages arrives as
// a Universal Link: a browsing activity, both to a running app and at launch,
// where it waits in the same queue as any other link until the window takes it.
app.on("continue-activity", (event, type, _userInfo, details) => {
    const link = happyUniversalLinkUrl(type, details);
    if (link && systemUrlDeliver(link)) event.preventDefault();
});
const unavailableBrowserProxy = "http://127.0.0.1:9";
let happyAgentRendererSession: HappyAgentRendererSession | undefined;
/** macOS's one question about the microphone, shared by every call that asks while it is open. */
let callMicrophoneAsking: Promise<boolean> | undefined;

/**
 * Whether the system lets Happy have the microphone, asking the person on
 * macOS the first time. Elsewhere Chromium's grant is the whole answer.
 */
async function callMicrophoneSystemAccess(): Promise<DesktopCallMicrophoneAccess> {
    if (process.platform !== "darwin") return "granted";
    const status = systemPreferences.getMediaAccessStatus("microphone");
    if (status === "denied" || status === "restricted") return status;
    if (status !== "not-determined") return "granted";
    callMicrophoneAsking ??= systemPreferences.askForMediaAccess("microphone").finally(() => {
        callMicrophoneAsking = undefined;
    });
    return (await callMicrophoneAsking) ? "granted" : "denied";
}
/*
 * The one window a file is shown in outside the application. There is exactly
 * one because a reader looking at a file is looking at a file: opening another
 * points this window at the new one rather than accumulating windows nobody
 * asked for and nobody will close.
 */
let mediaPreviewWindow: BrowserWindow | undefined;
let mediaPreviewSubject: DesktopMediaPreview | undefined;
/** The windows each showing one conversation, by the conversation (chatWindow.ts). */
const chatWindows = new Map<string, BrowserWindow>();
/** What chat windows left for the main window to open, oldest first. */
const mainWindowTargets: DesktopMainWindowTarget[] = [];
const MAIN_WINDOW_TARGETS_MAX = 16;

/** Every live window that shows the app: the main one, then each chat window. */
function appWindows(): BrowserWindow[] {
    const main = windowLifecycle.get();
    return [...(main ? [main] : []), ...chatWindows.values()].filter(
        (window) => !window.isDestroyed() && !window.webContents.isDestroyed(),
    );
}
function desktopDebugPublish(snapshot: DesktopDebugSnapshot): void {
    const window = windowLifecycle.get();
    if (!window || window.isDestroyed() || window.webContents.isDestroyed()) return;
    window.webContents.send(desktopIpc.debugChanged, snapshot);
}

function desktopDaemonSenderRequire(sender: WebContents): void {
    const presenting = windowLifecycle.get();
    if (!presenting || presenting.webContents !== sender)
        throw new Error("This window cannot control Happy Agent.");
}

/**
 * For what a conversation itself needs, in the main window or in one of its
 * own: browser tabs beside it, pasted pictures, links out, the servers it is
 * signed in to. Everything about the app itself stays the main window's.
 */
function desktopWindowSenderRequire(sender: WebContents): void {
    if (!appWindows().some((window) => window.webContents === sender))
        throw new Error("This window is not showing Happy.");
}

/**
 * Whether `url` is Happy's own page: the address its window loads and the
 * only one its navigation guard lets it stay on.
 */
function localRendererUrlIs(url: string): boolean {
    if (desktopFlavor.kind === "local-web")
        return localWebNavigationAllowed(url, desktopFlavor.rendererOrigin);
    const developmentUrl = process.env.VITE_DEV_SERVER_URL;
    return rendererNavigationAllowed(
        url,
        developmentUrl ?? pathToFileURL(join(dirname, "renderer", "index.html")).toString(),
        developmentUrl !== undefined,
    );
}

function desktopDebugSenderRequire(sender: WebContents): void {
    const presenting = windowLifecycle.get();
    if (!presenting || presenting.webContents !== sender)
        throw new Error("This window cannot control the debugger.");
}

function desktopDebugRuntimeLog(snapshot: ReturnType<DesktopRuntime["get"]>): void {
    if (!desktopDebugEnabled) return;
    switch (snapshot.phase) {
        case "choosing":
            desktopDebugLog("runtime phase=choosing");
            return;
        case "off":
            desktopDebugLog("runtime phase=off");
            return;
        case "starting":
            desktopDebugLog(`runtime phase=starting: ${snapshot.message}`);
            return;
        case "error":
            desktopDebugError(`runtime phase=error: ${snapshot.message}`);
            return;
        case "ready":
            desktopDebugLog(
                `runtime phase=ready mode=${snapshot.mode} connection=${snapshot.connectionId}`,
            );
            return;
        default: {
            const exhaustive: never = snapshot;
            return exhaustive;
        }
    }
}

/** Starts the Happy Agent inspector for each fresh local connection in CLI debug mode. */
function desktopDebugDaemonStartIfReady(snapshot: ReturnType<DesktopRuntime["get"]>): void {
    const debugController = desktopDebugController;
    if (
        !desktopDebugEnabled ||
        !debugController ||
        snapshot.phase !== "ready" ||
        snapshot.mode !== "local"
    )
        return;
    const connectionId = snapshot.connectionId;
    if (desktopDebugDaemonAttemptedConnectionId === connectionId) return;
    desktopDebugDaemonAttemptedConnectionId = connectionId;
    void debugController
        .start("daemon")
        .then((debugSnapshot) => {
            const target = debugSnapshot.daemon;
            if (target.status === "running" && target.url) {
                desktopDebugLog(`Happy Agent daemon inspector: ${target.url}`);
            } else {
                desktopDebugError(
                    `Happy Agent daemon inspector did not start (${target.status})${
                        target.error ? `: ${target.error}` : ""
                    }`,
                );
            }
        })
        .catch((error) => desktopDebugError("Happy Agent daemon inspector startup failed", error));
}

function desktopProfilerPublish(snapshot: DesktopProfilerSnapshot): void {
    const window = windowLifecycle.get();
    if (!window || window.isDestroyed() || window.webContents.isDestroyed()) return;
    window.webContents.send(desktopIpc.profilerChanged, snapshot);
}

function desktopProfilerSenderRequire(sender: WebContents): void {
    const presenting = windowLifecycle.get();
    if (!presenting || presenting.webContents !== sender)
        throw new Error("This window cannot control the profiler.");
}

function desktopProfilerRequestValidate(input: unknown): DesktopProfilerRequest {
    if (input === undefined) return {};
    if (!input || typeof input !== "object" || Array.isArray(input))
        throw new Error("The profiler request is invalid.");
    const durationMs = (input as { readonly durationMs?: unknown }).durationMs;
    if (durationMs === undefined) return {};
    if (
        typeof durationMs !== "number" ||
        !Number.isInteger(durationMs) ||
        durationMs < 1_000 ||
        durationMs > 10 * 60_000
    )
        throw new Error("The profiler duration must be between one second and ten minutes.");
    return { durationMs };
}

/** The one native folder chooser, shared by the renderer's request and first-run setup. */
async function directoryPickShow(owner: BrowserWindow | undefined): Promise<string | undefined> {
    const options: OpenDialogOptions = {
        buttonLabel: "Choose",
        properties: ["openDirectory", "createDirectory"],
        title: "Choose a Happy Agent working directory",
    };
    const result = owner
        ? await dialog.showOpenDialog(owner, options)
        : await dialog.showOpenDialog(options);
    return result.canceled ? undefined : result.filePaths[0];
}

/**
 * Which document is presenting Happy. It advances on every main-frame navigation
 * or reload, on a renderer that is lost or crashes, and on a window that is
 * replaced, so a `webContents` id — which survives all of those — is never the
 * whole answer to "is this still the reader who asked?".
 */
let presentationEpoch = 0;

function presentationAdvance(): void {
    presentationEpoch += 1;
}

/** The presenting document's identity: which renderer, and which of its lives. */
function presentationIdentity(): string {
    const window = windowLifecycle.get();
    const presenting = window && !window.isDestroyed() ? window.webContents.id : undefined;
    return `${presenting ?? "none"}:${presentationEpoch}`;
}

/**
 * Only the window that is actually presenting Happy right now may drive first-run
 * setup. Every one of these operations installs software, writes durable choices,
 * or opens a native picker, so a renderer that has been replaced — a reload, a
 * topology change, a window that lost its turn — must not be able to reach them
 * with a preload it still holds. Which step may run is checked separately and
 * authoritatively by first-run setup itself, against the stage it is on.
 */
function onboardingSenderRequire(sender: Electron.WebContents): void {
    const presenting = windowLifecycle.get();
    if (!presenting || presenting.isDestroyed() || presenting.webContents !== sender)
        throw new Error("First-run setup is not being presented by this window.");
}

async function browserProxyFailClosed(browserSession: Electron.Session): Promise<void> {
    await browserSession.setProxy({
        mode: "fixed_servers",
        proxyBypassRules: "<-loopback>",
        proxyRules: unavailableBrowserProxy,
    });
    await browserSession.closeAllConnections();
}

function browserProxySerial<T>(work: () => Promise<T>): Promise<T> {
    const next = browserProxyOperation.then(work, work);
    browserProxyOperation = next.then(
        () => undefined,
        () => undefined,
    );
    return next;
}

/** The open profile, marked as the one used last. */
function browserProxyUse(partition: string): HappyAgentBrowser | undefined {
    const browser = browserProxies.get(partition);
    if (browser) {
        browserProxies.delete(partition);
        browserProxies.set(partition, browser);
    }
    return browser;
}

/**
 * Makes room for one more profile by closing the one unused longest that shows
 * no page. Only its connection goes: what its sites stored stays, and opening
 * the profile again finds it.
 */
async function browserProxyRoomMake(): Promise<void> {
    if (browserProxies.size < 128) return;
    for (const [partition, browser] of browserProxies) {
        if (partition === HappyAgentBrowser.localPartition || browser.guests().length > 0) continue;
        browserProxies.delete(partition);
        browser.close();
        await browserProxyFailClosed(browser.session);
        return;
    }
    throw new Error("Too many workspace browser profiles are open.");
}

async function browserProxyApply(request: DesktopBrowserProfileRequest): Promise<string> {
    const { agent: _agent, ...network } = request;
    // Whether the network is this computer's own is settled before the profile
    // is chosen: a direct profile and a tunnelled one never share a partition.
    const direct = await runtime.browserNetworkDirect(request, AbortSignal.timeout(10_000));
    return browserProxySerial(async () => {
        const partition = HappyAgentBrowser.partition(network, direct);
        if (browserProxyUse(partition)) return partition;
        await browserProxyRoomMake();
        const browserSession = electronSession.fromPartition(partition, { cache: true });
        await browserSessionConfigure(browserSession);
        let candidate: HappyAgentBrowser | undefined;
        try {
            const windowSend = (send: (window: BrowserWindow) => void) =>
                appWindows().forEach(send);
            candidate = await HappyAgentBrowser.create(browserSession, network, runtime, {
                networkMissing: () =>
                    windowSend((window) =>
                        window.webContents.send(desktopIpc.browserNetworkMissing, {
                            partition,
                        } satisfies DesktopBrowserNetworkMissing),
                    ),
                // The agent's compute is away: every page on the network hears
                // it, so its tab closes until the compute is back.
                refused: (refusal, message) =>
                    windowSend((window) => {
                        for (const guest of browserProxies.get(partition)?.guests() ?? [])
                            window.webContents.send(desktopIpc.browserTunnelFailed, {
                                guestId: guest.id,
                                url: guest.getURL(),
                                message,
                                refusal,
                            } satisfies DesktopBrowserTunnelFailure);
                    }),
                direct,
            });
            browserProxies.set(partition, candidate);
            return partition;
        } catch (error) {
            candidate?.close();
            await browserProxyFailClosed(browserSession);
            throw error;
        }
    });
}

/**
 * Opens the person's own profile, which web links opened from Happy load in:
 * kept on disk, direct from this computer, and never any agent's network, so
 * a site signed in to once stays signed in.
 */
function browserLocalProfileOpen(): Promise<string> {
    return browserProxySerial(async () => {
        const partition = HappyAgentBrowser.localPartition;
        if (browserProxies.has(partition)) return partition;
        const browserSession = electronSession.fromPartition(partition, { cache: true });
        await browserSessionConfigure(browserSession);
        try {
            browserProxies.set(partition, await HappyAgentBrowser.local(browserSession));
            return partition;
        } catch (error) {
            await browserProxyFailClosed(browserSession);
            throw error;
        }
    });
}

/**
 * Forgets every cookie, sign-in, stored page and website permission of the
 * person's own profile. Pages open in it load again, so they show what the
 * sites now see.
 */
function browserLocalDataClear(): Promise<void> {
    return browserProxySerial(async () => {
        const browserSession = electronSession.fromPartition(HappyAgentBrowser.localPartition, {
            cache: true,
        });
        await browserSession.clearStorageData();
        await browserSession.clearAuthCache();
        await browserSession.clearCache();
        await browserPermissionsClear(browserSession);
        for (const guest of browserProxies.get(HappyAgentBrowser.localPartition)?.guests() ?? [])
            guest.reload();
    });
}

function browserWebUrl(candidate: string, allowBlank = false): string | undefined {
    if (allowBlank && candidate === "about:blank") return candidate;
    try {
        const parsed = new URL(candidate);
        return parsed.protocol === "http:" || parsed.protocol === "https:"
            ? parsed.href
            : undefined;
    } catch {
        return undefined;
    }
}

/** A guest's popup goes to the guest's own tab, which places it on its own network. */
function browserPopupPublish(window: BrowserWindow, candidate: string, guestId: number): void {
    const url = browserWebUrl(candidate);
    if (!url || window.isDestroyed() || window.webContents.isDestroyed()) return;
    window.webContents.send(desktopIpc.browserNetworkPopupRequested, {
        guestId,
        url,
    } satisfies DesktopBrowserPopup);
}

function browserOpenPublish(window: BrowserWindow, candidate: string): void {
    const url = browserWebUrl(candidate);
    if (!url || window.isDestroyed() || window.webContents.isDestroyed()) return;
    window.webContents.send(desktopIpc.browserOpenRequested, url);
}

/**
 * A Happy link the reader followed in a page the window shows goes to the
 * window, which opens it as the same link in a message would open. It is
 * never handed to the OS: the Happy mobile app may own the scheme here.
 */
function happyLinkOpenPublish(window: BrowserWindow, url: string): void {
    if (window.isDestroyed() || window.webContents.isDestroyed()) return;
    window.webContents.send(desktopIpc.happyLinkOpenRequested, url);
}

/**
 * A Happy Cloud invite link a page asked to follow, as the link the window
 * is handed for it, where this app shows invitations; nothing for any other
 * address, and nothing at all on a build without Happy Cloud, where the web
 * address is a web page like any other. See `happyInviteLinkUrl`.
 */
function inviteLinkOf(candidate: string): string | undefined {
    return happyCloud ? happyInviteLinkUrl(candidate) : undefined;
}

async function browserSessionConfigure(browserSession: Electron.Session): Promise<void> {
    // The browser names itself honestly, with Electron's and the app's tokens.
    // Google's sign-in refuses an embedded engine that claims to be Chrome but
    // lacks Chrome's own layer, and admits one that says what it is.
    browserSession.setUserAgent(app.userAgentFallback, app.getLocale());
    await browserProxyFailClosed(browserSession);

    await browserPermissionsInstall(
        browserSession,
        async ({ contents, origin, embeddingOrigin, description, remember }) => {
            const host = contents?.hostWebContents;
            const owner = host ? BrowserWindow.fromWebContents(host) : undefined;
            const options = {
                buttons: ["Don't Allow", "Allow"],
                cancelId: 0,
                defaultId: 0,
                detail: `${origin} wants to ${description}.${origin === embeddingOrigin ? "" : ` Embedded in ${embeddingOrigin}.`}${remember ? " Your choice is remembered for this browser profile." : ""}`,
                message: "Website permission",
                noLink: true,
                type: "question" as const,
            };
            const result = await (owner
                ? dialog.showMessageBox(owner, options)
                : dialog.showMessageBox(options));
            return result.response === 1;
        },
        (error) => console.error("Could not save website permission", error),
    );
}

function htmlPreviewSessionGet() {
    return electronSession.fromPartition(happyHtmlPreviewPartition, { cache: false });
}

/**
 * Points the preview profile at Happy's own HTML preview proxy and walls it off
 * from everything else.
 *
 * A workspace document runs its own scripts, and a page in a checkout may name
 * any address in the world — a tracker, an endpoint it was told to call, a
 * script from a CDN. Loopback is deliberately *not* bypassed, so every request
 * such a page makes, including the one for the document itself, arrives at the
 * preview proxy: it answers for the document's own folder and refuses the rest
 * of the internet. A preview therefore shows what the file contains, and can
 * neither call home nor reach anything Happy is signed in to.
 */
async function htmlPreviewSessionConfigure(): Promise<void> {
    const previewSession = htmlPreviewSessionGet();
    await previewSession.setProxy({
        mode: "fixed_servers",
        proxyBypassRules: "<-loopback>",
        proxyRules: htmlPreviewProxy
            ? `http://127.0.0.1:${String(htmlPreviewProxy.port)}`
            : unavailableBrowserProxy,
    });
    previewSession.setPermissionRequestHandler((_webContents, _permission, callback) =>
        callback(false),
    );
    previewSession.setPermissionCheckHandler(() => false);
    await previewSession.closeAllConnections();
}

function artifactSessionGet() {
    return electronSession.fromPartition(happyArtifactPartition, { cache: false });
}

/**
 * Linux's menu bar takes focus when Alt is released, even if it was pressed
 * with Shift held to switch keyboard layouts (electron/electron#55275). Such an
 * Alt skips the menu but still reaches the page. A layout switch renames its
 * `key`, so only `code` tells it is Alt.
 */
function menuBarAltShift(input: Electron.Input): boolean {
    return process.platform === "linux" && input.shift && /^Alt(Left|Right)$/.test(input.code);
}

/**
 * Starts serving HTML artifacts. Without its network proxy the partition still
 * serves the artifact's own files and simply has no route to the web.
 */
async function artifactSessionStart(): Promise<void> {
    const sites = artifactSitesCreate({
        codeModuleRead: () => readFile(join(dirname, "artifact-code", "code.js")),
        happyCloud: (connectionId) =>
            happyCloudArtifactClient(connectionId, serverSessions, artifactNetwork.pageFetch),
        taskLost: (hosts) => artifactSitesForget(artifactSessionGet(), artifactGuests, hosts),
    });
    artifactNetworkProxy = await artifactNetworkProxyCreate().catch(() => undefined);
    artifactGuests = new ArtifactGuests(sites);
    await artifactSessionConfigure(
        artifactSessionGet(),
        sites,
        artifactGuests,
        artifactNetworkProxy?.port,
    );
    artifactSites = sites;
}

/*
 * No page Happy hosts as a guest (artifacts, inline pages, browser tabs,
 * previews) may send WebRTC traffic that skips its proxy: Chromium would
 * otherwise send UDP straight from this machine, past every network rule
 * the guest's session has, and gather this machine's local addresses. The
 * app's own window keeps WebRTC for live voice.
 */
app.on("web-contents-created", (_event, contents) => {
    if (contents.getType() === "webview")
        contents.setWebRTCIPHandlingPolicy("disable_non_proxied_udp");
    else if (process.platform === "linux")
        contents.on("before-input-event", (_inputEvent, input) => {
            // Kept until the next press: the menu gets a key only after the page.
            if (input.type === "keyDown") contents.setIgnoreMenuShortcuts(menuBarAltShift(input));
        });
});

app.on("select-client-certificate", (event, webContents, _url, _list, callback) => {
    // An artifact page never presents one of this machine's certificates.
    if (webContents?.session !== artifactSessionGet()) return;
    event.preventDefault();
    callback();
});

app.on("login", (event, _webContents, _details, authInfo, callback) => {
    if (!authInfo.isProxy || authInfo.host !== "127.0.0.1") return;
    if (authInfo.port === artifactNetworkProxy?.port) {
        event.preventDefault();
        if (_webContents?.session === artifactSessionGet())
            callback(artifactNetworkProxy.username, artifactNetworkProxy.password);
        else callback();
        return;
    }
    // Only a guest in the owning workspace profile receives loopback proxy login.
    // The daemon's authentication stays behind this local network boundary.
    for (const browser of browserProxies.values()) {
        const proxy = browser.proxy;
        if (!proxy || authInfo.port !== proxy.port) continue;
        event.preventDefault();
        if (_webContents && browser.owns(_webContents)) callback(proxy.username, proxy.password);
        else callback();
        return;
    }
    if (authInfo.port === htmlPreviewProxy?.port) {
        event.preventDefault();
        callback(htmlPreviewProxy.username, htmlPreviewProxy.password);
    }
});

function browserGuestAttach(window: BrowserWindow): void {
    window.webContents.on("will-attach-webview", (event, webPreferences, params) => {
        // Developer tools are the window's. Only a live artifact's browser
        // pages, which its author inspects on purpose, keep their own.
        webPreferences.devTools = browserProxies.get(params.partition)?.artifact === true;
        if (params.partition === happyArtifactPartition) {
            if (!artifactSites || !artifactWebviewAdmitted(params, artifactSites)) {
                event.preventDefault();
                return;
            }
            artifactWebPreferencesEnforce(webPreferences);
            return;
        }
        const previewGuest = params.partition === happyHtmlPreviewPartition;
        const allowed = previewGuest
            ? htmlPreviewUrl(params.src) !== undefined
            : browserProxies.has(params.partition) && params.src === "about:blank";
        if (!allowed) {
            event.preventDefault();
            return;
        }
        // Guest pages never inherit a preload or Node privilege from the app.
        delete webPreferences.preload;
        webPreferences.contextIsolation = true;
        webPreferences.nodeIntegration = false;
        webPreferences.nodeIntegrationInSubFrames = false;
        webPreferences.nodeIntegrationInWorker = false;
        webPreferences.sandbox = true;
        webPreferences.webSecurity = true;
        webPreferences.allowRunningInsecureContent = false;
    });
    window.webContents.on("did-attach-webview", (_event, guest) => {
        const browsing = [...browserProxies.values()].some(
            (profile) => profile.session === guest.session,
        );
        guest.on("before-input-event", (inputEvent, input) => {
            const route = guestKeyRoute(input, process.platform, browsing ? "guest" : "window");
            // A focused browser tab keeps the core chords, and its Back and
            // Forward walk the tab rather than the window.
            guest.setIgnoreMenuShortcuts(route === "guest" || menuBarAltShift(input));
            if (route === "guest" && (input.key === "[" || input.key === "]")) {
                inputEvent.preventDefault();
                const history = guest.navigationHistory;
                if (input.type !== "keyDown") return;
                if (input.key === "[" && history.canGoBack()) history.goBack();
                if (input.key === "]" && history.canGoForward()) history.goForward();
                return;
            }
            if (route === "page" || route === "guest" || window.isDestroyed()) return;
            // Also keeps the menu from answering a chord the window now runs.
            if (route === "window") inputEvent.preventDefault();
            window.webContents.send(desktopIpc.guestKey, {
                altKey: input.alt,
                code: input.code,
                ctrlKey: input.control,
                isComposing: input.isComposing,
                key: input.key,
                location: input.location,
                metaKey: input.meta,
                repeat: input.isAutoRepeat,
                shiftKey: input.shift,
                type: input.type === "keyDown" ? "keydown" : "keyup",
            } satisfies DesktopGuestKeyEvent);
        });
        if (guest.session === artifactSessionGet()) {
            if (!artifactGuests) {
                guest.close();
                return;
            }
            artifactGuestAttach(
                guest,
                artifactGuests,
                (url) => {
                    // An invitation is the app's to show, not the browser's.
                    const invite = inviteLinkOf(url);
                    if (invite !== undefined) happyLinkOpenPublish(window, invite);
                    else void shell.openExternal(url);
                },
                (url) => happyLinkOpenPublish(window, url),
            );
            htmlPreviewLifecyclePublish(window, guest);
            return;
        }
        if (guest.session === htmlPreviewSessionGet()) {
            htmlPreviewGuestAttach(
                guest,
                (url) => browserOpenPublish(window, url),
                (url) => happyLinkOpenPublish(window, url),
            );
            htmlPreviewLifecyclePublish(window, guest);
            return;
        }
        const browser = [...browserProxies.values()].find(
            (profile) => profile.session === guest.session,
        );
        if (!browser) {
            guest.close();
            return;
        }
        browserPageAttach(window, browser, guest, guest.id);
        // Only the main process observes a guest's response code. The renderer
        // needs it to tell a served error page from a blank failed navigation.
        guest.on("did-navigate", (_navigation, url, status, statusText) => {
            if (window.isDestroyed()) return;
            window.webContents.send(desktopIpc.browserStatusChanged, {
                guestId: guest.id,
                url,
                status,
                statusText,
            } satisfies DesktopBrowserStatus);
        });
        // A refused tunnel reaches the page as one bare engine code. Show the
        // profile's most recent failure for the same address since this
        // navigation started.
        let navigationStartedAt = Date.now();
        guest.on("did-start-navigation", (navigation) => {
            if (navigation.isMainFrame && !navigation.isSameDocument)
                navigationStartedAt = Date.now();
        });
        guest.on("did-fail-load", (_failure, errorCode, _description, url, isMainFrame) => {
            if (!isMainFrame || errorCode !== -111 || window.isDestroyed()) return;
            const message = browser.proxy?.tunnelFailure(url, navigationStartedAt);
            if (!message) return;
            window.webContents.send(desktopIpc.browserTunnelFailed, {
                guestId: guest.id,
                url,
                message,
            } satisfies DesktopBrowserTunnelFailure);
        });
    });
}

/**
 * What every page of a browser profile shares, whether a tab or a window one
 * of its pages opened: the profile owns it, links stay on the web, and an
 * invitation goes to the app. `tabId` is the guest of the tab it came from,
 * where a link it opens in a new tab is placed.
 */
function browserPageAttach(
    window: BrowserWindow,
    browser: HappyAgentBrowser,
    page: Electron.WebContents,
    tabId: number,
): void {
    browser.register(page);
    page.setUserAgent(page.session.getUserAgent());
    // An invite link a page follows, opens, or is redirected to is never
    // loaded here: it goes to the window, which shows the invitation.
    const inviteTake = browserGuestInviteTake(page, inviteLinkOf, (url) =>
        happyLinkOpenPublish(window, url),
    );
    page.setWindowOpenHandler(({ url, disposition }) => {
        if (inviteTake(url) || !browser.popupAllowed(page, url)) return { action: "deny" };
        // A popup the page sized for itself, as a sign-in button opens, is a
        // window of its own, as in Chrome: it keeps its opener, so it can hand
        // the sign-in back and close. A link for a new tab becomes a tab.
        if (disposition === "new-window")
            return { action: "allow", overrideBrowserWindowOptions: browserPopupOptions(window) };
        browserPopupPublish(window, url, tabId);
        return { action: "deny" };
    });
    page.on("did-create-window", (popup) => {
        const contents = popup.webContents;
        // A window is not a webview, so the app-wide WebRTC rule misses it.
        contents.setWebRTCIPHandlingPolicy("disable_non_proxied_udp");
        // Its network may lead to another computer once its page is opened anew.
        if (browser.computerLink)
            page.once("destroyed", () => {
                if (!popup.isDestroyed()) popup.destroy();
            });
        browserPageAttach(window, browser, contents, tabId);
    });
    const navigationGuard = (event: Electron.Event, candidate: string) => {
        if (inviteTake(candidate) || !browserWebUrl(candidate, true)) event.preventDefault();
    };
    page.on("will-navigate", navigationGuard);
    page.on("will-redirect", navigationGuard);
}

/**
 * A browser page's popup window: in the page's own profile, which Chromium
 * keeps for an opened window, above the app's window and closed with it, and
 * with nothing of the app's, as a tab has nothing of it.
 */
function browserPopupOptions(window: BrowserWindow): Electron.BrowserWindowConstructorOptions {
    return {
        parent: window,
        show: !desktopWindowsHidden,
        autoHideMenuBar: true,
        backgroundColor: "#ffffff",
        webPreferences: {
            preload: undefined,
            contextIsolation: true,
            nodeIntegration: false,
            nodeIntegrationInSubFrames: false,
            nodeIntegrationInWorker: false,
            sandbox: true,
            webSecurity: true,
            allowRunningInsecureContent: false,
            webviewTag: false,
            devTools: false,
        },
    };
}

/**
 * Publishes the life of a preview guest's main-frame document as one ordered
 * stream, numbered by navigation.
 *
 * A preview reloads in place whenever the file behind it changes, so a guest
 * outlives many documents and its id says nothing about which one an event
 * belongs to. Only this process sees the whole sequence — the start, the
 * response code, the finish, the failure, the lost renderer — so it is the only
 * place that can put those in one order and stamp each with the navigation it
 * came from. The renderer then ignores anything older than the document it is
 * on, and cannot be told by a slow answer from a previous revision that the
 * page it is showing is broken.
 *
 * The counter is monotonic per guest and never restarts: a reload is a new
 * navigation, and the number only ever goes up while the guest exists.
 */
function htmlPreviewLifecyclePublish(window: BrowserWindow, guest: WebContents): void {
    let navigation = 0;
    const publish = (step: DesktopPreviewNavigationStep): void => {
        if (window.isDestroyed() || guest.isDestroyed()) return;
        window.webContents.send(desktopIpc.previewNavigationChanged, {
            guestId: guest.id,
            navigationId: navigation,
            ...step,
        } satisfies DesktopPreviewNavigation);
    };
    guest.on("did-start-navigation", (details) => {
        // A fragment or a history entry inside the same document is not a new
        // page, and the document on screen keeps whatever it already said.
        if (!details.isMainFrame || details.isSameDocument) return;
        navigation += 1;
        publish({ phase: "started", url: details.url });
    });
    guest.on("did-navigate", (_event, url, status, statusText) => {
        publish({ phase: "responded", url, status, statusText });
    });
    guest.on("did-finish-load", () => {
        publish({ phase: "loaded", url: guest.getURL() });
    });
    guest.on("did-fail-load", (_event, code, description, validatedURL, isMainFrame) => {
        // ERR_ABORTED is how Chromium reports a load this guest replaced or
        // stopped itself, which is the superseding navigation's business.
        if (!isMainFrame || code === -3) return;
        publish({ phase: "failed", url: validatedURL, code, description });
    });
    guest.on("render-process-gone", (_event, details) => {
        publish({ phase: "gone", url: guest.getURL(), reason: details.reason });
    });
}

function windowOptions(
    bounds: DesktopWindowBounds | undefined,
    webPreferences: BrowserWindowConstructorOptions["webPreferences"],
): BrowserWindowConstructorOptions {
    return {
        backgroundColor: windowBackgroundColor(),
        title: windowTitle,
        /* A golden-ratio window for a first launch; a saved size wins. */
        width: bounds?.width ?? 1280,
        height: bounds?.height ?? 792,
        ...(bounds ? { x: bounds.x, y: bounds.y } : {}),
        /* Happy's native desktop minimum (DESIGN.md); AppShell's own floor sits below it. */
        minWidth: 760,
        minHeight: 670,
        ...(applicationIconPath ? { icon: applicationIconPath } : {}),
        show: false,
        ...platformWindowChrome(),
        webPreferences,
    };
}

/**
 * Keeps the window wearing the name this build was given. Every page here
 * carries the same `<title>`, and Chromium hands it to the window on load, which
 * would put one identical name on every checkout's window — exactly the
 * confusion this title exists to prevent.
 *
 * Refusing the page's title is not enough on its own: the name is also applied
 * around navigation, when no title event is emitted to refuse. So the window is
 * renamed again at each point a load can have overwritten it, which is cheap and
 * leaves no ordering to get wrong.
 */
function windowTitleHold(window: BrowserWindow): void {
    const hold = () => {
        if (!window.isDestroyed()) window.setTitle(windowTitle);
    };
    window.on("page-title-updated", (event) => {
        event.preventDefault();
        hold();
    });
    window.webContents.on("did-finish-load", hold);
    window.webContents.on("did-navigate", hold);
    window.webContents.on("did-navigate-in-page", hold);
    hold();
}

function windowGeometryRemember(window: BrowserWindow, store: DesktopWindowStateStore): void {
    const remember = () => {
        if (!window.isDestroyed()) store.remember(window.getNormalBounds());
    };
    window.on("move", remember);
    window.on("resize", remember);
    remember();
}

function keepAwakeRelease(): void {
    if (keepAwakeBlocker === undefined) return;
    powerSaveBlocker.stop(keepAwakeBlocker);
    keepAwakeBlocker = undefined;
}

/**
 * Follows the main window's document for what belongs to whoever presents
 * Happy: first-run setup, the profiler, and the Dock's mark.
 */
function windowPresentationFollow(window: BrowserWindow): void {
    const ownerId = window.webContents.id;
    // A document is not a window. The same `webContents` survives a reload and a
    // main-frame navigation, so setup's idea of who it is working for advances
    // with the document rather than with the window: work started by the page
    // that was here a moment ago is not owed to the page that replaced it.
    window.webContents.on("did-start-navigation", (details) => {
        if (!details.isMainFrame) return;
        if (!details.isSameDocument) desktopProfilerController?.navigationStarted();
        presentationAdvance();
    });
    presentationAdvance();
    const cleanup = () => {
        presentationAdvance();
        desktopProfilerController?.refresh();
        // The mark on the Dock belongs to the window that reported it. This one
        // is going away — reloaded, gone, or replaced — so it takes its own mark
        // with it, unless another window is already presenting and has set its
        // own; wiping that would leave the icon lying about the live window.
        const presenting = windowLifecycle.get();
        if (!presenting || presenting.webContents.id === ownerId) {
            dockBadgeClear();
            // Nobody is left to say an agent has finished. A choice to always
            // stay awake needs no window, and the next one says its own.
            if (desktopConfigStore.get().keepAwake !== "on") keepAwakeRelease();
        }
    };
    window.webContents.on("render-process-gone", cleanup);
    window.webContents.on("destroyed", cleanup);
    window.webContents.on("did-start-navigation", (_event, _url, isInPlace, isMainFrame) => {
        if (isMainFrame && !isInPlace) cleanup();
    });
}

/** The app's own address `base`, asked to show one conversation alone. */
function chatWindowAddress(base: string, chat: ChatWindowSubject): string {
    const url = new URL(base);
    url.searchParams.set(chatWindowView.key, chatWindowView.value);
    url.searchParams.set(chatWindowView.path, chat.path);
    return url.toString();
}

/**
 * A window showing the app: the main one, or with `chat` one that shows a
 * single conversation. Both are the same document under the same rules; the
 * chat is only part of the address, which the renderer reads.
 */
function localWindowCreate(bounds?: DesktopWindowBounds, chat?: ChatWindowSubject) {
    const hostedOrigin =
        desktopFlavor.kind === "local-web" ? desktopFlavor.rendererOrigin : undefined;
    const developmentUrl = hostedOrigin ? undefined : process.env.VITE_DEV_SERVER_URL;
    const rendererPath = join(dirname, "renderer", "index.html");
    const hostedUrl = hostedOrigin ? `${hostedOrigin}/?desktop=1&mode=local` : undefined;
    const appUrl = hostedUrl ?? developmentUrl ?? pathToFileURL(rendererPath).toString();
    const rendererUrl = chat ? chatWindowAddress(appUrl, chat) : appUrl;
    const liveWindowId = randomUUID();
    const window = new BrowserWindow({
        ...windowOptions(bounds, {
            // The build a window runs is fixed for its whole life, so the preload
            // is handed it as a launch argument rather than made to ask for it:
            // the shell can then render its identity in the first frame.
            additionalArguments: [
                `${liveWindowArgument}${liveWindowId}`,
                `${appVersionArgument}${app.getVersion()}`,
                `${installIdArgument}${installId}`,
                ...(buildIdentity
                    ? [`${buildIdentityArgument}${JSON.stringify(buildIdentity)}`]
                    : []),
                ...(desktopDebugEnabled ? [debugMetricsArgument] : []),
                ...(happyCloud ? [happyCloudArgument] : []),
                ...(desktopDoNotTrack ? [doNotTrackArgument] : []),
            ],
            contextIsolation: true,
            nodeIntegration: false,
            preload: join(dirname, "preload.cjs"),
            sandbox: true,
            webviewTag: true,
            // Each Happy Agent connection holds an update stream open on
            // happy-agent, and Chromium gives one host six sockets.
            // ignore-connections-limit lifts that for this window's requests,
            // but not for the CORS preflights in front of them, so six
            // connections left every preflighted request waiting for another to
            // free a socket: seconds after a click, minutes when idle. Without
            // web security there are no preflights. That holds for every origin
            // in this window, not just happy-agent; guests keep web security
            // (will-attach-webview), and insecure content stays blocked.
            webSecurity: false,
            allowRunningInsecureContent: false,
        }),
    });
    happyAgentRendererSession?.windowRegister(
        window.webContents,
        rendererUrl,
        developmentUrl !== undefined || hostedOrigin !== undefined,
        false,
        liveWindowId,
    );
    window.webContents.on("render-process-gone", (_event, details) =>
        processGone("renderer", details, window.webContents),
    );
    if (!chat) {
        logsEnabled = false;
        reportingVersion = undefined;
        pendingCrash = undefined;
    }
    window.webContents.on("did-fail-load", (_event, code, _description, _url, mainFrame) => {
        if (mainFrame && code !== -3) desktopLog({ event: "load-failed", code });
    });
    window.webContents.on("unresponsive", () => desktopLog({ event: "unresponsive" }));
    window.webContents.on("responsive", () => desktopLog({ event: "responsive" }));
    if (desktopDebugEnabled) {
        desktopDebugLog(`renderer window created; loading ${rendererUrl}`);
        window.webContents.on("dom-ready", () =>
            desktopDebugLog(`renderer DOM ready: ${window.webContents.getURL()}`),
        );
        window.webContents.on("did-finish-load", () =>
            desktopDebugLog(`renderer finished loading: ${window.webContents.getURL()}`),
        );
        window.webContents.on(
            "did-fail-load",
            (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
                if (isMainFrame)
                    desktopDebugError(
                        `renderer failed to load ${validatedURL} (${errorCode} ${errorDescription})`,
                    );
            },
        );
        // Renderer output is intentionally mirrored only in explicit local
        // debug mode; it may contain URLs or other development-only details.
        window.webContents.on("console-message", (details) =>
            desktopDebugLog(
                `renderer console level=${details.level}: ${details.message} (${details.sourceId}:${details.lineNumber})`,
            ),
        );
        window.webContents.on("render-process-gone", (_event, details) =>
            desktopDebugError(
                `renderer process exited (${details.reason}, code ${details.exitCode})`,
            ),
        );
        window.webContents.on("unresponsive", () =>
            desktopDebugError("renderer became unresponsive"),
        );
        window.webContents.on("responsive", () => desktopDebugLog("renderer responsive again"));
    }
    // A chat window wears its page's title, which is the conversation's name.
    if (!chat) windowTitleHold(window);
    windowGeometryRemember(window, chat ? chatWindowStateStore : desktopWindowStateStore);
    // Where a plain click on a web link goes is the reader's choice, read here
    // because this is the one door every such click passes through — a message,
    // a sidebar link, an MCP app asking for one. A link's own menu bypasses it
    // by naming its destination outright.
    window.webContents.setWindowOpenHandler(({ url }) => {
        // An invitation is shown by the app, whatever the reader chose for web links.
        const invite = inviteLinkOf(url);
        if (invite !== undefined) {
            happyLinkOpenPublish(window, invite);
            return { action: "deny" };
        }
        const web = browserWebUrl(url);
        if (web !== undefined) {
            if (desktopConfigStore.get().linkOpen === "browser") void shell.openExternal(web);
            else browserOpenPublish(window, web);
        } else if (url.startsWith("mailto:")) void shell.openExternal(url);
        return { action: "deny" };
    });
    browserGuestAttach(window);
    const preventUntrustedNavigation = (event: Electron.Event, url: string) => {
        const allowed = hostedOrigin
            ? localWebNavigationAllowed(url, hostedOrigin)
            : rendererNavigationAllowed(url, rendererUrl, developmentUrl !== undefined);
        if (!allowed) event.preventDefault();
    };
    window.webContents.on("will-navigate", preventUntrustedNavigation);
    window.webContents.on("will-redirect", preventUntrustedNavigation);
    if (!chat) windowPresentationFollow(window);
    // macOS full screen hides the traffic lights without changing anything the
    // renderer can query, so the window tells it directly and the shell drops the
    // lane it reserves for them.
    const windowStatePublish = () => {
        if (window.isDestroyed() || window.webContents.isDestroyed()) return;
        window.webContents.send(desktopIpc.windowStateChanged, {
            fullScreen: window.isFullScreen(),
        });
    };
    window.on("enter-full-screen", windowStatePublish);
    window.on("leave-full-screen", windowStatePublish);
    // Back and Forward. The window owns its stack, so only a direction travels;
    // where it lands is the renderer's to decide.
    const navigationStepPublish = (direction: "back" | "forward") => {
        if (window.isDestroyed() || window.webContents.isDestroyed()) return;
        window.webContents.send(desktopIpc.navigationStep, {
            direction,
        } satisfies DesktopNavigationStep);
    };
    // The mouse's side buttons on Windows and Linux; macOS delivers the same
    // buttons to the renderer as pointer buttons, and they are read there.
    window.on("app-command", (_event, command) => {
        if (command === "browser-backward") navigationStepPublish("back");
        if (command === "browser-forward") navigationStepPublish("forward");
    });
    // macOS two-finger swipe, delivered only while its system preference is on.
    window.on("swipe", (_event, direction) => {
        if (direction === "right") navigationStepPublish("back");
        if (direction === "left") navigationStepPublish("forward");
    });
    return {
        load: () => {
            const load =
                hostedUrl || developmentUrl || chat
                    ? window.loadURL(rendererUrl)
                    : window.loadFile(rendererPath);
            return load.catch((error) => {
                desktopDebugError("renderer load promise rejected", error);
                throw error;
            });
        },
        window,
    };
}

/**
 * Every Happy Agent proxy this process is currently running. A file may be shown in a
 * window of its own only if its address is on one of them, which is what keeps a
 * privileged window pointed at this machine's own Happy Agents and nothing else.
 */
function mediaPreviewBases(): readonly (string | undefined)[] {
    const snapshot = runtime.get();
    return [
        snapshot.phase === "ready" && snapshot.activeTarget.authentication === "happyAgent"
            ? snapshot.activeTarget.happyAgentHttpUrl
            : undefined,
    ];
}

/**
 * Keeps the preview window named after the file rather than after the bundle.
 * Every page in this build carries the same `<title>`, which Chromium would
 * otherwise hand to the window and put one generic name on a window whose whole
 * job is to say which file it is showing.
 */
function mediaPreviewNameHold(window: BrowserWindow): void {
    const hold = () => {
        if (window.isDestroyed()) return;
        window.setTitle(
            mediaPreviewSubject ? mediaPreviewTitle(mediaPreviewSubject.path) : windowTitle,
        );
    };
    window.on("page-title-updated", (event) => {
        event.preventDefault();
        hold();
    });
    window.webContents.on("did-finish-load", hold);
    window.webContents.on("did-navigate", hold);
    hold();
}

/**
 * The window one file is shown in, outside the application window.
 *
 * It is the same renderer document, loaded with the view it should mount, so it
 * inherits the page's Content-Security-Policy, context isolation, and sandbox
 * rather than being a second, laxer boundary. It is launched with the argument
 * that makes the preload hand it the preview bridge instead of the
 * application's, so it can ask this process for the file, close itself, and
 * nothing else. It hosts no plugin bundle and no browser guest, opens no window,
 * and cannot leave the one document it was opened with.
 */
function mediaPreviewWindowCreate(): BrowserWindow {
    const hostedOrigin =
        desktopFlavor.kind === "local-web" ? desktopFlavor.rendererOrigin : undefined;
    const developmentUrl = hostedOrigin ? undefined : process.env.VITE_DEV_SERVER_URL;
    const rendererPath = join(dirname, "renderer", "index.html");
    const address = (base: string): string => {
        const url = new URL(base);
        url.searchParams.set(mediaPreviewView.key, mediaPreviewView.value);
        return url.toString();
    };
    const rendererUrl = hostedOrigin
        ? address(`${hostedOrigin}/?desktop=1&mode=local`)
        : developmentUrl
          ? address(developmentUrl)
          : address(pathToFileURL(rendererPath).toString());
    const window = new BrowserWindow({
        backgroundColor: windowBackgroundColor(),
        title: windowTitle,
        width: 1100,
        height: 760,
        minWidth: 480,
        minHeight: 360,
        ...(applicationIconPath ? { icon: applicationIconPath } : {}),
        show: false,
        webPreferences: {
            additionalArguments: [mediaPreviewArgument],
            contextIsolation: true,
            nodeIntegration: false,
            preload: join(dirname, "preload.cjs"),
            sandbox: true,
        },
    });
    mediaPreviewNameHold(window);
    happyAgentRendererSession?.windowRegister(
        window.webContents,
        rendererUrl,
        developmentUrl !== undefined || hostedOrigin !== undefined,
        true,
    );
    // A preview window opens no windows and goes nowhere: a link inside it
    // would be a link inside a picture or a recording, which does not exist.
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    const stay = (event: Electron.Event, candidate: string) => {
        if (!mediaPreviewNavigationAllowed(candidate, rendererUrl)) event.preventDefault();
    };
    window.webContents.on("will-navigate", stay);
    window.webContents.on("will-redirect", stay);
    window.once("ready-to-show", () => {
        if (window.isDestroyed()) return;
        // Maximized rather than macOS full screen: full screen would take the
        // file to a Space of its own and hide the window it was opened from,
        // which is the opposite of looking at a file beside the work it belongs to.
        window.maximize();
        window.show();
    });
    window.on("closed", () => {
        if (mediaPreviewWindow === window) {
            mediaPreviewWindow = undefined;
            mediaPreviewSubject = undefined;
        }
    });
    // A window that never loaded is not a window showing a file. It is
    // retired rather than shown empty, so the next open builds a live one instead
    // of reusing a blank frame that would answer nothing it is sent.
    const failed = () => {
        if (mediaPreviewWindow === window) {
            mediaPreviewWindow = undefined;
            mediaPreviewSubject = undefined;
        }
        if (!window.isDestroyed()) window.destroy();
    };
    window.webContents.on("did-fail-load", (_event, code, _description, _url, isMainFrame) => {
        // Only the document failing counts, and only when it failed rather than
        // was superseded: an aborted load (-3) is a load that was replaced.
        if (isMainFrame && code !== -3) failed();
    });
    // A renderer that died leaves a frame that can still be raised and sent
    // files, and would answer none of them. It retires on the same path as a
    // document that never arrived.
    window.webContents.on("render-process-gone", failed);
    void window.loadURL(rendererUrl).catch(failed);
    return window;
}

/** Points the preview window at `preview`, opening it the first time. */
function mediaPreviewShow(preview: DesktopMediaPreview): void {
    mediaPreviewSubject = preview;
    const existing = mediaPreviewWindow;
    if (existing && !existing.isDestroyed()) {
        existing.setTitle(mediaPreviewTitle(preview.path));
        if (!existing.webContents.isDestroyed())
            existing.webContents.send(desktopIpc.mediaPreviewChanged, preview);
        if (existing.isMinimized()) existing.restore();
        existing.show();
        existing.focus();
        return;
    }
    mediaPreviewWindow = mediaPreviewWindowCreate();
}

/**
 * Retires the preview window once the address behind it can no longer be served.
 * The file is addressed on a Happy Agent proxy, so a Happy Agent that goes away takes the
 * window with it rather than leaving a frame around a request that will now fail.
 */
function mediaPreviewRevalidate(): void {
    const window = mediaPreviewWindow;
    if (!window || window.isDestroyed()) return;
    const subject = mediaPreviewSubject;
    if (subject && mediaPreviewAddressAllowed(subject.url, mediaPreviewBases())) return;
    mediaPreviewSubject = undefined;
    mediaPreviewWindow = undefined;
    window.destroy();
}

function windowRaise(window: BrowserWindow): void {
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
}

/** Raises the window a conversation already has, or opens one onto it. */
function chatWindowShow(chat: ChatWindowSubject): void {
    const existing = chatWindows.get(chat.key);
    if (existing && !existing.isDestroyed()) {
        windowRaise(existing);
        return;
    }
    const main = windowLifecycle.get();
    const { load, window } = localWindowCreate(
        chatWindowBounds(
            chatWindowStateStore.restore(screen.getAllDisplays(), screen.getPrimaryDisplay()),
            main ? screen.getDisplayMatching(main.getBounds()) : screen.getPrimaryDisplay(),
            [...chatWindows.values()]
                .filter((other) => !other.isDestroyed())
                .map((other) => other.getNormalBounds()),
        ),
        chat,
    );
    chatWindows.set(chat.key, window);
    window.once("ready-to-show", () => window.show());
    window.on("closed", () => {
        if (chatWindows.get(chat.key) === window) chatWindows.delete(chat.key);
    });
    // One whose page never came, or died, is retired, so asking again opens a
    // live one instead of raising a blank frame.
    const failed = () => {
        if (!window.isDestroyed()) window.destroy();
    };
    window.webContents.on("render-process-gone", failed);
    void load().catch(failed);
}

function windowSynchronize(snapshot: ReturnType<DesktopRuntime["get"]>): BrowserWindow {
    const restoredBounds = desktopWindowStateStore.restore(
        screen.getAllDisplays(),
        screen.getPrimaryDisplay(),
    );
    if (desktopFlavor.kind === "local-web")
        return windowLifecycle.synchronize("local-web", (bounds) =>
            localWindowCreate(bounds ?? restoredBounds),
        );
    return windowLifecycle.synchronize(desktopWindowTarget(snapshot).key, (bounds) =>
        localWindowCreate(bounds ?? restoredBounds),
    );
}

/*
 * View reloads the focused native window, or Happy's tracked window if none
 * has focus. An embedded page is never the target, even when it has focus.
 */
function windowReload(mode: "normal" | "ignoreCache"): void {
    const window = BrowserWindow.getFocusedWindow() ?? windowLifecycle.get();
    if (!window || window.isDestroyed()) return;
    const contents = window.webContents;
    if (contents.isDestroyed()) return;
    if (mode === "ignoreCache") contents.reloadIgnoringCache();
    else contents.reload();
}

/*
 * One zoom step, and the report that goes with it.
 *
 * The factor is read back after the level is set rather than predicted from it,
 * so a step the engine refused at its own floor or ceiling reports where the
 * window actually ended up. The report is sent unconditionally, including when
 * the level did not move: ⌘0 at 100% and ⌘− against the floor are exactly the
 * two moments the reader needs telling that the command was heard.
 */
function zoomStep(next: (level: number) => number): void {
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    if (!window) return;
    const contents = window.webContents;
    contents.zoomLevel = next(contents.zoomLevel);
    contents.send(desktopIpc.zoomChanged, Math.round(contents.zoomFactor * 100));
}

/*
 * The window's own developer tools, never a page it embeds. The role would
 * toggle whichever contents has focus, and that is a guest's as soon as one is
 * clicked: an artifact, a preview, or a browser tab.
 */
function developerToolsToggle(): void {
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    if (!window) return;
    const contents = window.webContents;
    if (contents.isDevToolsOpened()) contents.closeDevTools();
    else contents.openDevTools();
}

/*
 * The View menu, stated rather than taken from `role: "viewMenu"`. The roles
 * zoom the window without telling it, and a window that cannot hear its own
 * zoom cannot show what it is now at. The items and their accelerators are the
 * roles' own, including the half-level step.
 */
const viewMenu: MenuItemConstructorOptions = {
    label: "View",
    submenu: [
        { label: "Reload", accelerator: "CmdOrCtrl+R", click: () => windowReload("normal") },
        {
            label: "Force Reload",
            accelerator: "CmdOrCtrl+Shift+R",
            click: () => windowReload("ignoreCache"),
        },
        {
            label: "Toggle Developer Tools",
            accelerator: process.platform === "darwin" ? "Alt+Command+I" : "Ctrl+Shift+I",
            click: developerToolsToggle,
        },
        { type: "separator" },
        { label: "Actual Size", accelerator: "CmdOrCtrl+0", click: () => zoomStep(() => 0) },
        {
            label: "Zoom In",
            accelerator: "CmdOrCtrl+Plus",
            click: () => zoomStep((level) => level + 0.5),
        },
        /* The key actually under the finger. "Plus" is the shifted name of it,
           and it is the one the menu prints, but nobody holds shift to zoom;
           taking the menu on ourselves means owning both spellings, where the
           role had the platform's own. Hidden, so the menu still reads ⌘+. */
        {
            label: "Zoom In",
            accelerator: "CmdOrCtrl+=",
            click: () => zoomStep((level) => level + 0.5),
            visible: false,
        },
        {
            label: "Zoom Out",
            accelerator: "CmdOrCtrl+-",
            click: () => zoomStep((level) => level - 0.5),
        },
        { type: "separator" },
        /* Full screen answers to Command-Shift-N on macOS, where the menu shows
           it. The role's own Control-Command-F stays on a hidden twin, as the
           zoom key does above. Elsewhere the role keeps its F11. */
        ...(process.platform === "darwin"
            ? ([
                  { role: "togglefullscreen", accelerator: "Command+Shift+N" },
                  { role: "togglefullscreen", accelerator: "Control+Command+F", visible: false },
              ] satisfies MenuItemConstructorOptions[])
            : [{ role: "togglefullscreen" } satisfies MenuItemConstructorOptions]),
    ],
};

function applicationMenuInstall(snapshot: ReturnType<DesktopRuntime["get"]>): void {
    const targets = desktopInstanceMenuTargets(snapshot);
    const instances: MenuItemConstructorOptions[] = targets.map((target) => ({
        label: target.label,
        type: "checkbox",
        checked: target.active,
        click: () => void runtime.topologySelect(target.id).catch(() => undefined),
    }));
    if (instances.length === 0) instances.push({ label: "No saved instances", enabled: false });
    instances.push(
        { type: "separator" },
        {
            label: "Choose or Add Instance…",
            accelerator: "CmdOrCtrl+Shift+I",
            click: () => void runtime.reset().catch(() => undefined),
        },
    );
    const navigationStepSend = (direction: "back" | "forward"): void => {
        const focused = BrowserWindow.getFocusedWindow();
        if (!focused || focused.webContents.isDestroyed()) return;
        focused.webContents.send(desktopIpc.navigationStep, {
            direction,
        } satisfies DesktopNavigationStep);
    };
    const computers = supervisorHost.get().links.map(({ connectionId }) => {
        const name = computerServerName(connectionId);
        return {
            label: `${process.platform === "darwin" ? name : name.replaceAll("&", "&&")}…`,
            click: () =>
                void supervisorHost
                    .review(connectionId)
                    .catch(() => console.error("Happy couldn't reset computer access.")),
        };
    });
    const permissions: MenuItemConstructorOptions = {
        label: "Computer access",
        submenu: computers.length ? computers : [{ label: "No connected servers", enabled: false }],
    };
    const template: MenuItemConstructorOptions[] = [
        process.platform === "darwin"
            ? {
                  // macOS reads the bold first menu from this label. Left to the
                  // default it is the running binary's name — "Electron" in any
                  // build that is not packaged — which names the toolkit rather
                  // than the app.
                  label: applicationName,
                  role: "appMenu",
                  submenu: [
                      { role: "about" },
                      permissions,
                      { type: "separator" },
                      { role: "services" },
                      { type: "separator" },
                      { role: "hide" },
                      { role: "hideOthers" },
                      { role: "unhide" },
                      { type: "separator" },
                      { role: "quit" },
                  ],
              }
            : {
                  // The services/hide roles above exist only on macOS; other
                  // platforms put quit under an ordinary first menu.
                  label: applicationName,
                  submenu: [
                      { role: "about" },
                      permissions,
                      { type: "separator" },
                      { role: "quit" },
                  ],
              },
        ...(desktopFlavor.kind === "local-web"
            ? []
            : [{ label: "Instances", submenu: instances } as MenuItemConstructorOptions]),
        { role: "editMenu" },
        viewMenu,
        {
            // The two items every browser puts here, on the same keys. They
            // carry a direction to the focused window, which alone knows where
            // going back lands.
            label: "History",
            submenu: [
                {
                    label: "Back",
                    accelerator: "CmdOrCtrl+[",
                    click: () => navigationStepSend("back"),
                },
                {
                    label: "Forward",
                    accelerator: "CmdOrCtrl+]",
                    click: () => navigationStepSend("forward"),
                },
            ],
        },
        { role: "windowMenu" },
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

void app
    .whenReady()
    .then(async () => {
        if (process.platform !== "darwin") {
            try {
                const closeQuit = await desktopQuitListen(
                    happyAgentDaemonPathsResolve().tokenPath,
                    () => app.quit(),
                );
                app.once("will-quit", closeQuit);
            } catch (error) {
                console.error("Happy Desktop quit control could not start:", error);
            }
        }
        if (!desktopWindowsHidden && !app.isPackaged && applicationIconPath)
            app.dock?.setIcon(applicationIconPath);
        // A hosted local renderer and the Vite development renderer both call
        // the loopback proxy cross-origin. Only their exact, build-owned origin
        // receives CORS access.
        const rendererOrigin =
            desktopFlavor.kind === "local-web"
                ? desktopFlavor.rendererOrigin
                : developmentRendererOrigin;
        happyAgentRendererSession = await happyAgentRendererSessionCreate(
            electronSession.defaultSession,
            () =>
                utilityProcess.fork(
                    join(import.meta.dirname, "happyAgentRendererUtility.js"),
                    [
                        ...(desktopDebugEnabled ? ["--happy-agent-transport-debug"] : []),
                        ...(rendererOrigin
                            ? [`${rendererUtilityOriginArgument}${rendererOrigin}`]
                            : []),
                    ],
                    { serviceName: "Happy Agent HTTP transport", stdio: "pipe" },
                ),
            desktopDebugEnabled ? desktopDebugLog : undefined,
            serverSessions,
            // Happy Cloud's sites need no Happy Agent, only the artifact
            // partition and the person's sign-in, both held here.
            async (connectionId, site) => {
                const sites = artifactSites?.register();
                if (!sites)
                    throw new ArtifactSiteError(501, "This desktop cannot run a vault app.");
                if (site.kind === "task-artifact")
                    return await sites.openTaskArtifact(site.agentId, site.version, connectionId);
                return site.kind === "artifact"
                    ? await sites.open(site.artifactId, site.version, connectionId)
                    : await sites.openVaultApp(
                          site.surfaceId,
                          site.fileId,
                          site.version,
                          connectionId,
                      );
            },
            cloudNetwork.resolveProxy,
        );
        htmlPreviewProxy = await htmlPreviewProxyCreate();
        await htmlPreviewSessionConfigure();
        // An artifact the host cannot serve is still shown as a static preview,
        // so this can never be what keeps the window from opening.
        await artifactSessionStart().catch((error: unknown) =>
            desktopDebugError("HTML artifacts will be shown as static previews", error),
        );
        const desktopRoot = join(app.getPath("userData"), "desktop");
        desktopWindowStateStore = await DesktopWindowStateStore.create(
            join(desktopRoot, "window-state.json"),
        );
        chatWindowStateStore = await DesktopWindowStateStore.create(
            join(desktopRoot, "chat-window-state.json"),
        );
        desktopConfigStore = await DesktopConfigStore.create(desktopConfigPath(), (message) =>
            desktopDebugError(message),
        );
        // Nightly is the preview distribution: until the person chooses, it
        // follows Desktop and Happy Agent previews, so first-run setup already
        // downloads a preview agent. config.json is shared with the standard
        // app, so the default is applied here and never written to disk.
        const desktopConfigResolved = (config: DesktopConfig): DesktopConfig =>
            desktopFlavor.kind === "local-web" && config.previewUpdatesEnabled === undefined
                ? { ...config, previewUpdatesEnabled: true }
                : config;
        // Apply the remembered source before the first window is created, so
        // its native background and Chromium guests start in the chosen theme.
        appearanceApply(desktopConfigStore.get().appearance);
        nativeTheme.on("updated", windowAppearanceApply);
        desktopConfigStore.subscribe((config) => {
            appearanceApply(config.appearance);
            for (const window of BrowserWindow.getAllWindows())
                if (!window.isDestroyed())
                    window.webContents.send(
                        desktopIpc.desktopConfigChanged,
                        desktopConfigResolved(config),
                    );
        });
        app.once("will-quit", () => desktopConfigStore.close());
        const launchEnvironment = await localRuntimeProbe().then(
            (probe) => probe.environment,
            () => process.env,
        );
        const managedDaemon = !(
            launchEnvironment.HAPPY_AGENT_SERVER_SOCKET_PATH?.trim() &&
            launchEnvironment.HAPPY_AGENT_SERVER_TOKEN_PATH?.trim()
        );
        // Every daemon Happy starts takes its environment from here, so a
        // daemon never sets the Windows sandbox up before the person agreed to it.
        const windowsSandbox = new WindowsSandbox({
            applicable: process.platform === "win32" && managedDaemon,
            environment: launchEnvironment,
            selectedBinary: () => daemonController.selectedBinary(),
            skipped: () => desktopConfigStore.get().windowsSandbox === "skipped",
            // Going on without the sandbox is Full access only: new
            // conversations start there, and Auto is no longer offered.
            skipSave: () => {
                const current = desktopConfigStore.get();
                return desktopConfigStore.update(current, {
                    ...current,
                    defaultPermissionMode: "full_access",
                    windowsSandbox: "skipped",
                });
            },
        });
        daemonController = await DesktopDaemonController.create({
            channel:
                desktopConfigResolved(desktopConfigStore.get()).previewUpdatesEnabled === true
                    ? "preview"
                    : "stable",
            environment: launchEnvironment,
            launchEnvironment: () => windowsSandbox.launchEnvironment(),
            managed: managedDaemon,
        });
        // A newly selected release is asked again: it may set up a newer sandbox.
        let sandboxCheckedVersion = daemonController.get().installedVersion;
        void windowsSandbox.check();
        daemonController.subscribe((snapshot) => {
            if (snapshot.installedVersion === sandboxCheckedVersion) return;
            sandboxCheckedVersion = snapshot.installedVersion;
            void windowsSandbox.check();
        });
        daemonController.subscribe((snapshot) => {
            const window = windowLifecycle.get();
            if (window && !window.isDestroyed())
                window.webContents.send(desktopIpc.daemonChanged, snapshot);
        });
        // A `happy-agent reload` run outside the app is told on the same card.
        daemonController.reloadWatch();
        const connector = localHappyAgentConnectorCreate({
            // Terminals, tunnels and health reads main opens to a team server
            // carry its sign-in, as the window's own requests do.
            clientCreate: (input) => new HappyAgentDaemonClient(input, serverSessions),
            daemonBinary: daemonController,
            debug: desktopDebugLog,
            environment: launchEnvironment,
        });
        runtime = await DesktopRuntime.create(
            {
                root: desktopRoot,
            },
            {
                localHappyAgentConnector: connector,
                ...(happyAgentRendererSession
                    ? { rendererProxy: happyAgentRendererSession.proxy }
                    : {}),
                ...(rendererOrigin ? { rendererOrigin } : {}),
                ...(htmlPreviewProxy ? { htmlPreview: htmlPreviewProxy } : {}),
                ...(artifactSites ? { artifactSite: artifactSites } : {}),
                deviceBridges,
                // Happy Cloud servers' pages need no Happy Agent, only the
                // person's sign-in, which stays here.
                ...(happyCloud
                    ? {
                          happyCloudBrowser: happyCloudBrowserCreate({
                              remote: serverSessions,
                              fetch: cloudFetch,
                              resolveProxy: cloudNetwork.resolveProxy,
                          }),
                      }
                    : {}),
                ...(desktopDebugEnabled ? { debug: desktopDebugLog } : {}),
            },
        );
        const debugController = new DesktopDebugController({
            changed: desktopDebugPublish,
            daemon: () => {
                const snapshot = runtime.get();
                if (snapshot.phase !== "ready" || snapshot.mode !== "local") return undefined;
                const connectionId = snapshot.connectionId;
                return {
                    connectionId,
                    startInspector: () => runtime.localInspectorStart(connectionId),
                    stopInspector: () => runtime.localInspectorStop(connectionId),
                };
            },
            renderer: () => {
                const window = windowLifecycle.get();
                return window && !window.isDestroyed() ? window.webContents : undefined;
            },
        });
        desktopDebugController = debugController;
        if (desktopDebugEnabled) {
            // The main inspector was opened before app readiness so a failure
            // during runtime initialization is still attachable. This call
            // records that existing endpoint in the controller as well.
            void debugController.start("main").then((debugSnapshot) => {
                if (debugSnapshot.main.status !== "running")
                    desktopDebugError(
                        `main inspector state is ${debugSnapshot.main.status}${
                            debugSnapshot.main.error ? `: ${debugSnapshot.main.error}` : ""
                        }`,
                    );
            });
        }
        desktopProfilerController = new DesktopProfilerController({
            artifactRoot: desktopRoot,
            buildMode: desktopProfilerBuildMode(),
            ...(desktopProfilerBuildLabel() ? { buildLabel: desktopProfilerBuildLabel() } : {}),
            changed: desktopProfilerPublish,
            renderer: () => {
                const window = windowLifecycle.get();
                return window && !window.isDestroyed() ? window.webContents : undefined;
            },
        });
        // First-run setup follows the runtime rather than owning a connection of
        // its own: the daemon is started, connected, and left running by the
        // runtime alone, and setup only reads its state and asks it to try again.
        onboarding = await LocalOnboarding.create({
            ...(managedDaemon ? { daemon: daemonController } : {}),
            directoryPick: () => directoryPickShow(windowLifecycle.get()),
            // Which window setup is working for. A native picker outlives the
            // window that opened it, so setup reads this again before it acts on
            // what came back.
            presentation: presentationIdentity,
            recordPath: join(desktopRoot, "local-onboarding.json"),
            runtime,
            ...(windowsSandbox.get().state === "notApplicable" ? {} : { sandbox: windowsSandbox }),
        });
        onboarding.subscribe((snapshot) => {
            const window = windowLifecycle.get();
            if (window && !window.isDestroyed())
                window.webContents.send(desktopIpc.onboardingChanged, snapshot);
        });
        const updater = desktopUpdaterCreate({
            preview: desktopConfigResolved(desktopConfigStore.get()).previewUpdatesEnabled === true,
            flavor: desktopFlavor.kind,
            platform: updatePlatform,
            unsupported:
                app.isPackaged && process.platform === "linux"
                    ? "This copy can't update itself. Download updates manually."
                    : undefined,
            appImage: updateAppImage,
            update: (snapshot) => runtime.updateSet(snapshot),
        });
        desktopUpdater = updater;
        let previewUpdatesEnabled =
            desktopConfigResolved(desktopConfigStore.get()).previewUpdatesEnabled === true;
        runtime.subscribe((snapshot) => {
            daemonController.runtimeSet(snapshot);
            desktopDebugRuntimeLog(snapshot);
            const connectionId = snapshot.phase === "ready" ? snapshot.connectionId : undefined;
            if (connectionId !== browserProxyConnectionId) {
                for (const proxy of browserProxies.values()) proxy.connectionsClose();
                browserProxyConnectionId = connectionId;
            }
            mediaPreviewRevalidate();
            for (const chat of chatWindows.values())
                if (!chat.isDestroyed()) chat.webContents.send(desktopIpc.runtimeChanged, snapshot);
            const previous = windowLifecycle.get();
            // A main window closed beside open chats stays closed until it is asked for.
            const window =
                previous === undefined && chatWindows.size > 0
                    ? undefined
                    : windowSynchronize(snapshot);
            applicationMenuInstall(snapshot);
            if (
                window !== undefined &&
                window === previous &&
                (desktopFlavor.kind === "local-web" ||
                    desktopWindowTarget(snapshot).kind === "local")
            )
                window.webContents.send(desktopIpc.runtimeChanged, snapshot);
            debugController.refresh();
            desktopDebugDaemonStartIfReady(snapshot);
            desktopProfilerController.refresh();
        });
        daemonController.runtimeSet(runtime.get());
        ipcMain.handle(desktopIpc.runtimeGet, () => runtime.get());
        ipcMain.handle(desktopIpc.liveMicrophoneStart, (event, input: unknown) => {
            if (!happyAgentRendererSession)
                throw new Error("Native GPT-Live audio is unavailable.");
            happyAgentRendererSession.liveMicrophoneStart(event.sender, event.senderFrame, input);
        });
        ipcMain.handle(desktopIpc.liveMicrophoneRevoke, (event) => {
            happyAgentRendererSession?.liveMicrophoneRevoke(event.sender, event.senderFrame);
        });
        // A call's microphone. The app window may already open it (macOS is the
        // only gate), so this only asks macOS, once, and says what it answered.
        ipcMain.handle(
            desktopIpc.callMicrophoneStart,
            (): Promise<DesktopCallMicrophoneAccess> => callMicrophoneSystemAccess(),
        );
        ipcMain.handle(desktopIpc.callMicrophoneRevoke, () => undefined);
        ipcMain.handle(desktopIpc.callMicrophoneSettingsOpen, async () => {
            if (process.platform !== "darwin") return;
            await shell.openExternal(
                "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone",
            );
        });
        ipcMain.handle(desktopIpc.desktopConfigGet, () =>
            desktopConfigResolved(desktopConfigStore.get()),
        );
        // Merged against what the window was shown, so the Nightly default is
        // never mistaken for a change and written to the shared file.
        ipcMain.handle(desktopIpc.desktopConfigWrite, (_event, config: unknown) =>
            desktopConfigStore.update(desktopConfigResolved(desktopConfigStore.get()), config),
        );
        ipcMain.handle(desktopIpc.desktopConfigUpdate, (_event, previous: unknown, next: unknown) =>
            desktopConfigStore.update(previous, next),
        );
        desktopConfigStore.subscribe((config) => {
            const enabled = desktopConfigResolved(config).previewUpdatesEnabled === true;
            if (previewUpdatesEnabled === enabled) return;
            previewUpdatesEnabled = enabled;
            updater.previewUpdate(enabled);
            void daemonController
                .channelUpdate(enabled ? "preview" : "stable")
                .then(() => daemonController.checkForUpdate())
                .catch(() => undefined);
        });
        ipcMain.handle(desktopIpc.cloudAuthCallbackTake, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return cloudAuthCallbacks.shift();
        });
        ipcMain.handle(
            desktopIpc.serverSignInBegin,
            (event, connectionId: unknown, provider: unknown) => {
                desktopDaemonSenderRequire(event.sender);
                if (typeof connectionId !== "string")
                    throw new Error("Happy asked to sign in to an invalid server.");
                if (provider !== undefined && !desktopHappyCloudSignInProviderIs(provider))
                    throw new Error("Happy asked to sign in an invalid way.");
                return serverSignInResult(serverSessions.signInBegin(connectionId, provider));
            },
        );
        ipcMain.handle(desktopIpc.serverSignInFinish, (event, attemptId: unknown) => {
            desktopDaemonSenderRequire(event.sender);
            if (typeof attemptId !== "string")
                throw new Error("Happy asked to finish an invalid sign-in.");
            return serverSignInResult(serverSessions.signInFinish(attemptId)).then((answer) =>
                answer.ok
                    ? {
                          ok: true,
                          value: null,
                          ...(answer.value ? { accountId: answer.value } : {}),
                      }
                    : answer,
            );
        });
        ipcMain.handle(desktopIpc.serverSignInCancel, (event, attemptId: unknown) => {
            desktopDaemonSenderRequire(event.sender);
            if (typeof attemptId === "string") serverSessions.signInCancel(attemptId);
        });
        const cloudSignInLoopback = cloudSignInLoopbackHostCreate();
        const cloudSignInLoopbackOwners = new Set<number>();
        ipcMain.handle(
            desktopIpc.cloudSignInLoopbackOpen,
            (event, ports: unknown, path: unknown) => {
                desktopDaemonSenderRequire(event.sender);
                if (!cloudSignInLoopbackRequestValid(ports, path))
                    throw new Error("Happy asked to listen for a sign-in in an invalid place.");
                const owner = event.sender.id;
                if (!cloudSignInLoopbackOwners.has(owner)) {
                    cloudSignInLoopbackOwners.add(owner);
                    event.sender.once("destroyed", () => {
                        cloudSignInLoopbackOwners.delete(owner);
                        cloudSignInLoopback.ownerClose(owner);
                    });
                }
                return cloudSignInLoopback.open(owner, ports as number[], path as string);
            },
        );
        ipcMain.handle(
            desktopIpc.cloudSignInLoopbackCallback,
            (event, id: unknown, state: unknown) => {
                desktopDaemonSenderRequire(event.sender);
                if (typeof id !== "string" || typeof state !== "string")
                    throw new Error("Happy asked for an invalid sign-in.");
                return cloudSignInLoopback.callback(event.sender.id, id, state);
            },
        );
        ipcMain.handle(desktopIpc.cloudSignInLoopbackClose, (event, id: unknown) => {
            if (typeof id === "string") cloudSignInLoopback.close(event.sender.id, id);
        });
        // Refresh timers stand still while the computer sleeps; tokens do not.
        const wake = () => {
            serverSessions.wake();
            cloudAccounts.wake();
        };
        powerMonitor.on("resume", wake);
        powerMonitor.on("unlock-screen", wake);
        app.on("browser-window-focus", wake);
        if (happyCloud) {
            const cloud = happyCloud;
            // The secret store answers only once the app is ready.
            cloudAccounts.restore();
            // No account is listed then, nor any of its servers.
            if (!cloudAccounts.loaded())
                signInRecord({
                    connectionId: HAPPY_CLOUD_ACCOUNT_ID,
                    path: "storage",
                    outcome: "kept",
                    error: "storage_unreadable",
                    sinceRefreshMs: null,
                });
            serverSessions.directRestore();
            const accountSender = (event: Electron.IpcMainInvokeEvent) => {
                desktopDaemonSenderRequire(event.sender);
                const frame = event.senderFrame;
                if (!frame || frame !== event.sender.mainFrame || !localRendererUrlIs(frame.url))
                    throw new Error("Only Happy can use these accounts.");
            };
            const accountId = (value: unknown): string => {
                if (typeof value !== "string" || !value || value.length > 256)
                    throw new Error("Happy asked about an invalid account.");
                return value;
            };
            const ref = (value: unknown) => (value === undefined ? undefined : accountId(value));
            ipcMain.handle(desktopIpc.happyCloudAccountsGet, (event) => {
                accountSender(event);
                return cloudAccounts.snapshot();
            });
            ipcMain.handle(desktopIpc.happyCloudAccountRemove, async (event, value: unknown) => {
                accountSender(event);
                const id = accountId(value);
                const profile = cloudAccounts.snapshot().profiles.find((item) => item.id === id);
                if (!profile) return;
                // Invalidate outstanding directory calls and drop every local credential
                // synchronously before waiting for remote revocation or supervisor work.
                cloudAccounts.signOut(id);
                await Promise.all(
                    profile.connections.flatMap((connectionId) => [
                        cloud.serverSignOut(
                            happyCloudServerNameOf(connectionId)!,
                            connectionId,
                            "account_signed_out",
                        ),
                        supervisorHost.linkForget(connectionId),
                    ]),
                );
            });
            const connection = (name: string, value: unknown): string => {
                const id = value === undefined ? happyCloudConnectionId(name) : value;
                if (
                    typeof id !== "string" ||
                    happyCloudServerNameOf(id) !== name ||
                    !cloud.direct.servers().has(id)
                )
                    throw new Error("Happy asked about an invalid connection.");
                return id;
            };
            const name = (value: unknown): string => {
                if (typeof value !== "string" || value.length > 64)
                    throw new Error("Happy asked about an invalid server name.");
                return value;
            };
            ipcMain.handle(desktopIpc.happyCloudAccountRead, (event, id: unknown) => {
                accountSender(event);
                return cloud.accountRead(ref(id));
            });
            ipcMain.handle(desktopIpc.happyCloudServersList, (event, id: unknown) => {
                accountSender(event);
                return cloud.serversList(ref(id));
            });
            ipcMain.handle(desktopIpc.happyCloudServersRead, (event, id: unknown) => {
                accountSender(event);
                return cloud.serversRead(ref(id));
            });
            ipcMain.handle(
                desktopIpc.happyCloudOnboardingChatCall,
                (event, value: unknown, id: unknown) => {
                    accountSender(event);
                    // A call refused here is the window's mistake: final, never a network failure.
                    const read = happyCloudOnboardingChatCallRead(value);
                    if (!read.ok) {
                        console.error(
                            `[Happy Cloud] onboarding chat call refused: ${read.message}`,
                        );
                        return {
                            ok: false,
                            code: HAPPY_CLOUD_ONBOARDING_CHAT_INVALID,
                            message: read.message,
                        };
                    }
                    return cloud.onboardingChatCall(read.call, ref(id));
                },
            );
            const youtubeEmbedHost = youtubeEmbedHostCreate();
            ipcMain.handle(desktopIpc.happyCloudYoutubeEmbedOrigin, (event) => {
                desktopWindowSenderRequire(event.sender);
                return youtubeEmbedHost.origin();
            });
            ipcMain.handle(
                desktopIpc.happyCloudAvailability,
                (event, value: unknown, id: unknown) => {
                    accountSender(event);
                    return cloud.availability(name(value), ref(id));
                },
            );
            ipcMain.handle(
                desktopIpc.happyCloudServerCreate,
                (event, value: unknown, idempotencyKey: unknown, id: unknown) => {
                    accountSender(event);
                    if (!happyCloudIdempotencyKeyValid(idempotencyKey))
                        throw new Error("Happy asked to create a server with an invalid key.");
                    return cloud.serverCreate(name(value), idempotencyKey, ref(id));
                },
            );
            ipcMain.handle(
                desktopIpc.happyCloudServerJoin,
                (event, value: unknown, code: unknown, id: unknown) => {
                    accountSender(event);
                    if (typeof code !== "string" || code.length > 64)
                        throw new Error("Happy asked to join with an invalid invite code.");
                    return cloud.serverJoin(name(value), code, ref(id));
                },
            );
            ipcMain.handle(desktopIpc.happyCloudImageRead, (event, value: unknown, id: unknown) => {
                accountSender(event);
                return typeof value === "string" ? cloud.imageRead(value, ref(id)) : undefined;
            });
            ipcMain.handle(
                desktopIpc.happyCloudServerRemove,
                async (event, value: unknown, id: unknown) => {
                    accountSender(event);
                    const server = name(value);
                    const target = connection(server, id);
                    await Promise.all([
                        supervisorHost.linkForget(target),
                        cloud.serverRemove(server, target),
                    ]);
                },
            );
            ipcMain.handle(
                desktopIpc.happyCloudPasswordSignIn,
                (event, login: unknown, password: unknown) => {
                    desktopDaemonSenderRequire(event.sender);
                    if (
                        typeof login !== "string" ||
                        typeof password !== "string" ||
                        login.length === 0 ||
                        login.length > 256 ||
                        password.length === 0 ||
                        password.length > 1024
                    )
                        throw new Error("Happy asked to sign in with an invalid login.");
                    return cloud.passwordSignIn(login, password);
                },
            );
            const email = (value: unknown): string => {
                if (typeof value !== "string" || value.length < 3 || value.length > 320)
                    throw new Error("Happy asked to sign in with an invalid email address.");
                return value;
            };
            ipcMain.handle(desktopIpc.happyCloudEmailCodeStart, (event, value: unknown) => {
                desktopDaemonSenderRequire(event.sender);
                return cloud.emailCodeStart(email(value));
            });
            ipcMain.handle(
                desktopIpc.happyCloudEmailCodeVerify,
                (event, value: unknown, code: unknown) => {
                    desktopDaemonSenderRequire(event.sender);
                    if (typeof code !== "string" || code.length === 0 || code.length > 64)
                        throw new Error("Happy asked to sign in with an invalid code.");
                    return cloud.emailCodeVerify(email(value), code);
                },
            );
            // An invitation's token is its whole secret: checked for shape,
            // handed to Happy Cloud, and never written anywhere.
            const inviteToken = (value: unknown): string => {
                if (typeof value !== "string" || !happyCloudInviteTokenValid(value))
                    throw new Error("Happy asked about an invalid invitation.");
                return value;
            };
            ipcMain.handle(desktopIpc.happyCloudInvitePreview, (event, value: unknown) => {
                desktopDaemonSenderRequire(event.sender);
                return cloud.invitePreview(inviteToken(value));
            });
            ipcMain.handle(
                desktopIpc.happyCloudInviteAccept,
                (event, value: unknown, id: unknown) => {
                    accountSender(event);
                    return cloud.inviteAccept(inviteToken(value), ref(id));
                },
            );
            // Signing a phone in to a server from setup's phone step. Only
            // Happy's own page, in the window's main frame, may start, follow,
            // approve or stop a pairing, and only its own. The server's
            // refresh token and the pairing's secret stay here; a window that
            // closes, crashes or loads another page stops the pairing it started.
            const phonePairing = happyCloudPhonePairingCreate({
                fetch: cloudFetch,
                refreshToken: (connectionId) => serverSessions.directRefreshToken(connectionId),
            });
            const phonePairingWatched = new Set<number>();
            const phonePairingOwner = (event: Electron.IpcMainInvokeEvent): number => {
                desktopDaemonSenderRequire(event.sender);
                const frame = event.senderFrame;
                if (!frame || frame !== event.sender.mainFrame || !localRendererUrlIs(frame.url))
                    throw new Error("Only Happy can sign a phone in.");
                return event.sender.id;
            };
            const phonePairingId = (value: unknown): string => {
                if (typeof value !== "string" || value.length === 0 || value.length > 64)
                    throw new Error("Happy asked about an invalid pairing.");
                return value;
            };
            ipcMain.handle(desktopIpc.happyCloudPhonePairingBegin, (event, value: unknown) => {
                const owner = phonePairingOwner(event);
                if (
                    typeof value !== "string" ||
                    happyCloudServerNameOf(value) === undefined ||
                    !serverSessions.credential(value)
                )
                    throw new Error("Happy asked about a server it isn't signed in to.");
                if (!phonePairingWatched.has(owner)) {
                    phonePairingWatched.add(owner);
                    const gone = () => phonePairing.ownerGone(owner);
                    event.sender.on("did-navigate", gone);
                    event.sender.on("render-process-gone", gone);
                    event.sender.once("destroyed", () => {
                        phonePairingWatched.delete(owner);
                        gone();
                    });
                }
                return phonePairing.begin(owner, value);
            });
            ipcMain.handle(
                desktopIpc.happyCloudPhonePairingWait,
                (event, attemptId: unknown, version: unknown) => {
                    if (typeof version !== "number" || !Number.isSafeInteger(version))
                        throw new Error("Happy asked about an invalid pairing.");
                    return phonePairing.wait(
                        phonePairingOwner(event),
                        phonePairingId(attemptId),
                        version,
                    );
                },
            );
            ipcMain.handle(
                desktopIpc.happyCloudPhonePairingApprove,
                (event, attemptId: unknown, claimId: unknown) =>
                    phonePairing.approve(
                        phonePairingOwner(event),
                        phonePairingId(attemptId),
                        phonePairingId(claimId),
                    ),
            );
            ipcMain.handle(desktopIpc.happyCloudPhonePairingCancel, (event, attemptId: unknown) =>
                phonePairing.cancel(phonePairingOwner(event), phonePairingId(attemptId)),
            );
            // Signing this computer in by a QR code a signed-in phone approves.
            // Only Happy's own page, in the window's main frame, may start,
            // follow, confirm or stop one, and only its own. The request's
            // keys, the phone's grant and the server's tokens stay here; a
            // window that closes, crashes or loads another page cancels it.
            const deviceSignIn = happyCloudDeviceSignInCreate({
                fetch: cloudDevice.fetch,
                hold: (name, token) => cloud.serverTokenHold(name, token),
                appVersion: cloudDevice.appVersion,
            });
            const deviceSignInWatched = new Set<number>();
            const deviceSignInOwner = (event: Electron.IpcMainInvokeEvent): number => {
                desktopDaemonSenderRequire(event.sender);
                const frame = event.senderFrame;
                if (!frame || frame !== event.sender.mainFrame || !localRendererUrlIs(frame.url))
                    throw new Error("Only Happy can sign this computer in.");
                return event.sender.id;
            };
            const deviceSignInId = (value: unknown): string => {
                if (typeof value !== "string" || value.length === 0 || value.length > 64)
                    throw new Error("Happy asked about an invalid sign-in.");
                return value;
            };
            ipcMain.handle(desktopIpc.happyCloudDeviceSignInBegin, (event) => {
                const owner = deviceSignInOwner(event);
                if (!deviceSignInWatched.has(owner)) {
                    deviceSignInWatched.add(owner);
                    const gone = () => deviceSignIn.ownerGone(owner);
                    event.sender.on("did-navigate", gone);
                    event.sender.on("render-process-gone", gone);
                    event.sender.once("destroyed", () => {
                        deviceSignInWatched.delete(owner);
                        gone();
                    });
                }
                return deviceSignIn.begin(owner);
            });
            ipcMain.handle(
                desktopIpc.happyCloudDeviceSignInWait,
                (event, attemptId: unknown, version: unknown) => {
                    if (typeof version !== "number" || !Number.isSafeInteger(version))
                        throw new Error("Happy asked about an invalid sign-in.");
                    return deviceSignIn.wait(
                        deviceSignInOwner(event),
                        deviceSignInId(attemptId),
                        version,
                    );
                },
            );
            ipcMain.handle(desktopIpc.happyCloudDeviceSignInConfirm, (event, attemptId: unknown) =>
                deviceSignIn.confirm(deviceSignInOwner(event), deviceSignInId(attemptId)),
            );
            ipcMain.handle(desktopIpc.happyCloudDeviceSignInCancel, (event, attemptId: unknown) =>
                deviceSignIn.cancel(deviceSignInOwner(event), deviceSignInId(attemptId)),
            );
            const supervisorConnection = (connectionId: unknown): string => {
                if (
                    typeof connectionId !== "string" ||
                    happyCloudServerNameOf(connectionId) === undefined ||
                    !serverSessions.credential(connectionId)
                )
                    throw new Error("Happy asked about a server it isn't signed in to.");
                return connectionId;
            };
            ipcMain.handle(desktopIpc.happyCloudSupervisorGet, (event) => {
                desktopDaemonSenderRequire(event.sender);
                return supervisorHost.get();
            });
            ipcMain.handle(
                desktopIpc.happyCloudSupervisorLinkAdd,
                (event, connectionId: unknown) => {
                    desktopDaemonSenderRequire(event.sender);
                    if (event.senderFrame !== event.sender.mainFrame)
                        throw new Error("Only Happy can set up this computer.");
                    return supervisorHost.linkAdd(supervisorConnection(connectionId));
                },
            );
            supervisorHost.resume();
            // Signing out of a server, or removing it, takes this computer off it
            // first, while the sign-in that may ask the server to forget it is held.
            ipcMain.handle(
                desktopIpc.happyCloudServerSignOut,
                async (event, value: unknown, id: unknown) => {
                    accountSender(event);
                    const server = name(value);
                    const target = connection(server, id);
                    await Promise.all([
                        supervisorHost.linkForget(target),
                        cloud.serverSignOut(server, target),
                    ]);
                },
            );
            ipcMain.handle(desktopIpc.happyCloudSignInsKept, (event) => {
                desktopDaemonSenderRequire(event.sender);
                return serverSessions.directKept();
            });
            ipcMain.handle(desktopIpc.happyCloudAccountSignOut, (event) => {
                desktopDaemonSenderRequire(event.sender);
                cloud.accountSignOut();
            });
            ipcMain.handle(
                desktopIpc.happyCloudServerConnect,
                (event, value: unknown, id: unknown) => {
                    accountSender(event);
                    if (typeof value !== "string" || value.length > 128)
                        throw new Error("Happy asked to connect to an invalid server.");
                    return cloud.serverConnect(value, ref(id));
                },
            );
        }
        ipcMain.handle(desktopIpc.serverSessionsGet, (event) => {
            desktopWindowSenderRequire(event.sender);
            return serverSessions.get();
        });
        ipcMain.handle(desktopIpc.signInLossesTake, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return signInLosses.take();
        });
        ipcMain.handle(desktopIpc.happyLinkExternalTake, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return externalHappyLinks.shift();
        });
        ipcMain.handle(desktopIpc.cloudAuthCallbackPending, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return cloudAuthCallbacks.length > 0;
        });
        ipcMain.handle(desktopIpc.cloudAuthConfigurationGet, (event) => {
            desktopWindowSenderRequire(event.sender);
            return cloudAuthConfiguration;
        });
        ipcMain.handle(desktopIpc.cloudAuthOpen, (event, candidate: unknown) => {
            desktopWindowSenderRequire(event.sender);
            if (typeof candidate !== "string")
                throw new Error("Happy Agent returned an invalid Cloud authorization URL.");
            const url = new URL(candidate);
            if (url.protocol !== "https:")
                throw new Error("Happy Agent returned an invalid Cloud authorization URL.");
            return shell.openExternal(url.href);
        });
        ipcMain.handle(desktopIpc.daemonGet, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return daemonController.get();
        });
        ipcMain.handle(desktopIpc.daemonDownload, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return daemonController.download();
        });
        ipcMain.handle(desktopIpc.daemonStart, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return daemonController.start();
        });
        ipcMain.handle(desktopIpc.daemonUpgrade, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return daemonController.upgrade();
        });
        ipcMain.handle(desktopIpc.daemonCheck, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return daemonController.checkForUpdate("full");
        });
        ipcMain.handle(desktopIpc.daemonInstall, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return daemonController.install();
        });
        ipcMain.handle(desktopIpc.daemonInstallDismiss, (event) => {
            desktopDaemonSenderRequire(event.sender);
            daemonController.installDismiss();
        });
        ipcMain.handle(desktopIpc.daemonInstallKill, (event) => {
            desktopDaemonSenderRequire(event.sender);
            daemonController.installKill();
        });
        ipcMain.handle(desktopIpc.daemonRestart, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return daemonController.restart();
        });
        ipcMain.handle(desktopIpc.daemonVersionSelect, (event, version: unknown) => {
            desktopDaemonSenderRequire(event.sender);
            return daemonController.versionSelect(desktopDaemonVersionValidate(version));
        });
        ipcMain.handle(desktopIpc.debugGet, (event) => {
            desktopDebugSenderRequire(event.sender);
            return debugController.get();
        });
        ipcMain.handle(desktopIpc.debugAllStart, (event) => {
            desktopDebugSenderRequire(event.sender);
            return debugController.startAll();
        });
        ipcMain.handle(desktopIpc.debugAllStop, (event) => {
            desktopDebugSenderRequire(event.sender);
            return debugController.stopAll();
        });
        ipcMain.handle(desktopIpc.debugMainInspectorStart, (event) => {
            desktopDebugSenderRequire(event.sender);
            return debugController.start("main");
        });
        ipcMain.handle(desktopIpc.debugMainInspectorStop, (event) => {
            desktopDebugSenderRequire(event.sender);
            return debugController.stop("main");
        });
        ipcMain.handle(desktopIpc.debugRendererInspectorStart, (event) => {
            desktopDebugSenderRequire(event.sender);
            return debugController.start("renderer");
        });
        ipcMain.handle(desktopIpc.debugRendererInspectorStop, (event) => {
            desktopDebugSenderRequire(event.sender);
            return debugController.stop("renderer");
        });
        ipcMain.handle(desktopIpc.debugDaemonInspectorStart, (event) => {
            desktopDebugSenderRequire(event.sender);
            return debugController.start("daemon");
        });
        ipcMain.handle(desktopIpc.debugDaemonInspectorStop, (event) => {
            desktopDebugSenderRequire(event.sender);
            return debugController.stop("daemon");
        });
        ipcMain.handle(desktopIpc.diagnosticsWrite, (event, kind: unknown, text: unknown) => {
            desktopDebugSenderRequire(event.sender);
            const request = desktopDiagnosticsRequestValidate(kind, text);
            return desktopDiagnosticsWrite(
                join(app.getPath("userData"), "desktop"),
                request.kind,
                request.text,
            );
        });
        ipcMain.handle(desktopIpc.profilerGet, (event) => {
            desktopProfilerSenderRequire(event.sender);
            return desktopProfilerController.get();
        });
        ipcMain.handle(desktopIpc.profilerStart, (event, request: unknown) => {
            desktopProfilerSenderRequire(event.sender);
            return desktopProfilerController.start(desktopProfilerRequestValidate(request));
        });
        ipcMain.handle(desktopIpc.profilerStop, (event) => {
            desktopProfilerSenderRequire(event.sender);
            return desktopProfilerController.stop();
        });
        ipcMain.on(desktopIpc.profilerReactMessage, (event, raw: unknown) => {
            const presenting = windowLifecycle.get();
            if (!presenting || presenting.webContents !== event.sender) return;
            const message: DesktopReactDevtoolsMessage | undefined =
                desktopReactDevtoolsMessageValidate(raw);
            if (message) desktopProfilerController.reactMessage(message);
        });
        ipcMain.handle(desktopIpc.browserNetworkResolve, (event, target: unknown) => {
            desktopWindowSenderRequire(event.sender);
            if (event.senderFrame !== event.sender.mainFrame)
                throw new Error("Only Happy can open a browser tab.");
            return runtime.browserNetworkResolve(
                desktopBrowserProxyTargetValidate(target),
                AbortSignal.timeout(10_000),
            );
        });
        ipcMain.handle(desktopIpc.browserNetworkProfileOpen, (event, network: unknown) => {
            desktopWindowSenderRequire(event.sender);
            if (event.senderFrame !== event.sender.mainFrame)
                throw new Error("Only Happy can configure a browser profile.");
            return browserProxyApply(desktopBrowserProfileRequestValidate(network));
        });
        ipcMain.handle(desktopIpc.browserLocalProfileOpen, (event) => {
            desktopWindowSenderRequire(event.sender);
            if (event.senderFrame !== event.sender.mainFrame)
                throw new Error("Only Happy can configure a browser profile.");
            return browserLocalProfileOpen();
        });
        ipcMain.handle(desktopIpc.browserLocalDataClear, (event) => {
            desktopDaemonSenderRequire(event.sender);
            if (event.senderFrame !== event.sender.mainFrame)
                throw new Error("Only Happy can clear the browser's data.");
            return browserLocalDataClear();
        });
        ipcMain.handle(
            desktopIpc.guestFitMeasure,
            async (event, guestId: unknown, previous: unknown) => {
                desktopWindowSenderRequire(event.sender);
                if (
                    event.senderFrame !== event.sender.mainFrame ||
                    !Number.isSafeInteger(guestId) ||
                    (guestId as number) <= 0 ||
                    typeof previous !== "number" ||
                    !Number.isFinite(previous)
                )
                    throw new Error("Invalid inline page.");
                const guest = electronWebContents.fromId(guestId as number);
                // Only a guest this window embeds is measured.
                if (!guest || guest.isDestroyed() || guest.hostWebContents !== event.sender)
                    throw new Error("Invalid inline page.");
                const height = await guest.executeJavaScriptInIsolatedWorld(guestFitWorld, [
                    { code: guestFitScript(previous) },
                ]);
                if (guestFitHeight(height) === undefined)
                    throw new Error("The inline page reported no height.");
                return height as number;
            },
        );
        ipcMain.handle(
            desktopIpc.browserNetworkCommand,
            (event, partition: unknown, guestId: unknown, rawCommand: unknown) => {
                desktopWindowSenderRequire(event.sender);
                if (
                    event.senderFrame !== event.sender.mainFrame ||
                    typeof partition !== "string" ||
                    !Number.isSafeInteger(guestId) ||
                    (guestId as number) <= 0
                )
                    throw new Error("Invalid browser tab.");
                const browser = browserProxies.get(partition);
                const guest = electronWebContents.fromId(guestId as number);
                if (
                    !browser ||
                    !guest ||
                    guest.hostWebContents !== event.sender ||
                    !browser.owns(guest)
                )
                    throw new Error("This browser tab does not belong to this workspace.");
                return browser.command(guest, desktopBrowserCommandValidate(rawCommand));
            },
        );
        ipcMain.handle(desktopIpc.clipboardImagesRead, (event) => {
            desktopWindowSenderRequire(event.sender);
            return clipboardImagesRead();
        });
        ipcMain.handle(desktopIpc.applicationMenuOpen, () => {
            Menu.getApplicationMenu()?.popup();
        });
        // `nativeTheme` is Chromium's preferred-color-scheme source for every
        // WebContents in this process, including webview guests and nested
        // frames. Only the currently presented local window may choose it.
        ipcMain.on(desktopIpc.appearanceSet, (event, raw: unknown) => {
            const presenting = windowLifecycle.get();
            if (!presenting || presenting.webContents !== event.sender) return;
            if (
                raw !== "custom" &&
                raw !== "dark" &&
                raw !== "light" &&
                raw !== "midnight" &&
                raw !== "system"
            )
                return;
            appearanceApply(raw);
        });
        // Each app window says what its own caption buttons stand on.
        ipcMain.on(desktopIpc.windowCaptionGroundSet, (event, raw: unknown) => {
            if (process.platform !== "win32" || (raw !== "chrome" && raw !== "page")) return;
            const window = appWindows().find((shown) => shown.webContents === event.sender);
            if (!window) return;
            if (raw === "chrome") captionChromeWindows.add(window);
            else captionChromeWindows.delete(window);
            window.setTitleBarOverlay(windowsTitleBarOverlay(raw === "chrome"));
        });
        // One-way: the window states what is waiting and the shell marks the
        // icon. Only the window this shell is currently presenting may do so, so
        // a superseded renderer still shutting down cannot repaint over the one
        // that replaced it, and a malformed count is dropped rather than guessed.
        ipcMain.on(desktopIpc.dockUnreadSet, (event, raw: unknown) => {
            const presenting = windowLifecycle.get();
            if (!presenting || presenting.webContents !== event.sender) return;
            const count = dockUnreadCountRead(raw);
            if (count !== undefined) dockBadgeApply(count);
        });
        // One-way like the Dock mark: the window says whether the machine should
        // stay up and the shell holds or releases the sleep assertion. Only the
        // presented window may say so, and a non-boolean is dropped rather than
        // guessed. `prevent-app-suspension` keeps the system running while
        // letting the display sleep, which is what "keep the computer awake"
        // means on every platform Electron runs on; the assertion dies with the
        // process, so quitting never leaves a machine that cannot sleep.
        ipcMain.on(desktopIpc.keepAwakeSet, (event, raw: unknown) => {
            const presenting = windowLifecycle.get();
            if (!presenting || presenting.webContents !== event.sender) return;
            if (typeof raw !== "boolean") return;
            if (raw && keepAwakeBlocker === undefined)
                keepAwakeBlocker = powerSaveBlocker.start("prevent-app-suspension");
            else if (!raw) keepAwakeRelease();
        });
        ipcMain.handle(desktopIpc.mediaPreviewOpen, (event, raw: unknown) => {
            // Only a window this shell is presenting opens a preview window, so
            // a superseded renderer still shutting down cannot put one on screen
            // after the window that asked for it is gone.
            desktopWindowSenderRequire(event.sender);
            // The renderer names the file; this process decides whether that
            // name is one of its own Happy Agent's, so a window is never opened onto an
            // address this build is not already serving.
            const preview = mediaPreviewResolve(raw, mediaPreviewBases());
            if (!preview)
                throw new Error("That file is not served by a Happy Agent in this window.");
            mediaPreviewShow(preview);
        });
        ipcMain.handle(desktopIpc.mediaPreviewGet, (event) =>
            mediaPreviewWindow &&
            !mediaPreviewWindow.isDestroyed() &&
            mediaPreviewWindow.webContents === event.sender
                ? mediaPreviewSubject
                : undefined,
        );
        ipcMain.handle(desktopIpc.mediaPreviewClose, (event) => {
            const window = BrowserWindow.fromWebContents(event.sender);
            if (window && window === mediaPreviewWindow) window.close();
        });
        ipcMain.handle(desktopIpc.chatWindowOpen, (event, raw: unknown) => {
            desktopWindowSenderRequire(event.sender);
            const chat = chatWindowResolve(raw);
            if (!chat) throw new Error("That is not a conversation Happy can open in a window.");
            chatWindowShow(chat);
        });
        // A link in a chat window that leads anywhere else opens in the main
        // window, made again if it was closed: its page takes what waits here.
        ipcMain.handle(desktopIpc.mainWindowOpen, (event, raw: unknown) => {
            desktopWindowSenderRequire(event.sender);
            const target = mainWindowTargetRead(raw);
            if (!target) throw new Error("Happy was asked to open an invalid place.");
            mainWindowTargets.push(target);
            if (mainWindowTargets.length > MAIN_WINDOW_TARGETS_MAX) mainWindowTargets.shift();
            const main = windowLifecycle.get();
            if (!main) {
                windowSynchronize(runtime.get());
                return;
            }
            main.webContents.send(desktopIpc.mainWindowOpenReceived);
            windowRaise(main);
        });
        ipcMain.handle(desktopIpc.mainWindowOpenTake, (event) => {
            desktopDaemonSenderRequire(event.sender);
            return mainWindowTargets.shift();
        });
        ipcMain.handle(desktopIpc.directoryPick, async (event) => {
            const owner = BrowserWindow.fromWebContents(event.sender);
            const options: OpenDialogOptions = {
                buttonLabel: "Add",
                // No `createDirectory`: what is chosen here becomes a project,
                // and Happy Agent only accepts the top level of a Git repository — so a
                // folder made in this dialog could only ever be refused.
                properties: ["openDirectory"],
                title: "Choose a project folder",
            };
            const result = owner
                ? await dialog.showOpenDialog(owner, options)
                : await dialog.showOpenDialog(options);
            return result.canceled ? undefined : result.filePaths[0];
        });
        ipcMain.handle(desktopIpc.onboardingGet, (event) => {
            onboardingSenderRequire(event.sender);
            return onboarding.get();
        });
        ipcMain.handle(desktopIpc.onboardingProjectChoose, (event) => {
            onboardingSenderRequire(event.sender);
            return onboarding.projectChoose();
        });
        ipcMain.handle(desktopIpc.onboardingChiefOfStaffComplete, (event) => {
            onboardingSenderRequire(event.sender);
            if (event.senderFrame !== event.sender.mainFrame)
                throw new Error("Only the desktop window can finish first-run setup.");
            return onboarding.chiefOfStaffComplete();
        });
        ipcMain.handle(desktopIpc.onboardingAssistantsContinue, (event) => {
            onboardingSenderRequire(event.sender);
            onboarding.assistantsContinue();
        });
        ipcMain.handle(desktopIpc.onboardingStepBack, (event, step: unknown) => {
            onboardingSenderRequire(event.sender);
            if (step !== "setup" && step !== "subscriptions")
                throw new Error("That is not a first-run setup step.");
            onboarding.stepBack(step);
        });
        ipcMain.handle(desktopIpc.onboardingSandboxSetup, (event) => {
            onboardingSenderRequire(event.sender);
            if (event.senderFrame !== event.sender.mainFrame)
                throw new Error("Only the desktop window can set up the sandbox.");
            return onboarding.sandboxSetup();
        });
        ipcMain.handle(desktopIpc.onboardingSandboxSkip, (event) => {
            onboardingSenderRequire(event.sender);
            if (event.senderFrame !== event.sender.mainFrame)
                throw new Error("Only the desktop window can skip the sandbox.");
            return onboarding.sandboxSkip();
        });
        ipcMain.handle(desktopIpc.runtimeStart, (_event, request: unknown) =>
            runtime.start(desktopStartRequestValidate(request)),
        );
        ipcMain.handle(desktopIpc.runtimeRetry, () => runtime.retry());
        ipcMain.handle(desktopIpc.runtimeReset, () => runtime.reset());
        ipcMain.handle(desktopIpc.topologySelect, (_event, topologyId: unknown) =>
            runtime.topologySelect(desktopTopologyIdValidate(topologyId)),
        );
        ipcMain.handle(desktopIpc.updateCheck, () => updater.check());
        ipcMain.handle(desktopIpc.updateInstall, () => {
            updater.install();
        });
        powerSavingInstall();
        ipcMain.handle(desktopIpc.windowStateGet, (event) => ({
            fullScreen: BrowserWindow.fromWebContents(event.sender)?.isFullScreen() ?? false,
        }));
        windowSynchronize(runtime.get());
        desktopSmokeReportStart(desktopWindowsHidden, () => windowLifecycle.get());
        applicationMenuInstall(runtime.get());
        desktopDebugRuntimeLog(runtime.get());
        desktopDebugDaemonStartIfReady(runtime.get());
        const updateCheck = () => {
            void updater.check().catch(() => undefined);
            void daemonController.checkForUpdate().catch(() => undefined);
        };
        const updateCheckInterval = setInterval(updateCheck, updateCheckIntervalMs);
        updateCheckInterval.unref();
        app.once("will-quit", () => clearInterval(updateCheckInterval));
        updateCheck();
        app.on("activate", () => {
            if (!windowLifecycle.get()) windowSynchronize(runtime.get());
        });
    })
    .catch((error: unknown) => {
        desktopLog({ event: "startup-failed" });
        dialog.showErrorBox(
            "Happy could not start",
            error instanceof Error ? error.message : "The desktop runtime failed to initialize.",
        );
        agentKept = true;
        app.quit();
    });

// Electron's own default, except that it says why Happy is going.
app.on("window-all-closed", () => {
    agentKept = true;
    app.quit();
});

// Emitted on every platform, before the update's own quit.
autoUpdater.on("before-quit-for-update", () => {
    agentKept = true;
});

app.on("second-instance", (_event, argv, _directory, launch) => {
    // A hidden launch that lost the lock is an agent's mistake, not the person
    // asking for this window.
    if (hiddenWindowsLaunchHidden(launch)) return;
    // A URL opened while Happy runs starts a second process, which quits on
    // the instance lock and forwards its arguments here.
    systemUrlFromArguments(argv);
    const window = windowLifecycle.get();
    if (!window) {
        // Only chat windows are open: asking for Happy brings the main one back.
        if (chatWindows.size > 0) windowSynchronize(runtime.get());
        return;
    }
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
});

app.on("before-quit", (event) => {
    // Team-server sign-ins end with the app, by design.
    // Capture server grants pending rotation while the account roster is still available.
    const sessionsClosed = serverSessions.close();
    cloudAccounts.close();
    if (quitting || !runtime) return;
    event.preventDefault();
    // Asked again while cleaning up, it is already on its way out.
    if (quitStarted) return;
    quitStarted = true;
    // Settled rather than all: a failed save must not cut the rest short.
    void Promise.allSettled([
        Promise.race([
            runtime.close(),
            new Promise((resolve) => setTimeout(resolve, runtimeCloseMs)),
        ]),
        agentKept
            ? undefined
            : daemonController
                  .quitStop()
                  .catch((error: unknown) =>
                      console.error("Happy Agent was not stopped with Happy.", error),
                  ),
        desktopWindowStateStore?.flush(),
        chatWindowStateStore?.flush(),
        desktopConfigStore?.flush(),
        desktopProfilerController?.close(),
        // Closing a bridge's WebSocket is what detaches its device and stops its listener.
        deviceBridges.close(),
        // Its links end their sessions and its commands stop with the app.
        supervisorHost.close(),
        // A Happy Cloud sign-in being refreshed now is kept with its new token.
        sessionsClosed,
    ]).finally(() => {
        for (const proxy of browserProxies.values()) proxy.close();
        browserProxies.clear();
        htmlPreviewProxy?.close();
        htmlPreviewProxy = undefined;
        artifactNetworkProxy?.close();
        artifactNetworkProxy = undefined;
        artifactSites?.close();
        happyAgentRendererSession?.close();
        happyAgentRendererSession = undefined;
        onboarding?.[Symbol.dispose]();
        // The preview window belongs to this application, not to the desktop, so
        // it goes when the application does rather than keeping it alive.
        if (mediaPreviewWindow && !mediaPreviewWindow.isDestroyed()) mediaPreviewWindow.destroy();
        mediaPreviewWindow = undefined;
        mediaPreviewSubject = undefined;
        quitting = true;
        // Everything is closed by now, so an update that fails must not keep the app.
        if (!desktopUpdater?.install(false, () => app.quit())) app.quit();
    });
});
