import { contextBridge, ipcRenderer, webUtils } from "electron";
import {
    appVersionArgument,
    installIdArgument,
    buildIdentityArgument,
    debugMetricsArgument,
    doNotTrackArgument,
    happyCloudArgument,
    desktopIpc,
    desktopMacosTrafficLightPosition,
    mediaPreviewArgument,
    liveWindowArgument,
    type DesktopBrowserNetworkMissing,
    type DesktopBrowserPopup,
    type DesktopBrowserStatus,
    type DesktopBrowserTunnelFailure,
    type DesktopNavigationStep,
    type DesktopPreviewNavigation,
    type DesktopBuildIdentity,
    type DesktopDebugSnapshot,
    type DesktopDiagnosticsKind,
    type DesktopChatPanelState,
    type DesktopChatPanelView,
    type DesktopConfig,
    type DesktopDaemonSnapshot,
    type DesktopGuestKeyEvent,
    type DesktopHappyCloud,
    type DesktopMediaPreview,
    type DesktopRuntimeSnapshot,
    type DesktopStartRequest,
    type DesktopSupervisorSnapshot,
    type DesktopSystem,
    type DesktopTransportLog,
    type DesktopWindowState,
    type HappyDesktopBridge,
    type HappyMediaPreviewBridge,
    type LocalOnboardingSnapshot,
} from "../shared/desktopContract";

import type {
    DesktopProfilerRequest,
    DesktopProfilerSnapshot,
    DesktopReactDevtoolsCommand,
    DesktopReactDevtoolsMessage,
} from "../shared/desktopProfiler";

ipcRenderer.on(desktopIpc.transportDiagnostic, (_event, message: string) => {
    console.warn("[Happy transport]", message);
});
ipcRenderer.on(desktopIpc.transportLogs, (_event, entries: readonly DesktopTransportLog[]) => {
    for (const { stream, time, text } of entries) {
        const prefix = `[Happy transport ${stream}] ${new Date(time).toISOString()}`;
        if (stream === "stderr") console.error(prefix, text);
        else console.log(prefix, text);
    }
});

/**
 * The current value first, then every change; a change that lands while the
 * first answer is on its way supersedes it.
 */
function currentSubscribe<T>(
    get: string,
    changedChannel: string,
    listener: (value: T) => void,
): () => void {
    let settled = false;
    const relay = (_event: unknown, value: T) => {
        settled = true;
        listener(value);
    };
    ipcRenderer.on(changedChannel, relay);
    void ipcRenderer.invoke(get).then((value: T) => {
        if (!settled) listener(value);
    });
    return () => {
        settled = true;
        ipcRenderer.off(changedChannel, relay);
    };
}

/**
 * The development identity main launched this window with. A packaged build
 * passes none, and anything unparseable is treated as none: an identity is a
 * label on a window, never something the renderer should fail over.
 */
function buildIdentityRead(): DesktopBuildIdentity | undefined {
    const argument = process.argv.find((value) => value.startsWith(buildIdentityArgument));
    if (!argument) return undefined;
    try {
        return JSON.parse(argument.slice(buildIdentityArgument.length)) as DesktopBuildIdentity;
    } catch {
        return undefined;
    }
}

/**
 * The OS version as a bare number and the shell's architecture. Linux reports
 * a kernel release rather than an OS version, so it reports none.
 */
function systemRead(): DesktopSystem {
    const version = process.getSystemVersion();
    return {
        osVersion:
            process.platform !== "linux" && /^[0-9]+(\.[0-9]+){0,3}$/.test(version)
                ? version
                : null,
        arch: process.arch === "arm64" || process.arch === "x64" ? process.arch : "other",
    };
}

const identity = buildIdentityRead();
const appVersion = process.argv
    .find((value) => value.startsWith(appVersionArgument))
    ?.slice(appVersionArgument.length);
const debugMetricsEnabled = process.argv.includes(debugMetricsArgument);
const installId = process.argv
    .find((value) => value.startsWith(installIdArgument))
    ?.slice(installIdArgument.length);

const bridge: HappyDesktopBridge = {
    liveWindowId: process.argv
        .find((value) => value.startsWith(liveWindowArgument))
        ?.slice(liveWindowArgument.length),
    liveMicrophoneStart: (input) => ipcRenderer.invoke(desktopIpc.liveMicrophoneStart, input),
    liveMicrophoneRevoke: () => ipcRenderer.invoke(desktopIpc.liveMicrophoneRevoke),
    callMicrophoneStart: () => ipcRenderer.invoke(desktopIpc.callMicrophoneStart),
    callMicrophoneRevoke: () => ipcRenderer.invoke(desktopIpc.callMicrophoneRevoke),
    ...(process.platform === "darwin"
        ? {
              callMicrophoneSettingsOpen: () =>
                  ipcRenderer.invoke(desktopIpc.callMicrophoneSettingsOpen),
          }
        : {}),
    ...(identity ? { buildIdentity: identity } : {}),
    ...(appVersion ? { appVersion } : {}),
    ...(installId ? { installId } : {}),
    ...(process.platform === "darwin"
        ? { trafficLightPosition: desktopMacosTrafficLightPosition }
        : {}),
    ...(process.argv.includes(happyCloudArgument)
        ? {
              happyCloud: {
                  accountRead: () => ipcRenderer.invoke(desktopIpc.happyCloudAccountRead),
                  serversList: () => ipcRenderer.invoke(desktopIpc.happyCloudServersList),
                  serversRead: () => ipcRenderer.invoke(desktopIpc.happyCloudServersRead),
                  onboardingChatCall: (
                      call: Parameters<NonNullable<DesktopHappyCloud["onboardingChatCall"]>>[0],
                  ) => ipcRenderer.invoke(desktopIpc.happyCloudOnboardingChatCall, call),
                  availability: (name: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudAvailability, name),
                  serverCreate: (name: string, idempotencyKey: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudServerCreate, name, idempotencyKey),
                  serverJoin: (name: string, code: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudServerJoin, name, code),
                  serverConnect: (serverId: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudServerConnect, serverId),
                  // This shell supports the onboarding chat: serverConnect keeps
                  // the account session while the server's onboarding chat is open.
                  onboardingChat: true,
                  // A message may send several options, and a picture is read by its digest.
                  onboardingChatPicks: true,
                  onboardingChatMedia: true,
                  // The bundled window is a file: page, which YouTube's player refuses.
                  ...(window.location.protocol === "file:"
                      ? {
                            youtubeEmbedOrigin: () =>
                                ipcRenderer.invoke(desktopIpc.happyCloudYoutubeEmbedOrigin),
                        }
                      : {}),
                  imageRead: (serverId: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudImageRead, serverId),
                  serverRemove: (name: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudServerRemove, name),
                  serverSignOut: (name: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudServerSignOut, name),
                  signInsKept: () => ipcRenderer.invoke(desktopIpc.happyCloudSignInsKept),
                  accountSignOut: () => ipcRenderer.invoke(desktopIpc.happyCloudAccountSignOut),
                  passwordSignIn: (login: string, password: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudPasswordSignIn, login, password),
                  emailCodeStart: (email: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudEmailCodeStart, email),
                  emailCodeVerify: (email: string, code: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudEmailCodeVerify, email, code),
                  invitePreview: (token: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudInvitePreview, token),
                  inviteAccept: (token: string) =>
                      ipcRenderer.invoke(desktopIpc.happyCloudInviteAccept, token),
                  phonePairing: {
                      begin: (connectionId: string) =>
                          ipcRenderer.invoke(desktopIpc.happyCloudPhonePairingBegin, connectionId),
                      wait: (attemptId: string, version: number) =>
                          ipcRenderer.invoke(
                              desktopIpc.happyCloudPhonePairingWait,
                              attemptId,
                              version,
                          ),
                      approve: (attemptId: string, claimId: string) =>
                          ipcRenderer.invoke(
                              desktopIpc.happyCloudPhonePairingApprove,
                              attemptId,
                              claimId,
                          ),
                      cancel: (attemptId: string) =>
                          ipcRenderer.invoke(desktopIpc.happyCloudPhonePairingCancel, attemptId),
                  },
                  deviceSignIn: {
                      begin: () => ipcRenderer.invoke(desktopIpc.happyCloudDeviceSignInBegin),
                      wait: (attemptId: string, version: number) =>
                          ipcRenderer.invoke(
                              desktopIpc.happyCloudDeviceSignInWait,
                              attemptId,
                              version,
                          ),
                      confirm: (attemptId: string) =>
                          ipcRenderer.invoke(desktopIpc.happyCloudDeviceSignInConfirm, attemptId),
                      cancel: (attemptId: string) =>
                          ipcRenderer.invoke(desktopIpc.happyCloudDeviceSignInCancel, attemptId),
                  },
                  supervisor: {
                      get: () => ipcRenderer.invoke(desktopIpc.happyCloudSupervisorGet),
                      subscribe(listener: (snapshot: DesktopSupervisorSnapshot) => void) {
                          const receive = (
                              _event: Electron.IpcRendererEvent,
                              snapshot: DesktopSupervisorSnapshot,
                          ) => listener(snapshot);
                          ipcRenderer.on(desktopIpc.happyCloudSupervisorChanged, receive);
                          return () =>
                              ipcRenderer.removeListener(
                                  desktopIpc.happyCloudSupervisorChanged,
                                  receive,
                              );
                      },
                      linkAdd: (connectionId: string) =>
                          ipcRenderer.invoke(desktopIpc.happyCloudSupervisorLinkAdd, connectionId),
                  },
              },
          }
        : {}),
    system: systemRead(),
    doNotTrack: process.argv.includes(doNotTrackArgument),
    debugMetricsEnabled,
    appearanceSet: (mode) => ipcRenderer.send(desktopIpc.appearanceSet, mode),
    attachmentSourcePath(file: File) {
        // Chromium hands the renderer a `File` that hides where it came from,
        // and asking is the only way back to the path. A file that never had
        // one answers with an empty string rather than failing.
        try {
            return webUtils.getPathForFile(file) || undefined;
        } catch {
            return undefined;
        }
    },
    ...(process.platform === "darwin"
        ? { clipboardImagesRead: () => ipcRenderer.invoke(desktopIpc.clipboardImagesRead) }
        : {}),
    browserNetworkResolve: (target) => ipcRenderer.invoke(desktopIpc.browserNetworkResolve, target),
    browserNetworkProfileOpen: (network) =>
        ipcRenderer.invoke(desktopIpc.browserNetworkProfileOpen, network),
    browserPreviewProfileOpen: (preview) =>
        ipcRenderer.invoke(desktopIpc.browserPreviewProfileOpen, preview),
    browserLocalProfileOpen: () => ipcRenderer.invoke(desktopIpc.browserLocalProfileOpen),
    browserLocalDataClear: () => ipcRenderer.invoke(desktopIpc.browserLocalDataClear),
    guestFitMeasure: (guestId, previous) =>
        ipcRenderer.invoke(desktopIpc.guestFitMeasure, guestId, previous),
    browserNetworkCommand: (partition, guestId, command) =>
        ipcRenderer.invoke(desktopIpc.browserNetworkCommand, partition, guestId, command),
    browserNetworkDevToolsOpen: (partition, guestId) =>
        ipcRenderer.invoke(desktopIpc.browserNetworkCommand, partition, guestId, {
            action: "devtools",
        }),
    browserNetworkPopupSubscribe(listener: (popup: DesktopBrowserPopup) => void) {
        const receive = (_event: Electron.IpcRendererEvent, popup: DesktopBrowserPopup) =>
            listener(popup);
        ipcRenderer.on(desktopIpc.browserNetworkPopupRequested, receive);
        return () => ipcRenderer.removeListener(desktopIpc.browserNetworkPopupRequested, receive);
    },
    browserNetworkMissingSubscribe(listener: (missing: DesktopBrowserNetworkMissing) => void) {
        const receive = (
            _event: Electron.IpcRendererEvent,
            missing: DesktopBrowserNetworkMissing,
        ) => listener(missing);
        ipcRenderer.on(desktopIpc.browserNetworkMissing, receive);
        return () => ipcRenderer.removeListener(desktopIpc.browserNetworkMissing, receive);
    },
    browserOpenSubscribe(listener: (url: string) => void) {
        const receive = (_event: Electron.IpcRendererEvent, url: string) => listener(url);
        ipcRenderer.on(desktopIpc.browserOpenRequested, receive);
        return () => ipcRenderer.removeListener(desktopIpc.browserOpenRequested, receive);
    },
    happyLinkOpenSubscribe(listener: (url: string) => void) {
        const receive = (_event: Electron.IpcRendererEvent, url: string) => listener(url);
        ipcRenderer.on(desktopIpc.happyLinkOpenRequested, receive);
        return () => ipcRenderer.removeListener(desktopIpc.happyLinkOpenRequested, receive);
    },
    browserStatusSubscribe(listener: (status: DesktopBrowserStatus) => void) {
        const receive = (_event: Electron.IpcRendererEvent, status: DesktopBrowserStatus) =>
            listener(status);
        ipcRenderer.on(desktopIpc.browserStatusChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.browserStatusChanged, receive);
    },
    browserTunnelFailureSubscribe(listener: (failure: DesktopBrowserTunnelFailure) => void) {
        const receive = (_event: Electron.IpcRendererEvent, failure: DesktopBrowserTunnelFailure) =>
            listener(failure);
        ipcRenderer.on(desktopIpc.browserTunnelFailed, receive);
        return () => ipcRenderer.removeListener(desktopIpc.browserTunnelFailed, receive);
    },
    cloudAuthCallbackSubscribe(listener: () => void) {
        const receive = () => listener();
        ipcRenderer.on(desktopIpc.cloudAuthCallbackReceived, receive);
        return () => ipcRenderer.removeListener(desktopIpc.cloudAuthCallbackReceived, receive);
    },
    cloudAuthCallbackPending: () => ipcRenderer.invoke(desktopIpc.cloudAuthCallbackPending),
    cloudAuthCallbackTake: () => ipcRenderer.invoke(desktopIpc.cloudAuthCallbackTake),
    cloudAuthConfigurationGet: () => ipcRenderer.invoke(desktopIpc.cloudAuthConfigurationGet),
    cloudAuthOpen: (url) => ipcRenderer.invoke(desktopIpc.cloudAuthOpen, url),
    serverSignInBegin: (connectionId, provider) =>
        ipcRenderer.invoke(desktopIpc.serverSignInBegin, connectionId, provider),
    serverSignInFinish: (attemptId) => ipcRenderer.invoke(desktopIpc.serverSignInFinish, attemptId),
    serverSignInCancel: (attemptId) => ipcRenderer.invoke(desktopIpc.serverSignInCancel, attemptId),
    cloudSignInLoopbackOpen: (ports, path) =>
        ipcRenderer.invoke(desktopIpc.cloudSignInLoopbackOpen, ports, path),
    cloudSignInLoopbackCallback: (id, state) =>
        ipcRenderer.invoke(desktopIpc.cloudSignInLoopbackCallback, id, state),
    cloudSignInLoopbackClose: (id) => ipcRenderer.invoke(desktopIpc.cloudSignInLoopbackClose, id),
    serverSessionsGet: () => ipcRenderer.invoke(desktopIpc.serverSessionsGet),
    serverSessionsSubscribe(listener: () => void) {
        const receive = () => listener();
        ipcRenderer.on(desktopIpc.serverSessionsChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.serverSessionsChanged, receive);
    },
    happyLinkExternalSubscribe(listener: () => void) {
        const receive = () => listener();
        ipcRenderer.on(desktopIpc.happyLinkExternalReceived, receive);
        return () => ipcRenderer.removeListener(desktopIpc.happyLinkExternalReceived, receive);
    },
    happyLinkExternalTake: () => ipcRenderer.invoke(desktopIpc.happyLinkExternalTake),
    guestKeySubscribe(listener: (event: DesktopGuestKeyEvent) => void) {
        const receive = (_event: Electron.IpcRendererEvent, input: DesktopGuestKeyEvent) =>
            listener(input);
        ipcRenderer.on(desktopIpc.guestKey, receive);
        return () => ipcRenderer.removeListener(desktopIpc.guestKey, receive);
    },
    previewNavigationSubscribe(listener: (step: DesktopPreviewNavigation) => void) {
        const receive = (_event: Electron.IpcRendererEvent, step: DesktopPreviewNavigation) =>
            listener(step);
        ipcRenderer.on(desktopIpc.previewNavigationChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.previewNavigationChanged, receive);
    },
    navigationStepSubscribe(listener: (step: DesktopNavigationStep) => void) {
        const receive = (_event: Electron.IpcRendererEvent, step: DesktopNavigationStep) =>
            listener(step);
        ipcRenderer.on(desktopIpc.navigationStep, receive);
        return () => ipcRenderer.removeListener(desktopIpc.navigationStep, receive);
    },
    // `send`, not `invoke`: the shell has nothing to answer, and a badge that
    // made the window await the operating system would be a worse badge.
    dockUnreadSet: (count: number) => ipcRenderer.send(desktopIpc.dockUnreadSet, count),
    keepAwakeSet: (active: boolean) => ipcRenderer.send(desktopIpc.keepAwakeSet, active),
    /* The View menu does the zooming and says so; this side only relays. Reading
       it back from `webFrame` on a viewport change cannot see ⌘0 at 100% or a
       ⌘− that the floor refused, which are the two answers worth showing. */
    zoomSubscribe: (listener: (percent: number) => void) => {
        const relay = (_event: unknown, percent: number) => listener(percent);
        ipcRenderer.on(desktopIpc.zoomChanged, relay);
        return () => {
            ipcRenderer.off(desktopIpc.zoomChanged, relay);
        };
    },
    /* The current state first, then every change; a change that lands while
       the first answer is on its way supersedes it. */
    powerSavingSubscribe: (listener: (saving: boolean) => void) => {
        let changed = false;
        const relay = (_event: unknown, saving: boolean) => {
            changed = true;
            listener(saving);
        };
        ipcRenderer.on(desktopIpc.powerSavingChanged, relay);
        void ipcRenderer.invoke(desktopIpc.powerSavingGet).then((saving: boolean) => {
            if (!changed) listener(saving);
        });
        return () => {
            ipcRenderer.off(desktopIpc.powerSavingChanged, relay);
        };
    },
    mediaPreviewOpen: (url: string) => ipcRenderer.invoke(desktopIpc.mediaPreviewOpen, url),
    chatWindowOpen: (path: string) => ipcRenderer.invoke(desktopIpc.chatWindowOpen, path),
    mainWindowOpen: (target) => ipcRenderer.invoke(desktopIpc.mainWindowOpen, target),
    mainWindowOpenSubscribe(listener: () => void) {
        const receive = () => listener();
        ipcRenderer.on(desktopIpc.mainWindowOpenReceived, receive);
        return () => ipcRenderer.removeListener(desktopIpc.mainWindowOpenReceived, receive);
    },
    mainWindowOpenTake: () => ipcRenderer.invoke(desktopIpc.mainWindowOpenTake),
    ...(process.platform === "darwin"
        ? {
              chatPanel: {
                  stateSubscribe: (listener: (state: DesktopChatPanelState) => void) =>
                      currentSubscribe(
                          desktopIpc.chatPanelGet,
                          desktopIpc.chatPanelChanged,
                          listener,
                      ),
                  targetSet: (path: string | undefined, unread: boolean) =>
                      ipcRenderer.send(desktopIpc.chatPanelTargetSet, path, unread),
                  previewAsk: () => ipcRenderer.send(desktopIpc.chatPanelPreviewAsk),
                  recordingSet: (recording: boolean) =>
                      ipcRenderer.send(desktopIpc.chatPanelRecordingSet, recording),
                  hide: () => ipcRenderer.send(desktopIpc.chatPanelHide),
                  heightSet: (height: number) =>
                      ipcRenderer.send(desktopIpc.chatPanelHeightSet, height),
                  previewSet: (height: number | undefined) =>
                      ipcRenderer.send(desktopIpc.chatPanelPreviewSet, height),
                  previewOpen: () => ipcRenderer.send(desktopIpc.chatPanelPreviewOpen),
                  viewSubscribe: (listener: (view: DesktopChatPanelView) => void) =>
                      currentSubscribe(
                          desktopIpc.chatPanelViewGet,
                          desktopIpc.chatPanelViewChanged,
                          listener,
                      ),
              },
          }
        : {}),
    directoryPick: () => ipcRenderer.invoke(desktopIpc.directoryPick),
    desktopConfigGet: () => ipcRenderer.invoke(desktopIpc.desktopConfigGet),
    desktopConfigWrite: (config) => ipcRenderer.invoke(desktopIpc.desktopConfigWrite, config),
    desktopConfigUpdate: (previous, next) =>
        ipcRenderer.invoke(desktopIpc.desktopConfigUpdate, previous, next),
    desktopConfigSubscribe(listener) {
        const receive = (_event: Electron.IpcRendererEvent, config: DesktopConfig) =>
            listener(config);
        ipcRenderer.on(desktopIpc.desktopConfigChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.desktopConfigChanged, receive);
    },
    daemonCheck: () => ipcRenderer.invoke(desktopIpc.daemonCheck),
    daemonDownload: () => ipcRenderer.invoke(desktopIpc.daemonDownload),
    daemonInstall: () => ipcRenderer.invoke(desktopIpc.daemonInstall),
    daemonInstallDismiss: () => ipcRenderer.invoke(desktopIpc.daemonInstallDismiss),
    daemonInstallKill: () => ipcRenderer.invoke(desktopIpc.daemonInstallKill),
    daemonRestart: () => ipcRenderer.invoke(desktopIpc.daemonRestart),
    daemonGet: () => ipcRenderer.invoke(desktopIpc.daemonGet),
    daemonStart: () => ipcRenderer.invoke(desktopIpc.daemonStart),
    daemonSubscribe(listener: (snapshot: DesktopDaemonSnapshot) => void) {
        const receive = (_event: Electron.IpcRendererEvent, snapshot: DesktopDaemonSnapshot) =>
            listener(snapshot);
        ipcRenderer.on(desktopIpc.daemonChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.daemonChanged, receive);
    },
    daemonUpgrade: () => ipcRenderer.invoke(desktopIpc.daemonUpgrade),
    daemonVersionSelect: (version: string) =>
        ipcRenderer.invoke(desktopIpc.daemonVersionSelect, version),
    debugGet: () => ipcRenderer.invoke(desktopIpc.debugGet),
    debugAllStart: () => ipcRenderer.invoke(desktopIpc.debugAllStart),
    debugAllStop: () => ipcRenderer.invoke(desktopIpc.debugAllStop),
    debugMainInspectorStart: () => ipcRenderer.invoke(desktopIpc.debugMainInspectorStart),
    debugMainInspectorStop: () => ipcRenderer.invoke(desktopIpc.debugMainInspectorStop),
    debugRendererInspectorStart: () => ipcRenderer.invoke(desktopIpc.debugRendererInspectorStart),
    debugRendererInspectorStop: () => ipcRenderer.invoke(desktopIpc.debugRendererInspectorStop),
    debugDaemonInspectorStart: () => ipcRenderer.invoke(desktopIpc.debugDaemonInspectorStart),
    debugDaemonInspectorStop: () => ipcRenderer.invoke(desktopIpc.debugDaemonInspectorStop),
    debugSubscribe(listener: (snapshot: DesktopDebugSnapshot) => void) {
        const receive = (_event: Electron.IpcRendererEvent, snapshot: DesktopDebugSnapshot) =>
            listener(snapshot);
        ipcRenderer.on(desktopIpc.debugChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.debugChanged, receive);
    },
    diagnosticsWrite: (kind: DesktopDiagnosticsKind, text: string) =>
        ipcRenderer.invoke(desktopIpc.diagnosticsWrite, kind, text),
    profilerGet: () => ipcRenderer.invoke(desktopIpc.profilerGet),
    profilerStart: (request?: DesktopProfilerRequest) =>
        ipcRenderer.invoke(desktopIpc.profilerStart, request),
    profilerStop: () => ipcRenderer.invoke(desktopIpc.profilerStop),
    profilerSubscribe(listener: (snapshot: DesktopProfilerSnapshot) => void) {
        const receive = (_event: Electron.IpcRendererEvent, snapshot: DesktopProfilerSnapshot) =>
            listener(snapshot);
        ipcRenderer.on(desktopIpc.profilerChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.profilerChanged, receive);
    },
    profilerReactMessage(message: DesktopReactDevtoolsMessage) {
        ipcRenderer.send(desktopIpc.profilerReactMessage, message);
    },
    profilerReactSubscribe(listener: (command: DesktopReactDevtoolsCommand) => void) {
        const receive = (_event: Electron.IpcRendererEvent, command: DesktopReactDevtoolsCommand) =>
            listener(command);
        ipcRenderer.on(desktopIpc.profilerReactCommand, receive);
        return () => ipcRenderer.removeListener(desktopIpc.profilerReactCommand, receive);
    },
    applicationMenuOpen: () => ipcRenderer.invoke(desktopIpc.applicationMenuOpen),
    onboardingGet: () => ipcRenderer.invoke(desktopIpc.onboardingGet),
    onboardingSubscribe(listener: (snapshot: LocalOnboardingSnapshot) => void) {
        const receive = (_event: Electron.IpcRendererEvent, snapshot: LocalOnboardingSnapshot) =>
            listener(snapshot);
        ipcRenderer.on(desktopIpc.onboardingChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.onboardingChanged, receive);
    },
    onboardingProjectChoose: () => ipcRenderer.invoke(desktopIpc.onboardingProjectChoose),
    onboardingChiefOfStaffComplete: () =>
        ipcRenderer.invoke(desktopIpc.onboardingChiefOfStaffComplete),
    onboardingAssistantsContinue: () => ipcRenderer.invoke(desktopIpc.onboardingAssistantsContinue),
    onboardingStepBack: (step) => ipcRenderer.invoke(desktopIpc.onboardingStepBack, step),
    onboardingSandboxSetup: () => ipcRenderer.invoke(desktopIpc.onboardingSandboxSetup),
    onboardingSandboxSkip: () => ipcRenderer.invoke(desktopIpc.onboardingSandboxSkip),
    runtimeGet: () => ipcRenderer.invoke(desktopIpc.runtimeGet),
    runtimeReset: () => ipcRenderer.invoke(desktopIpc.runtimeReset),
    runtimeRetry: () => ipcRenderer.invoke(desktopIpc.runtimeRetry),
    runtimeStart: (request: DesktopStartRequest) =>
        ipcRenderer.invoke(desktopIpc.runtimeStart, request),
    topologySelect: (topologyId) => ipcRenderer.invoke(desktopIpc.topologySelect, topologyId),
    updateCheck: () => ipcRenderer.invoke(desktopIpc.updateCheck),
    updateInstall: () => ipcRenderer.invoke(desktopIpc.updateInstall),
    windowStateGet: () => ipcRenderer.invoke(desktopIpc.windowStateGet),
    windowStateSubscribe(listener: (state: DesktopWindowState) => void) {
        const receive = (_event: Electron.IpcRendererEvent, state: DesktopWindowState) =>
            listener(state);
        ipcRenderer.on(desktopIpc.windowStateChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.windowStateChanged, receive);
    },
    subscribe(listener: (snapshot: DesktopRuntimeSnapshot) => void) {
        const receive = (_event: Electron.IpcRendererEvent, snapshot: DesktopRuntimeSnapshot) =>
            listener(snapshot);
        ipcRenderer.on(desktopIpc.runtimeChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.runtimeChanged, receive);
    },
};

const mediaPreview: HappyMediaPreviewBridge = {
    mediaPreviewGet: () => ipcRenderer.invoke(desktopIpc.mediaPreviewGet),
    mediaPreviewClose: () => ipcRenderer.invoke(desktopIpc.mediaPreviewClose),
    mediaPreviewSubscribe(listener: (preview: DesktopMediaPreview | undefined) => void) {
        const receive = (
            _event: Electron.IpcRendererEvent,
            preview: DesktopMediaPreview | undefined,
        ) => listener(preview);
        ipcRenderer.on(desktopIpc.mediaPreviewChanged, receive);
        return () => ipcRenderer.removeListener(desktopIpc.mediaPreviewChanged, receive);
    },
};

/*
 * A window gets one bridge or the other, never both, and which one is settled by
 * how the window was launched rather than by what the page it loads says about
 * itself. The preview window therefore has no route to the application's
 * capabilities at all, instead of having them and being asked not to use them.
 */
if (process.argv.includes(mediaPreviewArgument))
    contextBridge.exposeInMainWorld("happyMediaPreview", mediaPreview);
else contextBridge.exposeInMainWorld("happyDesktop", bridge);
